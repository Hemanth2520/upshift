-- Run once in the UpShift project's Supabase SQL Editor.
begin;
create table public.upshift_enquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  full_name text not null check (length(full_name) between 1 and 100 and full_name ~ '[^[:space:]]'),
  business_name text not null check (length(business_name) between 1 and 150 and business_name ~ '[^[:space:]]'),
  phone text not null check (phone ~ '^[0-9+(). -]{7,32}$' and length(regexp_replace(phone, '[^0-9]', '', 'g')) >= 7),
  plan text not null check (plan in ('Starter', 'Business', 'Business Plus'))
);
alter table public.upshift_enquiries enable row level security;
revoke all on public.upshift_enquiries from public, anon, authenticated;
grant insert (full_name, business_name, phone, plan) on public.upshift_enquiries to anon;
create policy submit_enquiry on public.upshift_enquiries for insert to anon
  with check (length(btrim(full_name)) > 0 and length(btrim(business_name)) > 0);
commit;
