# DevSparks Landing Page

A bilingual (**English / Arabic**) landing page for **DevSparks**, an online programming academy. Built with **Next.js 16 (App Router)**, **React 19**, **Tailwind CSS v4**, and **TypeScript**, featuring dynamic CRM integration for program selection, dual-destination lead capture (CRM + Google Sheets), production security headers, and structured SEO.

---

## Key Features

- **Bilingual & Full RTL/LTR Support (`[lang]`):**
  - Locale-based routing (`/en` and `/ar`) with automatic language detection via `proxy.ts` using `Accept-Language`.
  - Localized typography (`Geist` & `Geist_Mono` for English, `Cairo` for Arabic) and automatic `dir="ltr"` / `dir="rtl"` switching.
- **Dynamic CRM & Google Sheets Integration:**
  - Fetches available tracks/interests dynamically from the CRM REST API (`GET {CRM_API_BASE_URL}/Leads/interests`) with automatic dictionary fallback.
  - Submits admissions inquiries via `POST /api/contact` in parallel (`Promise.allSettled`) to both the **CRM API** (`POST /leads/landing-page`) and a **Google Sheets Webhook**.
- **Hardened Contact Endpoint & Security Headers:**
  - Request validation for payload size (`8 KB` limit), `application/json` content type, `Origin`/`Referer` allowlisting, honeypot field (`website`), and in-memory IP rate limiting (5 requests per 15 minutes).
  - Strict HTTP security headers configured in `next.config.ts` (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`).
- **Technical SEO & Structured Data:**
  - Dynamic localized metadata, `OpenGraph`, `Twitter Cards`, `hreflang` alternates, `robots.ts`, and `sitemap.ts`.
  - Embedded **Schema.org (`JSON-LD`)** graph for `EducationalOrganization`, `WebSite`, `Course`, and `FAQPage`.

---

## Tech Stack

- **Framework:** Next.js `16.3.5` (App Router)
- **UI Library:** React `19.2.8`
- **Styling:** Tailwind CSS `v4` (`@tailwindcss/postcss`)
- **Language:** TypeScript `5`
- **Integrations:** Custom ASP.NET Core CRM API & Google Apps Script Webhook
- **Deployment:** Vercel

---

## Project Structure

```text
├── app/
│   ├── [lang]/
│   │   ├── dictionaries/     # en.json & ar.json translations
│   │   ├── layout.tsx        # Locale layout, fonts, RTL/LTR & metadata
│   │   └── page.tsx          # Dynamic landing page sections
│   ├── api/
│   │   └── contact/route.ts  # Secured lead submission endpoint
│   ├── globals.css           # Tailwind v4 theme & animations
│   ├── robots.ts             # Robots.txt generator
│   └── sitemap.ts            # Bilingual XML sitemap
├── components/
│   ├── layout/               # Header, Footer, LanguageSwitcher, NavLinks
│   ├── sections/             # Hero, Features, Courses, FAQ, ContactForm
│   ├── seo/                  # Schema.org JSON-LD component
│   └── ui/                   # Reusable UI primitives (Container, Reveal, etc.)
├── lib/
│   ├── contact.ts            # Validation, sanitization & honeypot helpers
│   ├── crm.ts                # CRM interests fetcher & lead ingestion client
│   ├── dictionary.ts         # Locale dictionary loader
│   ├── google-sheets.ts      # Google Sheets webhook client
│   ├── i18n.ts               # Supported locales & direction metadata
│   ├── rate-limit.ts         # In-memory sliding-window rate limiter
│   ├── request-guard.ts      # Origin, content-type & payload size guards
│   └── site.ts               # Site-wide contact & domain configuration
├── proxy.ts                  # Locale redirect proxy
└── next.config.ts            # Security headers & CSP configuration
