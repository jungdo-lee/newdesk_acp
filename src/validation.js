const SUPPORTED_SERVICES = ["latest_news"];
const SUPPORTED_TOPICS = ["market", "all"];

const MALICIOUS_PATTERNS = [
  /<\s*script\b/i,
  /javascript\s*:/i,
  /(?:^|[^a-z])eval\s*\(/i,
  /(?:^|[^a-z])exec\s*\(/i,
  /on[a-z]+\s*=/i
];

function hasSuspiciousContent(raw) {
  return MALICIOUS_PATTERNS.some((pattern) => pattern.test(raw));
}

export function validateRequest(rawRequest) {
  if (!rawRequest || !String(rawRequest).trim()) {
    return { ok: false, reason: "Empty request" };
  }

  if (hasSuspiciousContent(rawRequest)) {
    return { ok: false, reason: "Suspicious content rejected" };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawRequest);
  } catch {
    return { ok: false, reason: "Invalid JSON format. Expected JSON object." };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, reason: "Invalid JSON format. Expected JSON object." };
  }

  if (!SUPPORTED_SERVICES.includes(parsed.service)) {
    return {
      ok: false,
      reason: `Unsupported service: \"${parsed.service ?? "undefined"}\"`
    };
  }

  if (parsed.service === "latest_news") {
    if (parsed.topic !== undefined) {
      if (typeof parsed.topic !== "string" || !/^[a-z-]{2,20}$/.test(parsed.topic)) {
        return { ok: false, reason: "Invalid format: 'topic' must be a lowercase string (2-20 chars)." };
      }
      if (!SUPPORTED_TOPICS.includes(parsed.topic)) {
        return {
          ok: false,
          reason: `Unsupported topic. Supported: ${SUPPORTED_TOPICS.join(", ")}`
        };
      }
    }

    if (parsed.limit !== undefined) {
      if (!Number.isInteger(parsed.limit) || parsed.limit < 1 || parsed.limit > 20) {
        return { ok: false, reason: "Invalid format: 'limit' must be an integer between 1 and 20." };
      }
    }

    if (parsed.min_confidence !== undefined) {
      if (typeof parsed.min_confidence !== "number" || parsed.min_confidence < 0 || parsed.min_confidence > 1) {
        return { ok: false, reason: "Invalid format: 'min_confidence' must be a number between 0 and 1." };
      }
    }
  }

  return { ok: true, request: parsed };
}
