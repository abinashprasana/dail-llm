import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import chamberWalk from "../media/chamber-walk.mp4";
import { SceneFallback } from "./SceneFallback";
import { TraceRail } from "./TraceRail";
import { getTraceStageOffsets, TRACE_SEQUENCE_DURATION_MS } from "./heroTrace";
import type { TraceMotion, TraceStage } from "./heroTrace";

// Matches the full-screen hero in styles.css; anything narrower or upright stacks.
const WIDE_VIEWPORT = "(min-width: 800px) and (min-aspect-ratio: 5/4)";
const FILM_START_DELAY_MS = 250;
const INTERSECTION_THRESHOLD = 0.05;

type SceneStatus = "poster" | "loading" | "ready" | "failed";

type NavigatorWithHints = Navigator & {
  connection?: {
    saveData?: boolean;
    addEventListener?: (type: "change", listener: () => void) => void;
    removeEventListener?: (type: "change", listener: () => void) => void;
  };
};

function prefersDataSaving(): boolean {
  return Boolean((navigator as NavigatorWithHints).connection?.saveData);
}

export function HeroScene() {
  const reducedMotion = Boolean(useReducedMotion());
  const traceMotion: TraceMotion = reducedMotion ? "static" : "animate";
  const container = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const traceTimers = useRef<Array<ReturnType<typeof globalThis.setTimeout>>>([]);
  const lockedStageRef = useRef<TraceStage>("idle");
  const autoplayedRef = useRef(false);

  const [wide, setWide] = useState(() => window.matchMedia(WIDE_VIEWPORT).matches);
  const [dataSaving, setDataSaving] = useState(prefersDataSaving);
  const [intersecting, setIntersecting] = useState(true);
  const [documentVisible, setDocumentVisible] = useState(() => document.visibilityState !== "hidden");
  const [sceneStatus, setSceneStatus] = useState<SceneStatus>("poster");
  const [traceStage, setTraceStage] = useState<TraceStage>("idle");
  const [lockedStage, setLockedStage] = useState<TraceStage>("idle");
  const [traceRunning, setTraceRunning] = useState(false);
  const [traceRunId, setTraceRunId] = useState(0);

  const clearTraceTimers = useCallback(() => {
    traceTimers.current.forEach((timer) => globalThis.clearTimeout(timer));
    traceTimers.current = [];
  }, []);

  const cancelTraceSequence = useCallback((restoreLockedStage = true) => {
    clearTraceTimers();
    setTraceRunning(false);
    if (restoreLockedStage) setTraceStage(lockedStageRef.current);
  }, [clearTraceTimers]);

  const runTraceSequence = useCallback(() => {
    clearTraceTimers();
    setTraceRunning(true);
    setTraceStage("idle");
    setTraceRunId((current) => current + 1);

    // Each step starts the next, so a slow frame delays the trace instead of skipping a stage.
    const steps = getTraceStageOffsets();
    const advance = (index: number, elapsedMs: number) => {
      const step = steps[index];
      const atMs = step?.atMs ?? TRACE_SEQUENCE_DURATION_MS;
      traceTimers.current = [globalThis.setTimeout(() => {
        if (step) {
          setTraceStage(step.stage);
          advance(index + 1, atMs);
          return;
        }
        lockedStageRef.current = "prediction";
        setLockedStage("prediction");
        setTraceStage("prediction");
        setTraceRunning(false);
        traceTimers.current = [];
      }, atMs - elapsedMs)];
    };
    advance(0, 0);
  }, [clearTraceTimers]);

  const handlePreview = useCallback((stage: TraceStage) => {
    autoplayedRef.current = true;
    cancelTraceSequence(false);
    setTraceStage(stage);
  }, [cancelTraceSequence]);

  const handlePreviewEnd = useCallback(() => {
    cancelTraceSequence(true);
  }, [cancelTraceSequence]);

  const handleSelectStage = useCallback((stage: TraceStage) => {
    autoplayedRef.current = true;
    cancelTraceSequence(false);
    lockedStageRef.current = stage;
    setLockedStage(stage);
    setTraceStage(stage);
  }, [cancelTraceSequence]);

  const handleReplay = useCallback(() => {
    autoplayedRef.current = true;
    runTraceSequence();
  }, [runTraceSequence]);

  useEffect(() => clearTraceTimers, [clearTraceTimers]);

  useEffect(() => {
    const media = window.matchMedia(WIDE_VIEWPORT);
    const update = () => setWide(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const connection = (navigator as NavigatorWithHints).connection;
    const update = () => setDataSaving(prefersDataSaving());
    connection?.addEventListener?.("change", update);
    return () => connection?.removeEventListener?.("change", update);
  }, []);

  // The still paints first; the film joins it only where it can be shown well.
  useEffect(() => {
    setSceneStatus("poster");
    if (!wide || dataSaving || reducedMotion) return;
    const timer = globalThis.setTimeout(() => setSceneStatus("loading"), FILM_START_DELAY_MS);
    return () => globalThis.clearTimeout(timer);
  }, [dataSaving, reducedMotion, wide]);

  useEffect(() => {
    const node = container.current;
    if (!node || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => setIntersecting(entry?.isIntersecting ?? true),
      { threshold: INTERSECTION_THRESHOLD },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const update = () => setDocumentVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  const active = intersecting && documentVisible;

  // Scrolling through the hero walks the viewer to the clerks' table. The position eases
  // towards the scroll so a mouse wheel does not make the film jump.
  useEffect(() => {
    const section = container.current?.closest<HTMLElement>(".hero-section");
    if (!section || !wide || reducedMotion || !active) return;
    let frame = 0;
    let position = Number(section.style.getPropertyValue("--walk")) || 0;

    const step = () => {
      const distance = section.offsetHeight - window.innerHeight;
      const target = distance > 0 ? Math.min(1, Math.max(0, -section.getBoundingClientRect().top / distance)) : 0;
      position += (target - position) * 0.16;
      const settled = Math.abs(target - position) < 0.001;
      if (settled) position = target;
      section.style.setProperty("--walk", position.toFixed(4));
      section.dataset.walk = position < 0.3 ? "start" : position < 0.72 ? "walking" : "arrived";

      const video = film.current;
      const time = video ? position * Math.max(0, video.duration - 0.05) : 0;
      const filmBehind = video !== null && video.readyState > 0 && Math.abs(video.currentTime - time) > 0.02;
      if (video && filmBehind && !video.seeking) video.currentTime = time;
      frame = settled && !filmBehind ? 0 : requestAnimationFrame(step);
    };
    const wake = () => { if (!frame) frame = requestAnimationFrame(step); };
    const lean = (event: PointerEvent) => {
      section.style.setProperty("--lean-x", (event.clientX / window.innerWidth - 0.5).toFixed(3));
      section.style.setProperty("--lean-y", (event.clientY / window.innerHeight - 0.5).toFixed(3));
    };

    wake();
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake);
    section.addEventListener("pointermove", lean);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
      section.removeEventListener("pointermove", lean);
    };
  }, [active, reducedMotion, sceneStatus, wide]);

  useEffect(() => {
    if (reducedMotion) {
      autoplayedRef.current = true;
      cancelTraceSequence(true);
    }
  }, [cancelTraceSequence, reducedMotion]);

  useEffect(() => {
    if (!active) {
      if (traceRunning) cancelTraceSequence(true);
      return;
    }
    if (reducedMotion || autoplayedRef.current) return;
    autoplayedRef.current = true;
    runTraceSequence();
  }, [active, cancelTraceSequence, reducedMotion, runTraceSequence, traceRunning]);

  return (
    <div
      className="hero-scene-shell"
      data-trace-stage={traceStage}
      data-trace-running={traceRunning ? "true" : "false"}
      data-trace-run-id={traceRunId}
      data-trace-motion={traceMotion}
    >
      <div
        className="hero-scene"
        ref={container}
        role="img"
        aria-label="A painted parliamentary chamber. Lights over the benches show the model reading earlier characters and choosing the next one."
        data-scene-status={sceneStatus}
        data-trace-stage={traceStage}
      >
        <div className="hero-camera">
          {(sceneStatus === "loading" || sceneStatus === "ready") && (
            <video
              ref={film}
              src={chamberWalk}
              muted
              playsInline
              preload="auto"
              tabIndex={-1}
              aria-hidden="true"
              onLoadedData={() => setSceneStatus("ready")}
              onError={() => setSceneStatus("failed")}
            />
          )}
          <SceneFallback
            visible={sceneStatus !== "ready"}
            wide={wide}
            traceStage={traceStage}
            traceMotion={traceMotion}
            traceRunId={traceRunId}
          />
        </div>
      </div>

      <TraceRail
        stage={traceStage}
        lockedStage={lockedStage}
        running={traceRunning}
        runId={traceRunId}
        onPreview={handlePreview}
        onPreviewEnd={handlePreviewEnd}
        onSelect={handleSelectStage}
        onReplay={handleReplay}
      />
    </div>
  );
}
