# Configuration

All settings come from environment variables. Locally they are read from `.env` at the repo root (git-ignored); real environment variables win. Copy `.env.example` to start. Never put a real key in any file other than `.env`.

| Variable | Default | What it does |
|---|---|---|
| `NVIDIA_API_KEYS` | none | Comma-separated NVIDIA API Catalog keys. Used round-robin; a key that returns 429 or 5xx cools for 60 s; if every key fails, AI is marked unavailable for 5 minutes and every feature shows its manual path. |
| `NVIDIA_BASE_URL` | `https://integrate.api.nvidia.com/v1` | OpenAI-compatible endpoint. |
| `OPENROUTER_API_KEYS` | none | Optional fallback, used only when every NVIDIA key fails. Same Nemotron models; never the `:free` endpoints. |
| `TAVILY_API_KEYS` | none | Comma-separated Tavily keys, same pool behaviour. Every search is limited to an official-domain allowlist per use case. |
| `DATABASE_URL` | `sqlite:///./rootline.db` | SQLite locally; Postgres (Supabase) in production. |
| `FIELD_ENCRYPTION_KEY` | dev-derived | Fernet key for documents, A-numbers, evidence notes and screener answers. Required in production. Generate: `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"`. |
| `SESSION_SECRET` | `change-me` | Also seeds the development-only encryption key. Set a long random value. |
| `WEB_ORIGIN` | `http://localhost:3000` | The only origin allowed by CORS. |
| `NOTIFIER` | `simulator` | `console`, `email` or `simulator` (SMS, WhatsApp and voice are simulated and logged). |
| `AI_MODE` | `live` | `fixtures` answers from recorded files (tests and CI). The UI never presents fixtures as live. |
| `TICK_SECRET` | `change-me` | Protects `POST /internal/tick`, which sends due reminders. A cron calls it every minute in production. |
| `ROOTLINE_ENV` | `development` | `production` requires `FIELD_ENCRYPTION_KEY`, hides `/docs` and sets secure cookies. |
| `ROOTLINE_SCHEDULER` | `1` | Runs the in-process reminder loop. Set `0` when an external cron calls `/internal/tick`. |
| `API_URL` (web) | `http://127.0.0.1:8000` | Server-only: where the Next.js `/api/*` proxy forwards. Never `NEXT_PUBLIC_`, so it never reaches the browser. |
| `DEMO_PASSWORD` (seed) | random | Password for every demo account when running `python -m app.seed`. Printed once; never committed. |

`NARAROUTER_API_KEYS`, `EXPERIMENTALLAB_API_KEYS` and `AGENTROUTER_API_KEYS` are stored but not used: see docs/MODELS.md.
