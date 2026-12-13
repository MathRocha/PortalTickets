import pytest


class TestCreate:
    def test_creates_open_ticket_with_initial_history(self, make_ticket):
        ticket = make_ticket()
        assert ticket["status"] == "open"
        assert ticket["allowed_transitions"] == ["in_progress"]
        assert len(ticket["history"]) == 1
        assert ticket["history"][0]["from_status"] is None
        assert ticket["history"][0]["to_status"] == "open"
        assert ticket["created_at"].endswith("+00:00")

    def test_requester_comes_from_logged_user(self, make_ticket):
        ticket = make_ticket()
        assert ticket["requester_name"] == "Maria Silva"
        assert ticket["requester_email"] == "maria@empresa.com.br"

    def test_trims_whitespace(self, make_ticket):
        assert make_ticket(title="   VPN fora do ar   ")["title"] == "VPN fora do ar"

    @pytest.mark.parametrize(
        "overrides",
        [
            {"title": "ab"},
            {"title": "   "},
            {"description": "curta"},
            {"category": "marketing"},
            {"priority": "critical"},
        ],
    )
    def test_rejects_invalid_payload(self, client, employee, overrides):
        payload = {
            "title": "Título válido",
            "description": "Descrição com tamanho suficiente.",
            "category": "it",
            "priority": "low",
            **overrides,
        }
        assert client.post("/api/tickets", json=payload, headers=employee["headers"]).status_code == 422


class TestList:
    def test_filters_by_status_category_priority(self, client, make_ticket, support):
        H = support["headers"]
        make_ticket(category="it", priority="low")
        make_ticket(category="hr", priority="urgent")
        make_ticket(category="hr", priority="low")

        assert client.get("/api/tickets", headers=H).json()["total"] == 3
        assert client.get("/api/tickets?category=hr", headers=H).json()["total"] == 2
        assert client.get("/api/tickets?category=hr&priority=urgent", headers=H).json()["total"] == 1
        assert client.get("/api/tickets?status=closed", headers=H).json()["total"] == 0

    def test_filter_by_status_after_transition(self, client, make_ticket, support):
        H = support["headers"]
        ticket = make_ticket()
        make_ticket()
        client.patch(f"/api/tickets/{ticket['id']}/status", json={"status": "in_progress"}, headers=H)
        body = client.get("/api/tickets?status=in_progress", headers=H).json()
        assert [t["id"] for t in body["items"]] == [ticket["id"]]

    def test_sorts_by_priority_desc_then_newest(self, client, make_ticket, support):
        H = support["headers"]
        low = make_ticket(priority="low")
        urgent = make_ticket(priority="urgent")
        high_old = make_ticket(priority="high")
        high_new = make_ticket(priority="high")

        ids = [t["id"] for t in client.get("/api/tickets?sort_by=priority&order=desc", headers=H).json()["items"]]
        assert ids == [urgent["id"], high_new["id"], high_old["id"], low["id"]]

        ids = [t["id"] for t in client.get("/api/tickets?sort_by=priority&order=asc", headers=H).json()["items"]]
        assert ids[0] == low["id"] and ids[-1] == urgent["id"]

    def test_sorts_by_date(self, client, make_ticket, support):
        H = support["headers"]
        first, second = make_ticket(), make_ticket()
        desc = [t["id"] for t in client.get("/api/tickets?order=desc", headers=H).json()["items"]]
        asc = [t["id"] for t in client.get("/api/tickets?order=asc", headers=H).json()["items"]]
        assert desc == [second["id"], first["id"]]
        assert asc == [first["id"], second["id"]]

    def test_search_matches_title_and_description(self, client, make_ticket, support):
        H = support["headers"]
        make_ticket(title="Problema na VPN", description="A conexão cai toda vez que abro o sistema.")
        make_ticket(title="Outro assunto", description="Algo sobre a impressora quebrada ontem.")
        assert client.get("/api/tickets?q=vpn", headers=H).json()["total"] == 1
        assert client.get("/api/tickets?q=impressora", headers=H).json()["total"] == 1

    def test_pagination(self, client, make_ticket, support):
        H = support["headers"]
        for _ in range(5):
            make_ticket()
        body = client.get("/api/tickets?page=2&page_size=2", headers=H).json()
        assert body["total"] == 5
        assert len(body["items"]) == 2
        assert body["page"] == 2

    @pytest.mark.parametrize("query", ["status=nope", "sort_by=title", "page=0", "page_size=500"])
    def test_rejects_invalid_query(self, client, support, query):
        H = support["headers"]
        assert client.get(f"/api/tickets?{query}", headers=H).status_code == 422

    def test_summary_omits_long_fields(self, client, make_ticket, support):
        H = support["headers"]
        make_ticket()
        item = client.get("/api/tickets", headers=H).json()["items"][0]
        assert "description" not in item and "history" not in item


class TestStatusWorkflow:
    def test_full_happy_path_records_history(self, client, make_ticket, support):
        H = support["headers"]
        ticket = make_ticket()
        url = f"/api/tickets/{ticket['id']}/status"
        for target in ("in_progress", "resolved", "closed"):
            response = client.patch(url, json={"status": target, "note": f"-> {target}"}, headers=H)
            assert response.status_code == 200
            assert response.json()["status"] == target

        detail = client.get(f"/api/tickets/{ticket['id']}", headers=H).json()
        assert [h["to_status"] for h in detail["history"]] == ["open", "in_progress", "resolved", "closed"]
        assert detail["history"][2]["from_status"] == "in_progress"
        assert detail["history"][2]["note"] == "-> resolved"
        assert detail["allowed_transitions"] == []

    @pytest.mark.parametrize("target", ["resolved", "closed", "open"])
    def test_cannot_skip_or_repeat_steps(self, client, make_ticket, support, target):
        H = support["headers"]
        ticket = make_ticket()
        response = client.patch(f"/api/tickets/{ticket['id']}/status", json={"status": target}, headers=H)
        assert response.status_code == 409
        assert client.get(f"/api/tickets/{ticket['id']}", headers=H).json()["status"] == "open"

    def test_closed_is_terminal(self, client, make_ticket, support):
        H = support["headers"]
        ticket = make_ticket()
        url = f"/api/tickets/{ticket['id']}/status"
        for target in ("in_progress", "resolved", "closed"):
            client.patch(url, json={"status": target}, headers=H)
        assert client.patch(url, json={"status": "open"}, headers=H).status_code == 409

    def test_unknown_status_is_422(self, client, make_ticket, support):
        H = support["headers"]
        ticket = make_ticket()
        assert client.patch(f"/api/tickets/{ticket['id']}/status", json={"status": "x"}, headers=H).status_code == 422


class TestNotFound:
    def test_404s(self, client, support):
        H = support["headers"]
        assert client.get("/api/tickets/999", headers=H).status_code == 404
        assert client.patch("/api/tickets/999/status", json={"status": "in_progress"}, headers=H).status_code == 404
