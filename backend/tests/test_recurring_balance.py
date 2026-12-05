from datetime import datetime, timedelta
from uuid import uuid4

import models
from database import SessionLocal


def test_transaction_requires_account_for_create_and_update(client, auth):
    missing_account = client.post(
        "/transactions/",
        headers=auth,
        json={"amount": 10, "type": "income"},
    )
    assert missing_account.status_code == 422

    account_response = client.post(
        "/accounts/",
        headers=auth,
        json={"name": f"Transaction account {uuid4().hex[:8]}", "type": "bank", "opening_balance": 0},
    )
    assert account_response.status_code == 201
    transaction = client.post(
        "/transactions/",
        headers=auth,
        json={
            "amount": 10,
            "type": "income",
            "account_id": account_response.json()["id"],
        },
    )
    assert transaction.status_code == 201

    cleared_account = client.put(
        f"/transactions/{transaction.json()['id']}",
        headers=auth,
        json={"account_id": None},
    )
    assert cleared_account.status_code == 400
    assert cleared_account.json()["detail"] == "Choose an account for this transaction"


def test_insufficient_funds_do_not_debit_and_recurring_actions_resolve(client, auth):
    suffix = uuid4().hex[:8]
    account_response = client.post(
        "/accounts/",
        headers=auth,
        json={"name": f"Balance test {suffix}", "type": "bank", "opening_balance": 5},
    )
    assert account_response.status_code == 201
    account_id = account_response.json()["id"]

    target_response = client.post(
        "/accounts/",
        headers=auth,
        json={"name": f"Transfer target {suffix}", "type": "wallet", "opening_balance": 0},
    )
    assert target_response.status_code == 201
    target_id = target_response.json()["id"]

    expense = client.post(
        "/transactions/",
        headers=auth,
        json={"amount": 6, "type": "expense", "account_id": account_id},
    )
    assert expense.status_code == 400
    transfer = client.post(
        f"/accounts/{account_id}/transfer",
        headers=auth,
        json={"to_account_id": target_id, "amount": 6},
    )
    assert transfer.status_code == 400
    assert client.get(f"/accounts/{account_id}", headers=auth).json()["balance"] == 5

    category_response = client.post(
        "/categories/",
        headers=auth,
        json={"name": f"Recurring test {suffix}", "type": "expense"},
    )
    assert category_response.status_code == 201
    category_id = category_response.json()["id"]

    due_date = datetime.now() - timedelta(hours=6)
    due_day = due_date.date().isoformat()
    rule_response = client.post(
        "/recurring/",
        headers=auth,
        json={
            "amount": 10,
            "type": "expense",
            "kind": "expense",
            "description": f"Retry rule {suffix}",
            "category_id": category_id,
            "account_id": account_id,
            "frequency": "daily",
            "start_date": due_date.isoformat(),
        },
    )
    assert rule_response.status_code == 201
    rule_id = rule_response.json()["id"]

    run_response = client.post("/recurring/run", headers=auth)
    assert run_response.status_code == 200
    assert run_response.json()["skipped_transactions"] >= 1
    notification_code = f"insufficient_balance:{rule_id}:{due_day}"
    notification = next(
        item
        for item in client.get("/notifications/", headers=auth).json()
        if item["code"] == notification_code
    )
    assert "skipped" in notification["title"].lower()
    assert client.get(f"/accounts/{account_id}", headers=auth).json()["balance"] == 5

    income = client.post(
        "/transactions/",
        headers=auth,
        json={"amount": 10, "type": "income", "account_id": account_id},
    )
    assert income.status_code == 201
    retry = client.post(
        f"/recurring/{rule_id}/retry",
        headers=auth,
        params={"occurrence_date": due_day},
    )
    assert retry.status_code == 200
    assert client.get(f"/accounts/{account_id}", headers=auth).json()["balance"] == 5

    mark_paid_due = datetime.now() - timedelta(hours=6)
    mark_paid_day = mark_paid_due.date().isoformat()
    mark_paid_rule = client.post(
        "/recurring/",
        headers=auth,
        json={
            "amount": 10,
            "type": "expense",
            "kind": "expense",
            "description": f"Mark paid rule {suffix}",
            "category_id": category_id,
            "account_id": account_id,
            "frequency": "daily",
            "start_date": mark_paid_due.isoformat(),
        },
    )
    assert mark_paid_rule.status_code == 201
    mark_paid_id = mark_paid_rule.json()["id"]
    client.post("/recurring/run", headers=auth)

    insufficient = client.post(
        f"/recurring/{mark_paid_id}/paid",
        headers=auth,
        params={"occurrence_date": mark_paid_day},
    )
    assert insufficient.status_code == 400
    assert client.get(f"/accounts/{account_id}", headers=auth).json()["balance"] == 5

    top_up = client.post(
        "/transactions/",
        headers=auth,
        json={"amount": 5, "type": "income", "account_id": account_id},
    )
    assert top_up.status_code == 201
    marked_paid = client.post(
        f"/recurring/{mark_paid_id}/paid",
        headers=auth,
        params={"occurrence_date": mark_paid_day},
    )
    assert marked_paid.status_code == 200
    assert client.get(f"/accounts/{account_id}", headers=auth).json()["balance"] == 0


def test_due_bill_is_auto_debited_from_its_selected_account(client, auth):
    suffix = uuid4().hex[:8]
    account_response = client.post(
        "/accounts/",
        headers=auth,
        json={"name": f"Bill account {suffix}", "type": "wallet", "opening_balance": 40},
    )
    assert account_response.status_code == 201
    account_id = account_response.json()["id"]

    category_response = client.post(
        "/categories/",
        headers=auth,
        json={"name": f"Bill category {suffix}", "type": "expense"},
    )
    assert category_response.status_code == 201

    due_date = datetime.now() - timedelta(hours=1)
    rule_response = client.post(
        "/recurring/",
        headers=auth,
        json={
            "amount": 12,
            "type": "expense",
            "kind": "bill",
            "description": f"Due bill {suffix}",
            "category_id": category_response.json()["id"],
            "account_id": account_id,
            "frequency": "monthly",
            "start_date": due_date.isoformat(),
        },
    )
    assert rule_response.status_code == 201
    rule_id = rule_response.json()["id"]

    run_response = client.post("/recurring/run", headers=auth)
    assert run_response.status_code == 200
    assert run_response.json()["created_transactions"] >= 1

    updated_account = client.get(f"/accounts/{account_id}", headers=auth).json()
    assert updated_account["balance"] == 28
    transactions = client.get(
        "/transactions/",
        headers=auth,
        params={"account_id": account_id, "q": f"Due bill {suffix}"},
    ).json()
    assert len(transactions) == 1
    assert transactions[0]["account_id"] == account_id

    rule = next(
        item
        for item in client.get("/recurring/", headers=auth).json()
        if item["id"] == rule_id
    )
    assert rule["next_run_date"] > due_date.isoformat()


def test_recurring_expense_requires_account_and_legacy_rule_waits_for_one(client, auth):
    suffix = uuid4().hex[:8]
    account_response = client.post(
        "/accounts/",
        headers=auth,
        json={"name": f"Required account {suffix}", "type": "bank", "opening_balance": 20},
    )
    assert account_response.status_code == 201
    account_id = account_response.json()["id"]

    category_response = client.post(
        "/categories/",
        headers=auth,
        json={"name": f"Required category {suffix}", "type": "expense"},
    )
    assert category_response.status_code == 201
    category_id = category_response.json()["id"]

    missing_account = client.post(
        "/recurring/",
        headers=auth,
        json={
            "amount": 6,
            "type": "expense",
            "category_id": category_id,
            "frequency": "monthly",
        },
    )
    assert missing_account.status_code == 422

    due_date = datetime.now() - timedelta(hours=1)
    with SessionLocal() as db:
        legacy_rule = models.RecurringRule(
            amount=6,
            type="expense",
            kind="expense",
            description=f"Legacy rule {suffix}",
            frequency="monthly",
            next_run_date=due_date,
            category_id=category_id,
            account_id=None,
            user_id=client.get("/auth/me", headers=auth).json()["id"],
        )
        db.add(legacy_rule)
        db.commit()
        rule_id = legacy_rule.id

    run_response = client.post("/recurring/run", headers=auth)
    assert run_response.status_code == 200
    assert run_response.json()["skipped_transactions"] >= 1
    assert client.get(f"/accounts/{account_id}", headers=auth).json()["balance"] == 20
    notification_code = f"missing_account:{rule_id}:{due_date.date().isoformat()}"
    notification = next(
        item
        for item in client.get("/notifications/", headers=auth).json()
        if item["code"] == notification_code
    )
    assert "no active account" in notification["message"].lower()

    updated_rule = client.put(
        f"/recurring/{rule_id}",
        headers=auth,
        json={"account_id": account_id},
    )
    assert updated_rule.status_code == 200
    run_response = client.post("/recurring/run", headers=auth)
    assert run_response.status_code == 200
    assert run_response.json()["created_transactions"] >= 1
    assert client.get(f"/accounts/{account_id}", headers=auth).json()["balance"] == 14
