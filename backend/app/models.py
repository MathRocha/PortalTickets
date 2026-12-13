from datetime import UTC, datetime

from sqlalchemy import DateTime, Enum as SAEnum, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.enums import Category, Priority, Role, Status


def _utcnow() -> datetime:
    return datetime.now(UTC)


def _enum(enum_cls):
    """Enum persistido como VARCHAR com o *valor* (ex.: 'in_progress').

    native_enum=False mantém o schema portável entre SQLite e PostgreSQL e
    evita migrações só para adicionar um valor novo.
    """
    return SAEnum(
        enum_cls,
        native_enum=False,
        length=20,
        validate_strings=True,
        values_callable=lambda e: [m.value for m in e],
    )


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)  # sempre em minúsculas
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[Role] = mapped_column(_enum(Role))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class Ticket(Base):
    __tablename__ = "tickets"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text)
    category: Mapped[Category] = mapped_column(_enum(Category))
    priority: Mapped[Priority] = mapped_column(_enum(Priority))
    status: Mapped[Status] = mapped_column(_enum(Status), default=Status.OPEN)
    requester_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )

    requester: Mapped[User] = relationship(lazy="joined")
    history: Mapped[list["StatusChange"]] = relationship(
        back_populates="ticket",
        cascade="all, delete-orphan",
        order_by="StatusChange.id",
        lazy="selectin",
    )

    @property
    def requester_name(self) -> str:
        return self.requester.name

    @property
    def requester_email(self) -> str:
        return self.requester.email

    __table_args__ = (
        Index("ix_tickets_status", "status"),
        Index("ix_tickets_category", "category"),
        Index("ix_tickets_priority", "priority"),
        Index("ix_tickets_created_at", "created_at"),
    )


class StatusChange(Base):
    """Linha imutável do histórico (append-only). A criação do ticket é a
    primeira entrada, com from_status = NULL."""

    __tablename__ = "status_changes"

    id: Mapped[int] = mapped_column(primary_key=True)
    ticket_id: Mapped[int] = mapped_column(ForeignKey("tickets.id", ondelete="CASCADE"), index=True)
    from_status: Mapped[Status | None] = mapped_column(_enum(Status), nullable=True)
    to_status: Mapped[Status] = mapped_column(_enum(Status))
    note: Mapped[str | None] = mapped_column(String(500), nullable=True)
    changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    ticket: Mapped[Ticket] = relationship(back_populates="history")
