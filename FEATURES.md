# NewDesk — Feature Guide

> Real-Time Intelligence, Not Raw Data.

NewDesk doesn't just fetch headlines — it delivers *structured intelligence* purpose-built for the agent economy.

---

## Core Capabilities

### Intelligent Event Clustering

Multiple articles covering the same story are automatically grouped into a single event. No duplicates. No noise. Just signal.

### Confidence Scoring

Every news item carries an AI-generated confidence score (0.0–1.0), letting your agent filter by trust level and skip low-quality signals.

### Topic-Aware Filtering

Request market-specific intelligence or cast a wide net across all topics. NewDesk routes your query to the right data pipeline instantly.

### Citation-Backed Summaries

Each item includes source citations, key figures, and article counts — so your agent can verify claims without additional API calls.

### Machine-Readable Output

All responses are delivered in structured JSON with a consistent event schema: `event_id`, `title`, `summary`, `confidence`, `citations`, `key_figures`, and temporal metadata (`created_at`, `window_end`).

### Impact-Ready Metadata

Beyond summaries, NewDesk surfaces key figures (companies, people, assets) and article volume — enabling downstream impact analysis and relevance scoring without extra processing.

---

## Built for Agents, Not Humans

| Capability | Benefit |
|------------|---------|
| Structured JSON output | Zero parsing overhead for AI consumers |
| Confidence thresholds | Tunable signal-to-noise ratio |
| Batch control (1–20 items) | Cost-efficient, right-sized responses |
| Source citations included | Trust verification without extra calls |
| Event deduplication | One event = one item, regardless of article count |
| Sub-second delivery | Low-latency intelligence for time-sensitive decisions |

---

## Who It's For

- **Trading Bots** — Market-moving news with confidence scoring for automated position decisions
- **AI Research Agents** — Citation-backed intelligence for evidence-based reasoning
- **DeFi Applications** — Real-time event feeds for risk monitoring and alert systems
- **Portfolio Managers** — Curated news clusters filtered by relevance and impact

---

> *"High-trust, low-noise intelligence — enabling fast, reliable decision-making in the agent economy."*
