from functools import lru_cache

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session

from .config import database_url


class Base(DeclarativeBase):
    pass


@lru_cache
def engine():
    return create_engine(database_url(), pool_pre_ping=True)


def get_db():
    with Session(engine()) as db:
        yield db
