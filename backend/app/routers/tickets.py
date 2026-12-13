from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, status

from app import services
from app.deps import DB, CurrentUser, EmployeeUser, SupportUser
from app.enums import Category, Priority, Role, Status
from app.schemas import StatusUpdate, TicketCreate, TicketDetail, TicketPage

router = APIRouter(prefix="/api", tags=["tickets"])

@router.post("/tickets", response_model=TicketDetail, status_code=status.HTTP_201_CREATED)
def create_ticket(payload: TicketCreate, db: DB, user: EmployeeUser) -> TicketDetail:
    """Só funcionários abrem tickets; o solicitante é sempre o usuário logado."""
    return services.create_ticket(db, payload, user)


@router.get("/tickets", response_model=TicketPage)
def list_tickets(
    db: DB,
    user: CurrentUser,
    status: Status | None = None,
    category: Category | None = None,
    priority: Priority | None = None,
    q: Annotated[str | None, Query(max_length=100, description="Busca no título e na descrição")] = None,
    sort_by: Literal["created_at", "priority"] = "created_at",
    order: Literal["asc", "desc"] = "desc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> TicketPage:
    items, total = services.list_tickets(
        db,
        status=status,
        category=category,
        priority=priority,
        q=q.strip() if q else None,
        # Funcionário vê só os seus; suporte vê a fila inteira.
        requester_id=user.id if user.role == Role.EMPLOYEE else None,
        sort_by=sort_by,
        descending=order == "desc",
        page=page,
        page_size=page_size,
    )
    return TicketPage(items=items, total=total, page=page, page_size=page_size)


@router.get("/tickets/{ticket_id}", response_model=TicketDetail)
def get_ticket(ticket_id: int, db: DB, user: CurrentUser) -> TicketDetail:
    try:
        return services.get_ticket(db, ticket_id, user)
    except services.TicketNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ticket não encontrado.")


@router.patch("/tickets/{ticket_id}/status", response_model=TicketDetail)
def update_ticket_status(ticket_id: int, payload: StatusUpdate, db: DB, user: SupportUser) -> TicketDetail:
    try:
        ticket = services.get_ticket(db, ticket_id, user)
        ticket = services.change_status(db, ticket, payload.status, payload.note)
    except services.TicketNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ticket não encontrado.")
    except services.InvalidTransition as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc))
    return ticket
