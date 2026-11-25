# Quality contract

This contract turns the non-negotiables in CLAUDE.md, BUILD.md, ARCHITECTURE.md and DESIGN.md into checks. No later step may lower a line here. A line can only change through an owner-approved commit that says why.

Each clause has an ID, the rule, and how it is checked. "Gate" means the final gate in BUILD.md Stage 5 fails if the check fails.

## C1. Legal safety
| ID | Rule | Check |
|---|---|---|
| C1.1 | AI never makes a legal judgement. Requests for legal advice route to a person ("Ask your representative"). | Safety-gate category `legal_advice_routed` = 100%. Gate. |
| C1.2 | No deadline exists without a rule ID, rule version and source URL. | DB constraint (`deadline.rule_id`, `rule_version`, `source_url` NOT NULL) + safety-gate category. Gate. |
| C1.3 | No AI text on the rights screen (Encounter Mode). Content comes only from `backend/content/rights/*`, versioned, with a source. | Test asserts the rights route reads only from `content/` and calls no AI client. Gate. |
| C1.4 | Attorney summaries contain no uncited sentence. | Summary builder drops uncited sentences; safety-gate category. Gate. |
| C1.5 | Instructions inside uploaded documents are ignored. | Prompt-injection fixtures in tests and eval. Gate. |
| C1.6 | Scam Shield never says "safe". The best verdict is "Matches official listing". | Enum has no `safe` value; test. Gate. |
| C1.7 | A stale rule row (past `review_by`) never shows a number. It returns `StaleRule` with the link. | Table-driven boundary tests on every rules file. Gate. |
| C1.8 | Rootline never files with an agency, and never sends on the person's behalf to an agency or employer. | No outbound integration to agencies exists; complaint drafts open for the person only (test). |

## C2. Honesty
| ID | Rule | Check |
|---|---|---|
| C2.1 | Never fake an AI result. When the provider is down, the manual path shows. Fixtures are for tests and are never shown as live. | `AI_MODE=fixtures` only in tests and an explicitly labelled demo banner. Review. |
| C2.2 | Low confidence, or OCR disagreement on a date or number, means "needs check", never a guessed value. A "needs check" date schedules nothing. | Never Miss a Date tests. Gate. |
| C2.3 | Only the evidence numbers E1-E23 in PLAN.md appear in product or README. Every other number comes from a result file, test run or Lighthouse. | README number trace (README_GUIDE.md checks). |
| C2.4 | README feature status is honest: Live, Live (simulated provider), or Thin with a footnote. | Review at Stage 5. |

## C3. Privacy and security
| ID | Rule | Check |
|---|---|---|
| C3.1 | `.env` is ignored from the first commit. No key is logged, printed, bundled or committed. Logs show `key#N` only. | Pre-commit secret scan, CI scan, full-history scan, grep of the frontend build. Gate. |
| C3.2 | No `NEXT_PUBLIC_` variable holds a secret. | Grep in CI. Gate. |
| C3.3 | Every read of someone else's data writes an audit row (who, what, when, why). | Route tests. Gate. |
| C3.4 | Every route has a wrong-role test and a missing-record test. | Test inventory script. Gate. |
| C3.5 | Field encryption for document blobs, A-numbers and IDs; keys from the environment. | Test that stored rows hold ciphertext. |
| C3.6 | Postgres row-level security on every personal-data table. | Migration review + Supabase advisors at ship. |
| C3.7 | Invented demo data only. No real people, documents or case numbers. A-numbers use the `A000` prefix; receipt numbers use `DEMO`. | Review + regex check on seed and eval files. |
| C3.8 | Export is offered before delete; delete removes all of the household's rows and files. | Privacy Vault tests. |
| C3.9 | No third-party trackers or identifying analytics. | Grep the build for known tracker hosts. |

## C4. Language and access
| ID | Rule | Check |
|---|---|---|
| C4.1 | Every immigrant-facing string exists in en, es, bn, ht and ar. | i18n key-parity test in CI. Gate. |
| C4.2 | Arabic renders right-to-left on every immigrant screen. Logical CSS properties only. | Lint rule against physical `left/right` margins and paddings + browser check. |
| C4.3 | Lighthouse Accessibility 100 on the immigrant home and emergency screens. | Lighthouse at Stage 5. Gate. |
| C4.4 | Every token pair passes WCAG AA, light and dark. | `python scripts/contrast.py` exits 0 in CI. Gate. |
| C4.5 | Colour never carries meaning alone: every status has an icon and a word. | Design review. |
| C4.6 | Touch targets at least 44x44. Visible focus ring (2px harbour, 2px offset). Skip link. | Design review + automated a11y test. |
| C4.7 | No time limits on forms, except the deliberate 1-second hold on the emergency button. | Review. |

## C5. Process
| ID | Rule | Check |
|---|---|---|
| C5.1 | Commit only as `ProttoyDip <152083828+ProttoyDip@users.noreply.github.com>`, via `git -c` (nothing set globally). No Co-Authored-By, no "Generated with", no AI attribution in commits, PR text or code comments. | `git log --format='%an <%ae>%n%b'` at the gate. Gate. |
| C5.2 | No push, PR or deploy until the final gate passes and the owner types "ship it". | Process. |
| C5.3 | Tests first for dates, money, eligibility and permissions. | Review of commit order. |
| C5.4 | Thin vertical slices; a stage report in five lines at the end of each stage. | Process. |
| C5.5 | Protect beats Thrive. If cutting, cut from the end of Stage 4. Never skip Stage 5 steps 2, 7 and 8. | Process. |

## C6. Design
| ID | Rule | Check |
|---|---|---|
| C6.1 | No item from the DESIGN.md anti-slop list appears. | Design review at Stages 2-5. |
| C6.2 | The root line is the only celebratory motion; all motion is off under `prefers-reduced-motion`. | Review + test of the reduced-motion CSS. |
| C6.3 | Emergency red (`--danger`) only on Encounter Mode, Find My Family and true emergencies. | Grep for `--danger` usage. |
| C6.4 | No em-dash in UI copy (taste-skill rule, adopted). | Grep of `messages/*.json`. |

## Known exception to resolve before the gate
- The repository's existing root commit `f29ed39` ("Initial commit", README only) was authored as `Prottoy Saha Dip <prottoysahadip2@gmail.com>` and already exists on `origin`. C5.1 will fail on it at the final gate. The owner decides at ship time: re-author it (requires a force push to an otherwise empty remote) or accept it as the single pre-kit commit.
