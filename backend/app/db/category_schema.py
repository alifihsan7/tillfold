from sqlalchemy import inspect, text


def ensure_category_pocket_schema(engine):
    inspector = inspect(engine)
    if "categories" not in inspector.get_table_names():
        return
    if "pocket_id" in {column["name"] for column in inspector.get_columns("categories")}:
        return
    with engine.begin() as connection:
        connection.execute(text(
            "ALTER TABLE categories ADD COLUMN pocket_id INTEGER REFERENCES pockets(id) ON DELETE SET NULL"
        ))
        connection.execute(text("CREATE INDEX IF NOT EXISTS ix_categories_pocket_id ON categories (pocket_id)"))
