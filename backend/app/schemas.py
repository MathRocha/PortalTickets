from datetime import UTC, datetime
from typing import Annotated

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    PlainSerializer,
    StringConstraints,
    computed_field,
    field_validator,
)

from app.enums import STATUS_TRANSITIONS, Category, Priority, Role, Status


def _as_utc_iso(value: datetime) -> str:
    # SQLite devolve datetimes "naive"; tratamos tudo como UTC e serializamos
    # com offset explícito para o navegador converter para o fuso local.
    if value.tzinfo is None:
        value = value.replace(tzinfo=UTC)
    return value.astimezone(UTC).isoformat()


UTCDateTime = Annotated[datetime, PlainSerializer(_as_utc_iso, return_type=str)]
Trimmed = StringConstraints(strip_whitespace=True)


class TicketCreate(BaseModel):
    title: Annotated[str, Trimmed, Field(min_length=3, max_length=120)]
    description: Annotated[str, Trimmed, Field(min_length=10, max_length=5000)]
    category: Category
    priority: Priority
    # O solicitante é o usuário autenticado: não vem no corpo da requisição.


class UserCreate(BaseModel):
    name: Annotated[str, Trimmed, Field(min_length=2, max_length=80)]
    email: EmailStr
    password: Annotated[str, Field(min_length=8, max_length=128)]

    @field_validator("email")
    @classmethod
    def lowercase_email(cls, value: str) -> str:
        return value.lower()


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    role: Role


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class StatusUpdate(BaseModel):
    status: Status
    note: Annotated[str, Trimmed, Field(max_length=500)] | None = None


class StatusChangeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    from_status: Status | None
    to_status: Status
    note: str | None
    changed_at: UTCDateTime


class TicketSummary(BaseModel):
    """Campos da listagem: o suficiente para triagem rápida, sem o texto longo."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    category: Category
    priority: Priority
    status: Status
    requester_name: str
    created_at: UTCDateTime
    updated_at: UTCDateTime


class TicketDetail(TicketSummary):
    description: str
    requester_email: str
    history: list[StatusChangeOut]

    @computed_field  # type: ignore[prop-decorator]
    @property
    def allowed_transitions(self) -> list[Status]:
        """Próximos status válidos; a UI usa isto para mostrar só ações possíveis."""
        return list(STATUS_TRANSITIONS[self.status])


class TicketPage(BaseModel):
    items: list[TicketSummary]
    total: int
    page: int
    page_size: int
