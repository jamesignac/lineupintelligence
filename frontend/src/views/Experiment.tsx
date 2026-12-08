import { lineupShooting } from "../lineupShooting";
import { useEffect, useRef } from "react";
import { Layers3, X } from "lucide-react";
import { query, number, useApi } from "../api";
import type {
  Analysis,
  Player,
  ProfileHandler,
  Scope,
  Team,
  Unit,
} from "../types";
import {
  Empty,
  LineupTable,
  Loading,
  Metrics,
  Notice,
  PlayerPicker,
  PlayerAvatar,
  Percentile,
  ShotChart,
  ShootingSplits,
} from "../components";

export function Experiment({
  scope,
  teams,
  teamId,
  onTeam,
  selected,
  onSelect,
  onProfile,
  minimum,
  onMinimum,
  onChoose,
  onTeamGames,
}: {
  scope: Scope;
  teams: Team[];
  teamId: number;
  onTeam: (t: number) => void;
  selected: number[];
  onSelect: (p: number[]) => void;
  onProfile: ProfileHandler;
  minimum: number;
  onMinimum: (n: number) => void;
  onChoose: (u: Unit) => void;
  onTeamGames: () => void;
}) {
  const roster = useApi<Player[]>(
    `/api/roster?${query(scope, { team_id: teamId })}`,
  );
  const analysis = useApi<Analysis>(
    selected.length > 0
      ? `/api/analyze?${query(scope, { team_id: teamId, players: selected.join(","), min_poss: minimum })}`
      : null,
  );
  const previousRoster = useRef("");
  useEffect(() => {
    const key = `${scope.season}:${scope.season_type}:${teamId}`;
    if (roster.data?.length && previousRoster.current !== key) {
      previousRoster.current = key;
      if (!selected.length) onSelect(roster.data.slice(0, 3).map((p) => p.id));
    }
  }, [
    roster.data,
    scope.season,
    scope.season_type,
    teamId,
    selected.length,
    onSelect,
  ]);
  const names = selected
    .map((id) => roster.data?.find((p) => p.id === id))
    .filter((p): p is Player => !!p);
  const unit = analysis.data?.unit;
  const shooting =
    unit && analysis.data
      ? lineupShooting(analysis.data.shooting, unit.players)
      : null;
  return (
    <>
      <div className="view-toolbar">
        <label className="team-select">
          Team
          <select
            value={teamId}
            onChange={(e) => onTeam(Number(e.target.value))}
          >
            {teams.map((t) => (
              <option key={t.id} value={t.id} disabled={!t.games}>
                {t.name}
                {!t.games ? " · no data" : ""}
              </option>
            ))}
          </select>
        </label>
        <button className="button subtle" onClick={onTeamGames}>
          View team games
        </button>
        <label className="threshold">
          Percentile minimum
          <select
            aria-label="Percentile minimum possessions"
            value={minimum}
            onChange={(e) => onMinimum(Number(e.target.value))}
          >
            {[1, 10, 20, 50, 100, 250].map((n) => (
              <option key={n} value={n}>
                {n} possessions
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="experiment-layout">
        <PlayerPicker
          roster={roster.data || []}
          season={scope.season}
          teamId={teamId}
          selected={selected}
          onChange={onSelect}
          onProfile={onProfile}
          loading={roster.loading}
          error={roster.error}
        />
        <div className="experiment-results">
          <section className="analysis-panel panel">
            <div className="analysis-heading">
              <div className="unit-heading">
                <h2>
                  {teams.find((t) => t.id === teamId)?.abbreviation || "NBA"}{" "}
                  <span>{selected.length}-player unit</span>
                </h2>
                <div className="selected-players" data-team={teamId}>
                  {names.map((p) => (
                    <span className="selected-chip" key={p.id}>
                      <button
                        className="team-color team-color-strong"
                        onClick={() => onProfile(p.id, teamId)}
                      >
                        <PlayerAvatar
                          id={p.id}
                          name={p.name}
                          season={scope.season}
                          teamId={teamId}
                          size="small"
                        />
                        {p.name}
                      </button>
                      <button
                        className="team-color team-color-strong"
                        aria-label={`Remove ${p.name}`}
                        onClick={() =>
                          onSelect(selected.filter((id) => id !== p.id))
                        }
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
              {unit && (
                <div className="unit-sample">
                  <strong>
                    {number(unit.minutes)} <span>MIN</span>
                  </strong>
                  <span>
                    {number(unit.off_poss, 0)} offensive possessions ·{" "}
                    {unit.games} games
                  </span>
                </div>
              )}
            </div>
            {!selected.length ? (
              <Empty title="Select a player to start">
                Choose one to five players to see how the team performs with
                them on the floor.
              </Empty>
            ) : analysis.loading ? (
              <Loading label="Calculating lineup performance" />
            ) : analysis.error ? (
              <Notice error={analysis.error} retry={analysis.retry} />
            ) : unit && shooting ? (
              <>
                <Metrics unit={unit} />
                <details className="additional-metrics">
                  <summary>Offensive & defensive ratings</summary>
                  <dl>
                    <div>
                      <dt>Off. rating</dt>
                      <dd>
                        {number(unit.off_rating)}{" "}
                        <Percentile value={unit.percentiles.off_rating} />
                      </dd>
                    </div>
                    <div>
                      <dt>Def. rating</dt>
                      <dd>
                        {number(unit.def_rating)}{" "}
                        <Percentile value={unit.percentiles.def_rating} />
                      </dd>
                    </div>
                  </dl>
                </details>
                <div className="sample-note">
                  <span
                    className={
                      unit.qualified ? "status-dot" : "status-dot amber"
                    }
                  />
                  {unit.qualified
                    ? `Percentiles among ${unit.peer_count.toLocaleString()} qualifying ${selected.length}-player units`
                    : `Small sample · percentiles need ${minimum} offensive and defensive possessions`}
                  <span className="desktop-only">
                    {" "}
                    ·{" "}
                    {scope.period === 0
                      ? "Full game"
                      : scope.period === 5
                        ? "Overtime"
                        : `Quarter ${scope.period}`}
                  </span>
                </div>
                <div className="chart-layout">
                  <ShotChart
                    shooting={shooting}
                    teamId={teamId}
                    season={scope.season}
                  />
                  <ShootingSplits shooting={shooting} unit={unit} />
                </div>
              </>
            ) : (
              <Empty title="No lineup minutes in this scope">
                This combination has no observed minutes. Try different players
                or a broader date or period filter.
              </Empty>
            )}
          </section>
          {!!analysis.data?.related.length && (
            <section className="related panel">
              <div className="section-heading">
                <div>
                  <h2>More from this team</h2>
                  <p className="muted">
                    Other {selected.length}-player units, ordered by minutes
                    played
                  </p>
                </div>
                <Layers3 size={18} />
              </div>
              <LineupTable
                season={scope.season}
                units={analysis.data.related.slice(0, 4)}
                onChoose={onChoose}
                onProfile={onProfile}
              />
            </section>
          )}
        </div>
      </div>
    </>
  );
}
