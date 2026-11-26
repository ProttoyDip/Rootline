# Runbook

## AI outage (NVIDIA keys failing)
- **Symptom:** `GET /health` shows `"ai": "unavailable"`; scans show "We can't read this right now. Type the date."
- **What still works:** every rule, reminder, emergency alert, rights card, and manual date entry. Nothing is guessed.
- **Do:** check the keys with `backend/.venv/Scripts/python scripts/list_models.py`. Add a key to `NVIDIA_API_KEYS` (comma-separated) and restart. If OpenRouter keys are set, calls already fall back to it.
- **After:** the provider is retried automatically 5 minutes after the last failure.

## Stale rule
- **Symptom:** a screen shows "Check the official source" instead of a fee, date window or wage.
- **Why:** the rule row in `backend/rules/*.yaml` is past its `review_by` date. This is deliberate: old numbers are never shown as current.
- **Do:** a reviewer checks the official source, updates `value`, `effective_from`, `review_by` and `reviewed_by`, runs `python -m pytest tests/test_rules.py`, and commits. Or an attorney approves a pending change in Policy Radar.

## Privacy request
- **Export:** the person uses "My data, Download". Staff can't export on their behalf.
- **Delete:** the person uses "Delete everything" after exporting. To delete for someone who can't sign in, an admin verifies identity offline and removes the household row (cascades to every table); record why in the audit log.
- **Someone looked at my record:** "My data, Who looked" lists every staff view with the reason.

## Reminders not sending
- `POST /internal/tick` with header `X-Rootline-Tick: $TICK_SECRET` sends everything due. It's safe to call twice.
- Check `NOTIFIER`; `simulator` writes each message to the outbox table instead of sending it.
