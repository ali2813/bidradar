# 0008 · Visual design: an estimator's marked-up plan set

**Status:** accepted

## Context

The first UI was a generic admin template: dark top bar, rounded white cards with soft shadows, grey pills, colored score circles. It worked, but it could have been any product, and the most useful information (which parts of a bid fit you) was only on the detail page.

## Decision

Design from the user's own world. Estimators at small trade contractors work from plan sets: they highlight their scope in yellow, redline problems, and read drawing title blocks and legends.

- **Two marks, each with one meaning.** Yellow highlighter means "this matches your company". A red wavy underline means "this rules you out", and red text means time is almost up. Controls are ink; nothing else uses color.
- **Marks carry data.** Each bid row highlights the trade, location and set-aside that earned points: a full stroke for a full match, a thin pass for a partial one. To do that without parsing labels, each score reason now has a `factor` (`naics`, `location`, `setAside`).
- **Ledger rows on one sheet.** Bids are rows in a single bordered list: score, what and where, when it's due. A legend above the list explains the marks.
- **Takeoff and title block.** The detail page shows the score as a quantity takeoff with dotted leaders and a ruled total, and the notice details as a title block of labeled cells.
- **Type.** Public Sans (the U.S. Web Design System typeface) for reading; Big Shoulders Display for the wordmark, page titles and scores. Both self-hosted via Fontsource. Sizes are 12, 14 and 16px plus a 1.125 heading scale; weights are 400, 500 and 600.
- **One animation.** Highlighter strokes draw across the scores when results load: 300ms, 20ms apart, done within about half a second. Turned off under `prefers-reduced-motion`.

### Page patterns

After the first pass, the UI was audited with the VectorLab UI/UX skills. Each page now follows one named pattern:

| Page                    | Pattern      | What that changed                                                                                                                                     |
| ----------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Opportunities, Saved    | List / Index | Search with a visible label, one Filters panel instead of a side rail, active filters as removable chips, pagination always shown, `/` focuses search |
| Feed health             | List / Index | Search over runs, pagination                                                                                                                          |
| Bid detail              | Detail       | Breadcrumb, Save and View on SAM.gov in the header, status line under the title                                                                       |
| Company profile         | Form (page)  | One 640px column, Save and Discard in a sticky bar, `(optional)` labels, a draft kept on the device, a prompt before leaving unsaved changes          |
| Sign in, Create account | Form (auth)  | Centered card with no app chrome; fields checked when you leave them, not while you type                                                              |

Other rules from that audit: every control is at least 44px tall, layout uses an 8px grid, there are only two viewport queries (narrow below 768px, and everything wider), and errors say what happened and what to do, with technical detail behind a Copy error details button.

The plan and tokens are at the top of `apps/web/src/styles.css`.

## Consequences

- Most selectors the tests use (`.badge`, `.result-count`, roles, labels, test IDs) were kept. Tests changed where the UI did: filters are opened before use, the Save toggle is checked through `aria-pressed` (its label stays "Save"), sign-up errors are read from the field they belong to, and the feed health test compares the newest run instead of counting rows.
- New tests cover the Filters panel (Escape returns focus), filter chips, `/` for search, blur-first validation, and the profile's leave prompt and draft.
- The `factor` field is an API contract change; the API and unit tests assert it.
- Marks are not color-only: highlighted and redlined facts also carry screen-reader text ("matches your profile", "rules you out"), and the two marks differ in shape.
