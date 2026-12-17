import { useCallback, useId, useState } from "react";
import { X } from "lucide-react";
import { PlayerAvatar } from "./components";
import type { Player, ProfileHandler } from "./types";
import "./wowy.css";

export function useLineup(initial: number[], off: number[]) {
  const [players, setPlayers] = useState(initial);
  const [without, setWithout] = useState(() =>
    initial.filter((id) => off.includes(id)),
  );
  const select = useCallback((ids: number[]) => {
    setPlayers(ids);
    // Removing a card clears its restriction. New selections start on court.
    setWithout((previous) => previous.filter((id) => ids.includes(id)));
  }, []);
  return { players, without, select, setWithout };
}

export type LineupSelection = ReturnType<typeof useLineup>;

function WowyPill({
  label,
  value,
  onChange,
}: {
  label: string;
  value: "with" | "without";
  onChange: (off: boolean) => void;
}) {
  const name = useId();
  return (
    <div
      className="wowy-pill"
      data-mode={value}
      role="radiogroup"
      aria-label={label}
    >
      {(["with", "without"] as const).map((mode) => (
        <label key={mode}>
          <input
            type="radio"
            name={name}
            value={mode}
            checked={value === mode}
            onChange={() => onChange(mode === "without")}
          />
          <span>{mode === "with" ? "With" : "Without"}</span>
        </label>
      ))}
    </div>
  );
}

export function WowyCards({
  lineup,
  roster,
  teamId,
  season,
  onProfile,
}: {
  lineup: LineupSelection;
  roster: Player[];
  teamId: number;
  season: string;
  onProfile: ProfileHandler;
}) {
  const { players, without, select, setWithout } = lineup;
  return (
    <div className="selected-players" data-team={teamId}>
      {players.map((id) => {
        const player = roster.find((p) => p.id === id);
        if (!player) return null;
        const off = without.includes(id);
        return (
          <div className="selected-chip" key={id}>
            <div className="wowy-player">
              <button
                className="team-color team-color-strong"
                onClick={() => onProfile(id, teamId)}
              >
                <PlayerAvatar
                  id={id}
                  name={player.name}
                  season={season}
                  teamId={teamId}
                />
                {player.name}
              </button>
              <button
                aria-label={`Remove ${player.name}`}
                onClick={() => select(players.filter((p) => p !== id))}
              >
                <X size={18} />
              </button>
            </div>
            <WowyPill
              label={player.name}
              value={off ? "without" : "with"}
              onChange={(exclude) =>
                setWithout(
                  exclude ? [...without, id] : without.filter((p) => p !== id),
                )
              }
            />
          </div>
        );
      })}
    </div>
  );
}
