// BreathGate core logic — pure functions, unit-tested in Node.
// Signal source is pluggable: SmartSpectra SDK live camera (needs API key +
// phone recording) OR replay sandbox (clearly labelled, for dev/demo fallback).
// Replay data is NEVER presented as a live measurement.
"use strict";
function breathingRateBpm(samples, sampleRateHz) {
  // samples: chest-motion / PPG-like waveform numbers. Count upward zero
  // crossings of the mean-centred signal over the window.
  if (!Array.isArray(samples) || samples.length < sampleRateHz * 5) return null;
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  let crossings = 0;
  for (let i = 1; i < samples.length; i++) {
    if (samples[i - 1] - mean < 0 && samples[i] - mean >= 0) crossings++;
  }
  const minutes = samples.length / sampleRateHz / 60;
  return minutes > 0 ? crossings / minutes : null;
}
function gateState(bpm, target) {
  // Calm breathing (<= target) opens the gate; fast/unknown holds progress.
  if (bpm === null || !isFinite(bpm)) return { open: false, reason: "no-signal" };
  if (bpm <= target) return { open: true, reason: "calm" };
  return { open: false, reason: "too-fast" };
}
function replaySignal(seconds, bpm, sampleRateHz) {
  const n = Math.floor(seconds * sampleRateHz), out = [];
  for (let i = 0; i < n; i++) out.push(Math.sin(2 * Math.PI * (bpm / 60) * (i / sampleRateHz)));
  return out;
}
if (typeof module !== "undefined") module.exports = { breathingRateBpm, gateState, replaySignal };
