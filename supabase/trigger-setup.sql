-- Run once in the Supabase SQL Editor for project rocxmnrhvwgnoqgizsql.
-- Before running, replace REPLACE_WITH_YOUR_WEBHOOK_SECRET below with the exact
-- WEBHOOK_SECRET you set for the send-enquiry-email Edge Function.

begin;

create extension if not exists pg_net with schema extensions;

create or replace function public.notify_new_enquiry()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  webhook_secret text := 'REPLACE_WITH_YOUR_WEBHOOK_SECRET';
begin
  perform net.http_post(
    url := 'https://rocxmnrhvwgnoqgizsql.supabase.co/functions/v1/send-enquiry-email',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-webhook-secret', webhook_secret
    ),
    body := jsonb_build_object(
      'record', row_to_json(NEW)
    )
  );
  return NEW;
end;
$$;

drop trigger if exists trg_upshift_enquiries_alert on public.upshift_enquiries;

create trigger trg_upshift_enquiries_alert
  after insert on public.upshift_enquiries
  for each row
  execute function public.notify_new_enquiry();

commit;
