# Supabase Trigger + Gmail SMTP Alert Setup (`kaithalapuramhemanth2520@gmail.com`)

Every `INSERT` into `public.upshift_enquiries` fires a **Supabase Postgres Trigger** (`trg_upshift_enquiries_alert` in `supabase/trigger-setup.sql`), which invokes the `send-enquiry-email` Supabase Edge Function to send a **New Registration Alert** directly via **Gmail SMTP (`smtp.gmail.com:465`)** — no third-party email API required.

## 1. Create a Google App Password (for Gmail SMTP)
1. Enable **2-Step Verification** on your Google Account (`kaithalapuramhemanth2520@gmail.com`).
2. Go to https://myaccount.google.com/apppasswords, create an app password named `UpShift Supabase`, and copy the 16-character password (remove spaces).

## 2. Set SMTP secrets & deploy the Edge Function
Run from `c:\Users\kaith\Downloads\upshiftportfolio`:

```powershell
npx supabase login

npx supabase secrets set --project-ref rocxmnrhvwgnoqgizsql `
  SMTP_USER="kaithalapuramhemanth2520@gmail.com" `
  SMTP_PASS="your16charapppassword" `
  MAIL_TO="kaithalapuramhemanth2520@gmail.com" `
  WEBHOOK_SECRET="choose-any-long-random-secret"

npx supabase functions deploy send-enquiry-email `
  --project-ref rocxmnrhvwgnoqgizsql `
  --no-verify-jwt
```

*(Alternative without CLI: in **Supabase Dashboard → Edge Functions**, create `send-enquiry-email`, paste `supabase/functions/send-enquiry-email/index.ts`, turn off **Verify JWT**, and add `SMTP_USER`, `SMTP_PASS`, `MAIL_TO`, and `WEBHOOK_SECRET` under **Edge Functions → Secrets**.)*

## 3. Create the Postgres Trigger in Supabase SQL Editor
1. Open **Supabase Dashboard → SQL Editor → New query**.
2. Paste the contents of `supabase/trigger-setup.sql`.
3. Replace `REPLACE_WITH_YOUR_WEBHOOK_SECRET` with the exact `WEBHOOK_SECRET` from Step 2.
4. Click **Run**.

## 4. Test
Submit a registration in `UpShift Portfolio - Main.html` (works locally or on any live domain):
1. Check **Table Editor → `upshift_enquiries`** for the new row.
2. Check **Edge Functions → `send-enquiry-email` → Logs** for a `200` response.
3. Check **`kaithalapuramhemanth2520@gmail.com`** for the **New Registration Alert** email.

*(When ready for production, update `MAIL_TO` secret to `support@theaischool.co`.)*
