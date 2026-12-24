import { ArrowRight } from "lucide-react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { ArchiveStamp } from "../components/ArchiveStamp";
import { EvidenceFigures } from "../components/EvidenceFigures";
import { HeroScene } from "../components/HeroScene";
import { PositionStatement } from "../components/PositionStatement";
import { LooseSheets, RecordObject } from "../components/RecordObjects";
import type { ObjectName } from "../components/RecordObjects";
import { ArchiveYears } from "../components/ArchiveYears";
import portfolio from "../media/portfolio.webp";
import { SiteHeader } from "../components/SiteHeader";
import { SiteFooter } from "../components/SiteFooter";
import { formatCompactNumber } from "../format";
import type { EvaluationReport, ModelMetadata } from "../types";
import published from "../published-evaluation.json";

const MemorySequence = lazy(() => import("../components/MemorySequence").then(module => ({ default: module.MemorySequence })));
const PredictionWalkthrough = lazy(() => import("../components/PredictionWalkthrough"));

function Deferred({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { once: true, margin: "1000px 0px" });
  return <div ref={ref} className={className}>{visible && <Suspense fallback={null}>{children}</Suspense>}</div>;
}

const paths: Array<{ to: string; title: string; object: ObjectName; detail: string }> = [
  { to: "/ask", title: "Ask the debates", object: "book", detail: "Find passages in the Official Report, with dates, speakers, and source links. Availability depends on the connected index." },
  { to: "/lab", title: "Model Lab", object: "type", detail: "Prompt the 1950 character model and watch its next-character predictions." },
  { to: "/research", title: "Research", object: "drawer", detail: "Separate experiments on speech memory and historical change." },
];

const REPLAY_AFTER_MS = 2_400;

function ExplorePath({ path }: { path: (typeof paths)[number] }) {
  const [run, setRun] = useState(0);
  const lastRun = useRef(0);
  const replay = () => {
    const now = performance.now();
    if (now - lastRun.current < REPLAY_AFTER_MS) return;
    lastRun.current = now;
    setRun((value) => value + 1);
  };
  return (
    <Link to={path.to} className="explore-path" onPointerEnter={(event) => { if (event.pointerType === "mouse") replay(); }} onFocus={replay}>
      <RecordObject name={path.object} run={run} />
      <span className="explore-path-copy">
        <strong>{path.title}</strong><ArrowRight size={22} aria-hidden="true" />
        <small>{path.detail}</small>
      </span>
    </Link>
  );
}

const fallbackArchitecture = {
  block_size: 256,
  embed_dim: 256,
  n_layers: 4,
  n_heads: 8,
  parameters: 3_271_168,
  vocab_size: 98,
};

export function HomePage() {
  const reducedMotion = Boolean(useReducedMotion());
  const [model, setModel] = useState<ModelMetadata | null>(null);
  const [evaluation, setEvaluation] = useState<EvaluationReport | null>(null);
  const [modelError, setModelError] = useState(false);
  const [evaluationError, setEvaluationError] = useState(false);

  useEffect(() => {
    api.model().then(setModel).catch(() => setModelError(true));
    api.evaluation().then(setEvaluation).catch(() => { setEvaluation(published); setEvaluationError(true); });
  }, []);

  const architecture = model?.architecture ?? fallbackArchitecture;
  const corpus = model?.dataset?.corpus;
  const date = (value: string) => new Intl.DateTimeFormat("en-IE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
  const dateRange = corpus?.selected_date_min && corpus?.selected_date_max
    ? `${date(corpus.selected_date_min)}–${date(corpus.selected_date_max)}`
    : "15 Feb 1950–25 Apr 1950";
  const corpusSize = corpus?.clean_bytes
    ? `${(corpus.clean_bytes / 1024 / 1024).toFixed(1)} MB`
    : "6.0 MB";
  const speechCount = (corpus?.accepted_speeches ?? 9_080).toLocaleString("en-IE");
  const sample = evaluation?.samples?.[0]?.text ?? published.samples[0].text;

  const stats = useMemo(() => [
    { value: formatCompactNumber(architecture.parameters), label: "parameters" },
    { value: String(architecture.block_size), label: "character context" },
    { value: String(architecture.n_layers), label: "decoder layers" },
    { value: String(architecture.n_heads), label: "attention heads" },
  ], [architecture]);

  return (
    <div className="site-shell">
      <SiteHeader />
      <main id="main-content">
        <section className="hero-section on-dark">
          <div className="hero-stage">
          <div className="hero-grid page-width">
            <motion.div
              className="hero-copy"
              initial={{ opacity: 0, y: reducedMotion ? 0 : 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={reducedMotion ? { duration: 0.18 } : undefined}
            >
              <div className="eyebrow"><span /> Dáil LLM · Irish parliamentary record</div>
              <h1>Explore <em>parliamentary language</em></h1>
              <p className="hero-lede">
                Search sourced debates, examine a character model, and read the research behind it.
                Each path offers a different view of the Dáil record.
              </p>
              <div className="hero-actions">
                <Link className="button button-primary" to="/ask">
                  Ask the debates <ArrowRight size={17} />
                </Link>
                <a className="button button-quiet" href="#explore">Explore the project</a>
              </div>
              {modelError && evaluationError && (
                <p className="service-note">Live model and evaluation data are unavailable. The figures below are the last published record.</p>
              )}
              {modelError && !evaluationError && (
                <p className="service-note">Live model status is unavailable. Evaluation figures below are current.</p>
              )}
              {evaluationError && !modelError && (
                <p className="service-note">Live evaluation is unavailable. Evidence below uses the saved published record.</p>
              )}
              <p className="hero-provenance">The chamber traces the <a href="#model">character model</a> trained on debates from {dateRange}.</p>
            </motion.div>
            <HeroScene />
          </div>
          <div className="hero-stats page-width" aria-label="Model summary">
            {stats.map((stat) => (
              <div className="hero-stat" key={stat.label}><strong>{stat.value}</strong><span>{stat.label}</span></div>
            ))}
          </div>
          <p className="hero-arrival" aria-hidden="true">Every speech<br />became a page</p>
          </div>
        </section>

        <section className="explore-section on-blue" id="explore" aria-labelledby="explore-heading">
          <LooseSheets items={[
            { sheet: 2, x: 52, y: -150, width: 190, turn: 8, travel: 150 },
            { sheet: 4, x: 78, y: 40, width: 150, turn: -12, travel: 90 },
            { sheet: 3, x: 89, y: 130, width: 110, turn: 24, travel: 130 },
          ]} />
          <div className="page-width">
            <div className="explore-heading">
              <h2 id="explore-heading">Follow the question that interests you</h2>
            </div>
            <div className="explore-paths">
              {paths.map((path) => <ExplorePath path={path} key={path.to} />)}
            </div>
            <p className="image-credit">The paintings and film on this page are AI-generated illustrations, not images of the real chamber or archive.</p>
          </div>
        </section>

        <PositionStatement />

        <section className="content-section model-section on-dark" id="model">
          <div className="page-width split-heading">
            <h2>How the model reaches one character</h2>
            <p>
              Every prediction follows the same four steps. Choose a step, then point at a character to follow it through.
            </p>
          </div>
          <Deferred className="page-width walkthrough-slot"><PredictionWalkthrough /></Deferred>
        </section>

        <section className="content-section data-section on-light" id="data">
          <LooseSheets items={[
            { sheet: 1, x: 4, y: 0, width: 170, turn: -10, travel: 80 },
            { sheet: 3, x: 87, y: 30, width: 130, turn: 16, travel: 90 },
          ]} />
          <div className="page-width data-layout">
            <motion.div
              className="archive-card-reveal"
              initial={{ opacity: 0, x: -24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.35 }}
            >
              <div className="archive-card">
                <img className="archive-portfolio" src={portfolio} alt="" width={1100} height={1476} loading="lazy" />
                <div className="archive-title">Dáil Éireann<br />Parliamentary Debates</div>
                <dl>
                  <div><dt>Source archive</dt><dd>1919–2013</dd></div>
                  <div><dt>Selected</dt><dd>{dateRange}</dd></div>
                  <div><dt>Accepted speeches</dt><dd>{speechCount}</dd></div>
                  <div><dt>Training corpus</dt><dd>{corpusSize}</dd></div>
                  <div><dt>Unit of language</dt><dd>Character</dd></div>
                </dl>
                <ArchiveStamp reducedMotion={reducedMotion} />
              </div>
            </motion.div>
            <div className="data-copy">
              <h2>Where the model’s words come from</h2>
              <ArchiveYears selected={corpus?.selected_date_min} />
              <p>
                The current checkpoint uses a {corpusSize} filtered extraction from debates dated {dateRange}.
                Speeches under 50 characters and speeches above a 40% non-ASCII threshold were excluded.
              </p>
              <p>
                The published corpus is divided into training, validation, and test material. The separate research
                pipeline retains Unicode and uses whole debate groups from 2008–2011.
              </p>
              <a className="text-link" href="https://doi.org/10.7910/DVN/6MZN76" target="_blank" rel="noreferrer">
                View the dataset citation <ArrowRight size={15} />
              </a>
              <Link className="text-link" to="/research?view=methods">Read the research preparation method <ArrowRight size={15} /></Link>
            </div>
          </div>
        </section>

        <Deferred className="memory-section-slot"><MemorySequence /></Deferred>

        <section className="content-section evidence-section on-light" id="evidence">
          <div className="page-width">
            <div className="split-heading">
              <h2>Measured on <span className="nowrap">held-out</span> parliamentary text</h2>
              <p>
                These measurements belong to the checkpoint served in the model lab. Research results use separate checkpoints and evaluation conventions.
              </p>
            </div>
            {evaluationError && <details className="service-note"><summary>Saved published evaluation</summary><p style={{ overflowWrap: "anywhere" }}>Source SHA-256: {published.source_sha256}</p></details>}
            <EvidenceFigures metrics={evaluation?.metrics} vocabulary={architecture.vocab_size} />

            <div className="sample-ledger">
              <div className="sample-meta">
                <span>Generated sample</span>
                <strong>Prompt: “The Minister for”</strong>
                <small>Temperature 0.8 · 200 new characters</small>
              </div>
              <blockquote>{sample}</blockquote>
              <Link className="text-link" to="/lab">Run a prompt <ArrowRight size={16} /></Link>
            </div>
          </div>
        </section>

        <section className="lab-invitation on-mahogany">
          <div className="page-width lab-invitation-inner">
            <div className="lab-invitation-copy">
              <h2>Give the model a sentence to finish</h2>
              <p>Type a few words and see which character it expects next. The probabilities change as you write.</p>
              <div className="invitation-actions">
                <Link className="button button-primary" to="/lab">Enter the Model Lab <ArrowRight size={17} /></Link>
                <Link className="text-link" to="/research">Explore the research <ArrowRight size={16} /></Link>
              </div>
            </div>
            <RecordObject name="type" />
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
