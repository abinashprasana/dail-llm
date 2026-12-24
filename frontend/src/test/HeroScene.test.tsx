import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TraceMotion, TraceStage } from "../components/heroTrace";
import {
  TRACE_CAPTIONS,
  TRACE_SEQUENCE_DURATION_MS,
  TRACE_START_DELAY_MS,
  TRACE_STEPS,
} from "../components/heroTrace";
import { HeroScene } from "../components/HeroScene";

const sceneState = vi.hoisted(() => ({
  reducedMotion: false,
  reducedSubscribers: new Set<(value: boolean) => void>(),
}));

vi.mock("motion/react", async () => {
  const actual = await vi.importActual<typeof import("motion/react")>("motion/react");
  const React = await import("react");

  return {
    ...actual,
    useReducedMotion: () => {
      const [reduced, setReduced] = React.useState(sceneState.reducedMotion);
      React.useEffect(() => {
        const subscriber = (value: boolean) => setReduced(value);
        sceneState.reducedSubscribers.add(subscriber);
        return () => { sceneState.reducedSubscribers.delete(subscriber); };
      }, []);
      return reduced;
    },
  };
});

type ConnectionNavigator = Navigator & {
  connection?: {
    saveData?: boolean;
    addEventListener?: (type: "change", listener: EventListener) => void;
    removeEventListener?: (type: "change", listener: EventListener) => void;
  };
};

type MediaListener = (event: MediaQueryListEvent) => void;

const originalConnection = Object.getOwnPropertyDescriptor(navigator, "connection");
const originalMatchMedia = Object.getOwnPropertyDescriptor(window, "matchMedia");
const originalPointerEvent = Object.getOwnPropertyDescriptor(window, "PointerEvent");

let viewportMatches = true;
let saveDataEnabled = false;
const viewportListeners = new Set<MediaListener>();
const connectionListeners = new Set<EventListener>();

function restoreOwnProperty(target: object, property: PropertyKey, descriptor?: PropertyDescriptor) {
  if (descriptor) Object.defineProperty(target, property, descriptor);
  else Reflect.deleteProperty(target, property);
}

function viewportMediaQuery(query: string): MediaQueryList {
  return {
    get matches() { return query.includes("min-width") ? viewportMatches : false; },
    media: query,
    onchange: null,
    addListener: vi.fn((listener: MediaListener) => viewportListeners.add(listener)),
    removeListener: vi.fn((listener: MediaListener) => viewportListeners.delete(listener)),
    addEventListener: vi.fn((type: string, listener: EventListenerOrEventListenerObject) => {
      if (type === "change" && typeof listener === "function") viewportListeners.add(listener as MediaListener);
    }),
    removeEventListener: vi.fn((type: string, listener: EventListenerOrEventListenerObject) => {
      if (type === "change" && typeof listener === "function") viewportListeners.delete(listener as MediaListener);
    }),
    dispatchEvent: vi.fn(),
  };
}

function configureBrowser({ saveData = false, wide = true } = {}) {
  viewportMatches = wide;
  saveDataEnabled = saveData;
  Object.defineProperty(navigator, "connection", {
    configurable: true,
    value: {
      get saveData() { return saveDataEnabled; },
      addEventListener: (type: "change", listener: EventListener) => {
        if (type === "change") connectionListeners.add(listener);
      },
      removeEventListener: (type: "change", listener: EventListener) => {
        if (type === "change") connectionListeners.delete(listener);
      },
    } satisfies ConnectionNavigator["connection"],
  });
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn((query: string) => viewportMediaQuery(query)),
  });
  Object.defineProperty(window, "PointerEvent", {
    configurable: true,
    value: class PointerEventMock extends MouseEvent {
      readonly pointerType: string;

      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerType = init.pointerType ?? "";
      }
    },
  });
}

async function advance(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
    await Promise.resolve();
  });
}

const FILM_DELAY_MS = 250;

async function startCapableScene() {
  const rendered = render(<HeroScene />);
  await advance(0);
  return rendered;
}

function setReducedMotion(reduced: boolean) {
  sceneState.reducedMotion = reduced;
  act(() => sceneState.reducedSubscribers.forEach((subscriber) => subscriber(reduced)));
}

function setViewportCapability(wide: boolean) {
  viewportMatches = wide;
  const event = { matches: wide, media: "(min-width: 800px)" } as MediaQueryListEvent;
  act(() => viewportListeners.forEach((listener) => listener(event)));
}

function setDataSaving(enabled: boolean) {
  saveDataEnabled = enabled;
  act(() => connectionListeners.forEach((listener) => listener(new Event("change"))));
}

function shell() {
  return document.querySelector<HTMLElement>(".hero-scene-shell")!;
}

function film() {
  return document.querySelector<HTMLVideoElement>(".hero-scene video");
}

function fallback() {
  return document.querySelector<HTMLElement>(".scene-fallback")!;
}

function expectSynchronizedStage(stage: TraceStage, motion?: TraceMotion) {
  expect(shell()).toHaveAttribute("data-trace-stage", stage);
  expect(document.querySelector(".trace-rail")).toHaveAttribute("data-trace-stage", stage);
  expect(fallback()).toHaveAttribute("data-trace-stage", stage);
  if (motion) expect(fallback()).toHaveAttribute("data-trace-motion", motion);
}

beforeEach(() => {
  vi.useFakeTimers();
  sceneState.reducedMotion = false;
  sceneState.reducedSubscribers.clear();
  viewportListeners.clear();
  connectionListeners.clear();
  configureBrowser();
});

afterEach(() => {
  cleanup();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  restoreOwnProperty(navigator, "connection", originalConnection);
  restoreOwnProperty(window, "matchMedia", originalMatchMedia);
  restoreOwnProperty(window, "PointerEvent", originalPointerEvent);
  Reflect.deleteProperty(document, "visibilityState");
});

describe("parliamentary hero scene", () => {
  it("announces trace captions politely and atomically", async () => {
    sceneState.reducedMotion = true;
    render(<HeroScene />);

    const caption = screen.getByRole("status");
    expect(caption).toHaveAttribute("aria-live", "polite");
    expect(caption).toHaveAttribute("aria-atomic", "true");
    expect(caption).toHaveTextContent(TRACE_CAPTIONS.idle);

    fireEvent.click(screen.getByRole("button", { name: "Eight heads" }));
    expect(caption).toHaveTextContent(TRACE_CAPTIONS.attention);
  });

  it("autoplays the shared trace once and leaves prediction locked", async () => {
    await startCapableScene();
    expect(shell()).toHaveAttribute("data-trace-running", "true");
    expectSynchronizedStage("idle", "animate");

    await advance(TRACE_START_DELAY_MS - 1);
    expectSynchronizedStage("idle", "animate");
    await advance(1);
    expectSynchronizedStage("speaker", "animate");
    await advance(TRACE_STEPS[0].durationMs);
    expectSynchronizedStage("attention", "animate");
    await advance(TRACE_STEPS[1].durationMs);
    expectSynchronizedStage("prediction", "animate");
    await advance(TRACE_STEPS[2].durationMs);

    expect(shell()).toHaveAttribute("data-trace-running", "false");
    expectSynchronizedStage("prediction", "animate");
    expect(screen.getByRole("button", { name: "Next character" })).toHaveAttribute("aria-pressed", "true");
    const completedRunId = shell().dataset.traceRunId;

    await advance(TRACE_SEQUENCE_DURATION_MS + 1);
    expect(shell()).toHaveAttribute("data-trace-running", "false");
    expect(shell()).toHaveAttribute("data-trace-run-id", completedRunId);
    expectSynchronizedStage("prediction", "animate");
  });

  it("previews on hover and focus, restores the lock, and cancels autoplay on selection", async () => {
    await startCapableScene();
    const idle = screen.getByRole("button", { name: /Speaker/i });
    const attention = screen.getByRole("button", { name: /Eight heads/i });
    const prediction = screen.getByRole("button", { name: /Next character/i });

    fireEvent.pointerEnter(attention, { pointerType: "mouse" });
    expect(shell()).toHaveAttribute("data-trace-running", "false");
    expectSynchronizedStage("attention", "animate");
    expect(idle).toHaveAttribute("aria-pressed", "false");
    fireEvent.pointerLeave(attention, { pointerType: "mouse" });
    expectSynchronizedStage("idle", "animate");

    fireEvent.click(idle);
    expectSynchronizedStage("speaker", "animate");
    expect(idle).toHaveAttribute("aria-pressed", "true");
    fireEvent.focus(prediction);
    expectSynchronizedStage("prediction", "animate");
    expect(idle).toHaveAttribute("aria-pressed", "true");
    fireEvent.blur(prediction);
    expectSynchronizedStage("speaker", "animate");

    fireEvent.click(attention);
    await advance(TRACE_SEQUENCE_DURATION_MS + 1);
    expectSynchronizedStage("attention", "animate");
    expect(attention).toHaveAttribute("aria-pressed", "true");
  });

  it("ignores touch pointer hover while preserving click selection", async () => {
    await startCapableScene();
    const attention = screen.getByRole("button", { name: /Eight heads/i });

    fireEvent.pointerEnter(attention, { pointerType: "touch" });
    expect(shell()).toHaveAttribute("data-trace-running", "true");
    expectSynchronizedStage("idle", "animate");

    fireEvent.click(attention);
    expect(shell()).toHaveAttribute("data-trace-running", "false");
    expectSynchronizedStage("attention", "animate");
    expect(attention).toHaveAttribute("aria-pressed", "true");

    fireEvent.pointerLeave(attention, { pointerType: "touch" });
    expectSynchronizedStage("attention", "animate");
  });

  it("replay cancels the current state and follows the shared timings", async () => {
    await startCapableScene();
    fireEvent.click(screen.getByRole("button", { name: "Eight heads" }));
    const previousRunId = Number(shell().dataset.traceRunId);

    fireEvent.click(screen.getByRole("button", { name: "Replay trace" }));
    expect(shell()).toHaveAttribute("data-trace-running", "true");
    expect(Number(shell().dataset.traceRunId)).toBeGreaterThan(previousRunId);
    expectSynchronizedStage("idle", "animate");
    await advance(TRACE_START_DELAY_MS);
    expectSynchronizedStage("speaker", "animate");
    await advance(TRACE_STEPS[0].durationMs);
    expectSynchronizedStage("attention", "animate");
    await advance(TRACE_STEPS[1].durationMs);
    expectSynchronizedStage("prediction", "animate");
    await advance(TRACE_STEPS[2].durationMs);
    expect(shell()).toHaveAttribute("data-trace-running", "false");
    expect(screen.getByRole("button", { name: "Next character" })).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps reduced motion static, skips autoplay, and still supports replay", async () => {
    sceneState.reducedMotion = true;
    render(<HeroScene />);
    await advance(TRACE_SEQUENCE_DURATION_MS + 1_000);

    expect(film()).toBeNull();
    expect(shell()).toHaveAttribute("data-trace-running", "false");
    expectSynchronizedStage("idle", "static");
    fireEvent.click(screen.getByRole("button", { name: "Replay trace" }));
    expect(shell()).toHaveAttribute("data-trace-running", "true");
    expectSynchronizedStage("idle", "static");
    await advance(TRACE_START_DELAY_MS);
    expectSynchronizedStage("speaker", "static");
    await advance(TRACE_STEPS[0].durationMs);
    expectSynchronizedStage("attention", "static");
    await advance(TRACE_STEPS[1].durationMs);
    expectSynchronizedStage("prediction", "static");
    await advance(TRACE_STEPS[2].durationMs);
    expect(shell()).toHaveAttribute("data-trace-running", "false");
    expect(screen.getByRole("button", { name: "Next character" })).toHaveAttribute("aria-pressed", "true");
  });

  it("responds to a live reduced-motion change without replaying autoplay", async () => {
    await startCapableScene();
    const firstRunId = shell().dataset.traceRunId;
    setReducedMotion(true);
    await advance(1);
    expect(film()).toBeNull();
    expect(shell()).toHaveAttribute("data-trace-running", "false");
    expect(fallback()).toHaveAttribute("data-trace-motion", "static");

    setReducedMotion(false);
    await advance(300);
    expect(film()).not.toBeNull();
    await advance(TRACE_SEQUENCE_DURATION_MS + 1);
    expect(shell()).toHaveAttribute("data-trace-running", "false");
    expect(shell()).toHaveAttribute("data-trace-run-id", firstRunId);
  });

  it("keeps the painted still when data saving is on", async () => {
    configureBrowser({ saveData: true });
    render(<HeroScene />);
    await advance(1_500);
    expect(film()).toBeNull();
    expect(screen.getByRole("img", { name: /parliamentary chamber/i })).toBeVisible();
  });

  it("reacts to live viewport and data-saving changes", async () => {
    configureBrowser({ wide: false });
    render(<HeroScene />);
    await advance(300);
    expect(film()).toBeNull();
    setViewportCapability(true);
    await advance(300);
    expect(film()).not.toBeNull();
    setDataSaving(true);
    await advance(1);
    expect(film()).toBeNull();
    setDataSaving(false);
    await advance(300);
    expect(film()).not.toBeNull();
  });

  it("swaps the still for the film once a frame is ready, and back if it fails", async () => {
    await startCapableScene();
    await advance(FILM_DELAY_MS);
    expect(fallback()).toHaveAttribute("data-poster-visible", "true");
    expect(film()).toHaveAttribute("aria-hidden", "true");
    expect(film()).toHaveAttribute("tabindex", "-1");

    fireEvent.loadedData(film()!);
    expect(document.querySelector(".hero-scene")).toHaveAttribute("data-scene-status", "ready");
    expect(fallback()).toHaveAttribute("data-poster-visible", "false");

    fireEvent.error(film()!);
    expect(document.querySelector(".hero-scene")).toHaveAttribute("data-scene-status", "failed");
    expect(film()).toBeNull();
    expect(fallback()).toHaveAttribute("data-poster-visible", "true");
  });

  it("stops the trace when the page is hidden and leaves no timers on unmount", async () => {
    const rendered = await startCapableScene();
    expect(shell()).toHaveAttribute("data-trace-running", "true");
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(shell()).toHaveAttribute("data-trace-running", "false");
    rendered.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
