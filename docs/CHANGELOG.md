# Changelog

History of implementation passes on this dashboard. Current architecture
lives in `docs/ARCHITECTURE.md` — this file is the "what changed and
when," kept separate so the architecture doc stays a clean current-state
reference instead of accumulating history inline. File names and section numbers in
an entry are those of that time.

## Pass 1 — Module mapping & runtime config

Migrated from an earlier React/Vite implementation to this Angular 18
app. All prior metrics preserved or extended.

1. **Queue Displays extended.** Added CWD/MAD/ACT/SLA to `Queue`,
   `CsqDto` gained a `timings` sub-object (`QueueTimingStatsDto`) and its
   already-declared-but-unused `serviceMetrics` field is now actually
   mapped. `CsqStats.json` rewritten to match.
2. **Call Summary Displays refocused** to exactly
   Abandoned/Incoming/Outbound/Answered. The previous panel's AWD (avg
   wait) and AHT (avg talk) tiles were relocated — not dropped — to the
   new KPI Metrics module.
3. **FCR added** as a new KPI, mocked pending a real backend field (see
   `docs/ARCHITECTURE.md` §11).
4. **Agent Summary — "only first item works" investigated, not
   reproduced.** Reviewed the `@for`/`track` expression, OnPush setup,
   and the full mapper pipeline; every fixture agent rendered correctly.
   Hardened anyway (simplified `track` to a plain `agent.id` expression,
   guarded a blank name) and added a dedicated regression test
   (`agent-summary.component.spec.ts`) asserting all rows render, not
   just the first.
5. **`Agent.inboundCalls` / `Agent.outboundCalls` now mapped** — the
   underlying data already existed on the wire but the old mapper
   dropped it; needed to power Top Inbound/Outbound Agent.
6. **Top Inbound Agent / Top Outbound Agent implemented** with genuine
   dynamic-max tracking (only rises, never falls on a quiet poll tick)
   and a 24-hour reset window. See `core/state/top-agent-tracker.ts` and
   the two signal bugs below.
7. **Runtime config actually wired up.** Before this pass,
   `assets/config.json` existed but had no effect — `app.config.ts` now
   registers the `APP_INITIALIZER` that loads it.
8. **Test infrastructure added.** `angular.json` had no `test` target at
   all; added it, plus `karma.conf.js` and `tsconfig.spec.json`, and the
   initial spec suite.
9. **`.gitignore` added** — was missing (`node_modules`, `dist`,
   `coverage`, `.angular/cache` were previously untracked-ignore-less).

**Two real signal bugs caught by running the suite, not just
type-checking** — now documented as gotchas in
`docs/ARCHITECTURE.md` §6.1:

- `TopAgentBase` initially threw `NG0600` (writing to a signal from
  inside a `computed()`), from constructing the tracker lazily inside a
  `computed()` read.
- After fixing that, the `top` value froze at `null` forever: a
  `computed(() => this.trackerInstance?.top() ?? null)` short-circuits
  via `?.` on its _first_ evaluation, so it records zero reactive
  dependencies that time — Angular then treats it as constant and never
  recomputes it. Fixed by having the effect write into a plain owned
  `signal()` instead.

## Pass 2 — UI refinement

1. **"Resets every 24h" caption removed** from the Top Inbound/Outbound
   Agent cards. The underlying 24-hour reset logic in `TopAgentTracker`
   is unchanged — this only removed the on-screen caption.
2. **Queue Displays redesigned**: both panels now show the full
   9-parameter set as a single-column list instead of a table row or
   grid, fixing a horizontal-overflow bug reproduced at 1512px width.
3. **Icons added to Call Summary Displays.** `MetricTileComponent`
   gained an optional `icon` input (a Tabler webfont class, e.g.
   `ti-phone-incoming`), wired into all four tiles: Incoming
   (`ti-phone-incoming`), Outbound (`ti-phone-outgoing`), Answered
   (`ti-phone-check`), Abandoned (`ti-phone-x`). The icon webfont is
   loaded from a CDN in `index.html`.

## Pass 3 — Queue aggregation and icon styling

1. **Queue Displays no longer broken down by queue name.** Both
   "Waiting Queue" and "Serving Queue" now show one aggregated set of
   all nine parameters instead of a block per queue (Sales/Support/
   Billing no longer appear on the board directly) — see
   `docs/ARCHITECTURE.md` §10 for the sum/max/weighted-average rules.
2. **Call Summary icons restyled**: moved from a small glyph beside the
   label to a large (`clamp(1.75rem, 1.3rem + 1.6vw, 2.75rem)`),
   colorful icon underneath the value. `MetricTileComponent` gained an
   `iconColorVar` input so each tile gets a distinct color drawn from
   the existing token set: Incoming → `--color-status-accent` (blue),
   Outbound → `--color-status-warning` (amber), Answered →
   `--color-status-normal` (green), Abandoned →
   `--color-status-critical` (red).

## Pass 4 — Queue stat layout: column, not grid

1. **Queue Displays changed from a 3×3 grid to a single-column list.**
   The nine aggregated parameters in both "Waiting Queue" and "Serving
   Queue" now render as nine full-width rows stacked vertically
   (`.stat-list` in `queue-list.component.scss`), not a 3-column grid —
   a pure layout change, aggregation math unaffected. Reduces
   horizontal-overflow risk further versus the grid version.

## Pass 5 — UI audit: correctness bug fixes

Full-project UI review; these four were confirmed as bugs (misleading
or missing rendered output, not style/a11y polish) and fixed. A11y and
best-practice findings from the same audit were logged but intentionally
left unfixed this pass, per request.

1. **SLA Gauge and KPI FCR tile no longer show a false "all clear" on
   load.** Both previously defaulted severity to "100%/best-case" when
   `metrics`/`serviceMetrics` was `null`, while the _displayed_ value
   defaulted to `0`. Net effect: on every fresh page load, and for the
   duration of any real backend outage, the SLA ring showed a green
   `0%` and the FCR tile an uncolored `0%` — both looking like readings,
   not like "no data yet". `SlaGaugeComponent` and `KpiMetricsComponent`
   now gate severity behind an explicit `hasData()`/`hasFcrData()` check
   and render `—` instead of a fabricated `0`/`0%` until real data
   arrives, matching the empty-state convention already used by Call
   Summary Displays and Queue Displays.
2. **KPI Metrics' "Calls in queue" tile restored.** It was commented
   out in the template while still being computed
   (`callsWaitingSeverity`) and still documented in this component's own
   header comment and covered by its spec (`kpi-metrics.component.spec.ts`
   asserts the text `'Calls in queue'` is present) — the spec should
   have been failing. Uncommented; no logic changes.
3. **AgentStateDonutComponent now renders the center total it already
   computes.** `total` (the literal sum of ready + talking + notReady)
   was computed and covered by a dedicated spec assertion, but the
   template never placed it in the ring — the donut rendered with an
   empty hollow center. Added a `.ring-total` element, absolutely
   positioned over the (now wrapped) SVG ring.
4. **Queue Displays: warning and critical severities are visually
   distinct again.** `.stat-value--warn` applied to any
   non-normal severity and was hardcoded to the critical/red token, so
   a merely-elevated stat (e.g. abandon ratio past its warning floor but
   not its critical one) looked identical to an actually-critical one.
   Split into `.stat-value--warning` (amber) and `.stat-value--critical`
   (red), matching the three-tier severity treatment already used
   correctly by `MetricTileComponent` elsewhere on the board.

## Pass 6 — Column 2 height rebalance (Queue Displays vs. Agent State/Agent of the Month)

Reported with a screenshot: Waiting/Serving Queue titles visually
overlapping "Inbound" (the first stat row), and Agent State/Agent of the
Month sitting in a much taller box than their content needs.

1. **Root cause.** `queue-list.component.scss`'s `.stat-list` centered
   its nine rows (`justify-content: center`) inside a panel with
   `overflow: hidden`. Once the panel is shorter than the nine rows need,
   centering overflows symmetrically — up and down — so the excess
   painted over `.title` above it. The prior pass's 2:1 height ratio
   between `.band--queues` and `.band--agent-highlights` reduced this but
   didn't eliminate it at shorter viewport heights, since Agent State/
   Agent of the Month were still being stretched well past their content
   needs on the other side of that ratio.
2. **`dashboard.component.scss`: `.band--queues`/`.band--agent-highlights`
   changed from a fixed 2:1 flex ratio to content-sized.** Agent State/
   Agent of the Month now use `flex: 0 0 auto` (grow only to their own
   content, the same pattern already used for `.band--summary`/
   `.band--kpi` in column 1) and Queue Displays takes `flex: 1 1 auto` —
   every remaining pixel in the column. Driven by actual content height
   rather than a ratio, so it stays correct across HD-4K instead of
   needing another guessed ratio if content changes again.
3. **`queue-list.component.scss`: `.stat-list` changed from
   `justify-content: center` to `justify-content: space-between`.**
   Still fills the available height evenly when there's room, but any
   remaining overflow is now downward-only (clipped by `overflow: hidden`
   on `.queue-list`) and can never bleed upward into the title again,
   regardless of how tight the panel's height ever gets.
4. **Minor cleanup while in these components:** `agent-of-month`'s
   hardcoded `2px` name margin replaced with `var(--space-1)` (project
   convention is to never hardcode spacing); added `min-width: 0` +
   text-overflow ellipsis so a long agent name truncates instead of
   overflowing the card now that the panel is compact; added the
   `:host { display: block; }` rule to `AgentStateDonutComponent` that
   every other component already has (previously relying on its parent's
   flex context to auto-blockify it, which happened to work but was
   inconsistent with the rest of the app).

Verified with `npm run test:ci` (128/128 passing, including the
previously-failing "Calls in queue" assertion from Pass 5) and a
production build rendered in real Chrome at 1360×900 and 1920×1080.

## Pass 7 — Agent Summary: column headers, Calls column, status-tinted avatars, reason-aware badges

Requested improvements after comparing the panel against a reference
design. Adopted the ideas that held up for a wallboard viewed from a
few feet away for hours at a stretch; explicitly did not adopt a couple
that didn't (see rationale below).

1. **New `shared/status-visuals.ts`.** Single source of truth for each
   status's label/color/background, previously a private const inside
   `StatusBadgeComponent`. Now also consumed by `AgentSummaryComponent`
   for avatar tinting, so the badge and the avatar can never drift out
   of sync with each other. Fixed the Not Ready color pairing while
   here: `--color-status-neutral` on `--color-surface-2` measured
   3.19:1 contrast (fails WCAG AA's 4.5:1 floor for normal text);
   swapped to `--color-text-secondary` on the same background, ~6.4:1.
2. **`StatusBadgeComponent` gained an optional `reason` input.** When
   status is Not Ready and a reason string is present, it's shown in
   place of the generic "Not ready" label (e.g. "Break", "Meeting") —
   color/background stay tied to the actual status regardless, so an
   unrecognized reason string never invents an unbacked color. The data
   was already flowing (`Agent.reason`, sourced from
   `AgentDto.state.reason`) but no component displayed it before this.
   Added `status-badge.component.spec.ts` (previously had no test file)
   covering the default per-status label and this override behavior.
3. **Agent Summary: added a header row** ("Agent / State / Duration /
   Calls") and a **Calls column** (`Agent.inboundCalls +
Agent.outboundCalls`, already in the domain model, just never
   displayed). Header and data rows share one `--roster-columns` custom
   property so the two can't drift out of alignment independently.
4. **Avatars: two-letter initials, status-tinted, larger (28px → 36px).**
   "John Smith" and "Jane Sato" no longer collapse to the same "J".
   Background/foreground reuse the same status-visual mapping as the
   badge, so an agent's row tells the same story twice (redundant
   encoding, not competing colors).
5. **Row/column overflow safety.** `minmax(0, Nfr)` columns (not plain
   `Nfr`) plus `min-width: 0` + ellipsis on `.name` — the same overflow
   trap fixed for `agent-of-month`/`top-agent-base` in Pass 6, applied
   here too; a long agent name now truncates instead of ever being able
   to push the row wider than the panel.
6. **Deliberately not adopted from the reference design:** outlined/
   ghost badge chips (a filled pill reads faster at wallboard viewing
   distance than a 1px border + colored text), fully saturated
   per-agent avatar colors unrelated to status (reserving color for
   status keeps it meaningful instead of decorative), and an unlabeled
   status dot next to the online count (the board already has a
   connection-status indicator in the global footer; a second
   similar-looking dot risked being read as the same thing).

Verified two ways: `npm run test:ci` (133/133 passing, incl. 5 new),
and a real Chrome render (dev build, so mock fixtures are live) with
Playwright — confirmed pixel-exact header/row column alignment, exact
expected avatar background/foreground colors per status
(`rgba(79,209,165,.12)`/`rgb(79,209,165)` for Ready, etc.), correct
reason-override text ("Break"/"Meeting") for the two Not Ready agents
in the fixture data, correct Calls totals (26/34/21/36/16), and no
horizontal overflow on any row.

## Pass 8 — Agent Summary row-height cap; KPI Metrics "Calls in queue" hidden

Two follow-ups after seeing Pass 7 actually rendered.

1. **Agent Summary rows no longer stretch to fill the whole panel.**
   With a small roster (e.g. the 5-agent fixture), `.row`'s
   `flex: 1 1 0` was dividing the _entire_ panel height evenly across
   however many agents there were — 5 agents in a ~950px-tall column
   meant ~190px per row, most of it dead space around a 36px avatar.
   Added `max-height: 3.75rem` (60px) as a clamp: rows still grow to
   fill available space and still shrink below the cap when a large
   roster genuinely needs it (same flex-shrink/min-height:0 mechanism
   as before — the "never scrolls, whatever the roster size" guarantee
   is unchanged), but growth now stops at a comfortable, compact size
   instead of continuing to inflate every row. Any leftover space with
   a small roster now sits empty below the last row rather than being
   distributed into taller rows. Confirmed via Playwright: all 5 rows
   render at exactly 60px regardless of the 834px available to `.list`.
2. **KPI Metrics: "Calls in queue" hidden again — deliberately, this
   time.** Not needed for now, per explicit request. Re-commented the
   tile in the template, but unlike the Pass 5 case (an accidental
   regression — dead code contradicting the component's own doc comment
   and its own spec), this one is clearly dated and explained in the
   component's header comment so a future pass doesn't mistake it for
   the same bug and "fix" it back on. `callsWaitingSeverity` is left
   computed (unused but harmless) so re-enabling is a one-line template
   change. Updated `kpi-metrics.component.spec.ts` to match: removed
   the assertion expecting the tile's text, and added an explicit
   guard test (`does not render Calls in queue while it is deliberately
hidden`) so the suite documents the current intended state rather
   than just going quiet about it.

Verified with `npm run test:ci` (134/134 passing) and a real Chrome
render confirming both changes objectively: `app-kpi-metrics` text
content no longer includes "Calls in queue", and every Agent Summary
row measures exactly 60px tall.

## Pass 9 — Queue Displays: per-queue panels, dropping cross-queue aggregation

External contributor commit (`fix: QueueListComponent`) replaced the
aggregated Waiting/Serving Queue design from Pass 3–4 with one panel
per queue, aligned against the real production API rather than the
fixture-driven aggregated view.

1. **`QueueListComponent` now takes a single `queue` input** (`Queue |
undefined`) instead of `queues: Queue[]` plus a `variant: 'waiting' |
'serving'` discriminator. All nine stats (Inbound, Handled, In Queue,
   Abandons, CWD, MAD, ACT, Ready Agents, SLA) are read directly off
   that one queue — the sum/max/weighted-average aggregation math from
   Pass 3 is gone. `DashboardComponent` now `@for`-loops
   `store.queues()` and renders one `app-queue-list` per queue
   (Sales/Support/Billing), so the per-queue breakdown that Pass 3
   deliberately removed is back, with each panel titled by `queue.name`.
2. **Fixed alongside:** `hasData` was implemented as `this.queue !==
undefined`, comparing the input _signal function_ itself rather than
   calling it — that reference is never `undefined`, so the "No data"
   empty state was unreachable even with no queue set. Changed to
   `this.queue() !== undefined`; `queue-list.component.spec.ts` updated
   to assert the fixed behavior (the "No data" state now actually
   renders when no queue is set) instead of documenting the bug as
   current behavior.
3. `docs/ARCHITECTURE.md` §1/§9/§10 and `CLAUDE.md`'s queue-aggregation
   rules updated to describe the current per-queue behavior instead of
   the removed cross-queue aggregation.

**Flagged, not addressed in this pass:**

- `dashboard.component.html` passes `variant="waiting"` to every
  `app-queue-list` instance, but `QueueListComponent` no longer declares
  a `variant` input — the attribute is now inert, and the old "Serving
  Queue" panel has no replacement. Needs a decision from the
  contributor/product owner on whether that's intentional.
- Whether dropping cross-queue aggregation entirely (vs. the per-queue
  Pass 3 behavior) is an intentional product decision or an in-progress
  refactor — this pass treated the contributor's commit as source of
  truth and did not change that behavior, only fixed the `hasData` bug
  and brought docs in line with it.

Verified with `npm run test:ci` (131/131 passing).

## Pass 10 — Visual hierarchy: group cards, tile-level severity, gauge scale

Design pass driven by a reference wallboard mock-up: the board's weak
point was hierarchy — every band carried equal visual weight, and the
two numbers a wallboard exists for (SLA, and any metric in a bad state)
didn't dominate from across a room.

1. **Calls Summary and KPI Metrics got the standard panel card.** They
   were the only two bands whose tiles floated directly on the page
   background with no grouping container. Each now wraps its tile grid
   in a `.group-card` (surface-1 + border + `--shadow-panel`, same
   chrome as every other panel) with an accent-underlined uppercase
   section label ("Calls Summary" / "KPI Metrics").
2. **`MetricTileComponent` re-tuned for life inside a card.** Default
   tile background moved surface-1 → surface-2 (one elevation step above
   its new parent card, so cells read as cells) and the tile's own
   `box-shadow` was dropped — a shadow nested inside a shadowed card
   reads as mud, so the card carries elevation and the tile border
   carries separation.
3. **Severity now escalates the whole tile, not just the number.**
   New `tile--warning` / `tile--critical` classes tint the tile border;
   critical additionally pulses a soft glow (`tile-glow` keyframes on
   `--motion-pulse`, so `prefers-reduced-motion` zeroes it like every
   other animation). Spec added asserting the class toggling.
4. **SLA/CSAT rings scale with the viewport.** `MeterComponent`'s cap
   went from a fixed 120px to `clamp(140px, 12vw, 240px)` (same clamp()
   idiom as the typography tokens), and the center value stepped up
   from heading- to metric-size type. Width-driven, not height-driven,
   so the ring keeps a content height in the stacked <1000px layout.
5. **Agent Summary's online count became a title-row pill** (dot +
   "N agents online" chip, surface-2 on a 999px radius) instead of a
   muted footer line — a live headcount is a status, and statuses on
   this board read as chips.

**Flagged, not addressed:** Queue Displays renders "NaN:NaN" for Max WD
under mock fixtures — pre-existing, likely a fixture/mapper field
mismatch on the provisional `QueueTimingStatsDto` shape (see CLAUDE.md
known-provisional fields). Not touched in this pass.

Verified with `npm run test:ci` (133/133 passing) and a fixture-driven
Chrome render (`useMockFixtures` temporarily true, restored to false):
group cards, tile severity border/glow (animation confirmed running at
0.9s), enlarged gauges, and the online-count pill all render as
described at 1920x1080.

## Pass 11 — Queue Displays: one guarded duration formatter, no NaN on the board

Follow-up to the "Max WD NaN:NaN" report. The reported symptom was already
gone by the time this pass ran — the DTO update (`fix: update dtos`) moved
`maxWaitDuration`/`avgHandleDuration` out of `CsqDto.timings` and into
`CsqDto.callStats`, where the fixture supplies them, so Max WD renders real
values again. What remained was the reason a missing field became `NaN:NaN`
rather than a graceful placeholder.

1. **`QueueListComponent` no longer carries its own duration formatter.** It
   had a private `formatDuration()` that was a line-for-line copy of
   `FormatDurationPipe` _minus_ the pipe's `null`/`NaN` guard, so any absent
   backend field ran through `Math.floor(NaN)` and reached the wallboard as
   `NaN:NaN`. The formatting logic is now a single exported
   `formatDurationSeconds()` in `format-duration.pipe.ts`; the pipe delegates
   to it and the component calls it directly, so the guard can't be dropped
   in a copy again. Missing durations render `--:--`.
2. **Handled % no longer divides by zero.** `100 * handled / total` produced
   `NaN` for a queue with no calls (start of day, or an idle CSQ), rendering
   `0 (NaN%)`. It now shows `0 (--%)`.
3. **Specs unblocked.** `npm run test:ci` had stopped compiling entirely
   after the DTO change — `queue.mapper.spec.ts` and
   `call-summary.mapper.spec.ts` still built the old DTO shapes, so Karma
   aborted with a load error and **zero tests ran** while `ng build` kept
   passing and hid it. Both fixtures updated to the current contract; the
   "maps the timings block to CWD/MAD/ACT" test became "maps CWD from timings
   and MWD/ACT from callStats" to match where those fields now live.
4. **New coverage:** `format-duration.pipe.spec.ts` (the shared formatter had
   no spec at all), plus two `QueueListComponent` regression tests that assert
   the board never renders the string "NaN" for missing durations or an idle
   queue.

**Provisional — unchanged by this pass.** CWD/MWD/ACT still have unconfirmed
meanings (see `CLAUDE.md` known-provisional fields and the `Queue` domain
model), and MWD/ACT being sourced from `callStats` instead of `timings` is
itself an unratified remap. This pass only stopped bad values from rendering
as `NaN`; it deliberately does not bless either the field semantics or the
re-sourcing. Comments at both call sites say so.

Verified with `npm run test:ci` (141/141 passing, up from 0 executing) and a
live fixture-backed render: with `maxWaitDuration`/`avgHandleDuration`
deleted from the Sales fixture and `totalCalls` forced to 0, the panel shows
`Max WD --:--`, `AVG Talk Time --:--`, `Handled 0 (--%)` and no "NaN"
anywhere on the board; with the fixture restored, real values return
(`Max WD 1:01` / `2:20`).

## Pass 12 — Fixing the Pass 10 layout regression, plus review follow-ups

Pass 10 was verified only at 1920x1080 and shipped a regression that a
review at 1366x768 caught: the flexible bands in column 1 had collapsed to
22px, clipping the SLA/CSAT gauges and both Top Agent panels to a sliver.
This pass fixes that and the rest of the review findings.

**The layout regression, in three parts:**

1. **Calls Summary was claiming 406px of a 659px column.** Its tile grid used
   `minmax(110px, 1fr)`, wider than a quarter of the 450px column, so four
   tiles wrapped onto two rows. Dropped to `minmax(72px, 1fr)` — one row,
   225px. The group-card padding also went from `--space-4` to `--space-3`,
   since every pixel in a `flex: 0 0 auto` band is taken permanently from the
   flexible bands below it.
2. **The gauge ring was sized from the wrong axis.** `max-width` + square
   `aspect-ratio` let its _height_ track viewport _width_, demanding 167px in
   a band that had far less. It is now sized from height —
   `height: min(100%, clamp(140px, 12vw, 240px))` — so it shrinks to fit the
   scarce axis. Two traps found while doing this, both documented in the SCSS:
   an explicit `width` beats `aspect-ratio` (capping height alone just
   squashed the ring into an ellipse), and `container-type: size` collapses
   the element to 0x0 (only `inline-size` is wanted). Ring text now scales in
   `cqw` so it stays inside a shrunken ring, and the <1000px stacked layout
   gets width-driven sizing since percentage heights are indefinite there.
3. **Top Agent panels overflowed by 15px** because "Top Inbound Agent" wrapped
   to two lines at `--font-size-heading`. The title is now `--font-size-label`,
   matching Agent of the Month's eyebrow.

Measured after: **zero clipped elements at 1280x720, 1366x768, 1920x1080 and
2560x1440**, and the <1000px stacked layout still scrolls as intended.

**Other review findings fixed:**

4. **Metric tiles had an invisible border.** Pass 10 set their background to
   `--color-surface-2`, which is the same hex as `--color-border` — so the
   border vanished, and Pass 10 had also removed their box-shadow. Added
   `--color-border-elevated` for anything sitting on surface-2.
5. **`mapOutboundCallDirectionStats` leaked a sentinel.** It hardcoded
   `topAgentCalls: 0` and returned `Number.MAX_SAFE_INTEGER` as
   `lowestAgentCalls`, reintroducing the exact bug an existing test forbids
   for the inbound mapper. It now delegates to `mapCallDirectionStats` for
   the per-agent high/low and takes only the total from the outbound endpoint.
6. **`.toFixed()` crash paths guarded.** `SlaGaugeComponent.hasData` checked
   only that the metrics object was non-null, so a payload with `sla: null`
   threw and took the panel down. Both it and the CSQ SLA row now require a
   finite number; `MeterComponent.ratio` guards non-finite values that would
   otherwise reach `stroke-dasharray` as `NaN NaN`.
7. **CSAT no longer fabricates a reading.** It rendered
   `(csatScore ?? 0).toFixed(1)` in normal accent color, showing "0.0" for a
   missing score — indistinguishable from a genuine catastrophic CSAT. It now
   mirrors the SLA gauge's em-dash-and-muted treatment. First spec file for
   this component.
8. **Group-card SCSS deduplicated** into `shared/styles/_panels.scss` (the
   first shared SCSS partial in the repo — components previously shared only
   CSS custom properties), and the stray `CsqStats copy.json` fixture, which
   was being copied into the production bundle, is deleted.

**Still open, deliberately not decided here:** `queue.mapper` feeds
`avgTalkSeconds` from `avgHandleDuration` while `call-summary.mapper` feeds
the same domain field from `avgTalkDuration`, and the Queue Displays row is
labelled "AVG Talk Time". Reconciling that changes what the number _means_,
which needs the backend team — see the provisional-fields note in CLAUDE.md.

Verified with `npm run test:ci` (149/149 passing) and a production build.

## Pass 13 — Production-hardening pass from an external review

Two external reviews of `main` were received. One inferred a speculative
"client feature" build-out (four new inbound/outbound total cards, plural
Agent of Month, removing the Agent State panel, hiding FCR) from context not
available in this repo — deliberately not implemented; there's no actual
client spec to build against, and guessing at product scope isn't this
pass's call to make. The second review's concrete, verifiable, frontend-only
findings are addressed below. Every claim was independently confirmed by
reading the actual source (and in two cases turned out to be more/less
severe than stated) before being fixed. Angular 18 stays as-is — upgrading
is explicitly deferred to a later pass.

1. **Polling could silently starve on a slow backend.** Confirmed real:
   `PollingDataSource` used `switchMap` on the outer `interval`, so a
   `fetchSnapshot()` slower than `pollIntervalMs` (3s) was cancelled and
   restarted by the next tick — forever, if the backend stayed slow.
   Cancellation isn't an error, so `consecutiveFailures` never incremented
   and the board could sit on "Live" indefinitely without receiving new
   data. Switched to `exhaustMap` (ignores new ticks while one is in
   flight) plus an 8s `timeout()` (so a truly hung request still frees the
   next tick). `ConnectionState` gained a `'connecting'` value — it
   previously defaulted straight to `'live'` with zero data on first paint.
   Two new regression tests lock in the in-flight-tick and timeout
   behavior. The failed-tick filter was also rewritten from a `switchMap`
   trick (`snapshot ? of(snapshot) : timer(0).pipe(switchMap(() => []))`)
   to a one-line typed `filter()` — same effect, the reviewer was right that
   the original took real effort to read.
2. **Config validation was effectively absent.** Confirmed real, and worse
   than described: the threshold merge was only one level deep (per metric
   key), not two — `{ thresholds: { slaPercent: { warning: 90 } } }` in
   `config.json` silently replaced the _entire_ `slaPercent` pair, dropping
   `critical` entirely. Fixed with a genuine two-level merge, plus
   validation that rejects non-finite/negative poll intervals (with a
   500ms floor), empty `apiBaseUrl`, and non-finite/negative threshold
   values — each field independently falls back to its default with a
   console warning rather than corrupting the whole config or crashing.
   `assets/config.json`'s checked-in `apiBaseUrl` (`http://127.0.0.1:3000/...`)
   was left untouched — that's a per-deployment value, not app code, and
   this repo has no way to know what the real deployed value should be.
3. **An unrecognized agent state produced `undefined`, not a fallback.**
   Confirmed real: `AgentStateDto['state']` is a closed TS union at compile
   time, but nothing enforces that at runtime — a UCCX state this board has
   no bucket for (Reserved, Work, Logout, ...) made `STATUS_MAP[...]` return
   `undefined`, which every downstream consumer (severity checks, status
   badge/visual lookups) assumed could never happen. `agent.mapper.ts` now
   falls back to Not Ready and — when the DTO didn't already supply a
   reason — stamps the raw unrecognized string into `reason` so it's
   visible on the badge instead of silently mislabeled.
4. **CSAT never had real severity thresholds.** Confirmed real: the gauge
   was always accent blue regardless of value, unlike SLA next to it. Added
   `csatScore` to `StatusThresholds` (warning 4.0 / critical 3.5 on the 0-5
   scale, both configurable) and wired `CustomerSatisfactionGaugeComponent`
   to `getInverseSeverity`, mirroring `SlaGaugeComponent`. First real spec
   coverage for the severity logic (a prior pass added the missing-data
   spec but not this).
5. **`--color-text-muted` failed WCAG AA.** Confirmed real and still live —
   not merely a historical issue. Measured (actual sRGB/relative-luminance
   math, not estimated): 3.19:1 on `--color-surface-2`, 4.04:1 on
   `--color-surface-1`, both below the 4.5:1 floor for normal-size text.
   This is the same underlying problem `status-visuals.ts` already documents
   fixing for the Not Ready badge specifically — `--color-text-muted`
   itself was never corrected, and is used far more broadly (footer
   timestamps, empty states, secondary labels across Queue/KPI/Top-Agent
   panels). Changed to `#889ab7` — 4.56:1 / 5.77:1 — passing AA everywhere
   it's used while staying visibly dimmer than `--color-text-secondary`.
   Also removed `--color-status-neutral`: an unused token carrying the same
   failing color, a landmine for a future dev who might reach for it
   thinking it's a safe "neutral" text color.
6. **The critical-tile pulse ran forever.** Fair critique of Pass 12's own
   work: `animation: tile-glow ... infinite alternate` meant a tile that
   stayed critical for an hour kept flashing that whole time, which stops
   registering as a signal and becomes background noise. Changed to a
   finite, even iteration count (4) — flashes a few times to draw the eye,
   then settles on the steady red border. The steady border alone already
   communicates "critical" continuously; only the animation was unbounded.
7. **Stale/error connection state was a small dot and a line of muted
   text** — easy to miss on a board meant to be read from across a room.
   `FooterComponent` now tints its whole bar (not just the dot) on
   stale/error, gained an `aria-live="polite"` region on the status text,
   and shows a ticking relative data age ("Updated 12s ago") instead of
   only a fixed timestamp — addresses "make staleness visible" without
   building a separate banner component, which felt like more structural
   change than this pass warranted.
8. **`npm run lint` was completely broken** — no `eslint.config.js` existed
   at all (ESLint 9 requires the flat-config format; the repo predates it).
   Added one built from the `angular-eslint`/`typescript-eslint` versions
   already in `devDependencies` — no new packages. It immediately found one
   real issue: an unused `component` variable in
   `header.component.spec.ts`, fixed.
9. **No CI, no Node version pin.** Added `.github/workflows/ci.yml`
   (npm ci → lint → test:ci → build) and `.nvmrc` / `package.json#engines`
   pinned to Angular 18's actual supported range
   (`^18.19.1 || ^20.11.1 || >=22.0.0`). This adds checks; it does **not**
   make them required — branch protection is a GitHub Settings action this
   environment has no `gh` CLI or admin access to perform.
10. **Icon CDN pinned.** `index.html` loaded
    `@tabler/icons-webfont@latest` — an unpinned version means the icon set
    can change with no deploy and no review. Pinned to `3.46.0` (the
    version this repo was verified against). Full self-hosting (removes the
    CDN dependency entirely) is flagged as a follow-up, not done here.
    Also removed a `<link rel="preconnect" href="fonts.googleapis.com">`
    that pointed at a resource nothing ever actually fetched, and corrected
    `_typography.scss`'s comment: Inter/IBM Plex/JetBrains are declared but
    were never loaded anywhere — every viewer has always silently rendered
    the system-font fallback. Left as the system stack deliberately (a
    legitimate zero-dependency choice) rather than adding a new font
    dependency as a side effect of this pass.
11. **Small fixes:** `AgentStateStats.json`'s `total: 8` didn't match its
    own `ready(4) + talking(1) + notReady(4) = 9` — fixture typo, corrected
    (the donut already recomputes its displayed total from the segments
    rather than trusting this field, which was already the right defensive
    call, just built on top of a typo'd fixture). `ARCHITECTURE.md` §9
    claimed Agent Summary "scrolls internally if long" — the actual,
    intentional behavior (Pass 8) is shrink-to-fit rows with no internal
    scroll; doc corrected. Queue Displays row labels "Current WD"/"Max WD"
    renamed to "Current wait"/"Longest wait" — display copy only, the
    underlying CWD/MWD provisional-field status is unchanged (see the
    inline comment and the open item below).

**Reviewed and deliberately not done, with reasons:**

- **Atomic single-endpoint snapshot, BFF-computed rankings, BFF-side UCCX
  state collapsing, BFF-side data-invariant validation, `Cache-Control`
  headers.** All real backend/BFF work — this repo has no backend to
  change. Worth a BFF-side ticket.
- **`localStorage`-based top-agent tracking** (`top-agent-tracker.ts`) can
  disagree across two wallboard screens and resets on browser activity
  rather than a shift boundary — confirmed accurate, but the correct fix
  (compute rankings in the BFF with a defined window/timezone/tie rule) is
  backend work, not a frontend patch.
- **Branch protection, Angular 18→22 upgrade, Transloco's fate, adding a
  LICENSE file, full icon/font self-hosting, automatic queue/roster page
  rotation, an "exception-first" structural redesign.** Each is either a
  business/product decision, explicitly deferred by request, or a
  meaningfully larger scope than a hardening pass — flagged for a
  deliberate decision rather than guessed at here.

Verified with `npx tsc --noEmit` (app + spec), `npm run lint` (clean),
`npm run test:ci` (168/168 passing, up from 149), and a production build.
The polling/footer changes were also verified against the real app (not
just unit tests): temporarily breaking a fixture reproduced the
`'connecting'` → `'stale'` → `'error'` escalation with the footer bar
visibly tinting red and "Connection lost" displayed, and restoring the
fixture recovered cleanly back to "Live" with fresh data.

## Pass 14 — Snapshot resilience, plus self-hosting the icon font

Two independent pieces of follow-through from Pass 13's review, both
previously flagged and deferred.

1. **One failing endpoint no longer freezes the whole board.**
   `BffClientService.fetchSnapshot()` made 7 requests through a single
   `forkJoin` — any one of them failing (agent photos, queue data,
   anything) rejected the entire snapshot, so the six that succeeded were
   discarded too, every poll, until the failing endpoint recovered. Each
   request is now wrapped in its own `catchError`, degrading only its own
   field to `null` ("failed this tick") rather than the whole poll.
   `DashboardSnapshot` fields are now all nullable except `fetchedAt`, and
   `DashboardStoreService` only calls `.set()` on a field when it actually
   came back — a failed field holds its last-known-good value instead of
   being blanked. `null` is never treated as "empty"; a genuine empty
   result (`[]`) still overwrites normally, so the two aren't conflated.

   One dependency case needed real judgment, not just plumbing:
   `agentOfMonth` requires _both_ its own endpoint and `agents` to have
   succeeded, not agentOfMonth alone falling back to an empty roster —
   resolving a winner with a real photo but a blank name (because the
   roster fetch failed) is a worse result on screen than simply holding
   whatever was already showing. `outboundStats`, by contrast, only needs
   its own endpoint; its per-agent high/low can degrade to the
   already-established empty-roster default (0/0) without being
   misleading the way a blank name would be.

   The one case that must still read as a genuinely failed poll — every
   endpoint down at once — is handled explicitly: after per-field
   degradation, an all-null snapshot is turned back into a thrown error, so
   `PollingDataSource`'s existing stale/error escalation (Pass 13) still
   fires correctly instead of a total outage silently "succeeding" with an
   empty board.

   First spec file `BffClientService` ever had (it had none) — 9 tests
   covering the happy path, single/multiple/total endpoint failure, and the
   two dependency-chain cases above. Verified live, not just unit-tested:
   deleted `AgentOfMonth.json` to simulate that one endpoint failing —
   every other panel stayed fully populated, only the Agent of the Month
   card showed its empty state, and the footer correctly still read "Live".

2. **Icon font is now self-hosted, not a CDN link.** `index.html` loaded
   `tabler-icons.min.css` from jsDelivr — Pass 13 pinned the version but
   flagged full self-hosting as a follow-up. Now pulled in via the
   `@tabler/icons-webfont` npm dependency (pinned to the exact `3.46.0`
   already verified, `--save-exact`) and copied into
   `assets/tabler-icons/` at build time by two `angular.json` asset globs
   (the CSS, and only the base-weight `woff2`/`woff`/`ttf` font files —
   the 200/300/filled weight variants and `.scss`/`.html`/`.map` sources
   the app never references were left out of the copy rather than vendoring
   the whole `dist/` folder). Removes both problems Pass 13's review raised:
   a CDN/internet outage no longer removes every icon on the board, and
   there's no longer an unauthenticated third-party request with no
   Subresource Integrity check. `index.html`'s pin-rationale comment
   rewritten to match — bump the npm dependency version now, not a URL.

Verified with `npm run test:ci` (190/190 passing), `npm run lint`,
`npm run format:check`, and a production build.

## Pass 15 — SLA/CSAT gauges redesigned as threshold-aware dials

`MeterComponent` (`shared/components/meter/`) rebuilt from a full-ring gauge
into a semicircular dial gauge — still no charting library, pure SVG. Every
arc segment uses `pathLength="100"` so dasharray/offset are plain 0-100
percentages instead of per-radius circumference math. Only two consumers
(`SlaGaugeComponent`, `CustomerSatisfactionGaugeComponent`), so the redesign
stayed additive: `slaColor`/`slaSeverity`/`csatColor`/`csatSeverity` and
their existing specs were untouched.

1. **Zone bands.** A thin outer ring now renders the live warning/critical
   thresholds (read from `AppConfigService` via `status-thresholds.policy.ts`
   — the same numbers already driving severity, nothing fabricated) as
   critical/warning/normal color bands, so a viewer can see how much
   headroom remains before a breach without reading the number. Ordering
   assumes "lower is worse" (critical at the low end) — true for both
   current consumers, since SLA%/CSAT are both inverse-severity metrics;
   documented as an assumption in `MeterComponent`'s header comment for
   whoever reuses it next.
2. **Status pill.** A short status word (e.g. "On Target" / "At Risk" /
   "Breached" for SLA; "Satisfied" / "Slipping" / "Poor" for CSAT) renders
   beside the label — new `statusLabel` computeds on each gauge component,
   MeterComponent itself stays wording-agnostic.
3. **Critical pulse.** Mirrors `MetricTileComponent`'s existing `tile-glow`
   convention (finite 4-iteration alternate animation via `--motion-pulse`,
   not an infinite glow) rather than inventing a new animation pattern.

**Follow-up in the same pass — layout was still messy, icon was unreadable.**
First-round feedback: the value/icon/label/status/needle were all crammed
into the semicircle's small flat-bottom negative space, so the number wasn't
reading as the dominant element and the icon (13px in a ~190px-wide card)
was too small to register. Rebuilt the internal layout: icon + label +
status pill moved into a proper header row _outside_ the SVG box (icon is
now a 20-30px badge tinted with the matching `--color-status-*-bg` token via
a new `iconBgVar` input, computed alongside each gauge's existing severity
color), leaving the arc's interior for nothing but the big value — it went
from sharing a cramped band with three other elements to owning the full
band alone. The needle dot was dropped as redundant now that the value
arc's own rounded end-cap already marks the current position, one less
element competing for space. `.meter`'s outer box switched from a single
aspect-ratio-locked box to explicit `width`/`height` clamps (header and dial
are now independently-sized flex children, and nested aspect-ratio + flex-
grow sizing isn't reliable across browsers).

**Found, not fixed, in the same pass:** verifying in-browser at sub-1000px
widths surfaced a pre-existing bug — both `.band--pair` rows in column 1
(this gauge pair, and separately Top Inbound/Outbound Agent) collapse to
`height: 0` on the stacked mobile layout regardless of their content,
reproducing with the untouched Top Inbound/Outbound pair too. It's a
`flex: 1 1 0` vs `flex: 0 0 auto` sizing interaction in
`dashboard.component.scss`'s `.column`, not anything introduced here — left
for a separate fix rather than folded into this change.

Verified with `npm run test:ci` (190/190 passing), `npm run lint`,
`npm run format:check`, and in-browser at desktop and tablet widths.

## Pass 16 — Top Inbound/Outbound Agent share one card

Ported from `release/dotone`, which had already made this change: the two
Top Agent panels now sit inside a single card instead of two adjacent
ones.

**This is a chrome change, not a merge.** `TopInboundAgentComponent` and
`TopOutboundAgentComponent` are unchanged and remain two components with
their own selectors, files and specs — their existing specs pass
untouched. What moved is the card:

1. **New `TopAgentsComponent`** (`app-top-agents`) — a presentational
   wrapper owning the card (`.panel`), the shared title "Top Agents
   (Inbound & Outbound)", and a two-column
   `minmax(0, 1fr) minmax(0, 1fr)` grid. It takes the same `Agent[]`
   input and passes it straight through to both children. `minmax(0,
1fr)` rather than `1fr` so a long agent name ellipsizes inside its
   column instead of forcing the column wider than the card — the same
   overflow trap the roster guards against.
2. **`TopAgentBase`'s template/styles stripped of card chrome.**
   `.panel` became `.direction-column`: no background, border, radius or
   shadow, and no `height: 100%` on `:host`. A 3px left accent border,
   tinted per direction through an inline `--accent` custom property fed
   from the existing `iconColorVar`, is what separates the two columns
   visually now. `.agent-name` gained
   `overflow/text-overflow/white-space` so it truncates rather than
   overflowing the narrower column.
3. **`TopAgentsComponent` gets `display: block` but deliberately NOT
   `height: 100%`**, and its dashboard band is `flex: 0 0 auto`
   alongside `.band--summary` / `.band--kpi`. The card's content (title
   plus two short stat columns) is compact; at `height: 100%` it filled
   column 1 and squashed the SLA/CSAT gauges below it to a sliver. This
   is the same exception Call Summary Displays and KPI Metrics carry.
4. **`DashboardComponent` renders `<app-top-agents>`** in place of the
   `.band--pair` div that held the two children directly.

5. **Title wrap fixed — a deviation from `release/dotone`, not a port
   of it.** In the narrower shared-card column "TOP OUTBOUND AGENT"
   needed ~178px against ~177px available: it overflowed by well under a
   pixel, wrapped to two lines, and pushed the outbound value 15px below
   the inbound one, so the two hero numbers no longer lined up. `.title`
   dropped its `letter-spacing` and tightened its icon `gap` to buy ~8px,
   with `white-space: nowrap` as the actual guarantee that the columns
   stay aligned rather than relying on that margin holding.
   `.direction-column`'s existing `overflow: hidden` clips a longer
   future title instead of letting it re-break the alignment. Measured in
   the browser before and after: both values now sit at the same `y`, and
   the card got 15px shorter, which goes back to the SLA/CSAT gauges
   below it. `release/dotone` still has the misalignment.

6. **Titles split across the two levels, each thing said once.** The
   card title dropped its parenthetical to just "Top Agents", and the
   column labels dropped to "Inbound" / "Outbound" (`TOP_AGENT_TITLES`).
   "Top Agents (Inbound & Outbound)" over columns reading "TOP INBOUND
   AGENT" / "TOP OUTBOUND AGENT" said the same three words three times,
   and spent them on the longest text in the narrowest box on the board.
   This also removes the root cause behind item 5 rather than
   compensating for it: with ~79px of slack instead of −1px, `.title`'s
   `letter-spacing` and icon `gap` are back to their intended values and
   only `white-space: nowrap` stays, as the standing guarantee that the
   two columns keep their values aligned. The two leaf specs now assert
   the column label is the bare direction; the wrapper spec asserts the
   card supplies "Top Agents" and that neither long form comes back.

**Incidentally fixed:** Pass 15 recorded that both `.band--pair` rows in
column 1 collapse to `height: 0` on the stacked sub-1000px layout. Top
Agents is no longer a `.band--pair` — it's a `flex: 0 0 auto` band — so
that half of the bug is gone (measured 127.5px at 820px wide, where it
previously measured 0). The SLA/CSAT gauge pair still collapses; that
remains the open, pre-existing bug.

Only the Top Agent slice of `release/dotone` was taken — that branch's
meter rewrite, agents-of-month array, `call-direction-totals` panel and
`bff-client` changes were deliberately left out of this pass.

Verified with `npm run test:ci`, `npm run lint` and
`npm run format:check`.

## Pass 17 — Whole-app review follow-ups

Three small fixes from a full read-through of `core/`, `features/dashboard/`
and `shared/` (lint/tests/`tsc --noEmit` were already clean going in).

1. **KPI Metrics' FCR tile could render the literal string "NaN%".**
   `KpiMetricsComponent.hasFcrData` only checked `serviceMetrics() !== null`,
   not whether `fcrPercent` was actually a finite number — unlike
   `SlaGaugeComponent.hasData`/`CustomerSatisfactionGaugeComponent.hasData`,
   which both exist specifically to catch this. A malformed/missing `fcr`
   field slipped through to the template's `fcrPercent + '%'` expression.
   `hasFcrData` (and `fcrSeverity`, which depended on it) now use
   `Number.isFinite`, matching the SLA/CSAT pattern; added the same
   NaN/undefined/null regression test the SLA gauge already had.
2. **Queue Displays' grid was hardcoded to exactly 2 columns.**
   `.band--queues` inherited `.band--pair`'s
   `grid-template-columns: 1fr 1fr`, but Queue Displays renders one panel _per queue_
   (§9/§11 — docs describe up to 3: Sales/Support/Billing), not a fixed
   pair. This only looked correct because `CsqStats.json` currently has
   exactly 2 queues (Sales, Support — Billing isn't actually in the
   fixture); a 3rd queue would have rendered alone in an orphaned second
   row with empty space beside it. First attempt used
   `repeat(auto-fit, minmax(240px, 1fr))` — reverted after checking it in the browser: at
   this column's real width (~440px), no minmax floor wide enough for a
   9-stat-row panel's content also left room for 2 tracks, so the 2
   real queues collapsed into ONE column and stacked into two rows
   instead of sitting side by side, halving each panel's height and
   clipping its bottom rows behind `overflow: hidden`. Fixed instead
   with `grid-template-columns: repeat(var(--queue-count), 1fr)`, with
   `--queue-count` set from `store.queues().length` in the template —
   exactly N equal columns for N queues, no pixel-width guessing.
   Verified in-browser with a synthetic 3rd queue: three even columns,
   one row, no clipping.
3. **Dead `variant` prop removed.** `dashboard.component.html` passed a
   static `variant="waiting"` attribute to `<app-queue-list>`, and
   `queue-list.component.ts` exported an unused `QueueListVariant` type —
   both leftover from the pre-Pass-9 aggregated waiting/serving design.
   `QueueListComponent` has never had a `variant` input, so this was a
   silent no-op. Removed both.

Verified with `npm run test:ci` and `npm run lint`.

## Pass 18 — Agent of the Month matches Agent State's panel chrome

Every panel on the board follows the same shape — an icon+label header bar
on top, content below (Queue Displays' `.title`, Top Agents' `.panel-title`,
Calls Summary/KPI Metrics' `.section-label`, Agent Summary's `.title`, even
SLA/CSAT's header row baked into the shared `<app-meter>`) — except
`AgentOfMonthComponent`, which instead folded its "Agent of the month" label
into a small eyebrow line beside the photo. That was the one visible
inconsistency next to its literal row-mate, `AgentStateComponent`, which
already used the standard header-on-top shape (`.band--agent-highlights` in
`dashboard.component.html` renders the two side by side).

1. **Restructured to `.panel-shell` / `.panel-title` / content**, copying
   AgentStateComponent's chrome (background, border, radius, shadow,
   padding, centered content) exactly, so the two cards now read as a
   matched pair instead of two different card shapes.
2. **Caught in the browser, not just at the diff:** at this card's actual
   half-column width, "Agent of the month" (the longest panel-title on the
   board) wrapped to 2 lines while "Agent state" stayed on 1 — the same
   failure mode `docs/ARCHITECTURE.md`/root `CLAUDE.md` already document
   for the Top Inbound/Outbound Agent titles. Added `white-space: nowrap`
   and ellipsis to both components' `.panel-title` (not just the one that
   broke) so the pair stays robust regardless of which one has more room
   at a given column width. Confirmed full text renders unclipped at a
   realistic 1920×1080 kiosk width, and clips gracefully instead of
   wrapping at the narrower preview width.

Verified with `npm run test:ci`, `npm run lint`, and in-browser at both a
narrow preview width and 1920×1080.

## Pass 19 — Shared panels, screen scaling, stale data, severity colors

The first batch from a whole-app UI review.

1. **Shared building blocks.** The card styles were copied from module to
   module, and the two gauges were the same component written twice.
   Added `app-panel`, `app-gauge-panel` and `app-avatar`, plus one severity
   map (`shared/severity-visuals.ts`), and moved every module onto them.
   `SlaGaugeComponent` and `CustomerSatisfactionGaugeComponent` keep their
   selectors but are now only inputs to `app-gauge-panel`.
2. **The board scales with the screen.** Each font size used to be capped
   separately, so a 4K display showed the same 12.8px labels as a laptop.
   The root font size now follows the viewport and all sizes are in `rem`:
   labels are 15.8px at 1080p and 31.5px at 4K, with the same layout.
3. **Old data no longer looks live.** When one endpoint failed, its numbers
   stayed up unmarked and the footer still said "Live". Freshness is now
   tracked per resource. After three missed polls the affected panels dim,
   lose their color and show the time of their last good data, and the
   footer says that some data is out of date. A panel that has never loaded
   says "Loading…" or "Unavailable", not "No activity".
4. **Gauges.** The value is drawn inside the dial's SVG, so it can no longer
   outgrow the arc on short screens. Fixed a stray dot at the end of the
   arc: a dash pattern adding up to exactly 100 restarted on the last point
   of the path, and the round cap painted it.
5. **Severity colors only mean severity.** Outbound was always warning amber
   and Abandoned always critical red, so a normal day looked alarmed.
   Outbound is now neutral gray, and icons change color only when a
   threshold is crossed. Not Ready was red in the donut and gray in the
   roster; it is gray in both. Warning and critical values also carry a
   labelled icon.
6. **Missing SLA was shown as critical.** `null <= critical` is true in
   JavaScript, so a queue without an SLA reading showed `--%` in red. The
   severity policy now treats a missing reading as normal.
7. **"In queue" on each queue card is now colored** by the existing
   `callsWaiting` threshold. It used to stay white however many callers
   were waiting. The same threshold applies to every queue; if queues need
   different limits, that is a config change still to be designed.
8. **Three queues fit.** On a card that narrow, a label and a value such as
   "11875 (95%)" don't fit side by side, so the value sits below its label.
9. **Below 1000px** the gauge row and the roster rows collapsed to almost
   nothing, because they shared out a height the stacked layout doesn't
   have. Removed the 70vh cap on Agent Summary there, which only clipped
   larger rosters.

## Pass 20 — Large teams, accessibility, cleanup

The second batch from the UI review.

1. **Large teams are readable.** With 30 agents at 1080p every roster row was
   cut in half. Agent Summary now measures how many rows fit and adds columns
   when one isn't enough, with a two-line row that drops the avatar (its color
   only repeated the state). Tested up to 50 agents, at 1366x768, 1080p and 4K.
2. **The roster is a real table,** so a screen reader can connect a value to
   its person and column. It was a list with unrelated text above it. A gauge
   without a reading is announced as "No data", not as 0.
3. **Contrast.** An axe scan found the blue "Talking" text on its blue tint at
   4.3:1, under the 4.5:1 minimum, so the tint is fainter. It also found that
   Pass 19's fade on stale cards took their labels to about 2:1; stale cards
   now lose their color and dim only the numbers.
4. **Icon font from 460 KB to 4 KB.** It held every Tabler icon for the 20 in
   use. It is now generated (`npm run icons`) and bundled with the styles,
   which also ends the "Unable to locate stylesheet" build warning.
5. **Unused code removed:** `@angular/forms`, `@angular/animations`, the
   `readyAgentsCount` store value and four design tokens. The JavaScript is
   about 15% smaller. Transloco stays, for the switched-off Farsi/English
   support (`docs/ARCHITECTURE.md` §8). `@tabler/icons-webfont` is now a dev
   dependency, which takes its build tools out of the production package list.
6. **Stricter CI:** formatting, lint warnings, the icon font, a coverage floor,
   bundle size budgets and critical security advisories now fail the build.

## Pass 21 — Angular 22, a stricter page, and a calmer, clearer design

Three steps, with security and performance as the limits: upgrade first, prove
nothing broke, then restyle.

1. **Angular 18 to 22**, one major version at a time with the full test suite at
   each. Now without zone.js, on the current build tools, and with TypeScript 6.
   `@ngneat/transloco` was discontinued and is replaced by its successor,
   `@jsverse/transloco` (still switched off, `docs/ARCHITECTURE.md` §8). Known
   vulnerabilities in production packages went from 11 to 0. **Building now
   needs Node 22.22.3 or newer** (or 24.15, or 26).
2. **Compared with the Angular 18 build side by side**, on identical data:
   normal and odd values, failing, slow, hanging and recovering servers, broken
   `config.json`, reloads and a sub-path. The board showed the same thing in
   every case, and memory stayed level.
3. **A security policy in the page.** The board can only run code from, and talk
   to, its own server; injected scripts and HTML are refused. **This is the one
   deliberate difference from before: if `apiBaseUrl` is on another server, the
   policy has to allow it first** (`CONFIGURATION.md` §5). Photos still load from
   anywhere. CI checks the built page against the policy, and now fails on any
   known vulnerability, not only critical ones.
4. **Restyled, not rearranged.** Queue cards lead with "In queue" and "Current
   wait", shares of a whole have a bar, and numbers have their own 6 KB font. The
   nine queue values are the same. FCR, CWD/MAD/ACT and per-queue SLA are still
   provisional (§11). No new runtime packages.
5. **Little moves, and numbers never do.** Digits that flipped like a departure
   board were tried and dropped: they drew the eye to the effect instead of the
   number. What may move, and why, is in `docs/ARCHITECTURE.md` §6.4.
6. **Stale cards are easier to read.** Red without its color was at about 4.1:1
   on them, under the 4.5:1 minimum, so stale numbers are slightly brighter.
7. **Icons are pinned to Tabler 3.49.0**, the newest version whose 20 icons look
   exactly as before. From 3.50.0 the critical alert icon has a different shape.

## Pass 22 — A configurable board

Which modules appear, and where, now comes from a `board` block in
`assets/config.json`, so one build can be a different wallboard for each company
(`CONFIGURATION.md` §6). The default is the board as it was: screenshots before
and after are identical at four screen sizes, with 5 and with 30 agents.

1. **One setting, no new parts.** It is read, checked and defaulted by the same
   service as the rest of `config.json`. Installations without the block keep the
   default board.
2. **Only the data in use is requested.** Before, a module left out would still
   have had its data requested, and a backend without that data would have made
   the footer report old data all day.
3. **Cards in one row are equally tall.** KPI Metrics, Calls Summary and Top
   Agents were shorter than their neighbours when placed beside other modules.

Titles, visible fields and per-module limits are still the same for every company.

## Pass 23 — One branch again

`release/dotone` had been a separate branch since August, with its own copy of
everything. What it did differently is now settings and modules, so DotOne runs the
same build as everyone else, with `companies/dotone/config.json`
(`CONFIGURATION.md` §8). Compared side by side on the same data, the two showed the
same values.

1. **Agents of the Month.** Up to three winners on a podium. The names come with the
   response, so a winner who is off shift is no longer shown as "?". The older
   response, one winner without a name, still works.
2. **Total Calls**, a new module: `call-totals`. Only boards that show it request its
   data.
3. **KPI Metrics shows the numbers a company chooses.** DotOne asked for no FCR for
   now. "Calls in queue" is available again, and still off by default.
4. **A favicon.**

Not taken over: the branch's styling, which Pass 21 replaces; its inbound count from
another endpoint, which nothing displays; and its development settings.
An unfinished redesign from August, never committed, had the same aim as Pass 21. It
is kept in the history only.

## Pass 24 — Rebuilt around modules, with a board editor

The board looks and polls exactly as before: screenshots of the default board and of
DotOne's are identical at four screen sizes, with 5 and with 30 agents.

1. **A folder for each module**, with the name it has in `config.json`. Two tables,
   `MODULES` and `RESOURCES`, replace the lists that had to be kept the same in the
   client, the store, the board and the settings.
2. **More settings**: the title of the board, and the title and fields of every module.
3. **A board editor** at `#editor`: drag and drop, forms, a preview with the real board,
   and a `config.json` to download. A wall display doesn't download it. Angular features
   that it needs add 4 KB to the board's first load.
4. **`npm run release -- <company>`** builds the release of one company.
5. **What works differently.** A response of the wrong shape costs only its own cards,
   where it used to count as a failed poll. A misspelled or repeated setting is reported
   in the console. Without a `title` the board is called "Call Center Wallboard".
6. **Removed, as nothing used it**: Transloco with its empty language file, the `en`/`fa`
   leftovers and the RTL rule, the `notReadyRatio` limit, the lowest agent's calls per
   direction, addresses in the environment files, and code that was commented out. It is
   all in the history of this repository.

## Pass 25 — One website for all boards, company branding, and a new logo

1. **The address chooses the board**: `/?board=dotone` reads
   `assets/boards/dotone/config.json`. `npm run release` builds one website with the
   boards of all companies; `npm run release -- dotone` still builds one for a single
   company.
2. **Screens update themselves.** Each reads its settings again every minute, past the
   browser's cache, and takes over a change without a reload.
3. **Logo and color of a company** in `config.json` and in the editor. Colors that already
   mean something on the board are refused, and dark ones are made readable.
4. **Other names for fields** (`labels`), and arrows in the editor to change their order. A
   long name is shortened, never the value beside it. "AVG Talk Time" can be renamed now,
   but what the backend means by it is still open (`docs/ARCHITECTURE.md` §10).
5. **A logo and favicon of our own.** The old favicon was black on transparent, and
   invisible on a dark browser tab. The shared page and the default settings no longer
   carry the name of one company.
6. **Calmer cards.** Card icons lost their blue box, a good CSAT is green like a good SLA,
   and Talk in and Talk out have different icons.
7. **Fixed on the way**: the best agent of the day was saved under one name for the whole
   website, so one company's agent could have shown on another company's board.

## Pass 26 — A new design, animals, and one table for every number

Every value is the same as on the Angular 18 board: about 1,600 of them, read off both
boards side by side with normal, large, odd and missing data, failing servers and own
limits.

1. **A band at the top says what needs attention now**, in the largest type on the board,
   and lights the screen up in amber or red. Results of the day, such as the share of
   abandoned calls, are listed there but don't light up: they stay bad all day after a bad
   morning. A company can switch the band off.
2. **Queues fit, however many there are.** They are cards while there is room, and
   otherwise a table with the most urgent first. Long names get a second line. A company
   chooses which queues show.
3. **People are animals**, folded from flat planes like paper. The animal follows from the
   agent's ID, and its color is that of the state. A headset is on for ready, with its
   microphone down for talking, and off otherwise. Winners are white paper on the company's
   color. `"faces": "initials"` brings the initials back.
4. **The agent list** shows who is ready first, with the time in the state in large type.
   A larger team gets simpler rows, but the name always keeps its room: at 1920x1080 none
   of 20 letters is cut off with up to 32 agents.
5. **SLA, CSAT and FCR have a history** of one hour, kept in the browser, because the
   backend only sends the present.
6. **Motion**: rows glide to their new places, cards come in one after the other, dials and
   bars slide. All of it runs on the graphics card. The board does no more work than the
   old one and keeps 60 frames per second on a processor that is six times slower.
7. **One table for numbers** (`core/metrics/`) replaces a `switch` in four components. A new
   number is one line, and the new `numbers` module can show any of them. Calls Summary,
   KPI Metrics and Total Calls are now one component, and SLA and CSAT are another.
8. **Several cards of one module**, each with its own settings and limits. Cards that fill
   the same column share its height evenly.
9. **A sample call center** for development and demonstrations, `?sample` and
   `?sample=large`, with numbers that change like real ones.
10. **One typeface everywhere**, Barlow Semi Condensed. Words used to be in whatever font
    the computer had.

What works differently: a missing time or percentage is a dash, not `--:--` or `--%`. FCR
always has one decimal. The table and the agent list have another order than the backend.
The footer is gone: the header says whether the numbers are live. A limit counts for a
number as it shows: 4.6% abandoned shows as 5%, so it is now amber from 5% on. The first
load is 90 KB instead of 77, mostly for the typeface and the animals.

**Bugs that came up on the way**: the best agent of the sample could have shown on a real
board, because both used the same storage. A setting called `constructor` was accepted.
The tests measured text in a fallback font and at the size of a phone. They now use the
board's own font and run at 1920x1080.

## Pass 27 — Undo and templates in the board editor

1. **Undo and redo**, with buttons and with Ctrl+Z or ⌘Z. A word that is typed is one step.
   Opening a file and starting over can be undone as well, so the editor no longer asks
   before it does that. It still asks before the page is left with changes that are in no
   file.
2. **Five templates to start from**: the standard board, a small team, a large team, many
   queues, and one for visitors without names of people. They only change the layout.
   "Large team" shows the complete names of 60 agents at 1920x1080 and of 50 at 1366x768,
   where the standard board has room for 32 and 28.
3. **A click on a card in the preview** opens its settings.

**Fixed:**

- A board that started while the backend was down said "Updated 29970621 min ago" and
  "Nothing needs attention right now" until the third failed try. It now says
  "Connecting…" until the first numbers arrive.
- Agents of the Month cut off a long word in a name, such as "محمدحسینی", while there was
  space next to a short one. The three now share the width by what their names need.

## Pass 28 — Fixes after an outside review

A review of the board at `174fe99` found twelve problems. Eleven are fixed.

**Numbers that looked right and weren't:**

1. **One request that hung stopped the whole board**, because all of them shared one time
   limit. Each has its own now.
2. **Old numbers could pass for current ones**: after an outage, for a request that still
   failed, and on a card that came back to the board after a while.
3. **"Nothing needs attention" while the queues had never loaded.** The band and the header
   now say which numbers are missing.
4. **With another `apiBaseUrl`, the numbers, trends and best agents of the old one stayed.**
   They start again now. The browser keeps them under new names for this, so after this
   release each board's best agents and trends start again once.
5. **A response of the wrong shape replaced good numbers with dashes** and counted as fresh.
   Every value is checked now. An average may be `null`, and a provisional field missing.

**Settings:**

6. **A server that hung kept the board from starting.** It waits eight seconds now, and never
   reads the settings twice at the same time.
7. **`?board=dot.one` opened the board of `dotone`.** Such a name is refused, and so is a file
   without anything usable in it.
8. **An interval too long for a browser made it ask without a pause.** 2147483647 ms is the
   most now.
9. **Every company in `companies/` is checked**, in CI and before a release, without a list to
   keep up to date (`npm run companies:check`).

**Layout and editor:**

10. **The lines of a queue's card were printed over each other** when it was low, such as
    with "Large team" at 1366x768. Its text gets smaller, and then the queues are a table.
    "Large team" with three queues is one at 1920x1080 too, where the lines touched.
11. **The only queue could be taken off its card** in the editor, which did nothing. The
    editor also says now which cards are cut off.

Still open is what "AHT" means: the board shows the time to talk under that name
(`docs/ARCHITECTURE.md` §10). Only the backend team can say which one is right.

## Pass 29 — Versions

1. **Releases have a version**, such as 2.1.0, and a git tag with the same number.
   `npm version` makes both, and pushing the tag publishes the release on GitHub, after all
   checks.
2. **The board editor shows the version**, next to its title. A build that is not of a tag says
   so.

The Angular 18 board was 1.0.0 and never had a tag. This one still has that number in
`package.json`, and its first release is to be 2.0.0.

## Pass 30 — A simpler editor, and themes

1. **Six themes** (`brand.theme`): Midnight, which is the look so far, Graphite, Nord,
   Dracula, Catppuccin and Light. A company's color is on top of any of them, and
   `brand.color` that is left out is now the one of the theme.
2. **The editor shows less at a time**: Layout, Look and Settings are three groups, and the
   limits of a card are folded away.
3. **Most of its text is gone.** What is left prevents a mistake, and shows when it helps:
   which file to replace is said after the download.

## Pass 31 — All settings in the editor, and releases for a server

1. **Every setting is in the editor.** New ones: `paths` for each kind of data,
   `requestTimeoutMs` and `missedPollsBeforeStale`, which were in the code before, and the
   limits of all cards.
2. **The editor makes a release**: a zip with the website of a company, its `nginx.conf` and
   `INSTALL.txt`. `npm run release` makes the same file. It also allows the server of the API in
   the security policy, which was a step by hand.
3. **A company can have a `server.json`**, with the address of its backend and its domain. It is
   not copied to the website.
4. **`apiBaseUrl` is checked**: a path that starts with `/`, or an address with `http://` or
   `https://`. Anything else is refused now, and the usual one is used.

`nginx.conf` has not run in a real nginx yet. Try the first one with `nginx -t`.

## Pass 32 — One place for each thing

No screen looks or works differently. 50 screens of the board and the editor were compared
with those from before.

1. **The folders of the app depend on each other one way only**, and lint checks it. Before,
   `config`, `metrics`, `data-access` and `state` all used each other. New ones are
   `core/resources/`, `core/cards/` and `core/memory/`.
2. **What was written several times is one component**: the icon, the bar for a share, a flag
   in the band, and in the editor the text field, the group of buttons and the list of
   problems. A panel takes the whole card, and not five things out of it.
3. **The editor is in parts that do one thing each.** `EditorStore` has the draft and its
   undo, `UndoShortcutsDirective` the keyboard, and the form of a card is five components.
4. **A spec that failed now and then doesn't any more.** It read the clock twice, and expected
   the same time.

## Pass 33 — The admin, and releases of the wallboard alone

The board editor was a part of every board: whoever added `#editor` to the address could see it.
Now a company gets its wallboard and nothing that hints at more.

1. **Two apps in one project.** `src/app/` is the wallboard, `src/admin/` the admin, which
   `npm run admin` starts on this computer only. It takes the place of the editor.
2. **The admin has all companies** and really saves: add one, also like another one, change it, and
   delete it. Each task has a page of its own, with a menu beside it, in a plain light or dark look
   that is made for a laptop. The preview and the release are pages, too.
3. **Test connection** asks the API for all that the board shows, and says what it can't use.
4. **A release is for one company**: `npm run release -- <company>`, or the page Release. It has a
   `docker-compose.yml` now, and no sample numbers or other boards. The page lists what is new since
   the last one (`released.json`).
5. **Gone:** one website with the boards of all companies, `?sample` on a finished board, and the
   file on GitHub, which had the settings of every company in it.

The wallboard looks and works as before: 30 screens are the same to the pixel, and it is 12 KB
smaller. The specs are 581 for the wallboard and 197 for the admin.

The `nginx.conf` of a release has still not run in a real nginx.
