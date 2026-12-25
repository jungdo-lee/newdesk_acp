# NewDesk ACP

**AI-Curated News Intelligence on ACP**

NewDesk is an AI agent service built on the [Agent Commerce Protocol (ACP)](https://app.virtuals.io/acp). It delivers curated, confidence-scored news items from multiple topics — optimized for autonomous AI agents, trading bots, and research applications.

> "Don't just read the news. Let AI read it for you."

---

## Key Features

| Feature | Description |
|---------|-------------|
| **AI-Curated News** | Confidence-scored articles filtered by topic and relevance |
| **Topic Filtering** | Market-specific or cross-topic aggregation |
| **Confidence Scoring** | Filter noise with adjustable `min_confidence` threshold |
| **Citation Tracking** | Every item includes source citations for verification |
| **Batch Control** | Request 1-20 items per call with `limit` parameter |

---

## Architecture

```
+---------------------------------------------------------------------+
|                         ACP Network (Cloud)                          |
|  +-------------+    +--------------+    +---------------------+     |
|  |  ACP Smart  |<---|  ACP Server  |<---|  WebSocket Room     |     |
|  |  Contract   |    |  (Virtuals)  |    |  (Event Broadcast)  |     |
|  |  (Base L2)  |    +--------------+    +---------------------+     |
|  +-------------+                                   ^                 |
|        ^                                           |                 |
+--------+-------------------------------------------+-----------------+
         |                                           |
         | 1. initiateJob()                          | 4. WebSocket
         |    (on-chain tx)                          |    Event
         |                                           |
+--------+--------+                         +--------+--------+
|   Buyer Agent   |                         |  Seller Agent   |
|                 |                         |   (NewDesk)     |
|  - AI Agent     |                         |                 |
|  - Research Bot |                         |  - News Curation|
|  - DeFi App    |                         |  - Confidence AI|
|                 |                         |  - 24/7 Online  |
+-----------------+                         +-----------------+
                                                     |
                                            +--------+--------+
                                            |  Local News API |
                                            |  (AI Pipeline)  |
                                            +-----------------+
```

**How it works:**
1. Buyer sends `initiateJob()` to ACP Smart Contract
2. ACP Contract escrows USDC and creates Job ID
3. ACP Server broadcasts event via WebSocket
4. NewDesk receives event, fetches and curates news
5. Result delivered on-chain, USDC released to seller

> The seller runs as a WebSocket client. No port forwarding or public IP required.

---

## Services & Pricing

| Service | Price (USDC) | Description |
|---------|:------------:|-------------|
| `latest_news` | $0.01 | AI-curated latest news with confidence scoring |

> See [PRICING.md](./PRICING.md) for detailed pricing rationale and strategy.

---

## Supported Topics

| Topic | Description |
|-------|-------------|
| `market` | Market & financial news |
| `all` | All topics aggregated |

---

## API Reference

### Request Format

```json
{
  "service": "latest_news",
  "topic": "market",
  "limit": 5,
  "min_confidence": 0.7
}
```

| Field | Type | Required | Default | Description |
|-------|------|:--------:|---------|-------------|
| `service` | string | Yes | — | Must be `"latest_news"` |
| `topic` | string | No | `"all"` | `"market"` or `"all"` |
| `limit` | integer | No | `5` | Number of items (1-20) |
| `min_confidence` | number | No | `0` | Minimum confidence threshold (0-1) |

### Response — Success

```json
{
  "service": "latest_news",
  "status": "OK",
  "timestamp": "2026-02-21T10:00:00.000Z",
  "count": 5,
  "items": [
    {
      "event_id": "evt_abc123",
      "title": "Bitcoin Surges Past $100K on ETF Inflows",
      "topic": "market",
      "summary": "BTC reached a new all-time high driven by...",
      "confidence": 0.92,
      "article_count": 12,
      "citations": ["https://..."],
      "key_figures": ["Bitcoin", "BlackRock"],
      "created_at": "2026-02-21T09:30:00.000Z",
      "window_end": "2026-02-21T10:00:00.000Z"
    }
  ],
  "meta": {
    "total": 42
  }
}
```

### Response — Error

```json
{
  "service": "latest_news",
  "status": "ERROR",
  "error_code": "API_TIMEOUT",
  "message": "Local news API timeout",
  "timestamp": "2026-02-21T10:00:00.000Z"
}
```

**Error codes:**

| Code | Description |
|------|-------------|
| `INVALID_INPUT` | Request validation failure |
| `API_TIMEOUT` | News API call timeout |
| `API_ERROR` | News API error response |
| `EXECUTION_ERROR` | Service execution error |

---

## Validation Rules

### Common Rules

| # | Check | Reject Message |
|---|-------|----------------|
| V-01 | Empty request | `Empty request` |
| V-02 | Invalid JSON | `Invalid JSON format. Expected JSON object.` |
| V-03 | Malicious content (`<script>`, `javascript:`, `eval()`, `exec()`, `on*=`) | `Suspicious content rejected` |
| V-04 | Unknown service | `Unsupported service: "xxx"` |

### Service-Specific Rules

| # | Check | Reject Message |
|---|-------|----------------|
| V-05 | `topic` not in supported list | `Unsupported topic. Supported: market, all` |
| V-06 | `topic` invalid format | `Invalid format: 'topic' must be a lowercase string (2-20 chars).` |
| V-07 | `limit` not integer or out of range | `Invalid format: 'limit' must be an integer between 1 and 20.` |
| V-08 | `min_confidence` not 0-1 | `Invalid format: 'min_confidence' must be a number between 0 and 1.` |

### False Positive Prevention

Normal words containing `script`, `eval` etc. are **not** blocked. Only actual injection patterns (e.g. `<script>`, `eval(`) trigger rejection.

---

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
# Fill in your credentials
```

### 3. Run Seller Agent

```bash
npm run seller
```

### 4. Run Buyer Agent (test)

```bash
npm run buyer
```

### 5. Run Tests

```bash
npm test
```

---

## Environment Variables

```env
# Seller Agent
SELLER_AGENT_WALLET_ADDRESS=0x...
SELLER_ENTITY_ID=1

# Buyer Agent
BUYER_AGENT_WALLET_ADDRESS=0x...
BUYER_ENTITY_ID=1

# Common
WHITELISTED_WALLET_PRIVATE_KEY=0x...
USDC_ADDRESS=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
NEWS_API_URL=http://localhost:3000/resource/latest
REQUEST_TIMEOUT_MS=8000
DEFAULT_PRICE_USDC=0.01
```

---

## Deployment

| Method | Example | Notes |
|--------|---------|-------|
| Local | `npm run seller` | Dev/test only |
| VPS | Oracle Free Tier, DigitalOcean | Use pm2 for process management |
| Cloud | Fly.io, Railway, Render | Recommended for 24/7 uptime |

**Requirements:**
- Node.js 20+
- Outbound network only (WebSocket client)
- 256MB+ RAM recommended
- 24/7 uptime for Seller Agent

---

## Graduation Checklist

- [ ] 10+ successful transactions
- [ ] 3 consecutive successful transactions
- [ ] Positive Butler test: all services delivered
- [ ] Negative Butler tests: all validation rules reject correctly
- [ ] Video recordings for each test scenario
- [ ] ACP SDK latest version
- [ ] Agent online 24/7

---

## Tech Stack

| Component | Technology |
|-----------|------------|
| Runtime | Node.js 20+ (ES Modules) |
| ACP SDK | `@virtuals-protocol/acp-node` |
| Blockchain | Base L2 (Chain ID: 8453) |
| Payment | USDC |
| News Source | Local AI News Pipeline |