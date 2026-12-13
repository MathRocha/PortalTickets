from datetime import UTC, datetime, timedelta

import jwt
import pytest

from app import config
from app.enums import Role
from tests.conftest import PASSWORD, login_headers

NEW_USER = {"name": "João Pereira", "email": "joao@empresa.com.br", "password": PASSWORD}


class TestRegisterAndLogin:
    def test_register_creates_employee_without_exposing_password(self, client):
        response = client.post("/api/auth/register", json=NEW_USER)
        assert response.status_code == 201
        body = response.json()
        assert body["role"] == "employee"
        assert "password" not in body and "password_hash" not in body

    def test_register_cannot_choose_role(self, client):
        response = client.post("/api/auth/register", json={**NEW_USER, "role": "support"})
        assert response.status_code == 201
        assert response.json()["role"] == "employee"

    def test_duplicate_email_is_rejected_case_insensitively(self, client):
        client.post("/api/auth/register", json=NEW_USER)
        response = client.post("/api/auth/register", json={**NEW_USER, "email": "JOAO@empresa.com.br"})
        assert response.status_code == 409

    @pytest.mark.parametrize(
        "overrides", [{"password": "curta"}, {"email": "nao-e-email"}, {"name": " "}]
    )
    def test_register_validates_input(self, client, overrides):
        assert client.post("/api/auth/register", json={**NEW_USER, **overrides}).status_code == 422

    def test_login_and_me(self, client):
        client.post("/api/auth/register", json=NEW_USER)
        headers = login_headers(client, "Joao@Empresa.com.br")  # e-mail sem diferenciar caixa
        me = client.get("/api/auth/me", headers=headers).json()
        assert me["email"] == "joao@empresa.com.br" and me["role"] == "employee"

    def test_wrong_password_and_unknown_email_look_the_same(self, client):
        client.post("/api/auth/register", json=NEW_USER)
        wrong = client.post("/api/auth/login", data={"username": NEW_USER["email"], "password": "errada-123"})
        unknown = client.post("/api/auth/login", data={"username": "ninguem@empresa.com.br", "password": "errada-123"})
        assert wrong.status_code == unknown.status_code == 401
        assert wrong.json() == unknown.json()


class TestTokens:
    def test_requests_without_token_are_401(self, client):
        assert client.get("/api/tickets").status_code == 401
        assert client.post("/api/tickets", json={}).status_code == 401
        assert client.get("/api/auth/me").status_code == 401

    def test_garbage_token_is_401(self, client):
        assert client.get("/api/tickets", headers={"Authorization": "Bearer abc.def.ghi"}).status_code == 401

    def test_expired_token_is_401(self, client, employee):
        expired = jwt.encode(
            {"sub": str(employee["id"]), "exp": datetime.now(UTC) - timedelta(minutes=1)},
            config.SECRET_KEY,
            algorithm="HS256",
        )
        assert client.get("/api/tickets", headers={"Authorization": f"Bearer {expired}"}).status_code == 401

    def test_token_signed_with_another_key_is_401(self, client, employee):
        forged = jwt.encode(
            {"sub": str(employee["id"]), "exp": datetime.now(UTC) + timedelta(hours=1)},
            "outra-chave-qualquer-com-tamanho-suficiente",
            algorithm="HS256",
        )
        assert client.get("/api/tickets", headers={"Authorization": f"Bearer {forged}"}).status_code == 401


class TestPermissions:
    def test_employee_cannot_change_status(self, client, make_ticket, employee):
        ticket = make_ticket()
        response = client.patch(
            f"/api/tickets/{ticket['id']}/status", json={"status": "in_progress"}, headers=employee["headers"]
        )
        assert response.status_code == 403

    def test_support_cannot_open_tickets(self, client, support):
        payload = {
            "title": "Algum título",
            "description": "Descrição com tamanho suficiente.",
            "category": "it",
            "priority": "low",
        }
        assert client.post("/api/tickets", json=payload, headers=support["headers"]).status_code == 403

    def test_employee_sees_only_own_tickets(self, client, make_ticket, make_user, employee):
        other = make_user(Role.EMPLOYEE, name="Outra Pessoa", email="outra@empresa.com.br")
        mine = make_ticket()
        theirs = make_ticket(headers=other["headers"])

        listed = client.get("/api/tickets", headers=employee["headers"]).json()
        assert [t["id"] for t in listed["items"]] == [mine["id"]]
        assert listed["total"] == 1

        assert client.get(f"/api/tickets/{mine['id']}", headers=employee["headers"]).status_code == 200
        # 404 (e não 403) para não revelar que o ticket existe.
        assert client.get(f"/api/tickets/{theirs['id']}", headers=employee["headers"]).status_code == 404

    def test_support_sees_every_ticket(self, client, make_ticket, make_user, support):
        other = make_user(Role.EMPLOYEE, name="Outra Pessoa", email="outra@empresa.com.br")
        make_ticket()
        make_ticket(headers=other["headers"])
        assert client.get("/api/tickets", headers=support["headers"]).json()["total"] == 2


class TestSupportUsers:
    def test_support_can_create_support_user(self, client, support):
        response = client.post("/api/users", json=NEW_USER, headers=support["headers"])
        assert response.status_code == 201 and response.json()["role"] == "support"
        new_headers = login_headers(client, NEW_USER["email"])
        assert client.get("/api/auth/me", headers=new_headers).json()["role"] == "support"

    def test_employee_cannot_create_support_user(self, client, employee):
        assert client.post("/api/users", json=NEW_USER, headers=employee["headers"]).status_code == 403

    def test_anonymous_cannot_create_support_user(self, client):
        assert client.post("/api/users", json=NEW_USER).status_code == 401

    def test_duplicate_email_is_409(self, client, support):
        client.post("/api/users", json=NEW_USER, headers=support["headers"])
        assert client.post("/api/users", json=NEW_USER, headers=support["headers"]).status_code == 409
