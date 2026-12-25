# Architecture

How the app is built, and why. This file describes the current state only; what
changed and when is in `docs/CHANGELOG.md`.

## 1. Structure

```
companies/<name>/              one company's settings, and its logo
src/main.ts                    opens the board, or the editor at #editor
src/app/
├── board/                     draws the layout; the header and the footer
├── modules/<name>/            the cards, by the name they have in config.json
├── editor/                    the board editor, loaded only when it is opened
├── core/
│   ├── config/                reads and checks config.json; the MODULES table
│   ├── data-access/           the RESOURCES table, the requests, the polling
│   ├── models/                the data as the board uses it
│   ├── policies/              when a number is amber or red, when data is old
│   └── state/                 BoardStore: all live data
├── shared/                    components that know nothing about requests or the store
└── testing/                   sample data for specs
```

Two tables describe what there is, and everything else works from them:

- **`MODULES`** (`core/config/modules.ts`): every module, with its title, the data it
  uses, the fields a company can choose and the limits that color it.
- **`RESOURCES`** (`core/data-access/resources.ts`): every kind of data, with its
  address, its sample response and the function that translates it.

### 1.1 Adding a module

1. Write the component in `modules/<name>/`, with a spec. It gets everything through
   `input()`: `settings`, `status` and its data.
2. Describe it in `MODULES`.
3. Give it a `@case` in `board.component.html`.

The build fails while 2 or 3 is missing. The editor, the checks of `config.json`, the
requests and the stale marks need nothing more.

The template chooses with `@switch` and not from a list of component classes, because
that way the compiler checks every input.

**Another version of a module for one company** is a new module with its own name.
Never check which company it is inside a shared one. A smaller difference, such as
which numbers show, is a setting.

### 1.2 Adding data

1. Write a file in `core/data-access/resources/`, with the response (`Dto`) and the
   function that translates it into a model.
2. Add a line to `RESOURCES`.
3. Name it in `uses` of the modules that show it.

Only what the modules on the board use is requested, and only that counts as out of
date in the footer.

### 1.3 Shared components

| Component                                 | What it owns                                                                         |
| ----------------------------------------- | ------------------------------------------------------------------------------------ |
| `PanelComponent` (`app-panel`)            | The card: surface, heading, and the loading, empty and stale states. In every module |
| `TilePanelComponent` (`app-tile-panel`)   | A panel with a row of numbers. Calls Summary, KPI Metrics and Total Calls            |
| `GaugePanelComponent` (`app-gauge-panel`) | A panel with one "lower is worse" score. SLA and CSAT                                |
| `MeterComponent` (`app-meter`)            | The dial alone                                                                       |
| `MetricTileComponent` (`app-metric-tile`) | One labelled number, with its severity look                                          |
| `AvatarComponent` (`app-avatar`)          | Photo, or initials when there is none or it fails to load                            |
| `StatusBadgeComponent`                    | An agent's state as a pill                                                           |
| `AgentStateDonutComponent`                | Ready, talking and not ready as a ring                                               |

A component that needs to fetch something doesn't belong in `shared/`.

## 2. Tech stack

| Concern   | Choice                                                     | Why                                                           |
| --------- | ---------------------------------------------------------- | ------------------------------------------------------------- |
| Framework | Angular 22, standalone components, no NgModules or zone.js | Signals say what changed, so nothing has to watch every event |
| Language  | TypeScript, `strict: true`                                 | Finds a changed response type at build time                   |
| State     | Signals in one injectable service, no NgRx                 | There are eight kinds of data and no user actions             |
| Styling   | SCSS with CSS custom properties as design tokens           | One place for colors and sizes                                |
| Dragging  | Angular CDK, in the editor only                            | Made by the Angular team; not downloaded by a wall display    |
| Icons     | Tabler, cut down to the icons in use                       | 4 KB instead of 460 KB; see §6.2                              |
| Numbers   | Barlow Semi Condensed, cut down to 23 characters           | Digits of equal width that read from a distance; see §6.2     |
| Testing   | Jasmine and Karma                                          | See §7                                                        |

There is no router: two pages, one of them hardly ever opened, don't pay for one.

## 3. Data

```
backend → BffClientService → PollingDataSource → BoardStore → BoardComponent → modules
          asks and translates  every few seconds   last good     the only one that
                                                   values        reads the store
```

- **The backend is a BFF** (backend for frontend) that does the work of reading the
  telephony system. The board never talks to that system itself.
- **Each request can fail alone.** So can its translation: a response of the wrong
  shape costs only the cards that show it. When every request of a poll fails, the
  connection counts as lost.
- **The store knows only the `DataSource` interface**
  (`core/data-access/data-source.token.ts`). Getting the data over a WebSocket would
  be another class for that token in `app.config.ts`, and no other change.
- **Top Agents keeps the best of the day**, which only rises and starts again after 24
  hours. It is saved in `localStorage`, to survive a refresh. Inbound and outbound
  each own a `TopAgentTracker`, so that they share nothing.

## 4. Settings

`AppConfigService` reads the settings before the board starts: `assets/config.json`, or
`assets/boards/<name>/config.json` for an address with `?board=<name>`. `parseConfig()`
turns it into a complete `AppConfig`: it never throws, replaces what is wrong with the
default and reports it. `toConfigFile()` is its opposite, and writes only what is not
the default.

- **A screen reads its file again every minute** and takes over a change without
  reloading the page. A reload while a server is being updated could end in an error
  page, with nobody there to refresh it. The editor doesn't do this: it would replace
  what someone is working on.
- **A name that doesn't exist shows an empty board that says so.** The default board
  would show numbers that belong to someone else.
- **What the browser remembers is kept per board** (`TopAgentBase`), because all boards of
  a website share one `localStorage`.

**A company's color** (`core/config/brand.ts`) replaces `--color-status-accent` on
the board, and what `_tokens.scss` makes from it follows. A color that is close to
green, amber, red or gray is refused, and a dark one is made lighter until small text in
it has the contrast of §6.3.

A setting that changes how one module looks goes through `MODULES` and reaches the
module as an `input()`. How to use the settings is in `CONFIGURATION.md`.

## 5. Severity and old data

`core/policies/status-thresholds.policy.ts` is the only place with limits. Components
take them from `AppConfigService` and call `getSeverity()`, `getInverseSeverity()` or
`getRatioSeverity()`. A missing reading is `normal`: unknown is not the same as bad.

What a severity looks like is a separate concern, in
`shared/severity-visuals.ts` (label, color, background, icon). The
agent-state equivalent is `shared/status-visuals.ts`. Rules for both:

- **Warning and critical colors mean "needs attention" and nothing else.**
  A tile's own identity color (`--color-direction-inbound`/`-outbound`)
  must not be one of them, and Not Ready is neutral gray, not red.
- **A good value is green everywhere**, and the accent blue never says good or bad: a
  company can replace it.
- **Severity is never shown by color alone.** Warning and critical
  always come with an icon that has a text label.

### 5.1 Stale data

`core/policies/freshness.policy.ts` decides when data is too old to be presented as
current: after three missed polls in a row (`MISSED_POLLS_BEFORE_STALE`, also the
point at which `PollingDataSource` reports the connection as lost).

- `BoardStore.statusOf()` gives the status of any set of resources, because one
  request can fail while the rest work. `BoardComponent` asks it for what `uses` says.
- `PanelComponent` shows it: the numbers stay up, dimmed and without color, and the
  heading says since when. The footer says "Live, but some data is out of date".

## 6. Component design

- Every component is standalone, `OnPush`, and gets its data through signal `input()`s.
- Colors, spacing and type come from `shared/styles/` only. Lengths are in `rem`, so
  that they scale (§8).
- **Top Inbound and Top Outbound Agent are two components in one card.** They share
  `TopAgentBase`, which needs its `@Directive()`: Angular only registers the `input()`s
  of a base class that has one. Without it the build fails with `NG8002`.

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

The icon of a card is small and gray, because it only says what the card is about. Color
and boxes are for numbers.

The logo, `assets/logo.svg`, is a headset whose headband is a dial. It is also the
favicon; `favicon.png` is the same picture for browsers that take no SVG.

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

Specs sit next to the code, and use the sample data in `src/app/testing/`. They cover
the translation of every response, the settings, the policies, the store, every module
and the editor. `npm run test:ci` fails below the floor in `karma.conf.js`.

`app-config.spec.ts` also reads the settings file of every company, so a misspelled
name fails there and not on the wall.

CI (`.github/workflows/ci.yml`) runs formatting, lint with no warnings allowed, the
icon check, tests, a production build within the size budgets in `angular.json`, and
the security check (§12). A separate job fails on any known vulnerability in a
production package.

## 8. Layout: one screen, no scrolling

- The board is exactly as tall as the screen, and nothing on it scrolls.
- **Everything scales with the screen from one place**: the root font size in
  `_typography.scss` follows the viewport (18px at 1920x1080, 36px at 4K, never below
  14px), and every length is in `rem`. A `px` length will look too small on a 4K wall
  display.
- **A module either fills or doesn't** (`fill` in `MODULES`). One that fills shares the
  spare height of its column and has `height: 100%`. The others are as tall as their
  content and must not have it: it would be a height that depends on itself. The two
  host styles are `modules/filling-module.scss` and `modules/compact-module.scss`.
- **Content that depends on the width of its card uses container queries**, not media
  queries: a queue's card is one of two or one of five, which the screen can't tell.
  Keep to `inline-size`: a `container-type: size` on the gauges made every tick of the
  clock lay them out again.
- **Agent Summary doesn't scroll either.** It measures how many rows fit at their
  smallest readable height, and a team too big for one column gets more columns with
  shorter rows. At 1920x1080 one column holds 17 agents, two hold 34 and three hold 51;
  past that, names are heavily shortened. Rows never shrink below `MIN_ROW_REM`.
- **Each queue has its own card with its own numbers.** Nothing is added up or averaged
  across queues.
- Below 1000px the columns go below each other and the page scrolls. Filling one screen
  is a promise for wall displays, not phones.

## 9. The board editor

`editor/` makes a `config.json`. It has no server part, on purpose: nothing in it can
change what is on a wall, so there is nothing to protect with a login.

- **It is loaded with a plain `import()`** in `main.ts`. `@defer` or a router would add
  more to what every wall display downloads.
- **The preview is the real board**, at the size in `rem` of a real screen, scaled down.
  Not a frame: the security policy forbids those, and should.
- **Every change goes through the file.** The draft is written as `config.json` and read
  back by `parseConfig()`, the way a wall does it. So the preview and the list of
  problems can't differ from what happens there.
- **The forms are drawn from `MODULES` and `LIMITS`.** They know no module by name.
- **All moves are functions in `layout/layout.ts`**, shared by dragging and by the arrow
  buttons.
- Rows and gaps keep their size while something is dragged, because CDK measures the
  places to drop only once.

## 10. Open items

The meaning of these was assumed, because there is no confirmed contract with the
backend yet. Each has a `PROVISIONAL` comment in the code. Confirm them before go-live:

- **FCR**: what counts as resolved (one contact, or the same day), and the field's name.
- **The queue's wait and talk times**: "Current wait" is taken to be the longest caller
  waiting right now, "Longest wait" the longest wait so far, and "AVG Talk Time" the
  average time to handle a call.
- **SLA of each queue**: the shape of the response.
- **Total Calls**: which period the totals cover, so the card doesn't say.
- **The list of queues**: the board shows as many as the backend sends. The sample data
  has two.

## 11. Next steps

1. Confirm §10 with the backend team.
2. Let the editor save: a small service with a login that keeps a draft and the history
   of each company's `config.json`, and publishes it.
3. "New card from a metric": a company picks a number, a label and a limit, without
   code. Never let anyone paste HTML or code into a board.
4. End-to-end tests against a real backend.

## 12. Security

- **The page carries a strict Content Security Policy** (`src/index.html`). It
  may only run code from, and talk to, the server it came from; inline scripts,
  `eval`, frames and forms are blocked. Trusted Types makes the browser refuse
  text turned into HTML or script, except by Angular's own sanitizer.
- **Pictures are the one exception** and may come from any server, because the
  address of an agent's photo arrives with the data.
- **The board's script and style files have integrity hashes**, so a browser refuses one
  that was altered after the build. The editor's file has none, as it loads later.
- **Nothing comes from another company's server.** Fonts and icons are built into the
  app.
- **`config.json` is data, never code.** Titles are shown as text, and a module can only
  be one that is in the build.
- `npm run security:check` fails if a built page breaks the policy, for example
  after an Angular update starts adding an inline script.

What to change when the API is on another server, and what only the web server
can set, is in `CONFIGURATION.md` §5.
