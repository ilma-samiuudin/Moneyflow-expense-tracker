def test_chat_answers_finance_totals_from_saved_data(client, auth):
    response = client.post(
        "/chat",
        headers=auth,
        json={"message": "How much did I spend this month?", "month": "2026-12"},
    )

    assert response.status_code == 200
    result = response.json()
    assert result["conversation_id"] > 0
    assert "expenses" in result["reply"].lower()
    assert result["reply"].startswith("Your recorded")
