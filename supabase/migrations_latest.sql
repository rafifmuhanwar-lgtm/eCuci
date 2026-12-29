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
