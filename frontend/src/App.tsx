import { useEffect, useRef, useState } from "react";
import {
  ArrowLeftRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  FlaskConical,
  Info,
  Layers3,
  Menu,
  Share2,
  X,
} from "lucide-react";
import { query, Refreshing, useApi } from "./api";
import { useLineup } from "./Wowy";
import { useStartup } from "./Startup";
import type { Meta, Scope, Team, Unit, View } from "./types";
import { Empty, Loading, Notice, PlayerCard } from "./components";
import { ScopeControls } from "./views/ScopeControls";
import { Experiment } from "./views/Experiment";
import { Viewer } from "./views/Viewer";
import { Compare } from "./views/Compare";
import { TeamGames } from "./views/TeamGames";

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
  game_ids: [
    ...new Set(
      (params.get("game_ids") || "")
        .split(",")
        .filter((id) => /^[0-9]{10}$/.test(id)),
    ),
  ]
    .slice(0, 100)
    .join(","),
};
const viewTitles = {
  experiment: "Lineup experimenter",
  viewer: "The lineup index",
  compare: "Lineup comparison",
  team: "Team games",
};
const viewDescriptions = {
  experiment:
    "Select players, then switch each one on or off the court to compare team performance.",
  viewer: "Every observed unit. One place to find the combinations that work.",
  compare: "Two units, the same lens. Put their performance in perspective.",
  team: "Review recent results and analyze one game or a group of games.",
};

export default function App() {
  const { screen, running, message } = useStartup();
  if (screen) return screen;
  return (
    <Refreshing.Provider value={running}>
      <Workspace updateMessage={message} />
    </Refreshing.Provider>
  );
}

function Workspace({ updateMessage }: { updateMessage: string | null }) {
  const [view, setView] = useState<View>(
    (["experiment", "viewer", "compare", "team"].includes(
      params.get("view") || "",
    )
      ? params.get("view")
      : "experiment") as View,
  );
  const [scope, setScope] = useState<Scope>(initialScope),
    [team, setTeam] = useState(Number(params.get("team")) || 1610612738);
  const [rightTeam, setRightTeam] = useState(
    Number(params.get("right_team")) || 1610612752,
  );
  const leftLineup = useLineup(
    parseIds(params.get("players")),
    parseIds(params.get("without")),
  );
  const rightLineup = useLineup(
    parseIds(params.get("right_players")),
    parseIds(params.get("right_without")),
  );
  const { players: selected, select: setSelected, without } = leftLineup;
  const {
    players: right,
    select: setRight,
    without: rightWithout,
  } = rightLineup;
  const [profile, setProfile] = useState<{ id: number; teamId: number } | null>(
      null,
    ),
    [minimum, setMinimum] = useState(Number(params.get("min_poss")) || 20),
    [shared, setShared] = useState(false),
    [viewerTeam, setViewerTeam] = useState<number>(),
    [menu, setMenu] = useState(false),
    [method, setMethod] = useState(false);
  const meta = useApi<Meta>("/api/meta");
  const teams = useApi<Team[]>(
    `/api/teams?${query({ ...scope, game_ids: "" })}`,
  );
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
        setScope((s) => ({
          ...s,
          season: latest,
          game_ids: latest === s.season ? s.game_ids : "",
        }));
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
        without: without.join(","),
        right_without: rightWithout.join(","),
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
      "game_ids",
      "view",
      "team",
      "players",
      "without",
      "right_without",
      "right_team",
      "right_players",
      "min_poss",
    ].forEach((k) => p.delete(k));
    state.forEach((v, k) => p.set(k, v));
    window.history.replaceState(null, "", `?${p}`);
  }, [
    scope,
    view,
    team,
    selected,
    without,
    rightTeam,
    right,
    rightWithout,
    minimum,
  ]);
  const choose = (u: Unit) => {
    setTeam(u.team_id);
    setSelected(u.player_ids);
    leftLineup.setWithout([]);
    setView("experiment");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const openProfile = (id: number, teamId: number) =>
    setProfile({ id, teamId });
  const changeScope = (s: Scope) => {
    if (s.season !== scope.season || s.season_type !== scope.season_type) {
      setSelected([]);
      setRight([]);
      s = { ...s, game_ids: "" };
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
    ["team", CalendarDays, "Team games"],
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
      <header className={`masthead ${menu ? "menu-open" : ""}`}>
        <a
          href="?view=experiment"
          className="brand"
          aria-label="Lineup Intelligence home"
        >
          <span className="brand-symbol" aria-hidden="true">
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
                if (key === "viewer") setViewerTeam(undefined);
                setMenu(false);
              }}
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </header>
      <main id="workspace" className="workspace">
        <div className="topbar">
          <span>
            NBA <span className="breadcrumb-divider">/</span> {scope.season}
          </span>
          <span className="dataset-status">
            <span className="status-dot" />
            {coverage
              ? `${coverage.games.toLocaleString()} games imported`
              : "Local NBA workspace"}
          </span>
        </div>
        {updateMessage && (
          <div className="startup-note" role="status">
            {updateMessage}
          </div>
        )}
        <header className="page-heading">
          <div>
            <h1>{viewTitles[view]}</h1>
            <p>{viewDescriptions[view]}</p>
          </div>
          <button
            className="button share-button"
            aria-label={shared ? "Link copied" : "Share analysis"}
            onClick={share}
          >
            {shared ? <Check size={16} /> : <Share2 size={16} />}
            <span>{shared ? "Link copied" : "Share analysis"}</span>
          </button>
        </header>
        <ScopeControls
          scope={scope}
          onChange={changeScope}
          meta={meta.data}
        />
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
              changeScope({ ...scope, game_ids: "" });
            }}
            lineup={leftLineup}
            onProfile={openProfile}
            minimum={minimum}
            onMinimum={setMinimum}
            onChoose={choose}
            onTeamGames={() => setView("team")}
          />
        ) : view === "viewer" ? (
          <Viewer
            scope={scope}
            teams={teams.data}
            initialTeam={viewerTeam}
            onChoose={choose}
            onProfile={openProfile}
          />
        ) : view === "team" ? (
          <TeamGames
            key={`${team}:${scope.season}:${scope.season_type}`}
            scope={scope}
            teams={teams.data}
            teamId={team}
            onTeam={(id) => {
              setTeam(id);
              setSelected([]);
              changeScope({ ...scope, game_ids: "" });
            }}
            onGames={(game_ids) => changeScope({ ...scope, game_ids })}
            onProfile={openProfile}
            onLineups={() => {
              setViewerTeam(team);
              setView("viewer");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        ) : (
          <Compare
            scope={scope}
            teams={teams.data}
            leftTeam={team}
            setLeftTeam={setTeam}
            left={leftLineup}
            rightTeam={rightTeam}
            setRightTeam={setRightTeam}
            right={rightLineup}
            onProfile={openProfile}
          />
        )}
        <footer className="page-footer">
          <span>NBA data · processed with pbpstats</span>
          <button className="text-button" onClick={openData}>
            Data & methodology <ArrowUpRight size={12} />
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
                  WOWY uses every team lineup with all WITH players on the court
                  and all WITHOUT players off. Games missed by a WITHOUT player
                  also count. All five WITH selections match one exact lineup.
                </p>
                <h3>Ratings & shooting</h3>
                <p>
                  Offensive and defensive ratings are points per 100
                  corresponding possessions. Net rating is their difference.
                  eFG% accounts for the extra value of threes. Shots use
                  event-time lineups. Charts show shots by the WITH players in
                  matching minutes, or all team shots if everyone is set to
                  WITHOUT. Possession counts follow pbpstats attribution.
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
                  period, selected games and unit size. WOWY keeps the same
                  on-court peer group for the number of selected cards. Both
                  offensive and defensive samples must meet the selected
                  threshold. Higher percentiles always mean better performance,
                  including defense and turnover rate. Ties use midranks.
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
