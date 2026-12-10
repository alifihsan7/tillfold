from app.models.transaction import Transaction
from test_ledger_workflow import ledger  # noqa: F401


def parse(client, text):
    response = client.post("/transactions/parse", json={"text": text})
    assert response.status_code == 200, response.text
    return response.json()


def test_parse_reads_amount_account_and_saves_nothing(ledger):
    client, db = ledger
    before = db.query(Transaction).count()
    result = parse(client, "nasi padang 25rb cash")
    assert result["items"] == [{"type": "expense", "amount": 25000, "account": "Cash",
                                "category": result["items"][0]["category"], "description": "Nasi padang"}]
    assert db.query(Transaction).count() == before


def test_parse_splits_several_items(ledger):
    client, _ = ledger
    items = parse(client, "kopi 18rb, parkir 5rb")["items"]
    assert [(item["description"], item["amount"]) for item in items] == [("Kopi", 18000), ("Parkir", 5000)]


def test_parse_without_amount_returns_no_drafts(ledger):
    client, _ = ledger
    assert parse(client, "makan siang") == {"items": []}


def test_parse_refuses_uncertain_amounts(ledger):
    client, _ = ledger
    result = parse(client, "bensin 20rb atau 25rb")
    assert result["items"] == [] and result["error"]
