import { ArrowRight } from "lucide-react";
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from "motion/react";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import card from "../media/card.webp";
import sortBrass from "../media/sort-brass.webp";
import "../memory-sequence.css";

const steps = [
  {
    title: "Start with a speech",
    text: "The archive preserves the speech, its date, and its speaker. Each source remains identifiable throughout the experiment.",
  },
  {
    title: "Keep a small memory",
    text: "Selected positions become 256-dimensional vectors, paired with the next character. Only training speeches enter this memory.",
  },
  {
    title: "Find nearby contexts",
    text: "For a fixed prefix, exact search finds the nearest stored vectors. Their next characters contribute to a probability distribution.",
  },
  {
    title: "Remove a source. Search again.",
    text: "Exclude a speech and every one of its entries leaves the search. Compare the new distribution with the original prediction.",
  },
];

// Where each speech rests once the pile is spread out, and the thread from it to the letter.
const speeches = [
  { x: 112, y: 112, turn: -7, thread: "M112 132C112 250 210 230 243 312" },
  { x: 250, y: 176, turn: 2, thread: "M250 196C250 240 250 270 250 312" },
  { x: 388, y: 112, turn: 8, thread: "M388 132C388 250 290 230 257 312" },
];

function MemoryDrawing({ stage }: { stage: number }) {
  return (
    <svg viewBox="0 0 500 455" className="memory-drawing" data-stage={stage} aria-hidden="true">
      {speeches.map((speech, index) => (
        <path key={index} className={`memory-thread${index === 1 ? " is-source" : ""}`} d={speech.thread} pathLength="1" />
      ))}
      {speeches.map((speech, index) => (
        <g
          key={index}
          className={`memory-sheet${stage === 3 && index === 1 ? " removed-sheet" : ""}`}
          style={{ transform: stage === 0
            ? `translate(250px, 215px) rotate(${(index - 1) * 4}deg) scale(1.55)`
            : `translate(${speech.x}px, ${speech.y + (stage === 1 ? 70 : 0) - (stage === 3 && index === 1 ? 130 : 0)}px) rotate(${speech.turn}deg)` }}
        >
          <image href={card} x="-105" y="-77" width="210" height="153" />
          <path className="memory-lines" d="M-78-24H62M-78-4H74M-78 16H52M-78 36H24" />
          <g className="memory-marks"><circle cx="-34" cy="-24" r="6" /><circle cx="0" cy="16" r="6" /><circle cx="48" cy="-4" r="6" /></g>
        </g>
      ))}
      <g className="memory-letter">
        <image href={sortBrass} x="220" y="300" width="60" height="159" clipPath="inset(0 0 30% 0)" />
        <text x="250" y="331" textAnchor="middle">a</text>
      </g>
      <text x="250" y="442" textAnchor="middle" className="memory-label">
        {["Source speech", "Training memory", "Nearest contexts", "Source removed"][stage]}
      </text>
    </svg>
  );
}

export function MemorySequence() {
  const ref = useRef<HTMLElement>(null);
  const [stage, setStage] = useState(0);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start center", "end center"],
  });
  useMotionValueEvent(scrollYProgress, "change", (value) =>
    setStage(Math.min(3, Math.floor(value * 4))),
  );
  return (
    <section
      className={`memory-sequence content-section on-dark ${reduced ? "is-reduced" : ""}`}
      ref={ref}
      aria-labelledby="memory-sequence-title"
    >
      <div className="page-width">
        <div className="split-heading">
          <h2 id="memory-sequence-title">Follow a speech into memory</h2>
          <p>
            A prediction can be inspected at its sources. This illustration
            follows the path; the Research page shows the measured results.
          </p>
        </div>
        <div className="memory-story">
          <figure className="memory-sticky">
            <MemoryDrawing stage={reduced ? 2 : stage} />
            <figcaption>
              Illustration of retrieval, not a live model trace.
            </figcaption>
            <div className="memory-story-progress" aria-hidden="true">
              {steps.map((_, i) => (
                <i className={i === stage ? "is-active" : ""} key={i} />
              ))}
            </div>
          </figure>
          <div className="memory-story-steps">
            {steps.map((step, i) => (
              <motion.article
                key={step.title}
                className={stage === i ? "is-active" : ""}
                initial={{ opacity: 1 }}
              >
                <div className="memory-mobile-drawing">
                  <MemoryDrawing stage={i} />
                </div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
                {i === 3 && (
                  <Link className="text-link" to="/research?view=memory">
                    Inspect a recorded prediction <ArrowRight size={16} />
                  </Link>
                )}
              </motion.article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
