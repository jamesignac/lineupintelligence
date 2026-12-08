export type View = "experiment" | "viewer" | "compare" | "team";
export type ProfileHandler = (playerId: number, teamId: number) => void;
export interface Scope {
  season: string;
  season_type: string;
  period: number;
  from_date: string;
  to_date: string;
  game_ids: string;
}
export interface TeamGame {
  id: string;
  date: string;
  home: boolean;
  opponent: Team;
  points: number;
  opp_points: number;
}

export interface TeamAnalysis {
  metrics: (Record<string, number | null> & { games: number }) | null;
  shooting: Shooting;
}
export interface Team {
  id: number;
  name: string;
  abbreviation: string;
  city?: string;
  games?: number;
}
export interface Player {
  id: number;
  name: string;
  position: string;
  jersey: string;
  seconds: number;
  games: number;
}
export interface Unit {
  key: string;
  team_id: number;
  team: Team;
  player_ids: number[];
  players: { id: number; name: string }[];
  minutes: number;
  games: number;
  off_poss: number;
  def_poss: number;
  points: number;
  opp_points: number;
  off_rating: number | null;
  def_rating: number | null;
  net_rating: number | null;
  efg: number | null;
  fg_pct: number | null;
  three_pct: number | null;
  tov_pct: number | null;
  orb_pct: number | null;
  drb_pct: number | null;
  ft_rate: number | null;
  pace: number | null;
  fga: number;
  fgm: number;
  three_m: number;
  three_a: number;
  qualified: boolean;
  peer_count: number;
  percentiles: Record<string, number | null>;
}
export interface Shot {
  id: string;
  game_id: string;
  player_id: number;
  period: number;
  made: boolean;
  value: number;
  x: number | null;
  y: number | null;
  description: string;
}
export interface Shooting {
  shooters?: Record<number, string>;
  shots: Shot[];
  zones: { name: string; attempts: number; made: number; pct: number }[];
  attempts: number;
  made: number;
  missing_locations: number;
  located_attempts: number;
  beyond_half_court: number;
}
export interface Analysis {
  unit: Unit | null;
  shooting: Shooting;
  related: Unit[];
  peer_count: number;
}
export interface SeasonCoverage {
  season: string;
  season_type: string;
  games: number;
  expected: number | null;
  from_date: string | null;
  through_date: string | null;
  complete: boolean;
  missing_games: number | null;
  status: "complete" | "not_imported" | "partial";
  shot_attempts: number;
  located_shots: number;
}
export interface Meta {
  league: string;
  seasons: SeasonCoverage[];
  updated: string;
  last_import: {
    status: string;
    started: string;
    finished: string | null;
    imported: number;
    failed: number;
    expected: number;
  } | null;
  schedule: {
    enabled: boolean;
    mode: string;
    hour: number;
    timezone: string;
    history_start: string;
  };
}
export interface PlayerDetail {
  id: number;
  name: string;
  position: string;
  jersey: string;
  teams: Team[];
  stats: {
    games: number;
    ppg: number | null;
    rpg: number | null;
    apg: number | null;
    mpg: number | null;
    fg_pct: number | null;
    three_pct: number | null;
  };
  shooting: Shooting;
}
export interface LineupPage {
  items: Unit[];
  total: number;
  page: number;
  limit: number;
  peer_count: number;
  observed_total: number;
  rank_min_poss: number;
}
export const metricLabels: Record<string, string> = {
  minutes: "Minutes",
  games: "Games",
  off_poss: "Off. possessions",
  def_poss: "Def. possessions",
  off_rating: "Off. rating",
  def_rating: "Def. rating",
  net_rating: "Net rating",
  efg: "eFG%",
  fg_pct: "FG%",
  three_pct: "3P%",
  tov_pct: "TOV%",
  orb_pct: "ORB%",
  drb_pct: "DRB%",
  ft_rate: "FTA per 100 FGA",
  pace: "Pace",
};

export const defaultMetrics = [
  "net_rating",
  "efg",
  "tov_pct",
  "orb_pct",
  "drb_pct",
  "ft_rate",
  "pace",
  "off_poss",
] as const;
export const percentageMetrics = [
  "efg",
  "fg_pct",
  "three_pct",
  "tov_pct",
  "orb_pct",
  "drb_pct",
];
