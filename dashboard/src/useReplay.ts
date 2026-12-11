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

export function useReplay() {
  const initial = useRef(readQueryState(location.search)).current;
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<ReplaySpeed>(initial.speed);
  const [selected, setSelected] = useState<ModelName>(initial.model);
  const [view, setView] = useState<ViewName>(initial.view);
  const [light, setLight] = useState(initial.light);
  const upload = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const frame = report?.frames[index];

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
      const value = await response.json();
      if (current === request.current) accept(value, true);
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
    if (!playing || !report) return;
    function onVisibilityChange() {
      if (document.hidden) setPlaying(false);
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    const timer = window.setInterval(() => {
      setIndex((current) => {
        if (current >= report.frames.length - 1) {
          setPlaying(false);
          return current;
        }
        return current + 1;
      });
    }, 160 / speed);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.clearInterval(timer);
    };
  }, [playing, speed, report]);
  useEffect(() => {
    if (!frame) return;
    const query = buildQueryString({
      model: selected,
      event: frame.event_index,
      view,
      light,
      speed,
    });
    history.replaceState(null, "", `${location.pathname}?${query}`);
  }, [frame, selected, view, light, speed]);
  useEffect(() => {
    if (!report || report.frames.length === 0 || view !== "replay") return;
    const last = report.frames.length - 1;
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
      } else {
        setPlaying((current) => {
          if (!current) {
            setIndex((frameIndex) => (frameIndex >= last ? 0 : frameIndex));
          }
          return !current;
        });
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [report, view]);

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const current = ++request.current;
    setPlaying(false);
    setLoading(true);
    try {
      if (file.size > 10_000_000)
        throw new Error("Choose a report smaller than 10 MB.");
      const value = JSON.parse(await file.text());
      if (current === request.current) accept(value, false);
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
    loading,
    index,
    setIndex,
    playing,
    setPlaying,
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
