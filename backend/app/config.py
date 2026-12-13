"""Configuração da aplicação, lida de variáveis de ambiente (com defaults para dev)."""
import logging
import os

DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./tickets.db")

CORS_ORIGINS: list[str] = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
    if origin.strip()
]

_DEV_SECRET = "dev-only-insecure-secret-change-me"
SECRET_KEY: str = os.getenv("SECRET_KEY", _DEV_SECRET)
ACCESS_TOKEN_TTL_MINUTES: int = int(os.getenv("ACCESS_TOKEN_TTL_MINUTES", "480"))

if SECRET_KEY == _DEV_SECRET:
    logging.getLogger("uvicorn.error").warning(
        "SECRET_KEY não definida: usando chave de desenvolvimento. Defina SECRET_KEY em produção."
    )
