import { useInView } from "motion/react";
import { useRef, useState } from "react";
import type { PointerEvent } from "react";
import curves from "../training-curves.json";

const H = 300;
const PAD = { left: 40, right: 84, top: 18, bottom: 40 };

interface Series { label: string; values: number[]; tone: "model" | "check" }

function Curve({ title, series, ticks, digits }: { title: string; series: Series[]; ticks: number[]; digits: number }) {
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.4 });
  const [active, setActive] = useState<number | null>(null);
  // Drawn close to its real width, so labels stay readable on a phone.
  const [W] = useState(() => window.matchMedia("(max-width: 780px)").matches ? 330 : 520);
  const steps = curves.steps;
  const last = steps.length - 1;
  const low = ticks[0];
  const high = ticks[ticks.length - 1];
  const x = (index: number) => PAD.left + (index / last) * (W - PAD.left - PAD.right);
  const y = (value: number) => PAD.top + ((high - value) / (high - low)) * (H - PAD.top - PAD.bottom);
  const shown = active ?? last;

  function track(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * W;
    setActive(Math.max(0, Math.min(last, Math.round(((at - PAD.left) / (W - PAD.left - PAD.right)) * last))));
  }

  return (
    <figure className={`training-curve${seen ? " is-drawn" : ""}`} ref={ref}>
      <figcaption>{title}<small>Step {steps[shown].toLocaleString("en-IE")}: {series.map((line) => `${line.label.toLowerCase()} ${line.values[shown].toFixed(digits)}`).join(", ")}</small></figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}. ${series.map((line) => `${line.label} falls from ${line.values[0].toFixed(digits)} at step ${steps[0]} to ${line.values[last].toFixed(digits)} at step ${steps[last]}`).join("; ")}.`} onPointerMove={track} onPointerDown={track} onPointerLeave={() => setActive(null)}>
        {ticks.map((tick) => <g key={tick}><path className="curve-grid" d={`M${PAD.left} ${y(tick)}H${W - PAD.right}`} /><text x={PAD.left - 10} y={y(tick) + 4} textAnchor="end">{tick}</text></g>)}
        {[0, 4, last].map((index) => <text key={index} x={x(index)} y={H - 14} textAnchor="middle">{steps[index].toLocaleString("en-IE")}</text>)}
        {active !== null && <path className="curve-cursor" d={`M${x(active)} ${PAD.top}V${H - PAD.bottom}`} />}
        {series.map((line) => (
          <g key={line.label} className={`curve-series is-${line.tone}`}>
            <path pathLength="1" d={line.values.map((value, index) => `${index ? "L" : "M"}${x(index).toFixed(1)} ${y(value).toFixed(1)}`).join("")} />
            <circle cx={x(shown)} cy={y(line.values[shown])} r="5" />
            <text x={x(last) + 12} y={y(line.values[last]) + (line.tone === "model" ? 10 : series.length > 1 ? -1 : 4)}>{line.label}</text>
          </g>
        ))}
      </svg>
    </figure>
  );
}

export function TrainingCurves() {
  return (
    <>
      <div className="training-curves">
        <Curve title="Loss during training" digits={2} ticks={[1, 1.5, 2, 2.5]} series={[
          { label: "Validation", values: curves.validation_loss, tone: "check" },
          { label: "Training", values: curves.train_loss, tone: "model" },
        ]} />
        <Curve title="Validation perplexity" digits={1} ticks={[3, 5, 7, 9, 11]} series={[
          { label: "Validation", values: curves.validation_perplexity, tone: "check" },
        ]} />
      </div>
      <p className="curve-source">Lower is better. Values are read from the saved training plots, to about 0.01 for loss and 0.1 for perplexity. See the original <a href="/research/loss.png">loss</a> and <a href="/research/val_perplexity.png">perplexity</a> plots.</p>
    </>
  );
}
