import os
from pathlib import Path
import tempfile

# Test database is isolated from the user's imported NBA data.
TEST_DIR = tempfile.TemporaryDirectory(prefix="lineup-test-")
os.environ["DATABASE_URL"] = f"sqlite:///{Path(TEST_DIR.name).as_posix()}/test.db"
os.environ["SCHEDULER_ENABLED"] = "false"
os.environ["STARTUP_REFRESH"] = "false"

import pytest
from fastapi.testclient import TestClient
from backend.db import Base, engine, Game, Player, PlayerBox, UnitPeriod, SessionLocal


@pytest.fixture(scope="session", autouse=True)
def close_database():
    yield
    engine.dispose()
    TEST_DIR.cleanup()


@pytest.fixture
def client():
    from backend.main import app
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal.begin() as db:
        db.add(Game(id="0022400001", season="2024-25", season_type="Regular Season", date="2024-11-12", home_team=1610612738,
                    away_team=1610612737, home_score=10, away_score=8))
        for pid in range(1, 7):
            db.add(Player(id=pid, name=f"Player {pid}", position="G", jersey=str(pid)))
        db.flush()
        for pid in range(1, 7):
            db.add(PlayerBox(game_id="0022400001", player_id=pid, team_id=1610612738, stats={"seconds":120,"points":4}))
        for period, ids, points, poss in [(1,[1,2,3,4,5],10,10),(4,[1,2,3,4,6],20,10)]:
            db.add(UnitPeriod(game_id="0022400001", team_id=1610612738, period=period, unit_key="-".join(map(str,ids)),players=ids,
                              stats={"seconds":120,"points":points,"opp_points":8,"off_poss":poss,"def_poss":10,"fgm":4,"fga":8}))
    with TestClient(app) as c:
        yield c
