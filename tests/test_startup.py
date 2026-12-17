from datetime import datetime
from threading import Event
from unittest.mock import Mock
from zoneinfo import ZoneInfo

from fastapi.testclient import TestClient

from backend import main, pipeline, startup
from backend.db import Game, ImportRun, SessionLocal


def test_refresh_boundary_uses_local_schedule_across_dst(monkeypatch):
    monkeypatch.setattr(startup, "REFRESH_HOUR", 7)
    eastern = ZoneInfo("America/New_York")
    assert startup.refresh_boundary(datetime(2026, 3, 8, 6, tzinfo=eastern)) == "2026-03-07T12:00:00+00:00"
    assert startup.refresh_boundary(datetime(2026, 3, 8, 7, tzinfo=eastern)) == "2026-03-08T11:00:00+00:00"


def test_startup_downloads_only_due_games(client, monkeypatch, tmp_path):
    monkeypatch.setattr(pipeline, "DATA_DIR", tmp_path)
    ids = [f"002240000{n}" for n in range(1, 8)]
    today = datetime.now(ZoneInfo(pipeline.TIMEZONE)).date().isoformat()
    inventory = {gid: today for gid in ids}
    inventory[ids[2]] = "2020-01-01"
    monkeypatch.setattr(pipeline, "discover_games", lambda *args: inventory)
    with SessionLocal.begin() as db:
        for gid in ids[:4]:
            db.merge(Game(id=gid, season="2024-25", season_type="Regular Season", date=inventory[gid],
                          home_team=1, away_team=2, home_score=100, away_score=90,
                          updated="2025-01-01" if gid == ids[0] else "2020-01-01",
                          source="legacy" if gid == ids[3] else pipeline.DERIVED_SOURCE))
        db.add(ImportRun(season="2024-25", status="partial", started="2025-01-01",
                         errors=[{"game_id": ids[4], "validation": True},
                                 {"game_id": ids[5], "validation": False}]))
    calls, progress = [], []
    monkeypatch.setattr(pipeline, "ingest_game", lambda gid, *args: calls.append(gid))
    pipeline.sync_season("2024-25", recent=True, checked_since="2024-12-31",
                         progress=lambda done, total: progress.append((done, total)))
    # Recent correction, stale parser, failed download and newly discovered final.
    assert sorted(calls) == [ids[1], ids[3], ids[5], ids[6]]
    assert progress == [(i, 4) for i in range(5)]


def test_unchanged_startup_skips_import_and_preserves_last_run(client, monkeypatch, tmp_path):
    monkeypatch.setattr(pipeline, "DATA_DIR", tmp_path)
    monkeypatch.setattr(pipeline, "discover_games", lambda *args: {"0022400001": "2024-11-12"})
    with SessionLocal.begin() as db:
        db.get(Game, "0022400001").source = pipeline.DERIVED_SOURCE
    ingest = Mock()
    monkeypatch.setattr(pipeline, "ingest_game", ingest)
    result = pipeline.sync_season("2024-25", recent=True, checked_since="2024-11-12")
    assert result["status"] == "unchanged"
    ingest.assert_not_called()
    assert client.get("/api/meta").json()["last_import"] is None


def test_server_starts_in_background_and_tabs_share_work(monkeypatch):
    calls = []
    started, resume, finished = Event(), Event(), Event()

    def sync(season, kind, **kwargs):
        calls.append(kind)
        kwargs["progress"](2, 5)
        started.set()
        assert resume.wait(5)
        return {"imported": 4, "failed": 1}

    monkeypatch.setattr(main, "STARTUP_REFRESH", True)
    monkeypatch.setattr(startup, "sync_season", sync)
    with TestClient(main.app) as browser:
        try:
            assert started.wait(5)
            assert browser.get("/api/health").status_code == 200
            status = browser.post("/api/startup").json()
            assert status["state"] == "running"
            assert (status["done"], status["total"]) == (2, 5)
            assert browser.get("/api/startup").json() == status
            main.app.state.startup.scheduler.add_job(finished.set)
        finally:
            resume.set()
        assert finished.wait(5)
        result = browser.post("/api/startup").json()
        assert result["state"] == "partial" and result["failed"] == 2
        assert calls == ["Regular Season", "Playoffs"]


def test_offline_check_preserves_saved_data_and_can_retry(client, monkeypatch):
    manager = startup.StartupRefresh(Mock(), True)

    def offline(*args, **kwargs):
        raise TimeoutError()

    monkeypatch.setattr(startup, "sync_season", offline)
    assert manager.start()["through"] == "2024-11-12"
    manager.run()
    assert manager.status["state"] == "unavailable"
    assert client.get("/api/meta").json()["seasons"][0]["games"] == 1
    manager.next_check = 0
    monkeypatch.setattr(startup, "sync_season", lambda *a, **kw: {"imported": 0, "failed": 0})
    manager.start()
    manager.run()
    assert manager.status["state"] == "ready"
    assert client.post("/api/startup").json() == {"state": "disabled"}
