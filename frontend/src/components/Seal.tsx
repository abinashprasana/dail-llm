import { useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";

// Five benches round the chamber floor, read clockwise from the top.
const benches = [
  "M16.40 4.02A20 20 0 0 1 26.52 7.31L22.75 12.49A13.6 13.6 0 0 0 16.40 10.43Z",
  "M27.97 8.36A20 20 0 0 1 34.22 16.97L28.13 18.95A13.6 13.6 0 0 0 24.20 13.55Z",
  "M34.78 18.68A20 20 0 0 1 34.78 29.32L28.68 27.34A13.6 13.6 0 0 0 28.68 20.66Z",
  "M34.22 31.03A20 20 0 0 1 27.97 39.64L24.20 34.45A13.6 13.6 0 0 0 28.13 29.05Z",
  "M26.52 40.69A20 20 0 0 1 16.40 43.98L16.40 37.57A13.6 13.6 0 0 0 22.75 35.51Z",
];

let introduced = false;

/**
 * The mark: a "D" that is also the chamber from above. Front desk, carpet, benches, and the light at the table.
 * In the header it assembles once per visit; with `whenSeen` it assembles when scrolled into view.
 */
export function Seal({ height = 36, whenSeen = false }: { height?: number; whenSeen?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.8 });
  const [firstVisit] = useState(() => !introduced);
  useEffect(() => { if (!whenSeen) introduced = true; }, [whenSeen]);
  const state = whenSeen ? (seen ? " is-building" : " is-waiting") : firstVisit ? " is-building" : "";

  return (
    <svg ref={ref} className={`seal${state}`} height={height} width={height * 0.72} viewBox="6 3 30.24 42" aria-hidden="true">
      <defs>
        <linearGradient id="seal-brass" x1="0" y1="0" x2="0.5" y2="1">
          <stop offset="0" stopColor="#f6dfa6" />
          <stop offset="0.5" stopColor="#dbae58" />
          <stop offset="1" stopColor="#a87a30" />
        </linearGradient>
      </defs>
      <path className="seal-floor" d="M15.5 12.4A11.6 11.6 0 0 1 15.5 35.6Z" />
      <rect className="seal-desk" x="7" y="4" width="6" height="40" rx="1.2" />
      {benches.map((bench, index) => <path className="seal-bench" d={bench} key={bench} style={{ animationDelay: `${260 + index * 70}ms` }} />)}
      <g className="seal-gleams">
        {benches.map((bench, index) => <path d={bench} key={bench} style={{ animationDelay: `calc(var(--gleam) + ${index * 75}ms)` }} />)}
      </g>
      <circle className="seal-glow" cx="20.2" cy="24" r="6.4" />
      <circle className="seal-light" cx="20.2" cy="24" r="3" />
    </svg>
  );
}
