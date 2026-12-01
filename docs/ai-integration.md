# Ctrl_Agri — AI Analysis Integration Guide

## Current Status: DEMO Mock Service Only
Ctrl_Agri currently routes `/api/analysis` through `MockDemoAnalysisService` (`src/lib/ai/analysisService.ts`).
- Every response is visibly labelled `isDemo: true` (`DEMO`).
- `agronomyApproved` is `false` and `treatmentRecommendationsEnabled` is `false`.
- No real disease diagnosis or chemical advice is produced.

## Service Architecture
- **Interface:** `CropAnalysisService` in `src/lib/ai/analysisService.ts`
- **Schemas:** `AnalysisRequestSchema` and `AnalysisResponseSchema` in `src/lib/schemas/aiAnalysis.ts`
- **Server Route:** `POST /api/analysis` (`src/app/api/analysis/route.ts`) — validates inputs/outputs with Zod and keeps any future `AI_SERVICE_API_KEY` strictly on the server.
- **Audit Fields:** Visits store `modelVersion`, `analysisStatus`, `analyzedAt`, and `lastAnalysis` for traceability.

## Prerequisites Before Enabling Real Inference
Do **not** replace `MockDemoAnalysisService` with a live model until all of the following are complete:

1. **Server Environment Configuration (`.env.local`):**
   - `AI_SERVICE_URL` — HTTPS endpoint for the inference service (or local model runner).
   - `AI_SERVICE_API_KEY` — Server-only credential (never prefixed with `NEXT_PUBLIC_`).
2. **Per-Crop Model Validation:**
   - Validate precision, recall, and calibration separately for **tomato**, **rice**, and **cotton** under realistic field lighting.
   - Calibrate `LOW_CONFIDENCE_THRESHOLD` (currently `0.65`) so uncertain predictions route to **Retake Photo** or **Expert Review**.
3. **Image-Quality Gate:**
   - Ensure the real model or pre-filter rejects or flags **blurry**, **dark**, **low-resolution**, and **non-leaf** images.
4. **Agronomy Approval Gate:**
   - Treatment and chemical recommendations must remain disabled (`canEnableTreatmentAdvice()`) unless:
     - `isDemo === false`
     - `supportStatus === 'supported'`
     - `agronomyApproved === true` for that specific crop and condition.
5. **Human Expert Review Workflow:**
   - Connect `Request Expert Review` to PostgreSQL and the `/support/review-queue` workflow so uncertain or flagged samples are reviewed by qualified agronomists.
