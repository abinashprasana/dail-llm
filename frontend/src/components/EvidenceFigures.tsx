import { useInView } from "motion/react";
import { useRef } from "react";
import type { CSSProperties } from "react";
import { formatMetric } from "../format";
import type { EvaluationReport } from "../types";

export function EvidenceFigures({ metrics, vocabulary }: {
  metrics: EvaluationReport["metrics"] | undefined;
  vocabulary: number;
}) {
  const field = useRef<HTMLDivElement>(null);
  const reached = useInView(field, { once: true, amount: 0.3 });
  const accuracy = metrics?.next_character_accuracy;
  const bits = metrics?.bits_per_character;
  const correct = Math.round((accuracy ?? 0) * 100);
  // A model that knew nothing would spread its guess evenly over the vocabulary.
  const evenGuess = Math.log2(vocabulary);

  return (
    <div className="evidence-grid">
      <figure className="evidence-figure evidence-accuracy">
        <div ref={field} className={`accuracy-field${reached ? " is-set" : ""}`} role="img" aria-label={accuracy == null ? "Accuracy is unavailable" : `About ${correct} of every 100 held-out characters predicted exactly`}>
          {Array.from({ length: 100 }, (_, index) => <i key={index} className={index < correct ? "is-correct" : ""} style={{ "--i": index } as CSSProperties} />)}
        </div>
        <span className="evidence-value">{formatMetric(accuracy, 1, { scale: 100, suffix: "%" })}</span>
        <figcaption>Next-character accuracy. In every 100 held-out characters, the model’s first choice is right about {accuracy == null ? "—" : correct} times.</figcaption>
      </figure>
      <div className="evidence-measures">
        <div className="evidence-figure">
          <span className="evidence-value">{formatMetric(bits, 3)}</span>
          <p>Bits per character: the information still needed to settle each prediction. Lower is better.</p>
          <div className="compare-bars">
            <div><span>This model</span><i style={{ width: `${(bits ?? 0) / evenGuess * 100}%` }} /><span>{formatMetric(bits, 2)}</span></div>
            <div className="is-reference"><span>Even guessing</span><i /><span>{evenGuess.toFixed(2)}</span></div>
          </div>
        </div>
        <div className="evidence-figure">
          <span className="evidence-value">{formatMetric(metrics?.perplexity, 2)}</span>
          <p>Perplexity: on average, as uncertain as choosing between about {metrics?.perplexity == null ? "—" : Math.round(metrics.perplexity)} equally likely characters, from a vocabulary of {vocabulary}.</p>
        </div>
      </div>
    </div>
  );
}
