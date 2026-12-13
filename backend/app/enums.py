"""Vocabulário do domínio e regras do fluxo de trabalho.

Os valores são códigos estáveis em inglês (contrato da API). Os rótulos em
português ficam no frontend, que é a camada de apresentação.
"""
from enum import StrEnum


class Status(StrEnum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"
    CLOSED = "closed"


class Priority(StrEnum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    URGENT = "urgent"


class Category(StrEnum):
    IT = "it"
    FACILITIES = "facilities"
    HR = "hr"
    FINANCE = "finance"
    OTHER = "other"


# Fluxo definido: Aberto → Em andamento → Resolvido → Fechado.
# Fonte única da verdade: o frontend recebe as próximas transições válidas de cada
# ticket no campo `allowed_transitions`, sem duplicar a regra.
STATUS_TRANSITIONS: dict[Status, tuple[Status, ...]] = {
    Status.OPEN: (Status.IN_PROGRESS,),
    Status.IN_PROGRESS: (Status.RESOLVED,),
    Status.RESOLVED: (Status.CLOSED,),
    Status.CLOSED: (),
}

# Peso usado para ordenar por prioridade (maior = mais urgente).
PRIORITY_RANK: dict[Priority, int] = {
    Priority.LOW: 0,
    Priority.MEDIUM: 1,
    Priority.HIGH: 2,
    Priority.URGENT: 3,
}


class Role(StrEnum):
    EMPLOYEE = "employee"  # abre tickets e acompanha os próprios
    SUPPORT = "support"  # vê todos os tickets e move o status
