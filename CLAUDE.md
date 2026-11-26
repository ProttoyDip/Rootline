# Rootline: read this first

Rootline is an Immigrant Success Operating System. It gives an immigrant family, their nonprofit or attorney, and their employer one shared, safe record for safety, paperwork, legal help, work, money and family life.

Before doing anything, read these files in this order. They are the source of truth:

1. **PLAN.md**: why we're building it, who it's for, the evidence, all 18 features and their acceptance tests.
2. **ARCHITECTURE.md**: the four engines, the modules, the data, the AI layer, privacy, and what happens when things fail.
3. **DESIGN.md**: how it looks, sounds and behaves, plus the anti-slop rules.
4. **SKILLS.md**: which skill or MCP to use for which job, and when.
5. **BUILD.md**: the build order, the definition of done for each stage, the git rules and the final gate.
6. **README_GUIDE.md**: how the README must look and read. Use it in Stage 5.
7. **PROMPT_landing_motion.md** and **vendor/**: the public landing page's crowd and rolling doors (Stage 4).

If two files disagree, the order of trust is BUILD.md for process, ARCHITECTURE.md for structure, DESIGN.md for anything visual, and PLAN.md for scope. If a skill's advice conflicts with these files, the files win. Tell me which you chose and why.

## The rule that shapes everything
- AI reads, translates, extracts and drafts.
- Fixed, versioned rules calculate deadlines, fees, eligibility and checklists.
- A licensed attorney or DOJ-accredited representative makes every legal judgement.
- Every answer about a person's case cites one of their own documents or an official source. If it can't, it says "ask your representative" and routes the question to a person.

## Non-negotiables (details in BUILD.md)
- **Git:**
  - Commit as `ProttoyDip <152083828+ProttoyDip@users.noreply.github.com>`.
  - No Co-Authored-By lines and no AI attribution of any kind.
  - Local commits only. No remote, no push, no PR and no deploy until the final gate in BUILD.md passes and the owner says "ship it".
- **Secrets:**
  - NVIDIA keys go in `NVIDIA_API_KEYS` and Tavily keys in `TAVILY_API_KEYS`, both comma-separated, in `.env`.
  - `.env` is ignored from the very first commit.
  - Never log, print, bundle or commit a key.
- **Data:** invented demo data only. No real people, documents or case numbers.
- **Language:** every immigrant-facing string exists in en, es, bn, ht and ar. Arabic proves right-to-left works.
- **Tests:** tests come first for anything involving dates, money, eligibility or permissions.

## Commands (fill in as you scaffold)
- Backend: `cd backend && python -m venv .venv && .venv/bin/pip install -r requirements.txt && .venv/bin/python -m pytest`
- Frontend: `cd frontend && npm install && npm run lint && npm run build`
- Eval: `backend/.venv/bin/python eval/run_eval.py`
