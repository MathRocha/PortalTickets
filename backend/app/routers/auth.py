from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm

from app import users
from app.deps import DB, CurrentUser, SupportUser
from app.enums import Role
from app.schemas import Token, UserCreate, UserOut
from app.security import create_access_token

router = APIRouter(prefix="/api", tags=["auth"])

EMAIL_TAKEN = "Já existe uma conta com este e-mail."


@router.post("/auth/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: DB):
    """Cadastro público. Sempre cria um *funcionário*: o papel nunca vem do cliente."""
    try:
        return users.create_user(db, payload, Role.EMPLOYEE)
    except users.EmailTaken:
        raise HTTPException(status.HTTP_409_CONFLICT, EMAIL_TAKEN)


@router.post("/auth/login", response_model=Token)
def login(form: Annotated[OAuth2PasswordRequestForm, Depends()], db: DB):
    user = users.authenticate(db, form.username, form.password)
    if user is None:
        # Mesma mensagem para e-mail inexistente e senha errada.
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "E-mail ou senha incorretos.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return Token(access_token=create_access_token(user.id))


@router.get("/auth/me", response_model=UserOut)
def me(user: CurrentUser):
    return user


@router.post("/users", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_support_user(payload: UserCreate, db: DB, _admin: SupportUser):
    """Só quem já é do suporte cadastra novos usuários de suporte."""
    try:
        return users.create_user(db, payload, Role.SUPPORT)
    except users.EmailTaken:
        raise HTTPException(status.HTTP_409_CONFLICT, EMAIL_TAKEN)
