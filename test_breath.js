const { breathingRateBpm, gateState, replaySignal } = require("./breath.js");
const assert = require("assert");
for (const bpm of [8, 12, 18, 24]) {
  const got = breathingRateBpm(replaySignal(60, bpm, 30), 30);
  assert(Math.abs(got - bpm) <= 1, `bpm ${bpm} got ${got}`);
}
assert.strictEqual(breathingRateBpm([1, 2, 3], 30), null);
assert.strictEqual(gateState(10, 14).open, true);
assert.strictEqual(gateState(22, 14).open, false);
assert.strictEqual(gateState(null, 14).reason, "no-signal");
console.log("BreathGate core tests PASS (replay signal, labelled sandbox)");
// Edge cases added 23 Dec 2026 revision:
assert.strictEqual(gateState(NaN, 14).reason, "no-signal");
assert.strictEqual(gateState(Infinity, 14).open, false);
assert.strictEqual(gateState(14, 14).open, true); // boundary: calm at target
assert.strictEqual(breathingRateBpm([], 30), null);
assert.strictEqual(breathingRateBpm(null, 30), null);
assert.strictEqual(breathingRateBpm(replaySignal(3, 12, 30), 30), null); // window too short
console.log("BreathGate edge tests PASS (NaN/Infinity/boundary/short-window)");
