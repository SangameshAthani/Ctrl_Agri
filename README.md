# Ctrl_Agri (BloomGuard AI Agronomy Platform)

**Precision Crop Intelligence, Hyper-Local Weather Advisories & Dataset-Grounded Plant Pathology — Built for Field Farmers.**

Ctrl_Agri is an AI-assisted agricultural and horticultural decision-support platform built to help farmers scan leaves and plants for instant species identification and disease diagnosis, generate acreage-scaled cultivation and NPK fertilizer blueprints across **40 canonical Karnataka crops (72 verified pathology & agronomy records)**, monitor real-time microclimate disease triggers, and escalate high-risk cases to human agronomists.

[![Next.js](https://img.shields.io/badge/Next.js-16.4_(Turbopack)-000000?style=flat-square&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Drizzle_ORM-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://orm.drizzle.team/)
[![Firebase](https://img.shields.io/badge/Firebase-Auth_%26_Firestore-FFCA28?style=flat-square&logo=firebase&logoColor=black)](https://firebase.google.com/)
[![Google Gemini](https://img.shields.io/badge/Google-@google%2Fgenai-4285F4?style=flat-square&logo=google&logoColor=white)](https://ai.google.dev/)
[![Open-Meteo](https://img.shields.io/badge/Weather-Open--Meteo_Live-2E7D32?style=flat-square)](https://open-meteo.com/)
[![Vitest](https://img.shields.io/badge/Tests-Vitest_3.2-6E9F18?style=flat-square&logo=vitest&logoColor=white)](https://vitest.dev/)

- **Live Frontend:** https://techagri.vercel.app/
- **Backend API:** https://ctrl-agri.onrender.com
- **GitHub Repository:** https://github.com/Dhyanpol55/Ctrl_Agri

---

## Table of Contents

- [About the Project](#about-the-project)
- [Key Features](#key-features)
- [Screenshots](#screenshots)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Installation and Local Development](#installation-and-local-development)
- [Environment Variables](#environment-variables)
- [API Documentation](#api-documentation)
- [AI, Machine Learning and the Karnataka Agronomy Knowledge Base](#ai-machine-learning-and-the-karnataka-agronomy-knowledge-base)
- [Deployment](#deployment)
- [Security and Privacy](#security-and-privacy)
- [Limitations and Future Improvements](#limitations-and-future-improvements)
- [Contributing](#contributing)
- [License](#license)
- [Acknowledgements and Contact](#acknowledgements-and-contact)

---

## About the Project

### The Agricultural Problem
Foliar blights, rusts, bacterial wilts, viral leaf curls, and unseasonal moisture swings can devastate cereal, pulse, plantation, spice, vegetable, orchard, and floriculture crops within days of symptom onset. Across Karnataka's diverse agro-climatic zones (from Malnad coffee/arecanut plantations in Kodagu and Shivamogga to dry-chilli belts in Haveri and red-gram fields in Kalaburagi), growers often struggle with:
1. **Delayed or misidentified pathogen symptoms** when early lesions resemble nutrient deficiencies.
2. **Weather-blind irrigation and spraying** that accidentally accelerate fungal sporulation or cause spray drift.
3. **Imbalanced NPK application** (such as excess Nitrogen top-dressing during active blight or monsoon humidity spikes) that weakens plant cell walls.

### Why Early, Context-Aware Detection Matters
- **Narrow microclimate window:** Pathogens such as *Phytophthora infestans* (Late Blight), *Hemileia vastatrix* (Coffee Leaf Rust), *Colletotrichum capsici* (Byadgi Chilli Anthracnose), and *Pyricularia oryzae* (Rice Blast) explode when relative humidity exceeds 80–90% inside specific temperature bands.
- **Preventing blind chemical spraying:** Grounding every diagnosis in verified biological/organic controls (`Trichoderma`, `Pseudomonas`, neem formulations, Bordeaux mixture) and safety-gating chemical dosages behind confidence thresholds and PPE warnings prevents overuse and crop burn.
- **Precision fertilizer & irrigation scaling:** Translating per-hectare (`kg/ha`) or per-palm/tree (`g/palm/year`) agronomic guidance into exact Basal, Vegetative, and Flowering NPK split quantities for a farmer's actual plot size (in `acres`, `guntas`, or `hectares`) eliminates guesswork.

### How Ctrl_Agri Helps
Ctrl_Agri combines **2-step Gemini Vision plant species identification + pathology diagnosis**, a **72-record structured Karnataka Agronomic Knowledge Base (`Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv`)**, **live Open-Meteo hyper-local microclimate telemetry**, an **acreage-scaled 4-part Crop Cultivation Blueprint engine**, **bilingual English & Kannada voice-enabled advisories**, and **Cloud Firestore + offline-resilient sync** in a mobile-first web application.

### Intended Users
- **Farmers, Plantation Growers & Horticulturists:** Scan a leaf photo (even without pre-selecting the crop) to auto-detect the plant and disease, get bilingual English/Kannada audio and text remedies, set up crop cycles with scaled NPK & irrigation schedules, and track daily field reminders.
- **Agronomists & KVK / Extension Advisors:** Review low-confidence or severe escalated cases in the Agronomy Expert Review Queue (`/support/expert-review`), inspect multi-image sample batches and field telemetry, and guide safe Integrated Pest Management (IPM).

---

## Key Features

### Implemented Features

1. **Automatic Original Plant Identification & Dataset-Grounded Leaf Scanner (`/scouting/capture`, `/scouting/report`, `/api/analysis`)**
   - **Zero-Preselection Instant Scan:** Farmers can upload or capture 1–6 leaf/plant photos without manually selecting a crop (`crop: "auto"`). Gemini Vision (`gemini-4-hydrogen`) first identifies the original plant species and maps it against the 40 canonical Karnataka crops (plus general botanical recognition).
   - **Client-Side Image Quality Gate (`src/lib/agronomy/imageQuality.ts`):** Screens resolution (`>= 320px`), blur, darkness, and non-leaf framing before analysis.
   - **5-Part Structured Diagnostic Report:**
     1. *Detected Plant / Crop Name & Category* (with visual identification confidence and Karnataka growing regions).
     2. *Health Status & Exact Dataset Disease Match* (`record_id`, `disease_name`, `pathogen_type`, `causal_agent`, `affected_plant_parts`, `visual_symptoms`).
     3. *Live Weather Trigger Correlation* comparing current field temperature, humidity, dew point, and wind against the dataset's `trigger_weather_conditions` and `severity_risk_level`.
     4. *Prioritized Treatment & Dosage Plan* separating Cultural & Watering Adjustments (`disease_watering_adjustment`, `preventive_measures`), Organic & Biological Solutions (`organic_bio_solution`), and Safety-Gated Chemical Dosages (`chemical_solution_dosage` with agronomist/PPE warnings).
     5. *Bilingual Farmer Summary* in **English (`en`)** and **Kannada (`kn`)** with one-tap spoken audio (`ListenButton`).

2. **Karnataka Agronomic Knowledge Base — 40 Canonical Crops & 72 Verified Records (`data/Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv`, `src/lib/agronomy-dataset.ts`)**
   - Ingests and indexes all **72 records** (`CA_001`–`CA_072`) and **26 agronomic fields** across 8 crop categories:
     - **Cereals & Millets:** Rice (Paddy), Maize (Corn), Jowar (Sorghum), Ragi (Finger Millet), Wheat (Durum / Bread / Dicoccum), Sweet Corn
     - **Pulses & Oilseeds:** Tur Dal (Red Gram), Soybean, Groundnut, Pea (Garden / Field Pea)
     - **Commercial & Cash Crops:** Cotton, Sugarcane, Tobacco
     - **Plantation Crops:** Coffee (Arabica/Robusta), Arecanut (Betel Nut), Coconut
     - **Spices:** Chilli (Byadgi / Dry Red), Chilli (Green / Guntur / Hybrid), Chilli (Bird's Eye / Jeerige Menasu), Capsicum (Bell Pepper), Black Pepper, Cardamom, Turmeric (Haldi), Ginger, Garlic
     - **Vegetables & Tubers:** Tomato, Onion, Potato, Sweet Potato, Brinjal (Eggplant)
     - **Fruits & Orchards:** Mango, Grapes, Pomegranate, Banana
     - **Floriculture:** Rose, Jasmine (Mallige), Chrysanthemum (Sevanthi), Marigold, Gerbera
   - Includes fuzzy & regional **alias normalization** (`normalizeCropIdentifier`) handling English, Kannada transliterations (`bhatta`, `togari`, `adike`, `thengu`, `byadgi`, `jeerige menasu`, `mallige`, `sevanthi`, `eerulli`, `alugadde`), and botanical Latin names.

3. **4-Part Farm & Crop Cultivation Blueprint Engine (`/crop-cycles/new`, `/crop-cycles/[cycleId]`, `/api/crop-cycles/analyze`)**
   - When a farmer creates or inspects a crop cycle with their **Karnataka district**, **acreage (`acres` / `guntas` / `hectares`)**, **sowing date**, **soil type**, and **irrigation method**, Ctrl_Agri generates and persists a complete **Cultivation Blueprint**:
     1. **Regional & Soil Suitability Check:** Compares the farmer's district and soil type against `karnataka_regions`, `season`, `crop_duration_days`, `soil_type`, `optimal_soil_ph`, `optimal_temp_c`, and `optimal_humidity_pct`.
     2. **Cultivation & Critical Irrigation Schedule:** Maps `irrigation_method`, `water_requirement_mm`, `watering_schedule_plan`, `critical_irrigation_stages`, and `disease_watering_adjustment` across 4 dated DAS (Days After Sowing) growth milestones.
     3. **Acreage-Scaled NPK & Commercial Fertilizer Split Schedule:** Parses both field rates (`120:80:80 kg/ha`) and plantation per-palm/tree rates (`500g N : 320g P2O5 : 1200g K2O per palm/year`), scales them to the farmer's exact land area, calculates equivalent commercial **Urea, DAP, and MOP (kg)** bag estimates, and divides them into **Basal (At Sowing)**, **Vegetative / Tillering**, and **Flowering / Fruiting** splits.
     4. **Proactive Disease & Weather Watchlist:** Lists primary pathogens for that crop and auto-schedules preventive tasks into `/maintenance-plan` and `/notifications`.

4. **Live Hyper-Local Weather & Microclimate Advisories (`/api/weather`, `/dashboard`)**
   - Powered out-of-the-box by **Open-Meteo's free Forecast API** (zero API key required, with optional `OPENWEATHER_API_KEY` support).
   - Supports browser GPS geolocation (`Use GPS Location`), Karnataka/India district coordinate lookup, and Open-Meteo geocoding fallback.
   - Computes agricultural microclimate indicators: min/max temperature, relative humidity, precipitation probability & mm, wind speed, **Magnus-formula dew point (`°C`)**, **leaf wetness risk (`low` | `moderate` | `high`)**, **evapotranspiration (`ET₀ mm/day`)**, **soil moisture index**, and dynamic fungal/spray-drift/rain-delay advisories.

5. **Interactive Maintenance Plan, Alerts & Longitudinal Crop History (`/maintenance-plan`, `/notifications`, `/crop-history`)**
   - Stage-wise maintenance checklists, DAS growth-stage progress tracking, snooze/complete reminder controls, and proactive dataset-driven alerts for critical irrigation windows, NPK split top-dressings, and weather-triggered disease prophylaxis.
   - Historical scouting timeline comparing health scores, symptom trends (`Stable`, `Watch Closely`, `First Visit`), and visit notes across the crop cycle.

6. **Agronomist Escalation, Safety Disclaimers & Offline Sync Queue (`/support/*`, `/api/scouting/sync`)**
   - One-click escalation to the **Agronomy Expert Review Queue** (`/support/expert-review`) whenever diagnostic confidence is `< 65%` or severity is `severe`.
   - Offline-resilient scouting queue (`src/lib/offline/syncQueue.ts`) that buffers field visits in local storage when connectivity drops and synchronizes them to `/api/scouting/sync` and Cloud Firestore when online.

---

## Screenshots

> Add real screenshots of the deployed application under `docs/screenshots/` using the filenames below. Placeholder paths are provided so no synthetic images are generated.

| Workspace | Placeholder Path | What to Capture |
|---|---|---|
| Farmer Dashboard & Live Microclimate | `docs/screenshots/dashboard-weather.png` | Active crop cycle overview, live Open-Meteo leaf-wetness/dew-point metrics, and dynamic spray/fungal advisories |
| AI Plant & Leaf Scanner (`/scouting/capture`) | `docs/screenshots/ai-leaf-scanner.png` | Auto-detect plant mode, multi-leaf photo upload, exact Karnataka dataset match (`CA_001`–`CA_072`), and bilingual English/Kannada card |
| New Crop Cycle & 4-Part Cultivation Blueprint | `docs/screenshots/crop-cycle-blueprint.png` | 40-crop selector, Karnataka district suitability badge, acreage-scaled NPK split table (Urea/DAP/MOP kg), and disease watchlist |
| Maintenance Plan & Proactive Alerts | `docs/screenshots/maintenance-and-alerts.png` | DAS milestone timeline, critical irrigation stage reminders, and weather-triggered disease prevention tasks |
| Agronomy Expert Review & Safety Center | `docs/screenshots/expert-review-support.png` | Escalated low-confidence/severe scouting cases and pesticide PPE safety guidelines |

---

## Technology Stack

| Layer | Technologies Used in Repository |
|---|---|
| **Framework & Frontend** | Next.js 16.4 (`next`, App Router + Turbopack), React 19.3 (`react`, `react-dom`), TypeScript 5 (`typescript`), Tailwind CSS v4.3 (`tailwindcss`, `@tailwindcss/turbopack`) |
| **AI & Vision Pipeline** | Google GenAI SDK (`@google/genai`, `gemini-4-hydrogen`) with structured JSON `responseSchema`, 2-step automatic plant identification + Karnataka dataset-grounded pathology reasoning |
| **Agronomic Knowledge Engine** | `data/Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv` (72 records, 26 fields, 40 canonical crops) + typed RFC-4180 parser, alias normalizer, NPK/acreage calculator, and blueprint generator (`src/lib/agronomy-dataset.ts`) |
| **Weather & Geocoding** | Open-Meteo Forecast & Geocoding APIs (live default, no key required) + optional OpenWeatherMap API (`OPENWEATHER_API_KEY`) + Karnataka district coordinate catalog (`src/lib/weather/weatherService.ts`) |
| **Authentication & Cloud Sync** | Firebase Authentication (Google Sign-In via `signInWithPopup`) & Cloud Firestore (`firebase` v13.4) with hardened Eight-Pillars `firestore.rules` and real-time workspace synchronization (`src/lib/firebase/client.ts`) |
| **Relational Database & Object Storage** | PostgreSQL (`pg`) + Drizzle ORM (`drizzle-orm`, `drizzle-kit`) for server-side persistence (`src/db/schema.ts`), plus AWS S3-compatible presigned upload client (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`) |
| **Validation & Offline Resilience** | Zod v4 (`zod`) request/response schema validation (`src/lib/schemas/*`), browser local workspace & offline sync queue (`src/lib/offline/syncQueue.ts`), Web Speech API (`speechSynthesis` for EN/KN spoken advisories) |
| **Testing & Quality Tooling** | Vitest 3.2 (`vitest`), ESLint 9 (`eslint`, `eslint-config-next`, `@firebase/eslint-plugin-security-rules`), TypeScript compiler (`tsc --noEmit`) |

---

## System Architecture

Ctrl_Agri runs as a unified Next.js 16 App Router application serving both the responsive farmer/agronomist client workspaces and the `/api/*` backend routes. Client state synchronizes with **Cloud Firestore** (enforced by `firestore.rules`) and supports **PostgreSQL (Drizzle ORM)** + **offline sync queueing** for low-connectivity field environments.

```mermaid
flowchart TD
    Farmer["Farmer / Agronomist (Mobile / Desktop Web)"] -->|"1-6 Leaf Photos (Auto or Selected Crop)"| QualityGate["Client Image Quality & Metadata Check\n(Resolution, Blur, Darkness, Slot Notes)"]
    Farmer -->|"Add Crop Cycle (District, Acreage, Soil, Sowing Date)"| BlueprintUI["Crop Cycle Setup & Blueprint Viewer\n(/crop-cycles/new & /crop-cycles/[cycleId])"]

    QualityGate -->|"POST /api/analysis"| AnalysisAPI["Gemini Crop Analysis Service\n(src/lib/ai/analysisService.ts)"]
    BlueprintUI -->|"POST /api/crop-cycles/analyze"| CycleAnalyzeAPI["Cultivation Blueprint API\n(src/app/api/crop-cycles/analyze/route.ts)"]

    AnalysisAPI -->|"Step 1: Visual Species ID\nStep 2: Grounded Diagnosis"| Gemini["Google Gemini Vision (@google/genai)\ngemini-4-hydrogen + Structured JSON Schema"]
    AnalysisAPI <-->|"Retrieve Crop Records & Match Symptoms"| Dataset["Karnataka Agronomy Knowledge Base\nCtrl_Agri_Karnataka_Crop_Dataset-v2.csv\n(72 Records, 40 Crops, 26 Fields)"]
    CycleAnalyzeAPI <-->|"Suitability + Irrigation + Scaled NPK Splits"| Dataset
    CycleAnalyzeAPI -->|"Optional Live Advisory Synthesis"| Gemini

    AnalysisAPI <-->|"Live Field Microclimate"| WeatherAPI["Live Weather & Microclimate Service\n(/api/weather -> Open-Meteo / OpenWeather)"]
    CycleAnalyzeAPI <-->|"Temp & Humidity Trigger Check"| WeatherAPI

    Gemini -->|"Validated Output"| SafetyGate["Safety & Confidence Gate\n- Confidence >= 65% Threshold\n- Safety-Gated Chemical Dosages + PPE Notice\n- Bilingual English & Kannada Summary"]

    SafetyGate -->|"Persist Visits, Cycles & Proactive Tasks"| SyncLayer{"Auth & Persistence Layer"}
    SyncLayer -->|"Authenticated User"| Firestore["Firebase Auth & Cloud Firestore\n(/users, /farms, /cropCycles, /scoutingVisits)"]
    SyncLayer -->|"Server API / SQL Configured"| Postgres["PostgreSQL (Drizzle ORM)\n(src/db/schema.ts)"]
    SyncLayer -->|"Offline Field Capture"| OfflineQueue["Local Workspace & Offline Sync Queue\n(/api/scouting/sync when online)"]
```

---

## Project Structure

```text
.
├── data/
│   └── Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv  # 72-record, 26-field Karnataka Agronomic Knowledge Base
├── lib/
│   └── agronomy-dataset.ts                      # Re-export entry point for server/tool dataset access
├── docs/                                        # Architectural notes & ADRs
│   ├── architecture.md
│   └── adr/0001-core-stack.md
├── drizzle/                                     # Drizzle SQL migration output folder
├── public/                                      # Static assets & uploaded reference files
├── firebase-applet-config.json                  # Public Firebase Web SDK configuration
├── firebase-blueprint.json                      # Firestore entity & collection JSON Schema blueprint
├── firestore.rules                              # Production Firestore security rules (40 crops, owner/admin RBAC)
├── DRAFT_firestore.rules                        # Draft security rules for Eight-Pillars audit workflow
├── firestore.rules.test.ts                      # Security rules payload validation specification
├── security_spec.md                             # Firestore TDD security specification
├── drizzle.config.ts                            # Drizzle Kit configuration for PostgreSQL
├── next.config.ts                               # Next.js 16 configuration
├── vitest.config.ts                             # Vitest unit & integration test configuration
├── eslint.config.mjs                            # ESLint 9 flat config (Next.js + Firebase security rules)
├── tsconfig.json                                # TypeScript configuration
├── .env.example                                 # Environment variable template (no secrets)
└── src/
    ├── types/
    │   └── crop.ts                              # 40 canonical SUPPORTED_CROPS, CROP_CATALOG, soil & irrigation types
    ├── lib/
    │   ├── agronomy-dataset-raw.ts              # Embedded raw CSV constant for zero-I/O serverless/edge access
    │   ├── agronomy-dataset.ts                  # CSV parser, alias normalizer, disease matcher, NPK scaler, blueprint builder
    │   ├── agronomy-dataset.test.ts             # Unit tests for all 72 dataset records, auto-detection & NPK scaling
    │   ├── ai/
    │   │   ├── analysisService.ts               # GeminiCropAnalysisService (2-step plant ID + dataset diagnosis)
    │   │   └── analysisService.test.ts          # AI analysis pipeline & safety-gate unit tests
    │   ├── weather/
    │   │   └── weatherService.ts                # Live Open-Meteo + OpenWeather provider & agronomic risk engine
    │   ├── agronomy/
    │   │   ├── das.ts                           # Days After Sowing (DAS) & ISO date calculators
    │   │   ├── schedules.ts                     # Growth stage windows & dataset-driven crop schedules
    │   │   ├── maintenanceSchedule.ts           # Stage-wise crop maintenance tasks
    │   │   ├── scouting.ts                      # 1-6 leaf sample slot validator & visit summaries
    │   │   ├── imageQuality.ts                  # Client-side image resolution/blur/brightness validation
    │   │   ├── reminders.ts                     # Task reminder state management
    │   │   └── units.ts                         # Acres / Guntas / Hectares area conversions
    │   ├── firebase/
    │   │   ├── client.ts                        # Firebase Auth, Firestore sync, testConnection & handleFirestoreError
    │   │   └── AuthContext.tsx                  # React AuthProvider & real-time Firestore workspace hydration
    │   ├── storage/
    │   │   ├── demoStore.ts                     # Browser workspace state persistence
    │   │   ├── useDemoWorkspace.ts              # Reactive workspace hook across pages
    │   │   ├── serverWorkspaceStore.ts          # Server-side fallback store for API routes
    │   │   └── s3Client.ts                      # S3-compatible presigned URL helper
    │   ├── schemas/                             # Zod v4 schemas (aiAnalysis, onboarding, health, env)
    │   ├── offline/
    │   │   └── syncQueue.ts                     # Offline scouting visit queue & batch sync helper
    │   ├── auth/                                # Session guard & authentication helpers
    │   └── logging/                             # Structured JSON logger with secret redaction
    ├── db/
    │   ├── schema.ts                            # Drizzle ORM PostgreSQL tables (users, farms, cropCycles, scoutingVisits, etc.)
    │   └── index.ts                             # PostgreSQL connection pool
    ├── components/
    │   ├── scouting/ScoutingCaptureFlow.tsx     # AI Leaf Scanner UI (Auto-Detect plant mode + 5-section dataset report)
    │   ├── crops/CropCycleDetailView.tsx        # 4-part Farm & Crop Cultivation Blueprint view
    │   └── ui/                                  # Reusable accessible UI primitives (AppShell, Card, ListenButton, etc.)
    └── app/
        ├── page.tsx                             # Landing & production onboarding entry page
        ├── sign-in/page.tsx                     # Firebase Google Sign-In & farmer profile setup
        ├── dashboard/page.tsx                   # Farmer dashboard, live microclimate telemetry & quick actions
        ├── crop-cycles/
        │   ├── page.tsx                         # Active & historical crop cycles list
        │   ├── new/page.tsx                     # 40-crop selector, Karnataka district & live Cultivation Blueprint preview
        │   └── [cycleId]/                       # Detailed crop blueprint & edit routes
        ├── scouting/
        │   ├── page.tsx                         # Plant health check hub
        │   ├── capture/page.tsx                 # Instant AI Leaf Scanner & multi-sample field check
        │   └── report/page.tsx                  # Detailed diagnostic report, dataset remedies & bilingual summary
        ├── maintenance-plan/page.tsx            # Stage tasks + dataset-scheduled NPK, irrigation & prevention tasks
        ├── notifications/page.tsx               # Weather advisories, proactive disease alerts & task reminders
        ├── crop-history/page.tsx                # Longitudinal scouting & health score history
        ├── support/                             # Safety disclaimers, help, and Agronomy Expert Review Queue
        └── api/                                 # Next.js App Router backend endpoints
            ├── health/route.ts
            ├── auth/login/route.ts
            ├── weather/route.ts
            ├── analysis/route.ts
            ├── crop-cycles/route.ts
            ├── crop-cycles/analyze/route.ts
            ├── scouting/sync/route.ts
            ├── notifications/route.ts
            └── support/expert-review/route.ts
```

---

## Installation and Local Development

### Prerequisites
- **Node.js** `>= 20` (verified on `v24.x`)
- **npm** `>= 10` (or `bun`)
- Optional: **PostgreSQL** if running relational database migrations via Drizzle ORM

### 1. Clone the Repository
```bash
git clone https://github.com/Dhyanpol55/Ctrl_Agri.git
cd Ctrl_Agri
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
```bash
cp .env.example .env.local
```
Add your `GEMINI_API_KEY` in `.env.local` to enable live Gemini Vision leaf analysis and AI-synthesized cultivation advisories.
> **Out-of-the-Box Resilience:** Live weather (`/api/weather`) uses **Open-Meteo** by default with zero API keys required, and the Karnataka Agronomic Knowledge Base (`Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv`) is bundled directly in the repository.

### 4. Optional: Push or Migrate PostgreSQL Schema (Drizzle ORM)
If `DATABASE_URL` is configured in `.env.local`:
```bash
npm run db:generate
npm run db:migrate
```

### 5. Start the Development Server
Runs Next.js with Turbopack on `http://localhost:3000`:
```bash
npm run dev
```

### 6. Run Tests, Type-Checking, Linting & Production Build
```bash
npm run test        # Run all 11 Vitest test suites (52 unit & API tests)
npm run typecheck   # Run TypeScript compiler check (tsc --noEmit)
npm run lint        # Run ESLint across TypeScript + firestore.rules
npm run build       # Build production Next.js bundle
npm run start       # Start production server on port 3000
```

---

## Environment Variables

Do **not** commit `.env` or `.env.local` files containing real credentials. Configure these in `.env.local` for local development or in your hosting provider's environment settings.

| Variable | Side | Required | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | Server | Recommended | Enables Google Gemini Vision (`gemini-4-hydrogen`) 2-step automatic plant identification, multi-leaf pathology diagnosis (`/api/analysis`), and live cultivation blueprint synthesis (`/api/crop-cycles/analyze`). |
| `DATABASE_URL` | Server | Optional | PostgreSQL connection string (`postgresql://user:password@localhost:5432/ctrl_agri`) for Drizzle ORM persistence. Falls back cleanly to in-memory/Firestore workspace sync when unset. |
| `AUTH_SECRET` | Server | Optional (Prod) | Secret key (minimum 32 characters) for server session signing. |
| `AUTH_SESSION_MAX_AGE_SECONDS` | Server | Optional | Session lifetime in seconds (default `604800` / 7 days). |
| `OPENWEATHER_API_KEY` | Server | Optional | When provided, `/api/weather` can query OpenWeatherMap; otherwise `/api/weather` uses **Open-Meteo's free live API** automatically. |
| `WEATHER_API_BASE_URL` | Server | Optional | Custom weather endpoint override if self-hosting a weather proxy. |
| `WEATHER_API_KEY` | Server | Optional | Custom weather proxy key. |
| `STORAGE_ENDPOINT` | Server | Optional | S3-compatible endpoint (e.g., `https://s3.amazonaws.com` or Cloudflare R2) for private leaf image archival. |
| `STORAGE_REGION` | Server | Optional | S3 bucket region (default `ap-south-1`). |
| `STORAGE_BUCKET` | Server | Optional | S3 bucket name (default `ctrl-agri-private-samples`). |
| `STORAGE_ACCESS_KEY_ID` | Server | Optional | S3 access key ID. |
| `STORAGE_SECRET_ACCESS_KEY` | Server | Optional | S3 secret access key. |
| `AI_SERVICE_URL` | Server | Optional | External inference microservice URL override. |
| `AI_SERVICE_API_KEY` | Server | Optional | External inference microservice API key. |

*(Firebase client configuration is loaded from `firebase-applet-config.json` and protected by server-enforced `firestore.rules`.)*

---

## API Documentation

All backend routes live under `/api/*`, validate inputs with **Zod**, log structured events with secret redaction, and return consistent JSON error and success envelopes.

### Core Endpoints

| Method | Path | Auth | Responsibility |
|---|---|---|---|
| `GET` | `/api/health` | Public | Returns service liveness, timestamp, and environment readiness flags (`databaseConfigured`, `storageConfigured`, `weatherConfigured`, `aiConfigured`). |
| `POST` | `/api/auth/login` | Public | Validates farmer sign-in credentials (`phone` or `email` + `name`, `village`, `district`, `state`) and establishes an authenticated session cookie. |
| `GET` | `/api/weather` | Public / User | Fetches live **Open-Meteo** (or OpenWeather) current conditions, 7-day forecast, dew point, leaf wetness risk, evapotranspiration (`ET₀`), soil moisture index, and crop-stage agronomic advisories (`?district=&state=&lat=&lon=&crop=&das=`). |
| `POST` | `/api/analysis` | User | Runs **2-step Gemini Vision plant species auto-detection + Karnataka dataset-grounded disease diagnosis** across 1–6 leaf images plus live weather telemetry (`crop: "auto"` or any of the 40 canonical crops). |
| `POST` | `/api/crop-cycles/analyze` | User | Generates a complete **4-part Farm & Crop Cultivation Blueprint** from `Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv`, live `/api/weather` telemetry, and Gemini agronomic synthesis (`crop`, `district`, `area`, `areaUnit`, `soilType`, `irrigationMethod`, `sowingDate`). |
| `GET` / `POST` / `PATCH` | `/api/crop-cycles` | User | Lists, creates, or updates farmer crop cycles with full Zod validation against all 40 supported Karnataka crops. |
| `GET` / `POST` | `/api/scouting/sync` | User | Synchronizes offline/queued scouting visits and sample metadata with deduplication by `visit.id`. |
| `GET` / `POST` / `PATCH` | `/api/notifications` | User | Lists, creates, snoozes, or marks task and weather/disease alerts as completed. |
| `GET` / `POST` | `/api/support/expert-review` | User | Lists or submits escalated low-confidence/severe scouting cases to the Agronomy Expert Review Queue. |

### Sample Request & Response Payloads

#### 1. Unlabeled Leaf Scan (Automatic Plant Detection + Dataset Diagnosis) — `POST /api/analysis`
Request body (`crop: "auto"`):
```json
{
  "crop": "auto",
  "sampleSlot": 1,
  "fileName": "kodagu_coffee_leaf_sample.jpg",
  "mimeType": "image/jpeg",
  "width": 1280,
  "height": 960,
  "district": "Kodagu",
  "state": "Karnataka",
  "symptoms": ["Yellowish spots on upper leaf surface", "Bright orange powdery spore masses underneath"],
  "imageBase64": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQ..."
}
```
Response (`200 OK`):
```json
{
  "ok": true,
  "isDemo": false,
  "modelVersion": "gemini-4-hydrogen",
  "imageQualityResult": "acceptable",
  "supportStatus": "supported",
  "detectedPlant": {
    "cropId": "coffee",
    "cropName": "Coffee (Arabica/Robusta)",
    "cropCategory": "Plantation",
    "identificationConfidence": 0.94,
    "wasAutoDetected": true,
    "karnatakaRegions": "Kodagu, Chikkamagaluru, Hassan",
    "season": "Perennial",
    "optimalSoilPh": "5.5-6.5",
    "optimalTempC": "15-28",
    "optimalHumidityPct": "70-85"
  },
  "datasetMatch": {
    "recordId": "CA_020",
    "cropName": "Coffee (Arabica/Robusta)",
    "cropCategory": "Plantation",
    "diseaseName": "Coffee Leaf Rust",
    "pathogenType": "Fungal",
    "causalAgent": "Hemileia vastatrix",
    "affectedPlantParts": "Underside of leaves",
    "visualSymptoms": "Yellowish spots on upper leaf surface and bright orange powdery spore masses underneath; severe defoliation",
    "severityRiskLevel": "Critical",
    "triggerWeatherConditions": "Intermittent monsoon rains, temp 21-25C, dense shade",
    "organicBioSolution": "Balanced shade regulation + organic Bordeaux mixture + potassium silicate foliar spray",
    "chemicalSolutionDosage": "0.5% Bordeaux mixture (pre- and post-monsoon) or Hexaconazole 5 EC @ 2 mL/L or Oxycarboxin @ 1.5 g/L",
    "preventiveMeasures": "Prune bushes for airflow; regulate overhead shade; grow tolerant selections (Sln.9, Chandragiri)",
    "diseaseWateringAdjustment": "Avoid overhead sprinkler irrigation during humid/cloudy days to prevent spore splash"
  },
  "primaryDiagnosis": "Coffee Leaf Rust (Fungal: Hemileia vastatrix) on Coffee (Arabica/Robusta)",
  "severityLevel": "severe",
  "confidenceScore": 0.89,
  "observedHealthScore": 54,
  "bilingualSummary": {
    "en": "Detected Plant: Coffee (Arabica/Robusta) (Plantation). Grounded Karnataka Dataset Match [CA_020]: Coffee Leaf Rust (Fungal — Hemileia vastatrix)...",
    "kn": "ಪತ್ತೆಯಾದ ಬೆಳೆ: Coffee (Arabica/Robusta) (Plantation). ಕರ್ನಾಟಕ ಕೃಷಿ ಡೇಟಾಸೆಟ್ ಹೊಂದಾಣಿಕೆ [CA_020]: Coffee Leaf Rust..."
  }
}
```

#### 2. Generate Acreage-Scaled Crop Cultivation Blueprint — `POST /api/crop-cycles/analyze`
Request body:
```json
{
  "crop": "chilli-byadgi",
  "district": "Haveri",
  "soilType": "black-cotton",
  "irrigationMethod": "drip",
  "sowingDate": "2026-06-15",
  "area": 2.5,
  "areaUnit": "acres"
}
```
Response (`200 OK` summary):
- `regionalSuitability.suitabilityStatus`: `"Optimal Match"` (`Haveri (Byadgi), Dharwad, Gadag...`, optimal soil pH `6.5-7.5`)
- `fertilizerPlan.perHectareTargetKg`: `{ "n": 100, "p": 50, "k": 50 }`
- `fertilizerPlan.totalForFarmAreaKg` (scaled to `2.5 acres` = `1.012 ha`): `{ "n": 101.2, "p": 50.6, "k": 50.6 }`
- `fertilizerPlan.totalCommercialFertilizerForFarmKg`: `{ "ureaKg": 176.9, "dapKg": 110.0, "mopKg": 84.3 }`
- `fertilizerPlan.splitSchedule`: 3 dated split applications (`Basal Dose`, `Active Vegetative Split`, `Flowering / Fruiting Split`)
- `diseaseWatchlist`: Grounded entries for `CA_058` (*Anthracnose / Fruit Rot & Dieback*) and related Chilli diseases (`CA_059` *Chilli Leaf Curl Virus*, `CA_060` *Powdery Mildew*).

---

## AI, Machine Learning and the Karnataka Agronomy Knowledge Base

### Structured Knowledge Grounding (`Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv`)
Instead of relying on ungrounded generative hallucinations for sensitive agricultural advice, Ctrl_Agri grounds both its Vision Scanner and Crop Cycle Planner in a verified **72-record, 26-column dataset** (`data/Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv`):

| Field Group | Dataset Columns | How Ctrl_Agri Uses Them |
|---|---|---|
| **Crop & Regional Identity** | `record_id`, `crop_name`, `crop_category`, `karnataka_regions`, `season`, `crop_duration_days` | Maps 42 raw crop labels to 40 canonical crop IDs, validates district suitability, and builds DAS growth-stage windows. |
| **Soil & Climate Envelope** | `soil_type`, `optimal_soil_ph`, `optimal_temp_c`, `optimal_humidity_pct` | Flags soil mismatches, recommends organic FYM/drainage adjustments, and compares optimal vs. live temperature/RH. |
| **Pathology & Weather Triggers** | `disease_name`, `pathogen_type`, `causal_agent`, `affected_plant_parts`, `visual_symptoms`, `severity_risk_level`, `trigger_weather_conditions` | Injected into Gemini Vision's structured prompt context and matched against live `/api/weather` telemetry to evaluate active outbreak triggers. |
| **Integrated Pest Management (IPM)** | `organic_bio_solution`, `chemical_solution_dosage`, `preventive_measures` | Populates prioritized Biological, Cultural, and Safety-Gated Chemical treatment cards + proactive maintenance tasks. |
| **Water & Nutrient Management** | `irrigation_method`, `water_requirement_mm`, `watering_schedule_plan`, `critical_irrigation_stages`, `disease_watering_adjustment`, `npk_fertilizer_guidance` | Drives critical irrigation alerts, disease-time watering adjustments, and acreage-scaled NPK + Urea/DAP/MOP split calculations. |

### Safety & Confidence Guardrails
1. **Low-Confidence Threshold (`LOW_CONFIDENCE_THRESHOLD = 0.65`):** Any scan with confidence `< 65%` is automatically marked `uncertain` and routed to `request-expert-review` with treatment recommendations disabled.
2. **Severe Outbreak Escalation:** Diagnoses classified as `severe` or `Critical` prompt immediate escalation to the Agronomy Expert Review Queue (`/support/expert-review`).
3. **Safety-Gated Chemical Dosages:** Chemical recommendations (`chemical_solution_dosage`) are separated from cultural and organic/biological steps and accompanied by explicit PPE, pre-harvest waiting period, and wind-drift (`< 15 km/h`) warnings.

---

## Deployment

### 1. Frontend / Full-Stack on Vercel or Cloud Run
- **Framework Preset:** Next.js
- **Build Command:** `npm run build`
- **Start Command:** `npm run start`
- **Recommended Environment Variables:**
  - `GEMINI_API_KEY=<your-gemini-api-key>`
  - `DATABASE_URL=<your-postgresql-connection-string>` (optional if using Firebase Firestore as primary store)
  - `AUTH_SECRET=<32-char-random-secret>`

### 2. Firebase Firestore Security Rules Deployment
Whenever `firebase-blueprint.json` or `firestore.rules` is updated:
1. Run `npm run lint` to validate `firestore.rules` with `@firebase/eslint-plugin-security-rules`.
2. Deploy the rules to your Firebase project (`gen-lang-client-0989307142` / database `ai-studio-ctrlagri-dc2fe2d5-81b8-4003-859e-5990de4b6c21`).

---

## Security and Privacy

- **Hardened Eight-Pillars Firestore Security Rules (`firestore.rules`):**
  - Global default-deny fallback (`allow read, write: if false;`).
  - Strict schema blueprints (`isValidUserProfile`, `isValidFarm`, `isValidCropCycle`, `isValidScoutingVisit`) validating all 40 canonical crop IDs, field lengths, regex patterns, and server timestamps (`request.time`).
  - PII isolation on `/users/{userId}` (`allow list: if false;`) and relational parent-ownership verification (`exists()` + `get().data.ownerId == request.auth.uid`) across `/farms`, `/cropCycles`, and `/scoutingVisits`.
- **Server-Side API Key Isolation:** `GEMINI_API_KEY`, `DATABASE_URL`, and `STORAGE_SECRET_ACCESS_KEY` are accessed exclusively in server-side Route Handlers (`/api/*`) and never exposed to the browser bundle.
- **Secret-Redacted Logging (`src/lib/logging/logger.ts`):** Automatically redacts tokens, passwords, secrets, and base64 image payloads from server logs.
- **Input Validation:** Every `/api/*` endpoint validates request payloads through strict Zod schemas (`src/lib/schemas/*`) and enforces payload size bounds.

---

## Limitations and Future Improvements

### Current Limitations
1. **Surface Visual Constraints:** Sub-surface root rots, early vascular wilts, and microscopic mite/thrips infestations cannot always be confirmed from a single smartphone photo without field inspection or lab testing.
2. **Dataset Coverage Scope:** While `Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv` covers 40 major Karnataka crops and 72 high-impact disease protocols, rare micronutrient toxicities or localized minor pests outside the 72 records rely on general Gemini Vision botanical recognition + expert review escalation.
3. **Standardized Plantation Density Assumptions:** For perennial crops whose dataset NPK guidance is specified in grams per palm/tree/vine (e.g., Coconut, Arecanut, Mango, Banana, Black Pepper, Jasmine), per-hectare scaling uses standard Karnataka University of Agricultural Sciences (UAS) spacing densities unless customized.

### Planned / Future Improvements
- Add customizable tree/palm spacing inputs (`trees per acre`) for orchard and plantation crop cycles.
- Integrate live Karnataka APMC mandi market price feeds alongside harvest maturity milestones.
- Expand regional language voice and text output beyond English and Kannada to Telugu, Tamil, Marathi, and Hindi.

---

## Contributing

Contributions are welcome! To keep agronomic guidance accurate and production builds clean:

1. Fork the repository and create a feature branch (`git checkout -b feat/your-feature`).
2. Keep `firebase-blueprint.json`, `firestore.rules`, `src/lib/firebase/client.ts`, and `src/types/crop.ts` synchronized whenever modifying data models.
3. Run the full verification suite before opening a Pull Request:
   ```bash
   npm run test
   npm run typecheck
   npm run lint
   npm run build
   ```
4. Never commit `.env.local`, API keys, or unverified chemical dosage claims.

---

## License

No `LICENSE` file is currently included in this repository. Unless a license is added by the repository maintainers, all rights remain with the project authors.

---

## Acknowledgements and Contact

### Acknowledgements
- **Agronomic Reference Data:** `Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv` compiled from Karnataka agro-climatic zone recommendations (UAS Bengaluru / UAS Dharwad / ICAR / KVK package of practices).
- **Weather & Geocoding:** [Open-Meteo](https://open-meteo.com/) for real-time agricultural weather, dew point, evapotranspiration, and soil moisture telemetry.
- **Core Platform Ecosystem:** Next.js, React, Google GenAI (`@google/genai`), Firebase Auth & Firestore, Drizzle ORM, Tailwind CSS, and Vitest.

### Links & Contact
- **GitHub Repository:** https://github.com/Dhyanpol55/Ctrl_Agri
- **Live Web App:** https://techagri.vercel.app/
- **Backend Service:** https://ctrl-agri.onrender.com
- **Issues & Discussions:** Please report bugs or feature requests via [GitHub Issues](https://github.com/Dhyanpol55/Ctrl_Agri/issues).
