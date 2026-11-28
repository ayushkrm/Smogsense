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
