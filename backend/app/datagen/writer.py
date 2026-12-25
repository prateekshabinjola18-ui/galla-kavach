from pathlib import Path

from app.datagen.generator import Dataset


def write(dataset: Dataset, folder: Path) -> None:
    """Keep the labels in their own folder, away from what detection is given."""
    observed, truth = folder / "observed", folder / "truth"
    observed.mkdir(parents=True, exist_ok=True)
    truth.mkdir(parents=True, exist_ok=True)
    dataset.merchants.to_csv(observed / "merchants.csv", index=False)
    dataset.sales.to_csv(observed / "sales.csv", index=False)
    dataset.events.to_csv(truth / "events.csv", index=False)
    dataset.effects.to_csv(truth / "effects.csv", index=False)
    dataset.closures.to_csv(truth / "closures.csv", index=False)
