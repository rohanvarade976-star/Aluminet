const nodemailer = require('nodemailer');

const SKIP_VALUES = ['skip', 'your_email@gmail.com', 'your_gmail_app_password', 'skipskipskipskip'];

const brevoKey = () => (process.env.BREVO_API_KEY || '').trim();

const isEmailConfigured = () => {
  if (brevoKey()) return true;
  const user = (process.env.EMAIL_USER || '').trim();
  const pass = (process.env.EMAIL_PASS || '').trim();
  if (!user || !pass) return false;
  const lower = user.toLowerCase();
  if (SKIP_VALUES.some((s) => lower.includes(s))) return false;
  return true;
};

let transporter = null;

const getTransporter = () => {
  if (!isEmailConfigured()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: Number(process.env.EMAIL_PORT) || 587,
      secure: false,
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 8000,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
  }
  return transporter;
};

/**
 * @param {object} opts
 * @param {string} opts.to
 * @param {{ isDemo?: boolean }} opts.recipient  the user being emailed; demo users are never emailed
 * @returns {{ ok: boolean, error?: string, skipped?: boolean }}
 */
const sendEmail = async ({ to, recipient, subject, html }) => {
  if (recipient?.isDemo) {
    console.log('skipped demo email');
    return { ok: false, skipped: true, error: 'Recipient is a demo user' };
  }
  if (!isEmailConfigured()) {
    return { ok: false, skipped: true, error: 'Email is not configured in server/.env' };
  }

  try {
    // Prefer HTTPS API (Brevo) when configured — Render free tier blocks/throttles outbound SMTP ports
    if (brevoKey()) {
      const fromEmail = (process.env.EMAIL_USER || 'aluminet.support@gmail.com').trim();
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoKey(),
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          sender: { name: 'AlumiNet', email: fromEmail },
          to: [{ email: to, name: recipient?.name || to }],
          subject,
          htmlContent: html,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => res.statusText);
        throw new Error(`Brevo HTTP ${res.status}: ${errBody.slice(0, 160)}`);
      }
      return { ok: true };
    }

    const transport = getTransporter();
    await transport.sendMail({
      from: process.env.EMAIL_FROM || `AlumiNet <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html,
    });
    return { ok: true };
  } catch (err) {
    console.error('Email error:', err.message);
    return { ok: false, error: err.message };
  }
};

module.exports = { sendEmail, isEmailConfigured };
