import argparse
from pathlib import Path

from app.config import REPO_ROOT
from app.datagen.generator import generate
from app.datagen.writer import write


def _generate(args: argparse.Namespace) -> None:
    folder = args.out / f"seed-{args.seed}"
    dataset = generate(args.seed)
    write(dataset, folder)
    print(f"Synthetic data for seed {args.seed} written to {folder}")
    print(f"  {len(dataset.merchants)} shops, {len(dataset.sales):,} hourly sales rows")


def main() -> None:
    parser = argparse.ArgumentParser(prog="galla", description="Galla Kavach commands")
    commands = parser.add_subparsers(required=True)

    generate_command = commands.add_parser("generate", help="create synthetic shops and sales")
    generate_command.add_argument("--seed", type=int, default=42)
    generate_command.add_argument("--out", type=Path, default=REPO_ROOT / "data")
    generate_command.set_defaults(run=_generate)

    args = parser.parse_args()
    args.run(args)


if __name__ == "__main__":
    main()
