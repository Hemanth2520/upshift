# UpShift for MSMEs — Portfolio & Enquiry Website

A fast, responsive, single-page portfolio and lead-capture website for **UpShift** — showcasing MSME growth plans (**Starter**, **Business**, **Business Plus**), real client work (posters, reels, WhatsApp demos, and banners), and a Supabase-backed enquiry form with automated Hostinger SMTP email notifications.

---

## Project Structure

```text
upshiftportfolio/
├── index.html                                    # Main single-file bundled web application
├── contact-setup.sql                             # Supabase SQL schema + RLS policy for upshift_enquiries
├── README.md                                     # Project documentation
├── assests/                                      # Portfolio media & brand logo (25 active files)
│   ├── upshift-logo.png                          # Navbar logo (UpShift fox mascot + wordmark)
│   ├── *.png / *.jpeg                            # 4:5 client posters & 16:9 wide banners
│   ├── *.mp4                                     # Client reels & WhatsApp / WhatsApp Shop demos
│   └── thumbs/                                   # 8 pre-extracted JPEG poster thumbnails for videos
└── supabase/
    ├── SETUP_EMAIL_WEBHOOK.md                    # Step-by-step Gmail SMTP & Edge Function setup guide
    └── functions/
        └── send-enquiry-email/
            └── index.ts                          # Supabase Edge Function (Hostinger SMTP via Nodemailer)
```

---

## Key Features

### 1. Hero & Pricing Plans
- Sticky responsive navigation bar (`UpShift` logo, **Our work**, **Contact Us**; mobile bottom quick-actions bar on `<= 640px`).
- Three aligned plan cards (**Starter**, **Business**, **Business Plus**) with matched price baselines, GST footnotes, and direct filter links into the portfolio section.

### 2. Portfolio Carousels (`#work`)
- Interactive plan filter tabs (**All plans**, **Starter**, **Business**, **Business Plus**), horizontal swipe carousels, and left/right scroll buttons.
- **Single reusable card component** (`<article class="{{ card.cardClass }}">`) rendered via `<sc-for>` in `x-dc`:
  - **Standard cards (`work-card`):** `4:5` media frame (`260px × 325px` on desktop) for posters, reels, and WhatsApp demos.
  - **Wide banner cards (`work-card work-banner`):** `16:9` media frame (`578px × 325px` on desktop) matching the exact height of adjacent `4:5` cards.
  - **Blurred backdrop:** Full media displayed with `object-fit: contain` over an enlarged, blurred, darkened copy (`object-fit: cover`, `blur(24px) brightness(0.68)`), eliminating grey bands and black letterbox bars.
  - **Single-active-video playback:** Video cards show a custom centred play button over their `assests/thumbs/*.jpg` poster; clicking Play reveals native controls and pauses any other playing video automatically.
- **27 cards across 3 plans** (9 per plan: alternating posters, reels, WhatsApp demos, and a wide 16:9 banner at the end of each row), with no same-brand posters placed side by side.

### 3. Contact Form & Automated Email Notifications (`#contact`)
- **Contact details:** Phone / WhatsApp (`+91 90000 66547`) and Office Address (`T-hub 2.0, Knowledge City, Hyderabad, Telangana, 500081`).
- **End-to-end submission flow:**
  ```text
  Visitor submits #upshift-contact form (index.html)
      │
      ▼  POST /rest/v1/upshift_enquiries (Supabase publishable key + INSERT-only RLS)
  public.upshift_enquiries (PostgreSQL)
      │
      ▼  AFTER INSERT trigger (on_upshift_enquiry_insert via pg_net)
  Supabase Edge Function: send-enquiry-email
      │
      ▼  Hostinger SMTP (smtp.hostinger.com:465 via Nodemailer)
  Formatted enquiry email delivered to MAIL_TO
  ```
- **Security:** `public.upshift_enquiries` uses Row Level Security with `INSERT`-only permission for `anon` (`SELECT`/`UPDATE`/`DELETE` revoked). Email credentials (`SMTP_USER`, `SMTP_PASS`, `MAIL_TO`) live exclusively in encrypted **Supabase Edge Function Secrets** — never in client code or Git.

---

## Local Development & Preview

Serve the project directory over HTTP (recommended so relative media paths and fonts load cleanly):

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

Then open **http://127.0.0.1:8765/** in your browser.

---

## Backend Setup (Supabase + Hostinger SMTP)

1. **Create the table & RLS policies:** Run [contact-setup.sql](contact-setup.sql) once in the Supabase **SQL Editor**.
2. **Add Edge Function Secrets** (**Supabase Dashboard → Edge Functions → Secrets**):
   - `SMTP_USER` — Hostinger mailbox (`cro1@theaischool.co`)
   - `SMTP_PASS` — Hostinger mailbox password for `cro1@theaischool.co`
   - `MAIL_TO` — Destination inbox (`cro1@theaischool.co`)
   - `WEBHOOK_SECRET` *(optional)* — Shared secret checked against the `x-webhook-secret` header
3. **Deploy the Edge Function:** Deploy `supabase/functions/send-enquiry-email/index.ts` as `send-enquiry-email` with **Enforce JWT verification** turned **OFF**.
4. **Attach the database trigger:** Create the `pg_net` `AFTER INSERT` trigger on `public.upshift_enquiries` calling `https://<project-ref>.supabase.co/functions/v1/send-enquiry-email`.

See [supabase/SETUP_EMAIL_WEBHOOK.md](supabase/SETUP_EMAIL_WEBHOOK.md) for the full step-by-step instructions.

---

## Architecture Note (`index.html`)

`index.html` is a self-contained bundled document:
- The outer `<head>` holds the `<meta name="viewport">` tag and the `#upshift-contact` Supabase submit listener (attached to `document` so it persists after unpacking).
- `<script type="__bundler/manifest">` stores bundled fonts and base assets.
- `<script type="__bundler/template">` stores the JSON-encoded page HTML, responsive CSS, and `<script type="text/x-dc">` component logic (`planSections`, `makeCard`, filter state, and video playback state).
- All portfolio images, videos, thumbnails, and the navbar logo are loaded via relative paths from `assests/` so the HTML stays lightweight.

---

## Deployment & Repositories

- **Primary remote (`origin`):** https://github.com/theaischool01/Upshift-MSMEs
- **Secondary remote (`hemanth`):** https://github.com/Hemanth2520/upshift
- **Static hosting (Vercel / Netlify / GitHub Pages):** Deploy directly from the `main` branch — `index.html` is at the repository root and requires no build step.
