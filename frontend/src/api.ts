import { createContext, useContext, useEffect, useState } from "react";
import type { Scope } from "./types";

export function query(
  scope: Scope,
  extra: Record<string, string | number | undefined> = {},
) {
  const params = new URLSearchParams();
  Object.entries({ ...scope, ...extra }).forEach(([key, value]) => {
    if (value !== "" && value !== undefined) params.set(key, String(value));
  });
  return params.toString();
}

export const Refreshing = createContext(false);

export function useApi<T>(path: string | null) {
  const refreshing = useContext(Refreshing);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{
    key: string | null;
    data: T | null;
    error: string | null;
    loading: boolean;
  }>({ key: null, data: null, error: null, loading: false });
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    setState((previous) => ({
      key: path,
      data: previous.key === path ? previous.data : null,
      error: null,
      loading: true,
    }));
    fetch(path, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(
            typeof body.detail === "string"
              ? body.detail
              : `Couldn't load data (${response.status}). Try again.`,
          );
        }
        return response.json() as Promise<T>;
      })
      .then((data) =>
        setState({ key: path, data, error: null, loading: false }),
      )
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({
            key: path,
            data: null,
            error: error.message,
            loading: false,
          });
      });
    return () => controller.abort();
  }, [path, attempt, refreshing]);
  const current =
    state.key === path ? state : { data: null, error: null, loading: !!path };
  return { ...current, retry: () => setAttempt((n) => n + 1) };
}

export function number(value: number | null | undefined, digits = 1) {
  return value == null
    ? "—"
    : value.toLocaleString("en-US", {
        maximumFractionDigits: digits,
        minimumFractionDigits: digits,
      });
}
export function signed(value: number | null | undefined) {
  return value == null ? "—" : `${value > 0 ? "+" : ""}${number(value)}`;
}
export function initials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("");
}
