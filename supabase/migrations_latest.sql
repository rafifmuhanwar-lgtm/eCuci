-- ============================================================================
-- E-CUCI INCREMENTAL SQL MIGRATION (GABUNGAN TERBARU)
-- Aman dijalankan sekaligus di SQL Editor Supabase untuk database yang sudah ada.
-- ============================================================================

-- 1. Kolom tambahan pada tabel stores (Maps, Ongkir, Telegram, Status Toko)
alter table public.stores
  add column if not exists maps_url text,
  add column if not exists delivery_fee integer not null default 0,
  add column if not exists free_delivery_min integer not null default 0,
  add column if not exists telegram_chat_id text,
  add column if not exists account_status text not null default 'ACTIVE';

alter table public.stores drop constraint if exists stores_account_status_check;
alter table public.stores
  add constraint stores_account_status_check
  check (account_status in ('ACTIVE', 'PENDING_APPROVAL', 'SUSPENDED'));

-- 2. Kolom & status tambahan pada tabel orders (Timbang, DP/Paid Amount, Cancelled)
alter table public.orders
  add column if not exists is_weight_confirmed boolean not null default false,
  add column if not exists paid_amount integer not null default 0;

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders
  add constraint orders_status_check
  check (status in ('received', 'washing', 'ironing', 'ready', 'delivering', 'completed', 'cancelled'));

-- 2b. Kolom estimasi durasi pada tabel services
alter table public.services
  add column if not exists estimated_duration text not null default '2 Hari';

-- 2c. Kolom saldo deposit member pada tabel customers & metode bayar deposit di orders
alter table public.customers
  add column if not exists deposit_balance integer not null default 0;

alter table public.orders drop constraint if exists orders_payment_method_check;
alter table public.orders
  add constraint orders_payment_method_check
  check (payment_method in ('cash', 'qris_escrow', 'deposit'));

-- 3. Tabel Pengaturan Global Platform (Master Portal)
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
  qris_mode text not null default 'qris1' check (qris_mode in ('qris1', 'qris2', 'mix')),
  qris_payload_1 text not null default '',
  qris_payload_2 text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.platform_settings
  add column if not exists qris_mode text not null default 'qris1',
  add column if not exists qris_payload_1 text not null default '',
  add column if not exists qris_payload_2 text not null default '';

alter table public.platform_settings drop constraint if exists platform_settings_qris_mode_check;
alter table public.platform_settings
  add constraint platform_settings_qris_mode_check
  check (qris_mode in ('qris1', 'qris2', 'mix'));

insert into public.platform_settings (id)
values ('global')
on conflict (id) do nothing;

alter table public.platform_settings enable row level security;

drop policy if exists "Public reads platform settings" on public.platform_settings;
create policy "Public reads platform settings"
  on public.platform_settings for select
  to anon, authenticated
  using (true);

-- 4. Fungsi RPC Atomic untuk Saldo Escrow & Token Poin (Anti Race Condition)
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

-- 5. Jam Buka Toko (#10) & Foto QC / Promo di Pesanan (#4, #8)
alter table public.stores
  add column if not exists open_hour text not null default '08:00',
  add column if not exists close_hour text not null default '21:00',
  add column if not exists is_open_override boolean;

alter table public.orders
  add column if not exists qc_photo_url text,
  add column if not exists promo_code text,
  add column if not exists discount_amount integer not null default 0;

-- 6. Riwayat Mutasi Deposit Member (#7)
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

-- 7. Kode Promo & Diskon (#8)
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

-- 8. Tutup Kasir Harian & Rekonsiliasi Shift (#5)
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

-- 9. Multi-Akun Pegawai: Kasir & Kurir (#6)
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

-- 10. Slot Jadwal Antar Jemput Dinamis per Toko
alter table public.stores
  add column if not exists pickup_schedules text[] not null default array[
    'Secepatnya (Hari Ini)',
    'Pagi (08:00 - 11:00)',
    'Siang (12:00 - 15:00)',
    'Sore (16:00 - 19:00)'
  ]::text[];

-- 11. Multi-Pengumuman / Iklan Popup dari Master Portal
alter table public.platform_settings
  add column if not exists announcements jsonb not null default '[]'::jsonb;
$$;
