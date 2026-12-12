import { useEffect, useMemo, useRef, useState } from "react";
import { format, title, type Frame, type ModelName } from "./data";

const names: ModelName[] = ["optimistic", "realistic", "pessimistic"];

function chartScale(frames: Frame[], width: number) {
  const { low, high } = frames.reduce(
    (range, frame) =>
      frame.models.reduce(
        (result, model) => ({
          low: Math.min(result.low, model.pnl),
          high: Math.max(result.high, model.pnl),
        }),
        range,
      ),
    { low: 0, high: 1 },
  );
  const padding = Math.max(4, (high - low) * 0.12);
  const minimum = low - padding;
  const maximum = high + padding;
  const y = (value: number) =>
    212 - ((value - minimum) / (maximum - minimum)) * 180;
  const lastEvent = Math.max(1, frames.at(-1)?.event_index ?? 0);
  const plotWidth = width - 80;
  const x = (point: number) =>
    60 + ((frames[point]?.event_index ?? 0) / lastEvent) * plotWidth;
  const points = names.map((_, modelIndex) =>
    frames
      .map((frame, point) => `${x(point)},${y(frame.models[modelIndex].pnl)}`)
      .join(" "),
  );
  return { minimum, maximum, x, y, lastEvent, plotWidth, points };
}

export function Chart({
  frames,
  index,
  divergence,
  selected,
  onSelect,
}: {
  frames: Frame[];
  index: number;
  divergence: number;
  selected: ModelName;
  onSelect?: (model: ModelName) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(870);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.max(240, entry.contentRect.width));
    });
    if (container.current) observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  const { minimum, maximum, x, y, lastEvent, plotWidth, points } = useMemo(
    () => chartScale(frames, width),
    [frames, width],
  );
  const eventSteps = width < 440 ? 2 : 4;
  return (
    <div className="chart-wrap" ref={container}>
      <svg
        viewBox={`0 0 ${width} 262`}
        role="img"
        aria-label="Simulated strategy P&L by synthetic event index. Three execution models share the same synthetic event log."
      >
        {[0, 1, 2, 3, 4].map((step) => {
          const value = minimum + ((maximum - minimum) * step) / 4;
          return (
            <g key={step}>
              <line
                x1="60"
                x2={width - 20}
                y1={y(value)}
                y2={y(value)}
                className="grid-line"
              />
              <text x="47" y={y(value) + 4} textAnchor="end">
                {format(Math.round(value))}
              </text>
            </g>
          );
        })}
        <line
          x1="60"
          x2={width - 20}
          y1={y(0)}
          y2={y(0)}
          className="zero-line"
        />
        {names.map((name, modelIndex) => (
          <polyline
            key={name}
            fill="none"
            className={`series ${name} ${selected === name ? "selected" : ""}`}
            points={points[modelIndex]}
          />
        ))}
        {divergence >= 0 && (
          <g className="divergence-marker">
            <line x1={x(divergence)} x2={x(divergence)} y1="18" y2="216" />
            <circle cx={x(divergence)} cy="16" r="3" />
          </g>
        )}
        <line
          x1={x(index)}
          x2={x(index)}
          y1="20"
          y2="216"
          className="cursor-line"
        />
        {frames[index]?.models.map((model) => (
          <circle
            key={model.name}
            cx={x(index)}
            cy={y(model.pnl)}
            r={selected === model.name ? 5 : 3}
            className={`point ${model.name}`}
          />
        ))}
        {Array.from({ length: eventSteps + 1 }, (_, step) => (
          <text
            key={step}
            x={60 + (step / eventSteps) * plotWidth}
            y="239"
            textAnchor={
              step === 0 ? "start" : step === eventSteps ? "end" : "middle"
            }
          >
            {format(Math.round((lastEvent * step) / eventSteps))}
          </text>
        ))}
        <text x={60 + plotWidth / 2} y="260" textAnchor="middle">
          Synthetic event index
        </text>
      </svg>
      <div className="chart-legend" role="group" aria-label="Series legend">
        {names.map((name) => (
          <button
            key={name}
            type="button"
            className={`legend-item ${selected === name ? "active" : ""}`}
            aria-pressed={selected === name}
            onClick={() => onSelect?.(name)}
          >
            <i className={`swatch ${name}`} />
            {title(name)}
          </button>
        ))}
      </div>
    </div>
  );
}
