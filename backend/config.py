import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")
DATA_DIR = Path(os.getenv("DATA_DIR", str(ROOT / "data"))).resolve()
DATA_DIR.mkdir(parents=True, exist_ok=True)
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{(DATA_DIR / 'lineups.db').as_posix()}")
if DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg://", 1)
TIMEZONE = os.getenv("APP_TIMEZONE", "America/New_York")
REFRESH_HOUR = int(os.getenv("REFRESH_HOUR", "7"))
SCHEDULER_ENABLED = os.getenv("SCHEDULER_ENABLED", "true").lower() == "true"
REFRESH_MODE = os.getenv("REFRESH_MODE", "api" if SCHEDULER_ENABLED else "manual")
HISTORY_START_SEASON = os.getenv("HISTORY_START_SEASON", "2024-25")
