import crypto from 'node:crypto';
import { NextResponse } from 'next/server';

const WINDOW_SECONDS = 10 * 60; // 10 minutes
const MAX_REQUESTS = 5;
const MAX_BODY_BYTES = 16 * 1024; // 16 KB
const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 254;
const MAX_QUESTION_LENGTH = 5000;
const MAX_HONEYPOT_LENGTH = 500;
const REDIS_TIMEOUT_MS = 3000;
const MAX_MEMORY_STORE_ENTRIES = 1000;

// Best-effort fallback when distributed Redis credentials are not configured.
// Limitation: In serverless runtimes (such as Vercel Functions), in-memory maps
// are isolated per instance and cleared on cold starts. Configure
// UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN for persistent,
// distributed rate limiting in production.
const memoryRateLimitStore = new Map();

function pruneMemoryRateLimitStore(now) {
  const windowMs = WINDOW_SECONDS * 1000;
  for (const [key, entry] of memoryRateLimitStore.entries()) {
    if (now - entry.windowStart > windowMs) {
      memoryRateLimitStore.delete(key);
    }
  }
}

function checkInMemoryRateLimit(rateKey) {
  const now = Date.now();
  const windowMs = WINDOW_SECONDS * 1000;

  if (memoryRateLimitStore.size > MAX_MEMORY_STORE_ENTRIES) {
    pruneMemoryRateLimitStore(now);
  }

  const entry = memoryRateLimitStore.get(rateKey);

  if (!entry || now - entry.windowStart > windowMs) {
    memoryRateLimitStore.set(rateKey, { count: 1, windowStart: now });
    return false;
  }

  if (entry.count >= MAX_REQUESTS) {
    return true;
  }

  entry.count += 1;
  return false;
}

function extractClientIp(request) {
  const vercelForwarded = request.headers.get('x-vercel-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const forwardedFor = request.headers.get('x-forwarded-for');

  const rawIp =
    vercelForwarded?.split(',')[0]?.trim() ||
    realIp?.trim() ||
    forwardedFor?.split(',')[0]?.trim() ||
    'unknown';

  return rawIp.slice(0, 64);
}

function buildRateLimitKey(ip) {
  const hash = crypto
    .createHash('sha256')
    .update(ip)
    .digest('hex')
    .slice(0, 24);
  return `ratelimit:contact:${hash}`;
}

async function isRateLimited(ip) {
  const key = buildRateLimitKey(ip);
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!redisUrl || !redisToken) {
    return checkInMemoryRateLimit(key);
  }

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
      signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
    });

    if (!res.ok) {
      console.warn(
        `[contact] Upstash rate-limit request failed with HTTP ${res.status}; falling back to in-memory limiter.`
      );
      return checkInMemoryRateLimit(key);
    }

    const results = await res.json();
    if (!Array.isArray(results) || results[0]?.error) {
      console.warn(
        '[contact] Upstash rate-limit returned an unexpected payload; falling back to in-memory limiter.'
      );
      return checkInMemoryRateLimit(key);
    }

    const count = Number(results[0]?.result);
    if (!Number.isFinite(count) || count <= 0) {
      return checkInMemoryRateLimit(key);
    }

    return count > MAX_REQUESTS;
  } catch {
    console.warn(
      '[contact] Upstash rate-limit unreachable or timed out; falling back to in-memory limiter.'
    );
    return checkInMemoryRateLimit(key);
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

function hasControlChars(str) {
  return /[\r\n\0-\x1F\x7F]/.test(str);
}

export async function POST(request) {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: 'Request payload is too large.' },
        { status: 413 }
      );
    }
  }

  const ip = extractClientIp(request);

  if (await isRateLimited(ip)) {
    return NextResponse.json(
      {
        error:
          'Too many requests. Please wait a few minutes before trying again.',
      },
      { status: 429 }
    );
  }

  let rawBody;
  try {
    rawBody = await request.text();
  } catch {
    return NextResponse.json(
      { error: 'Unable to read request payload.' },
      { status: 400 }
    );
  }

  if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: 'Request payload is too large.' },
      { status: 413 }
    );
  }

  let body;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON payload.' },
      { status: 400 }
    );
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json(
      { error: 'Invalid request payload.' },
      { status: 400 }
    );
  }

  const { name, email, question, website } = body;

  if (website !== undefined && typeof website !== 'string') {
    return NextResponse.json(
      { error: 'Invalid request payload.' },
      { status: 400 }
    );
  }

  // Honeypot check for spam bots
  if (typeof website === 'string' && website.trim().length > 0) {
    if (website.length > MAX_HONEYPOT_LENGTH) {
      return NextResponse.json({ ok: true }, { status: 200 });
    }
    return NextResponse.json({ ok: true }, { status: 200 });
  }

  if (
    typeof name !== 'string' ||
    typeof email !== 'string' ||
    typeof question !== 'string'
  ) {
    return NextResponse.json(
      { error: 'Name, email, and question must be valid text values.' },
      { status: 400 }
    );
  }

  const trimmedName = name.trim();
  const trimmedEmail = email.trim();
  const trimmedQuestion = question.trim();

  if (!trimmedName || !trimmedEmail || !trimmedQuestion) {
    return NextResponse.json(
      { error: 'All fields are required.' },
      { status: 400 }
    );
  }

  if (trimmedName.length > MAX_NAME_LENGTH) {
    return NextResponse.json(
      { error: `Name must be ${MAX_NAME_LENGTH} characters or fewer.` },
      { status: 400 }
    );
  }

  if (trimmedEmail.length > MAX_EMAIL_LENGTH) {
    return NextResponse.json(
      { error: `Email must be ${MAX_EMAIL_LENGTH} characters or fewer.` },
      { status: 400 }
    );
  }

  if (trimmedQuestion.length > MAX_QUESTION_LENGTH) {
    return NextResponse.json(
      { error: `Question must be ${MAX_QUESTION_LENGTH} characters or fewer.` },
      { status: 400 }
    );
  }

  if (hasControlChars(trimmedName) || hasControlChars(trimmedEmail)) {
    return NextResponse.json(
      { error: 'Name and email contain invalid characters.' },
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
          'Email delivery is not configured yet on the server.',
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
      signal: AbortSignal.timeout(10000),
    });

    const data = await resendRes.json().catch(() => ({}));

    if (!resendRes.ok) {
      console.error(`[contact] Email provider error (HTTP ${resendRes.status}).`);
      return NextResponse.json(
        { error: 'Failed to deliver email. Please try again later.' },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, id: data?.id }, { status: 200 });
  } catch {
    console.error('[contact] Unexpected error communicating with email provider.');
    return NextResponse.json(
      { error: 'Internal server error while sending message.' },
      { status: 500 }
    );
  }
}
