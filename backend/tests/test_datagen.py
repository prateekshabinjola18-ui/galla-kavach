from datetime import timedelta

import numpy as np
import pandas as pd
import pytest
from app.config import REPO_ROOT
from app.datagen.events import FLOOD_RAIN_MM, area_events
from app.datagen.generator import DAYS, generate
from app.datagen.writer import write
from app.reference.places import FESTIVALS, load_rainfall


@pytest.fixture(scope="module")
def data():
    return generate(42)


def area_sales_ratio(data, pincode, day):
    """Sales of a PIN code on a day, compared with its median for that weekday."""
    shops = data.merchants.loc[data.merchants.pincode == pincode, "merchant_id"]
    daily = data.sales[data.sales.merchant_id.isin(shops)].groupby("date").amount.sum()
    same_weekday = daily[[d for d in daily.index if d.weekday() == day.weekday()]]
    return daily[day] / same_weekday.median()


def test_size_and_mix(data):
    assert len(data.merchants) == 200
    assert data.merchants.merchant_id.is_unique
    assert set(data.merchants.groupby(["pincode", "category"]).size()) == {10}
    assert (data.sales.date.min(), data.sales.date.max()) == (DAYS[0], DAYS[-1])
    assert (data.sales.amount > 0).all()
    assert not data.sales.duplicated(["merchant_id", "date", "hour"]).any()


def test_same_seed_repeats_and_other_seed_differs(data):
    again, other = generate(42), generate(43)
    for name in ("merchants", "sales", "events", "effects", "closures"):
        pd.testing.assert_frame_equal(getattr(data, name), getattr(again, name))
    assert not data.sales.equals(other.sales)


def test_every_kind_of_shock_is_present(data):
    kinds = data.events.kind.value_counts().to_dict()
    assert kinds == {"flood": 1, "road_dig": 2, "bandh": 1, "fake_drop": 15}


def test_flood_cuts_sales_only_where_it_happened(data):
    flood = data.events[data.events.kind == "flood"].iloc[0]
    day = flood.start + timedelta(days=1)  # the first full day
    hit = flood.pincodes.split("|")
    for pincode in data.merchants.pincode.unique():
        ratio = area_sales_ratio(data, pincode, day)
        assert ratio < 0.5 if pincode in hit else ratio > 0.75


def test_fake_drop_leaves_the_neighbourhood_normal(data):
    fakes = data.events[data.events.kind == "fake_drop"]
    ratios = [area_sales_ratio(data, fake.pincodes, fake.start) for fake in fakes.itertuples()]
    assert np.median(ratios) > 0.85
    assert fakes.merchant_id.is_unique


def test_festivals_lift_clothing_sales(data):
    shops = data.merchants.loc[data.merchants.category == "clothing", "merchant_id"]
    daily = data.sales[data.sales.merchant_id.isin(shops)].groupby("date").amount.sum()
    ratios = [
        daily[day] / daily[[d for d in daily.index if d.weekday() == day.weekday()]].median()
        for day in FESTIVALS
    ]
    assert np.median(ratios) > 1.3


def test_no_sales_while_closed_or_before_opening(data):
    sales = data.sales.merge(data.merchants, on="merchant_id")
    assert (sales.date >= sales.opened_on).all()
    assert (sales.date.map(lambda d: d.weekday()) != sales.weekly_off).all()
    closed = data.sales.merge(data.closures, on=["merchant_id", "date"])
    assert len(data.closures) > 0
    assert closed.empty
    assert (data.merchants.opened_on > DAYS[0]).sum() == 12


@pytest.mark.parametrize("seed", range(40))
def test_area_shocks_never_overlap_and_floods_match_real_rain(seed):
    events = sorted(area_events(np.random.default_rng(seed)), key=lambda e: e.start)
    for earlier, later in zip(events, events[1:], strict=False):
        assert (later.start - earlier.end).days > 10
    assert events[-1].end <= DAYS[-1]
    flood = next(e for e in events if e.kind == "flood")
    rain = load_rainfall().set_index(["pincode", "date"]).rain_mm
    assert all(rain[pincode, flood.start] >= FLOOD_RAIN_MM for pincode in flood.pincodes)


def test_labels_are_written_apart_from_observed_data(data, tmp_path):
    write(data, tmp_path)
    assert {p.name for p in (tmp_path / "observed").iterdir()} == {"merchants.csv", "sales.csv"}
    observed = set(data.merchants.columns) | set(data.sales.columns)
    assert not observed & {"event_id", "kind", "severity", "drop"}


def test_only_the_generator_touches_the_labels():
    app = REPO_ROOT / "backend" / "app"
    for path in app.rglob("*.py"):
        if path.parent.name != "datagen":
            text = path.read_text("utf-8")
            assert "truth" not in text and ".effects" not in text and ".events" not in text, path
