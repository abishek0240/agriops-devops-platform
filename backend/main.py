import os
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import (
    create_engine, Column, Integer, String,
    Float, DateTime, text
)
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from sqlalchemy.exc import SQLAlchemyError

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql+psycopg://agriops:local-password@db:5432/agriops"
)

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False)
Base = declarative_base()


class Farm(Base):
    __tablename__ = "farms"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    location = Column(String(150), nullable=False)
    area_acres = Column(Float, nullable=False)
    crop_type = Column(String(100), nullable=True)
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )


class FarmCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    location: str = Field(min_length=2, max_length=150)
    area_acres: float = Field(gt=0)
    crop_type: str | None = Field(default=None, max_length=100)


class FarmResponse(BaseModel):
    id: int
    name: str
    location: str
    area_acres: float
    crop_type: str | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="AgriOps API",
    description="Smart Farm Management Platform",
    version="1.0.0",
    lifespan=lifespan
)


@app.get("/health/live")
def health_live():
    return {"status": "alive", "application": "AgriOps"}


@app.get("/health/ready")
def health_ready():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return {"status": "ready", "database": "connected"}
    except SQLAlchemyError:
        raise HTTPException(
            status_code=503,
            detail="Database unavailable"
        )


@app.post(
    "/api/farms",
    response_model=FarmResponse,
    status_code=status.HTTP_201_CREATED
)
def create_farm(farm_data: FarmCreate, db: Session = Depends(get_db)):
    farm = Farm(**farm_data.model_dump())
    db.add(farm)
    db.commit()
    db.refresh(farm)
    return farm


@app.get("/api/farms", response_model=list[FarmResponse])
def get_farms(db: Session = Depends(get_db)):
    return db.query(Farm).order_by(Farm.id.desc()).all()


@app.get("/api/farms/{farm_id}", response_model=FarmResponse)
def get_farm(farm_id: int, db: Session = Depends(get_db)):
    farm = db.query(Farm).filter(Farm.id == farm_id).first()

    if farm is None:
        raise HTTPException(status_code=404, detail="Farm not found")

    return farm


@app.delete("/api/farms/{farm_id}")
def delete_farm(farm_id: int, db: Session = Depends(get_db)):
    farm = db.query(Farm).filter(Farm.id == farm_id).first()

    if farm is None:
        raise HTTPException(status_code=404, detail="Farm not found")

    db.delete(farm)
    db.commit()

    return {"message": "Farm deleted successfully"}
