import { useInView } from "motion/react";
import { useRef } from "react";
import type { CSSProperties } from "react";

const FIRST = 1919;
const LAST = 2013;
const PILOT = [2008, 2011] as const;
const years = Array.from({ length: LAST - FIRST + 1 }, (_, index) => FIRST + index);

/** One line per year in the source archive, marking the years each model learned from. */
export function ArchiveYears({ selected }: { selected?: string | null }) {
  const ref = useRef<HTMLElement>(null);
  const reached = useInView(ref, { once: true, amount: 0.6 });
  const modelYear = Number(selected?.slice(0, 4)) || 1950;
  return (
    <figure className={`archive-years${reached ? " is-set" : ""}`} ref={ref} role="img"
      aria-label={`The source archive runs from ${FIRST} to ${LAST}. The Lab model uses part of ${modelYear}; the Research pilot uses ${PILOT[0]} to ${PILOT[1]}.`}>
      <div className="archive-years-marks">
        <span style={{ left: `${((modelYear - FIRST) / (LAST - FIRST)) * 100}%` }}><b>{modelYear}</b>Model in the Lab</span>
        <span><b>{PILOT[0]}–{PILOT[1]}</b>Research pilot</span>
      </div>
      <div className="archive-years-ticks">
        {years.map((year, index) => (
          <i key={year} style={{ "--i": index } as CSSProperties}
            className={year === modelYear ? "is-model" : year >= PILOT[0] && year <= PILOT[1] ? "is-pilot" : year % 10 === 0 ? "is-decade" : undefined} />
        ))}
      </div>
      <div className="archive-years-ends"><span>{FIRST}</span><span>{LAST}</span></div>
    </figure>
  );
}
