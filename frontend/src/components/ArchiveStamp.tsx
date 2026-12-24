import { motion } from "motion/react";

const ease = [0.22, 1, 0.36, 1] as const;

export function ArchiveStamp({ reducedMotion }: { reducedMotion: boolean }) {
  const impression = reducedMotion
    ? { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { duration: 0.18 } } }
    : { hidden: { opacity: 1 }, visible: { opacity: 1 } };
  const ink = reducedMotion
    ? { hidden: { opacity: 1 }, visible: { opacity: 1 } }
    : {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { delay: 0.5, duration: 0.28, ease } },
      };
  const border = reducedMotion
    ? { hidden: { opacity: 1, pathLength: 1 }, visible: { opacity: 1, pathLength: 1 } }
    : {
        hidden: { opacity: 0, pathLength: 0 },
        visible: { opacity: 1, pathLength: 1, transition: { delay: 0.5, duration: 0.28, ease } },
      };

  return (
    <div
      className="archive-stamp"
      role="note"
      aria-label="Dataset source: Harvard Dataverse, record DVN/6MZN76."
    >
      <motion.div
        className="archive-stamp-sequence"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.65 }}
        variants={{ hidden: {}, visible: {} }}
      >
        <motion.div className="archive-stamp-impression" variants={impression} aria-hidden="true">
          <svg viewBox="0 0 176 62" preserveAspectRatio="none" focusable="false" aria-hidden="true">
            <motion.path
              className="archive-stamp-border"
              d="M8 3H168Q173 3 173 8V54Q173 59 168 59H8Q3 59 3 54V8Q3 3 8 3Z"
              fill="none"
              variants={border}
            />
            <motion.g className="archive-stamp-defects" variants={ink}>
              <rect x="8" y="8" width="160" height="46" rx="2" />
              <path d="M31 3h5M120 59h7M173 36v5M3 17v3" />
              <circle cx="15" cy="57" r="1.4" />
              <circle cx="171" cy="13" r="1.3" />
            </motion.g>
          </svg>
          <motion.span className="archive-stamp-copy" variants={ink}>
            <span>Harvard Dataverse</span>
            <span>DVN/6MZN76</span>
          </motion.span>
        </motion.div>
        {!reducedMotion && (
          <motion.div
            className="archive-stamp-press"
            aria-hidden="true"
            variants={{
              hidden: { x: 36, y: 28, scaleY: 1, opacity: 0 },
              visible: {
                x: [36, 0, -2, 0, 0, -18],
                y: [28, 0, 2, 9, 9, -30],
                scaleY: [1, 1, 1, 0.985, 0.985, 1],
                opacity: [0, 1, 1, 1, 1, 0],
                transition: {
                  duration: 1.08,
                  times: [0, 0.2963, 0.4259, 0.5185, 0.5741, 1],
                  ease,
                },
              },
            }}
          >
            <motion.span
              className="archive-stamp-press-shadow"
              variants={{
                hidden: { opacity: 0, scaleX: 1.12 },
                visible: {
                  opacity: [0, 0.35, 0.35, 0.62, 0.4, 0],
                  scaleX: [1.12, 1, 1, 0.72, 0.84, 1],
                  transition: {
                    duration: 1.08,
                    times: [0, 0.2963, 0.4259, 0.5185, 0.5741, 1],
                    ease,
                  },
                },
              }}
            />
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
