from sqlalchemy import inspect, text


def ensure_pocket_link_column(engine, table: str):
    inspector = inspect(engine)
    if table not in inspector.get_table_names():
        return
    if "pocket_id" in {column["name"] for column in inspector.get_columns(table)}:
        return
    with engine.begin() as connection:
        connection.execute(text(
            f"ALTER TABLE {table} ADD COLUMN pocket_id INTEGER REFERENCES pockets(id) ON DELETE SET NULL"
        ))
        connection.execute(text(f"CREATE INDEX IF NOT EXISTS ix_{table}_pocket_id ON {table} (pocket_id)"))


def ensure_subscription_pocket_schema(engine):
    """Moves the bill link from pockets.subscription_id to subscriptions.pocket_id so one pocket can hold many bills."""
    inspector = inspect(engine)
    tables = inspector.get_table_names()
    if "subscriptions" not in tables or "pockets" not in tables:
        return
    migrated = "pocket_id" in {column["name"] for column in inspector.get_columns("subscriptions")}
    legacy = "subscription_id" in {column["name"] for column in inspector.get_columns("pockets")}
    with engine.begin() as connection:
        if not migrated:
            connection.execute(text("ALTER TABLE subscriptions ADD COLUMN pocket_id INTEGER REFERENCES pockets(id) ON DELETE SET NULL"))
            connection.execute(text("CREATE INDEX IF NOT EXISTS ix_subscriptions_pocket_id ON subscriptions (pocket_id)"))
            if legacy:
                connection.execute(text(
                    "UPDATE subscriptions SET pocket_id = (SELECT pockets.id FROM pockets WHERE pockets.subscription_id = subscriptions.id "
                    "AND pockets.user_id = subscriptions.user_id) WHERE EXISTS (SELECT 1 FROM pockets WHERE pockets.subscription_id = subscriptions.id "
                    "AND pockets.user_id = subscriptions.user_id)"
                ))
        if legacy:
            connection.execute(text("DROP INDEX IF EXISTS uq_pocket_subscription"))
            if engine.dialect.name == "sqlite":
                # SQLite cannot drop a column that carries a foreign key, so it is only emptied there.
                connection.execute(text("UPDATE pockets SET subscription_id = NULL WHERE subscription_id IS NOT NULL"))
            else:
                connection.execute(text("ALTER TABLE pockets DROP COLUMN subscription_id"))


def ensure_category_pocket_schema(engine):
    ensure_pocket_link_column(engine, "categories")


def ensure_goal_pocket_schema(engine):
    ensure_pocket_link_column(engine, "financial_goals")
