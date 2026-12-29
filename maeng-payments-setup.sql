-- MAENG manual BCA transfer setup. Run in Supabase SQL Editor.
-- Review existing transactions table first; this script adds missing payment columns.

create extension if not exists pgcrypto;

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_code text not null check (plan_code in ('premium_1_month','premium_3_months','premium_lifetime')),
  amount integer not null check (amount in (20000,50000,200000)),
  status text not null default 'pending' check (status in ('pending','paid','rejected')),
  payer_name text,
  transfer_note text,
  proof_path text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);

alter table public.transactions add column if not exists plan_code text;
alter table public.transactions add column if not exists payer_name text;
alter table public.transactions add column if not exists transfer_note text;
alter table public.transactions add column if not exists proof_path text;
alter table public.transactions add column if not exists reviewed_at timestamptz;
alter table public.transactions add column if not exists reviewed_by uuid references auth.users(id);

create table if not exists public.maeng_entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan_code text not null,
  active_until timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.transactions enable row level security;
alter table public.maeng_entitlements enable row level security;

drop policy if exists "Users can create own pending transactions" on public.transactions;
create policy "Users can create own pending transactions" on public.transactions
for insert to authenticated with check (auth.uid() = user_id and status = 'pending');

drop policy if exists "Users can read own transactions or admins all" on public.transactions;
create policy "Users can read own transactions or admins all" on public.transactions
for select to authenticated using (auth.uid() = user_id or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- User may only add/update their own proof fields while transaction remains pending.
drop policy if exists "Users can attach proof to own pending transaction" on public.transactions;
create policy "Users can attach proof to own pending transaction" on public.transactions
for update to authenticated
using (auth.uid() = user_id and status = 'pending')
with check (auth.uid() = user_id and status = 'pending');

-- Prevent a buyer from changing the price, plan, owner, or payment status after creating a bill.
create or replace function public.maeng_guard_customer_transaction_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    if new.user_id is distinct from old.user_id
      or new.amount is distinct from old.amount
      or new.plan_code is distinct from old.plan_code
      or new.status is distinct from old.status
      or new.reviewed_at is distinct from old.reviewed_at
      or new.reviewed_by is distinct from old.reviewed_by then
      raise exception 'Pelanggan hanya boleh mengirim detail dan bukti transfer';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists maeng_guard_customer_transaction_update on public.transactions;
create trigger maeng_guard_customer_transaction_update
before update on public.transactions
for each row execute function public.maeng_guard_customer_transaction_update();

-- Entitlements can be read by their owner; writes are only through the admin RPC below.
drop policy if exists "Users read own entitlement" on public.maeng_entitlements;
create policy "Users read own entitlement" on public.maeng_entitlements
for select to authenticated using (auth.uid() = user_id or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs','payment-proofs',false,5242880,array['image/jpeg','image/png','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','application/pdf'];

drop policy if exists "Users upload own payment proofs" on storage.objects;
create policy "Users upload own payment proofs" on storage.objects
for insert to authenticated with check (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users update own payment proofs" on storage.objects;
create policy "Users update own payment proofs" on storage.objects
for update to authenticated using (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Owners and admins read payment proofs" on storage.objects;
create policy "Owners and admins read payment proofs" on storage.objects
for select to authenticated using (bucket_id = 'payment-proofs' and ((storage.foldername(name))[1] = auth.uid()::text or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'));

create or replace function public.maeng_review_payment(p_transaction_id uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  tx public.transactions%rowtype;
  until_at timestamptz;
begin
  if (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'Akses admin diperlukan';
  end if;
  if p_action not in ('approve','reject') then raise exception 'Aksi tidak valid'; end if;
  select * into tx from public.transactions where id = p_transaction_id for update;
  if not found then raise exception 'Transaksi tidak ditemukan'; end if;
  if tx.status <> 'pending' then raise exception 'Transaksi sudah diproses'; end if;
  if p_action = 'approve' then
    if tx.proof_path is null then raise exception 'Bukti transfer belum diunggah'; end if;
    if (tx.plan_code = 'premium_1_month' and tx.amount <> 20000)
      or (tx.plan_code = 'premium_3_months' and tx.amount <> 50000)
      or (tx.plan_code = 'premium_lifetime' and tx.amount <> 200000) then
      raise exception 'Paket dan nominal tidak cocok';
    end if;
    update public.transactions set status='paid', reviewed_at=now(), reviewed_by=auth.uid() where id=p_transaction_id;
    if tx.plan_code = 'premium_lifetime' then
      insert into public.maeng_entitlements(user_id,plan_code,active_until,updated_at)
      values(tx.user_id,tx.plan_code,null,now())
      on conflict(user_id) do update set plan_code=excluded.plan_code,active_until=null,updated_at=now();
    else
      until_at := greatest(now(), coalesce((select active_until from public.maeng_entitlements where user_id=tx.user_id), now()))
        + case when tx.plan_code='premium_1_month' then interval '1 month' else interval '3 months' end;
      insert into public.maeng_entitlements(user_id,plan_code,active_until,updated_at)
      values(tx.user_id,tx.plan_code,until_at,now())
      on conflict(user_id) do update set plan_code=excluded.plan_code,active_until=until_at,updated_at=now();
    end if;
  else
    update public.transactions set status='rejected', reviewed_at=now(), reviewed_by=auth.uid() where id=p_transaction_id;
  end if;
end;
$$;
revoke all on function public.maeng_review_payment(uuid,text) from public;
grant execute on function public.maeng_review_payment(uuid,text) to authenticated;

-- IMPORTANT: set admin role from a trusted Supabase admin environment only.
-- Example (replace with the admin user's UUID):
-- update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data,'{}'::jsonb) || '{"role":"admin"}'::jsonb where id = 'ADMIN-USER-UUID';


-- Permanent Premium entitlement for every account explicitly assigned admin role.
-- First set raw_app_meta_data.role='admin' using a trusted Supabase admin environment,
-- then run this block (or rerun the complete setup script).
insert into public.maeng_entitlements(user_id, plan_code, active_until, updated_at)
select id, 'premium_lifetime', null, now()
from auth.users
where raw_app_meta_data ->> 'role' = 'admin'
on conflict (user_id) do update
set plan_code = 'premium_lifetime', active_until = null, updated_at = now();


-- MAENG PREMIUM OVERLAY VAULT
-- Each saved overlay receives an opaque UUID URL. Public viewers can only
-- retrieve it through the RPC below, which re-checks the current entitlement.
create table if not exists public.maeng_overlay_configs (
  public_token uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  overlay_key text not null check (overlay_key in ('aurora','monolith','racer','botanical','holo')),
  config jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.maeng_overlay_configs enable row level security;

drop policy if exists "Members read own premium overlays" on public.maeng_overlay_configs;
create policy "Members read own premium overlays" on public.maeng_overlay_configs
for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Premium members create own overlays" on public.maeng_overlay_configs;
create policy "Premium members create own overlays" on public.maeng_overlay_configs
for insert to authenticated
with check (
  auth.uid() = user_id
  and exists (
    select 1 from public.maeng_entitlements e
    where e.user_id = auth.uid()
      and (e.active_until is null or e.active_until > now())
  )
);

drop policy if exists "Members delete own premium overlays" on public.maeng_overlay_configs;
create policy "Members delete own premium overlays" on public.maeng_overlay_configs
for delete to authenticated using (auth.uid() = user_id);

grant select, insert, delete on public.maeng_overlay_configs to authenticated;

create or replace function public.maeng_get_premium_overlay(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  payload jsonb;
begin
  select jsonb_build_object(
    'overlay_key', c.overlay_key,
    'config', c.config
  )
  into payload
  from public.maeng_overlay_configs c
  join public.maeng_entitlements e on e.user_id = c.user_id
  where c.public_token = p_token
    and (e.active_until is null or e.active_until > now());

  return payload;
end;
$$;

revoke all on function public.maeng_get_premium_overlay(uuid) from public;
grant execute on function public.maeng_get_premium_overlay(uuid) to anon, authenticated;
