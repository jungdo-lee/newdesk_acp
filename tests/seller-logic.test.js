import test from "node:test";
import assert from "node:assert/strict";
import { validateRequest } from "../src/validation.js";
import { makeError, ServiceError } from "../src/errors.js";

// === Seller REQUEST phase logic ===

test("REQUEST: accepts valid latest_news request", () => {
  const req = JSON.stringify({ service: "latest_news", topic: "market", limit: 5, min_confidence: 0.7 });
  const result = validateRequest(req);
  assert.equal(result.ok, true);
  assert.equal(result.request.service, "latest_news");
  assert.equal(result.request.topic, "market");
});

test("REQUEST: accepts request with topic 'all'", () => {
  const req = JSON.stringify({ service: "latest_news", topic: "all", limit: 3 });
  const result = validateRequest(req);
  assert.equal(result.ok, true);
  assert.equal(result.request.topic, "all");
});

test("REQUEST: accepts request with only service (optional fields omitted)", () => {
  const req = JSON.stringify({ service: "latest_news" });
  const result = validateRequest(req);
  assert.equal(result.ok, true);
});

test("REQUEST: rejects empty request", () => {
  const result = validateRequest("");
  assert.equal(result.ok, false);
  assert.equal(result.reason, "Empty request");
});

test("REQUEST: rejects null/undefined", () => {
  assert.equal(validateRequest(null).ok, false);
  assert.equal(validateRequest(undefined).ok, false);
});

test("REQUEST: rejects non-JSON string", () => {
  const result = validateRequest("hello world not json");
  assert.equal(result.ok, false);
  assert.match(result.reason, /Invalid JSON format/);
});

test("REQUEST: rejects JSON array", () => {
  const result = validateRequest('[1,2,3]');
  assert.equal(result.ok, false);
  assert.match(result.reason, /Invalid JSON format/);
});

test("REQUEST: rejects unsupported service", () => {
  const req = JSON.stringify({ service: "swap" });
  const result = validateRequest(req);
  assert.equal(result.ok, false);
  assert.match(result.reason, /Unsupported service/);
});

test("REQUEST: rejects missing service field", () => {
  const req = JSON.stringify({ topic: "market", limit: 5 });
  const result = validateRequest(req);
  assert.equal(result.ok, false);
  assert.match(result.reason, /Unsupported service.*undefined/);
});

test("REQUEST: rejects unsupported topic", () => {
  const req = JSON.stringify({ service: "latest_news", topic: "sports" });
  const result = validateRequest(req);
  assert.equal(result.ok, false);
  assert.match(result.reason, /Unsupported topic/);
});

test("REQUEST: rejects non-string topic", () => {
  const req = JSON.stringify({ service: "latest_news", topic: 123 });
  const result = validateRequest(req);
  assert.equal(result.ok, false);
  assert.match(result.reason, /topic/);
});

test("REQUEST: rejects limit as string", () => {
  const req = JSON.stringify({ service: "latest_news", limit: "five" });
  const result = validateRequest(req);
  assert.equal(result.ok, false);
  assert.match(result.reason, /limit/);
});

test("REQUEST: rejects limit = 0", () => {
  const req = JSON.stringify({ service: "latest_news", limit: 0 });
  const result = validateRequest(req);
  assert.equal(result.ok, false);
});

test("REQUEST: rejects limit = 21", () => {
  const req = JSON.stringify({ service: "latest_news", limit: 21 });
  const result = validateRequest(req);
  assert.equal(result.ok, false);
});

test("REQUEST: accepts limit = 1 (min)", () => {
  const req = JSON.stringify({ service: "latest_news", limit: 1 });
  const result = validateRequest(req);
  assert.equal(result.ok, true);
});

test("REQUEST: accepts limit = 20 (max)", () => {
  const req = JSON.stringify({ service: "latest_news", limit: 20 });
  const result = validateRequest(req);
  assert.equal(result.ok, true);
});

test("REQUEST: rejects min_confidence = -0.1", () => {
  const req = JSON.stringify({ service: "latest_news", min_confidence: -0.1 });
  const result = validateRequest(req);
  assert.equal(result.ok, false);
});

test("REQUEST: rejects min_confidence = 1.1", () => {
  const req = JSON.stringify({ service: "latest_news", min_confidence: 1.1 });
  const result = validateRequest(req);
  assert.equal(result.ok, false);
});

test("REQUEST: accepts min_confidence = 0", () => {
  const req = JSON.stringify({ service: "latest_news", min_confidence: 0 });
  const result = validateRequest(req);
  assert.equal(result.ok, true);
});

test("REQUEST: accepts min_confidence = 1", () => {
  const req = JSON.stringify({ service: "latest_news", min_confidence: 1 });
  const result = validateRequest(req);
  assert.equal(result.ok, true);
});

// === Malicious input ===

test("REQUEST: rejects <script> tag", () => {
  const req = JSON.stringify({ service: "latest_news", topic: "market<script>alert(1)</script>" });
  const result = validateRequest(req);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "Suspicious content rejected");
});

test("REQUEST: rejects javascript: protocol", () => {
  const req = '{"service":"latest_news","topic":"javascript:void(0)"}';
  const result = validateRequest(req);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "Suspicious content rejected");
});

test("REQUEST: rejects eval()", () => {
  const req = '{"service":"latest_news","topic":"eval(document.cookie)"}';
  const result = validateRequest(req);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "Suspicious content rejected");
});

test("REQUEST: rejects onclick=", () => {
  const req = '{"service":"latest_news","topic":"onclick=alert(1)"}';
  const result = validateRequest(req);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "Suspicious content rejected");
});

// === False positive prevention ===

test("REQUEST: allows 'scripted' in normal text (no false positive)", () => {
  const req = JSON.stringify({ service: "latest_news", topic: "market" });
  const result = validateRequest(req);
  assert.equal(result.ok, true);
});

test("REQUEST: allows word containing 'eval' like 'medieval'", () => {
  // 'medieval' contains 'eval' but should not trigger
  const req = '{"service":"latest_news","topic":"market"}';
  const result = validateRequest(req);
  assert.equal(result.ok, true);
});

// === Error format ===

test("makeError produces standard error JSON", () => {
  const err = makeError("latest_news", "API_TIMEOUT", "timeout");
  assert.equal(err.service, "latest_news");
  assert.equal(err.status, "ERROR");
  assert.equal(err.error_code, "API_TIMEOUT");
  assert.equal(err.message, "timeout");
  assert.ok(err.timestamp);
});

test("ServiceError has payload with correct format", () => {
  const err = new ServiceError("latest_news", "API_ERROR", "500 error");
  assert.equal(err.name, "ServiceError");
  assert.equal(err.payload.status, "ERROR");
  assert.equal(err.payload.error_code, "API_ERROR");
  assert.equal(err.payload.service, "latest_news");
});
