import { useEffect, useRef, useState } from "react";
import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  FlaskConical,
  Info,
  Layers3,
  Menu,
  Share2,
  X,
} from "lucide-react";
import { query, useApi } from "./api";
import type { Meta, Scope, Team, Unit, View } from "./types";
import { Empty, Loading, Notice, PlayerCard } from "./components";
import { ScopeControls } from "./views/ScopeControls";
import { Experiment } from "./views/Experiment";
import { Viewer } from "./views/Viewer";
import { Compare } from "./views/Compare";

const params = new URLSearchParams(window.location.search);
const parseIds = (value: string | null) =>
  value
    ? value
        .split(",")
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0)
        .slice(0, 5)
    : [];
const initialScope: Scope = {
  season: params.get("season") || "2024-25",
  season_type:
    params.get("season_type") === "Playoffs" ? "Playoffs" : "Regular Season",
  period: Number(params.get("period")) || 0,
  from_date: params.get("from_date") || "",
  to_date: params.get("to_date") || "",
};
const viewTitles = {
  experiment: "Lineup experimenter",
  viewer: "The lineup index",
  compare: "Lineup comparison",
};
const viewDescriptions = {
  experiment: "Find what happens when the right players share the floor.",
  viewer: "Every observed unit. One place to find the combinations that work.",
  compare: "Two units, the same lens. Put their performance in perspective.",
};

export default function App() {
  const [view, setView] = useState<View>(
    (["experiment", "viewer", "compare"].includes(params.get("view") || "")
      ? params.get("view")
      : "experiment") as View,
  );
  const [scope, setScope] = useState<Scope>(initialScope),
    [team, setTeam] = useState(Number(params.get("team")) || 1610612738),
    [selected, setSelected] = useState<number[]>(
      parseIds(params.get("players")),
    );
  const [rightTeam, setRightTeam] = useState(
      Number(params.get("right_team")) || 1610612752,
    ),
    [right, setRight] = useState<number[]>(
      parseIds(params.get("right_players")),
    );
  const [profile, setProfile] = useState<{ id: number; teamId: number } | null>(
      null,
    ),
    [minimum, setMinimum] = useState(Number(params.get("min_poss")) || 20),
    [shared, setShared] = useState(false),
    [menu, setMenu] = useState(false),
    [method, setMethod] = useState(false);
  const meta = useApi<Meta>("/api/meta");
  const teams = useApi<Team[]>(`/api/teams?${query(scope)}`);
  const coverage = meta.data?.seasons.find(
    (s) => s.season === scope.season && s.season_type === scope.season_type,
  );
  const initialSeasonChosen = useRef(false);
  useEffect(() => {
    if (!initialSeasonChosen.current && meta.data?.seasons.length) {
      initialSeasonChosen.current = true;
      if (!params.has("season")) {
        const latest = meta.data.seasons
          .filter((s) => s.games > 0)
          .map((s) => s.season)
          .sort()
          .reverse()[0];
        if (!latest) return;
        setScope((s) => ({ ...s, season: latest }));
        if (latest !== initialScope.season) {
          setSelected([]);
          setRight([]);
        }
      }
    }
  }, [meta.data]);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const state = new URLSearchParams(
      query(scope, {
        view,
        team,
        players: selected.join(","),
        right_team: rightTeam,
        right_players: right.join(","),
        min_poss: minimum,
      }),
    );
    [
      "season",
      "season_type",
      "period",
      "from_date",
      "to_date",
      "view",
      "team",
      "players",
      "right_team",
      "right_players",
      "min_poss",
    ].forEach((k) => p.delete(k));
    state.forEach((v, k) => p.set(k, v));
    window.history.replaceState(null, "", `?${p}`);
  }, [scope, view, team, selected, rightTeam, right, minimum]);
  const choose = (u: Unit) => {
    setTeam(u.team_id);
    setSelected(u.player_ids);
    setView("experiment");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const openProfile = (id: number, teamId: number) =>
    setProfile({ id, teamId });
  const changeScope = (s: Scope) => {
    if (s.season !== scope.season || s.season_type !== scope.season_type) {
      setSelected([]);
      setRight([]);
    }
    setScope(s);
  };
  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShared(true);
      window.setTimeout(() => setShared(false), 2000);
    } catch {
      window.prompt("Copy this analysis link", window.location.href);
    }
  };
  const nav: [View, typeof FlaskConical, string][] = [
    ["experiment", FlaskConical, "Experimenter"],
    ["viewer", Layers3, "Lineup viewer"],
    ["compare", ArrowLeftRight, "Compare lineups"],
  ];
  const openData = () => {
    setMethod(true);
    window.setTimeout(
      () =>
        document
          .getElementById("data-methodology")
          ?.scrollIntoView({ behavior: "smooth" }),
      0,
    );
  };
  return (
    <div className="app-shell">
      <a className="skip-link" href="#workspace">
        Skip to analysis
      </a>
      <aside className={`sidebar ${menu ? "menu-open" : ""}`}>
        <a
          href="?view=experiment"
          className="brand"
          aria-label="Lineup Intelligence home"
        >
          <span className="brand-symbol">
            <span />
            <span />
            <span />
          </span>
          <span>
            lineup<span className="brand-light">intelligence</span>
          </span>
        </a>
        <button
          className="mobile-menu icon-button"
          aria-label="Toggle navigation"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          <Menu size={20} />
        </button>
        <nav aria-label="Main navigation">
          {nav.map(([key, Icon, label]) => (
            <button
              key={key}
              className={view === key ? "active" : ""}
              aria-current={view === key ? "page" : undefined}
              onClick={() => {
                setView(key);
                setMenu(false);
              }}
            >
              <Icon size={18} />
              <span>{label}</span>
              {view === key && <span className="nav-indicator" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button onClick={openData}>
            <Info size={17} />
            Data & methodology
          </button>
          <div className="sidebar-edition">
            <span className="status-dot" />
            NBA edition<span>v0.1</span>
          </div>
        </div>
      </aside>
      <main id="workspace" className="workspace">
        <div className="topbar">
          <span>
            NBA <span className="breadcrumb-divider">/</span> Lineup analysis
          </span>
          <span className="dataset-status">
            <span className="status-dot" />
            {coverage
              ? `${coverage.games.toLocaleString()} games imported`
              : "Local NBA workspace"}
          </span>
        </div>
        <header className="page-heading">
          <div>
            <h1>{viewTitles[view]}</h1>
            <p>{viewDescriptions[view]}</p>
          </div>
          <button className="button share-button" onClick={share}>
            {shared ? <Check size={16} /> : <Share2 size={16} />}
            <span>{shared ? "Link copied" : "Share analysis"}</span>
          </button>
        </header>
        <ScopeControls scope={scope} onChange={changeScope} meta={meta.data} />
        {meta.error && <Notice error={meta.error} retry={meta.retry} />}
        {coverage && !coverage.complete && (
          <div className="coverage-banner">
            <Info size={15} />
            <span>
              Partial season coverage: {coverage.games.toLocaleString()}
              {coverage.expected
                ? ` of ${coverage.expected.toLocaleString()}`
                : ""}{" "}
              validated games. Results and percentiles reflect imported games
              only.
            </span>
            <button className="text-button" onClick={openData}>
              View coverage
            </button>
          </div>
        )}
        {meta.data && !meta.data.seasons.some((s) => s.games > 0) ? (
          <section className="panel">
            <Empty title="Your workspace is ready for NBA data">
              Run the import command in the README, then reload. No synthetic
              stats are shown.
            </Empty>
          </section>
        ) : teams.error ? (
          <Notice error={teams.error} retry={teams.retry} />
        ) : !teams.data ? (
          <Loading />
        ) : view === "experiment" ? (
          <Experiment
            scope={scope}
            teams={teams.data}
            teamId={team}
            onTeam={(id) => {
              setTeam(id);
              setSelected([]);
            }}
            selected={selected}
            onSelect={setSelected}
            onProfile={openProfile}
            minimum={minimum}
            onMinimum={setMinimum}
            onChoose={choose}
          />
        ) : view === "viewer" ? (
          <Viewer
            scope={scope}
            teams={teams.data}
            onChoose={choose}
            onProfile={openProfile}
          />
        ) : (
          <Compare
            scope={scope}
            teams={teams.data}
            leftTeam={team}
            setLeftTeam={setTeam}
            left={selected}
            setLeft={setSelected}
            rightTeam={rightTeam}
            setRightTeam={setRightTeam}
            right={right}
            setRight={setRight}
            onProfile={openProfile}
          />
        )}
        <footer className="page-footer">
          <span>NBA data · processed with pbpstats</span>
          <button className="text-button" onClick={openData}>
            About the numbers <ArrowUpRight size={12} />
          </button>
          <span>
            {coverage?.through_date
              ? `Data through ${coverage.through_date}`
              : "Awaiting first import"}
          </span>
        </footer>
        {method && (
          <section id="data-methodology" className="methodology panel">
            <div className="section-heading">
              <h2>About the numbers</h2>
              <button
                className="icon-button"
                onClick={() => setMethod(false)}
                aria-label="Close methodology"
              >
                <X size={18} />
              </button>
            </div>
            <div className="coverage-table">
              <h3>Game and shot coverage</h3>
              <table>
                <thead>
                  <tr>
                    <th>Season</th>
                    <th>Type</th>
                    <th>Imported games</th>
                    <th>Located shots</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {meta.data?.seasons.map((row) => (
                    <tr key={`${row.season}:${row.season_type}`}>
                      <td>{row.season}</td>
                      <td>{row.season_type}</td>
                      <td>
                        {row.games.toLocaleString()} /{" "}
                        {row.expected?.toLocaleString() ?? "unknown"}
                      </td>
                      <td>
                        {row.located_shots.toLocaleString()} /{" "}
                        {row.shot_attempts.toLocaleString()}
                      </td>
                      <td>
                        {row.expected === 0
                          ? "No completed games"
                          : row.complete
                            ? "Complete"
                            : `${row.missing_games ?? "Unknown"} games missing`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>
                Shots are counted only for imported, validated games. The lineup
                viewer includes all observed units by default; sample filters
                can reduce the rows shown.
              </p>
            </div>
            <div className="method-grid">
              <div>
                <h3>Observed, not predicted</h3>
                <p>
                  Two to four selected players include every unit containing
                  those players. Five selected players match an exact lineup. No
                  shared minutes means no observed result.
                </p>
                <h3>Ratings & shooting</h3>
                <p>
                  Offensive and defensive ratings are points per 100
                  corresponding possessions. Net rating is their difference.
                  eFG% accounts for the extra value of threes. Shots use
                  event-time lineups; possession counts follow pbpstats
                  attribution.
                </p>
                <h3>Six lineup factors</h3>
                <p>
                  Net rating, eFG%, TOV%, rebounding (ORB% and DRB%), free throw
                  rate (FTA per 100 FGA), and pace with possession volume.
                  Rebound rates use available real rebounds, including team
                  rebounds identified by pbpstats. Pace is the mean offensive
                  and defensive possession count per 48 shared minutes. Pace and
                  volume describe style and sample size; neither is ranked as
                  better. Player photos use the NBA archive for the selected
                  season and team. When an archived image is unavailable,
                  initials appear in its place.
                </p>
              </div>
              <div>
                <h3>A fair comparison pool</h3>
                <p>
                  Percentiles compare the same season, season type, dates, game
                  period and unit size. Both offensive and defensive samples
                  must meet the selected threshold. Higher percentiles always
                  mean better performance, including defense and turnover rate.
                  Ties use midranks.
                </p>
                <h3>Daily updates</h3>
                <p>
                  {meta.data?.schedule.enabled
                    ? `The API schedules refreshes at ${meta.data.schedule.hour}:00 ${meta.data.schedule.timezone} while running.`
                    : meta.data?.schedule.mode === "windows-task"
                      ? `Daily refresh is configured through Windows Task Scheduler at ${meta.data.schedule.hour}:00 ${meta.data.schedule.timezone}.`
                      : "The in-process scheduler is disabled."}{" "}
                  The refresh fills every NBA season from{" "}
                  {meta.data?.schedule.history_start ||
                    "the configured history start"}{" "}
                  through the current season and re-fetches recent or rejected
                  games for corrections. Latest run:{" "}
                  {meta.data?.last_import?.status || "not run"}
                  {meta.data?.last_import?.failed
                    ? ` (${meta.data.last_import.failed} games held out)`
                    : ""}
                  .
                </p>
              </div>
            </div>
          </section>
        )}
      </main>
      {profile !== null && (
        <PlayerCard
          id={profile.id}
          teamId={profile.teamId}
          scope={scope}
          onClose={() => setProfile(null)}
        />
      )}
    </div>
  );
}
