import { TrainingCurves } from "../components/TrainingCurves";
import { Seal } from "../components/Seal";
import { ArchiveYears } from "../components/ArchiveYears";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextCharacters } from "../components/NextCharacters";
import PredictionWalkthrough from "../components/PredictionWalkthrough";
import { YearTimeline } from "../components/YearTimeline";
import { excerpt, markTerms, searchTerms } from "../highlight";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("search highlighting", () => {
  it("marks searched words without accents or case, and ignores question words", () => {
    const terms = searchTerms("What was said about Éire housing in 2025?");
    expect([...terms]).toEqual(["eire", "housing"]);
    const parts = markTerms("Housing in Eire, not householding", terms);
    expect(parts.filter((part) => part.match).map((part) => part.text)).toEqual(["Housing", "Eire"]);
    expect(parts.map((part) => part.text).join("")).toBe("Housing in Eire, not householding");
  });

  it("opens a long passage near the first match and ends on a whole word", () => {
    const text = `${"filler words ".repeat(100)}broadband ${"after that ".repeat(100)}`;
    const shown = excerpt(text, searchTerms("broadband"));
    expect(shown).toContain("broadband");
    expect(shown).toMatch(/^….*(after|that)…$/);
  });
});

describe("year timeline", () => {
  const years = [2023, 2024, 2025].map((year) => ({ year, days: 90, passages: 1000 }));

  it("selects a year, extends it from the keyboard, and clears it", () => {
    const onSelect = vi.fn();
    const props = { years, resultDates: ["2024-05-01"], onSelect };
    const { rerender } = render(<YearTimeline {...props} start="" end="" />);
    const middle = screen.getByRole("button", { name: /^2024: 1,000 speeches, 1 of these results/ });
    fireEvent.click(middle);
    expect(onSelect).toHaveBeenLastCalledWith("2024", "2024");
    fireEvent.keyDown(middle, { key: "ArrowRight", shiftKey: true });
    expect(onSelect).toHaveBeenLastCalledWith("2024", "2025");
    expect(screen.getByRole("button", { name: /^2025/ })).toHaveFocus();
    rerender(<YearTimeline {...props} start="2024-01-01" end="2024-12-31" />);
    expect(middle).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(middle);
    expect(onSelect).toHaveBeenLastCalledWith(null, null);
  });
});

describe("prediction walkthrough", () => {
  it("shows each recorded step and reads out the chosen character", () => {
    render(<PredictionWalkthrough />);
    expect(screen.getByRole("status")).toHaveTextContent("is number 68 in the vocabulary");
    fireEvent.click(screen.getByRole("button", { name: /^Attention/ }));
    fireEvent.click(screen.getByRole("button", { name: "Head 3" }));
    expect(screen.getByRole("status")).toHaveTextContent("Head 3 gives “n” 6.3%");
    fireEvent.click(screen.getByRole("button", { name: /^Next character/ }));
    expect(screen.getByRole("status")).toHaveTextContent("expects “c” with 92.2%");
  });
});

describe("live next characters", () => {
  it("waits for a pause, adds a chosen character, and keeps results when limited", async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn(async () => Response.json({
      prompt: "In this Hous", predictions: [{ character: "e", label: "e", probability: 0.98 }], filtered_characters: [],
    }));
    vi.stubGlobal("fetch", fetcher);
    const onAppend = vi.fn();
    const { rerender } = render(<NextCharacters prompt="In this Hou" onAppend={onAppend} />);
    rerender(<NextCharacters prompt="In this Hous" onAppend={onAppend} />);
    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(fetcher).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Add e, 98.0% probability" }));
    expect(onAppend).toHaveBeenCalledWith("e");
    fetcher.mockImplementation(async () => Response.json({ detail: "Busy" }, { status: 429 }));
    rerender(<NextCharacters prompt="In this House" onAppend={onAppend} />);
    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(screen.getByText(/Paused for a moment/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Add e/ })).toBeInTheDocument();
  });
});

describe("archive years", () => {
  it("draws every archive year and marks the ones each model used", () => {
    render(<ArchiveYears selected="1950-02-15" />);
    const figure = screen.getByRole("img", { name: /1919 to 2013.*1950.*2008 to 2011/ });
    expect(figure.querySelectorAll(".archive-years-ticks i")).toHaveLength(95);
    expect(figure.querySelectorAll(".is-model")).toHaveLength(1);
    expect(figure.querySelectorAll(".is-pilot")).toHaveLength(4);
  });
});

describe("training curves", () => {
  it("states the recorded start and end, and where the values come from", () => {
    render(<TrainingCurves />);
    expect(screen.getByRole("img", { name: /Training falls from 2.34 at step 200 to 1.10 at step 2000/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "loss" })).toHaveAttribute("href", "/research/loss.png");
  });
});

describe("logo", () => {
  it("assembles once per visit in the header", () => {
    const { container, unmount } = render(<Seal />);
    const first = container.querySelector(".seal")!;
    expect(first).toHaveClass("is-building");
    expect(first).toHaveAttribute("aria-hidden", "true");
    unmount();
    const again = render(<Seal />);
    expect(again.container.querySelector(".seal")).not.toHaveClass("is-building");
  });
});
