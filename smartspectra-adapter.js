// Browser adapter: subscribes to the local Node bridge (server.mjs), which
// owns the Presage SmartSpectra Node SDK + API key server-side. The page never
// sees the key and never fabricates a reading: bridge errors hold the gate.
"use strict";
window.BreathGateSmartSpectra = {
  async start({ onRate, onError, onHint }) {
    if (location.protocol === "file:") {
      onError("Live SmartSpectra needs the local bridge: run `SMARTSPECTRA_API_KEY=... npm start`, then open http://127.0.0.1:4173. Replay sandbox is available and labelled.");
      return { stop() {} };
    }
    const source = new EventSource("/events");
    source.addEventListener("rate", (e) => {
      const { bpm } = JSON.parse(e.data);
      if (Number.isFinite(bpm)) onRate(bpm);
    });
    source.addEventListener("hint", (e) => { if (onHint) onHint(JSON.parse(e.data).hint || ""); });
    source.addEventListener("error", (e) => {
      let message = "SmartSpectra bridge unavailable — gate held, no live claim made.";
      try { message = JSON.parse(e.data).message || message; } catch {}
      onError(message);
    });
    return { stop: () => source.close() };
  },
};
