# BreathGate — Presage SmartSpectra Round Two ($3,000 / 10×$300, deadline 28 Dec 2026 14:59 WIB)

**One-liner for judges:** An accessibility-first game whose only controller is your
breathing — SmartSpectra estimates breathing rate from the camera, calm breathing
(≤14/min) opens the gate and moves the hero, fast breathing holds progress.
No hands, no wearable, no signup: consent → camera → play in under 10 seconds.

## Why this, why SmartSpectra
- Breathing is the one input every player already has — including players who
  cannot use a keyboard, mouse, or controller. BreathGate turns a vital sign
  into a game mechanic with a real skill loop: settle your breathing to advance.
- The gate is honest: no signal = no progress, fast breathing = held gate.
  The player *feels* the measurement, which is exactly the demo SmartSpectra
  deserves — not a dashboard of numbers, a consequence you can see.

## How it works
```
camera (consent first) → SmartSpectra SDK breathing-rate stream → tick(bpm)
  → gateState(bpm, 14): calm ≤14 opens (+progress) / too-fast holds / no-signal holds
  → hero + gate + waveform + session log update live
```
- Core logic is pure and unit-tested (`breath.js`): `breathingRateBpm`,
  `gateState`, `replaySignal`. `node test_breath.js` PASS 25 Dec 2026
  (core: 8/12/18/24 bpm recovered within ±1; edge: NaN/Infinity/boundary/
  short-window all hold the gate safely).
- **Replay sandbox** is clearly labelled simulated signal for development and
  judge fallback — it is NEVER presented as a live measurement.
- Guardrails: camera denied/unavailable → honest message + replay offer;
  no recording/upload by this page; consent screen before any camera access.

## Demo script (60–90s, POCO recording — see PANDUAN-REKAM-POCO.md)
1. (0–10s) Consent screen, tap live camera. "My breathing is the controller."
2. (10–30s) Breathe fast on purpose → reading climbs, gate holds. "Too fast — held."
3. (30–60s) Slow exhale, settle ≤14 → gate opens, hero advances, progress bar fills.
4. (60–90s) Session log on screen (readings + gate events), replay sandbox
   labelled as fallback. Close: "No hands. Just breath."

## Status (honest, 25 Dec 2026)
Done: consent UI, gate logic + tests PASS, waveform/session-log UI, replay
sandbox, camera-denied guardrail, SmartSpectra adapter interface
(`smartspectra-adapter.js`: init(apiKey) → onBreathingRate(cb) → tick()).
Wired 28 Dec 2026: `server.mjs` local bridge imports the official
`@smartspectra/node-sdk`, requests `breathingMetrics`, decodes metrics with
`decodeMetrics`, and streams breathing rate to the UI over SSE. The API key
stays server-side (`SMARTSPECTRA_API_KEY`), telemetry disabled.
Run: `npm install && SMARTSPECTRA_API_KEY=... npm start` → http://127.0.0.1:4173
Without a key, `/health` and `/events` report the missing key honestly and
only the labelled replay sandbox runs. Redeem code PRESAGEDEV26 at
physiology.presagetech.com (first 250 redemptions, by 4 Jan 2027).
Still pending before any live claim: redeem key, record live camera demo,
publish the DEV submission post with #presagechallenge before 28 Dec 14:59 WIB.

## Input modes (28 Dec 2026 — three honest paths, no fabrication)
There is no SmartSpectra browser SDK; the official `@smartspectra/node-sdk`
runs server-side and the key never reaches the browser. `server.mjs` supports:
1. **Browser/phone camera (live):** `SMARTSPECTRA_INPUT=custom npm start` —
   the page asks consent, opens `getUserMedia`, and POSTs RGBA frames to
   `/frame`; the bridge feeds the SDK via `useCustomInput()` + `sendFrame()`.
   Phone camera needs the page served over HTTPS (or localhost on desktop).
2. **Prerecorded consented clip (real SDK, not live):**
   `SMARTSPECTRA_API_KEY=<key> node replay-file.mjs <video.mp4>` — the real
   SDK measures breathing rate from real frames via `useFile()`. Label any
   demo of this "prerecorded clip", never "live".
3. **Host webcam:** default `sdk.useCamera(...)`.
Without a key every path reports the missing key and produces no reading;
the labelled replay sandbox (simulated signal) is the only no-key mode.

## Camera consent & data handling
Camera starts only after the consent click. Frames are processed by the
SmartSpectra SDK for breathing-rate estimation; this app records, stores,
and uploads nothing. SDK telemetry is disabled (`enableTelemetry: false`);
the SDK contacts Presage to authenticate the API key. No diagnosis,
treatment, or medical claims; no covert monitoring.
