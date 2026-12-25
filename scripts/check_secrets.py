"""Block a commit when a staged file looks like it contains a secret."""

import re
import subprocess
import sys
from pathlib import Path

PATTERNS = {
    "private key": re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    "GitHub token": re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})"),
    "AWS access key": re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    "API key": re.compile(r"\bsk[-_][A-Za-z0-9_-]{20,}"),
}
SECRET_NAME = re.compile(r"PASSWORD|SECRET|TOKEN|KEY|DATABASE_URL")


def is_env_file(path: str) -> bool:
    name = Path(path).name
    return name != ".env.example" and (name == ".env" or name.startswith(".env."))


def local_secret_values(env_text: str) -> list[str]:
    """Values from the local .env that must never appear in a commit."""
    values = []
    for line in env_text.splitlines():
        name, separator, value = line.strip().partition("=")
        if separator and SECRET_NAME.search(name) and len(value) >= 8:
            values.append(value)
    return values


def find_problems(path: str, text: str, secret_values: list[str]) -> list[str]:
    problems = []
    if is_env_file(path):
        problems.append(f"{path}: .env files must not be committed")
    problems += [f"{path}: contains a {name}" for name, rx in PATTERNS.items() if rx.search(text)]
    if any(value in text for value in secret_values):
        problems.append(f"{path}: contains a value from your local .env")
    return problems


def git(*args: str) -> bytes:
    return subprocess.run(["git", *args], check=True, capture_output=True).stdout


def main() -> int:
    root = Path(git("rev-parse", "--show-toplevel").decode().strip())
    env_path = root / ".env"
    secrets = local_secret_values(env_path.read_text("utf-8")) if env_path.exists() else []
    staged = git("diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z").decode()
    problems = []
    for path in filter(None, staged.split("\0")):
        text = git("show", f":{path}").decode("utf-8", errors="ignore")
        problems += find_problems(path, text, secrets)
    for problem in problems:
        print(f"BLOCKED {problem}", file=sys.stderr)
    return 1 if problems else 0


if __name__ == "__main__":
    raise SystemExit(main())
