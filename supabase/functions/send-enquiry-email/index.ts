// Supabase Edge Function: send-enquiry-email
// Triggered on INSERT into public.upshift_enquiries (via pg_net trigger or Database Webhook).
// Sends emails via Hostinger SMTP (smtp.hostinger.com:465, SSL/TLS) using cro1@theaischool.co.
//
// Required Supabase Edge Function Secrets:
//   SMTP_USER      = cro1@theaischool.co
//   SMTP_PASS      = Hostinger mailbox password for cro1@theaischool.co
// Optional Secrets:
//   MAIL_TO        = recipient email (default: cro1@theaischool.co)
//   SMTP_HOST      = SMTP server host (default: smtp.hostinger.com)
//   SMTP_PORT      = SMTP port (default: 465)
//   WEBHOOK_SECRET = shared secret checked against x-webhook-secret header

import nodemailer from "npm:nodemailer@6.9.16";

interface EnquiryRecord {
  id?: string;
  created_at?: string;
  full_name?: string;
  business_name?: string;
  phone?: string;
  industry?: string;
  location?: string;
  plan?: string;
}

interface WebhookPayload {
  type?: string;
  table?: string;
  schema?: string;
  record?: EnquiryRecord;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const expectedSecret = Deno.env.get("WEBHOOK_SECRET");
  if (expectedSecret) {
    const providedSecret = req.headers.get("x-webhook-secret");
    if (providedSecret !== expectedSecret) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }
  }

  const smtpHost = (Deno.env.get("SMTP_HOST") || "smtp.hostinger.com").trim();
  const smtpPort = Number(Deno.env.get("SMTP_PORT") || "465");
  const smtpUser = (Deno.env.get("SMTP_USER") || "cro1@theaischool.co").trim();
  const smtpPass = Deno.env.get("SMTP_PASS") || "";

  if (!smtpUser || !smtpPass) {
    return jsonResponse(
      { error: "Missing SMTP_USER or SMTP_PASS secret in Supabase Edge Function" },
      500,
    );
  }

  let payload: WebhookPayload;
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON payload" }, 400);
  }

  const record = payload.record;
  if (!record || !record.full_name || !record.business_name || !record.phone || !record.plan) {
    return jsonResponse({ error: "Missing enquiry fields in webhook record" }, 400);
  }

  const name = String(record.full_name).trim();
  const business = String(record.business_name).trim();
  const phone = String(record.phone).trim();
  const industry = String(record.industry || "").trim();
  const location = String(record.location || "").trim();
  const plan = String(record.plan).trim();
  const submittedAt = record.created_at
    ? new Date(record.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })
    : new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

  const planLabels: Record<string, string> = {
    Starter: "Starter – ₹499 + GST (One-time offer)",
    Business: "Business – ₹4,999/month + GST",
    "Business Plus": "Business Plus – ₹9,999/month + GST",
  };
  const planDisplay = planLabels[plan] || plan;

  const mailTo = (Deno.env.get("MAIL_TO") || "cro1@theaischool.co").trim();
  const subject = `UpShift Enquiry - ${plan} (${name})`;

  const fields: Array<[string, string]> = [
    ["Full Name", name],
    ["Business Name", business],
    ["Mobile Number / WhatsApp", phone],
    ...(industry ? [["Business Industry", industry] as [string, string]] : []),
    ...(location ? [["Business Location", location] as [string, string]] : []),
    ["Plan Interested In", planDisplay],
    ["Submitted (IST)", submittedAt],
  ];

  const text = [
    "Hello,",
    "",
    "A new form has been submitted on your website. Details below.",
    "",
    ...fields.flatMap(([label, value]) => [label, value, ""]),
  ].join("\n").trim();

  const fieldBlocks = fields
    .map(
      ([label, value], idx) => `
        <div style="margin:${idx === fields.length - 1 ? "0" : "0 0 18px 0"};">
          <div style="font-size:13px;font-weight:700;color:#2342B5;margin:0 0 4px 0;">${escapeHtml(label)}</div>
          <div style="font-size:15px;line-height:1.45;color:#222222;margin:0;">${escapeHtml(value)}</div>
        </div>`,
    )
    .join("");

  const html = `
    <div style="background:#F6F7F9;padding:28px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#222222;">
      <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #EAECEF;border-radius:10px;padding:28px 32px;">
        <p style="margin:0 0 14px 0;font-size:15px;line-height:1.5;color:#222222;">Hello,</p>
        <p style="margin:0 0 26px 0;font-size:15px;line-height:1.5;color:#222222;">A new form has been submitted on your website. Details below.</p>
        ${fieldBlocks}
      </div>
    </div>
  `.trim();

  try {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    const info = await transporter.sendMail({
      from: `UpShift Enquiries <${smtpUser}>`,
      to: mailTo,
      subject,
      text,
      html,
    });

    return jsonResponse({ ok: true, messageId: info.messageId ?? null }, 200);
  } catch (err) {
    console.error("[send-enquiry-email] Hostinger SMTP error:", err);
    return jsonResponse(
      { error: "Failed to send email via Hostinger SMTP", details: String(err) },
      502,
    );
  }
});
