# Karigar

Voice-first platform: service providers and customers just phone in; an AI agent collects the details, the backend matches them by trade and location, and the provider is called to confirm the job.

## Run with Docker (one command)
```bash
docker compose up --build      # then open http://localhost:3000
```
No keys or `.env` needed. Optional values are listed in `.env.example`. Data persists in the `karigar-data` volume.

> Browsers only allow the microphone on `https://` or `http://localhost`. If the app is opened through another host or IP, speech input is blocked and the text box on each phone still works.

## Run without Docker
```bash
npm install
npm start          # http://localhost:3000
npm test           # matching tests
```
Use **Chrome or Edge on http://localhost:3000** (mic permission is remembered there; it is re-asked on file:// pages).

## How it works
1. **Provider phone**: call → agent asks trade, name, experience, area, availability → `POST /api/providers`.
2. **Consumer phone**: call → agent asks trade, problem, area, timing, name → `POST /api/requests`.
3. **Backend** ranks eligible providers (same trade, not busy, available; score = 100 − 8×km + 1.5×years) and walks the list.
4. Server pushes an `incoming` event (SSE) → provider phone rings → agent reads location and work → yes/no → `POST /api/requests/:id/respond`.
5. `no` or no answer → next provider. `yes` → server emits `confirmed` → consumer phone rings, agent confirms provider and number, SMS is shown.

## API
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/state` | providers, requests (with candidates), log, locations |
| GET | `/api/events` | SSE: `state`, `incoming`, `confirmed`, `unmatched` |
| POST | `/api/providers` | register a provider |
| POST | `/api/providers/seed` | add 4 sample providers |
| POST | `/api/requests` | create a customer request and start matching |
| POST | `/api/requests/:id/respond` | `{providerId, accepted, reason}` from the called provider |
| POST | `/api/reset` | clear all data |

## Layout
```
server/   index.js (routes, SSE, state machine) · matching.js (geo + ranking) · store.js (JSON file store)
public/   index.html · app.js (flows + dashboard) · phone.js (phone UI, speech I/O) · i18n.js (prompts) · util-nlu.js (parsing)
test/     matching.test.js
data/     db.json (created at runtime)
```

## Notes and limits
- Speech uses the browser Web Speech API (Chrome). To use **Wispr Flow** (or Whisper/Deepgram), replace `rec0()` in `public/phone.js` with a streaming client that calls `this.submit(text)`. Keep API keys on the server and proxy audio through it.
- The agent is rule-based slot filling in English, Hinglish, Hindi and Punjabi. For free-form understanding, call an LLM from the server for entity extraction.
- Telephony is simulated in the browser. Real calls need a provider (Exotel, Twilio, Knowlarity) wired to the same endpoints.
- Locality coordinates are approximate demo values; use a geocoding API for production.
