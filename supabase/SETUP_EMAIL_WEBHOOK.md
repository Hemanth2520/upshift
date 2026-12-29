# Supabase Hostinger SMTP Email Setup (`cro1@theaischool.co`)

Every time a visitor submits the **Contact Us** form in `index.html`, the row is inserted into `public.upshift_enquiries` in Supabase. Your Postgres `AFTER INSERT` trigger then calls the `send-enquiry-email` Edge Function, which sends the formatted enquiry email via **Hostinger SMTP** (`smtp.hostinger.com`, port `465`, SSL/TLS) from **`cro1@theaischool.co`**.

## 1. Add Secrets in Supabase Dashboard
Go to **Supabase Dashboard → Edge Functions → Secrets** and add:
- **`SMTP_USER`** = `cro1@theaischool.co`
- **`SMTP_PASS`** = your Hostinger mailbox password for `cro1@theaischool.co`
- **`MAIL_TO`** = `cro1@theaischool.co`

*(Optional: `SMTP_HOST` defaults to `smtp.hostinger.com` and `SMTP_PORT` defaults to `465`.)*

Click **Save**.

## 2. Deploy the Edge Function
1. Go to **Supabase Dashboard → Edge Functions → Deploy a new function → Via Editor** (or edit `send-enquiry-email`).
2. Name it **`send-enquiry-email`** and paste the full contents of `supabase/functions/send-enquiry-email/index.ts`.
3. Click **Deploy**, and in **Details / Settings** turn **OFF** **Enforce JWT verification**.

## 3. Create the Table & `pg_net` Trigger (New Supabase Project)
1. In **SQL Editor**, run `contact-setup.sql` to create `public.upshift_enquiries` and its RLS policies.
2. In **SQL Editor**, run the trigger SQL (replacing `<YOUR_PROJECT_REF>` with your new Supabase project ref):

```sql
create extension if not exists pg_net;

create or replace function public.notify_enquiry_email()
returns trigger
language plpgsql
security definer
as $$
begin
  perform net.http_post(
    url := 'https://<YOUR_PROJECT_REF>.supabase.co/functions/v1/send-enquiry-email',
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
```

## 4. Test
Submit a test enquiry in `index.html` and check **`MAIL_TO`** (and **Edge Functions → `send-enquiry-email` → Logs** for a `200` status).
