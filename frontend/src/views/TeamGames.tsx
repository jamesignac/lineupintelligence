import { useState } from "react";
import { number, query, signed, useApi } from "../api";
import { Empty, Loading, Notice, ShotChart } from "../components";
import { metricLabels, percentageMetrics } from "../types";
import type {
  Analysis,
  Player,
  ProfileHandler,
  Scope,
  Team,
  TeamAnalysis,
  TeamGame,
} from "../types";

const teamMetrics = [
  "net_rating",
  "off_rating",
  "def_rating",
  "efg",
  "fg_pct",
  "three_pct",
  "tov_pct",
  "orb_pct",
  "drb_pct",
  "ft_rate",
  "pace",
  "off_poss",
  "def_poss",
] as const;

export function TeamGames({
  scope,
  teams,
  teamId,
  onTeam,
  onGames,
  onProfile,
  onLineups,
}: {
  scope: Scope;
  teams: Team[];
  teamId: number;
  onTeam: (id: number) => void;
  onGames: (gameIds: string) => void;
  onProfile: ProfileHandler;
  onLineups: () => void;
}) {
  const [limit, setLimit] = useState(10);
  const [shooters, setShooters] = useState<Set<number>>(() => new Set());
  const selection = new Set(scope.game_ids ? scope.game_ids.split(",") : []);
  const gameList = useApi<TeamGame[]>(
    `/api/team-games?${query({ ...scope, game_ids: "", period: 0 }, { team_id: teamId })}`,
  );
  const scopedQuery = query(scope, { team_id: teamId });
  const analysis = useApi<TeamAnalysis>(`/api/team-analysis?${scopedQuery}`);
  const lineup = useApi<Analysis>(
    shooters.size > 0 && shooters.size <= 5
      ? `/api/analyze?${scopedQuery}&${new URLSearchParams({ players: [...shooters].sort((a, b) => a - b).join(",") })}`
      : null,
  );
  const roster = useApi<Player[]>(
    `/api/roster?${query({ ...scope, period: 0 }, { team_id: teamId })}`,
  );
  const games = gameList.data ?? [];
  const selected = games.filter((game) => selection.has(game.id));
  const metrics = shooters.size ? lineup.data?.unit : analysis.data?.metrics;
  const shooting = analysis.data?.shooting;
  const shooterNames = { ...shooting?.shooters };
  for (const player of roster.data ?? []) {
    if (shooters.has(player.id)) shooterNames[player.id] = player.name;
  }
  const selectedNames = [...shooters]
    .map((id) => shooterNames[id])
    .filter(Boolean);

  const toggleGame = (id: string) => {
    const next = new Set(selected.map((game) => game.id));
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onGames([...next].sort().join(","));
  };

  return (
    <>
      <div className="view-toolbar">
        <label className="team-select">
          Team
          <select
            value={teamId}
            onChange={(e) => onTeam(Number(e.target.value))}
          >
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        </label>
        <button className="button subtle" onClick={onLineups}>
          View team lineups
        </button>
      </div>
      <div className="team-games-layout">
        <section className="panel team-games-panel">
          <h2>Recent games</h2>
          <p className="muted">Select one game or combine several.</p>
          {gameList.error ? (
            <Notice error={gameList.error} retry={gameList.retry} />
          ) : gameList.loading ? (
            <Loading label="Loading team games" />
          ) : !games.length ? (
            <Empty title="No imported games in this date range">
              Change the dates, season, or team to see more games.
            </Empty>
          ) : (
            <>
              <div className="team-game-actions">
                <button
                  className="button subtle"
                  onClick={() =>
                    onGames(
                      games
                        .slice(0, 5)
                        .map((game) => game.id)
                        .sort()
                        .join(","),
                    )
                  }
                >
                  Last {Math.min(5, games.length)}
                </button>
                <button
                  className="button subtle"
                  onClick={() => onGames("")}
                  disabled={!selection.size}
                >
                  All games in range
                </button>
              </div>
              <div
                className="team-game-list"
                role="group"
                aria-label="Select team games"
              >
                {games
                  .filter(
                    (game, index) => index < limit || selection.has(game.id),
                  )
                  .map((game) => (
                    <label className="team-game-row" key={game.id}>
                      <input
                        type="checkbox"
                        checked={selection.has(game.id)}
                        onChange={() => toggleGame(game.id)}
                      />
                      <span>
                        <strong>
                          {game.home ? "vs." : "at"}{" "}
                          {game.opponent.abbreviation}
                        </strong>
                        <time dateTime={game.date}>{game.date}</time>
                      </span>
                      <span
                        className={
                          game.points > game.opp_points ? "positive" : "muted"
                        }
                      >
                        {game.points > game.opp_points ? "W" : "L"}{" "}
                        {game.points}–{game.opp_points}
                      </span>
                    </label>
                  ))}
              </div>
              {games.slice(limit).some((game) => !selection.has(game.id)) && (
                <button
                  className="text-button"
                  onClick={() => setLimit(limit + 10)}
                >
                  Show older games
                </button>
              )}
            </>
          )}
        </section>
        <section className="panel team-games-panel">
          <h2>Team splits</h2>
          <p className="muted" aria-live="polite">
            {selection.size
              ? `${selected.length} selected ${selected.length === 1 ? "game" : "games"} in range`
              : "All games in range"}
            {metrics && ` · ${metrics.games} with data for this period`}
          </p>
          {shooters.size > 0 && (
            <p className="muted" aria-live="polite">
              On court: {selectedNames.join(", ")}
            </p>
          )}
          {analysis.error ? (
            <Notice error={analysis.error} retry={analysis.retry} />
          ) : analysis.loading ? (
            <Loading label="Calculating team splits" />
          ) : (
            analysis.data && (
              <>
                {shooters.size > 5 ? (
                  <Empty title="Select up to five players for team splits">
                    Team splits use minutes when all selected players were on
                    the floor.
                  </Empty>
                ) : lineup.error ? (
                  <Notice error={lineup.error} retry={lineup.retry} />
                ) : lineup.loading ? (
                  <Loading label="Calculating on-court splits" />
                ) : metrics ? (
                  <dl className="team-metrics">
                    {teamMetrics.map((key) => {
                      const value = metrics[key];
                      return (
                        <div key={key}>
                          <dt>{metricLabels[key]}</dt>
                          <dd>
                            {key === "net_rating"
                              ? signed(value)
                              : number(value, key.endsWith("_poss") ? 0 : 1)}
                            {value != null && percentageMetrics.includes(key)
                              ? "%"
                              : ""}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                ) : (
                  <Empty title="No team splits in this selection">
                    {shooters.size
                      ? "The selected players have no shared court time in this game, date, and period selection."
                      : "Choose a game in the current date range or change the game period."}
                  </Empty>
                )}
                {shooting && Object.keys(shooterNames).length > 0 && (
                  <ShotChart
                    shooting={{ ...shooting, shooters: shooterNames }}
                    shooterSelection={{
                      players: shooters,
                      onChange: setShooters,
                    }}
                    teamId={teamId}
                    season={scope.season}
                    title="Team shot chart"
                  />
                )}
              </>
            )
          )}
          {roster.error ? (
            <Notice error={roster.error} retry={roster.retry} />
          ) : (
            roster.data?.some((player) => player.games > 0) && (
              <div className="team-player-links" data-team={teamId}>
                <h3>Player stats</h3>
                <div className="compare-profile-links">
                  {roster.data
                    .filter((player) => player.games > 0)
                    .map((player) => (
                      <button
                        key={player.id}
                        className="button subtle team-color"
                        onClick={() => onProfile(player.id, teamId)}
                      >
                        {player.name}
                      </button>
                    ))}
                </div>
              </div>
            )
          )}
        </section>
      </div>
    </>
  );
}
