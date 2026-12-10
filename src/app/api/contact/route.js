import { NextResponse } from 'next/server';

const WINDOW_SECONDS = 10 * 60; // 10 minutes
const MAX_REQUESTS = 5;

// Best-effort fallback when distributed Redis credentials are not configured.
// Note: In serverless environments (e.g. Vercel Functions), in-memory maps do
// not persist across cold starts or separate instances. Set UPSTASH_REDIS_REST_URL
// and UPSTASH_REDIS_REST_TOKEN for distributed, persistent rate limiting.
const memoryRateLimitStore = new Map();

function checkInMemoryRateLimit(ip) {
  const now = Date.now();
  const windowMs = WINDOW_SECONDS * 1000;
  const entry = memoryRateLimitStore.get(ip);

  if (!entry || now - entry.windowStart > windowMs) {
    memoryRateLimitStore.set(ip, { count: 1, windowStart: now });
    return false;
  }

  if (entry.count >= MAX_REQUESTS) {
    return true;
  }

  entry.count += 1;
  return false;
}

async function isRateLimited(ip) {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!redisUrl || !redisToken) {
    return checkInMemoryRateLimit(ip);
  }

  const key = `ratelimit:contact:${ip}`;
  try {
    const res = await fetch(`${redisUrl.replace(/\/$/, '')}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redisToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', key],
        ['EXPIRE', key, WINDOW_SECONDS, 'NX'],
      ]),
    });

    if (!res.ok) {
      return checkInMemoryRateLimit(ip);
    }

    const results = await res.json();
    const count = Number(results?.[0]?.result ?? 0);
    return count > MAX_REQUESTS;
  } catch {
    return checkInMemoryRateLimit(ip);
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function POST(request) {
  const forwardedFor = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const ip =
    forwardedFor?.split(',')[0]?.trim() ||
    realIp?.trim() ||
    'unknown';

  if (await isRateLimited(ip)) {
    return NextResponse.json(
      {
        error:
          'Too many requests. Please wait a few minutes before trying again.',
      },
      { status: 429 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON payload' },
      { status: 400 }
    );
  }

  const { name, email, question, website } = body || {};

  // Honeypot check for spam bots
  if (website && String(website).trim().length > 0) {
    return NextResponse.json({ ok: true }, { status: 200 });
  }

  const trimmedName = (name || '').trim();
  const trimmedEmail = (email || '').trim();
  const trimmedQuestion = (question || '').trim();

  if (!trimmedName || !trimmedEmail || !trimmedQuestion) {
    return NextResponse.json(
      { error: 'All fields are required.' },
      { status: 400 }
    );
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(trimmedEmail)) {
    return NextResponse.json(
      { error: 'Please provide a valid email address.' },
      { status: 400 }
    );
  }

  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.CONTACT_FROM_EMAIL;
  const toEmail = process.env.CONTACT_TO_EMAIL || 'aj1319@srmist.edu.in';

  if (!apiKey || !fromEmail) {
    return NextResponse.json(
      {
        error:
          'Email delivery is not configured yet. Set RESEND_API_KEY and CONTACT_FROM_EMAIL in environment variables.',
      },
      { status: 503 }
    );
  }

  const submittedAt = new Date().toISOString();
  const textBody = [
    'New Portfolio Enquiry — Amal Joji',
    '',
    `Name: ${trimmedName}`,
    `Email: ${trimmedEmail}`,
    `Submitted At: ${submittedAt}`,
    '',
    'Question / Message:',
    trimmedQuestion,
  ].join('\n');

  const htmlBody = `
    <div style="font-family: Inter, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #0f0f17; color: #f1f1f7; border-radius: 12px;">
      <h2 style="margin: 0 0 16px; color: #a29bfe;">New Portfolio Enquiry — Amal Joji</h2>
      <p style="margin: 6px 0;"><strong>Name:</strong> ${escapeHtml(trimmedName)}</p>
      <p style="margin: 6px 0;"><strong>Email:</strong> ${escapeHtml(trimmedEmail)}</p>
      <p style="margin: 6px 0 18px;"><strong>Submitted At:</strong> ${escapeHtml(submittedAt)}</p>
      <div style="padding: 16px; background: #181825; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1);">
        <p style="margin: 0 0 8px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em; color: #9494ad;">Question / Message</p>
        <p style="margin: 0; white-space: pre-wrap; line-height: 1.6;">${escapeHtml(trimmedQuestion)}</p>
      </div>
    </div>
  `;

  try {
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        reply_to: trimmedEmail,
        subject: 'New Portfolio Enquiry — Amal Joji',
        text: textBody,
        html: htmlBody,
      }),
    });

    const data = await resendRes.json().catch(() => ({}));

    if (!resendRes.ok) {
      return NextResponse.json(
        { error: data?.message || 'Failed to deliver email via provider.' },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, id: data?.id }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Internal server error while sending message.' },
      { status: 500 }
    );
  }
}
