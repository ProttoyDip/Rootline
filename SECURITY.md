# Security

Rootline holds immigration documents, so the defaults are strict. To report a problem, open a private security advisory on the repository; please don't file a public issue.

## What is enforced, and where
| Control | How | Checked by |
|---|---|---|
| Auth on every route | Server-side sessions (hashed tokens, `HttpOnly`, `SameSite=Lax`), argon2id passwords | `backend/tests/test_routes.py`: every route in `docs/api/openapi.yaml`, every wrong role (403), every missing record (404), no session (401) |
| Least privilege | Seven roles, permission matrix in ARCHITECTURE.md; out-of-scope records return 404 so existence doesn't leak | same route matrix |
| Audit log | Every read of another person's household writes who, what, when and why; the family can see it | `test_staff_view_writes_audit_row_visible_to_family` |
| Encryption at rest | Fernet on document files, A-numbers, evidence notes and screener answers; key from the environment only | `test_evidence_log_is_encrypted_at_rest` |
| Rate limits | Uploads, scam checks, translations, questions, policy scans and login (plus lockout after 5 failed logins) | `test_login_is_rate_limited_after_failures` |
| Uploads | 10 MB cap, MIME sniffed from bytes, encrypted, never executed; text inside documents is data | `test_upload_refuses_non_documents`, safety gate "instructions inside documents ignored" |
| Prompt injection | Fixed extraction schema, quotes must be on the page, later injected dates never win, NemoGuard on input and output | `eval/safety_gate.py` |
| Secrets | `.env` git-ignored from the first commit; pre-commit and CI secret scan over the full history; keys never logged (logs say `key#2`) | `scripts/secret_scan.sh`, `test_keys_never_appear_in_logs_or_repr` |
| Browser | Same-origin proxy (the API URL is server-only), CORS to the web origin only, `nosniff`, `X-Frame-Options: DENY`, no-store, strict CSP on the API | CI greps the built bundle for key-shaped strings |
| Database | Postgres row-level security on every personal-data table; Supabase's public API roles get no access | `backend/migrations/postgres/0001_init.sql` |

## Known limits
- Rate limits are per process and in memory; run one API instance or move them to Redis.
- The in-memory login lockout resets on restart.
- Rules and fixed content are marked "needs attorney review" until a licensed reviewer signs them off.
