import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import film from "../media/page-edges.mp4";
import pageEdges from "../media/page-edges.webp";

/** Light crosses the edges of a bound volume once, as the reader arrives. */
export function PositionStatement() {
  const section = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const reducedMotion = Boolean(useReducedMotion());
  const near = useInView(section, { once: true, margin: "600px 0px" });
  const reached = useInView(section, { once: true, amount: 0.5 });

  useEffect(() => {
    if (!reached || !video.current) return;
    // Under five seconds, so the film needs no pause control (WCAG 2.2.2).
    video.current.playbackRate = 1.15;
    video.current.play().catch(() => undefined);
  }, [near, reached]);

  return (
    <section className="position-statement" ref={section} aria-label="Research position">
      <div className="statement-image">
        {near && !reducedMotion
          ? <video ref={video} src={film} poster={pageEdges} muted playsInline preload="auto" tabIndex={-1} aria-hidden="true" />
          : <img src={pageEdges} alt="" width={1600} height={900} loading="lazy" />}
      </div>
      <div className="page-width">
        <p>The Lab shows the 1950 character model. The separate Research pilot tests speech memory and historical change, with its baselines and limits beside the results.</p>
      </div>
    </section>
  );
}
