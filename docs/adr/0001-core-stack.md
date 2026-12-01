# ADR 0001: Core Stack & Monolith-First Architecture

- **Status:** Accepted
- **Date:** 2026-11-30

## Context
Ctrl_Agri is a responsive crop monitoring and maintenance web app (later PWA) for farmers working in potentially weak-connectivity field conditions. The project needs:
- Mobile-first, accessible UI in TypeScript + React
- A backend API with validated request/response schemas
- Relational storage (PostgreSQL), secure server-side auth, and object storage for crop photos
- Safe handling of private API keys (weather, AI)
- Low operational complexity for a beginner-friendly, maintainable codebase

## Decision
We chose a **Next.js (App Router) + TypeScript + Tailwind CSS** full-stack monolith with **Zod** for schema validation and **Vitest** for testing, deferring PostgreSQL, object storage, auth, and Service Worker/offline caching to their dedicated implementation phases.

### Why Next.js (App Router) over a separate Vite SPA + Express/Fastify backend?
- **Single repository & single run command (`npm run dev`):** No CORS headaches, no managing two servers or two TypeScript configs during early development.
- **Built-in server boundary:** Route Handlers (`src/app/api/*`) run on Node.js, keeping `DATABASE_URL`, `WEATHER_API_KEY`, and `STORAGE_SECRET_ACCESS_KEY` completely off the browser.
- **Easy to split later:** Domain logic (`src/lib/`) and Zod schemas (`src/lib/schemas/`) are plain TypeScript modules that can be extracted to a standalone service if traffic ever requires it.

### Why Tailwind CSS over a heavy component library?
- Minimal bundle size for slow rural mobile networks.
- Full control over semantic HTML, ARIA attributes, focus rings, and 44px+ touch targets.

## Consequences
- **Positive:** Fast onboarding, zero secret leakage to client bundles, strict end-to-end TypeScript types, minimal dependencies.
- **Trade-off:** Service Worker / offline support requires careful configuration with Next.js App Router, which we intentionally defer until the online workflows are stable and tested.
