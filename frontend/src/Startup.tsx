import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import "./startup.css";

type Running = {
  state: "running";
  season: string;
  season_type: string;
  through: string | null;
  done: number;
  total: number;
};
type Status =
  | Running
  | { state: "ready" | "disabled" | "unavailable" }
  | { state: "partial"; failed: number; season: string };

function detail(status: Running) {
  return status.total
    ? `${status.season_type} · ${status.done} of ${status.total} games checked`
    : `Checking ${status.season_type.toLowerCase()} results`;
}

export function useStartup() {
  const [status, setStatus] = useState<Status | null>(null);
  const [browse, setBrowse] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let disposed = false;
    let timer: number;
    async function check(method: "POST" | "GET") {
      const timeout = window.setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch("/api/startup", {
          method,
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) throw new Error();
        const next: Status = await response.json();
        if (controller.signal.aborted) return;
        setStatus(next);
        if (next.state === "running")
          timer = window.setTimeout(() => check("GET"), 1000);
      } catch {
        if (!disposed) setStatus({ state: "unavailable" });
      } finally {
        window.clearTimeout(timeout);
      }
    }
    check("POST");
    return () => {
      disposed = true;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, []);

  const running = status?.state === "running";
  const message = running
    ? detail(status)
    : status?.state === "unavailable"
      ? "Couldn’t finish the NBA update. Saved data may be out of date."
      : status?.state === "partial"
        ? `Couldn’t update ${status.failed} game${status.failed === 1 ? "" : "s"} in ${status.season}. Only validated results are shown.`
        : null;
  return {
    screen: !status ? (
      <StartupScreen />
    ) : running && !browse ? (
      <StartupScreen status={status} onBrowse={() => setBrowse(true)} />
    ) : null,
    running,
    message,
  };
}

function StartupScreen({
  status,
  onBrowse,
}: {
  status?: Running;
  onBrowse?: () => void;
}) {
  return (
    <main className="startup">
      <section className="startup-ticket">
        <header>
          <span className="brand">
            <span className="brand-symbol" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span>
              Lineup<span className="brand-light">Intelligence</span>
            </span>
          </span>
          <span className="startup-season">
            NBA{status && ` / ${status.season}`}
          </span>
        </header>
        <div className="startup-court" aria-hidden="true">
          <svg
            viewBox="0 0 480 144"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
          >
            <g opacity=".35">
              <path d="M240 0v144M0 41h58v62H0m480 0h-58V41h58" />
              <circle cx="240" cy="72" r="62" />
              <circle cx="58" cy="72" r="31" />
              <circle cx="422" cy="72" r="31" />
              <path d="M112 0q54 72 0 144M368 0q-54 72 0 144" />
            </g>
            <circle cx="244" cy="77" r="42" fill="currentColor" />
            <g className="startup-ball">
              <circle cx="240" cy="72" r="42" fill="var(--accent)" />
              <path d="M198 72h84m-42-42v84m-29-72q35 30 0 60m58-60q-35 30 0 60" />
            </g>
          </svg>
        </div>
        <div className="startup-score">
          <h1>{status?.total ? "Updating lineups" : "Checking scores"}</h1>
          <p role="status">
            {status
              ? status.total
                ? detail(status)
                : status.season_type
              : "Connecting to the workspace"}
          </p>
          <progress
            aria-label="Games checked"
            value={status?.total ? status.done : undefined}
            max={status?.total || 1}
          />
        </div>
        {status?.through && (
          <footer>
            <span>
              Saved through{" "}
              <time dateTime={status.through}>
                {new Date(status.through).toLocaleDateString("en-US", {
                  dateStyle: "medium",
                  timeZone: "UTC",
                })}
              </time>
            </span>
            <button className="button" onClick={onBrowse}>
              Open saved data <ArrowRight size={16} />
            </button>
          </footer>
        )}
      </section>
    </main>
  );
}
