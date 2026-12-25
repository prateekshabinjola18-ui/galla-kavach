# Galla Kavach

**Relief before default.**

An AI layer for the Paytm Soundbox that spots a merchant's cash-flow shock, verifies it across the neighbourhood, and turns "I can't pay my EMI" into a 3-minute voice journey.

Built by Team WOW for the Paytm Build for India AI Hackathon, Bengaluru Edition (Track 2: AI-Powered Financial Journeys).

> **Status:** just started. The sections below describe the planned design; nothing is implemented yet.

## Problem

When a flood, metro dig or bandh cuts sales overnight, the daily EMI deduction eats the money a merchant needs for stock. There is no simple way to ask the lender for relief, so help starts only after a default.

## How it will work

1. **Detect:** forecast each merchant's normal collections and flag unusual drops.
2. **Verify:** compare with same-category shops in the same PIN code. A confirmed area event unlocks full relief; one shop dropping alone gets a capped option.
3. **Decide:** an AI agent picks a step-down, pause or top-up within hard lender-policy guardrails.
4. **Offer:** the Soundbox explains the offer in the merchant's language. Money moves only on button press + PIN.

## Planned structure

| Folder | Purpose | Planned tech |
| --- | --- | --- |
| `data/` | Synthetic collections (200 shops, 4 PIN codes), rainfall, lender policy rules | Python, pandas, PostgreSQL, Open-Meteo |
| `detection/` | Baseline forecast, anomaly score, PIN-code peer check | Prophet, LightGBM, scikit-learn |
| `agent/` | Relief decision, guardrails, voice script | Sarvam Indic LLM |
| `api/` | Backend connecting the pieces | FastAPI |
| `frontend/` | Soundbox simulator and lender console with PIN-code heatmap | React, Leaflet, Sarvam / Bhashini TTS |

## Trust

- Consent logs, designed with the DPDP Act in mind
- Partners see PIN-level data only
- The prototype uses synthetic merchant data
