import test from "node:test";
import assert from "node:assert/strict";
import { validateRequest } from "../src/validation.js";

test("rejects empty request", () => {
  const r = validateRequest("   ");
  assert.equal(r.ok, false);
  assert.equal(r.reason, "Empty request");
});

test("rejects invalid json", () => {
  const r = validateRequest("not-json");
  assert.equal(r.ok, false);
  assert.match(r.reason, /Invalid JSON format/);
});

test("rejects malicious input", () => {
  const r = validateRequest('{"service":"latest_news","topic":"market<script>"}');
  assert.equal(r.ok, false);
  assert.equal(r.reason, "Suspicious content rejected");
});

test("rejects unsupported service", () => {
  const r = validateRequest('{"service":"swap"}');
  assert.equal(r.ok, false);
  assert.match(r.reason, /Unsupported service/);
});

test("accepts valid request", () => {
  const r = validateRequest(
    JSON.stringify({ service: "latest_news", topic: "market", limit: 5, min_confidence: 0.7 })
  );

  assert.equal(r.ok, true);
  assert.equal(r.request.service, "latest_news");
});
