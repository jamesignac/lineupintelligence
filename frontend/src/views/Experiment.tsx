import { RetroSelect } from "../RetroSelect";
import { TeamSelect } from "../TeamSelect";
import { lineupShooting } from "../lineupShooting";
import { useEffect, useRef } from "react";
import { WowyCards, type LineupSelection } from "../Wowy";
import { Layers3 } from "lucide-react";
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
  Percentile,
  ShotChart,
  ShootingSplits,
} from "../components";

export function Experiment({
  scope,
  teams,
  teamId,
  onTeam,
  lineup,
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
  lineup: LineupSelection;
  onProfile: ProfileHandler;
  minimum: number;
  onMinimum: (n: number) => void;
  onChoose: (u: Unit) => void;
  onTeamGames: () => void;
}) {
  const { players: selected, select: onSelect, without } = lineup;
  const roster = useApi<Player[]>(
    `/api/roster?${query(scope, { team_id: teamId })}`,
  );
  const analysis = useApi<Analysis>(
    selected.length > 0
      ? `/api/analyze?${query(scope, { team_id: teamId, players: selected.join(","), without: without.join(","), min_poss: minimum })}`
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
          <TeamSelect
            teams={teams}
            value={teamId}
            onChange={onTeam}
            disableEmpty
          />
        </label>
        <button className="button subtle" onClick={onTeamGames}>
          View team games
        </button>
        <label className="threshold">
          Percentile minimum
          <RetroSelect
            label="Percentile minimum possessions"
            heading="Percentile minimum"
            value={minimum}
            options={[1, 10, 20, 50, 100, 250].map((value) => ({
              value,
              label: `${value} ${value === 1 ? "possession" : "possessions"}`,
            }))}
            onChange={onMinimum}
            alignRight
          />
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
                  <span aria-live="polite">
                    {selected.length
                      ? `${selected.length - without.length} on · ${without.length} off`
                      : "No players selected"}
                  </span>
                </h2>
                <WowyCards
                  lineup={lineup}
                  roster={roster.data ?? []}
                  teamId={teamId}
                  season={scope.season}
                  onProfile={onProfile}
                />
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
                    ? `Percentiles among ${unit.peer_count.toLocaleString()} qualifying ${selected.length}-player on-court units`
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
                No minutes match these player settings. Switch a card between
                WITH and WITHOUT or broaden the date or period filter.
              </Empty>
            )}
          </section>
          {!!analysis.data?.related.length && (
            <section className="related panel">
              <div className="section-heading">
                <div>
                  <h2>More from this team</h2>
                  <p className="muted">
                    {without.length
                      ? "Five-player lineups matching these WOWY settings"
                      : `Other ${selected.length}-player units`}
                    , ordered by minutes played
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
