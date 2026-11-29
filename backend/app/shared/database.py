from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.shared.config import Settings, get_settings


class Base(DeclarativeBase):
    pass


def create_engine(settings: Settings):
    return create_async_engine(settings.database_url, pool_pre_ping=True)


def create_session_factory(engine) -> async_sessionmaker[AsyncSession]:
    return async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


_engine = None


def get_engine(settings: Settings | None = None):
    global _engine
    if _engine is None:
        _engine = create_engine(settings or get_settings())
    return _engine


async def get_session():
    factory = create_session_factory(get_engine())
    async with factory() as session:
        yield session
