from datetime import datetime, timezone

from sqlalchemy import JSON, Float, ForeignKey, Index, Integer, String, create_engine, event
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

from backend.config import DATABASE_URL


def utcnow():
    return datetime.now(timezone.utc).isoformat()


class Base(DeclarativeBase):
    pass


class Game(Base):
    __tablename__ = "games"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    season: Mapped[str] = mapped_column(String, index=True)
    season_type: Mapped[str] = mapped_column(String, default="Regular Season")
    date: Mapped[str] = mapped_column(String, index=True)
    home_team: Mapped[int] = mapped_column(Integer)
    away_team: Mapped[int] = mapped_column(Integer)
    home_score: Mapped[int] = mapped_column(Integer)
    away_score: Mapped[int] = mapped_column(Integer)
    updated: Mapped[str] = mapped_column(String, default=utcnow)
    source: Mapped[str] = mapped_column(String, default="NBA live feed / pbpstats")


class Player(Base):
    __tablename__ = "players"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String)
    position: Mapped[str] = mapped_column(String, default="")
    jersey: Mapped[str] = mapped_column(String, default="")


class PlayerBox(Base):
    __tablename__ = "player_boxes"
    game_id: Mapped[str] = mapped_column(ForeignKey("games.id"), primary_key=True)
    player_id: Mapped[int] = mapped_column(ForeignKey("players.id"), primary_key=True)
    team_id: Mapped[int] = mapped_column(Integer, index=True)
    stats: Mapped[dict] = mapped_column(JSON)


class UnitPeriod(Base):
    __tablename__ = "unit_periods"
    game_id: Mapped[str] = mapped_column(ForeignKey("games.id"), primary_key=True)
    team_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    period: Mapped[int] = mapped_column(Integer, primary_key=True)
    unit_key: Mapped[str] = mapped_column(String, primary_key=True)
    players: Mapped[list] = mapped_column(JSON)
    stats: Mapped[dict] = mapped_column(JSON)


class Shot(Base):
    __tablename__ = "shots"
    game_id: Mapped[str] = mapped_column(ForeignKey("games.id"), primary_key=True)
    event_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    team_id: Mapped[int] = mapped_column(Integer, index=True)
    player_id: Mapped[int] = mapped_column(Integer, index=True)
    period: Mapped[int] = mapped_column(Integer)
    clock: Mapped[str] = mapped_column(String)
    players: Mapped[list] = mapped_column(JSON)
    made: Mapped[int] = mapped_column(Integer)
    value: Mapped[int] = mapped_column(Integer)
    x: Mapped[float | None] = mapped_column(Float, nullable=True)
    y: Mapped[float | None] = mapped_column(Float, nullable=True)
    description: Mapped[str] = mapped_column(String)


class ImportRun(Base):
    __tablename__ = "import_runs"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    started: Mapped[str] = mapped_column(String, default=utcnow)
    finished: Mapped[str | None] = mapped_column(String, nullable=True)
    season: Mapped[str] = mapped_column(String)
    status: Mapped[str] = mapped_column(String, default="running")
    imported: Mapped[int] = mapped_column(Integer, default=0)
    expected: Mapped[int] = mapped_column(Integer, default=0)
    errors: Mapped[list] = mapped_column(JSON, default=list)


class Inventory(Base):
    __tablename__ = "inventory"
    season: Mapped[str] = mapped_column(String, primary_key=True)
    season_type: Mapped[str] = mapped_column(String, primary_key=True)
    game_ids: Mapped[list] = mapped_column(JSON)
    updated: Mapped[str] = mapped_column(String, default=utcnow)


Index("units_scope", UnitPeriod.team_id, UnitPeriod.period)
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False, "timeout": 30} if DATABASE_URL.startswith("sqlite") else {}, pool_pre_ping=True)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


if DATABASE_URL.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def sqlite_settings(connection, _):
        connection.execute("PRAGMA journal_mode=WAL")
        connection.execute("PRAGMA foreign_keys=ON")


def init_db():
    Base.metadata.create_all(engine)
