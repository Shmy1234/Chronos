import type { ModelName } from "./data";

export type ViewName = "replay" | "methodology";
export type ThemeName = "dark" | "light";
export type ReplaySpeed = 0.5 | 1 | 2 | 4;

export const VALID_SPEEDS: readonly ReplaySpeed[] = [0.5, 1, 2, 4];

export type QueryState = {
  model: ModelName;
  view: ViewName;
  light: boolean;
  speed: ReplaySpeed;
  event: number | null;
};

export function parseModel(value: string | null): ModelName {
  return value === "optimistic" || value === "pessimistic"
    ? value
    : "realistic";
}

export function parseView(value: string | null): ViewName {
  return value === "methodology" ? "methodology" : "replay";
}

export function parseSpeed(value: string | null): ReplaySpeed {
  const numeric = Number(value);
  return VALID_SPEEDS.includes(numeric as ReplaySpeed)
    ? (numeric as ReplaySpeed)
    : 1;
}

export function parseEvent(value: string | null): number | null {
  if (value === null || value.trim() === "") return null;
  const numeric = Number(value);
  return Number.isSafeInteger(numeric) ? numeric : null;
}

export function readQueryState(search: string): QueryState {
  const params = new URLSearchParams(search);
  return {
    model: parseModel(params.get("model")),
    view: parseView(params.get("view")),
    light: params.get("theme") === "light",
    speed: parseSpeed(params.get("speed")),
    event: parseEvent(params.get("event")),
  };
}

export function resolveFrameIndex(
  frames: readonly { event_index: number }[],
  requestedEvent: number | null,
): number {
  const last = Math.max(0, frames.length - 1);
  if (requestedEvent === null || frames.length === 0) return last;
  if (requestedEvent <= 0) return 0;
  const found = frames.findIndex(
    (frame) => frame.event_index >= requestedEvent,
  );
  return found < 0 ? last : found;
}

export function buildQueryString(state: {
  model: ModelName;
  event: number | null;
  view: ViewName;
  light: boolean;
  speed: ReplaySpeed;
}): string {
  const params = new URLSearchParams({
    model: state.model,
    view: state.view,
    theme: state.light ? "light" : "dark",
    speed: String(state.speed),
  });
  if (state.event !== null) params.set("event", String(state.event));
  return params.toString();
}
