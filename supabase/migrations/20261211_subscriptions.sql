-- Subscriptions for MINTLY. Users can read their own rows and submit payment claims.
-- Only the project owner (Supabase dashboard / SQL editor) can approve a claim.
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null check (plan in ('monthly','yearly')),
  active_until timestamptz not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.payment_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  plan text not null check (plan in ('monthly','yearly')),
  method text not null check (method in ('skrill','easypaisa','remitly')),
  reference text not null check (char_length(reference) between 3 and 120),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

alter table public.subscriptions enable row level security;
alter table public.payment_claims enable row level security;

drop policy if exists "read own subscription" on public.subscriptions;
create policy "read own subscription" on public.subscriptions for select to authenticated using (user_id = auth.uid());

drop policy if exists "read own claims" on public.payment_claims;
create policy "read own claims" on public.payment_claims for select to authenticated using (user_id = auth.uid());

drop policy if exists "submit own claims" on public.payment_claims;
create policy "submit own claims" on public.payment_claims for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending');

create or replace function public.apply_approved_claim() returns trigger
language plpgsql security definer set search_path = public as $$
declare span interval;
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    span := case new.plan when 'yearly' then interval '366 days' else interval '31 days' end;
    insert into public.subscriptions (user_id, plan, active_until)
      values (new.user_id, new.plan, now() + span)
    on conflict (user_id) do update
      set plan = excluded.plan,
          active_until = greatest(public.subscriptions.active_until, now()) + span,
          updated_at = now();
    new.decided_at := now();
  elsif new.status = 'rejected' and old.status is distinct from 'rejected' then
    new.decided_at := now();
  end if;
  return new;
end $$;

drop trigger if exists payment_claims_apply on public.payment_claims;
create trigger payment_claims_apply before update on public.payment_claims
  for each row execute function public.apply_approved_claim();
