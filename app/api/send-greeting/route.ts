import { NextResponse, after } from "next/server";
import { Resend } from "resend";
import { getPostHogServer } from "@/lib/posthog-server";
import { flushPostHogLogs, logToPostHog } from "@/lib/posthog-logs";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RATE_LIMIT_WINDOW_MS = 60_000;
const SESSION_COOKIE_NAME = "festive_session";
const DEFAULT_FROM_EMAIL = "Christmas Card <mailing@festive.bunyzz.dev>";

const rateLimitStore = new Map<string, number>();

function pruneExpiredLimits(now: number) {
  for (const [key, expiresAt] of rateLimitStore.entries()) {
    if (expiresAt <= now) {
      rateLimitStore.delete(key);
    }
  }
}

function getCookieValue(cookieHeader: string | null, name: string): string {
  if (!cookieHeader) return "";
  const prefix = `${name}=`;
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return "";
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Email sending is not configured (missing RESEND_API_KEY)." },
      { status: 500 }
    );
  }

  let body: {
    toEmail?: unknown;
    toName?: unknown;
    fromName?: unknown;
    signOff?: unknown;
    shareUrl?: unknown;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const toEmail =
    typeof body.toEmail === "string" ? body.toEmail.trim() : "";
  const toName =
    typeof body.toName === "string" ? body.toName.trim() : "";
  const fromName =
    typeof body.fromName === "string" ? body.fromName.trim() : "";
  const signOff =
    typeof body.signOff === "string" ? body.signOff.trim() : "";
  const shareUrl =
    typeof body.shareUrl === "string" ? body.shareUrl.trim() : "";

  if (!toName) {
    return NextResponse.json(
      { error: "Recipient name is required." },
      { status: 400 }
    );
  }

  if (!EMAIL_REGEX.test(toEmail)) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 }
    );
  }

  if (!isValidHttpUrl(shareUrl)) {
    return NextResponse.json(
      { error: "Invalid greeting link." },
      { status: 400 }
    );
  }

  const now = Date.now();
  pruneExpiredLimits(now);

  const existingSessionId = getCookieValue(
    request.headers.get("cookie"),
    SESSION_COOKIE_NAME
  );
  const sessionId = existingSessionId || crypto.randomUUID();
  const normalizedName = (fromName || toName).toLowerCase();

  const limitKeys = [
    `session:${sessionId}`,
    `session-name:${sessionId}:${normalizedName}`,
    `name:${normalizedName}`,
  ];

  let maxRemainingMs = 0;
  for (const key of limitKeys) {
    const expiresAt = rateLimitStore.get(key);
    if (expiresAt && expiresAt > now) {
      maxRemainingMs = Math.max(maxRemainingMs, expiresAt - now);
    }
  }

  if (maxRemainingMs > 0) {
    const retryAfterSeconds = Math.ceil(maxRemainingMs / 1000);
    logToPostHog("warn", "Greeting email rate limited", {
      endpoint: "/api/send-greeting",
      retry_after_seconds: retryAfterSeconds,
    });
    after(flushPostHogLogs);
    const rateLimitedResponse = NextResponse.json(
      {
        error: `You can only send 1 email per minute. Please wait ${retryAfterSeconds}s.`,
        retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfterSeconds),
        },
      }
    );
    if (!existingSessionId) {
      rateLimitedResponse.cookies.set(SESSION_COOKIE_NAME, sessionId, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24,
      });
    }
    return rateLimitedResponse;
  }

  const fromAddress = process.env.RESEND_FROM_EMAIL || DEFAULT_FROM_EMAIL;

  const subject = fromName
    ? `You've received a Christmas card from ${fromName}!`
    : "You've received a Christmas card!";

  const safeToName = escapeHtml(toName);
  const safeFromName = escapeHtml(fromName);
  const safeSignOff = escapeHtml(signOff || "From");
  const safeShareUrl = escapeHtml(shareUrl);

  const senderLineHtml = fromName
    ? `You've received a Christmas card from <strong style="color:#fde68a;">${safeFromName}</strong>!`
    : "You've received a Christmas card!";

  const senderLineText = fromName
    ? `You've received a Christmas card from ${fromName}!`
    : "You've received a Christmas card!";

  const signOffBlockHtml = fromName
    ? `<p style="margin:0 0 28px;font-size:16px;color:#d4d4d8;">${safeSignOff} ${safeFromName}</p>`
    : "";

  const html = `
<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background-color:#09090b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#ffffff;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background-color:#18181b;border:1px solid rgba(255,255,255,0.12);border-radius:20px;overflow:hidden;">
      <tr>
        <td style="padding:36px 32px;text-align:center;">
          <div style="font-size:42px;line-height:1;margin-bottom:16px;">&#127876;</div>
          <h1 style="margin:0 0 12px;font-size:28px;line-height:1.25;color:#ffffff;">
            Merry Christmas, ${safeToName}!
          </h1>
          <p style="margin:0 0 16px;font-size:17px;line-height:1.6;color:#e4e4e7;">
            ${senderLineHtml}
          </p>
          ${signOffBlockHtml}
          <a
            href="${safeShareUrl}"
            style="display:inline-block;padding:14px 28px;background-color:#ffffff;color:#09090b;font-size:16px;font-weight:700;text-decoration:none;border-radius:12px;"
          >
            Open Your Christmas Card
          </a>
          <p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#a1a1aa;word-break:break-all;">
            Or copy and paste this link into your browser:<br />
            <a href="${safeShareUrl}" style="color:#fde68a;text-decoration:underline;">${safeShareUrl}</a>
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>
  `.trim();

  const text = [
    `Merry Christmas, ${toName}!`,
    "",
    senderLineText,
    fromName ? `${signOff || "From"} ${fromName}` : "",
    "",
    `Open your Christmas card: ${shareUrl}`,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from: fromAddress,
      to: [toEmail],
      subject,
      html,
      text,
    });

    if (error) {
      logToPostHog("error", "Greeting email provider returned an error", {
        endpoint: "/api/send-greeting",
        status: 502,
      });
      after(flushPostHogLogs);
      return NextResponse.json(
        { error: error.message || "Failed to send email." },
        { status: 502 }
      );
    }

    const expiresAt = Date.now() + RATE_LIMIT_WINDOW_MS;
    for (const key of limitKeys) {
      rateLimitStore.set(key, expiresAt);
    }

    logToPostHog("info", "Greeting email sent", {
      endpoint: "/api/send-greeting",
      has_sender_name: Boolean(fromName),
    });
    after(flushPostHogLogs);

    const posthogDistinctId = request.headers.get("x-posthog-distinct-id");
    const posthog = getPostHogServer();
    if (posthog && posthogDistinctId) {
      posthog.capture({
        distinctId: posthogDistinctId,
        event: "greeting_email_sent",
        properties: {
          sign_off: signOff || null,
          has_sender_name: Boolean(fromName),
        },
      });
      await posthog.flush().catch(() => {});
    }

    const response = NextResponse.json({
      id: data?.id ?? null,
      retryAfterSeconds: Math.ceil(RATE_LIMIT_WINDOW_MS / 1000),
    });

    response.cookies.set(SESSION_COOKIE_NAME, sessionId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });

    return response;
  } catch (err) {
    console.error("Failed to send greeting email:", err);
    logToPostHog("error", "Greeting email send threw an exception", {
      endpoint: "/api/send-greeting",
      status: 500,
    });
    after(flushPostHogLogs);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to send greeting email.",
      },
      { status: 500 }
    );
  }
}
