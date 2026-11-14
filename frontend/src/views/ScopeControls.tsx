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
          <select
            value={scope.season}
            onChange={(e) => onChange({ ...scope, season: e.target.value })}
          >
            {seasons.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Season type
          <select
            value={scope.season_type}
            onChange={(e) =>
              onChange({ ...scope, season_type: e.target.value })
            }
          >
            <option>Regular Season</option>
            <option>Playoffs</option>
          </select>
        </label>
        <label>
          Game period
          <select
            value={scope.period}
            onChange={(e) =>
              onChange({ ...scope, period: Number(e.target.value) })
            }
          >
            <option value={0}>Full game</option>
            {[1, 2, 3, 4].map((n) => (
              <option value={n} key={n}>
                Quarter {n}
              </option>
            ))}
            <option value={5}>Overtime</option>
          </select>
        </label>
      </div>
      <button
        className={`button subtle date-toggle ${dates ? "is-selected" : ""}`}
        onClick={() => setDates(!dates)}
        aria-expanded={dates}
      >
        <SlidersHorizontal size={15} />
        Date range
        <ChevronDown size={14} />
      </button>
      {dates && (
        <div className="date-fields">
          <label>
            From
            <input
              type="date"
              value={scope.from_date}
              max={scope.to_date || undefined}
              onChange={(e) =>
                onChange({ ...scope, from_date: e.target.value })
              }
            />
          </label>
          <label>
            Through
            <input
              type="date"
              value={scope.to_date}
              min={scope.from_date || undefined}
              onChange={(e) => onChange({ ...scope, to_date: e.target.value })}
            />
          </label>
          <button
            className="text-button"
            onClick={() => onChange({ ...scope, from_date: "", to_date: "" })}
          >
            Reset dates
          </button>
        </div>
      )}
    </div>
  );
}
