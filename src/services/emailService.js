'use strict';

/**
 * DEVNEXUS TECH — Transactional Email Service (Resend, SendGrid, Nodemailer SMTP).
 */

const nodemailer = require('nodemailer');
const { config, isRealSecret } = require('../config');
const { fetchWithTimeout } = require('../security');

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function sendViaResend(toEmail, subject, htmlBody, replyTo) {
  const payload = {
    from: config.EMAIL_FROM,
    to: [toEmail],
    subject,
    html: htmlBody,
  };
  if (replyTo) payload.reply_to = replyTo;

  const res = await fetchWithTimeout('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  }, 10000);

  const text = await res.text();
  if (res.ok) {
    let id = 'ok';
    try { id = JSON.parse(text).id || 'ok'; } catch { /* ignore */ }
    return { sent: true, detail: `Sent via Resend (id=${id})` };
  }
  return { sent: false, detail: `Resend error HTTP ${res.status}: ${text.slice(0, 200)}` };
}

async function sendViaSendgrid(toEmail, subject, htmlBody, replyTo) {
  const fromEmail = config.EMAIL_FROM;
  let senderName = 'DEVNEXUS TECH';
  let senderAddr = fromEmail;
  if (fromEmail.includes('<') && fromEmail.includes('>')) {
    senderName = fromEmail.split('<')[0].trim();
    senderAddr = fromEmail.split('<')[1].split('>')[0].trim();
  }

  const payload = {
    personalizations: [{ to: [{ email: toEmail }], subject }],
    from: { email: senderAddr, name: senderName },
    content: [{ type: 'text/html', value: htmlBody }],
  };
  if (replyTo) payload.reply_to = { email: replyTo };

  const res = await fetchWithTimeout('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.SENDGRID_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  }, 10000);

  if (res.status === 200 || res.status === 202) {
    return { sent: true, detail: 'Sent via SendGrid' };
  }
  const text = await res.text();
  return { sent: false, detail: `SendGrid error HTTP ${res.status}: ${text.slice(0, 200)}` };
}

async function sendViaSmtp(toEmail, subject, htmlBody, replyTo) {
  const transporter = nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_PORT === 465,
    auth: {
      user: config.SMTP_USER,
      pass: config.SMTP_PASS,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
  });

  await transporter.sendMail({
    from: `DEVNEXUS TECH <${config.SMTP_USER}>`,
    to: toEmail,
    subject,
    html: htmlBody,
    ...(replyTo ? { replyTo } : {}),
  });
  return { sent: true, detail: 'Sent via SMTP' };
}

async function sendEmail(toEmail, subject, htmlBody, replyTo = null) {
  try {
    if (isRealSecret(config.RESEND_API_KEY)) {
      const r = await sendViaResend(toEmail, subject, htmlBody, replyTo);
      return { sent: r.sent, provider: 'resend', detail: r.detail };
    }
    if (isRealSecret(config.SENDGRID_API_KEY)) {
      const r = await sendViaSendgrid(toEmail, subject, htmlBody, replyTo);
      return { sent: r.sent, provider: 'sendgrid', detail: r.detail };
    }
    if (isRealSecret(config.SMTP_HOST) && isRealSecret(config.SMTP_USER) && isRealSecret(config.SMTP_PASS)) {
      const r = await sendViaSmtp(toEmail, subject, htmlBody, replyTo);
      return { sent: r.sent, provider: 'smtp', detail: r.detail };
    }
    return {
      sent: false,
      provider: null,
      detail: 'Email provider pending configuration (set RESEND_API_KEY, SENDGRID_API_KEY, or SMTP credentials).',
    };
  } catch (err) {
    return { sent: false, provider: 'error', detail: err.message };
  }
}

async function sendInquiryEmails(inquiry) {
  const safeName = escapeHtml(inquiry.full_name);
  const safeEmail = escapeHtml(inquiry.email);
  const safeCompany = escapeHtml(inquiry.company_name || 'Independent / Direct');
  const safePhone = escapeHtml(inquiry.phone || 'Not provided');
  const safeCountry = escapeHtml(inquiry.country);
  const safeType = escapeHtml(inquiry.project_type);
  const safeBudget = escapeHtml(inquiry.budget);
  const safeMsg = escapeHtml(inquiry.message);

  const adminHtml = `
    <html><body style="font-family:Inter,Arial,sans-serif;background:#f8fafc;padding:24px;color:#0f172a;">
      <div style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
        <div style="background:#060a13;padding:24px;border-bottom:3px solid #00d2ff;color:#ffffff;">
          <div style="font-size:12px;letter-spacing:2px;color:#38bdf8;font-weight:700;">DEVNEXUS TECH • ADMIN ALERT</div>
          <h2 style="margin:6px 0 0;font-size:20px;">New Project Inquiry #${escapeHtml(inquiry.id)}</h2>
        </div>
        <div style="padding:24px;">
          <p style="margin-top:0;"><strong>Client:</strong> ${safeName} (${safeCompany})</p>
          <p><strong>Email:</strong> ${safeEmail} | <strong>Phone:</strong> ${safePhone}</p>
          <p><strong>Country:</strong> ${safeCountry} | <strong>Service:</strong> ${safeType}</p>
          <p><strong>Budget:</strong> ${safeBudget}</p>
          <div style="background:#f1f5f9;border-left:4px solid #00d2ff;padding:14px;border-radius:6px;white-space:pre-wrap;margin-top:16px;">${safeMsg}</div>
        </div>
      </div>
    </body></html>
  `;

  const clientHtml = `
    <html><body style="font-family:Inter,Arial,sans-serif;background:#f8fafc;padding:24px;color:#0f172a;">
      <div style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
        <div style="background:#060a13;padding:24px;border-bottom:3px solid #00d2ff;color:#ffffff;">
          <div style="font-size:12px;letter-spacing:2px;color:#38bdf8;font-weight:700;">DEVNEXUS TECH</div>
          <h2 style="margin:6px 0 0;font-size:20px;">We Received Your Project Brief</h2>
        </div>
        <div style="padding:24px;">
          <p>Hello ${safeName},</p>
          <p>Thank you for contacting <strong>DEVNEXUS TECH</strong> regarding <strong>${safeType}</strong> (Estimated Budget: ${safeBudget}).</p>
          <p>Our engineering team is reviewing your technical requirements and will reply personally within <strong>24 business hours</strong> with next steps.</p>
          <p style="margin-top:24px;font-size:13px;color:#475569;">Dream. Develop. Deploy.<br/><strong>DEVNEXUS TECH</strong></p>
        </div>
      </div>
    </body></html>
  `;

  const receiver = config.NOTIFICATION_RECEIVER || config.SMTP_USER;
  const adminNotification = receiver
    ? await sendEmail(
        receiver,
        `New DEVNEXUS TECH Inquiry: ${inquiry.project_type} — ${inquiry.full_name}`,
        adminHtml,
        inquiry.email
      )
    : { sent: false, provider: null, detail: 'NOTIFICATION_RECEIVER not configured.' };

  const clientConfirmation = await sendEmail(
    inquiry.email,
    'DEVNEXUS TECH — Inquiry Confirmation',
    clientHtml
  );

  return { admin_notification: adminNotification, client_confirmation: clientConfirmation };
}

module.exports = { sendEmail, sendInquiryEmails, escapeHtml };
