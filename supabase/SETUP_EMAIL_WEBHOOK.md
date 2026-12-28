# Supabase Email Webhook Setup (`kaithalapuramhemanth2520@gmail.com`)

Every time a visitor submits the **Contact Us** form in `UpShift Portfolio - Main.html`, the row is inserted into `public.upshift_enquiries` in Supabase (`rocxmnrhvwgnoqgizsql`). A Supabase **Database Webhook** then invokes the `send-enquiry-email` Edge Function automatically — so emails send reliably whether the HTML page is opened locally or from any live domain.

## 1. Create a free Resend API key
1. Sign up / log in at https://resend.com (free tier: 100 emails/day, 3,000/month).
2. Create an API key (`re_...`).
3. **Sender address:**
   - For production: verify `theaischool.co` in Resend (**Domains → Add Domain**) and use `MAIL_FROM="UpShift Enquiries <noreply@theaischool.co>"`.
   - For quick testing (if your Resend account email is `kaithalapuramhemanth2520@gmail.com`): you can omit `MAIL_FROM` to use `onboarding@resend.dev` (no domain verification required).

## 2. Set secrets & deploy the Edge Function
Run from `c:\Users\kaith\Downloads\upshiftportfolio`:

```powershell
npx supabase login

npx supabase secrets set --project-ref rocxmnrhvwgnoqgizsql `
  RESEND_API_KEY="re_YOUR_KEY_HERE" `
  WEBHOOK_SECRET="choose-any-long-random-secret" `
  MAIL_TO="kaithalapuramhemanth2520@gmail.com" `
  MAIL_FROM="UpShift Enquiries <onboarding@resend.dev>"

npx supabase functions deploy send-enquiry-email `
  --project-ref rocxmnrhvwgnoqgizsql `
  --no-verify-jwt
```

*(Alternative without CLI: in **Supabase Dashboard → Edge Functions → Deploy a new function**, create `send-enquiry-email` and paste `supabase/functions/send-enquiry-email/index.ts`, disable **Verify JWT**, and add the secrets under **Edge Functions → Secrets**.)*

## 3. Connect the Database Webhook
In **Supabase Dashboard → Database → Webhooks → Create a new hook**:
- **Name:** `send_enquiry_email_on_insert`
- **Table:** `public.upshift_enquiries`
- **Events:** check **Insert** only
- **Type:** `Supabase Edge Functions`
- **Edge Function:** `send-enquiry-email`
- **HTTP Headers:** add header:
  - Name: `x-webhook-secret`
  - Value: `<the exact WEBHOOK_SECRET you set in Step 2>`
- Click **Create webhook**.

## 4. Test
Submit a test enquiry in `UpShift Portfolio - Main.html` (works locally or live):
1. Check **Supabase Dashboard → Table Editor → `upshift_enquiries`** to confirm the new row.
2. Check **Supabase Dashboard → Edge Functions → `send-enquiry-email` → Logs** for a `200` response.
3. Check **`kaithalapuramhemanth2520@gmail.com`** for the formatted enquiry email.
