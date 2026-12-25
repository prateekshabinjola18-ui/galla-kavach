"""Decide which shocks happen, when and where. These are the ground-truth labels."""

from dataclasses import dataclass
from datetime import date, timedelta

import numpy as np

from app.reference.places import AREAS, FESTIVALS, PERIOD_END, PERIOD_START, load_rainfall

WARM_UP_DAYS = 42  # shock-free start, so every shop first builds a normal history
GAP_DAYS = 10  # quiet days between area shocks
FLOOD_RAIN_MM = 15.0
FAKE_DROPS = 15


@dataclass(frozen=True)
class Event:
    event_id: str
    kind: str  # flood, road_dig, bandh or fake_drop
    pincodes: tuple[str, ...]
    merchant_id: str | None  # set only for a fake drop
    start: date
    start_hour: int
    full_days: int
    recovery_days: int
    severity: float  # share of sales lost at the peak

    @property
    def end(self) -> date:
        """Last day with any effect."""
        return self.start + timedelta(days=self.full_days + self.recovery_days - 1)

    def strength(self, day: date) -> float:
        """1 at the peak, falling in equal steps to 0 during recovery."""
        offset = (day - self.start).days
        if offset < 0 or day > self.end:
            return 0.0
        if offset < self.full_days:
            return 1.0
        return 1 - (offset - self.full_days + 1) / (self.recovery_days + 1)


def _overlaps(start: date, days: int, others: list[Event], gap: int) -> bool:
    end = start + timedelta(days=days - 1)
    margin = timedelta(days=gap)
    return any(start <= e.end + margin and end >= e.start - margin for e in others)


def flood_options() -> list[tuple[date, tuple[str, ...]]]:
    """Real heavy-rain days after the warm-up, with the PIN codes that got the rain."""
    rain = load_rainfall()
    earliest = PERIOD_START + timedelta(days=WARM_UP_DAYS)
    latest = PERIOD_END - timedelta(days=8)
    wet = rain[(rain.rain_mm >= FLOOD_RAIN_MM) & (rain.date >= earliest) & (rain.date <= latest)]
    return [(day, tuple(sorted(group.pincode))) for day, group in wet.groupby("date")]


def _try_area_events(rng: np.random.Generator) -> list[Event] | None:
    options = flood_options()
    day, wet_pins = options[rng.integers(len(options))]
    count = min(len(wet_pins), int(rng.integers(1, 3)))
    pins = tuple(sorted(rng.choice(wet_pins, size=count, replace=False).tolist()))
    flood = Event(
        "A1", "flood", pins, None, day, int(rng.integers(7, 12)),
        int(rng.integers(2, 4)), 4, float(rng.uniform(0.65, 0.85)),
    )  # fmt: skip
    events = [flood]
    first = WARM_UP_DAYS
    for number, kind in enumerate(("road_dig", "road_dig", "bandh"), start=2):
        if kind == "bandh":
            full, recovery, severity = 1, 0, float(rng.uniform(0.75, 0.92))
            pins = tuple(sorted(AREAS))
        else:
            full, recovery = int(rng.integers(8, 13)), 4
            severity = float(rng.uniform(0.5, 0.65))
            pins = (str(rng.choice(sorted(AREAS))),)
        last = (PERIOD_END - PERIOD_START).days - full - recovery
        for _ in range(200):
            start = PERIOD_START + timedelta(days=int(rng.integers(first, last)))
            clash = _overlaps(start, full + recovery, events, GAP_DAYS)
            if not clash and not (kind == "bandh" and start in FESTIVALS):
                break
        else:
            return None
        events.append(Event(f"A{number}", kind, pins, None, start, 0, full, recovery, severity))
    return events


def area_events(rng: np.random.Generator) -> list[Event]:
    for _ in range(100):
        events = _try_area_events(rng)
        if events:
            return events
    raise RuntimeError("Could not place the area shocks without overlap")


def fake_drops(
    rng: np.random.Generator, shops: list[tuple[str, str, date]], area: list[Event]
) -> list[Event]:
    """Single shops hiding sales. `shops` holds (merchant_id, pincode, opened_on)."""
    drops: list[Event] = []
    for index in rng.permutation(len(shops)):
        merchant_id, pincode, opened_on = shops[index]
        full = int(rng.integers(3, 7))
        first = max(WARM_UP_DAYS, (opened_on - PERIOD_START).days + WARM_UP_DAYS)
        last = (PERIOD_END - PERIOD_START).days - full
        nearby = [event for event in area if pincode in event.pincodes]
        for _ in range(50):
            if first >= last:
                break
            start = PERIOD_START + timedelta(days=int(rng.integers(first, last)))
            if not _overlaps(start, full, nearby, 2):
                drops.append(
                    Event(
                        f"F{len(drops) + 1}",
                        "fake_drop",
                        (pincode,),
                        merchant_id,
                        start,
                        0,
                        full,
                        0,
                        float(rng.uniform(0.55, 0.85)),
                    )  # fmt: skip
                )
                break
        if len(drops) == FAKE_DROPS:
            return drops
    raise RuntimeError("Could not place every fake drop")
