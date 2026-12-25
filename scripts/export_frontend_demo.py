"""Export a few weeks of synthetic sales for the browser demo.

Reads only the observed files, never the labels. "Normal" is the median of the previous
six same weekdays, using past data only.
"""

import argparse
import json
from datetime import timedelta

import pandas as pd
from app.config import REPO_ROOT
from app.reference.places import load_rainfall

parser = argparse.ArgumentParser()
parser.add_argument("--seed", type=int, default=42)
parser.add_argument("--start", type=pd.Timestamp, default=pd.Timestamp("2026-07-25"))
parser.add_argument("--end", type=pd.Timestamp, default=pd.Timestamp("2026-08-13"))
args = parser.parse_args()

observed = REPO_ROOT / "data" / f"seed-{args.seed}" / "observed"
merchants = pd.read_csv(observed / "merchants.csv", dtype={"pincode": str})
sales = pd.read_csv(observed / "sales.csv", parse_dates=["date"])
daily = sales.groupby(["date", "merchant_id"]).amount.sum().unstack()
days = pd.date_range(args.start, args.end)


def rupees(value: float) -> int | None:
    return None if pd.isna(value) else int(round(value))


def normal(merchant_id: str, day: pd.Timestamp) -> int | None:
    past = daily[merchant_id].reindex([day - timedelta(weeks=n) for n in range(1, 7)]).dropna()
    return rupees(past.median()) if len(past) >= 3 else None


rain = load_rainfall().set_index(["pincode", "date"]).rain_mm
demo = {
    "seed": args.seed,
    "days": [day.date().isoformat() for day in days],
    "rain": {
        pincode: [float(rain[pincode, day.date()]) for day in days]
        for pincode in sorted(merchants.pincode.unique())
    },
    "shops": [
        {
            "id": shop.merchant_id,
            "name": shop.name,
            "category": shop.category,
            "pincode": shop.pincode,
            "lat": shop.latitude,
            "lng": shop.longitude,
            "actual": [rupees(daily[shop.merchant_id].get(day)) for day in days],
            "normal": [normal(shop.merchant_id, day) for day in days],
        }
        for shop in merchants.itertuples(index=False)
    ],
}
target = REPO_ROOT / "frontend" / "src" / "demo" / "demo-data.json"
target.write_text(json.dumps(demo, separators=(",", ":")) + "\n", "utf-8", newline="\n")
print(f"Wrote {target} ({target.stat().st_size // 1024} KB)")
