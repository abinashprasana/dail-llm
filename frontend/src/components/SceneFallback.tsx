import recorded from "../recorded-prediction.json";
import chamber from "../media/chamber.webp";
import chamberNarrow from "../media/chamber-narrow.webp";
import type { TraceMotion, TraceStage } from "./heroTrace";

// Seats in the painting, measured on a 1400 x 788 grid and clear of the headline.
const speaker = { x: 833, y: 440 };
const seats = [
  [694, 418], [712, 482], [760, 402], [775, 456], [1108, 512], [1178, 478], [1258, 462], [1310, 420],
];
const table = { x: 978, y: 446 };
const characters = Array.from(recorded.prompt);
const earlier = characters.slice(-9, -1);

interface SceneFallbackProps {
  visible: boolean;
  wide: boolean;
  traceStage: TraceStage;
  traceMotion: TraceMotion;
  traceRunId: number;
}

function Slip({ x, y, letter, large }: { x: number; y: number; letter: string; large?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={`trace-slip${large ? " is-large" : ""}`}>
        <path d="M-14-19 13-21 15 17-13 19Z" />
        <text y="8" textAnchor="middle">{letter === " " ? "␣" : letter}</text>
      </g>
    </g>
  );
}

export function SceneFallback({ visible, wide, traceStage, traceMotion, traceRunId }: SceneFallbackProps) {
  return (
    <div
      className="scene-fallback"
      data-poster-visible={visible}
      data-trace-stage={traceStage}
      data-trace-motion={traceMotion}
      aria-hidden="true"
    >
      <picture>
        <source media="(min-width: 800px) and (min-aspect-ratio: 5/4)" srcSet={chamber} />
        <img src={chamberNarrow} alt="" width={1920} height={1080} fetchPriority="high" />
      </picture>
      <svg
        className="trace-lights"
        key={traceRunId}
        viewBox={wide ? "0 0 1400 788" : "504 0 826 788"}
        preserveAspectRatio="xMaxYMid slice"
      >
        <defs>
          <radialGradient id="seat-light">
            <stop offset="0" stopColor="#ffe9b0" stopOpacity=".95" />
            <stop offset=".35" stopColor="#f3c768" stopOpacity=".5" />
            <stop offset="1" stopColor="#f3c768" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect className="trace-dim" x="0" y="0" width="1400" height="788" />
        <g className="trace-heads">
          {seats.map(([x, y], index) => (
            <g key={x} style={{ transitionDelay: traceMotion === "animate" ? `${index * 55}ms` : undefined }}>
              <circle cx={x} cy={y} r="34" fill="url(#seat-light)" />
              <path className="trace-arc" d={`M${x} ${y}Q${(x + speaker.x) / 2} ${Math.min(y, speaker.y) - 78} ${speaker.x} ${speaker.y}`} pathLength="1" />
              {wide && <Slip x={x} y={y - 40} letter={earlier[index]} />}
            </g>
          ))}
        </g>
        <g className="trace-speaker">
          <circle cx={speaker.x} cy={speaker.y} r="58" fill="url(#seat-light)" />
          <Slip x={speaker.x} y={speaker.y - 44} letter={characters.at(-1)!} large={!wide} />
        </g>
        <g className="trace-result">
          <path className="trace-arc" d={`M${speaker.x} ${speaker.y}Q900 350 ${table.x} ${table.y}`} pathLength="1" />
          <circle cx={table.x} cy={table.y} r="74" fill="url(#seat-light)" />
          <Slip x={table.x} y={table.y + 36} letter={recorded.predictions[0].label} large />
        </g>
      </svg>
    </div>
  );
}
