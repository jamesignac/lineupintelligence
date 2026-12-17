import { useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Info,
  Search,
  X,
} from "lucide-react";
import { initials, number, signed, useApi, query } from "./api";
import {
  fieldGoals,
  paint,
  chartSelection,
  shotAreas,
  type ShotArea,
  type ShotResult,
  shotsByArea,
  type ChartShooting,
} from "./lineupShooting";
import { defaultMetrics, metricLabels, percentageMetrics } from "./types";
import type {
  Player,
  PlayerDetail,
  ProfileHandler,
  Scope,
  Unit,
} from "./types";

export function Notice({
  error,
  retry,
}: {
  error: string;
  retry?: () => void;
}) {
  return (
    <div className="notice" role="alert">
      <AlertCircle size={18} />
      <span>{error}</span>
      {retry && <button onClick={retry}>Try again</button>}
    </div>
  );
}
export function Loading({ label = "Loading NBA data" }: { label?: string }) {
  return (
    <div className="loading" role="status">
      <span className="loader" />
      {label}…
    </div>
  );
}
export function Empty({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="empty">
      <Info size={22} />
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}

export function Percentile({ value }: { value: number | null | undefined }) {
  if (value == null)
    return (
      <span
        className="rank rank-empty"
        title="Not enough qualifying possessions"
      >
        —
      </span>
    );
  return (
    <span
      className={`rank ${value >= 75 ? "rank-high" : value <= 25 ? "rank-low" : ""}`}
      title={`${value}th percentile; higher is better`}
    >
      {value}
      <span>pct</span>
    </span>
  );
}

export function PlayerAvatar({
  id,
  name,
  season,
  teamId,
  size = "roster",
}: {
  id: number;
  name: string;
  season: string;
  teamId: number;
  size?: "roster" | "small" | "profile";
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [id, season, teamId]);
  const source = `/api/players/${id}/photo/${season}/${teamId}?v=archive-1`;
  const avatar = (
    <span
      className={`player-avatar avatar-${size}`}
      aria-hidden="true"
      title={failed ? `No archived photo for ${name} in ${season}` : undefined}
    >
      {failed ? (
        initials(name)
      ) : (
        <img
          src={source}
          alt=""
          loading={size === "profile" ? "eager" : "lazy"}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
  return size === "profile" && !failed ? (
    <a
      className="profile-photo"
      href={source}
      target="_blank"
      rel="noreferrer"
      aria-label={`View full-size photo of ${name}`}
      title="Open full-size photo"
    >
      {avatar}
    </a>
  ) : (
    avatar
  );
}

export function PlayerPicker({
  roster,
  season,
  teamId,
  selected,
  onChange,
  onProfile,
  loading,
  error,
}: {
  roster: Player[];
  season: string;
  teamId: number;
  selected: number[];
  onChange: (ids: number[]) => void;
  onProfile: ProfileHandler;
  loading: boolean;
  error: string | null;
}) {
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState(true);
  const toggle = (id: number) =>
    onChange(
      selected.includes(id)
        ? selected.filter((p) => p !== id)
        : selected.length < 5
          ? [...selected, id]
          : selected,
    );
  const visible = roster.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()),
  );
  const isCollapsed = collapsed && selected.length >= 2;
  return (
    <section
      className={`picker panel ${isCollapsed ? "is-collapsed" : ""}`}
      aria-label="Lineup player selection"
      data-team={teamId}
    >
      <div className="section-heading">
        <h2>Your lineup</h2>
        <span className="count">{selected.length} / 5</span>
        <button
          className="roster-collapse text-button"
          onClick={() => setCollapsed(!isCollapsed)}
          aria-expanded={!isCollapsed}
        >
          {isCollapsed ? "Edit lineup" : "Hide roster"}
          <ChevronDown size={16} />
        </button>
      </div>
      <p className="muted picker-help">
        Open a player’s card to see their stats. Check the box on the right to
        select 1–5 players.
      </p>
      <div className="roster-content">
        <label className="search-input">
          <Search size={16} />
          <input
            aria-label="Find a teammate"
            placeholder="Find a teammate"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        {loading ? (
          <Loading label="Loading roster" />
        ) : error ? (
          <Notice error={error} />
        ) : !roster.length ? (
          <Empty title="No roster yet">
            There are no imported games for this team and scope.
          </Empty>
        ) : (
          <div className="roster-list">
            {visible.map((p) => {
              const checked = selected.includes(p.id);
              const atLimit = !checked && selected.length === 5;
              return (
                <div className="roster-row" key={p.id}>
                  <button
                    className={`profile-link team-color ${checked ? "team-color-strong" : ""}`}
                    title={`Open ${p.name}'s player card`}
                    aria-label={`Open player card for ${p.name}`}
                    aria-haspopup="dialog"
                    onClick={() => onProfile(p.id, teamId)}
                  >
                    <PlayerAvatar
                      id={p.id}
                      name={p.name}
                      season={season}
                      teamId={teamId}
                    />
                    <span className="roster-name">
                      {p.name}
                      <small>
                        {p.position || "Player"}
                        {p.jersey && ` · #${p.jersey}`}
                      </small>
                    </span>
                  </button>
                  <button
                    className="icon-button roster-select"
                    role="checkbox"
                    aria-checked={checked}
                    aria-label={`Select ${p.name}`}
                    title={
                      atLimit
                        ? "Uncheck a player first"
                        : `${checked ? "Deselect" : "Select"} ${p.name}`
                    }
                    disabled={atLimit}
                    onClick={() => toggle(p.id)}
                  >
                    {checked && (
                      <Check size={21} strokeWidth={3} aria-hidden="true" />
                    )}
                  </button>
                </div>
              );
            })}
            {!visible.length && (
              <p className="muted">No teammates match “{search}”.</p>
            )}
          </div>
        )}
        <div className="picker-footer">
          <span>{roster.length} players in imported games</span>
          <button
            className="text-button"
            onClick={() => onChange([])}
            disabled={!selected.length}
          >
            Clear
          </button>
        </div>
      </div>
    </section>
  );
}

export function Metrics({ unit }: { unit: Unit }) {
  const context = {
    net_rating: "Points per 100 possessions",
    efg: "Shooting efficiency",
    tov_pct: "Turnovers per possession",
    ft_rate: "FTA per 100 FGA",
  };
  const factor = (key: "net_rating" | "efg" | "tov_pct" | "ft_rate") => (
    <div className="metric" key={key}>
      <div className="metric-label">
        {key === "ft_rate" ? "Free throw rate" : metricLabels[key]}
        <Percentile value={unit.percentiles[key]} />
      </div>
      <strong
        className={
          key === "net_rating"
            ? (unit.net_rating ?? 0) >= 0
              ? "positive"
              : "negative"
            : ""
        }
      >
        {key === "net_rating" ? signed(unit[key]) : number(unit[key])}
        {percentageMetrics.includes(key) && unit[key] !== null && (
          <span>%</span>
        )}
      </strong>
      <span className="metric-context">{context[key]}</span>
    </div>
  );
  return (
    <div className="metrics-strip six-factors" aria-label="Six lineup factors">
      {factor("net_rating")}
      {factor("efg")}
      {factor("tov_pct")}
      <div className="metric metric-rebounds">
        <div className="metric-label">Rebounding</div>
        <div className="rebound-values">
          {(["orb_pct", "drb_pct"] as const).map((key) => (
            <div key={key}>
              <strong>
                {number(unit[key])}
                {unit[key] !== null && <span>%</span>}
              </strong>
              <span className="metric-context">
                {metricLabels[key]} <Percentile value={unit.percentiles[key]} />
              </span>
            </div>
          ))}
        </div>
      </div>
      {factor("ft_rate")}
      <div className="metric metric-pace">
        <div className="metric-label">Pace & possession volume</div>
        <strong>
          {number(unit.pace)} <span>pace</span>
        </strong>
        <span className="metric-context">
          Per 48 minutes · {number(unit.off_poss, 0)} off. /{" "}
          {number(unit.def_poss, 0)} def. poss.
        </span>
      </div>
    </div>
  );
}

function ShotRate({
  label,
  line,
}: {
  label: string;
  line: ReturnType<typeof fieldGoals>;
}) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <strong>{line.pct === null ? "—" : `${number(line.pct)}%`}</strong>
        <span>
          {number(line.made, 0)} / {number(line.attempts, 0)}
        </span>
      </dd>
    </div>
  );
}

// Stepped arcade O and X, centered on the recorded court coordinates.
const shotMarks = {
  made: "M-2 -5H2V-4H4V-2H5V2H4V4H2V5H-2V4H-4V2H-5V-2H-4V-4H-2Z M-1.5 -2.5H1.5V-1.5H2.5V1.5H1.5V2.5H-1.5V1.5H-2.5V-1.5H-1.5Z",
  missed:
    "M-5 -5H-2V-3H-1V-2H1V-3H2V-5H5V-2H3V-1H2V1H3V2H5V5H2V3H1V2H-1V3H-2V5H-5V2H-3V1H-2V-1H-3V-2H-5Z",
};

export function ShotChart({
  shooting,
  title = "Shot distribution",
  compact = false,
  teamId,
  season,
  shooterSelection,
}: {
  shooting: ChartShooting;
  title?: string;
  compact?: boolean;
  teamId?: number;
  season?: string;
  shooterSelection?: {
    players: Set<number>;
    onChange: (players: Set<number>) => void;
  };
}) {
  const clipId = useId();
  const [result, setResult] = useState<ShotResult>("All");
  const [selectedAreas, setSelectedAreas] = useState<ShotArea[]>([]);
  const [density, setDensity] = useState(false);
  const [fullCourt, setFullCourt] = useState(false);
  const [localShooters, setLocalShooters] = useState<Set<number>>(
    () => new Set(),
  );
  const focusedShooters = shooterSelection?.players ?? localShooters;
  const setFocusedShooters = shooterSelection?.onChange ?? setLocalShooters;
  const shooters = Object.entries(shooting.shooters ?? {}).sort((a, b) =>
    a[1].localeCompare(b[1]),
  );
  const focused = shooters.filter(([id]) => focusedShooters.has(Number(id)));
  const focusLabel =
    focused.length === 1
      ? focused[0][1]
      : focused.length > 1
        ? `${focused.length} selected shooters`
        : "";
  const activeShots = focusLabel
    ? shooting.shots.filter((s) => focusedShooters.has(s.player_id))
    : shooting.shots;
  const {
    located: shots,
    rates,
    overall,
    sample,
    missing,
    unknownTwos,
    caption,
  } = chartSelection(activeShots, selectedAreas, result);
  const { made, attempts } = sample;
  const upperBound = fullCourt ? 887.5 : 417.5;
  const visibleShots = shots.filter(
    (s) => s.x! >= -250 && s.x! <= 250 && s.y! >= -52.5 && s.y! <= upperBound,
  );
  const beyondHalf = shots.filter(
    (s) => s.y! > 417.5 && s.y! <= 887.5 && Math.abs(s.x!) <= 250,
  ).length;
  const invalidBounds = shots.filter(
    (s) => s.x! < -250 || s.x! > 250 || s.y! < -52.5 || s.y! > 887.5,
  ).length;
  const bins = new Map<
    string,
    { x: number; y: number; n: number; made: number }
  >();
  if (density)
    visibleShots.forEach((s) => {
      const x = Math.max(-250, Math.min(250, Math.round(s.x! / 20) * 20)),
        y = Math.max(-52.5, Math.min(upperBound, Math.round(s.y! / 20) * 20)),
        key = `${x}:${y}`;
      const b = bins.get(key) || { x, y, n: 0, made: 0 };
      b.n++;
      b.made += Number(s.made);
      bins.set(key, b);
    });
  const max = Math.max(1, ...Array.from(bins.values()).map((b) => b.n));
  return (
    <section className={`shot-panel ${compact ? "compact" : ""}`}>
      <div className="section-heading">
        <div>
          <h2>{title}</h2>
          {focusLabel && <p className="muted">{focusLabel}</p>}
        </div>
        <div className="segmented" aria-label="Shot display">
          <button
            className={density ? "active" : ""}
            aria-pressed={density}
            onClick={() => setDensity(true)}
          >
            Density
          </button>
          <button
            className={!density ? "active" : ""}
            aria-pressed={!density}
            onClick={() => setDensity(false)}
          >
            Shots
          </button>
        </div>
      </div>
      <dl className="shot-rates" aria-live="polite">
        <ShotRate
          label={selectedAreas.length ? "Overall FG%" : "FG%"}
          line={overall}
        />
        {rates.map(({ label, line }) => (
          <ShotRate key={label} label={label} line={line} />
        ))}
      </dl>
      {shooters.length > 0 && (
        <div className="shooter-controls">
          <div
            className="lineup-player-cards shooter-cards"
            role="group"
            aria-label="Shooter cards"
            data-team={teamId}
          >
            {shooters.map(([id, name]) => {
              const playerId = Number(id);
              return (
                <button
                  className="table-player team-color shooter-card"
                  key={id}
                  aria-pressed={focusedShooters.has(playerId)}
                  aria-label={`Shots by ${name}`}
                  onClick={() => {
                    const next = new Set(focusedShooters);
                    if (next.has(playerId)) next.delete(playerId);
                    else next.add(playerId);
                    setFocusedShooters(next);
                  }}
                >
                  {teamId && season && (
                    <PlayerAvatar
                      id={playerId}
                      name={name}
                      season={season}
                      teamId={teamId}
                      size="small"
                    />
                  )}
                  <span>{name}</span>
                </button>
              );
            })}
          </div>
          {focusLabel && (
            <button
              className="text-button"
              onClick={() => setFocusedShooters(new Set())}
            >
              Reset shooters
            </button>
          )}
        </div>
      )}
      <div className="shot-filters">
        <div className="segmented" role="group" aria-label="Shot result">
          <span>Result</span>
          {(["All", "Made", "Missed"] as const).map((choice) => (
            <button
              key={choice}
              aria-pressed={result === choice}
              className={result === choice ? "active" : ""}
              onClick={() => setResult(choice)}
            >
              {choice}
            </button>
          ))}
        </div>
        <div className="segmented" role="group" aria-label="Shot areas">
          <span>Area</span>
          <button
            aria-pressed={!selectedAreas.length}
            className={!selectedAreas.length ? "active" : ""}
            onClick={() => setSelectedAreas([])}
          >
            All
          </button>
          {shotAreas.map(({ key, label }) => {
            const selected = selectedAreas.includes(key);
            return (
              <button
                key={key}
                aria-pressed={selected}
                className={selected ? "active" : ""}
                onClick={() =>
                  setSelectedAreas(
                    selected
                      ? selectedAreas.filter((area) => area !== key)
                      : [...selectedAreas, key],
                  )
                }
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
      <div className="court-wrap">
        <svg
          viewBox={fullCourt ? "-270 -70 540 1035" : "-270 -70 540 565"}
          className="court"
          role="img"
          aria-label={`NBA ${fullCourt ? "full" : "half"} court showing ${visibleShots.length} of ${shots.length} located attempts. ${caption}. ${made} of ${attempts} attempts made${focusLabel ? ` for ${focusLabel}` : ""}.`}
        >
          <defs>
            <clipPath id={clipId}>
              <rect
                x="-250"
                y="-52.5"
                width="500"
                height={fullCourt ? 940 : 470}
              />
            </clipPath>
          </defs>
          <g className="court-lines">
            <rect
              x="-250"
              y="-52.5"
              width="500"
              height={fullCourt ? 940 : 470}
            />
            <path d="M-220 -52.5V92.5 A237.5 237.5 0 0 0 220 92.5V-52.5" />
            <rect {...paint} />
            <path d="M-60 137.5a60 60 0 0 0 120 0 M-60 137.5a60 60 0 0 1 120 0" />
            <path d="M-40 0a40 40 0 0 0 80 0 M-30 -12.5h60" />
            <circle r="7.5" />
            {fullCourt ? (
              <>
                <path d="M-250 417.5H250" />
                <circle cx="0" cy="417.5" r="60" />
                <g transform="translate(0 835) scale(1 -1)">
                  <path d="M-220 -52.5V92.5 A237.5 237.5 0 0 0 220 92.5V-52.5" />
                  <rect {...paint} />
                  <path d="M-60 137.5a60 60 0 0 0 120 0 M-60 137.5a60 60 0 0 1 120 0 M-40 0a40 40 0 0 0 80 0 M-30 -12.5h60" />
                  <circle r="7.5" />
                </g>
              </>
            ) : (
              <path d="M-60 417.5a60 60 0 0 1 120 0" />
            )}
          </g>
          <g className="shot-points" clipPath={`url(#${clipId})`}>
            {density
              ? Array.from(bins.entries()).map(([key, b]) => (
                  <circle
                    key={key}
                    cx={b.x}
                    cy={b.y}
                    r={4 + 11 * Math.sqrt(b.n / max)}
                    className={b.made / b.n >= 0.45 ? "made" : "missed"}
                    opacity={0.28 + 0.58 * Math.sqrt(b.n / max)}
                  >
                    <title>
                      {b.made}/{b.n} made
                    </title>
                  </circle>
                ))
              : visibleShots.map((s) => (
                  <path
                    key={s.id}
                    transform={`translate(${s.x} ${s.y}) scale(${fullCourt ? 1.5 : 1})`}
                    d={s.made ? shotMarks.made : shotMarks.missed}
                    className={s.made ? "made" : "missed"}
                  >
                    <title>{s.description}</title>
                  </path>
                ))}
          </g>
          <text
            x="0"
            y={fullCourt ? 935 : 463}
            textAnchor="middle"
            className="court-caption"
          >
            {caption.toUpperCase()}
            {density && " · SIZE = ATTEMPTS"}
          </text>
        </svg>
      </div>
      <div className="chart-range">
        <p className="chart-note" aria-live="polite">
          {visibleShots.length.toLocaleString()} of{" "}
          {shots.length.toLocaleString()} located attempts in view.
          {density
            ? " Density groups nearby attempts."
            : " Each mark is one attempt."}
        </p>
        {(beyondHalf > 0 || fullCourt) && (
          <button
            className="button subtle"
            onClick={() => setFullCourt(!fullCourt)}
          >
            {fullCourt
              ? "Show half court"
              : `Show full court (${beyondHalf} long-range)`}
          </button>
        )}
      </div>
      {invalidBounds > 0 && (
        <p className="chart-note">
          {invalidBounds} supplied coordinates fall outside NBA court bounds and
          remain in the shooting totals.
        </p>
      )}
      <div className="chart-footer">
        <div className="chart-legend">
          {(["made", "missed"] as const).map((outcome) => (
            <span key={outcome}>
              <svg
                viewBox="-6 -6 12 12"
                width="15"
                height="15"
                className={outcome}
                aria-hidden="true"
              >
                {density ? <circle r="5" /> : <path d={shotMarks[outcome]} />}
              </svg>
              {density && result === "All"
                ? outcome === "made"
                  ? "45%+ FG"
                  : "Below 45%"
                : outcome === "made"
                  ? "Made"
                  : "Missed"}
            </span>
          ))}
        </div>
      </div>
      {missing > 0 && (
        <p className="chart-note">
          {missing} attempts have no location and are included in totals.
        </p>
      )}
      {selectedAreas.some((key) => key !== "three") && unknownTwos > 0 && (
        <p className="chart-note">
          Two-pointers without a location count toward overall FG% only.
        </p>
      )}
      {!!attempts && !shots.length && !missing && (
        <p className="chart-note">
          No {result.toLowerCase()} shots in this selection.
        </p>
      )}
      {!attempts && (
        <p className="chart-note">
          {selectedAreas.length
            ? selectedAreas.length === 1
              ? "No attempts in this area."
              : "No attempts in these areas."
            : focusLabel
              ? "No attempts from the selected shooters."
              : "No shots in this selection."}
        </p>
      )}
    </section>
  );
}

export function ShootingSplits({
  shooting,
  unit,
}: {
  shooting: ChartShooting;
  unit?: Unit;
}) {
  const areas = shotsByArea(shooting.shots);
  const splits = [
    ...shotAreas,
    { key: "unknown", label: "No location" } as const,
  ]
    .filter(({ key }) => areas[key].length)
    .map(({ key, label }) => ({ name: label, ...fieldGoals(areas[key]) }));
  return (
    <section className="shooting-splits">
      <h2>A closer look</h2>
      <p className="muted">
        Shooting by area ·{" "}
        {unit?.player_ids.length === 0
          ? "All team shooters"
          : "All WITH players"}
      </p>
      <div className="split-table">
        <div className="split-head">
          <span>Shot area</span>
          <span>FG</span>
          <span>FG%</span>
        </div>
        {splits.map((z) => (
          <div className="split-row" key={z.name}>
            <span>{z.name}</span>
            <span>
              {z.made}/{z.attempts}
            </span>
            <strong>{number(z.pct)}%</strong>
          </div>
        ))}
      </div>
      {unit && (
        <>
          <h3>Possession details</h3>
          <dl className="detail-list">
            <div>
              <dt>Turnover rate</dt>
              <dd>{number(unit.tov_pct)}%</dd>
            </div>
            <div>
              <dt>Offensive rebound rate</dt>
              <dd>{number(unit.orb_pct)}%</dd>
            </div>
            <div>
              <dt>FTA per 100 FGA</dt>
              <dd>{number(unit.ft_rate)}</dd>
            </div>
            <div>
              <dt>Points scored / allowed</dt>
              <dd>
                {number(unit.points, 0)} / {number(unit.opp_points, 0)}
              </dd>
            </div>
          </dl>
        </>
      )}
      <div className="method-note">
        <Info size={16} />
        <p>
          Team stats include every lineup matching these settings. Shots are
          from WITH players, or the full team when all cards are set to WITHOUT.
        </p>
      </div>
    </section>
  );
}

export function LineupTable({
  units,
  season,
  onChoose,
  onProfile,
  sort = "minutes",
  direction = "desc",
  onSort,
}: {
  units: Unit[];
  season: string;
  onChoose: (u: Unit) => void;
  onProfile: ProfileHandler;
  sort?: string;
  direction?: string;
  onSort?: (key: string) => void;
}) {
  const columns = ["minutes", ...defaultMetrics];
  return (
    <div className="table-scroll">
      <table className="lineup-table">
        <thead>
          <tr>
            <th scope="col">Lineup</th>
            {columns.map((key) => (
              <th scope="col" key={key}>
                {onSort ? (
                  <button onClick={() => onSort(key)}>
                    {metricLabels[key]}
                    {sort === key ? (
                      direction === "desc" ? (
                        <ArrowDown size={12} />
                      ) : (
                        <ArrowUp size={12} />
                      )
                    ) : null}
                  </button>
                ) : (
                  metricLabels[key]
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {units.map((u) => (
            <tr key={u.key}>
              <td>
                <div className="table-lineup" data-team={u.team_id}>
                  <button
                    className="team-token team-color team-color-strong"
                    onClick={() => onChoose(u)}
                    title="Analyze this lineup"
                  >
                    {u.team.abbreviation}
                  </button>
                  <div className="lineup-names">
                    <div className="lineup-player-cards">
                      {u.players.map((p) => (
                        <button
                          className="table-player team-color"
                          key={p.id}
                          onClick={() => onProfile(p.id, u.team_id)}
                        >
                          <PlayerAvatar
                            id={p.id}
                            name={p.name}
                            season={season}
                            teamId={u.team_id}
                            size="small"
                          />
                          <span>{p.name}</span>
                        </button>
                      ))}
                    </div>
                    <button
                      className="analyze-link"
                      onClick={() => onChoose(u)}
                    >
                      Explore unit <ArrowUpRight size={12} />
                    </button>
                  </div>
                </div>
              </td>
              {columns.map((key) => (
                <td
                  key={key}
                  className={
                    key === "net_rating"
                      ? (u.net_rating || 0) >= 0
                        ? "positive"
                        : "negative"
                      : ""
                  }
                >
                  {key === "net_rating"
                    ? signed(u.net_rating)
                    : number(
                        u[key as keyof Unit] as number | null,
                        key === "off_poss" ? 0 : 1,
                      )}
                  {percentageMetrics.includes(key) &&
                  u[key as keyof Unit] !== null
                    ? "%"
                    : ""}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pager({
  page,
  total,
  limit,
  onChange,
}: {
  page: number;
  total: number;
  limit: number;
  onChange: (p: number) => void;
}) {
  return (
    <div className="pagination">
      <span>
        {total
          ? `${(page - 1) * limit + 1}–${Math.min(page * limit, total)} of ${total.toLocaleString()} lineups`
          : "No qualifying lineups"}
      </span>
      <div>
        <button
          className="icon-button"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          <ChevronLeft size={18} />
        </button>
        <span>
          {page} / {Math.max(1, Math.ceil(total / limit))}
        </span>
        <button
          className="icon-button"
          aria-label="Next page"
          disabled={page * limit >= total}
          onClick={() => onChange(page + 1)}
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}

export function ExportButton({ units }: { units: Unit[] }) {
  const download = () => {
    const rows = [
      [
        "Team",
        "Players",
        "Minutes",
        "Off possessions",
        "Def possessions",
        "Off rating",
        "Def rating",
        "Net rating",
        "eFG%",
        "TOV%",
        "ORB%",
        "DRB%",
        "FTA per 100 FGA",
        "Pace",
      ],
      ...units.map((u) => [
        u.team.abbreviation,
        u.players.map((p) => p.name).join(" / "),
        u.minutes,
        u.off_poss,
        u.def_poss,
        u.off_rating,
        u.def_rating,
        u.net_rating,
        u.efg,
        u.tov_pct,
        u.orb_pct,
        u.drb_pct,
        u.ft_rate,
        u.pace,
      ]),
    ];
    const csv = rows
      .map((r) =>
        r.map((v) => `"${String(v ?? "").replaceAll('"', '""')}"`).join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "lineup-intelligence.csv";
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <button
      className="button subtle"
      disabled={!units.length}
      onClick={download}
    >
      <Download size={15} />
      Export page
    </button>
  );
}

export function PlayerCard({
  id,
  scope,
  teamId,
  onClose,
}: {
  id: number;
  scope: Scope;
  teamId: number;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const data = useApi<PlayerDetail>(
    `/api/players/${id}?${query(scope, { team_id: teamId })}`,
  );
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="player-dialog"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-label="Player card"
    >
      <div className="dialog-inner">
        <button
          className="icon-button close-dialog"
          onClick={onClose}
          aria-label="Close player card"
        >
          <X size={20} />
        </button>
        {data.loading ? (
          <Loading label="Loading player" />
        ) : data.error ? (
          <Notice error={data.error} retry={data.retry} />
        ) : (
          data.data && (
            <>
              <div className="profile-header">
                <PlayerAvatar
                  id={data.data.id}
                  name={data.data.name}
                  season={scope.season}
                  teamId={teamId}
                  size="profile"
                />
                <div>
                  <h2>{data.data.name}</h2>
                  <p>
                    {data.data.teams.map((t) => t.abbreviation).join(" / ")}{" "}
                    <span className="divider-dot">·</span>{" "}
                    {data.data.position || "NBA player"}
                    {data.data.jersey && ` · #${data.data.jersey}`}
                  </p>
                </div>
              </div>
              <p className="profile-scope">
                {scope.season} {scope.season_type.toLowerCase()} ·{" "}
                {data.data.stats.games} imported games. Box score averages use
                full games in the current selection. The chart also applies the
                period filter.
              </p>
              <dl className="profile-stats">
                {[
                  ["PPG", data.data.stats.ppg],
                  ["RPG", data.data.stats.rpg],
                  ["APG", data.data.stats.apg],
                  ["MPG", data.data.stats.mpg],
                  ["FG%", data.data.stats.fg_pct],
                  ["3P%", data.data.stats.three_pct],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>
                      {number(value as number | null)}
                      {value != null && String(label).endsWith("%") ? "%" : ""}
                    </dd>
                  </div>
                ))}
              </dl>
              <ShotChart
                shooting={data.data.shooting}
                compact
                title="Player shot chart"
              />
            </>
          )
        )}
      </div>
    </dialog>
  );
}
