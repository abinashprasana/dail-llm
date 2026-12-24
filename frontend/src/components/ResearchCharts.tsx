import type { Metrics } from "../research";

/** Bars on one shared scale from zero. Exact values are in the table beside each chart. */
export function BpcChart({ data }: { data: { label: string; metrics: Metrics | undefined }[] }) {
  const rows = data.filter((row) => row.metrics?.supported_target_bpc != null);
  if (rows.length === 0) return null;
  const values = rows.map((row) => row.metrics!.supported_target_bpc!);
  const best = Math.min(...values);
  const scale = Math.ceil(Math.max(...values));
  return (
    <figure className="bpc-chart">
      <figcaption>Bits per character. Shorter bars are better predictions.</figcaption>
      {rows.map((row, index) => (
        <div className={`bpc-row${values[index] === best ? " is-best" : ""}`} key={row.label} title={`${row.label}: ${values[index].toFixed(4)}`}>
          <span>{row.label}</span>
          <i style={{ width: `${(values[index] / scale) * 100}%` }} />
          <b>{values[index].toFixed(2)}</b>
        </div>
      ))}
    </figure>
  );
}

/** Confidence intervals against the uniform policy, with zero marked. */
export function IntervalChart({ rows }: { rows: { label: string; difference: number; interval: number[] }[] }) {
  const reach = Math.max(...rows.flatMap((row) => row.interval.map(Math.abs))) * 1.15;
  const at = (value: number) => `${((value + reach) / (2 * reach)) * 100}%`;
  return (
    <figure className="interval-chart">
      <figcaption>Difference from uniform selection, with 95% intervals. An interval that crosses zero does not establish a gain.</figcaption>
      {rows.map((row) => (
        <div className="interval-row" key={row.label} title={`${row.label}: ${row.interval.map((value) => value.toFixed(4)).join(" to ")}`}>
          <span>{row.label}</span>
          <div>
            <em style={{ left: "50%" }} />
            <i style={{ left: at(row.interval[0]), right: `calc(100% - ${at(row.interval[1])})` }} />
            <b style={{ left: at(row.difference) }} />
          </div>
        </div>
      ))}
      <div className="interval-row interval-axis" aria-hidden="true"><span /><div><small>Fewer bits (better)</small><small>No difference</small><small>More bits</small></div></div>
    </figure>
  );
}

export function MemoryDiagram() {
  return (
    <svg viewBox="0 0 420 190" className="study-diagram" role="img" aria-label="Three speeches feed a small memory, which contributes to one prediction. One speech is removed.">
      {[0, 1, 2].map((row) => (
        <g key={row} className={row === 1 ? "is-removed" : ""}>
          <rect x="8" y={14 + row * 58} width="112" height="46" rx="4" className="diagram-sheet" />
          {[0, 1, 2].map((line) => <path key={line} d={`M20 ${26 + row * 58 + line * 11}h${[84, 72, 48][line]}`} className="diagram-line" />)}
          <path d={`M124 ${37 + row * 58}C170 ${37 + row * 58} 162 95 206 95`} className="diagram-link" />
        </g>
      ))}
      {Array.from({ length: 16 }, (_, index) => (
        <circle key={index} cx={222 + (index % 4) * 18} cy={68 + Math.floor(index / 4) * 18} r="5.5" className={[1, 6, 11].includes(index) ? "diagram-out" : "diagram-dot"} />
      ))}
      <path d="M294 95h40" className="diagram-link" />
      <rect x="342" y="64" width="62" height="62" rx="8" className="diagram-next" />
      <text x="373" y="107" textAnchor="middle" className="diagram-letter">a</text>
    </svg>
  );
}

export function HistoryDiagram() {
  return (
    <svg viewBox="0 0 420 190" className="study-diagram" role="img" aria-label="Training, validation and an earlier test come before the 2011 change of government. A later test comes after it.">
      {[[8, 128, "Training"], [142, 54, "Validation"], [202, 70, "Earlier"], [322, 90, "Later"]].map(([x, width, label], index) => (
        <g key={label}>
          <rect x={x} y="78" width={width} height="40" rx="4" className={index === 3 ? "diagram-later" : index === 2 ? "diagram-earlier" : "diagram-sheet"} />
          <text x={Number(x) + Number(width) / 2} y={index === 1 ? 68 : 138} textAnchor="middle" className="diagram-label">{label}</text>
        </g>
      ))}
      <path d="M297 22v136" className="diagram-turn" />
      <text x="297" y="176" textAnchor="middle" className="diagram-label">March 2011</text>
    </svg>
  );
}
