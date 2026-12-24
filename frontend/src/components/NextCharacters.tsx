import { useEffect, useState } from "react";
import { api, ApiError } from "../api";
import type { PredictionResult } from "../types";

const DEBOUNCE_MS = 400;
const literal: Record<string, string> = { space: " ", "↵": "\n", "⇥": "\t" };

/** Live next-character probabilities. Choosing a bar adds that character to the prompt. */
export function NextCharacters({ prompt, onAppend }: { prompt: string; onAppend: (character: string) => void }) {
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [state, setState] = useState<"ready" | "paused" | "unavailable">("ready");

  useEffect(() => {
    if (!prompt.trim()) {
      setResult(null);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      api.predict({ prompt }, controller.signal).then((next) => {
        if (controller.signal.aborted) return;
        setResult(next);
        setState("ready");
      }).catch((error) => {
        if (controller.signal.aborted) return;
        // Typing quickly can reach the request limit. Keep the last answer and say so.
        setState(error instanceof ApiError && error.status === 429 ? "paused" : "unavailable");
      });
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [prompt]);

  const predictions = result?.predictions ?? [];
  const stale = result !== null && result.prompt !== prompt;
  const tail = Array.from(prompt).slice(-26).join("");

  return (
    <section className="next-card" aria-labelledby="next-title">
      <div className="next-heading">
        <h2 id="next-title">What comes next?</h2>
        <p>{state === "paused" ? "Paused for a moment. Keep typing to continue." : "Updates as you type. Choose a character to add it."}</p>
      </div>
      <p className="next-line" aria-hidden="true"><span>{tail}</span><b>{predictions[0] && !stale ? (predictions[0].label === "space" ? "␣" : predictions[0].label) : "?"}</b></p>
      {predictions.length > 0 ? (
        <ul className={`next-bars${stale ? " is-stale" : ""}`}>
          {predictions.map((item, index) => (
            <li key={index}>
              <button type="button" disabled={prompt.length >= 256} onClick={() => onAppend(literal[item.label] ?? item.character)} aria-label={`Add ${item.label}, ${(item.probability * 100).toFixed(1)}% probability`}>
                <span>{item.label}</span>
                <i><b style={{ transform: `scaleX(${item.probability})` }} /></i>
                <em>{(item.probability * 100).toFixed(1)}%</em>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="next-empty">{!prompt.trim() ? "Write a few words to see the model’s expectations."
          : state === "unavailable" ? "Live predictions need the model service, which is not responding." : "Reading the prompt…"}</p>
      )}
    </section>
  );
}
