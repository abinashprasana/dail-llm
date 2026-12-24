import { useEffect, useRef, useState } from "react";
import type { YearCoverage } from "../types";

interface YearTimelineProps {
  years: YearCoverage[];
  start: string;
  end: string;
  resultDates: string[];
  onSelect: (first: string | null, last: string | null) => void;
}

/** Speeches per year. Click one year, drag across several, or use the arrow keys with Shift. */
export function YearTimeline({ years: coverage, start, end, resultDates, onSelect }: YearTimelineProps) {
  const years = coverage.map((item) => ({ ...item, year: String(item.year) }));
  const anchor = useRef<string | null>(null);
  const dragging = useRef(false);
  const dragged = useRef(false);
  const bars = useRef<Array<HTMLButtonElement | null>>([]);
  const [focused, setFocused] = useState(0);
  const [hovered, setHovered] = useState<string | null>(null);
  const maximum = Math.max(...years.map((item) => item.passages));
  const filtered = Boolean(start || end);
  const inRange = (year: string) =>
    (!start || year >= start.slice(0, 4)) && (!end || year <= end.slice(0, 4));

  useEffect(() => {
    const stop = () => { dragging.current = false; };
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    return () => {
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
  }, []);

  function extendTo(year: string) {
    const from = anchor.current ?? year;
    onSelect(from < year ? from : year, from < year ? year : from);
  }

  function choose(year: string, extend: boolean) {
    if (extend && anchor.current) return extendTo(year);
    const alone = filtered && start.slice(0, 4) === year && end.slice(0, 4) === year;
    anchor.current = alone ? null : year;
    onSelect(alone ? null : year, alone ? null : year);
  }

  const shown = years.find((item) => item.year === (hovered ?? ""));
  const selected = years.filter((item) => inRange(item.year));
  const total = selected.reduce((sum, item) => sum + item.passages, 0).toLocaleString("en-IE");

  return (
    <div className="timeline">
      <div className="timeline-heading">
        <h2 id="timeline-title">Speeches in the record, by year</h2>
        <p>{shown
          ? `${shown.year}: ${shown.passages.toLocaleString("en-IE")} speeches on ${shown.days} sitting days`
          : `${filtered ? "Selected years" : "All years"}: ${total} speeches`}</p>
      </div>
      <div className="timeline-bars" role="group" aria-labelledby="timeline-title" onPointerLeave={() => setHovered(null)}>
        {years.map((item, index) => {
          const results = resultDates.filter((date) => date.startsWith(item.year)).length;
          return (
            <button
              type="button"
              key={item.year}
              ref={(node) => { bars.current[index] = node; }}
              tabIndex={index === focused ? 0 : -1}
              className={inRange(item.year) ? "is-in-range" : ""}
              aria-pressed={filtered && inRange(item.year)}
              aria-label={`${item.year}: ${item.passages.toLocaleString("en-IE")} speeches${results ? `, ${results} of these results` : ""}`}
              onPointerDown={(event) => {
                if (event.pointerType !== "mouse" || event.button !== 0) return;
                event.currentTarget.releasePointerCapture?.(event.pointerId);
                dragging.current = true;
                dragged.current = false;
                if (!event.shiftKey) anchor.current = item.year;
              }}
              onPointerEnter={(event) => {
                setHovered(item.year);
                if (dragging.current && event.buttons === 1) {
                  dragged.current = true;
                  extendTo(item.year);
                }
              }}
              onClick={(event) => {
                if (!dragged.current) choose(item.year, event.shiftKey);
                dragged.current = false;
              }}
              onFocus={() => { setFocused(index); setHovered(item.year); }}
              onBlur={() => setHovered(null)}
              onKeyDown={(event) => {
                const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: years.length - 1 }[event.key];
                if (next === undefined || !years[next]) return;
                event.preventDefault();
                if (event.shiftKey) {
                  anchor.current ??= item.year;
                  extendTo(years[next].year);
                }
                bars.current[next]?.focus();
              }}
            >
              <span className="timeline-results" aria-hidden="true">{results > 0 && <b>{results}</b>}</span>
              <i style={{ height: `${item.passages / maximum * 100}%` }} />
              <small data-short={item.year.slice(2)}>{item.year}</small>
            </button>
          );
        })}
      </div>
      <p className="timeline-help">
        Select a year to narrow the search. With a mouse, drag across several.
        {filtered && <button type="button" onClick={() => { anchor.current = null; onSelect(null, null); }}>Search all years</button>}
      </p>
    </div>
  );
}
