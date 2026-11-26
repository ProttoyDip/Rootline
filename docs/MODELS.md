# Models

Recorded on 2026-11-26 by calling `GET /v1/models` on the NVIDIA API Catalog with the project key pool (30 models listed), then a one-line probe call to each candidate. Re-run with `backend/.venv/Scripts/python scripts/list_models.py`.

| Role (ARCHITECTURE.md) | Model | Status | Notes |
|---|---|---|---|
| Document reading | `nvidia/nemotron-3.5-super-vl-120b-a12b` | Callable | Vision-language. Reads notices, permits, passports, diplomas. |
| Second reader for dates and numbers | none | **Not available** | No NVIDIA OCR model is listed for this key. The cross-check is: regex over the PDF text layer when there is one, and regex over the vision model's own verbatim transcription (a separate call from the field extraction). If the two disagree on a date or number, the field is "needs check". |
| Summaries, drafts, translation, back-translation | `nvidia/nemotron-3.5-lightning-30b-a3b` | Callable | Fast (about 2 s). `nvidia/nemotron-3-ultra-550b-a55b` is also callable and kept as a fallback. `nvidia/riva-translate-4b-instruct-v2` is callable but ignored the target language in the probe, so translation uses the instruct model. |
| Embeddings (help guide, document search) | `nvidia/nemotron-3.5-embed-1b` | Listed | Not on any safety path. |
| Speech to text (translation box) | `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` (audio input) | **Live** (checked 2026-11-26) | `POST /transcribe` takes a 16 kHz WAV of up to 60 s and returns the transcript, which the person checks and fixes before translating. NVIDIA only, no OpenRouter fallback. The voice coach and Situation English still take typed answers. |
| Safety check in/out | `nvidia/llama-3.1-nemotron-safety-guard-8b-v3` | Callable | Returns `{"User Safety": "safe"}` style JSON. `nvidia/nemotron-3.5-content-safety` is listed but returns 404 on chat completions. |

Full list returned by `/v1/models`: bigcode/starcoder2-15b, fastino/gliner2-pii, google/gemma-3-12b-it, google/gemma-3-4b-it, minimaxai/minimax-m3.1-flash, mistralai/mistral-large-4-1t-a52b, moonshotai/kimi-k3.1-pro, nvidia/ai-synthetic-video-detector, nvidia/cosmos-reason2-8b, nvidia/embed-qa-4, nvidia/ising-calibration-1.5-31b, nvidia/llama-3.1-nemoguard-8b-topic-control, nvidia/llama-3.1-nemotron-safety-guard-8b-v3, nvidia/llama-3.2-nemoretriever-1b-vlm-embed-v1, nvidia/llama-3.2-nv-embedqa-1b-v1, nvidia/nemotron-3-nano-omni-30b-a3b-reasoning, nvidia/nemotron-3-ultra-550b-a55b, nvidia/nemotron-3.5-bolt-e4b, nvidia/nemotron-3.5-content-safety, nvidia/nemotron-3.5-embed-1b, nvidia/nemotron-3.5-embed-8b, nvidia/nemotron-3.5-lightning-30b-a3b, nvidia/nemotron-3.5-super-vl-120b-a12b, nvidia/nv-embedqa-mistral-7b-v2, nvidia/nvclip, nvidia/riva-translate-4b-instruct-v2, poolside/laguna-xs-2.1, snowflake/arctic-embed-l, stepfun-ai/step-5-preview, z-ai/glm-5.3-flash.

## Other provider keys (checked 2026-11-26)

| Provider | API base | Key works | Usable now | Notes |
|---|---|---|---|---|
| OpenRouter | `https://openrouter.ai/api/v1` | Yes | Yes | Wired as the fallback when every NVIDIA key fails. Uses `nvidia/nemotron-3.5-lightning` and `nvidia/nemotron-3.5-super-vl`, never the `:free` variants (free endpoints may log prompts). |
| Experiential Labs | `https://api.experientiallabs.ai/v1` | Yes (306 models listed) | No | `nemotron-3.5-lightning` returns "model_requires_purchase". Not wired. |
| Nara router | `https://router.bynara.id/v1` | Yes (49 models listed) | No | Returns "Insufficient credits". Not wired. Its "abliterated" models (safety training removed) must never be used here. |
| Agent router | unknown | Not checked | No | Key stored in `.env`; API base URL not known yet. |
