import { useInView } from "motion/react";
import { useRef } from "react";
import recorded from "../recorded-prediction.json";
import bookClosed from "../media/book-closed.webp";
import bookOpen from "../media/book-open.webp";
import card from "../media/card.webp";
import composingTray from "../media/composing-tray.webp";
import drawer from "../media/drawer.webp";
import sheet1 from "../media/sheet-1.webp";
import sheet2 from "../media/sheet-2.webp";
import sheet3 from "../media/sheet-3.webp";
import sheet4 from "../media/sheet-4.webp";
import sortBrass from "../media/sort-brass.webp";
import sortLead from "../media/sort-lead.webp";
import "../record-objects.css";

const setWord = [...Array.from(recorded.prompt).slice(-5), recorded.predictions[0].label];

// Ruled lines that follow the perspective of the two painted pages.
const pageLines = Array.from({ length: 9 }, (_, row) => {
  const depth = 0.13 + row * 0.072;
  const slope = (depth - 0.05) / 0.725;
  const y = depth * 555;
  const short = row === 5 ? 90 : 0;
  return {
    left: `M${190 - slope * 70} ${y}Q290 ${y - 9} ${418 - short} ${y}`,
    right: `M${512 + slope * 176} ${y}Q${640 + slope * 60} ${y - 9} ${724 + slope * 58 - short / 2} ${y}`,
  };
});

export type ObjectName = "book" | "type" | "drawer";

function Book() {
  return (
    <>
      <img className="book-open" src={bookOpen} alt="" width={900} height={555} />
      <svg className="book-lines" viewBox="0 0 900 555">
        <path className="book-mark" d={pageLines[3].left} pathLength="1" />
        <path className="book-mark" d={pageLines[4].left} pathLength="1" />
        {pageLines.map((line, index) => (
          <g key={index} style={{ animationDelay: `${650 + index * 45}ms` }}><path d={line.left} /><path d={line.right} /></g>
        ))}
      </svg>
      <img className="book-closed" src={bookClosed} alt="" width={560} height={843} />
    </>
  );
}

function Type() {
  return (
    <>
      <img className="tray" src={composingTray} alt="" width={1300} height={234} />
      {setWord.map((letter, index) => (
        <span className={`sort${index === 5 ? " is-next" : ""}`} key={index} style={{ left: `${27 + index * 10.4}%`, animationDelay: `${150 + index * 110 + (index === 5 ? 500 : 0)}ms` }}>
          <img src={sortBrass} alt="" width={200} height={530} />
          <b>{letter}</b>
        </span>
      ))}
      <span className="sort is-unknown" style={{ left: "79%", animationDelay: "700ms" }}>
        <img src={sortLead} alt="" width={200} height={533} /><b>?</b>
      </span>
    </>
  );
}

function Drawer() {
  return (
    <>
      <img className="drawer" src={drawer} alt="" width={820} height={690} />
      {[0, 1, 2].map((index) => (
        <span className="drawer-card" key={index} style={{ animationDelay: `${150 + index * 130}ms`, left: `${36 + index * 5.5}%`, bottom: `${41 - index * 5.5}%` }}>
          <img src={card} alt="" width={640} height={465} />
          {index === 2 && <svg viewBox="0 0 640 465"><path d="M80 175H520M80 235H560M80 295H470M80 355H350" /><path className="is-marked" d="M80 235H560" /></svg>}
        </span>
      ))}
      <img className="drawer drawer-front" src={drawer} alt="" width={820} height={690} />
    </>
  );
}

const objects = { book: Book, type: Type, drawer: Drawer };

/** A painted object that performs once when reached. Change `run` to replay it. */
export function RecordObject({ name, run = 0 }: { name: ObjectName; run?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.45 });
  const Object = objects[name];
  return (
    <span className={`record-object is-${name}${seen ? " is-playing" : ""}`} ref={ref} aria-hidden="true">
      <span className="record-object-stage" key={run}><Object /></span>
    </span>
  );
}

const sheets = [sheet1, sheet2, sheet3, sheet4];

export interface LooseSheet {
  sheet: 1 | 2 | 3 | 4;
  /** Position from the left edge, in percent of the page. */
  x: number;
  /** Resting offset from the section edge, in pixels. */
  y: number;
  width: number;
  turn: number;
  /** How far the sheet travels while the edge crosses the screen, in pixels. */
  travel: number;
}

/** Sheets of the record that drift across the edge between two sections as the page scrolls. */
export function LooseSheets({ items }: { items: LooseSheet[] }) {
  return (
    <div className="loose-sheets" aria-hidden="true">
      {items.map((item, index) => (
        <img
          key={index}
          src={sheets[item.sheet - 1]}
          alt=""
          loading="lazy"
          width={360}
          height={300}
          style={{ left: `${item.x}%`, top: item.y, width: item.width, "--turn": `${item.turn}deg`, "--travel": `${item.travel}px` } as React.CSSProperties}
        />
      ))}
    </div>
  );
}
