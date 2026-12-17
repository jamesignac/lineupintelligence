from collections import defaultdict
from itertools import combinations
from bisect import bisect_left, bisect_right

METRICS = ("off_rating", "def_rating", "net_rating", "efg", "three_pct", "tov_pct", "orb_pct", "drb_pct", "ft_rate")
LOWER_BETTER = {"def_rating", "tov_pct"}


def ratio(numerator, denominator, scale=1):
    return round(numerator / denominator * scale, 2) if denominator > 0 else None


def calculate_metrics(s):
    off = ratio(s.get("points", 0), s.get("off_poss", 0), 100)
    defense = ratio(s.get("opp_points", 0), s.get("def_poss", 0), 100)
    return {
        "minutes": round(s.get("seconds", 0) / 60, 2),
        "off_poss": s.get("off_poss", 0), "def_poss": s.get("def_poss", 0),
        "points": s.get("points", 0), "opp_points": s.get("opp_points", 0),
        "off_rating": off, "def_rating": defense,
        "net_rating": round(off - defense, 2) if off is not None and defense is not None else None,
        "efg": ratio(s.get("fgm", 0) + .5 * s.get("three_m", 0), s.get("fga", 0), 100),
        "fg_pct": ratio(s.get("fgm", 0), s.get("fga", 0), 100),
        "three_pct": ratio(s.get("three_m", 0), s.get("three_a", 0), 100),
        "tov_pct": ratio(s.get("tov", 0), s.get("off_poss", 0), 100),
        "orb_pct": ratio(s.get("orb", 0), s.get("orb", 0) + s.get("opp_drb", 0), 100),
        "drb_pct": ratio(s.get("drb", 0), s.get("drb", 0) + s.get("opp_orb", 0), 100) if "drb" in s and "opp_orb" in s else None,
        "ft_rate": ratio(s.get("fta", 0), s.get("fga", 0), 100),
        "pace": ratio(s.get("off_poss", 0) + s.get("def_poss", 0), 2 * s.get("seconds", 0), 2880),
        "fga": s.get("fga", 0), "fgm": s.get("fgm", 0), "three_m": s.get("three_m", 0),
        "three_a": s.get("three_a", 0), "raw": dict(s),
    }


def combine_units(records, size):
    totals = defaultdict(lambda: defaultdict(float))
    games = defaultdict(set)
    incomplete_rebounds = set()
    for row in records:
        for players in combinations(sorted(row["players"]), size):
            key = (row["team_id"], players)
            if "drb" not in row["stats"] or "opp_orb" not in row["stats"]:
                incomplete_rebounds.add(key)
            for stat, value in row["stats"].items():
                totals[key][stat] += value
            if row.get("game_id"):
                games[key].add(row["game_id"])
    # During an archive rebuild, never mix a partial rebound sample with full-scope metrics.
    for key in incomplete_rebounds:
        totals[key].pop("drb", None)
        totals[key].pop("opp_orb", None)
    return [{"key": f"{team}:" + "-".join(map(str, players)), "team_id": team,
             "player_ids": list(players), "games": len(games[(team, players)]), **calculate_metrics(stats)}
            for (team, players), stats in totals.items()]


def percentile(value, peers, lower_better=False):
    if value is None or not peers:
        return None
    return _sorted_percentile(value, sorted(peers), lower_better)


def _sorted_percentile(value, peers, lower_better=False):
    if value is None or not peers:
        return None
    lo, hi = bisect_left(peers, value), bisect_right(peers, value)
    rank = (lo + hi) / 2
    return round(100 * (len(peers) - rank if lower_better else rank) / len(peers))


def add_percentiles(units, minimum, *, reference=None):
    peers = units if reference is None else reference
    qualified = [u for u in peers if min(u["off_poss"], u["def_poss"]) >= minimum]
    pools = {k: sorted(u[k] for u in qualified if u[k] is not None) for k in METRICS}
    result = []
    for unit in units:
        eligible = min(unit["off_poss"], unit["def_poss"]) >= minimum
        result.append({**unit, "qualified": eligible, "peer_count": len(qualified),
                       "percentiles": {k: _sorted_percentile(unit[k], pools[k], k in LOWER_BETTER) if eligible else None for k in METRICS}})
    return result
