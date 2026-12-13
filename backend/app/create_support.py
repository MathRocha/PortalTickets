"""Cria o primeiro usuário de suporte (o cadastro público só cria funcionários).

    python -m app.create_support --name "Equipe Suporte" --email suporte@empresa.com.br
"""
import argparse
import getpass
import sys

from pydantic import ValidationError

from app.database import Base, SessionLocal, engine
from app.enums import Role
from app.schemas import UserCreate
from app import users


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument("--name", required=True)
    parser.add_argument("--email", required=True)
    args = parser.parse_args()
    password = getpass.getpass("Senha (mín. 8 caracteres): ")

    Base.metadata.create_all(engine)
    try:
        data = UserCreate(name=args.name, email=args.email, password=password)
        with SessionLocal() as db:
            user = users.create_user(db, data, Role.SUPPORT)
    except ValidationError as exc:
        sys.exit("Dados inválidos:\n" + "\n".join(f"- {e['loc'][0]}: {e['msg']}" for e in exc.errors()))
    except users.EmailTaken:
        sys.exit("Já existe um usuário com este e-mail.")
    print(f"Usuário de suporte criado: {user.email}")


if __name__ == "__main__":
    main()
