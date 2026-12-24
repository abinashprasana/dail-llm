import { ArrowRight } from "lucide-react";
import { FormEvent, Fragment, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "../api";
import { RecordObject } from "../components/RecordObjects";
import { SiteHeader } from "../components/SiteHeader";
import { SiteFooter } from "../components/SiteFooter";
import { YearTimeline } from "../components/YearTimeline";
import { excerpt, markTerms, searchTerms } from "../highlight";
import type { QACapabilities, QAResult } from "../types";
import "../qa.css";

const examples = [
  "What was said about housing in 2025?",
  "What was said about hospital waiting lists?",
  "What was said about rural broadband?",
];

function formatDate(value: string) {
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat("en-IE", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  }).format(parsed);
}

function Marked({ text, terms }: { text: string; terms: Set<string> }) {
  return markTerms(text, terms).map((part, index) => part.match
    ? <mark key={index}>{part.text}</mark>
    : <Fragment key={index}>{part.text}</Fragment>);
}

function CitedAnswer({ result }: { result: QAResult }) {
  const sourceNumbers = new Map(result.sources.map((source, index) => [source.passage_id, index + 1]));
  return <div className="qa-answer">{result.answer?.split(/(\[[^\]\n]+\])/g).map((part, index) => {
    const id = part.startsWith("[") && part.endsWith("]") ? part.slice(1, -1) : "";
    const number = sourceNumbers.get(id);
    return <Fragment key={index}>{number && result.citation_ids.includes(id)
      ? <a className="qa-citation" href={`#qa-source-${number}`} aria-label={`Jump to source ${number}`}>[{number}]</a>
      : part}</Fragment>;
  })}</div>;
}

export default function QAPage() {
  const [capabilities, setCapabilities] = useState<QACapabilities | null>(null);
  const [capabilityError, setCapabilityError] = useState(false);
  const [question, setQuestion] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [result, setResult] = useState<QAResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [asked, setAsked] = useState("");
  const [expanded, setExpanded] = useState<string[]>([]);

  useEffect(() => {
    api.qaCapabilities().then(setCapabilities).catch(() => setCapabilityError(true));
  }, []);

  const dateError = start && end && start > end ? "The start date must be before the end date." : "";
  const coverage = capabilities?.coverage;
  const terms = useMemo(() => searchTerms(asked), [asked]);
  const years = coverage?.by_year ?? [];
  const unavailable = capabilityError || (capabilities !== null && !capabilities.available);

  function selectYears(first: string | null, last: string | null) {
    const from = first ? `${first}-01-01` : "";
    const to = last ? `${last}-12-31` : "";
    setStart(coverage?.first_date && from && from < coverage.first_date ? coverage.first_date : from);
    setEnd(coverage?.last_date && to > coverage.last_date ? coverage.last_date : to);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (dateError) return;
    setLoading(true);
    setError("");
    setResult(null);
    setExpanded([]);
    setAsked(question);
    try {
      setResult(await api.qaAsk({ question: question.trim(), start_date: start || null, end_date: end || null }));
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "The request could not be completed.");
    } finally {
      setLoading(false);
    }
  }

  function toggleSource(id: string) {
    setExpanded(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  }

  const answered = result?.status === "answered";

  return (
    <div className="site-shell on-light">
      <SiteHeader />
      <main id="main-content" className="qa-page page-width">
        <header className="page-banner on-blue">
          <div>
          <h1>Ask the debates</h1>
          <p className="page-banner-lede">Search what speakers said in the Dáil and follow each result to the Official Report. Responses describe the debates; they do not express political opinions.</p>
          </div>
          <RecordObject name="book" />
        </header>
        <div className={`qa-workspace${years.length ? "" : " is-single"}`}>
          <form className="qa-form" onSubmit={submit}>
            <label htmlFor="qa-question">Your question</label>
            <textarea id="qa-question" value={question} onChange={event => setQuestion(event.target.value)} minLength={5} maxLength={500} required placeholder="What was said about housing in 2025?" />
            <div className="qa-examples" role="group" aria-label="Example questions">
              {examples.map(example => <button type="button" key={example} onClick={() => setQuestion(example)}>{example}</button>)}
            </div>
            <div className="qa-filters">
              <label>From <input type="date" min="2014-01-01" max={end || undefined} value={start} onChange={event => setStart(event.target.value)} aria-invalid={Boolean(dateError)} /></label>
              <label>To <input type="date" min={start || "2014-01-01"} value={end} onChange={event => setEnd(event.target.value)} aria-invalid={Boolean(dateError)} /></label>
              <button className="button button-primary" type="submit" disabled={loading || !capabilities?.available || Boolean(dateError)}>{loading ? "Searching…" : <>Search debates <ArrowRight size={16} /></>}</button>
            </div>
            {dateError && <p className="qa-error" role="alert">{dateError}</p>}
          </form>
          {years.length > 0 && <YearTimeline years={years} start={start} end={end} resultDates={result?.sources.map(source => source.date) ?? []} onSelect={selectYears} />}
        </div>
        <p className="qa-coverage" role="status">{unavailable
          ? "Debate search is unavailable on this deployment."
          : coverage?.days
            ? `${(coverage.searchable ?? coverage.passages).toLocaleString("en-IE")} searchable passages from ${formatDate(coverage.first_date!)} to ${formatDate(coverage.last_date!)}.${coverage.searchable ? " Very short interjections are left out of search." : ""}`
            : "Checking the connected debate index…"}</p>
        {error && <p className="qa-error qa-request-error" role="alert">{error}</p>}
        {result && <section className="qa-results" aria-live="polite" aria-labelledby="qa-results-heading">
          <div className="qa-result-heading">
            <h2 id="qa-results-heading">{answered ? "Answer from the record" : result.status === "sources_only" ? "Relevant passages" : "Insufficient evidence"}</h2>
            <p>{answered ? "This answer is generated. Check it against the cited passages."
              : result.status === "sources_only" ? "These excerpts come directly from the Official Report. Generated answers are unavailable."
                : "No supporting passage was found in these dates. Try a narrower topic or a wider date range."}</p>
          </div>
          {result.sources.length > 0 && <div className={`qa-result-grid${answered ? "" : " is-single"}`}>
            {answered && <div className="qa-answer-panel"><CitedAnswer result={result} /></div>}
            <div aria-label="Source passages" role="group">
              {result.sources.map((source, index) => {
                const open = expanded.includes(source.passage_id);
                const long = source.text.length > 650;
                return <article id={`qa-source-${index + 1}`} key={source.passage_id} className="qa-source">
                  <span className="qa-source-number">{index + 1}</span>
                  <div className="qa-source-meta"><strong>{source.speaker}</strong><span>{formatDate(source.date)}</span></div>
                  <h3><Marked text={source.title} terms={terms} /></h3>
                  <p><Marked text={long && !open ? excerpt(source.text, terms) : source.text} terms={terms} /></p>
                  {long && <button className="qa-expand" type="button" aria-expanded={open} onClick={() => toggleSource(source.passage_id)}>{open ? "Show less" : "Read more of this passage"}</button>}
                  <a href={source.source_url} target="_blank" rel="noreferrer">Read the Official Report ↗</a>
                </article>;
              })}
              <p className="qa-note">A passage can mention the topic without supporting every claim. Check the full Official Report before relying on it.</p>
            </div>
          </div>}
        </section>}
      </main>
      <SiteFooter />
    </div>
  );
}
