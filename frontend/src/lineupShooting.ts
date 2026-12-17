import type { Shooting, Shot, Unit } from "./types";

export type ChartShooting = Pick<Shooting, "shots" | "shooters">;

export function lineupShooting(
  shooting: Shooting,
  players: Unit["players"],
): ChartShooting {
  // All cards are WITHOUT. The server has already filtered the team shots.
  if (!players.length) return shooting;
  const shooters = Object.fromEntries(
    players.map(({ id, name }) => [id, name]),
  );
  // Older API responses also include attempts by teammates outside the unit.
  const shots = shooting.shots.filter(({ player_id }) =>
    Object.hasOwn(shooters, player_id),
  );
  return { shooters, shots };
}

// Basket-relative tenths of a foot, shared with the SVG court.
export const paint = { x: -80, y: -52.5, width: 160, height: 190 };

export const shotAreas = [
  { key: "paint", label: "Paint", stat: "Paint FG%" },
  { key: "midrange", label: "Midrange", stat: "Midrange FG%" },
  { key: "three", label: "Threes", stat: "3PT FG%" },
] as const;
export type ShotArea = (typeof shotAreas)[number]["key"];
export type ShotResult = "All" | "Made" | "Missed";

export function shotsByArea(shots: Shot[]) {
  const areas: Record<ShotArea | "unknown", Shot[]> = {
    paint: [],
    midrange: [],
    three: [],
    unknown: [],
  };
  for (const shot of shots) {
    const { x, y, value } = shot;
    // The recorded point value is authoritative even for unlocated threes.
    if (value === 3) areas.three.push(shot);
    else if (x === null || y === null) areas.unknown.push(shot);
    else if (
      x >= paint.x &&
      x <= paint.x + paint.width &&
      y >= paint.y &&
      y <= paint.y + paint.height
    )
      areas.paint.push(shot);
    else areas.midrange.push(shot);
  }
  return areas;
}

export function fieldGoals(shots: Shot[]) {
  const made = shots.reduce((total, shot) => total + Number(shot.made), 0);
  const attempts = shots.length;
  return { made, attempts, pct: attempts ? (100 * made) / attempts : null };
}

export function chartSelection(
  shots: Shot[],
  selected: ShotArea[],
  result: ShotResult,
) {
  const areas = shotsByArea(shots);
  const chosen = shotAreas.filter(({ key }) => selected.includes(key));
  const sample = chosen.length
    ? chosen.flatMap(({ key }) => areas[key])
    : shots;
  // Result filters change the plot only. Every rate still uses all attempts.
  const matching =
    result === "All"
      ? sample
      : sample.filter((s) => Boolean(s.made) === (result === "Made"));
  const located = matching.filter((s) => s.x !== null && s.y !== null);
  const rates = (chosen.length ? chosen : [shotAreas[2]]).map(
    ({ key, stat }) => ({
      label: stat,
      line: fieldGoals(areas[key]),
    }),
  );
  return {
    located,
    rates,
    overall: fieldGoals(shots),
    sample: fieldGoals(sample),
    missing: matching.length - located.length,
    unknownTwos: areas.unknown.length,
    caption:
      [
        result === "All" ? "" : result,
        chosen.map((area) => area.label).join(" + "),
      ]
        .filter(Boolean)
        .join(" · ") || "All attempts",
  };
}
