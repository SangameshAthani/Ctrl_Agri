# Ctrl_Agri — Project Architecture Note

## 1. Overview & Design Goals
Ctrl_Agri is a mobile-first, responsive web application (and future PWA) for crop monitoring and crop maintenance, starting with **tomato**, **rice**, and **cotton**.

The architecture is designed to be:
- **Simple for a solo developer or small team to maintain:** One TypeScript codebase for UI and backend API routes.
- **Mobile-first and accessible:** Large touch targets, semantic HTML, keyboard navigation, high-contrast colors, and plain-language support.
- **Safe by default:** No secrets or private API keys in browser code; server-side validation on all API inputs/outputs; unvalidated AI predictions and chemical/treatment advice are gated behind explicit confidence indicators and expert-review flags.
- **Progressive toward offline:** Build and stabilize the online workflow first, then add Service Worker caching and an IndexedDB sync queue in a dedicated phase.

---

## 2. Tech Stack & Dependency Rationale

We keep dependencies minimal and intentional:

| Dependency | Purpose | Why we chose it |
|---|---|---|
| `next` (App Router) | Full-stack React framework | Provides both the responsive React UI and server-side API Route Handlers in one project, keeping API keys and authorization checks on the server. |
| `react`, `react-dom` | UI rendering | Standard component model with strong accessibility tooling and ecosystem support. |
| `typescript` | Static type checking | Catches data-shape bugs early (e.g., DAS date math, land area units, crop types). |
| `tailwindcss` | Utility-first CSS | Fast mobile-first responsive design (`mobile -> tablet -> desktop`) without shipping a heavy component library. |
| `zod` | Runtime schema validation | Validates all API request bodies and response payloads at runtime and infers TypeScript types from the same schema. |
| `vitest` | Unit & integration testing | Fast, native TypeScript test runner for domain logic (DAS calculation, growth stages, API schemas). |
| `eslint` + `eslint-config-next` | Linting | Catches React, accessibility (`jsx-a11y`), and Next.js pitfalls automatically. |

### Planned Additions (Added Only When Their Phase Begins)
- **PostgreSQL + ORM (e.g., Drizzle ORM or Prisma):** Added in the persistence phase for farmers, farms, crop cycles, scouting sessions, and tasks.
- **Authentication (HTTP-only session cookies, e.g., Auth.js or custom Argon2 + signed cookie):** Added alongside PostgreSQL so every API route enforces server-side ownership checks (`farmerId === session.userId`).
- **Object Storage (S3-compatible bucket via `@aws-sdk/client-s3` presigned URLs):** Added in the scouting image upload phase so 5–6 leaf/plant photos per session upload directly to object storage using short-lived, server-issued presigned URLs.
- **PWA / Offline Layer (Service Worker + IndexedDB via `idb`):** Added **only after** the online workflow is stable and tested.

---

## 3. Folder Structure

```text
Ctrl_Agri/
├── docs/
│   ├── architecture.md          # This architecture overview
│   └── adr/
│       └── 0001-core-stack.md   # Architecture Decision Record for core stack
├── public/                      # Static assets (icons, manifest in PWA phase)
├── src/
│   ├── app/                     # Next.js App Router pages & server API routes
│   │   ├── api/
│   │   │   └── health/route.ts  # Health check endpoint (Zod-validated)
│   │   ├── globals.css          # Tailwind CSS & accessible focus/theme styles
│   │   ├── layout.tsx           # Root HTML layout & metadata
│   │   └── page.tsx             # Initial responsive app shell
│   ├── components/
│   │   └── ui/                  # Reusable, accessible UI components
│   ├── lib/
│   │   ├── env.ts               # Server-only environment config access
│   │   └── schemas/             # Zod schemas for API requests & responses
│   └── types/                   # Shared TypeScript domain types
├── .env.example                 # Placeholder environment variables (no secrets)
├── package.json                 # Dependencies and development scripts
├── tsconfig.json                # Strict TypeScript configuration
└── vitest.config.ts             # Unit test runner configuration
```

---

## 4. Security & Data Boundaries

1. **No Secrets in Client Code:**
   - Only variables prefixed with `NEXT_PUBLIC_` are exposed to the browser.
   - `DATABASE_URL`, `AUTH_SECRET`, `STORAGE_SECRET_ACCESS_KEY`, `WEATHER_API_KEY`, and `AI_SERVICE_API_KEY` are read **only** in server code (`src/app/api/**` or Server Components).
2. **Server-Side Authorization:**
   - Once authentication is added, every API route will verify the user's session on the server and scope all database queries to the authenticated farmer's records.
3. **Validated API Contracts:**
   - Every API endpoint validates incoming JSON with `zod` before touching the database or external services.
4. **Agronomy & AI Safety:**
   - AI outputs must include confidence/uncertainty indicators, allow photo retakes, and support expert review.
   - Chemical or treatment recommendations remain disabled or clearly marked demo-only until validated for the specific crop and condition.

---

## 5. Offline & PWA Strategy (Deferred Until Online Flow Is Stable)
1. **App Shell Caching:** A Service Worker will cache static assets and core routes for weak-connectivity field use.
2. **Local Drafts & Sync Queue:** Scouting sessions (5–6 sample photos + notes) will be saved locally in IndexedDB first and uploaded when connectivity returns, with clear "Saved Offline / Synced" status indicators.
3. **No False Claims:** Offline mode will not be advertised as working until tested under simulated offline conditions in browser DevTools.
