import { APP_CONFIG } from "./config.js";
import { ServiceError } from "./errors.js";

const SERVICE_NAME = "latest_news";

function withTimeout(ms) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ms);
  return { controller, timeout };
}

function normalizeItem(item) {
  return {
    event_id: item.event_id,
    title: item.title,
    topic: item.topic,
    summary: item.summary,
    confidence: item.confidence,
    article_count: item.article_count,
    citations: item.citations || [],
    key_figures: item.key_figures || [],
    created_at: item.created_at,
    window_end: item.window_end
  };
}

export async function fetchLatestNews(params = {}) {
  const { controller, timeout } = withTimeout(APP_CONFIG.requestTimeoutMs);

  try {
    const response = await fetch(APP_CONFIG.newsApiUrl, {
      method: "GET",
      signal: controller.signal,
      headers: { Accept: "application/json" }
    });

    if (!response.ok) {
      throw new ServiceError(SERVICE_NAME, "API_ERROR", `API responded with ${response.status}`);
    }

    const body = await response.json();
    const data = Array.isArray(body?.data) ? body.data : [];

    const filtered = data
      .filter((item) => {
        if (!params.topic || params.topic === "all") return true;
        return item.topic === params.topic;
      })
      .filter((item) => {
        if (params.min_confidence === undefined) return true;
        return Number(item.confidence || 0) >= params.min_confidence;
      })
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());

    const limited = filtered.slice(0, params.limit || 5).map(normalizeItem);

    return {
      service: SERVICE_NAME,
      status: "OK",
      timestamp: new Date().toISOString(),
      count: limited.length,
      items: limited,
      meta: body?.meta || { total: data.length }
    };
  } catch (error) {
    if (error.name === "AbortError") {
      throw new ServiceError(SERVICE_NAME, "API_TIMEOUT", "Local news API timeout");
    }
    if (error instanceof ServiceError) {
      throw error;
    }
    throw new ServiceError(SERVICE_NAME, "EXECUTION_ERROR", error.message || "Unhandled service error");
  } finally {
    clearTimeout(timeout);
  }
}
