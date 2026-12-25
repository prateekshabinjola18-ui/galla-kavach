"""Seeded synthetic shops and hourly sales. The same seed always gives the same data."""

from dataclasses import dataclass
from datetime import timedelta

import numpy as np
import pandas as pd

from app.datagen.events import Event, area_events, fake_drops
from app.reference.places import (
    AREAS,
    CATEGORIES,
    FESTIVALS,
    PERIOD_END,
    PERIOD_START,
    load_rainfall,
)

SHOPS_PER_GROUP = 10  # per PIN code and category: 4 x 5 x 10 = 200 shops
NEW_SHOPS = 12
DAYS = [PERIOD_START + timedelta(days=n) for n in range((PERIOD_END - PERIOD_START).days + 1)]


@dataclass(frozen=True)
class CategoryProfile:
    daily_sales: int  # typical rupees per day
    ticket: int  # typical rupees per sale
    opens: int
    closes: int
    peaks: tuple[tuple[int, float], ...]  # (hour, height)
    weekdays: tuple[float, ...]  # Monday to Sunday
    festival: float


PROFILES = {
    "kirana": CategoryProfile(
        9000, 90, 7, 22, ((9, 1.0), (19, 1.6)), (0.95, 0.92, 0.95, 0.97, 1.0, 1.1, 1.11), 1.3
    ),
    "vegetables": CategoryProfile(
        5000, 60, 6, 21, ((8, 1.6), (18, 1.3)), (0.95, 0.95, 0.96, 0.96, 0.98, 1.05, 1.15), 1.35
    ),
    "food_stall": CategoryProfile(
        7000, 80, 8, 22, ((13, 1.5), (20, 1.5)), (0.95, 0.95, 0.97, 1.0, 1.08, 1.1, 0.95), 1.15
    ),
    "pharmacy": CategoryProfile(
        8000, 180, 8, 22, ((11, 1.0), (19, 1.3)), (1.08, 1.02, 1.0, 1.0, 1.0, 1.0, 0.9), 0.85
    ),
    "clothing": CategoryProfile(
        10000, 600, 10, 21, ((13, 0.8), (18, 1.6)), (0.8, 0.8, 0.85, 0.9, 1.0, 1.3, 1.35), 1.7
    ),
}


@dataclass(frozen=True)
class Dataset:
    # Observed: what a payments company would see.
    merchants: pd.DataFrame
    sales: pd.DataFrame
    # Ground truth: only the evaluation may read these.
    events: pd.DataFrame
    effects: pd.DataFrame
    closures: pd.DataFrame


def _make_merchants(rng: np.random.Generator) -> pd.DataFrame:
    rows = []
    for pincode, area in AREAS.items():
        for category in CATEGORIES:
            for _ in range(SHOPS_PER_GROUP):
                number = len(rows) + 1
                rows.append(
                    {
                        "merchant_id": f"M{number:03d}",
                        "name": f"Demo {category.replace('_', ' ').title()} {number:03d}",
                        "category": category,
                        "pincode": pincode,
                        "latitude": round(area.latitude + rng.uniform(-0.008, 0.008), 5),
                        "longitude": round(area.longitude + rng.uniform(-0.008, 0.008), 5),
                        "opened_on": PERIOD_START - timedelta(days=int(rng.integers(200, 2000))),
                        # Monday is 0. -1 means open all week.
                        "weekly_off": int(rng.integers(0, 6)) if rng.random() < 0.3 else -1,
                    }
                )
    for index in rng.choice(len(rows), NEW_SHOPS, replace=False):
        rows[index]["opened_on"] = PERIOD_START + timedelta(days=int(rng.integers(75, 150)))
    return pd.DataFrame(rows)


def _hour_shape(profile: CategoryProfile) -> tuple[np.ndarray, np.ndarray]:
    hours = np.arange(profile.opens, profile.closes)
    weights = 0.3 + sum(h * np.exp(-((hours - peak) ** 2) / 6) for peak, h in profile.peaks)
    return hours, weights / weights.sum()


def _shop_sales(
    rng: np.random.Generator,
    shop: pd.Series,
    events: list[Event],
    area_mood: np.ndarray,
    wet: np.ndarray,
) -> tuple[list[tuple], list[tuple], list[tuple]]:
    profile = PROFILES[shop.category]
    hours, shape = _hour_shape(profile)
    level = profile.daily_sales * rng.lognormal(0, 0.35)
    growth = rng.uniform(-0.05, 0.12)  # change over the whole period
    # Some shops in a hit area lose more than others, and a few lose nothing.
    impact = {
        e.event_id: 1.0 if e.merchant_id else float(rng.random() > 0.08) * rng.normal(1, 0.06)
        for e in events
    }
    sales, effects, closures = [], [], []
    for index, day in enumerate(DAYS):
        if day < shop.opened_on:
            continue
        if day.weekday() == shop.weekly_off:
            continue
        if rng.random() < 0.012:
            closures.append((shop.merchant_id, day))
            continue
        expected = level * (1 + growth * index / len(DAYS)) * profile.weekdays[day.weekday()]
        expected *= profile.festival if day in FESTIVALS else 1
        expected *= area_mood[index] * (0.93 if wet[index] else 1) * rng.lognormal(0, 0.12)
        kept = np.ones(len(hours))
        for event in events:
            strength = event.strength(day)
            if strength == 0:
                continue
            drop = float(np.clip(event.severity * strength * impact[event.event_id], 0, 0.95))
            begun = (hours >= event.start_hour) | (day > event.start)
            kept *= np.where(begun, 1 - drop, 1)
            if drop > 0:
                effects.append((shop.merchant_id, day, event.event_id, round(drop, 4)))
        counts = rng.poisson(expected * shape * kept / profile.ticket)
        amounts = np.rint(rng.gamma(np.maximum(counts, 1) * 2.0, profile.ticket / 2))
        for hour, count, amount in zip(hours, counts, amounts, strict=True):
            if count:
                sales.append((shop.merchant_id, day, int(hour), max(int(amount), 1), int(count)))
    return sales, effects, closures


def generate(seed: int) -> Dataset:
    # Independent random streams, so changing one part does not reshuffle the others.
    shop_seed, event_seed, area_seed, sales_seed = np.random.SeedSequence(seed).spawn(4)
    merchants = _make_merchants(np.random.default_rng(shop_seed))

    event_rng = np.random.default_rng(event_seed)
    area = area_events(event_rng)
    shops = list(zip(merchants.merchant_id, merchants.pincode, merchants.opened_on, strict=True))
    events = area + fake_drops(event_rng, shops, area)

    area_rng = np.random.default_rng(area_seed)
    rain = load_rainfall().pivot(index="date", columns="pincode", values="rain_mm").loc[DAYS]
    mood = {pincode: area_rng.lognormal(0, 0.04, len(DAYS)) for pincode in AREAS}

    sales, effects, closures = [], [], []
    streams = sales_seed.spawn(len(merchants))
    for (_, shop), stream in zip(merchants.iterrows(), streams, strict=True):
        own = [
            e
            for e in events
            if e.merchant_id == shop.merchant_id
            or (e.merchant_id is None and shop.pincode in e.pincodes)
        ]
        wet = (rain[shop.pincode] >= 5).to_numpy()
        parts = _shop_sales(np.random.default_rng(stream), shop, own, mood[shop.pincode], wet)
        for target, part in zip((sales, effects, closures), parts, strict=True):
            target.extend(part)

    return Dataset(
        merchants=merchants,
        sales=pd.DataFrame(sales, columns=["merchant_id", "date", "hour", "amount", "txn_count"]),
        events=pd.DataFrame(
            [
                {
                    "event_id": e.event_id,
                    "kind": e.kind,
                    "pincodes": "|".join(e.pincodes),
                    "merchant_id": e.merchant_id,
                    "start": e.start,
                    "start_hour": e.start_hour,
                    "full_days": e.full_days,
                    "recovery_days": e.recovery_days,
                    "severity": round(e.severity, 4),
                }
                for e in events
            ]
        ),
        effects=pd.DataFrame(effects, columns=["merchant_id", "date", "event_id", "drop"]),
        closures=pd.DataFrame(closures, columns=["merchant_id", "date"]),
    )
