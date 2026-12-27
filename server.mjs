// BreathGate local bridge: Presage SmartSpectra Node SDK -> SSE -> browser UI.
// Run: SMARTSPECTRA_API_KEY=... npm start   (key stays server-side, never in page)
// Without a key the server still serves the UI + labelled replay sandbox and
// /events reports an honest error instead of fabricating a live reading.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const port = Number(process.env.PORT || 4173);
const apiKey = process.env.SMARTSPECTRA_API_KEY || "";
const clients = new Set();
let sdk = null, sdkError = apiKey ? null : "SMARTSPECTRA_API_KEY not set — live SmartSpectra reading unavailable. Replay sandbox is labelled and available.";

function broadcast(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) res.write(payload);
}
export function extractBreathingRate(decoded) {
  const rates = decoded?.breathing?.rate;
  if (!Array.isArray(rates) || rates.length === 0) return null;
  const last = rates[rates.length - 1];
  const value = typeof last === "number" ? last : last?.value;
  return Number.isFinite(value) && value > 0 ? value : null;
}
async function startSdk() {
  if (!apiKey) return;
  try {
    const { SmartSpectraSDK, CameraSelection, breathingMetrics, decodeMetrics } =
      await import("@smartspectra/node-sdk");
    sdk = new SmartSpectraSDK({
      apiKey,
      requestedMetrics: [...breathingMetrics],
      enableTelemetry: false,
    });
    sdk.on("metrics", (buf, timestampUs) => {
      const decoded = decodeMetrics(buf);
      if (Buffer.isBuffer(decoded)) return;
      const bpm = extractBreathingRate(decoded);
      if (bpm !== null) broadcast("rate", { bpm, timestampUs: Number(timestampUs || 0), source: "SmartSpectra live camera" });
    });
    sdk.on("validationStatus", (code, _ts, hint) => broadcast("hint", { code, hint: String(hint || "") }));
    sdk.on("error", (code, message) => broadcast("error", { message: `SmartSpectra error ${code}: ${message}` }));
    sdk.useCamera(CameraSelection.default);
    sdk.start();
  } catch (e) {
    sdkError = `SmartSpectra SDK failed to start: ${e.message}. Install with: npm install @smartspectra/node-sdk`;
    broadcast("error", { message: sdkError });
  }
}
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".md": "text/markdown" };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  if (url.pathname === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ ok: true, liveSdkConfigured: Boolean(apiKey), sdkStarted: Boolean(sdk), sdkError }));
  }
  if (url.pathname === "/events") {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive" });
    clients.add(res);
    if (sdkError) res.write(`event: error\ndata: ${JSON.stringify({ message: sdkError })}\n\n`);
    else res.write(`event: hint\ndata: ${JSON.stringify({ hint: "SmartSpectra live session connecting…" })}\n\n`);
    req.on("close", () => clients.delete(res));
    return;
  }
  const rel = url.pathname === "/" ? "index.html" : normalize(url.pathname).replace(/^\/+/, "");
  if (rel.includes("..")) { res.writeHead(403); return res.end("forbidden"); }
  try {
    const body = await readFile(join(root, rel));
    res.writeHead(200, { "content-type": types[extname(rel)] || "application/octet-stream" });
    res.end(body);
  } catch { res.writeHead(404); res.end("not found"); }
});
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.listen(port, "127.0.0.1", async () => {
    console.log(`BreathGate http://127.0.0.1:${port} liveSdkConfigured=${Boolean(apiKey)}`);
    await startSdk();
  });
}
