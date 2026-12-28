---
title: "BreathGate: your breathing rate is the controller"
published: false
tags: presagechallenge, accessibility, javascript, healthtech
---

*This is a submission for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09)*

## What I Built

BreathGate is an accessibility-first mini game where calm breathing (≤14 breaths/min, measured from the camera with the Presage SmartSpectra SDK) opens a gate and moves the hero forward; fast breathing holds progress. Consent screen first, nothing recorded or uploaded by the page, and a clearly labelled replay sandbox for development fallback — replay is never presented as a live measurement.

## Demo

Live mode: `npm install && SMARTSPECTRA_API_KEY=... npm start`, then open http://127.0.0.1:4173 and tap "Use live camera (SmartSpectra)".
[INSERT demo video link before publishing — live phone-camera take via SMARTSPECTRA_INPUT=custom, or clearly-labelled prerecorded-clip SDK run via replay-file.mjs]

Replay sandbox (labelled simulated signal, no key needed) is available on the same page for judges without a key.

## Code

https://github.com/Jeffboyz/breathgate-presage

## How it works

`server.mjs` is a local Node bridge: it imports the official `@smartspectra/node-sdk`, requests `breathingMetrics`, decodes metric frames with `decodeMetrics`, extracts `breathing.rate`, and streams it to the browser over Server-Sent Events. The API key stays server-side in `SMARTSPECTRA_API_KEY`; telemetry is disabled. The UI feeds each rate into `gateState(bpm, 14)` — calm opens, too-fast/no-signal holds. Core logic is pure functions with Node unit tests (`node test_breath.js`: rate estimation on synthetic waveforms, gate open/hold/no-signal, NaN/Infinity/boundary/short-window edge cases). Without a key, `/health` and `/events` report the missing key honestly instead of fabricating a reading.

## How it responds to human signals

Breathing rate is the only controller: settle at or below 14 breaths/min and progress fills; breathe fast and the gate holds until you slow down. The waveform, reading, gate state, and session log update live so the player feels the measurement as a consequence, not a dashboard number.

## What I learned

There is no SmartSpectra browser SDK, so the key and SDK live in a small Node bridge and the browser only sends consented camera frames (`useCustomInput` + `sendFrame`). A prerecorded consented clip can also be measured by the real SDK via `useFile()` — useful on a headless build machine, and labelled as prerecorded, never as live. Without a key the app refuses to invent a reading.

## Camera consent & data handling

Camera starts only after the consent click. Frames are processed by the SmartSpectra SDK for breathing-rate estimation; this app records, stores, and uploads nothing. SDK telemetry is disabled (`enableTelemetry: false`); the SDK contacts Presage to authenticate the API key. No diagnosis, treatment, or medical claims; no covert monitoring. The replay sandbox is a labelled simulated signal for judges without a key and is never presented as a live measurement.
