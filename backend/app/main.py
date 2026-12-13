from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import config
from app.database import Base, engine
from app.routers import auth, tickets


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Prototype: cria as tabelas na subida. Em produção seria Alembic.
    Base.metadata.create_all(engine)
    yield


app = FastAPI(
    title="Portal de Tickets de Suporte",
    version="1.0.0",
    description="API REST para abertura, triagem e acompanhamento de tickets de suporte interno.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["Content-Type", "Authorization"],
)

app.include_router(auth.router)
app.include_router(tickets.router)


@app.get("/api/health", tags=["infra"])
def health() -> dict[str, str]:
    return {"status": "ok"}
