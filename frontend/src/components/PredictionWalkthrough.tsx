import { useInView } from "motion/react";
import { useRef, useState } from "react";
import type { CSSProperties } from "react";
import recorded from "../recorded-prediction.json";
import "../walkthrough.css";

const characters = Array.from(recorded.prompt);
const heads = recorded.attention;
const average = characters.map((_, position) =>
  heads.reduce((sum, head) => sum + head[position], 0) / heads.length);
const show = (character: string) => character === " " ? "␣" : character;
const percent = (value: number) => `${(value * 100).toFixed(1)}%`;

const stages = [
  { title: "Characters", detail: "Each character becomes a number from a small fixed vocabulary." },
  { title: "Context", detail: "Every character also keeps its position. The window holds up to 256." },
  { title: "Attention", detail: "Four decoder layers weigh the earlier characters. Pick one of the eight heads in the last layer." },
  { title: "Next character", detail: "The model gives every character a probability. These are its top choices." },
];

export default function PredictionWalkthrough() {
  const line = useRef<HTMLDivElement>(null);
  const reached = useInView(line, { once: true, amount: 0.6 });
  const [stage, setStage] = useState(0);
  const [head, setHead] = useState<number | null>(null);
  const [active, setActive] = useState(characters.length - 1);
  const weights = head === null ? average : heads[head];
  const maximum = Math.max(...weights);
  const top = recorded.predictions[0];
  const chosen = `“${characters[active] === " " ? "space" : characters[active]}”`;
  const readout = [
    `${chosen} is number ${recorded.token_ids[active]} in the vocabulary.`,
    `${chosen} sits at position ${active + 1}. This prompt fills ${characters.length} of 256 places.`,
    `${head === null ? "On average, the heads give" : `Head ${head + 1} gives`} ${chosen} ${percent(weights[active])} of the attention.`,
    `The model expects “${top.label}” with ${percent(top.probability)} probability.`,
  ][stage];

  return (
    <div className="walkthrough">
      <ol className="walkthrough-stages">
        {stages.map((item, index) => (
          <li key={item.title}>
            <button type="button" aria-pressed={stage === index} onClick={() => setStage(index)}>
              <strong>{item.title}</strong>
              <span>{item.detail}</span>
            </button>
          </li>
        ))}
      </ol>
      <figure className="walkthrough-figure" data-stage={stage}>
        <div className="walkthrough-view">
          {stage === 2 && (
            <div className="walkthrough-heads" role="group" aria-label="Attention head">
              {[null, ...heads.keys()].map((value) => (
                <button type="button" key={value ?? "all"} aria-pressed={head === value} onClick={() => setHead(value)}>
                  {value === null ? "Average" : <><span className="sr-only">Head </span>{value + 1}</>}
                </button>
              ))}
            </div>
          )}
          {stage === 0 && (
            <p className="walkthrough-letter" aria-hidden="true"><b>{show(characters[active])}</b><i /><span>{recorded.token_ids[active]}</span></p>
          )}
          {stage === 1 && (
            <div className="walkthrough-window" aria-hidden="true">
              {Array.from({ length: 256 }, (_, index) => (
                <i key={index} className={index < characters.length ? "is-filled" : ""} />
              ))}
            </div>
          )}
          {stage === 3 && (
            <ul className="walkthrough-bars">
              {recorded.predictions.slice(0, 5).map((item, index) => (
                <li key={item.character} className={index === 0 ? "is-top" : ""}>
                  <span>{item.label}</span>
                  <i style={{ width: `${Math.max(item.probability * 100, 0.6)}%` }} />
                  <em>{percent(item.probability)}</em>
                </li>
              ))}
            </ul>
          )}
          {stage === 2 && (
            <div className="walkthrough-weights" aria-hidden="true">
              {weights.map((weight, index) => (
                <i key={index} className={index === active ? "is-active" : ""} style={{ height: `${Math.max(weight / maximum * 100, 1)}%` }} />
              ))}
            </div>
          )}
        </div>
        <div ref={line} className={`walkthrough-line${reached ? " is-set" : ""}`} role="group" aria-label={`Recorded prompt: ${recorded.prompt}`}>
          {characters.map((character, index) => (
            <button
              type="button"
              key={index}
              className={index === active ? "is-active" : ""}
              style={{ "--i": index } as CSSProperties}
              tabIndex={index === active ? 0 : -1}
              aria-label={character === " " ? "space" : character}
              onPointerEnter={() => setActive(index)}
              onFocus={() => setActive(index)}
              onKeyDown={(event) => {
                const next = event.key === "ArrowRight" ? index + 1 : event.key === "ArrowLeft" ? index - 1 : -1;
                const target = event.currentTarget.parentElement?.children[next];
                if (next < 0 || !(target instanceof HTMLButtonElement)) return;
                event.preventDefault();
                target.focus();
              }}
            >
              <b>{show(character)}</b>
              <small aria-hidden="true">{stage === 0 ? recorded.token_ids[index] : stage === 1 ? index + 1 : ""}</small>
            </button>
          ))}
          <span className={`walkthrough-next${stage === 3 ? " is-known" : ""}`} aria-hidden="true"><b>{stage === 3 ? top.label : "?"}</b></span>
        </div>
        <p className="walkthrough-readout" role="status">{readout}</p>
        <figcaption>Recorded from the published checkpoint. The Lab runs the same steps on your own text.</figcaption>
      </figure>
    </div>
  );
}
