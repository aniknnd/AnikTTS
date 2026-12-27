from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from .config import settings
from .models.db_models import Base  # noqa: F401  (registers tables)

engine = create_engine(settings.database_url, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

def init_db():
    Base.metadata.create_all(bind=engine)
    from .services.catalog import seed_catalog
    from .database import SessionLocal as SL
    with SL() as s:
        seed_catalog(s)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
