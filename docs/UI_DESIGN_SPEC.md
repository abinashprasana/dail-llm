# Dáil LLM interface specification

## Design direction

The site follows one speech from the chamber into print. Painted scenes and objects share one ink, gouache and brass style, with Newsreader headings and Manrope interface text on all four routes. The chamber is an illustration of the character model's prediction path. It is not a depiction of a real debate or a source for answers.

The home page introduces three routes in this order: Ask the debates, Model Lab, and Research. Each route has a different evidence boundary. Ask links to Official Report passages from the index connected to the deployment. Model Lab runs the 1950 character model. Research shows a separate pilot on selected 2008–2011 debates.

The [Figma composition boards](https://www.figma.com/design/JJLUiML9v4pLBfOzKfe7Ro) show editable desktop and mobile layouts for all four routes, plus shared colour foundations and a primary button component. They predate the December colour and layout changes. The running application remains the reference for exact spacing, responsive behaviour, and the chamber illustration.

## Foundations

Each colour has one job. A section picks its surface with the `on-dark` or `on-light` class in `frontend/src/styles.css`, and every component inside it reads the same variables.

| Role | Dark | Light |
| --- | --- | --- |
| Page / raised / strong | `#0b1326` / `#14213f` / `#1e3464` | `#f6eddb` / `#fcf8ee` / `#e9ddc4` |
| Secondary text | `#bcc6da` | `#454c62` |
| Brass: actions and predictions | `#dfb661` | `#785210` |
| Blue: data and the model | `#93b8f5` | `#24468f` |
| Oxblood: the quoted record and search matches | `#f2967e` | `#8c2f22` |

Two more surfaces extend the dark set: `on-blue` (`#1c3773`, the carpet) and `on-mahogany` (`#2c1410`, the benches). The Overview moves from midnight hero to blue paths, mahogany statement, midnight walkthrough, parchment data, midnight memory, cream evidence, mahogany invitation, and midnight footer. Ask, Lab and Research open with a blue, mahogany and midnight banner. The palette is a design choice; it does not claim to reproduce the colours of the real chamber.

The smallest text is 12 px. The page width is at most 1180 px, and reading text is usually limited to about 65 characters per line. Text and form-control contrast must meet WCAG AA. Chart fills on light surfaces are `#2b55a8`, `#b0660f`, and neutral `#868b99` for reference values.

## Logo

The mark is a "D" that is also the chamber from above: a brass front desk and five benches around the blue carpet, with a light at the table. `Seal.tsx` draws it. In the header it assembles once per visit; pointing at it sends the light round the benches. In the footer it assembles when reached. The browser icon joins the benches into one curve so it stays clear at 16 px. The harp and shamrock are [protected State emblems](https://www.ipoi.gov.ie/en/types-of-ip/trade-marks/understanding-trade-marks/use-of-state-emblems/) and must not be used.

## Page composition

- **Overview:** hero with the painted chamber and four model facts, where scrolling walks to the clerks' table; three paths drawn as a book, a tray of type and a card drawer; a statement over a film of page edges; one recorded prediction set in brass type; the archive record typeset on a painted portfolio, beside a ruler of the years each model used; the speech-memory sequence; accuracy as 100 pieces of type; an invitation to the Lab.
- **Ask:** the question form sits beside a chart of speeches per year. Selecting years fills the date fields, and results are counted above their year. Without a generated answer, passages appear once in a single column. With one, the answer sits beside its numbered sources. Searched words are highlighted. The chart is hidden when the index does not report yearly counts.
- **Lab:** next-character probabilities update as the prompt changes, and choosing one adds it to the prompt. The attention grid names its rows and columns for prompts up to 40 characters and shades the text that the chosen character reads. It opens on one real result. Training curves are redrawn from `frontend/src/training-curves.json`, which was measured from the saved plots because the raw values were not kept; the page says so and links to the originals.
- **Research:** a light reading layout with a diagram for each study. Charts repeat the figures in the published release, and the exact values stay in the tables below them.

## Images

The paintings, cut-out objects, paper texture and two films in `frontend/src/media/` were generated with Higgsfield, then cropped and compressed locally. `knot.svg` and all letters, lines and lights over the paintings are drawn in code. The images show no people or readable documents, and the Overview says that they are AI-generated illustrations.

The walkthrough data in `frontend/src/recorded-prediction.json` comes from the published checkpoint. Run `python -m scripts.record_prediction` to record it again after a checkpoint change.

## States and motion

Search distinguishes loading, unavailable index, valid search, request error, cited excerpts without a generated answer, generated answer, and insufficient evidence. Coverage comes from the connected API response. The interface never substitutes the larger local corpus count for a public sample.

Interface transitions use 160–240 ms easing, and nothing loops except loading indicators. The chamber prediction trace plays once, supports replay, and stops when out of view or when the tab is hidden. The chamber film loads only on wide landscape screens without reduced motion or data saving; scrolling moves it, and it never plays by itself. Everywhere else the painted still is used. The page-edge film plays once. Reduced motion shows every scene in its finished state. Search results appear immediately, without staged animation. Live predictions wait for a 400 ms pause in typing, have their own request allowance, and keep the last result when that allowance is reached.

## Review checklist

Review desktop, tablet, and phone widths for all four routes. Check 200% zoom, keyboard focus order, mobile navigation, date errors, source expansion, long Unicode passages, reduced motion, data saving, and a film that fails to load. Run lint, unit tests, production build with bundle limits, and browser accessibility and screenshot checks. Update visual baselines only after inspecting the new images.
