# 0008 · Visual design: an estimator's marked-up plan set

**Status:** accepted

## Context

The first UI was a generic admin template: dark top bar, rounded white cards with soft shadows, grey pills, colored score circles. It worked, but it could have been any product, and the most useful information (which parts of a bid fit you) was only on the detail page.

## Decision

Design from the user's own world. Estimators at small trade contractors work from plan sets: they highlight their scope in yellow, redline problems, and read drawing title blocks and legends.

- **Two marks, each with one meaning.** Yellow highlighter means "this matches your company". A red wavy underline means "this rules you out", and red text means time is almost up. Nothing else on the page uses color.
- **Marks carry data.** Each bid row highlights the trade, location and set-aside that earned points: a full stroke for a full match, a thin pass for a partial one. To do that without parsing labels, each score reason now has a `factor` (`naics`, `location`, `setAside`).
- **Ledger, not cards.** Bids are rows on one ruled sheet: score, what and where, when it's due.
- **Takeoff and title block.** The detail page shows the score as a quantity takeoff with dotted leaders and a ruled total, and the notice details as a title block of labeled cells.
- **Type.** Public Sans (the U.S. Web Design System typeface, the one federal sites use) for reading; Big Shoulders Display, a condensed civic face, for the wordmark, page titles and scores. Both self-hosted via Fontsource, so no third-party font requests.
- **One motion.** Highlighter strokes draw across the scores when results load. Turned off under `prefers-reduced-motion`.

The plan and tokens are at the top of `apps/web/src/styles.css`.

## Consequences

- Selectors the tests use (`.badge`, `.result-count`, roles, labels, test IDs) were kept, so the UI suite didn't need rewriting. One locator changed: trade checkboxes are named `238220 Plumbing…` instead of `238220 · Plumbing…`.
- The `factor` field is an API contract change; the API and unit tests assert it.
- Marks are not color-only: highlighted and redlined facts also carry screen-reader text ("matches your profile", "rules you out"), and the two marks differ in shape.
