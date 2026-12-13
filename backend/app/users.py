from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.enums import Role
from app.models import User
from app.schemas import UserCreate
from app.security import DUMMY_HASH, hash_password, verify_password


class EmailTaken(Exception):
    pass


def create_user(db: Session, data: UserCreate, role: Role) -> User:
    if db.scalar(select(User).where(User.email == data.email)):
        raise EmailTaken(data.email)
    user = User(name=data.name, email=data.email, password_hash=hash_password(data.password), role=role)
    db.add(user)
    try:
        db.commit()
    except IntegrityError:  # corrida entre duas requisições com o mesmo e-mail
        db.rollback()
        raise EmailTaken(data.email)
    return user


def authenticate(db: Session, email: str, password: str) -> User | None:
    user = db.scalar(select(User).where(User.email == email.strip().lower()))
    if user is None:
        verify_password(password, DUMMY_HASH)  # mesmo custo de tempo
        return None
    return user if verify_password(password, user.password_hash) else None
