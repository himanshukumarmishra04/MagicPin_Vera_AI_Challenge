# Vera Express Bot (magicpin AI Challenge)

Deterministic Express.js implementation of Vera's 4-context merchant & customer engagement engine.

## Setup & Run

```bash
npm install
cp .env.example .env
# Set LLM_API_KEY (or leave blank to run with deterministic grounded rules)
npm start
```

## Endpoints

- `GET /v1/healthz` — Liveness probe and loaded context counts
- `GET /v1/metadata` — Bot metadata
- `POST /v1/context` — Versioned idempotent context ingestion (`category`, `merchant`, `customer`, `trigger`)
- `POST /v1/tick` — Proactive trigger evaluation with suppression-key deduplication
- `POST /v1/reply` — Multi-turn reply classification (`auto_reply`, `hostile_or_opt_out`, `commitment`, `off_topic`, `general`)
- `POST /v1/teardown` — Resets in-memory state after evaluation
