import test from "node:test";
import assert from "node:assert/strict";

// === Buyer onEvaluate logic (extracted for testing) ===

function evaluateDeliverable(deliverable) {
  try {
    const parsed = JSON.parse(deliverable || "{}");

    if (parsed.status === "ERROR") {
      return {
        approved: false,
        reason: `Service error: ${parsed.error_code || "UNKNOWN"} - ${parsed.message || "No details"}`
      };
    }

    if (parsed.status === "OK" && Array.isArray(parsed.items)) {
      return { approved: true, reason: "Approved." };
    }

    return { approved: false, reason: "Unexpected deliverable format." };
  } catch {
    return { approved: false, reason: "Deliverable is not valid JSON." };
  }
}

// === Approve cases ===

test("BUYER: approves valid OK deliverable", () => {
  const deliverable = JSON.stringify({
    service: "latest_news",
    status: "OK",
    timestamp: new Date().toISOString(),
    count: 2,
    items: [
      { event_id: "1", title: "Test", topic: "market", summary: "s", confidence: 0.8, article_count: 1, citations: [], key_figures: [], created_at: "2026-01-01", window_end: "2026-01-01" },
      { event_id: "2", title: "Test2", topic: "market", summary: "s2", confidence: 0.9, article_count: 2, citations: [], key_figures: [], created_at: "2026-01-01", window_end: "2026-01-01" }
    ],
    meta: { total: 10 }
  });

  const result = evaluateDeliverable(deliverable);
  assert.equal(result.approved, true);
  assert.equal(result.reason, "Approved.");
});

test("BUYER: approves OK with empty items array", () => {
  const deliverable = JSON.stringify({
    service: "latest_news",
    status: "OK",
    count: 0,
    items: [],
    timestamp: new Date().toISOString()
  });

  const result = evaluateDeliverable(deliverable);
  assert.equal(result.approved, true);
});

// === Reject cases (refund triggered) ===

test("BUYER: rejects ERROR deliverable → refund", () => {
  const deliverable = JSON.stringify({
    service: "latest_news",
    status: "ERROR",
    error_code: "API_TIMEOUT",
    message: "Local news API timeout",
    timestamp: new Date().toISOString()
  });

  const result = evaluateDeliverable(deliverable);
  assert.equal(result.approved, false);
  assert.match(result.reason, /API_TIMEOUT/);
});

test("BUYER: rejects ERROR with EXECUTION_ERROR → refund", () => {
  const deliverable = JSON.stringify({
    service: "latest_news",
    status: "ERROR",
    error_code: "EXECUTION_ERROR",
    message: "Unhandled error",
    timestamp: new Date().toISOString()
  });

  const result = evaluateDeliverable(deliverable);
  assert.equal(result.approved, false);
  assert.match(result.reason, /EXECUTION_ERROR/);
});

test("BUYER: rejects ERROR with API_ERROR → refund", () => {
  const deliverable = JSON.stringify({
    service: "latest_news",
    status: "ERROR",
    error_code: "API_ERROR",
    message: "API responded with 500",
    timestamp: new Date().toISOString()
  });

  const result = evaluateDeliverable(deliverable);
  assert.equal(result.approved, false);
  assert.match(result.reason, /API_ERROR/);
});

test("BUYER: rejects invalid JSON deliverable → refund", () => {
  const result = evaluateDeliverable("not json at all");
  assert.equal(result.approved, false);
  assert.match(result.reason, /not valid JSON/);
});

test("BUYER: rejects null/empty deliverable → refund", () => {
  const result = evaluateDeliverable("");
  assert.equal(result.approved, false);
});

test("BUYER: rejects unexpected format (missing items) → refund", () => {
  const deliverable = JSON.stringify({
    service: "latest_news",
    status: "OK",
    count: 5
    // items missing
  });

  const result = evaluateDeliverable(deliverable);
  assert.equal(result.approved, false);
  assert.match(result.reason, /Unexpected deliverable format/);
});

test("BUYER: rejects status neither OK nor ERROR → refund", () => {
  const deliverable = JSON.stringify({
    service: "latest_news",
    status: "UNKNOWN",
    items: []
  });

  const result = evaluateDeliverable(deliverable);
  assert.equal(result.approved, false);
});

test("BUYER: rejects OK with items not array → refund", () => {
  const deliverable = JSON.stringify({
    service: "latest_news",
    status: "OK",
    items: "not an array"
  });

  const result = evaluateDeliverable(deliverable);
  assert.equal(result.approved, false);
});
