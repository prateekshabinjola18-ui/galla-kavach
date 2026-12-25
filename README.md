# Galla Kavach

**Relief before default.**

A prototype that spots when a shock such as a flood, road dig or bandh crashes a small merchant's sales,
checks it against similar shops nearby, and offers loan relief by voice before a payment is missed.

> **Synthetic data.** All merchant, loan and payment data in this project is made up. This is an
> independent hackathon prototype by Team WOW. It is not affiliated with or endorsed by Paytm or any lender.

## The problem

Some merchants repay loans through daily deductions from their collections. When sales crash, the deduction
eats the money they need for stock, and help usually starts only after they default.

## How it is designed to work

1. **Detect** sales far below this shop's normal level.
2. **Verify** against same-category shops in the same PIN code, plus rainfall.
3. **Offer** relief by voice on a simulated soundbox.
4. **Consent** by button and PIN.
5. **Approve:** the lender gets an evidence pack and decides.
6. **Recover:** deductions step back up as sales return.

An area-wide event unlocks full relief options. A single-shop drop gets a smaller, capped offer.
Plain code decides every amount from the lender's policy. A language model may only word the explanation.

## Progress

| Phase | Status |
| --- | --- |
| 1. Scaffold, Docker Compose, CI | Done |
| 2. Synthetic data generator | Done |
| 3. Database | Not started |
| 4. Detection | Not started |
| 5. Verification | Not started |
| 6. Relief engine | Not started |
| 7. Command-line demo | Not started |
| 8. API | Not started |
| 9. Soundbox simulator | Browser demo; not connected to the backend |
| 10. Lender console | Browser demo; not connected to the backend |
| 11. Evaluation | Not started |
| 12. Final docs and end-to-end test | Not started |

## Try the browser demo

The two screens were built early, before the backend. For now their rules run in the browser on exported
synthetic data, and a page refresh clears everything. Only Node is needed:

```sh
npm --prefix frontend ci
npm --prefix frontend run dev
```

1. Open http://localhost:5173 and press **Trigger flood**.
2. Press **Listen**, then **Agree**, and enter the demo PIN `2580`.
3. Open **Lender console** and press **Approve relief**.
4. Step through the days to see the deduction drop and climb back.
5. Press **One shop alone** to see the smaller, capped offer.

Voice uses the browser's own speech, so Hindi needs a Hindi voice on the device. Map tiles need internet.

## Run with Docker

```sh
cp .env.example .env    # then change the passwords
docker compose up --build
```

Open http://localhost:8080.

## Run without Docker (Windows PowerShell)

Needs Python 3.13, Node 22.12 or newer, and PostgreSQL 17.

```powershell
copy .env.example .env    # then change the passwords
py -3.13 -m venv .venv
.venv\Scripts\Activate.ps1
pip install -e "backend[dev]"
python scripts/setup_local_db.py
npm --prefix frontend ci
git config core.hooksPath .githooks
```

Start each part in its own terminal:

```powershell
uvicorn app.main:app --reload --app-dir backend
npm --prefix frontend run dev
```

Open http://localhost:5173.

## Generate the synthetic data

```sh
galla generate --seed 42
```

This writes 200 shops and six months of hourly sales to `data/seed-42/observed`. The ground-truth labels go
to `data/seed-42/truth`, which only the evaluation may read. Rainfall comes from
[Open-Meteo](https://open-meteo.com/) (CC BY 4.0).

## Checks

```sh
ruff check backend scripts
ruff format --check backend scripts
pytest backend
npm --prefix frontend run lint
npm --prefix frontend test
npm --prefix frontend run build
```

Design choices are explained in [docs/decisions.md](docs/decisions.md).
