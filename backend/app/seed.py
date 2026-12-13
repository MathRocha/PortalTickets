"""Popula o banco com tickets de exemplo: `python -m app.seed`."""
from datetime import UTC, datetime, timedelta

from sqlalchemy import select

from app import services, users
from app.database import Base, SessionLocal, engine
from app.enums import Category, Priority, Role, Status
from app.models import Ticket, User
from app.schemas import TicketCreate, UserCreate

# Credenciais de DEMONSTRAÇÃO. Nunca usar em produção.
SUPPORT_EMAIL, SUPPORT_PASSWORD = "suporte@empresa.com.br", "suporte123"
EMPLOYEE_PASSWORD = "senha1234"

SAMPLES = [
    ("VPN cai a cada 10 minutos", "A conexão VPN desconecta sozinha durante reuniões. Acontece desde a atualização de ontem.", Category.IT, Priority.HIGH, "Carla Mendes", Status.IN_PROGRESS, 2),
    ("Ar-condicionado da sala 3 não liga", "O controle indica erro E4 e a sala fica acima de 30 °C à tarde.", Category.FACILITIES, Priority.MEDIUM, "Rafael Souza", Status.OPEN, 5),
    ("Erro no holerite de novembro", "O valor do vale-refeição veio duplicado no holerite. Preciso do ajuste antes do fechamento.", Category.HR, Priority.HIGH, "Juliana Prado", Status.RESOLVED, 9),
    ("Sistema de pedidos fora do ar", "Ninguém do comercial consegue emitir pedidos. A tela fica em branco após o login.", Category.IT, Priority.URGENT, "Marcos Lima", Status.OPEN, 1),
    ("Troca de lâmpada no corredor B", "Duas lâmpadas queimadas próximas à copa.", Category.FACILITIES, Priority.LOW, "Ana Beatriz", Status.CLOSED, 20),
    ("Solicitação de novo monitor", "Meu monitor tem uma faixa vertical que atrapalha o trabalho com planilhas.", Category.IT, Priority.LOW, "Pedro Alves", Status.OPEN, 7),
    ("Dúvida sobre banco de horas", "Quero entender como as horas extras de outubro foram lançadas no banco de horas.", Category.HR, Priority.MEDIUM, "Larissa Rocha", Status.IN_PROGRESS, 4),
    ("Reembolso de viagem pendente", "Enviei as notas da viagem a Campinas há três semanas e o reembolso não apareceu.", Category.FINANCE, Priority.MEDIUM, "Tiago Nunes", Status.OPEN, 12),
    ("Cadeira ergonômica com defeito", "O ajuste de altura não trava e a cadeira desce sozinha.", Category.FACILITIES, Priority.MEDIUM, "Beatriz Campos", Status.RESOLVED, 15),
    ("Acesso à pasta compartilhada do financeiro", "Preciso de acesso de leitura à pasta de relatórios mensais para o fechamento.", Category.IT, Priority.MEDIUM, "Gustavo Reis", Status.CLOSED, 25),
]

FLOW = [Status.OPEN, Status.IN_PROGRESS, Status.RESOLVED, Status.CLOSED]


def main() -> None:
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        if db.scalar(select(User).limit(1)):
            print("Banco já possui dados; nada a fazer.")
            return

        users.create_user(
            db,
            UserCreate(name="Equipe de Suporte", email=SUPPORT_EMAIL, password=SUPPORT_PASSWORD),
            Role.SUPPORT,
        )
        employees: dict[str, User] = {}
        for _, _, _, _, name, _, _ in SAMPLES:
            if name not in employees:
                email = f"{name.split()[0].lower()}@empresa.com.br"
                employees[name] = users.create_user(
                    db, UserCreate(name=name, email=email, password=EMPLOYEE_PASSWORD), Role.EMPLOYEE
                )

        now = datetime.now(UTC)
        for title, desc, cat, prio, name, target, days_ago in SAMPLES:
            ticket = services.create_ticket(
                db,
                TicketCreate(title=title, description=desc, category=cat, priority=prio),
                employees[name],
            )
            for step in FLOW[1 : FLOW.index(target) + 1]:
                services.change_status(db, ticket, step, None)
            # Espalha as datas para a ordenação por data ficar visível na demo.
            start = now - timedelta(days=days_ago)
            ticket.created_at = start
            ticket.updated_at = start + timedelta(hours=3)
            for i, change in enumerate(ticket.history):
                change.changed_at = start + timedelta(hours=i * 3)
        db.commit()

    print(f"{len(SAMPLES)} tickets de exemplo criados.")
    print(f"Suporte:     {SUPPORT_EMAIL} / {SUPPORT_PASSWORD}")
    print(f"Funcionário: carla@empresa.com.br / {EMPLOYEE_PASSWORD}  (e os demais nomes, ex.: rafael@...)")


if __name__ == "__main__":
    main()
