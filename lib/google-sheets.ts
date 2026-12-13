export type ContactLead = {
  name: string;
  email: string;
  phone: string;
  track: string;
  message: string;
  locale: string;
};

export class SheetsQuotaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SheetsQuotaError";
  }
}

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing ${name}`);
  }
  return value;
}

function isQuotaMessage(text: string): boolean {
  const normalized = text.toLowerCase();
  return (
    normalized.includes("quota") ||
    normalized.includes("rate limit") ||
    normalized.includes("too many") ||
    normalized.includes("limit exceeded") ||
    normalized.includes("service invoked too many times")
  );
}

export async function appendContactLead(lead: ContactLead): Promise<void> {
  const url = requiredEnv("GOOGLE_SHEETS_WEBHOOK_URL");
  const secret = requiredEnv("GOOGLE_SHEETS_WEBHOOK_SECRET");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        ...lead,
        secret,
        submittedAt: new Date().toISOString(),
      }),
      redirect: "follow",
      cache: "no-store",
      signal: controller.signal,
    });

    const rawText = await response.text();

    if (response.status === 429 || isQuotaMessage(rawText)) {
      throw new SheetsQuotaError(`Google Sheets limit reached: ${rawText.slice(0, 140)}`);
    }

    if (!response.ok) {
      throw new Error(`Sheets webhook failed (${response.status}): ${rawText.slice(0, 140)}`);
    }

    let result: { ok?: boolean; error?: string };

    try {
      result = JSON.parse(rawText) as { ok?: boolean; error?: string };
    } catch {
      throw new Error(`Sheets webhook returned non-JSON response: ${rawText.slice(0, 120)}`);
    }

    if (!result.ok) {
      const errMsg = result.error ?? "unknown";
      if (isQuotaMessage(errMsg)) {
        throw new SheetsQuotaError(`Google Sheets limit reached: ${errMsg}`);
      }
      throw new Error(`Sheets webhook rejected: ${errMsg}`);
    }
  } finally {
    clearTimeout(timeout);
  }
}