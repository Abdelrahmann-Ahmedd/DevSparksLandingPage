export interface CrmContactLeadInput {
  name: string;
  email: string;
  phone: string;
  track: string;
  message: string;
  locale: string;
  campaignName?: string;
}

export type CrmInterestOption = {
  id: string;
  name: string;
};

type CrmInterestItem = {
  id?: number | string;
  name?: string;
  title?: string;
  label?: string;
  slug?: string;
};

type CrmInterestsResponse =
  | CrmInterestItem[]
  | {
      data?: CrmInterestItem[];
      items?: CrmInterestItem[];
      interests?: CrmInterestItem[];
    };

function normalizeKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function extractInterestLabel(item: CrmInterestItem): string {
  return (
    item.name?.trim() ||
    item.title?.trim() ||
    item.label?.trim() ||
    item.slug?.trim() ||
    ""
  );
}

async function fetchCrmInterestItems(
  baseUrl: string,
  apiKey: string,
  locale?: string,
): Promise<CrmInterestOption[]> {
  try {
    const query = new URLSearchParams();
    if (locale?.trim()) {
      query.set("Locale", locale.trim());
    }

    const qs = query.toString();
    const endpoint = `${baseUrl}/Leads/interests${qs ? `?${qs}` : ""}`;

    const response = await fetch(endpoint, {
      method: "GET",
      headers: {
        "X-Landing-Page-Key": apiKey,
      },
      cache: "no-store",
    });

    const rawBody = await response.text().catch(() => "");

    if (!response.ok) {
      console.warn(
        `[CRM Interests] HTTP ${response.status} from ${endpoint}:`,
        rawBody.slice(0, 300),
      );
      return [];
    }

    let payload: CrmInterestsResponse;
    try {
      payload = JSON.parse(rawBody) as CrmInterestsResponse;
    } catch {
      console.warn("[CRM Interests] Non-JSON response:", rawBody.slice(0, 300));
      return [];
    }

    const list = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload?.items)
          ? payload.items
          : Array.isArray(payload?.interests)
            ? payload.interests
            : [];

    if (list.length === 0) {
      console.warn(
        "[CRM Interests] Returned 0 items. Raw payload:",
        rawBody.slice(0, 300),
      );
    }

    const seen = new Set<string>();
    const options: CrmInterestOption[] = [];

    for (const item of list) {
      const label = extractInterestLabel(item);
      if (!label) continue;

      const key = normalizeKey(label);
      if (seen.has(key)) continue;
      seen.add(key);

      options.push({
        id: item.id !== undefined ? String(item.id) : key || label,
        name: label,
      });
    }

    return options;
  } catch (err) {
    console.warn("[CRM Interests] Fetch failed:", err);
    return [];
  }
}

export async function getLandingPageInterests(
  locale?: string,
): Promise<CrmInterestOption[]> {
  const baseUrl = process.env.CRM_API_BASE_URL?.replace(/\/+$/, "");
  const apiKey = process.env.CRM_LANDING_PAGE_KEY;

  if (!baseUrl || !apiKey) {
    console.warn("[CRM] CRM_API_BASE_URL or CRM_LANDING_PAGE_KEY is missing.");
    return [];
  }

  return fetchCrmInterestItems(baseUrl, apiKey, locale);
}

export async function appendLeadToCrm(input: CrmContactLeadInput): Promise<void> {
  const baseUrl = process.env.CRM_API_BASE_URL?.replace(/\/+$/, "");
  const apiKey = process.env.CRM_LANDING_PAGE_KEY;

  if (!baseUrl || !apiKey) {
    throw new Error("CRM_API_BASE_URL or CRM_LANDING_PAGE_KEY is missing.");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(`${baseUrl}/leads/landing-page`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Landing-Page-Key": apiKey,
      },
      body: JSON.stringify({
        name: input.name,
        phone: input.phone,
        email: input.email || null,
        program: input.track,
        message: input.message || null,
        campaignName: input.campaignName ?? "Landing Page",
        locale: input.locale || null,
        timestamp: new Date().toISOString(),
      }),
      redirect: "error",
      cache: "no-store",
      signal: controller.signal,
    });

    if (response.status === 409) {
      return;
    }

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "");
      throw new Error(
        `CRM ingestion failed with status ${response.status}${errorBody ? `: ${errorBody.slice(0, 300)}` : ""}`,
      );
    }
  } finally {
    clearTimeout(timeout);
  }
}