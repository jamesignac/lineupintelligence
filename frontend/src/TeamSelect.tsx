import type { Team } from "./types";
import { RetroSelect } from "./RetroSelect";

const allTeams: Team = { id: 0, abbreviation: "ALL", name: "All teams" };

export function TeamSelect({
  teams,
  value,
  onChange,
  label = "Team",
  compact = false,
  allowAll = false,
  disableEmpty = false,
}: {
  teams: Team[];
  value: number;
  onChange: (id: number) => void;
  label?: string;
  compact?: boolean;
  allowAll?: boolean;
  disableEmpty?: boolean;
}) {
  const options = [...teams].sort((a, b) => a.name.localeCompare(b.name));
  if (allowAll) options.unshift(allTeams);
  return (
    <RetroSelect
      label={label}
      heading="Select team"
      value={value}
      onChange={onChange}
      alignRight={compact}
      triggerClass={
        compact ? "team-trigger team-color team-color-strong" : "team-trigger"
      }
      menuClass="team-menu"
      options={options.map((team) => ({
        value: team.id,
        label: team.name,
        triggerLabel: compact ? team.abbreviation : undefined,
        shortcut: team.abbreviation,
        prefix: (
          <span data-team={team.id} className="team-code">
            {team.abbreviation}
          </span>
        ),
        disabled: disableEmpty && !team.games,
      }))}
    />
  );
}
