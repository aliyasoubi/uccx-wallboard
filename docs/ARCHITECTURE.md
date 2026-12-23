# Architecture — CCCX Call Center Dashboard

This is the stable reference for how the app is built and why. It
describes the **current state only**. For "what changed and when," see
`docs/CHANGELOG.md` — don't mix history back into this file.

Related docs: `SETUP.md` (run it), `CONFIGURATION.md` (point it at a
real backend), `docs/CHANGELOG.md` (history).

## 1. Module mapping

| #   | Module                                                                          | Selector(s)                                                   | Path                                                         |
| --- | ------------------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------ |
| 1   | Call Summary Displays (Incoming/Outbound/Answered/Abandoned)                    | `app-call-summary-displays`                                   | `features/dashboard/components/call-summary-displays/`       |
| 2   | Top Inbound Agent                                                               | `app-top-inbound-agent`                                       | `features/dashboard/components/top-inbound-agent/`           |
| 3   | Top Outbound Agent                                                              | `app-top-outbound-agent`                                      | `features/dashboard/components/top-outbound-agent/`          |
| 4   | Agent Summary                                                                   | `app-agent-summary`                                           | `features/dashboard/components/agent-summary/`               |
| 5   | Agent of the Month (one winner, or a podium of up to three)                     | `app-agent-of-month`                                          | `features/dashboard/components/agent-of-month/`              |
| 6   | Agent State                                                                     | `app-agent-state`                                             | `features/dashboard/components/agent-state/`                 |
| 7   | SLA Gauge                                                                       | `app-sla-gauge`                                               | `features/dashboard/components/sla-gauge/`                   |
| 8   | Customer Satisfaction                                                           | `app-customer-satisfaction-gauge`                             | `features/dashboard/components/customer-satisfaction-gauge/` |
| 9   | KPI Metrics (FCR/AWD/AHT)                                                       | `app-kpi-metrics`                                             | `features/dashboard/components/kpi-metrics/`                 |
| 10  | Queue Displays (Inbound/Handled/In Queue/Abandons/CWD/MAD/ACT/Ready Agents/SLA) | `app-queue-list` (one instance per queue via `[queue]` input) | `features/dashboard/components/queue-list/`                  |
| 11  | Header (Title/Clock/Date)                                                       | `app-header`                                                  | `features/dashboard/components/header/`                      |
| 12  | Footer (System Status/Last Update)                                              | `app-footer`                                                  | `features/dashboard/components/footer/`                      |
| 13  | Total Calls (calls and talk time by direction; not on the default board)        | `app-call-direction-totals`                                   | `features/dashboard/components/call-direction-totals/`       |

**Modules 2/3 share one card but are two separate components, not one
parameterized component.** `TopAgentsComponent` (`app-top-agents`,
`features/dashboard/components/top-agents/`) is a presentational
wrapper: it owns the card chrome and the two-column grid, and is what
`DashboardComponent` actually renders. Inside it,
`TopInboundAgentComponent` and `TopOutboundAgentComponent`
each have their own selector, file, and spec, and each renders a bare
`.direction-column` (a per-direction left accent border in place of the
card border/shadow they used to carry individually). The names below are
the module names, not the on-screen text: the card is titled "Top
Agents" and each column is labelled only by direction — "Inbound" /
"Outbound". They share their
tracker-wiring logic via an abstract `@Directive()` base class,
`TopAgentBase` (`features/dashboard/components/top-agent-base/`), which
provides the shared template/styles and the effect-driven tracker logic.
`@Directive()` (not a plain class) is required here — Angular's compiler
only registers a base class's `input()` properties for template binding
if that class has itself been processed as a Directive or Component;
skipping this decorator builds fine but fails template type-checking in
every subclass (`NG8002`).

Shared, non-feature-specific primitives (`shared/components/`; no
HTTP/store knowledge, reused across modules):

| Primitive                                 | What it owns                                                                                 |
| ----------------------------------------- | -------------------------------------------------------------------------------------------- |
| `PanelComponent` (`app-panel`)            | The card: surface, heading row, and the loading/empty/stale states. Every module renders one |
| `GaugePanelComponent` (`app-gauge-panel`) | A panel holding one "lower is worse" score. SLA and CSAT are only sets of inputs to it       |
| `MeterComponent` (`app-meter`)            | The dial alone                                                                               |
| `MetricTileComponent` (`app-metric-tile`) | One labelled number, with its severity look                                                  |
| `AvatarComponent` (`app-avatar`)          | Photo, or initials when there is none or it fails to load                                    |
| `StatusBadgeComponent`                    | An agent's state as a pill                                                                   |
| `AgentStateDonutComponent`                | Ready/Talking/Not ready split                                                                |
| `FormatDurationPipe`                      | Seconds to `m:ss`                                                                            |
| `FormatHoursPipe`                         | Seconds to whole hours, for long totals                                                      |

### 1.1 Which modules are on the board

The `board` block in `assets/config.json` lists the modules and their places
(`CONFIGURATION.md` §6). `core/config/board.ts` checks it, and
`DashboardComponent` draws it.

To add a module, or a company's own version of an existing one:

1. Write the component. It gets everything through `input()`, like the others.
2. Add its name to `BOARD_MODULES` in `core/config/board.ts`, with the data it
   uses and whether it fills spare height.
3. Give it a `@case` in `dashboard.component.html`.
4. Use its name in that company's `config.json`.

The template picks modules with `@switch`, not from a list of component classes,
because that way the compiler checks every input. `@default never` fails the build
if step 3 is forgotten. A company's own version is a new module with its own name.
Don't add company checks inside a shared one.

A smaller difference, such as which numbers a module shows, is a setting instead:
the `modules` block, checked by `core/config/module-settings.ts` and handed to the
module as an `input()`. Each company's file is in `companies/`
(`CONFIGURATION.md` §7 and §8).

`uses` is why a module can simply be left out: data that no module uses is not
requested, and doesn't count as out of date in the footer.

## 2. Tech stack

| Concern        | Choice                                                      | Rationale                                                                          |
| -------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Framework      | Angular 22, standalone components, no NgModules, no zone.js | Signals say what changed, so nothing has to watch every event                      |
| Language       | TypeScript, `strict: true`                                  | Prevents DTO/contract drift                                                        |
| State          | Angular Signals in injectable services (no NgRx)            | Small set of live resources — signals keep it simple                               |
| Live data      | Polling behind a swappable `DataSource` interface           | A WebSocket upgrade later is a contained, isolated change                          |
| Backend        | BFF (Backend-for-Frontend) layer                            | Frontend never talks directly to the raw telephony/reporting system                |
| Runtime config | `assets/config.json`, loaded via `provideAppInitializer`    | API address / poll interval / thresholds editable on a deployed server, no rebuild |
| Styling        | SCSS + CSS custom properties as design tokens               | Single palette/type-scale source of truth                                          |
| Icons          | Tabler, cut down to the icons in use                        | Self-hosted, 4 KB instead of 460 KB; see §6.2                                      |
| Numbers        | Barlow Semi Condensed, cut down to 23 characters            | Digits of equal width that read from a distance; see §6.2                          |
| Testing        | Jasmine/Karma                                               | See §7                                                                             |
| Tooling        | Angular CLI (esbuild), ESLint (`npm run lint`)              | Standard, low-maintenance                                                          |

## 3. Backend — BFF, not direct-to-source

The frontend never calls raw telephony/reporting endpoints directly.
`BffClientService` stands in for a Backend-for-Frontend that owns
normalization, aggregation, and polling of the source system. It
currently reads static JSON fixtures (`useMockFixtures: true`); pointing
it at a real BFF is a config change — see `CONFIGURATION.md`.

### 3.1 Runtime configuration

`app.config.ts` uses `provideAppInitializer` to load
`assets/config.json` via `AppConfigService` before the app renders.
`BffClientService` (API base URL) and `PollingDataSource` (poll
interval) both read from `AppConfigService.config()`, not from the
compiled `environment.ts`. `useMockFixtures` stays a build-time
`environment.ts` flag; `apiBaseUrl`, `pollIntervalMs`, and the
`thresholds`, `board` and `modules` blocks are all runtime-editable via
`assets/config.json`.
Full instructions in `CONFIGURATION.md`.

## 4. Data layer — DataSource abstraction

The store depends only on the `DataSource` interface
(`core/data-access/data-source.token.ts`). `PollingDataSource` is the
only implementation today; a future `WebSocketDataSource` is a one-line
provider swap in `app.config.ts` — nothing in the store, mappers, or
components changes.

## 5. Status/severity policy

`core/policies/status-thresholds.policy.ts` is the single place
threshold numbers live (SLA, CSAT, FCR, abandon ratio, wait times,
etc.), sourced from `assets/config.json`'s `thresholds` block.
Components call `getSeverity()` / `getInverseSeverity()` /
`getRatioSeverity()` rather than hardcoding thresholds inline. A missing
or non-numeric reading is `normal`: unknown is not the same as bad.

What a severity looks like is a separate concern, in
`shared/severity-visuals.ts` (label, color, background, icon). The
agent-state equivalent is `shared/status-visuals.ts`. Rules for both:

- **Warning and critical colors mean "needs attention" and nothing else.**
  A tile's own identity color (`--color-direction-inbound`/`-outbound`)
  must not be one of them, and Not Ready is neutral gray, not red.
- **Severity is never shown by color alone.** Warning and critical
  always come with an icon that has a text label.

### 5.1 Stale data

`core/policies/freshness.policy.ts` decides when data is too old to be
presented as current: after three missed polls in a row
(`MISSED_POLLS_BEFORE_STALE`, also the point at which `PollingDataSource`
reports the connection as lost).

- `DashboardStoreService.resourceStatus` holds a `ResourceStatus`
  (`loading`/`fresh`/`stale` plus the time of the last good load) **per
  resource**, because one endpoint can fail while the rest work.
- `DashboardComponent` passes each module the status of the resource that
  feeds it; the two modules with two sources use `combineStatus()`.
- `PanelComponent` shows it: the numbers stay up, dimmed and without color,
  and the heading row says since when. `FooterComponent` says "Live, but
  some data is out of date" rather than plain "Live".

A new module needs a `status` input passed on to its `app-panel`.

## 6. Component design

- Every dashboard module (§1) is a standalone component,
  `ChangeDetectionStrategy.OnPush`, with signal `input()`s. Only
  `DashboardComponent` (the shell) reads the store; every other module
  receives data via inputs.
- `TopAgentTracker` (`core/state/top-agent-tracker.ts`) is a plain
  class, not a DI singleton — each Top Inbound/Outbound Agent component
  constructs and owns its own instance via `TopAgentBase` (see §1), so
  there's no shared mutable state between the two modules. It tracks a
  running high-water mark (only rises, resets every 24h) and persists to
  `localStorage` so a page refresh doesn't lose the day's max.
- Design tokens (`shared/styles/_tokens.scss`, `_typography.scss`) are
  the only source of colors/spacing/type — nothing hardcoded
  per-component. Lengths are in `rem` so that they scale (see §9).

### 6.1 Signals gotchas (learned the hard way — see `docs/CHANGELOG.md`)

Two runtime bugs from building `TopAgentBase`, worth knowing before
touching signal/effect code anywhere in this app:

1. **Never write to a signal from inside a `computed()`.** Angular
   throws `NG0600`. Construct/mutate stateful things like
   `TopAgentTracker` inside an `effect()` instead.
2. **Don't expose derived state as `computed(() => x?.y() ?? fallback)`
   when `x` starts out null/undefined.** On the first evaluation the
   `?.` short-circuits before reading any signal, so Angular records
   zero dependencies and treats the result as constant forever — it
   will never recompute even after `x` becomes populated. Have the
   effect write into a plain owned `signal()` instead.

### 6.2 Icons

Icons are Tabler font icons: `<i class="ti ti-users" aria-hidden="true"></i>`.
`scripts/build-icons.mjs` finds every icon name in the templates and
TypeScript and writes a font with only those to `shared/icons/`. It runs
before `npm start`; after adding an icon while the dev server is running, run
`npm run icons`. CI fails if the committed font is out of date.

Write icon names out in full. One assembled at runtime (`'ti-' + name`) is
invisible to the script and will be missing from the font.

The digits come from a second small font, `shared/fonts/`, written by
`npm run numerals`. It holds only what numbers, times and percentages need. A
character it lacks falls back to the normal font, so add new ones to
`scripts/build-numerals.mjs`.

### 6.3 Accessibility

- Every card has a real heading, the gauges are `role="meter"`, and the
  roster is a table. Its explicit ARIA roles are needed: it is laid out with
  grid, which can make browsers drop the built-in table semantics.
- Text needs 4.5:1 contrast against what is behind it, including the tinted
  status backgrounds and the stale state. axe can't judge text over a gradient,
  so work those out by hand: the blue on its own tint is the tightest at 4.5:1.

### 6.4 Motion

Movement on the board shows a measurement moving, and nothing else. Numbers
simply change: they are what people read, so they never flip, roll or fade. A
wallboard also runs all day, often on a small computer behind the screen, so
these are rules, not taste:

- **Only four things move.** The dials and bars slide to their new value. A tile
  or dial that turns critical glows or dims softly twice, then stays still.
  The footer dot pulses once per successful update, so if it stops, the updates
  have stopped; it repeats only while the board is connecting.
- **Animate only `transform` and `opacity`.** The graphics card can do those
  without repainting or laying out the board. A new color, or a new split in the
  Agent State ring, simply appears: fading them cost a fifth of the board's work.
- **Never animate a shape inside an SVG.** The browser can't hand it to the
  graphics card and lays out the page on every frame. Give the moving part its
  own `<svg>` and animate that, as `MeterComponent` does.
- **Take durations from the motion tokens.** They become zero when the system
  asks for reduced motion, which switches everything off in one place.

## 7. Testing

Jasmine/Karma specs cover mappers, the severity and freshness policies,
`TopAgentTracker`/`TopAgentBase`, `AppConfigService`, `PollingDataSource`
(error/backoff behavior), `DashboardStoreService`, and dashboard
components. Run with `npm test` (interactive) or `npm run test:ci`
(headless, CI-friendly, with coverage; fails below the floor in
`karma.conf.js`). See `SETUP.md` for what's
real vs. mocked.

CI (`.github/workflows/ci.yml`) runs formatting, lint with no warnings
allowed, the icon check, tests, a production build that fails above the size
budgets in `angular.json`, and a check that the built page keeps to its own
security policy (§13). A separate job fails on any known vulnerability in a
production package.

## 8. Multi-language (Farsi + English, RTL)

Built (Transloco + `en`/`fa` translation files + RTL toggle) but not
wired into this release — the imports and provider are present but
commented out in `app.config.ts`, which also documents the exact
3-step re-enable process.

## 9. Layout — one screen, no page scroll

The dashboard fills exactly one viewport (any HD–4K display) with no
page-level scrollbar:

- `.dashboard { height: 100dvh; overflow: hidden; }` — nothing can grow
  taller than the viewport.
- Every row/column uses `fr`/`flex` proportions, not fixed pixels, so
  the layout reflows correctly at any resolution.
- **Everything scales with the screen from one place**: the root font size
  in `_typography.scss` follows the viewport (18px at 1920x1080, 36px at 4K,
  never below 14px), and all type, spacing and component sizes are in
  `rem`. A `px` length anywhere on the board will look too small on a 4K
  wall display.
- **Content that depends on the card's width uses container queries**, not
  media queries: `app-panel` is an inline-size container. The same queue
  card is one of two or one of five, which the screen width can't tell you.
  Keep to `inline-size`: a `container-type: size` on the gauges made every tick
  of the header clock restyle and lay them out again.
- Each panel component declares `:host { display: block; height: 100%; }`
  so custom elements (which default to `display: inline`) size
  correctly inside CSS grid/flex. Call Summary Displays, KPI Metrics and Top
  Agents deliberately do **not** get `height: 100%`, and pass `[fill]="false"`
  to `app-panel` for the same reason — see `docs/CHANGELOG.md` for the
  circular-sizing bug that taught us this. They use `display: grid` instead,
  which lets a card match its neighbours in the row without a height of its own.
- **Agent Summary** is the one panel with inherently unbounded
  content. It does **not** scroll. It measures how many rows fit at their
  smallest readable height, and a team too big for one column gets more
  columns with a shorter two-line row, so nobody is cut off or left out. At
  1920x1080 one column holds 17 agents, two hold 34 and three hold 51; past
  that, names are heavily shortened. Rows never shrink below `MIN_ROW_REM`.
- Below 1000px width, columns stack to one and page scrolling is
  re-enabled (the no-scroll guarantee is a desktop/kiosk-monitor
  promise, not a mobile one). Panels have no height to share out there, so
  rows that fill a panel need a flex-basis of `auto`, not `0`.

Default board (`DEFAULT_BOARD`):

- **Column 1**: Call Summary Displays → Top Agents (Inbound &
  Outbound, one shared card) → SLA/CSAT gauges → KPI Metrics
- **Column 2**: One Queue Displays panel per queue (Sales/Support/
  Billing) → Agent State / Agent of the Month (side by side)
- **Column 3**: Agent Summary (full height)

## 10. Queue Displays — per-queue, not aggregated

`QueueListComponent` takes a single `Queue` via its `queue` input and
renders that one queue's own nine parameters (Inbound, Handled, In
Queue, Abandons, CWD, MAD, ACT, Ready Agents, SLA) straight off the
input — no cross-queue math. In Queue and CWD ("Current wait") are the
large figures at the top, because they are what someone can act on now; the
other seven are a list below, with a bar under the two that are shares of a
whole (Handled and SLA). `DashboardComponent`
`@for`-loops `store.queues()` and renders one `app-queue-list` per
queue, so each queue (Sales/Support/Billing) gets its own panel with its
own title (`queue.name`). When the card is narrow (three or more queues),
each value moves below its label.

This replaces an earlier aggregated design (sum/max/weighted-average
across all queues into one "Waiting Queue"/"Serving Queue" pair — see
`docs/CHANGELOG.md` Pass 3–4 and Pass 9) — confirm with the contributor/
product owner whether dropping the cross-queue aggregation was
intentional. `Queue`, `CsqDto`, and `queue.mapper.ts` are unaffected;
this is a presentation-layer change only.

## 11. Open items / documented assumptions

Fields where a name, definition, or acronym meaning was mocked or
assumed because no real backend contract exists yet. Each is flagged
with a `PROVISIONAL` comment at its source — confirm with the
backend/BFF team before go-live:

- **FCR** (`CustomerServiceMetricsDto.fcr`, `ServiceMetrics.fcrPercent`)
  — no real backend field exists yet; confirm the real definition
  (single-contact vs. same-day resolution) and field name.
- **CWD / MAD / ACT** (`QueueTimingStatsDto`) — assumed meanings:
  - CWD = Current Wait Duration (longest caller waiting right now)
  - MAD = Max Abandon Duration (longest wait before an abandon)
  - ACT = Average Call Time (average total handled-call duration)

  Confirm these against the real UCCX/BFF contract.

- **Per-queue SLA** (`CsqDto.serviceMetrics`) — shape is unconfirmed
  against a real backend.
- **Total Calls** (`TotalCallSummaryDto`) — which period the totals cover is
  unconfirmed, so the card doesn't say.
- **Queue list** — still `Sales`, `Support`, `Billing` from the fixture;
  confirm the full CSQ list isn't fixed at three.

## 12. Roadmap

1. Confirm the open items in §11 against a real backend contract.
2. Wire `WebSocketDataSource` once the BFF supports push (§4) — no
   frontend rework needed beyond the provider swap.
3. Re-enable Transloco (§8) once language requirements are confirmed.
4. Add Playwright E2E coverage against a real/staging BFF (current
   tests cover the mapper/policy/component layer only).

## 13. Security

- **The page carries a strict Content Security Policy** (`src/index.html`). It
  may only run code from, and talk to, the server it came from; inline scripts,
  `eval`, frames and forms are blocked. Trusted Types makes the browser refuse
  text turned into HTML or script, except by Angular's own sanitizer.
- **Pictures are the one exception** and may come from any server, because the
  address of an agent's photo arrives with the data.
- **Script and style files have integrity hashes**, so a browser refuses one
  that was altered after the build.
- **No runtime package was needed for the design.** Fonts and icons are built
  into the app; nothing comes from another company's server.
- `npm run security:check` fails if a built page breaks the policy, for example
  after an Angular update starts adding an inline script.

What to change when the API is on another server, and what only the web server
can set, is in `CONFIGURATION.md` §5.
