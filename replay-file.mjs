// BreathGate prerecorded-file replay through the OFFICIAL SmartSpectra SDK.
// Honest path when no live camera is available on the build machine:
// a consented, clearly-labelled prerecorded clip is processed by the real SDK
// via sdk.useFile() (public desktop/Node file input) — the breathing rate is
// measured by Presage from real frames, never simulated by this code.
// It is NOT a live-camera claim; label it "prerecorded clip" in any demo.
//
// Usage: SMARTSPECTRA_API_KEY=<your key> node replay-file.mjs <video.mp4> [seconds]
// Without a key this exits non-zero and prints no reading (no fabrication).
import { extractBreathingRate } from "./server.mjs";

const video = process.argv[2];
const maxSeconds = Number(process.argv[3] || 60);
const apiKey = process.env.SMARTSPECTRA_API_KEY || "";

if (!video) {
  console.error("Usage: SMARTSPECTRA_API_KEY=<your key> node replay-file.mjs <video.mp4> [seconds]");
  process.exit(2);
}
if (!apiKey) {
  console.error("SMARTSPECTRA_API_KEY not set — cannot run the real SDK, no reading fabricated.");
  process.exit(2);
}

const { SmartSpectraSDK, breathingMetrics, decodeMetrics } =
  await import("@smartspectra/node-sdk");
const sdk = new SmartSpectraSDK({
  apiKey,
  requestedMetrics: [...breathingMetrics],
  enableTelemetry: false,
});
let readings = 0;
sdk.on("metrics", (buf, timestampUs) => {
  const decoded = decodeMetrics(buf);
  if (Buffer.isBuffer(decoded)) return;
  const bpm = extractBreathingRate(decoded);
  if (bpm !== null) {
    readings++;
    const gate = bpm <= 14 ? "OPEN (calm)" : "HELD (too-fast)";
    console.log(`[prerecorded clip, real SDK] t=${Number(timestampUs || 0)}us breathing=${bpm.toFixed(1)}/min gate=${gate}`);
  }
});
sdk.on("validationStatus", (code, _ts, hint) =>
  console.log(`[validation] code=${code} hint=${hint || ""}`));
sdk.on("error", (code, message) => {
  console.error(`SmartSpectra error ${code}: ${message}`);
  process.exitCode = 1;
});
sdk.useFile(video);
sdk.start();
setTimeout(() => {
  console.log(readings
    ? `Done: ${readings} real SDK breathing-rate readings from prerecorded clip.`
    : "Done: SDK produced no breathing-rate reading from this clip (reported honestly).");
  process.exit(process.exitCode || (readings ? 0 : 3));
}, maxSeconds * 1000);
