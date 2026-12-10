from datetime import datetime, timedelta

import pytest
import main


def test_runtime_database_initialization_is_skipped_on_vercel(monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    called = False

    def fail_if_called():
        nonlocal called
        called = True

    monkeypatch.setattr(main, "init_database", fail_if_called)
    main.initialize_runtime_database()

    assert not called


def create_test_account(client, auth, name, opening_balance=100000):
    response = client.post("/accounts/", json={
        "name": name,
        "type": "cash",
        "opening_balance": opening_balance,
    }, headers=auth)
    assert response.status_code == 201
    return response.json()


def test_register_login_and_me(client, auth):
    response = client.get("/auth/me", headers=auth)

    assert response.status_code == 200
    assert response.json()["email"] == "test@example.com"


def test_unauthorized_without_token(client):
    assert client.get("/transactions/").status_code == 401


def test_password_change(client):
    client.post("/auth/register", json={
        "name": "Password User",
        "email": "pw@example.com",
        "password": "secret123"
    })

    login = client.post("/auth/login", json={"email": "pw@example.com", "password": "secret123"})
    headers = {"Authorization": "Bearer " + login.json()["access_token"]}

    wrong = client.put("/auth/password", json={
        "current_password": "wrong",
        "new_password": "newsecret123"
    }, headers=headers)
    assert wrong.status_code == 400

    short = client.put("/auth/password", json={
        "current_password": "secret123",
        "new_password": "123"
    }, headers=headers)
    assert short.status_code == 422

    changed = client.put("/auth/password", json={
        "current_password": "secret123",
        "new_password": "newsecret123"
    }, headers=headers)
    assert changed.status_code == 200

    assert client.post("/auth/login", json={"email": "pw@example.com", "password": "secret123"}).status_code == 401
    assert client.post("/auth/login", json={"email": "pw@example.com", "password": "newsecret123"}).status_code == 200


def test_category_update_and_delete_guard(client, auth):
    category = client.post("/categories/", json={"name": "Test Food", "type": "expense"}, headers=auth).json()
    account = create_test_account(client, auth, "Category guard account")

    renamed = client.put("/categories/" + str(category["id"]), json={"name": "Food & Drinks"}, headers=auth)
    assert renamed.status_code == 200
    assert renamed.json()["name"] == "Food & Drinks"

    client.post("/transactions/", json={
        "amount": 100,
        "type": "expense",
        "category_id": category["id"],
        "account_id": account["id"],
        "date": "2026-06-15T10:00:00"
    }, headers=auth)

    assert client.delete("/categories/" + str(category["id"]), headers=auth).status_code == 409


def test_accounts_transfer_and_balance(client, auth):
    bank = client.post("/accounts/", json={
        "name": "Bank",
        "type": "bank",
        "opening_balance": 1000
    }, headers=auth).json()

    cash = client.post("/accounts/", json={"name": "Cash", "type": "cash"}, headers=auth).json()

    transfer = client.post("/accounts/" + str(bank["id"]) + "/transfer", json={
        "to_account_id": cash["id"],
        "amount": 250
    }, headers=auth)
    assert transfer.status_code == 201

    balances = {account["name"]: account["balance"] for account in client.get("/accounts/", headers=auth).json()}
    assert balances["Bank"] == 750
    assert balances["Cash"] == 250

    dup = client.post("/accounts/" + str(bank["id"]) + "/transfer", json={
        "to_account_id": bank["id"],
        "amount": 10
    }, headers=auth)
    assert dup.status_code == 400


def test_transaction_lifecycle(client, auth):
    account = create_test_account(client, auth, "Transaction lifecycle account")
    created = client.post("/transactions/", json={
        "amount": 500,
        "type": "expense",
        "account_id": account["id"],
        "description": "lunch",
        "date": "2026-11-05T10:00:00"
    }, headers=auth)
    assert created.status_code == 201

    transaction_id = created.json()["id"]

    assert client.get("/transactions/" + str(transaction_id), headers=auth).status_code == 200

    updated = client.put("/transactions/" + str(transaction_id), json={"amount": 450}, headers=auth)
    assert updated.json()["amount"] == 450
    assert updated.json()["description"] == "lunch"

    assert client.delete("/transactions/" + str(transaction_id), headers=auth).status_code == 204
    assert client.get("/transactions/" + str(transaction_id), headers=auth).status_code == 404


def test_filters_and_pagination(client, auth):
    account = create_test_account(client, auth, "Filters account")
    client.post("/transactions/", json={
        "amount": 10,
        "type": "expense",
        "account_id": account["id"],
        "description": "coffee",
        "date": "2026-10-01T09:00:00"
    }, headers=auth)

    client.post("/transactions/", json={
        "amount": 20,
        "type": "expense",
        "account_id": account["id"],
        "description": "tea",
        "date": "2026-11-02T09:00:00"
    }, headers=auth)

    assert len(client.get("/transactions/?month=2026-10", headers=auth).json()) == 1
    assert len(client.get("/transactions/?start_date=2026-10-01&end_date=2026-10-31", headers=auth).json()) == 1
    assert len(client.get("/transactions/?start_date=2026-09-01&end_date=2026-09-30", headers=auth).json()) == 0
    assert len(client.get("/transactions/?q=coffee", headers=auth).json()) == 1
    assert len(client.get("/transactions/?limit=1", headers=auth).json()) == 1
    assert client.get("/transactions/?month=2026-13", headers=auth).status_code == 400


def test_budget_and_notifications(client, auth):
    account = create_test_account(client, auth, "Budget account")
    client.post("/budgets/", json={"monthly_limit": 100, "month": "2026-12"}, headers=auth)
    client.post("/transactions/", json={
        "amount": 90,
        "type": "expense",
        "account_id": account["id"],
        "date": "2026-12-10T10:00:00"
    }, headers=auth)

    status = client.get("/budgets/status/2026-12", headers=auth).json()
    assert status["total_spent"] == 90
    assert status["remaining_budget"] == 10

    codes = [item["code"] for item in client.get("/notifications/", headers=auth).json()]
    assert "budget_80" in codes

    assert client.get("/budgets/status/2026-1", headers=auth).status_code == 400


def test_recurring_generates_transactions(client, auth):
    category = client.post("/categories/", json={"name": "Test Rent", "type": "expense"}, headers=auth).json()
    account = create_test_account(client, auth, "Recurring rent account")

    created = client.post("/recurring/", json={
        "amount": 700,
        "type": "expense",
        "description": "Rent",
        "category_id": category["id"],
        "account_id": account["id"],
        "frequency": "monthly",
        "start_date": "2026-09-01T00:00:00"
    }, headers=auth)
    assert created.status_code == 201

    first_run = client.post("/recurring/run", headers=auth).json()["created_transactions"]
    second_run = client.post("/recurring/run", headers=auth).json()["created_transactions"]

    assert first_run > 0
    assert second_run == 0


def test_goals_progress(client, auth):
    account = create_test_account(client, auth, "Goal contributions account")
    goal = client.post("/goals/", json={
        "name": "Bike",
        "target_amount": 50000
    }, headers=auth).json()
    first_contribution = client.post(
        f"/goals/{goal['id']}/contributions",
        json={"amount": 10000, "account_id": account["id"]},
        headers=auth,
    )
    assert first_contribution.status_code == 201
    assert client.get(f"/goals/{goal['id']}", headers=auth).json()["progress_percent"] == 20.0

    second_contribution = client.post(
        f"/goals/{goal['id']}/contributions",
        json={"amount": 15000, "account_id": account["id"]},
        headers=auth,
    )
    assert second_contribution.status_code == 201
    assert client.get(f"/goals/{goal['id']}", headers=auth).json()["progress_percent"] == 50.0

    assert client.put("/goals/" + str(goal["id"]), json={"target_amount": 0}, headers=auth).status_code == 400
    assert client.delete("/goals/" + str(goal["id"]), headers=auth).status_code == 204


def test_insights_and_dashboard(client, auth):
    overview = client.get("/insights/overview?month=2026-11", headers=auth).json()
    assert overview["month"] == "2026-11"
    assert overview["total_expense"] >= 20
    assert "savings_rate" in overview

    trend = client.get("/insights/trend?months=3", headers=auth).json()
    assert len(trend) == 3

    daily = client.get("/insights/daily?month=2026-11", headers=auth).json()
    assert len(daily) == 30

    assert client.get("/insights/overview?month=2026-13", headers=auth).status_code == 400

    client.post("/budgets/", json={"monthly_limit": 5000, "month": "2026-11"}, headers=auth)
    dashboard = client.get("/dashboard/?month=2026-11", headers=auth).json()

    assert dashboard["budget"]["month"] == "2026-11"
    assert "overview" in dashboard
    assert len(dashboard["recent_transactions"]) <= 5


def test_reports_export(client, auth):
    csv_response = client.get("/reports/export?format=csv&start_date=2026-11-01&end_date=2026-11-30", headers=auth)
    assert csv_response.status_code == 200
    assert "text/csv" in csv_response.headers["content-type"]
    assert "Date,Type,Category,Amount,Description" in csv_response.text

    pdf_response = client.get("/reports/export?format=pdf&start_date=2026-11-01&end_date=2026-11-30", headers=auth)
    assert pdf_response.status_code == 200
    assert pdf_response.content[:4] == b"%PDF"

    assert client.get("/reports/export?format=xlsx", headers=auth).status_code == 400


def test_theme_setting(client, auth):
    assert client.get("/settings/", headers=auth).json()["theme"] == "light"
    assert client.put("/settings/", json={"theme": "dark"}, headers=auth).json()["theme"] == "dark"
    assert client.put("/settings/", json={"theme": "purple"}, headers=auth).status_code == 400


def test_cross_user_isolation(client, auth):
    client.post("/auth/register", json={
        "name": "Other",
        "email": "other@example.com",
        "password": "secret123"
    })

    login = client.post("/auth/login", json={"email": "other@example.com", "password": "secret123"})
    other_auth = {"Authorization": "Bearer " + login.json()["access_token"]}

    account = create_test_account(client, auth, "Isolation account")
    created = client.post(
        "/transactions/",
        json={"amount": 42, "type": "expense", "account_id": account["id"]},
        headers=auth,
    ).json()

    assert client.get("/transactions/" + str(created["id"]), headers=other_auth).status_code == 404
    assert client.delete("/transactions/" + str(created["id"]), headers=other_auth).status_code == 404
    assert client.get("/transactions/", headers=other_auth).json() == []


def test_dashboard_safe_to_spend_reserves_bills_and_goal_savings(client, auth):
    before = client.get("/dashboard/", headers=auth).json()["safe_to_spend"]
    account = client.post("/accounts/", json={
        "name": "Safe spend test account",
        "type": "cash",
        "opening_balance": 1000,
    }, headers=auth).json()
    assert account["balance"] == 1000

    expense_category = next(
        category for category in client.get("/categories/", headers=auth).json()
        if category["type"] == "expense"
    )
    now = datetime.now()
    due_date = now + timedelta(days=1)
    recurring = client.post("/recurring/", json={
        "amount": 200,
        "type": "expense",
        "description": "Safe spend test bill",
        "category_id": expense_category["id"],
        "account_id": account["id"],
        "frequency": "monthly",
        "start_date": due_date.isoformat(),
    }, headers=auth)
    assert recurring.status_code == 201

    goal = client.post("/goals/", json={
        "name": "Safe spend test goal",
        "target_amount": 600,
        "deadline": (now + timedelta(days=60)).isoformat(),
    }, headers=auth)
    assert goal.status_code == 201

    after = client.get("/dashboard/", headers=auth).json()["safe_to_spend"]
    assert after["available_balance"] - before["available_balance"] == 1000
    assert after["upcoming_bills"] - before["upcoming_bills"] == 200
    assert after["planned_savings"] - before["planned_savings"] == 300
    assert after["safe_to_spend"] - before["safe_to_spend"] == pytest.approx(500)
