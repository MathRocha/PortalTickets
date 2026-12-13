import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import users
from app.database import Base, get_db
from app.enums import Role
from app.main import app
from app.schemas import UserCreate

PASSWORD = "senha-forte-123"


@pytest.fixture()
def session_factory():
    # Banco em memória, isolado por teste.
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


@pytest.fixture()
def client(session_factory):
    def override_get_db():
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def login_headers(client, email: str, password: str = PASSWORD) -> dict[str, str]:
    response = client.post("/api/auth/login", data={"username": email, "password": password})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture()
def make_user(client, session_factory):
    """Cria um usuário direto no banco e devolve {'id', 'email', 'headers'}."""

    def _make(role: Role, name: str = "Usuário Teste", email: str | None = None):
        email = email or f"{role.value}-{id(object())}@empresa.com.br"
        with session_factory() as db:
            user = users.create_user(db, UserCreate(name=name, email=email, password=PASSWORD), role)
            user_id = user.id
        return {"id": user_id, "email": email, "headers": login_headers(client, email)}

    return _make


@pytest.fixture()
def employee(make_user):
    return make_user(Role.EMPLOYEE, name="Maria Silva", email="maria@empresa.com.br")


@pytest.fixture()
def support(make_user):
    return make_user(Role.SUPPORT, name="Equipe Suporte", email="suporte@empresa.com.br")


@pytest.fixture()
def make_ticket(client, employee):
    """Abre um ticket como funcionário (por padrão, a Maria)."""

    def _make(headers=None, **overrides):
        payload = {
            "title": "Impressora travada",
            "description": "A impressora do 2º andar não imprime desde cedo.",
            "category": "it",
            "priority": "medium",
            **overrides,
        }
        response = client.post("/api/tickets", json=payload, headers=headers or employee["headers"])
        assert response.status_code == 201, response.text
        return response.json()

    return _make
