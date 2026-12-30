-- ============================================================================
-- E-CUCI PRODUCTION DATABASE SCHEMA (SUPABASE / POSTGRESQL)
-- Jalankan seluruh skrip ini di SQL Editor Dashboard Supabase kamu.
-- Mendukung: Multi-Tenant Link-in-Bio, Escrow Saldo, Token Poin,
-- Langganan (Free vs Pro 99k), dan Webhook Payhook Android (QRIS Kode Unik).
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. TABEL STORES (Profil Toko Laundry & Akun SaaS Owner)
-- ----------------------------------------------------------------------------
create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  owner_email text,
  name text not null,
  slug text not null unique,
  whatsapp text not null,
  address text not null,
  maps_url text,
  delivery_fee integer not null default 0,
  free_delivery_min integer not null default 0,
  telegram_chat_id text,

  -- Paket SaaS: 'free' (potongan withdraw 2%) | 'pro' (Rp99.000/bln, potongan 0%, +1000 poin)
  plan text not null default 'free' check (plan in ('free', 'pro')),
  plan_expires_at timestamptz,
  account_status text not null default 'ACTIVE' check (account_status in ('ACTIVE', 'PENDING_APPROVAL', 'SUSPENDED')),

  -- Saldo & Token Poin
  token_points integer not null default 0,
  escrow_balance integer not null default 0,

  -- Rekening Tujuan Penarikan Saldo (Withdraw)
  payout_bank text,
  payout_account_number text,
  payout_account_name text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists stores_owner_id_idx on public.stores (owner_id);
create unique index if not exists stores_slug_idx on public.stores (slug);

-- Pastikan kolom account_status tersedia jika tabel stores sudah dibuat sebelumnya
alter table public.stores
  add column if not exists account_status text not null default 'ACTIVE';
alter table public.stores
  add column if not exists maps_url text;
alter table public.stores
  add column if not exists delivery_fee integer not null default 0;
alter table public.stores
  add column if not exists free_delivery_min integer not null default 0;
alter table public.stores
  add column if not exists telegram_chat_id text;
alter table public.stores drop constraint if exists stores_account_status_check;
alter table public.stores
  add constraint stores_account_status_check
  check (account_status in ('ACTIVE', 'PENDING_APPROVAL', 'SUSPENDED'));

-- ----------------------------------------------------------------------------
-- 2. TABEL SERVICES (Daftar Layanan per Toko)
-- ----------------------------------------------------------------------------
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  subtitle text not null,
  estimated_duration text not null default '2 Hari',
  price integer not null check (price >= 0),
  unit text not null default 'kg' check (unit in ('kg', 'item', 'paket')),
  icon_key text not null default 'shirt' check (icon_key in ('shirt', 'washer', 'bolt', 'scooter')),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists services_store_id_idx on public.services (store_id);

-- ----------------------------------------------------------------------------
-- 3. TABEL CUSTOMERS (Pelanggan Tanpa Login per Toko, Kunci = Nomor HP)
-- ----------------------------------------------------------------------------
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  phone text not null,
  name text not null,
  address text not null,
  deposit_balance integer not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, phone)
);

create index if not exists customers_store_phone_idx on public.customers (store_id, phone);

-- ----------------------------------------------------------------------------
-- 4. TABEL ORDERS (Pesanan Online Link-in-Bio & Kasir Walk-in Manual)
-- ----------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  order_code text not null unique,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  customer_address text not null,
  service_id uuid references public.services(id) on delete set null,
  service_name text not null,
  quantity numeric(10, 2) not null default 1,
  unit text not null default 'kg',
  total_price integer not null default 0,
  paid_amount integer not null default 0,
  pickup_type text not null default 'pickup_delivery' check (pickup_type in ('pickup_delivery', 'drop_off')),
  order_source text not null default 'online' check (order_source in ('online', 'manual')),
  status text not null default 'received' check (status in ('received', 'washing', 'ironing', 'ready', 'delivering', 'completed', 'cancelled')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'paid')),
  payment_method text not null default 'cash' check (payment_method in ('cash', 'qris_escrow', 'deposit')),
  is_weight_confirmed boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_store_id_idx on public.orders (store_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 5. TABEL PAYMENT_INTENTS (Tagihan QRIS Platform + Kode Unik Payhook Android)
-- ----------------------------------------------------------------------------
-- Rentang Kode Unik:
--   - 'order'         : 10  - 250  (Pelanggan bayar order ke Escrow)
--   - 'token_deposit' : 50  - 200  (Owner isi Token Poin, min Rp1.000 = 10 poin)
--   - 'subscription'  : 500 - 999  (Owner bayar Langganan Pro Rp99.000/bulan)
create table if not exists public.payment_intents (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  intent_type text not null check (intent_type in ('order', 'token_deposit', 'subscription')),
  base_amount integer not null check (base_amount > 0),
  unique_code integer not null check (unique_code >= 10 and unique_code <= 999),
  total_amount integer not null check (total_amount > 0),
  token_amount integer not null default 0,
  status text not null default 'PENDING' check (status in ('PENDING', 'PAID', 'EXPIRED')),
  expires_at timestamptz not null,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists payment_intents_pending_amount_idx
  on public.payment_intents (status, total_amount)
  where status = 'PENDING';

-- ----------------------------------------------------------------------------
-- 6. TABEL WITHDRAWALS (Riwayat Penarikan Saldo Escrow oleh Pemilik)
-- ----------------------------------------------------------------------------
create table if not exists public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  gross_amount integer not null check (gross_amount > 0),
  fee_percent numeric(4, 2) not null default 2,
  fee_amount integer not null default 0,
  net_amount integer not null check (net_amount >= 0),
  bank_name text not null,
  account_number text not null,
  account_name text not null,
  status text not null default 'pending' check (status in ('pending', 'completed', 'rejected')),
  created_at timestamptz not null default now()
);

create index if not exists withdrawals_store_id_idx on public.withdrawals (store_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 7. TABEL EXPENSES (Catatan Pengeluaran Operasional Toko)
-- ----------------------------------------------------------------------------
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  title text not null,
  amount integer not null check (amount >= 0),
  created_at timestamptz not null default now()
);

create index if not exists expenses_store_id_idx on public.expenses (store_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 8. TABEL PLATFORM_SETTINGS (Pengaturan Global SaaS dari Master Portal)
-- ----------------------------------------------------------------------------
create table if not exists public.platform_settings (
  id text primary key default 'global',
  platform_name text not null default 'eCuci Link-in-Bio',
  production_domain text not null default 'https://ecuci.id',
  maintenance_mode boolean not null default false,
  maintenance_message text not null default 'Sistem eCuci sedang dalam pemeliharaan berkala untuk peningkatan layanan. Pemesanan sementara ditutup dan akan segera dibuka kembali.',
  broadcast_enabled boolean not null default false,
  broadcast_title text not null default 'Pemberitahuan Resmi eCuci',
  broadcast_message text not null default '',
  min_withdraw_amount integer not null default 10000,
  free_withdraw_fee_percent numeric(4, 2) not null default 2,
  pro_plan_price integer not null default 99000,
  registration_policy text not null default 'INSTANT' check (registration_policy in ('INSTANT', 'APPROVAL_NEEDED')),
  helpdesk_whatsapp text not null default '6281234567890',
  helpdesk_email text not null default 'support@ecuci.id',
  instagram_url text not null default 'https://instagram.com/ecuci.id',
  tiktok_url text not null default 'https://tiktok.com/@ecuci.id',
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (id)
values ('global')
on conflict (id) do nothing;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- Pemilik yang login Google hanya bisa mengakses data tokonya sendiri.
-- Akses pelanggan tanpa login & webhook Payhook ditangani aman oleh API Server.
-- ============================================================================

alter table public.stores enable row level security;
alter table public.services enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.payment_intents enable row level security;
alter table public.withdrawals enable row level security;
alter table public.expenses enable row level security;
alter table public.platform_settings enable row level security;

drop policy if exists "Public reads platform settings" on public.platform_settings;
create policy "Public reads platform settings"
  on public.platform_settings for select
  to anon, authenticated
  using (true);

-- Stores: Owner hanya baca/ubah tokonya sendiri
drop policy if exists "Owner manages own store" on public.stores;
create policy "Owner manages own store"
  on public.stores for all
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- Services: Publik bisa baca layanan aktif; Owner kelola layanan tokonya
drop policy if exists "Public reads active services" on public.services;
create policy "Public reads active services"
  on public.services for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists "Owner manages own services" on public.services;
create policy "Owner manages own services"
  on public.services for all
  to authenticated
  using (store_id in (select id from public.stores where owner_id = auth.uid()))
  with check (store_id in (select id from public.stores where owner_id = auth.uid()));

-- Customers: Owner kelola pelanggan tokonya
drop policy if exists "Owner manages own customers" on public.customers;
create policy "Owner manages own customers"
  on public.customers for all
  to authenticated
  using (store_id in (select id from public.stores where owner_id = auth.uid()))
  with check (store_id in (select id from public.stores where owner_id = auth.uid()));

-- Orders: Owner kelola pesanan tokonya
drop policy if exists "Owner manages own orders" on public.orders;
create policy "Owner manages own orders"
  on public.orders for all
  to authenticated
  using (store_id in (select id from public.stores where owner_id = auth.uid()))
  with check (store_id in (select id from public.stores where owner_id = auth.uid()));

-- Payment Intents: Owner baca tagihan tokonya
drop policy if exists "Owner reads own payment intents" on public.payment_intents;
create policy "Owner reads own payment intents"
  on public.payment_intents for select
  to authenticated
  using (store_id in (select id from public.stores where owner_id = auth.uid()));

-- Withdrawals: Owner baca/ajukan penarikan tokonya
drop policy if exists "Owner manages own withdrawals" on public.withdrawals;
create policy "Owner manages own withdrawals"
  on public.withdrawals for all
  to authenticated
  using (store_id in (select id from public.stores where owner_id = auth.uid()))
  with check (store_id in (select id from public.stores where owner_id = auth.uid()));

-- Expenses: Owner kelola pengeluaran tokonya
alter table public.orders
  add column if not exists is_weight_confirmed boolean not null default false;
alter table public.orders
  add column if not exists paid_amount integer not null default 0;

-- ============================================================================
-- FUNGSI RPC ATOMIC UNTUK SALDO ESCROW & TOKEN POIN (Mencegah Race Condition)
-- ============================================================================
create or replace function public.increment_store_balances(
  p_store_id uuid,
  p_escrow_delta integer default 0,
  p_token_delta integer default 0
)
returns void
language plpgsql
security definer
as $$
begin
  update public.stores
  set
    escrow_balance = greatest(0, escrow_balance + p_escrow_delta),
    token_points = greatest(0, token_points + p_token_delta),
    updated_at = now()
  where id = p_store_id;
end;
$$;

create or replace function public.deduct_manual_order_tokens(
  p_store_id uuid,
  p_cost integer default 2
)
returns integer
language plpgsql
security definer
as $$
declare
  v_remaining integer;
begin
  update public.stores
  set
    token_points = token_points - p_cost,
    updated_at = now()
  where id = p_store_id and token_points >= p_cost
  returning token_points into v_remaining;

  if not found then
    return -1;
  end if;
  return v_remaining;
end;
$$;

drop policy if exists "Owner manages own expenses" on public.expenses;
create policy "Owner manages own expenses"
  on public.expenses for all
  to authenticated
  using (store_id in (select id from public.stores where owner_id = auth.uid()))
  with check (store_id in (select id from public.stores where owner_id = auth.uid()));

-- Tambahan Kolom & Tabel Fitur Industri (#4, #5, #6, #7, #8, #10)
alter table public.stores
  add column if not exists open_hour text not null default '08:00',
  add column if not exists close_hour text not null default '21:00',
  add column if not exists is_open_override boolean;

alter table public.orders
  add column if not exists qc_photo_url text,
  add column if not exists promo_code text,
  add column if not exists discount_amount integer not null default 0;

create table if not exists public.deposit_mutations (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  type text not null check (type in ('topup', 'deduct', 'refund')),
  amount integer not null,
  balance_after integer not null default 0,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists deposit_mutations_customer_idx
  on public.deposit_mutations (store_id, customer_id, created_at desc);

alter table public.deposit_mutations enable row level security;
drop policy if exists "Owner manages own deposit mutations" on public.deposit_mutations;
create policy "Owner manages own deposit mutations"
  on public.deposit_mutations for all
  to authenticated
  using (store_id in (select id from public.stores where owner_id = auth.uid()))
  with check (store_id in (select id from public.stores where owner_id = auth.uid()));

create table if not exists public.promos (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  code text not null,
  discount_type text not null check (discount_type in ('percent', 'fixed')),
  discount_value integer not null check (discount_value > 0),
  min_order integer not null default 0,
  max_discount integer not null default 0,
  usage_limit integer not null default 0,
  used_count integer not null default 0,
  is_active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  unique (store_id, code)
);

create index if not exists promos_store_idx on public.promos (store_id, is_active);

alter table public.promos enable row level security;
drop policy if exists "Owner manages own promos" on public.promos;
create policy "Owner manages own promos"
  on public.promos for all
  to authenticated
  using (store_id in (select id from public.stores where owner_id = auth.uid()))
  with check (store_id in (select id from public.stores where owner_id = auth.uid()));

create table if not exists public.cash_shifts (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  opened_by text not null default 'Owner',
  opening_cash integer not null default 0,
  expected_cash integer not null default 0,
  actual_cash integer,
  difference integer,
  status text not null default 'open' check (status in ('open', 'closed')),
  notes text,
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);

create index if not exists cash_shifts_store_idx on public.cash_shifts (store_id, opened_at desc);

alter table public.cash_shifts enable row level security;
drop policy if exists "Owner manages own cash shifts" on public.cash_shifts;
create policy "Owner manages own cash shifts"
  on public.cash_shifts for all
  to authenticated
  using (store_id in (select id from public.stores where owner_id = auth.uid()))
  with check (store_id in (select id from public.stores where owner_id = auth.uid()));

create table if not exists public.store_staff (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  role text not null check (role in ('kasir', 'kurir')),
  pin text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists store_staff_store_idx on public.store_staff (store_id, is_active);

alter table public.store_staff enable row level security;
drop policy if exists "Owner manages own staff" on public.store_staff;
create policy "Owner manages own staff"
  on public.store_staff for all
  to authenticated
  using (store_id in (select id from public.stores where owner_id = auth.uid()))
  with check (store_id in (select id from public.stores where owner_id = auth.uid()));

alter table public.stores
  add column if not exists pickup_schedules text[] not null default array[
    'Secepatnya (Hari Ini)',
    'Pagi (08:00 - 11:00)',
    'Siang (12:00 - 15:00)',
    'Sore (16:00 - 19:00)'
  ]::text[];

alter table public.platform_settings
  add column if not exists announcements jsonb not null default '[]'::jsonb;
