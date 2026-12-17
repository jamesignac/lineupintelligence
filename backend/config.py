import os
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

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
STARTUP_REFRESH = os.getenv("STARTUP_REFRESH", "true").lower() == "true"
REFRESH_MODE = os.getenv("REFRESH_MODE", "api" if SCHEDULER_ENABLED else "manual")


def default_history_start(today=None):
    today = today or datetime.now(ZoneInfo(TIMEZONE)).date()
    current_year = today.year if today.month >= 10 else today.year - 1
    year = current_year - 5
    return f"{year}-{str(year + 1)[-2:]}"


HISTORY_START_SEASON = os.getenv("HISTORY_START_SEASON", default_history_start())
