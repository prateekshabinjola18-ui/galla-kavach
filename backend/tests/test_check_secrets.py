import importlib.util

import pytest
from app.config import REPO_ROOT

spec = importlib.util.spec_from_file_location(
    "check_secrets", REPO_ROOT / "scripts" / "check_secrets.py"
)
check_secrets = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_secrets)


@pytest.mark.parametrize(
    ("path", "text"),
    [
        (".env", "A=1"),
        ("frontend/.env.local", "A=1"),
        ("a.txt", "ghp_" + "a" * 36),
        ("a.txt", "-----BEGIN RSA " + "PRIVATE KEY-----"),
        ("a.txt", "url is hunter2-hunter2"),
    ],
)
def test_secrets_are_blocked(path, text):
    assert check_secrets.find_problems(path, text, ["hunter2-hunter2"])


def test_safe_files_pass():
    assert check_secrets.find_problems(".env.example", "POSTGRES_PASSWORD=change-me", []) == []


def test_only_secret_settings_are_read_from_env():
    env = "POSTGRES_DB=galla_kavach\nPOSTGRES_PASSWORD=hunter2-hunter2\n# note"
    assert check_secrets.local_secret_values(env) == ["hunter2-hunter2"]
