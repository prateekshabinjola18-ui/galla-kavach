"""Public facts the system may use: areas, festivals and recorded rainfall."""

from dataclasses import dataclass
from datetime import date
from pathlib import Path

import pandas as pd

PERIOD_START = date(2026, 5, 1)
PERIOD_END = date(2026, 10, 31)


@dataclass(frozen=True)
class Area:
    name: str
    latitude: float
    longitude: float


AREAS = {
    "560034": Area("Koramangala", 12.9352, 77.6245),
    "560103": Area("Bellandur", 12.9260, 77.6762),
    "560001": Area("MG Road", 12.9756, 77.6050),
    "560066": Area("Whitefield", 12.9698, 77.7500),
}

CATEGORIES = ("kirana", "vegetables", "food_stall", "pharmacy", "clothing")

FESTIVALS = {
    date(2026, 5, 28): "Bakrid",
    date(2026, 6, 26): "Muharram",
    date(2026, 8, 15): "Independence Day",
    date(2026, 9, 14): "Ganesh Chaturthi",
    date(2026, 10, 2): "Gandhi Jayanti",
    date(2026, 10, 20): "Ayudha Puja",
    date(2026, 10, 21): "Vijayadashami",
}


def load_rainfall() -> pd.DataFrame:
    """Daily rain by PIN code, saved from the Open-Meteo archive (CC BY 4.0)."""
    path = Path(__file__).with_name("rainfall_2026.csv")
    frame = pd.read_csv(path, dtype={"pincode": str}, parse_dates=["date"])
    frame["date"] = frame["date"].dt.date
    return frame
