import {
  getContactFieldErrors,
  isHoneypotFilled,
  isValidContactLocale,
  parseContactPayload,
} from "@/lib/contact";
import { appendLeadToCrm, getLandingPageInterests } from "@/lib/crm";
import { getDictionary } from "@/lib/dictionary";
import { appendContactLead, SheetsQuotaError } from "@/lib/google-sheets";
import type { Locale } from "@/lib/i18n";
import { consumeRateLimit } from "@/lib/rate-limit";
import {
  getClientIp,
  isAllowedContactOrigin,
  isBodyTooLarge,
  isJsonContentType,
} from "@/lib/request-guard";

export async function POST(request: Request) {
  if (!isJsonContentType(request)) {
    return Response.json({ ok: false }, { status: 415 });
  }

  if (isBodyTooLarge(request)) {
    return Response.json({ ok: false }, { status: 413 });
  }

  if (!isAllowedContactOrigin(request)) {
    return Response.json({ ok: false }, { status: 403 });
  }

  const limit = consumeRateLimit(`contact:${getClientIp(request)}`);
  if (!limit.ok) {
    return Response.json(
      { ok: false },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }

  const payload = parseContactPayload(body);

  if (isHoneypotFilled(payload)) {
    return Response.json({ ok: true });
  }

  const crmInterests = await getLandingPageInterests();
  const fallbackLocale: Locale = isValidContactLocale(payload.locale)
    ? (payload.locale as Locale)
    : "en";
  const fallbackTracks = getDictionary(fallbackLocale).courses.items.map(
    (course) => course.name,
  );
  const allowedTracks =
    crmInterests.length > 0
      ? crmInterests.map((item) => item.name)
      : fallbackTracks;

  const errors = getContactFieldErrors(payload, allowedTracks);

  if (Object.keys(errors).length > 0 || !isValidContactLocale(payload.locale)) {
    return Response.json({ ok: false, errors }, { status: 400 });
  }

  const leadData = {
    name: payload.name,
    email: payload.email,
    phone: payload.phone,
    track: payload.track,
    message: payload.message,
    locale: payload.locale,
  };

  const [sheetsResult, crmResult] = await Promise.allSettled([
    appendContactLead(leadData),
    appendLeadToCrm(leadData),
  ]);

  if (sheetsResult.status === "rejected") {
    if (sheetsResult.reason instanceof SheetsQuotaError) {
      console.warn("Google Sheets quota/limit reached:", sheetsResult.reason.message);
    } else {
      console.warn("Google Sheets write failed:", sheetsResult.reason);
    }
  }

  if (crmResult.status === "rejected") {
    console.error("CRM write failed:", crmResult.reason);
  }

  if (crmResult.status === "fulfilled") {
    return Response.json({ ok: true });
  }

  return Response.json({ ok: false }, { status: 500 });
}