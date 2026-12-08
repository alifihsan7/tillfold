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


def ensure_category_pocket_schema(engine):
    ensure_pocket_link_column(engine, "categories")


def ensure_goal_pocket_schema(engine):
    ensure_pocket_link_column(engine, "financial_goals")
