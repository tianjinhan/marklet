# How anchoring works

This page describes how Marklet decides where a saved quote lives on a page, and how it finds that spot again later. It documents the current implementation in `src/lib/anchor.ts`, with the rendering side in `src/content/index.ts`. If you change either file, update this page in the same pull request.

The problem is not "remember which characters were selected". It is "find the same sentence again in a document that has been re-rendered, re-ordered, translated or rewritten since".

## What a card stores

`ClipSource.anchor` is a `TextAnchor`:

| Field | What it holds | Why |
| --- | --- | --- |
| `exact` | The selected text, verbatim | Readable, searchable, and what most recovery starts from |
| `prefix` | Up to 32 characters immediately before the selection | Tells apart two identical sentences in one page |
| `suffix` | Up to 32 characters immediately after | Same, for the trailing edge |
| `textOffset` | Character offset of `exact` in the page's concatenated text | Fast path, and the tie-breaker when context matches equally |

`exact` alone is not enough: a page can contain the same sentence twice ("详见上文" appears in three sections). `prefix` and `suffix` are what make the second and third occurrences distinguishable.

## The text map

`buildTextMap(root)` walks every text node under `document.body` with a `TreeWalker`, concatenates their values into one string, and records the `[start, end)` span of each node inside it. Anchors are expressed in this coordinate space, not in DOM paths, so an offset survives a node being split or merged.

Accepted nodes:

- text nodes whose parent is not in `SCRIPT`, `STYLE`, `NOSCRIPT`, `TEMPLATE`, `TEXTAREA`, `SELECT`, `OPTION`, `HEAD`, `META`, `LINK`, `TITLE`
- text nodes whose value is not pure whitespace
- text nodes whose parent is visible: `offsetParent !== null`, or the parent is `BODY`, or it is `position: fixed`

Two consequences worth knowing:

**Text inside `[data-marklet]` elements is not excluded.** Marklet paints highlights with the CSS Custom Highlight API, which does not change the DOM, so a highlighted page has exactly the same text as an unhighlighted one. An earlier version did exclude Marklet's own wrappers; because wrapper `<mark>` elements split text nodes, every offset after the first highlight shifted, and anchors saved on an already-highlighted page could not be resolved afterwards. If highlights are ever changed to DOM wrappers, this function has to compensate.

**Only `document.body` is walked.** Text inside a shadow root, an `<iframe>` or a canvas is not part of the map. A quote captured in those places will not be re-applied.

The map is rebuilt lazily: `mapDirty` is set by mutations and by every fresh clip load, and rendering happens after a 1200 ms debounce, skipped while the tab is hidden.

## Capture

`captureAnchor(range, map)` runs when the user saves a selection.

1. The range's `startContainer` must be a text node that the map already knows about; otherwise no anchor is stored. The card is still saved, without a page highlight.
2. Candidate 1 is `range.toString()`. It is accepted if `map.text` contains it verbatim at `textOffset`.
3. Candidate 2 is the remainder of the start text node, from `startOffset` to the end of its value. A selection that starts mid-node and continues into other elements produces a different string from `range.toString()`; the remaining chunk is usually a clean prefix of the map text.
4. Last resort: take the first 60 characters of the trimmed remainder (minimum 8), search for it starting 200 characters before `textOffset`, and use the first hit. This keeps the leading part of a messy cross-element selection readable, at the cost of a shorter `exact`.

Whichever candidate wins, `prefix` and `suffix` are sliced from the map around it, and `textOffset` is set to where it actually matched — not to where the selection started.

## Resolve

`resolveAnchor(anchor, map)` runs on every repaint, for every card that belongs to the current page.

1. **Fast path.** If `map.text` still has `exact` at `textOffset`, score the context there. A score of 4 or more returns immediately. A lower score keeps the offset as a candidate instead of trusting it.
2. **Search.** Otherwise every occurrence of `exact` is scored, and the best score wins. Ties are broken by distance to the stored `textOffset`.
3. **Split.** `makeParts` cuts `[offset, offset + exact.length)` against the node spans, so one anchor that crosses an inline `<a>`, `<strong>` or a paragraph boundary returns several `{node, startOffset, endOffset}` parts. They are painted as one highlight.

Scoring is deliberately blunt:

| Condition | Points |
| --- | --- |
| `prefix` matches the 32 characters before the occurrence exactly (`endsWith`) | +4 |
| `prefix` is at least 4 characters and its last 8 are contained in that window | +1 |
| `suffix` matches the 32 characters after exactly (`startsWith`) | +4 |
| `suffix` is at least 4 characters and its first 8 are contained in that window | +1 |

So a candidate with both edges intact scores 8 and cannot lose to a bare offset. A candidate with one edge intact scores 4, which is the fast-path threshold. Partial matches score 2 or less and are only accepted when nothing better exists.

## Constants

| Constant | Value | Where |
| --- | --- | --- |
| Context length for `prefix`/`suffix` | 32 characters | `CONTEXT_LEN` |
| Fast-path confidence threshold | 4 | `resolveAnchor` |
| Partial-match probe | first or last 8 characters | `contextScore` |
| Fallback head length | 60 characters, minimum 8 | `captureAnchor` |
| Fallback search window | 200 characters before the offset | `captureAnchor` |
| Repaint debounce | 1200 ms | `watchMutations` |

## When recovery fails

None of these lose the card. The card stays in the library, keeps its quote and note, and opens the source URL; only the in-page highlight is missing.

- The quoted text no longer exists on the page — an edited article, a rewritten headline, a page replaced by a login wall.
- The same text exists several times and neither edge survived the change, so scoring picks one of the look-alikes.
- The text lives in a shadow root, an iframe, an image, or a canvas.
- A single-page app swapped the whole body without changing the URL, and the new content does not contain the quote.
- The browser lacks the CSS Custom Highlight API; the extension then saves and searches normally but does not paint. Marklet requires Chrome or Edge 116, which have it.

## Relationship to Text Fragments

The "open source" action builds a `#:~:text=` fragment (`textFragmentUrl` in `src/lib/url.ts`): the full quote when it is short, otherwise its first and last few characters. That fragment is understood by other browsers and apps, which makes it the right thing to put in a link you share.

It is not what Marklet uses for its own highlights. A text fragment is resolved by the browser once, on navigation, cannot mark several places at once, and is not stored anywhere Marklet can query. Local rendering uses the stored anchor plus the text map instead.

## Changes that will move every offset

- Wrapping page text in elements (switching away from the CSS Custom Highlight API).
- Inserting visible text into the body: banners, badges, counters.
- Trimming or normalising text inside `buildTextMap` — the map must mirror the page character for character.
- Changing `SKIP_TAGS`, or the visibility check, which changes how much text enters the map.
