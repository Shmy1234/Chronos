import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { parseReport, type ModelName, type Report } from "./data";
import { mapShortcut } from "./shortcuts";
import {
  buildQueryString,
  readQueryState,
  resolveFrameIndex,
  type ReplaySpeed,
  type ViewName,
} from "./urlState";

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

function parseJsonReport(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      "Invalid JSON report. Choose a generated Chronos JSON file.",
    );
  }
}

export function useReplay() {
  const initial = useRef(readQueryState(location.search)).current;
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia(reducedMotionQuery).matches,
  );
  const [speed, setSpeed] = useState<ReplaySpeed>(initial.speed);
  const [selected, setSelected] = useState<ModelName>(initial.model);
  const [view, setView] = useState<ViewName>(initial.view);
  const [light, setLight] = useState(() => {
    const theme = new URLSearchParams(location.search).get("theme");
    return theme === "dark" || theme === "light"
      ? initial.light
      : window.matchMedia("(prefers-color-scheme: light)").matches;
  });
  const upload = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const frame = report?.frames[index];
  const last = (report?.frames.length ?? 0) - 1;
  const canPlay = !reducedMotion && last > 0;

  function togglePlayback() {
    if (!canPlay || document.hidden) return;
    if (!playing && index === last) setIndex(0);
    setPlaying(!playing);
  }

  function accept(value: unknown, useQueryEvent: boolean) {
    const next = parseReport(value);
    const requested = useQueryEvent
      ? readQueryState(location.search).event
      : null;
    setReport(next);
    setIndex(resolveFrameIndex(next.frames, requested));
    setError("");
    setPlaying(false);
  }

  async function load() {
    const current = ++request.current;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}demo.json`);
      if (!response.ok)
        throw new Error(
          `Sample report could not load (HTTP ${response.status}).`,
        );
      const text = await response.text();
      if (current === request.current) accept(parseJsonReport(text), true);
    } catch (failure) {
      if (current === request.current)
        setError(
          failure instanceof Error
            ? failure.message
            : "Unable to read the report.",
        );
    } finally {
      if (current === request.current) setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    return () => {
      request.current += 1;
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = light ? "light" : "dark";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", light ? "#f3efe7" : "#111821");
  }, [light]);
  useEffect(() => {
    const media = window.matchMedia(reducedMotionQuery);
    function updateMotionPreference() {
      setReducedMotion(media.matches);
      if (media.matches) setPlaying(false);
    }
    media.addEventListener("change", updateMotionPreference);
    return () => media.removeEventListener("change", updateMotionPreference);
  }, []);
  useEffect(() => {
    if (!playing) return;
    function onVisibilityChange() {
      if (document.hidden) setPlaying(false);
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [playing]);
  useEffect(() => {
    if (!playing || !canPlay || view !== "replay" || loading || index >= last) {
      if (playing) setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      if (!document.hidden) setIndex(index + 1);
    }, 160 / speed);
    return () => window.clearTimeout(timer);
  }, [playing, canPlay, view, loading, index, last, speed]);
  useEffect(() => {
    const query = buildQueryString({
      model: selected,
      event: frame?.event_index ?? initial.event,
      view,
      light,
      speed,
    });
    history.replaceState(null, "", `${location.pathname}?${query}`);
  }, [frame, selected, view, light, speed, initial.event]);
  useEffect(() => {
    if (last < 0 || view !== "replay" || loading) return;
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const action = mapShortcut({
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        targetTag: target?.tagName,
        isContentEditable: target?.isContentEditable,
      });
      if (!action) return;
      if (action.type === "toggle-play" && !canPlay) return;
      event.preventDefault();
      if (action.type === "select-model") {
        setSelected(action.model);
      } else if (action.type === "jump") {
        setPlaying(false);
        setIndex(action.target === "start" ? 0 : last);
      } else if (action.type === "step") {
        setPlaying(false);
        setIndex((current) =>
          Math.max(0, Math.min(last, current + action.delta)),
        );
      } else if (!event.repeat) {
        togglePlayback();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [last, view, loading, canPlay, playing, index]);

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const current = ++request.current;
    setPlaying(false);
    setLoading(true);
    setError("");
    try {
      if (file.size > 10_000_000)
        throw new Error("Choose a report smaller than 10 MB.");
      const text = await file.text();
      if (current === request.current) accept(parseJsonReport(text), false);
    } catch (failure) {
      if (current === request.current)
        setError(
          failure instanceof Error ? failure.message : "Invalid JSON report.",
        );
    } finally {
      if (current === request.current) setLoading(false);
      event.target.value = "";
    }
  }

  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "chronos-comparison.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return {
    report,
    error,
    clearError: () => setError(""),
    loading,
    index,
    setIndex,
    playing,
    setPlaying,
    canPlay,
    reducedMotion,
    togglePlayback,
    speed,
    setSpeed,
    selected,
    setSelected,
    view,
    setView,
    light,
    setLight,
    upload,
    frame,
    load,
    importFile,
    download,
  };
}

export type ReplayState = ReturnType<typeof useReplay>;
