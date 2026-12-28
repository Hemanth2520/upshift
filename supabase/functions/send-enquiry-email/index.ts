// Supabase Edge Function: send-enquiry-email
// Invoked by the Postgres AFTER INSERT trigger (supabase/trigger-setup.sql)
// on public.upshift_enquiries and sends an alert email directly via Gmail SMTP
// (no third-party email API).
//
// Required Supabase secrets:
//   SMTP_USER       - Gmail address sending the alert (e.g. kaithalapuramhemanth2520@gmail.com)
//   SMTP_PASS       - 16-character Google App Password (NOT your regular Gmail password)
//   WEBHOOK_SECRET  - Shared secret matching the x-webhook-secret header in trigger-setup.sql
// Optional Supabase secrets:
//   MAIL_TO         - Recipient email (defaults to kaithalapuramhemanth2520@gmail.com)
//   SMTP_HOST       - Defaults to smtp.gmail.com
//   SMTP_PORT       - Defaults to 465

import nodemailer from "npm:nodemailer@6.9.16";

interface EnquiryRecord {
  id?: string;
  created_at?: string;
  full_name?: string;
  business_name?: string;
  phone?: string;
  plan?: string;
}

interface TriggerPayload {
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

  const smtpUser = Deno.env.get("SMTP_USER");
  const smtpPass = Deno.env.get("SMTP_PASS");
  if (!smtpUser || !smtpPass) {
    return jsonResponse(
      { error: "Missing SMTP_USER or SMTP_PASS secret in Supabase Edge Function" },
      500,
    );
  }

  let payload: TriggerPayload;
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON payload" }, 400);
  }

  const record = payload.record;
  if (!record || !record.full_name || !record.business_name || !record.phone || !record.plan) {
    return jsonResponse({ error: "Missing registration fields in trigger payload" }, 400);
  }

  const name = String(record.full_name).trim();
  const business = String(record.business_name).trim();
  const phone = String(record.phone).trim();
  const plan = String(record.plan).trim();
  const submittedAt = record.created_at
    ? new Date(record.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })
    : new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

  const smtpHost = Deno.env.get("SMTP_HOST") || "smtp.gmail.com";
  const smtpPort = Number(Deno.env.get("SMTP_PORT") || "465");
  const mailTo = Deno.env.get("MAIL_TO") || "kaithalapuramhemanth2520@gmail.com";

  const subject = `New Registration Alert: ${business} (${plan})`;
  const text = [
    "Alert: There is a new registration on UpShift.",
    "--------------------------------------------",
    `Name:          ${name}`,
    `Business Name: ${business}`,
    `Phone:         ${phone}`,
    `Plan:          ${plan}`,
    `Submitted At:  ${submittedAt} IST`,
  ].join("\n");

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;color:#111111;">
      <div style="background:#C40C18;color:#FFFFFF;padding:18px 22px;border-radius:12px 12px 0 0;">
        <h2 style="margin:0;font-size:20px;">New Registration Alert</h2>
        <p style="margin:4px 0 0;font-size:14px;opacity:0.92;">There is a new registration on UpShift.</p>
      </div>
      <div style="border:1px solid #E5E5E5;border-top:none;border-radius:0 0 12px 12px;padding:20px 22px;background:#FFFFFF;">
        <table style="width:100%;border-collapse:collapse;font-size:15px;">
          <tr><td style="padding:8px 0;color:#555555;width:140px;"><strong>Name</strong></td><td style="padding:8px 0;">${escapeHtml(name)}</td></tr>
          <tr><td style="padding:8px 0;color:#555555;border-top:1px solid #EEEEEE;"><strong>Business Name</strong></td><td style="padding:8px 0;border-top:1px solid #EEEEEE;">${escapeHtml(business)}</td></tr>
          <tr><td style="padding:8px 0;color:#555555;border-top:1px solid #EEEEEE;"><strong>Phone</strong></td><td style="padding:8px 0;border-top:1px solid #EEEEEE;">${escapeHtml(phone)}</td></tr>
          <tr><td style="padding:8px 0;color:#555555;border-top:1px solid #EEEEEE;"><strong>Plan</strong></td><td style="padding:8px 0;border-top:1px solid #EEEEEE;">${escapeHtml(plan)}</td></tr>
          <tr><td style="padding:8px 0;color:#555555;border-top:1px solid #EEEEEE;"><strong>Submitted (IST)</strong></td><td style="padding:8px 0;border-top:1px solid #EEEEEE;">${escapeHtml(submittedAt)}</td></tr>
        </table>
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
      from: `UpShift Alerts <${smtpUser}>`,
      to: mailTo,
      subject,
      text,
      html,
    });

    return jsonResponse({ ok: true, messageId: info.messageId }, 200);
  } catch (err) {
    console.error("[send-enquiry-email] SMTP error:", err);
    return jsonResponse(
      { error: "Failed to send alert email via SMTP", details: String(err) },
      502,
    );
  }
});
