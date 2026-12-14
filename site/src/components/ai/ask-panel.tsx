"use client";

import { Send } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MotionButton } from "@/components/ui/motion-button";
import type { Citation, RunSummary } from "@/server/runs/types";

interface AskMessage {
  id: string;
  question: string;
  answer: string;
  citations: Citation[];
  mode: string;
}

export function AskPanel({
  runs,
  initialRunId,
  compact = false,
}: {
  runs: RunSummary[];
  initialRunId?: string;
  compact?: boolean;
}) {
  const [selectedRunId, setSelectedRunId] = useState(initialRunId || runs[0]?.id || "seed-7-2000");
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState<AskMessage[]>([]);
  const [usage, setUsage] = useState<{ used: number; limit: number; remaining: number } | null>(null);

  useEffect(() => {
    fetch("/api/ai/ask")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.usage) {
          setUsage(data.usage);
        }
      })
      .catch(() => undefined);
  }, []);

  async function submitQuestion(promptText: string) {
    const trimmed = promptText.trim();
    if (!trimmed) {
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/ai/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ runId: selectedRunId, question: trimmed }),
      });
      const data = await res.json();
      if (data.usage) {
        setUsage(data.usage);
      }
      if (!res.ok) {
        setError(data.error || "Could not answer this question right now.");
        setLoading(false);
        return;
      }
      setMessages((prev) => [
        {
          id: `${Date.now()}`,
          question: trimmed,
          answer: data.answer,
          citations: data.citations || [],
          mode: data.mode || "stub",
        },
        ...prev,
      ]);
      setQuestion("");
    } catch {
      setError("Network error while contacting Chronos copilot.");
    } finally {
      setLoading(false);
    }
  }

  const quickPrompts = [
    "What happened at the first divergence?",
    "What happened at event 500?",
    "Compare optimistic and pessimistic fills at 1000 us",
  ];

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-divider pb-3">
        <div className="min-w-0 max-w-full">
          <label htmlFor={compact ? "ask-panel-run" : "ask-page-run"} className="text-xs text-secondary">
            Replay context
          </label>
          <select
            id={compact ? "ask-panel-run" : "ask-page-run"}
            value={selectedRunId}
            onChange={(e) => setSelectedRunId(e.target.value)}
            className="mt-1 block w-full rounded-md border border-divider bg-surface px-3 py-2 text-sm text-text"
          >
            {runs.map((run) => (
              <option key={run.id} value={run.id}>
                {run.title} ({run.eventCount.toLocaleString("en-US")} events)
              </option>
            ))}
          </select>
        </div>
        {usage ? (
          <div className="text-right text-xs text-secondary tabular-nums">
            <span className="font-medium text-text">{usage.remaining}</span> / {usage.limit} left today
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        {quickPrompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => submitQuestion(prompt)}
            disabled={loading}
            className="rounded-md border border-divider bg-surface px-2.5 py-1.5 text-left text-xs text-secondary transition-colors hover:bg-surface-2 hover:text-text"
          >
            {prompt}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitQuestion(question);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask what happened at time T or event N..."
          aria-label="Ask Chronos copilot"
          className="min-h-11 min-w-0 flex-1 rounded-md border border-divider bg-surface px-3 text-sm text-text placeholder:text-secondary"
        />
        <MotionButton type="submit" disabled={loading || !question.trim()} icon={<Send className="h-4 w-4" />}>
          {loading ? "Checking..." : "Ask"}
        </MotionButton>
      </form>

      {error ? (
        <div role="alert" className="rounded-md border border-ask/40 bg-surface p-3 text-sm text-ask">
          <p>{error}</p>
          <Link href={`/app/replays/${selectedRunId}`} className="mt-2 inline-block text-xs text-accent underline">
            Inspect replay frames directly
          </Link>
        </div>
      ) : null}

      <div className="flex-1 space-y-4 overflow-y-auto pr-1">
        {messages.length === 0 ? (
          <p className="text-sm text-secondary">
            Ask about any timestamp (for example, 500 us or event 20) to inspect book depth, trades, and fill-model divergence with direct links to the replay frame.
          </p>
        ) : (
          messages.map((msg) => (
            <article key={msg.id} className="space-y-3 rounded-md border border-divider bg-surface p-4">
              <p className="text-sm font-medium text-text">{msg.question}</p>
              <div className="space-y-2 whitespace-pre-line text-sm leading-relaxed text-secondary">
                {msg.answer}
              </div>
              {msg.citations.length > 0 ? (
                <div className="flex flex-wrap gap-2 border-t border-divider pt-2">
                  {msg.citations.map((cite) => (
                    <Link
                      key={`${cite.runId}-${cite.eventIndex}`}
                      href={`/app/replays/${cite.runId}?event=${cite.eventIndex}`}
                      className="inline-flex min-h-8 items-center rounded border border-divider bg-surface-2 px-2.5 font-mono text-xs text-accent hover:underline"
                    >
                      {cite.label}
                    </Link>
                  ))}
                </div>
              ) : null}
            </article>
          ))
        )}
      </div>
    </div>
  );
}
