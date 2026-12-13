from datetime import UTC, datetime, timedelta

import jwt
from pwdlib import PasswordHash

from app import config

_hasher = PasswordHash.recommended()  # Argon2id
# Hash de uma senha qualquer, usado para gastar o mesmo tempo no login quando o
# e-mail não existe (evita revelar quais e-mails estão cadastrados pelo tempo de resposta).
DUMMY_HASH = _hasher.hash("senha-que-nunca-sera-usada")


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    return _hasher.verify(password, password_hash)


def create_access_token(user_id: int) -> str:
    expires = datetime.now(UTC) + timedelta(minutes=config.ACCESS_TOKEN_TTL_MINUTES)
    return jwt.encode({"sub": str(user_id), "exp": expires}, config.SECRET_KEY, algorithm="HS256")


def decode_access_token(token: str) -> int:
    """Devolve o id do usuário ou lança jwt.PyJWTError/ValueError se o token for inválido."""
    payload = jwt.decode(token, config.SECRET_KEY, algorithms=["HS256"], options={"require": ["exp", "sub"]})
    return int(payload["sub"])
