# SmogSense — Urban Air Quality Assistant

GenAI assistant that helps families and communities navigate winter smog. Built for **PromptWars Virtual — Challenge 6**.

## What it does
- **Live data, zero manual entry** — auto-detects location (or city search), pulls real-time US AQI, PM2.5, PM10, NO₂, O₃, SO₂, CO + weather and a 24h AQI forecast from Open-Meteo (CAMS).
- **Smog intelligence** — cleanest/worst hours today, smog-trap (inversion) risk from cold + calm air, cigarette-equivalent exposure.
- **Gemini-powered plan** tailored to household (children, elderly, respiratory conditions), commute, cooking fuel and heating:
  - Low-emission daily routine timed around clean-air windows
  - Indoor air-quality hacks
  - Sustainable alternatives with **quantified impact** (kg CO₂, g PM2.5 saved/month)
  - Health alerts for vulnerable members
- **Ask SmogSense** — follow-up Q&A grounded in the same live context.
- **Resilient** — rule-based offline plan if the AI is unavailable.

## Architecture
```
Browser (React + TS)
 ├─ Open-Meteo Air Quality / Forecast / Geocoding (live, no key)
 └─ POST /api/advise ──► Vercel function ──► Gemini (structured JSON output)
```
- Deterministic facts (AQI band, windows, emissions) are computed in code and passed to Gemini, so the model **explains real numbers instead of inventing them**.
- `responseSchema` forces structured output; `parsePlan` validates it defensively.

## Security
- API key only server-side (`x-goog-api-key` header, never in URL or bundle).
- Strict input sanitisation/clamping, payload size cap, per-IP rate limit.
- CSP, nosniff, referrer and permissions policies via `vercel.json`.

## Accessibility
Semantic landmarks, skip link, labelled controls, `aria-live` status, screen-reader table for the chart, colour + text for AQI, visible focus, reduced-motion support.

## Run
```bash
cp .env.example .env   # add GEMINI_API_KEY
npm install
npm run dev            # /api/advise served by Vite middleware
npm test               # 19 unit tests (vitest)
npm run build
```

## Deploy (Vercel)
Import the repo → add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`) env vars → deploy.
