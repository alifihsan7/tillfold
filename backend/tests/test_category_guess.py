from datetime import date

from app.models.category import Category
from app.models.transaction import Transaction
from app.services import category_guess
from app.services.category_guess import features, train
from test_ledger_workflow import ledger  # noqa: F401

HISTORY = [
    ("Indomaret susu", "Belanja"), ("Indomaret sabun", "Belanja"), ("Alfamart roti", "Belanja"),
    ("Kopi kenangan", "Jajan"), ("Kopi susu", "Jajan"), ("Es kopi", "Jajan"),
    ("Token PLN", "Tagihan"), ("Bayar PLN", "Tagihan"), ("Wifi rumah", "Tagihan"),
]


def test_features_skip_filler_words_receipt_tags_and_add_letter_triples():
    tokens = features("Bayar token PLN 50rb (Struk MANDIRI)")
    assert "bayar" not in tokens and "mandiri" not in tokens
    assert "pln" in tokens and "#^to" in tokens and "#^pl" not in tokens


def test_catch_all_labels_are_not_learned():
    assert "Lainnya" not in train(HISTORY + [("Kopi", "Lainnya")]).priors


def test_model_learns_from_history_and_handles_typos():
    model = train(HISTORY)
    assert model.predict("indomaret telur")[0] == "Belanja"
    assert model.predict("indomart")[0] == "Belanja"
    assert model.predict("kopi")[0] == "Jajan"


def test_model_refuses_text_it_has_never_seen():
    assert train(HISTORY).predict("zzz qqq") is None


def seed(db, rows):
    for name in {category for _, category in rows}:
        db.add(Category(user_id=1, name=name, type="expense"))
    for description, category in rows:
        db.add(Transaction(user_id=1, type="expense", amount=10000, account="Bank", category=category,
                           description=description, date=date(2026, 12, 1)))
    db.commit()
    category_guess._cache.clear()


def test_parse_uses_learned_category(ledger):
    client, db = ledger
    seed(db, HISTORY)
    item = client.post("/transactions/parse", json={"text": "indomaret telur 25rb"}).json()["items"][0]
    assert item["category"] == "Belanja"


def test_guess_stays_quiet_with_too_little_history(ledger):
    _, db = ledger
    seed(db, HISTORY[:2])
    assert category_guess.guess_category(db, 1, "expense", "indomaret telur", ["Belanja"]) is None


def test_suggest_endpoint_returns_learned_category_or_none(ledger):
    client, db = ledger
    seed(db, HISTORY)
    suggest = lambda text: client.post("/transactions/suggest-category", json={"description": text, "type": "expense"}).json()
    assert suggest("indomaret telur") == {"category": "Belanja"}
    assert suggest("zzz qqq") == {"category": None}
