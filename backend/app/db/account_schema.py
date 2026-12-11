from sqlalchemy import inspect, text


def ensure_account_archive_schema(engine):
    inspector = inspect(engine)
    if "accounts" not in inspector.get_table_names():
        return
    existing = {column["name"] for column in inspector.get_columns("accounts")}
    optional = "IF NOT EXISTS " if engine.dialect.name == "postgresql" else ""
    for name, kind in (("is_archived", "BOOLEAN NOT NULL DEFAULT FALSE"), ("minimum_balance", "BIGINT NOT NULL DEFAULT 0")):
        if name not in existing:
            with engine.begin() as connection:
                connection.execute(text(f"ALTER TABLE accounts ADD COLUMN {optional}{name} {kind}"))


def ensure_user_spreadsheet_schema(engine):
    inspector = inspect(engine)
    if "users" not in inspector.get_table_names():
        return
    if "google_spreadsheet_id" not in {column["name"] for column in inspector.get_columns("users")}:
        with engine.begin() as connection:
            optional = "IF NOT EXISTS " if engine.dialect.name == "postgresql" else ""
            connection.execute(text(f"ALTER TABLE users ADD COLUMN {optional}google_spreadsheet_id VARCHAR(255)"))

