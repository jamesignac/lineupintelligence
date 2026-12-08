import type { Shooting, Unit } from "./types";

export function lineupShooting(
  shooting: Shooting,
  players: Unit["players"],
): Shooting {
  const shooters = Object.fromEntries(
    players.map(({ id, name }) => [id, name]),
  );
  const shots = shooting.shots.filter(({ player_id }) =>
    Object.hasOwn(shooters, player_id),
  );

  // Older API responses also include attempts by teammates outside the unit.
  if (shots.length === shooting.shots.length) return { ...shooting, shooters };

  const counts = new Map<string, { attempts: number; made: number }>();
  let made = 0;
  let missing = 0;
  let beyondHalfCourt = 0;
  for (const shot of shots) {
    const hasLocation = shot.x !== null && shot.y !== null;
    const zone = !hasLocation
      ? "No location"
      : shot.value === 3
        ? "Three-point"
        : Math.hypot(shot.x!, shot.y!) <= 40
          ? "At the rim"
          : "Mid-range";
    const tally = counts.get(zone) ?? { attempts: 0, made: 0 };
    tally.attempts++;
    tally.made += Number(shot.made);
    counts.set(zone, tally);
    made += Number(shot.made);
    missing += Number(!hasLocation);
    beyondHalfCourt += Number(shot.y !== null && shot.y > 417.5);
  }

  return {
    shooters,
    shots,
    zones: Array.from(counts, ([name, tally]) => ({
      name,
      ...tally,
      pct: Number(((100 * tally.made) / tally.attempts).toFixed(1)),
    })),
    attempts: shots.length,
    made,
    missing_locations: missing,
    located_attempts: shots.length - missing,
    beyond_half_court: beyondHalfCourt,
  };
}
