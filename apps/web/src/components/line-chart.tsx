"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { niceTicks, ticksBetween } from "./scale";

const MARGIN = { top: 12, right: 12, bottom: 28, left: 48 };

export interface Series {
  id: string;
  label: string;
  /** Any CSS color. */
  color: string;
  dash?: string | undefined;
  /** One per point. Null leaves a gap. */
  values: (number | null)[];
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/**
 * Lines over time, readable by pointer, keyboard or as a table.
 * Starts at zero with a filled area, unless `zoomed` to show a small change in a large number.
 */
export function LineChart({
  label,
  points,
  pointHeading,
  series,
  format,
  formatTick,
  zoomed = false,
  height = 240,
}: {
  label: string;
  points: string[];
  /** Column title for the points in the table. */
  pointHeading: string;
  series: Series[];
  format: (value: number) => string;
  formatTick: (value: number) => string;
  zoomed?: boolean;
  height?: number;
}) {
  const [container, width] = useWidth();
  const [active, setActive] = useState<number | null>(null);

  const last = Math.max(1, points.length - 1);
  const known = series.flatMap(({ values }) => values.filter((value) => value !== null));
  const max = Math.max(0, ...known);
  const ticks = zoomed && known.length > 0 ? ticksBetween(Math.min(...known), max) : niceTicks(max);
  const [low, high] = [ticks[0]!, ticks.at(-1)!];

  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotHeight = height - MARGIN.top - MARGIN.bottom;
  const x = (index: number) => MARGIN.left + (index / last) * plotWidth;
  // Removed likes can make a day negative; it sits on the baseline.
  const y = (value: number) => MARGIN.top + plotHeight * (1 - (Math.max(low, value) - low) / (high - low));
  const path = (values: Series["values"]) =>
    values
      .map((value, index) =>
        value === null ? "" : `${index > 0 && values[index - 1] !== null ? "L" : "M"}${x(index)},${y(value)}`,
      )
      .join("");
  const labelCount = Math.min(points.length, Math.max(2, Math.floor(plotWidth / 90)));
  const shownLabels = Array.from({ length: labelCount }, (_, i) =>
    labelCount === 1 ? 0 : Math.round((i / (labelCount - 1)) * (points.length - 1)),
  );
  const isAreaShown = !zoomed && series.length === 1;

  function handlePointer(event: PointerEvent<SVGSVGElement>) {
    const offset = event.clientX - event.currentTarget.getBoundingClientRect().left - MARGIN.left;
    setActive(Math.min(points.length - 1, Math.max(0, Math.round((offset / plotWidth) * last))));
  }
  function handleKey(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setActive((current) => Math.min(points.length - 1, Math.max(0, (current ?? points.length - 1) + step)));
  }

  return (
    <>
      <div ref={container} className="relative" style={{ height }}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={`${label}. Use the left and right arrow keys to read each point.`}
            tabIndex={0}
            className="touch-pan-y"
            onPointerMove={handlePointer}
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive((current) => current ?? points.length - 1)}
            onBlur={() => setActive(null)}
            onKeyDown={handleKey}
          >
            <g className="fill-muted text-xs tabular-nums">
              {ticks.map((tick) => (
                <g key={tick}>
                  <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} className="stroke-line" />
                  <text x={MARGIN.left - 8} y={y(tick)} dy="0.32em" textAnchor="end">
                    {formatTick(tick)}
                  </text>
                </g>
              ))}
              {shownLabels.map((index, position) => (
                <text
                  key={index}
                  x={x(index)}
                  y={height - 6}
                  textAnchor={position === 0 ? "start" : position === labelCount - 1 ? "end" : "middle"}
                >
                  {points[index]}
                </text>
              ))}
            </g>
            {active !== null && (
              <line x1={x(active)} x2={x(active)} y1={MARGIN.top} y2={y(low)} className="stroke-edge" />
            )}
            {series.map(({ id, color, dash, values }) => (
              <g key={id} style={{ color }}>
                {isAreaShown && (
                  <path d={`${path(values)}L${x(last)},${y(low)}L${x(0)},${y(low)}Z`} fill="currentColor" opacity="0.1" />
                )}
                <path
                  d={path(values)}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeDasharray={dash}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {values.map((value, index) => {
                  const isAlone = values[index - 1] == null && values[index + 1] == null;
                  return value !== null && (index === active || isAlone) ? (
                    <circle
                      key={index}
                      cx={x(index)}
                      cy={y(value)}
                      r="5"
                      strokeWidth="2"
                      fill="currentColor"
                      className="stroke-surface"
                    />
                  ) : null;
                })}
              </g>
            ))}
          </svg>
        )}
        {active !== null && (
          <div
            role="status"
            className="bg-surface shadow-lift pointer-events-none absolute top-0 rounded-lg px-3 py-2 text-sm"
            style={active > last / 2 ? { right: width - x(active) + 10 } : { left: x(active) + 10 }}
          >
            <p className="text-muted">{points[active]}</p>
            {series.map(({ id, label: name, color, values }) => {
              const value = values[active] ?? null;
              return (
                <p key={id} className="flex items-center gap-2 whitespace-nowrap">
                  <span aria-hidden className="size-2 rounded-full" style={{ background: color }} />
                  {name}
                  <strong className="ml-auto pl-3 tabular-nums">{value === null ? "No data" : format(value)}</strong>
                </p>
              );
            })}
          </div>
        )}
      </div>
      <details className="mt-3 text-sm">
        <summary className="text-primary w-fit">Show as table</summary>
        <div className="mt-2 max-h-64 overflow-auto">
          <table className="w-full tabular-nums">
            <thead className="bg-surface sticky top-0 text-left">
              <tr>
                <th className="py-1 pr-3">{pointHeading}</th>
                {series.map(({ id, label: name }) => (
                  <th key={id} className="py-1 pl-3 text-right">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {points
                .map((point, index) => (
                  <tr key={index} className="border-line border-t">
                    <td className="py-1 pr-3 whitespace-nowrap">{point}</td>
                    {series.map(({ id, values }) => (
                      <td key={id} className="py-1 pl-3 text-right">
                        {values[index] == null ? "–" : format(values[index])}
                      </td>
                    ))}
                  </tr>
                ))
                .reverse()}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
