// Run with npm run test:confidence (Node 20+).
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

// This pure module has only type imports. Use the existing TypeScript compiler
// so the dependency-free test also runs on Node 20, without a TS loader.
const source = readFileSync(new URL("../src/lib/confidence.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { spanConfidence, formatConfidence } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

const llm = (attributes) => ({ type: "llm", attributes });

test("reads the object the SDKs write, and bare numbers", () => {
  const sdk = { mean_logprob: -0.25, mean_confidence: 0.78 };
  assert.equal(spanConfidence(llm({ "llm.confidence": sdk })), 0.78);
  assert.equal(spanConfidence(llm({ "llm.confidence": 0.4 })), 0.4);
  assert.equal(spanConfidence(llm({ mean_confidence: 0.9 })), 0.9);
  assert.equal(spanConfidence(llm({ "llm.confidence": 0 })), 0);
  assert.equal(spanConfidence(llm({ "llm.confidence": 1 })), 1);
});

test("ignores missing and invalid values", () => {
  for (const value of [undefined, null, "0.5", true, NaN, Infinity, -0.1, 1.01, 85, {}, [0.5]]) {
    assert.equal(spanConfidence(llm({ "llm.confidence": value })), null, String(value));
    assert.equal(spanConfidence(llm({ mean_confidence: value })), null, String(value));
  }
  assert.equal(spanConfidence(llm(null)), null);
  assert.equal(spanConfidence({ type: "tool", attributes: { "llm.confidence": 0.2 } }), null);
});

test("never rounds a score up across the low limit", () => {
  assert.equal(formatConfidence(0.5999), "59%");
  assert.equal(formatConfidence(0.6), "60%");
  assert.equal(formatConfidence(0.57), "57%");
  assert.equal(formatConfidence(1), "100%");
  assert.equal(formatConfidence(0.5999999999999), "59%");
  // The largest double below 0.6.
  const justUnder = 0.6 - Number.EPSILON / 2;
  assert.ok(justUnder < 0.6);
  assert.equal(formatConfidence(justUnder), "59%");
});

test("shows every whole percentage as itself", () => {
  assert.equal(formatConfidence(0.29), "29%");
  assert.equal(formatConfidence(0), "0%");
  for (let n = 0; n <= 100; n++) assert.equal(formatConfidence(n / 100), `${n}%`, `${n}/100`);
});
