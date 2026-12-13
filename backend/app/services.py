"""Regras de negócio. Não conhece HTTP: lança exceções de domínio que a camada
de rotas traduz em códigos de status."""
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from app.enums import PRIORITY_RANK, STATUS_TRANSITIONS, Category, Priority, Status
from app.enums import Role
from app.models import StatusChange, Ticket, User
from app.schemas import TicketCreate


class TicketNotFound(Exception):
    pass


class InvalidTransition(Exception):
    def __init__(self, current: Status, target: Status):
        self.current, self.target = current, target
        allowed = ", ".join(s.value for s in STATUS_TRANSITIONS[current]) or "nenhuma"
        super().__init__(
            f"Transição inválida: '{current.value}' → '{target.value}'. "
            f"Transições permitidas a partir de '{current.value}': {allowed}."
        )


def create_ticket(db: Session, data: TicketCreate, requester: User) -> Ticket:
    ticket = Ticket(**data.model_dump(), requester=requester, status=Status.OPEN)
    ticket.history.append(StatusChange(from_status=None, to_status=Status.OPEN))
    db.add(ticket)
    db.commit()
    return ticket


def get_ticket(db: Session, ticket_id: int, viewer: User) -> Ticket:
    """Funcionário só enxerga os próprios tickets. Para os demais devolvemos
    "não encontrado" (e não "proibido") para não revelar que o ticket existe."""
    ticket = db.get(Ticket, ticket_id)
    if ticket is None or (viewer.role == Role.EMPLOYEE and ticket.requester_id != viewer.id):
        raise TicketNotFound(ticket_id)
    return ticket


def list_tickets(
    db: Session,
    *,
    status: Status | None,
    category: Category | None,
    priority: Priority | None,
    q: str | None,
    requester_id: int | None,
    sort_by: str,
    descending: bool,
    page: int,
    page_size: int,
) -> tuple[list[Ticket], int]:
    conditions = []
    if requester_id is not None:
        conditions.append(Ticket.requester_id == requester_id)
    if status:
        conditions.append(Ticket.status == status)
    if category:
        conditions.append(Ticket.category == category)
    if priority:
        conditions.append(Ticket.priority == priority)
    if q:
        like = f"%{q}%"
        conditions.append(or_(Ticket.title.ilike(like), Ticket.description.ilike(like)))

    if sort_by == "priority":
        rank = case(*[(Ticket.priority == p, r) for p, r in PRIORITY_RANK.items()], else_=0)
        primary = rank.desc() if descending else rank.asc()
        # Desempate: mais recentes primeiro, para a ordem ser estável e previsível.
        order = (primary, Ticket.created_at.desc(), Ticket.id.desc())
    else:
        primary = Ticket.created_at.desc() if descending else Ticket.created_at.asc()
        order = (primary, Ticket.id.desc() if descending else Ticket.id.asc())

    total = db.scalar(select(func.count()).select_from(Ticket).where(*conditions)) or 0
    stmt = (
        select(Ticket)
        .where(*conditions)
        .order_by(*order)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return list(db.scalars(stmt)), total


def change_status(db: Session, ticket: Ticket, target: Status, note: str | None) -> Ticket:
    if target not in STATUS_TRANSITIONS[ticket.status]:
        raise InvalidTransition(ticket.status, target)
    ticket.history.append(StatusChange(from_status=ticket.status, to_status=target, note=note or None))
    ticket.status = target
    db.commit()
    return ticket
