// Supabase Edge Function: send-enquiry-email
// Triggered by a Supabase Database Webhook on INSERT into public.upshift_enquiries.
// Required secret: RESEND_API_KEY
// Recommended secrets: WEBHOOK_SECRET, MAIL_TO (default: kaithalapuramhemanth2520@gmail.com), MAIL_FROM

interface EnquiryRecord {
  id?: string;
  created_at?: string;
  full_name?: string;
  business_name?: string;
  phone?: string;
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

  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  if (!resendApiKey) {
    return jsonResponse(
      { error: "Missing RESEND_API_KEY secret in Supabase Edge Function" },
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
  const plan = String(record.plan).trim();
  const submittedAt = record.created_at
    ? new Date(record.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })
    : new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

  const mailTo = Deno.env.get("MAIL_TO") || "kaithalapuramhemanth2520@gmail.com";
  const mailFrom = Deno.env.get("MAIL_FROM") || "UpShift Enquiries <onboarding@resend.dev>";
  const subject = `New UpShift Enquiry: ${business} (${plan})`;

  const text = [
    "New UpShift Enquiry Received",
    "----------------------------",
    `Name:          ${name}`,
    `Business Name: ${business}`,
    `Phone:         ${phone}`,
    `Plan:          ${plan}`,
    `Submitted At:  ${submittedAt} IST`,
  ].join("\n");

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;color:#111111;">
      <div style="background:#C40C18;color:#FFFFFF;padding:18px 22px;border-radius:12px 12px 0 0;">
        <h2 style="margin:0;font-size:20px;">New UpShift Enquiry</h2>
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

  const resendRes = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: mailFrom,
      to: [mailTo],
      subject,
      text,
      html,
    }),
  });

  const resendData = await resendRes.json().catch(() => null);
  if (!resendRes.ok) {
    console.error("[send-enquiry-email] Resend API error:", resendRes.status, resendData);
    return jsonResponse(
      { error: "Failed to send email via Resend", details: resendData },
      502,
    );
  }

  return jsonResponse({ ok: true, id: resendData?.id ?? null }, 200);
});
