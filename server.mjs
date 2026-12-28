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
let sdk = null, PixelFormat = null, customInputReady = false, sdkError = apiKey ? null : "SMARTSPECTRA_API_KEY not set — live SmartSpectra reading unavailable. Replay sandbox is labelled and available.";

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
    const { SmartSpectraSDK, CameraSelection, breathingMetrics, decodeMetrics, PixelFormat: PF } =
      await import("@smartspectra/node-sdk");
    PixelFormat = PF;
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
    // Input modes: SMARTSPECTRA_INPUT=camera (host webcam, default) |
    // custom (browser getUserMedia frames POSTed to /frame — phone camera
    // works when this page is served over HTTPS or localhost) |
    // file (SMARTSPECTRA_VIDEO=<path>, prerecorded consented clip via useFile).
    const input = process.env.SMARTSPECTRA_INPUT || "camera";
    if (input === "custom") { sdk.useCustomInput(); customInputReady = true; }
    else if (input === "file" && process.env.SMARTSPECTRA_VIDEO) sdk.useFile(process.env.SMARTSPECTRA_VIDEO);
    else sdk.useCamera(CameraSelection.default);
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
  if (url.pathname === "/frame" && req.method === "POST") {
    // Browser-camera frame ingest: raw RGBA body, x-width/x-height/x-timestamp-us headers.
    if (!sdk || !customInputReady) {
      res.writeHead(503, { "content-type": "application/json" });
      return res.end(JSON.stringify({ ok: false, error: sdkError || "custom input not enabled (set SMARTSPECTRA_INPUT=custom and SMARTSPECTRA_API_KEY)" }));
    }
    const w = Number(req.headers["x-width"]), h = Number(req.headers["x-height"]);
    const ts = Number(req.headers["x-timestamp-us"] || Date.now() * 1000);
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 16 || h < 16 || w > 1920 || h > 1920) {
      res.writeHead(400, { "content-type": "application/json" });
      return res.end(JSON.stringify({ ok: false, error: "bad frame dimensions" }));
    }
    const chunks = []; let size = 0;
    req.on("data", (c) => { size += c.length; if (size <= 2_000_000) chunks.push(c); });
    req.on("end", async () => {
      let rgba = Buffer.concat(chunks);
      if ((req.headers["content-type"]||"").includes("image/jpeg")) {
        try { const jpeg = (await import("jpeg-js")).default; const d = jpeg.decode(rgba, {useTArray:true}); rgba = Buffer.from(d.data); }
        catch(e){ res.writeHead(400,{"content-type":"application/json"}); return res.end(JSON.stringify({ok:false,error:"jpeg decode failed: "+e.message})); }
      }
      if (rgba.length !== w * h * 4) {
        res.writeHead(400, { "content-type": "application/json" });
        return res.end(JSON.stringify({ ok: false, error: `expected ${w * h * 4} RGBA bytes, got ${rgba.length}` }));
      }
      try {
        sdk.sendFrame(rgba, w, h, w * 4, PixelFormat.kRGBA, ts);
        res.writeHead(202, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
      } catch (e) {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: `sendFrame failed: ${e.message}` }));
      }
    });
    return;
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
  server.listen(port, process.env.HOST || "0.0.0.0", async () => {
    console.log(`BreathGate http://0.0.0.0:${port} liveSdkConfigured=${Boolean(apiKey)}`);
    await startSdk();
  });
}
