"""Create the local app user and databases. Safe to run more than once.

Reads .env. Needs POSTGRES_SUPERUSER_PASSWORD, the password chosen when PostgreSQL was installed.
"""

from pathlib import Path

import psycopg
from dotenv import dotenv_values
from psycopg import sql

env = dotenv_values(Path(__file__).resolve().parents[1] / ".env")
user = env["POSTGRES_USER"]
databases = [env["POSTGRES_DB"], env["POSTGRES_DB"] + "_test"]

with psycopg.connect(
    host="localhost",
    user="postgres",
    password=env["POSTGRES_SUPERUSER_PASSWORD"],
    dbname="postgres",
    autocommit=True,
    connect_timeout=5,
) as connection:
    if not connection.execute("SELECT 1 FROM pg_roles WHERE rolname = %s", [user]).fetchone():
        connection.execute(
            sql.SQL("CREATE ROLE {} LOGIN PASSWORD {}").format(
                sql.Identifier(user), sql.Literal(env["POSTGRES_PASSWORD"])
            )
        )
        print(f"Created user {user}")
    for name in databases:
        if not connection.execute(
            "SELECT 1 FROM pg_database WHERE datname = %s", [name]
        ).fetchone():
            connection.execute(
                sql.SQL("CREATE DATABASE {} OWNER {}").format(
                    sql.Identifier(name), sql.Identifier(user)
                )
            )
            print(f"Created database {name}")
print("Local databases are ready.")
