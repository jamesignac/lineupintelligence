"""Coordinate server launches and browser opens with the existing NBA importer."""
from datetime import datetime, timedelta, timezone
import logging
from threading import Lock
from time import monotonic
from zoneinfo import ZoneInfo

from sqlalchemy import func, select

from backend.config import REFRESH_HOUR, TIMEZONE
from backend.db import Game, SessionLocal
from backend.pipeline import current_season, sync_season

log = logging.getLogger("lineup.startup")


def refresh_boundary(now):
    """Use the most recent scheduled refresh as the start of a correction window."""
    boundary = now.replace(hour=REFRESH_HOUR, minute=0, second=0, microsecond=0)
    if boundary > now:
        boundary -= timedelta(days=1)
    return boundary.astimezone(timezone.utc).isoformat()


class StartupRefresh:
    def __init__(self, scheduler, enabled):
        self.scheduler = scheduler
        self.enabled = enabled
        self.lock = Lock()
        self.next_check = 0
        self.status = {"state": "disabled"}

    def start(self):
        with self.lock:
            # Multiple tabs and React development remounts share the same check.
            if not self.enabled or self.status["state"] == "running" or monotonic() < self.next_check:
                return self.status
            with SessionLocal() as db:
                through = db.scalar(select(func.max(Game.date)))
            self.status = {"state": "running", "season": current_season(), "through": through,
                           "season_type": "Regular Season", "done": 0, "total": 0}
            self.scheduler.add_job(self.run, "date", misfire_grace_time=None)
            return self.status

    def run(self):
        season = self.status["season"]
        since = refresh_boundary(datetime.now(ZoneInfo(TIMEZONE)))
        failed = imported = 0
        unavailable = False

        def progress(done, total):
            self.status = {**self.status, "season_type": kind, "done": done, "total": total}

        for kind in ("Regular Season", "Playoffs"):
            progress(0, 0)
            try:
                result = sync_season(season, kind, recent=True, checked_since=since, progress=progress)
                imported += result["imported"]
                failed += result["failed"]
            except Exception:
                log.exception("Could not refresh %s %s at startup", season, kind)
                unavailable = True

        with self.lock:
            self.next_check = monotonic() + (30 if unavailable else 300)
            self.status = {"state": "unavailable" if unavailable else "partial" if failed else "ready",
                           "season": season, "imported": imported, "failed": failed}
