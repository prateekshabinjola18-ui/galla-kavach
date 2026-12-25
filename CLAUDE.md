# Galla Kavach: rules for working in this repo

A prototype that offers loan relief to small merchants when a shock crashes their sales.
Flow: detect -> verify -> offer by voice -> consent (button + PIN) -> lender approval -> recovery ramp.

## Hard rules
- All merchant, loan and payment data is synthetic. The README and the UI must say so.
- Never claim Paytm affiliation and never use its logo.
- The LLM never decides amounts, eligibility or approval. Plain code does, from lender policy JSON.
  The LLM only words the explanation. A template fallback must work with no API key.
- Reject any LLM text whose numbers differ from the calculated offer.
- No loan change without merchant consent. The order is consent, lender approval, then loan change.
- Log every decision in `audit_log`.
- Hash demo PINs. Keep secrets in `.env`; commit only `.env.example`.
- Never invent metrics. The README may only show numbers produced by the evaluation script.
- Ground-truth labels are stored separately. Only `evaluation/` may read them; detection never does.
- An area-wide event gets full relief options. A single-shop drop gets a smaller, capped offer.

## Stack
Python, FastAPI, SQLAlchemy, PostgreSQL, pandas, pytest; React, TypeScript, Vite, Recharts, Leaflet;
Docker Compose; GitHub Actions. No microservices, Kafka or Kubernetes.

## Workflow
- Work in phases: build, test, fix, update the README, commit, push.
- Do not start a phase while the previous one is failing.
- Small, meaningful commits. Push only when tests pass. Never force-push.
- `scripts/check_secrets.py` must pass on staged files before each commit (the git hook runs it).
- No placeholder code and no fake success messages.
- Prefer the simpler option and note it in `docs/decisions.md`.
- Ask before deploying anything or using a paid service.

## Commands
Run from the repo root with the virtual environment active:
- `ruff check backend scripts` and `ruff format --check backend scripts`
- `pytest backend`
- `npm --prefix frontend run lint`, `npm --prefix frontend test`, `npm --prefix frontend run build`
