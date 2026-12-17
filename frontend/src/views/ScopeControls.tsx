import { RetroSelect } from "../RetroSelect";
import { useState } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import type { Meta, Scope } from "../types";

export function ScopeControls({
  scope,
  onChange,
  meta,
}: {
  scope: Scope;
  onChange: (s: Scope) => void;
  meta: Meta | null;
}) {
  const [dates, setDates] = useState(!!(scope.from_date || scope.to_date));
  const [from, setFrom] = useState(scope.from_date);
  const [through, setThrough] = useState(scope.to_date);
  const selectedGames = scope.game_ids ? scope.game_ids.split(",").length : 0;
  const seasons = Array.from(
    new Set([scope.season, ...(meta?.seasons.map((s) => s.season) || [])]),
  )
    .sort()
    .reverse();
  return (
    <div className="scope-bar">
      <div className="scope-main">
        <div className="league-control">
          <span className="league-mark">NBA</span>
          <span>League</span>
        </div>
        <label>
          Season
          <RetroSelect
            label="Season"
            value={scope.season}
            options={seasons.map((season) => ({
              value: season,
              label: season,
            }))}
            onChange={(season) => onChange({ ...scope, season })}
          />
        </label>
        <label>
          Season type
          <RetroSelect
            label="Season type"
            value={scope.season_type}
            options={["Regular Season", "Playoffs"].map((type) => ({
              value: type,
              label: type,
            }))}
            onChange={(season_type) => onChange({ ...scope, season_type })}
          />
        </label>
        <label>
          Game period
          <RetroSelect
            label="Game period"
            value={scope.period}
            options={[
              "Full game",
              "Quarter 1",
              "Quarter 2",
              "Quarter 3",
              "Quarter 4",
              "Overtime",
            ].map((label, value) => ({ value, label }))}
            onChange={(period) => onChange({ ...scope, period })}
          />
        </label>
      </div>
      <button
        className={`button subtle date-toggle ${dates ? "is-selected" : ""}`}
        onClick={() => setDates(!dates)}
        aria-label="Date range"
        aria-expanded={dates}
      >
        <SlidersHorizontal size={15} />
        {scope.from_date && scope.to_date
          ? `${scope.from_date} to ${scope.to_date}`
          : scope.from_date
            ? `From ${scope.from_date}`
            : scope.to_date
              ? `Through ${scope.to_date}`
              : "Date range"}
        <ChevronDown size={14} />
      </button>
      {dates && (
        <form
          className="date-fields"
          onSubmit={(e) => {
            e.preventDefault();
            if (!from || !through || from <= through)
              onChange({ ...scope, from_date: from, to_date: through });
          }}
        >
          <label>
            From
            <input
              type="date"
              value={from}
              max={through || undefined}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            Through
            <input
              type="date"
              value={through}
              min={from || undefined}
              onChange={(e) => setThrough(e.target.value)}
            />
          </label>
          <button className="button subtle" type="submit">
            Apply dates
          </button>
          <button
            className="text-button"
            type="button"
            onClick={() => {
              setFrom("");
              setThrough("");
              onChange({ ...scope, from_date: "", to_date: "" });
            }}
          >
            Reset dates
          </button>
        </form>
      )}
      {selectedGames > 0 && (
        <div className="game-scope">
          <span>
            {selectedGames} selected {selectedGames === 1 ? "game" : "games"}
          </span>
          <button
            className="text-button"
            onClick={() => onChange({ ...scope, game_ids: "" })}
          >
            Clear game selection
          </button>
        </div>
      )}
    </div>
  );
}
