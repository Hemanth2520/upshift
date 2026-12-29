-- Run once in the UpShift project's Supabase SQL Editor.
begin;

create table if not exists public.upshift_enquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  full_name text not null check (length(full_name) between 1 and 100 and full_name ~ '[^[:space:]]'),
  business_name text not null check (length(business_name) between 1 and 150 and business_name ~ '[^[:space:]]'),
  phone text not null check (phone ~ '^[0-9+(). -]{7,32}$' and length(regexp_replace(phone, '[^0-9]', '', 'g')) >= 7),
  industry text not null default '' check (length(industry) <= 100),
  location text not null default '' check (length(location) <= 150),
  plan text not null check (plan in ('Starter', 'Business', 'Business Plus'))
);

-- Safe migration if the table already existed before industry & location were added:
alter table public.upshift_enquiries
  add column if not exists industry text not null default '' check (length(industry) <= 100),
  add column if not exists location text not null default '' check (length(location) <= 150);

alter table public.upshift_enquiries enable row level security;
revoke all on public.upshift_enquiries from public, anon, authenticated;
grant insert (full_name, business_name, phone, industry, location, plan) on public.upshift_enquiries to anon;

drop policy if exists submit_enquiry on public.upshift_enquiries;
create policy submit_enquiry on public.upshift_enquiries for insert to anon
  with check (length(btrim(full_name)) > 0 and length(btrim(business_name)) > 0);

-- Email notification trigger (sends full NEW row, including industry & location, via Edge Function)
create extension if not exists pg_net;

create or replace function public.notify_enquiry_email()
returns trigger
language plpgsql
security definer
as $$
begin
  perform net.http_post(
    url := 'https://djbjvswwxxfexbtvdghh.supabase.co/functions/v1/send-enquiry-email',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object(
      'type', 'INSERT',
      'table', TG_TABLE_NAME,
      'schema', TG_TABLE_SCHEMA,
      'record', to_jsonb(NEW)
    )
  );
  return NEW;
end;
$$;

drop trigger if exists on_upshift_enquiry_insert on public.upshift_enquiries;
create trigger on_upshift_enquiry_insert
  after insert on public.upshift_enquiries
  for each row
  execute function public.notify_enquiry_email();

commit;
