import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { parseReport, type ModelName, type Report } from "./data";

function startingIndex(report: Report) {
  const requested = new URLSearchParams(location.search).get("event");
  if (requested === null) return Math.max(0, report.frames.length - 1);
  const found = report.frames.findIndex(
    (frame) => frame.event_index >= Number(requested),
  );
  return found < 0 ? Math.max(0, report.frames.length - 1) : found;
}

export function useReplay() {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [selected, setSelected] = useState<ModelName>(() => {
    const model = new URLSearchParams(location.search).get("model");
    return model === "optimistic" || model === "pessimistic"
      ? model
      : "realistic";
  });
  const [view, setView] = useState(() =>
    new URLSearchParams(location.search).get("view") === "methodology"
      ? "methodology"
      : "replay",
  );
  const [light, setLight] = useState(false);
  const upload = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const frame = report?.frames[index];

  function accept(value: unknown) {
    const next = parseReport(value);
    setReport(next);
    setIndex(startingIndex(next));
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
      if (current === request.current) accept(value);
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
  }, [light]);
  useEffect(() => {
    if (!playing || !report) return;
    const timer = window.setInterval(() => {
      setIndex((current) => {
        if (current >= report.frames.length - 1) {
          setPlaying(false);
          return current;
        }
        return current + 1;
      });
    }, 160 / speed);
    return () => window.clearInterval(timer);
  }, [playing, speed, report]);
  useEffect(() => {
    if (!frame) return;
    const params = new URLSearchParams({
      model: selected,
      event: String(frame.event_index),
      view,
    });
    history.replaceState(null, "", `${location.pathname}?${params}`);
  }, [frame, selected, view]);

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
      if (current === request.current) accept(value);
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
