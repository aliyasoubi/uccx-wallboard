# Architecture

How the app is built, and why. This file describes the current state only; what
changed and when is in `docs/CHANGELOG.md`.

## 1. Structure

One project with two apps. **The wallboard** is all that a company gets. **The admin** makes the
settings and the release of each company, and never leaves the computer it runs on.

```
companies/<name>/              one company's settings, its logo and its last release
src/main.ts                    opens the board
src/app/                       the wallboard
├── board/                     draws the layout, the header and the band under it
├── modules/<name>/            the cards
├── core/
│   ├── models/                the data as the board uses it
│   ├── policies/              when a number is amber or red, when data is old
│   ├── resources/             the RESOURCES table, and what the backend's answers mean
│   ├── metrics/               every number a board can show
│   ├── config/                reads and checks config.json; the MODULES table
│   ├── cards/                 all that a card has to know, and what needs attention
│   ├── data-access/           the requests, the polling, the sample
│   ├── memory/                what the browser remembers
│   └── state/                 all live data
├── shared/                    components and motion that know nothing about requests
└── testing/                   sample data for specs
src/admin/                     the admin (§9)
├── pages/<name>/              one page for each task
├── companies/                 the settings of all companies while someone works on them
├── controls/                  fields that several pages use
└── styles/                    its own look, small and plain
scripts/                       what runs in Node
├── admin/                     the server behind the admin
└── release/                   makes the file for a company (§9.2)
```

**A folder only uses the ones below it**: `core/` from its first line to its last, then
`shared/`, `modules/` and `board/`. `modules/` and `shared/` don't use the requests or the store
either. Two folders that use each other can only be understood, tested and changed together.
**The wallboard never uses the admin**, or a part of it would be on a wall. The admin uses the
tables, the parsers and the shared components of the wallboard, but no live data. `npm run lint`
checks all of it (`eslint.config.js`).

Four tables describe what there is, and everything else works from them:

- **`CALLS` and `QUEUE_FIELDS`** (`core/metrics/`): every number, with its name, how it is
  written, where it comes from and what can turn it red.
- **`MODULES`** (`core/config/modules.ts`): every module, with the numbers it can show and
  what a company can choose.
- **`RESOURCES`** (`core/resources/resources.ts`): every kind of data, with its
  address, its sample response and the function that translates it.
- **`LIMITS`** (`core/policies/status-thresholds.policy.ts`): every limit, with its default.

A module is a kind of card. A board can have several cards of one module, each with
settings of its own: `queues` and `queues:vip`.

### 1.1 Adding a number

Describe it in `CALLS`, or in `QUEUE_FIELDS` for a number of one queue. Then the card, its
color, the band at the top, the requests and the admin know it, and the `numbers` module
can show it on any board.

### 1.2 Adding a module

A card of numbers or a gauge is only an entry in `MODULES`. For a new kind of card:

1. Write the component in `modules/<name>/`, with a spec. It gets everything through
   `input()`: its `card` (settings, limits and how current its data is) and its data.
2. Describe it in `MODULES`, with a new `look`.
3. Give that look a `@case` in `board.component.html`.

The build fails while 3 is missing. The admin, the checks of `config.json`, the requests
and the stale marks need nothing more.

The template chooses with `@switch` and not from a list of component classes, because
that way the compiler checks every input.

**Another version of a module for one company** is a new module with its own name.
Never check which company it is inside a shared one. A smaller difference is a setting:
a line in `choices`.

### 1.3 Adding data

1. Write a file in `core/resources/`, with the response (`Dto`) and the
   function that translates it into a model.
2. Add a line to `RESOURCES`, and a sample response to `src/assets/fixtures/`.
3. Name it in `uses` of the numbers or modules that show it.

Only what the cards on the board show is requested, and only that can be out of date.

### 1.4 Shared components

| Component                                 | What it owns                                                                         |
| ----------------------------------------- | ------------------------------------------------------------------------------------ |
| `PanelComponent` (`app-panel`)            | The card: surface, heading, and the loading, empty and stale states. In every module |
| `IconComponent` (`app-icon`)              | An icon, hidden from screen readers unless it has a `label`                          |
| `ShareBarComponent` (`app-share-bar`)     | How large a part of something is, as a bar                                           |
| `MetricTileComponent` (`app-metric-tile`) | One number with its name, its color and a bar when it is a part of something         |
| `MeterComponent` (`app-meter`)            | The dial, with the number and a word in it                                           |
| `SparklineComponent` (`app-sparkline`)    | How a number moved during the last hour                                              |
| `AvatarComponent` (`app-avatar`)          | The picture of a person: a photo, an animal or initials (§6.5)                       |
| `StatusBadgeComponent`                    | An agent's state as an icon and a word                                               |
| `GlideDirective` (`appGlide`)             | Lets rows glide to their new places                                                  |
| `PulseDirective` (`appPulse`)             | Lights up for a moment when a value changes                                          |

A component that needs to fetch something doesn't belong in `shared/`. What only the admin needs
is in `src/admin/controls/`: fields for a text, a number and a limit, and a group of buttons.

## 2. Tech stack

| Concern   | Choice                                                     | Why                                                           |
| --------- | ---------------------------------------------------------- | ------------------------------------------------------------- |
| Framework | Angular 22, standalone components, no NgModules or zone.js | Signals say what changed, so nothing has to watch every event |
| Language  | TypeScript, `strict: true`                                 | Finds a changed response type at build time                   |
| State     | Signals in one injectable service, no NgRx                 | There are eight kinds of data and no user actions             |
| Styling   | SCSS with CSS custom properties as design tokens           | One place for colors and sizes                                |
| Motion    | The browser's own animations, no library                   | Runs on the graphics card and costs no download, see §6.4     |
| Dragging  | Angular CDK, in the admin only                             | Made by the Angular team; not in a release                    |
| Icons     | Tabler, cut down to the icons in use                       | 4 KB instead of 460 KB, one font for each app; see §6.2       |
| Typeface  | Barlow Semi Condensed, cut into parts                      | Made to be read from far away, and narrow; see §6.2           |
| Testing   | Jasmine and Karma                                          | See §7                                                        |

There is no router. The board is one page, and the admin needs only a few lines for its addresses
(`navigation.ts`).

## 3. Data

```
backend → BffClientService → PollingDataSource → BoardStore → BoardComponent → cards
          asks and translates  every few seconds   last good     the only one that
                                                   values        reads the store
```

- **The backend is a BFF** (backend for frontend) that does the work of reading the
  telephony system. The board never talks to that system itself.
- **Each request can fail alone.** It has a time limit of its own, so one that hangs doesn't
  take the answers of the others with it. When every request of three polls in a row
  fails, the connection counts as lost. Both numbers are settings.
- **A response is checked before it is used** (`core/resources/checks.ts`). One of
  the wrong shape counts as failed, and the last good numbers stay. 0 and an empty list are
  good answers. An average can be `null`, before the first call of the day. A provisional
  field (§10) can also be left out, which costs a dash and not the card.
- **Another `apiBaseUrl` is another call center.** (Other `paths` are the same one.) The old requests are cancelled, and
  numbers, trends and best agents start again (`DataSource.source`).
- **What no card shows is forgotten.** A card that comes back waits for a new answer,
  instead of showing numbers from when it left.
- **The store knows only the `DataSource` interface**
  (`core/data-access/data-source.token.ts`). `main.ts` chooses the one to use. Getting the
  data over a WebSocket would be another class there, and no other change.

### 3.1 The sample call center

`npm start` and the preview of the admin show a call center that isn't there
(`core/data-access/sample/`). Callers arrive, wait, get an answer or give up, and agents take
breaks, so everything on a board can be seen moving. `?sample=large` has nine queues and 28
agents. The header says "Sample numbers", because made-up numbers must never pass for real ones.
**A release doesn't have any of this**: only `environment.ts` names it, and a production build
uses another file.

### 3.2 What the browser remembers

Two things that the backend doesn't have are kept in `localStorage`, to survive a refresh:

- **Top Agents keeps the best of the day**, which only rises and starts again after 24
  hours. Inbound and outbound each own a `TopAgentTracker`, so that they share nothing.
- **`TrendLog` keeps the last hour** of the numbers with `trend` in `CALLS`, one point a
  minute.

Both ask `BOARD_MEMORY` for their key. All boards of a website share one storage, so each
board has keys of its own, and one for each `apiBaseUrl` it had. Sample numbers have none: a
made-up agent once turned up on another board.

## 4. Settings

`AppConfigService` reads the settings before the board starts: `assets/config.json`. While
working on it, and in the preview, `?board=<name>` shows any company
(`assets/boards/<name>/config.json`). `parseConfig()`
turns it into a complete `AppConfig`: it never throws, replaces what is wrong with the
default and reports it. `toConfigFile()` is its opposite, and writes only what is not
the default.

- **A screen reads its file again every minute** and takes over a change without
  reloading the page. A reload while a server is being updated could end in an error
  page, with nobody there to refresh it.
- **A name that doesn't exist shows an empty board that says so.** So does one that no board
  can have, and a file with nothing usable in it (`whyUnusable()`). The default board
  would show numbers that belong to someone else. A board that already runs keeps its last
  good settings.
- **Settings are read once at a time, for at most eight seconds.** The board only starts
  after that, and an older answer can't replace a newer one.
- **`cardFor()` puts together all that a card has to know**: what its module is, what the
  company chose, its limits, and how current its data is. No card asks for settings itself.
- **A limit can belong to one card.** Two callers in the VIP queue can be too many, while
  the other queues go to six.

**A theme** is a block of colors in `shared/styles/_themes.scss` and a line in `THEMES`
(`core/config/themes.ts`), which the admin offers by itself. `BoardComponent` puts
`data-theme` on its host and paints the background. The admin has colors of its own, light or
dark like the computer (`src/admin/styles/_tokens.scss`). What follows from other colors, such as a
shadow, is in the block for `[data-theme]` in `_tokens.scss`. `themes.spec.ts` checks the
contrast of §6.3 in every theme.

**A company's color** (`core/config/brand.ts`) replaces `--color-status-accent` on
the board. A color that is close to green, amber, red or gray is refused. One that is hard
to read on a card of the theme is made lighter, or darker on a light one, until small text
in it has that contrast.

How to use the settings is in `CONFIGURATION.md`.

## 5. Severity and old data

`core/policies/status-thresholds.policy.ts` is the only place with limits. `measure()`
turns a number and the limits of its card into a `Measure`: its text, its share, its
severity and how urgent it is. Components only draw that. A missing reading is `normal`
and shows as a dash: unknown is not the same as bad. A limit counts for the number as it
shows: 4.6% shows as "5%", so it is amber from 5% on. Otherwise one of two numbers that look
the same could be amber and the other one not.

What a severity and the state of an agent look like is a separate concern, in
`shared/visuals.ts`. Rules for both:

- **Warning and critical colors mean "needs attention" and nothing else.** That is also
  why the animals have no orange, and Not Ready is neutral gray, not red.
- **A good value is green everywhere**, and the accent blue never says good or bad: a
  company can replace it.
- **Severity is never shown by color alone.** Warning and critical
  always come with an icon that has a text label.

### 5.1 Now, and today

A number with `now` in its description is one that somebody can still do something about,
such as callers who are waiting. The others are results of the day.

**Only what is wrong now lights up** a card and the band at the top, and only that moves a
queue up in the table. The share of abandoned calls stays red all day after a bad morning,
and a light that is always on says nothing. Such a number is still red with its icon.

The band (`board/attention/`) lists what `findAttention()` finds on the cards, the worst
first. It adds nothing up and has no limits of its own, so it can't say anything that the
cards don't. Urgency goes up in steps, for every time that a number reaches its red limit
again, so that nothing changes places with every second that someone waits.

### 5.2 Stale data

`core/policies/freshness.policy.ts` decides when data is too old to be presented as
current: after three missed polls in a row (`missedPollsBeforeStale` in the settings, also
the point at which `PollingDataSource` reports the connection as lost).

- `BoardStore.statusOf()` gives the status of any set of resources, because one
  request can fail while the rest work.
- `PanelComponent` shows it: the numbers stay up, dimmed and without color, and the
  heading says since when.
- The header says that the connection is lost, or that the numbers are partly out of date,
  because a company can switch the band off. Old numbers are no reason to run, so the band
  leaves them out.
- **Missing is not the same as old.** Numbers that never arrived have no date
  (`ResourceStatus.missing`). The band only says that nothing needs attention when every
  card has its numbers, and otherwise which ones it is waiting for.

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

### 6.2 Icons and type

Icons are Tabler font icons: `<app-icon name="ti-users" />`.
`scripts/build-icons.mjs` finds every icon name in the templates and
TypeScript and writes a font with only those to `shared/icons/`. It runs
before `npm start`; after adding an icon while the dev server is running, run
`npm run icons`. CI fails if the committed font is out of date.

The icon of a card is small and gray, because it only says what the card is about. Color
and size are for numbers.

The logo, `assets/logo.svg`, is a headset whose headband is a dial. It is also the
favicon; `favicon.png` is the same picture for browsers that take no SVG.

Write icon names out in full. One assembled at runtime (`'ti-' + name`) is
invisible to the script and will be missing from the font.

Text and numbers are in Barlow Semi Condensed, so that a board looks the same on every
screen and not like whatever font its computer has. `npm run fonts` cuts it into three
parts, and a browser downloads a part only when a character in it shows up. An English
board needs two files of 14 KB. Persian and other scripts use the fonts of the system.

### 6.3 Accessibility

- Every card has a real heading, the gauges are `role="meter"`, and the agents and the
  queues are tables. Their explicit ARIA roles are needed: they are laid out with
  grid, which can make browsers drop the built-in table semantics.
- What needs attention is announced when it changes, and not with every second that
  someone waits.
- Text needs 4.5:1 contrast against what is behind it, including the light of a card with
  a problem and the stale state. Tools can't judge text over a gradient, so work those out
  by hand. The tightest are red on the red row of a table (4.8:1) and muted text on
  `--color-surface-2` (4.6:1).

### 6.4 Motion

Motion shows what happened: a call came in, an agent changed state, a queue became urgent.
A wallboard also runs all day, often on a small computer behind the screen, so these are
rules, not taste:

- **Numbers never flip, roll or fade.** They are what people read. The light behind a
  count that changed is what moves.
- **What moves:**
  - The cards come in one after the other, once, when the board starts.
  - Dials, bars and the split of the agent states slide to their new value.
  - Rows glide to their new places when a queue becomes urgent or an agent changes state.
  - A headset goes on and off, and its microphone comes down for a call.
  - The light of a card and of the band fades from one color to another.
  - A spark runs along the band with an update, and the dot in the header lights up. When
    they stop, the updates have stopped.
- **A waiting time that goes up is no news.** Only counts light up, and nothing lights up
  more often than every 2.5 seconds, or it would never be dark.
- **Animate only `transform` and `opacity`**, which the graphics card can do without the
  page. Three things quietly break that, and together they cost ten times the work: moving
  by a percentage of the element (use `rem`, `cqw` or pixels), `composite: 'add'`, and
  animating a shape inside an SVG. Give the moving part its own `<svg>`, as
  `MeterComponent` and `AvatarComponent` do.
- **Take durations from the motion tokens**, also in scripts (`durationOf()`). They become
  zero when the system asks for reduced motion, which switches everything off in one place.

### 6.5 People

Someone without a photo is an animal, folded from flat planes like paper
(`shared/components/avatar/animals.ts`). Nobody is given a gender or a skin color by a
computer, and nobody grins: they are signs to find someone by.

- **The animal says who it is.** It follows from the agent's ID, so it is the same on every
  card, every screen and every day. Never change the order of the animals or the function
  that chooses: everybody would get another one. Its three coats, light, middle and dark,
  keep a team of nine apart.
- **The color says what they are doing**, the same as everywhere on the board. The headset
  says it again without color: on for ready, with the microphone down for talking, and off
  for everything else.
- **Winners are white paper on the company's color**, because no state looks like that.
- A company that finds animals too playful has initials (`brand.faces`).

## 7. Testing

Specs sit next to the code, and use the sample data in `src/app/testing/`. They cover
the translation of every response, the settings, every number, the policies, the store,
every card, the motion and the admin. `npm run test:ci` runs those of both apps, and fails below
the floor in `karma.conf.js`.

- `npm run companies:check` reads the settings of every folder in `companies/` with the
  app's own `parseConfig()` and `parseServer()`, so a misspelled name fails there and not on the wall. A
  release does the same before it builds. The scripts have tests too: `npm run test:scripts`.
- `metric.spec.ts` lists what each number shows for the same data, so one that is
  connected to the wrong field of the backend fails there.
- The specs run at 1920x1080, or the styles for phones would be the ones that are tested.
- A spec that measures rows sets `--motion-glide: 0ms`, or it measures them on their way.
  One that measures text waits for `loadFonts()`, or it measures another font.

CI (`.github/workflows/ci.yml`) runs formatting, lint with no warnings allowed, the icon
check, the settings of the companies, tests, a production build of both apps within the size
budgets in `angular.json`, and the security check (§12). A separate job fails on any known
vulnerability in a production package.

### 7.1 Versions

The version is in `package.json` and nowhere else. A git tag with the same number makes it a
release. How to make one is in `CONFIGURATION.md` §3.1.

- **The admin shows it, and the board doesn't.** It is for whoever looks after the boards,
  and would mean nothing to those who watch one. The page of a release has it in its source.
- **Only a build of the tag shows the plain number** (`scripts/version.mjs`). Any other one
  has its commit behind it. Otherwise two different boards could claim to be the same version.
- **The tag starts the release, and not a merge.** What goes on the walls, and when, is a
  decision of its own.

## 8. Layout: one screen, no scrolling

- The board is exactly as tall as the screen, and nothing on it scrolls.
- **Everything scales with the screen from one place**: the root font size in
  `_typography.scss` follows the viewport (18px at 1920x1080, 36px at 4K, never below
  14px), and every length is in `rem`. A `px` length will look too small on a 4K wall
  display.
- **A module either fills or doesn't** (`fill` in `MODULES`). The rows that fill share the
  spare height of their column evenly, whatever is in them, and their modules have
  `height: 100%`. The others are as tall as their content and must not have it: it would be
  a height that depends on itself. The two host styles are `modules/filling-module.scss`
  and `modules/compact-module.scss`.
- **Content that depends on the width of its card uses container queries**, not media
  queries: a queue's card is one of two or one of three, which the screen can't tell.
  Keep to `inline-size`: a `container-type: size` on the gauges made every tick of the
  clock lay them out again.
- **Lists measure how much fits** with `elementSize()`, and choose. It only works for an
  element whose size comes from outside.
  - **Queues** are a card each while a card is at least 11 rem wide, about three at
    1920x1080, and high enough for all of its lines. Otherwise they are one table, the most
    urgent first. What has no room is left out: numbers from the end, which is why the
    important ones come first, and queues that are fine. The last line says how many, and
    whether one of them has a problem after all. A long name gets a second line.
  - **Agents** are never left out. Their rows say less instead, in five steps (`LOOKS` in
    `AgentSummaryComponent`). At 1920x1080 the calls go from 15 agents on, the picture from
    29, the word for the state from 33, and for how long from 51. A screen reader still
    hears all of it.
- **The name goes last.** Nothing else in a row means anything when nobody can read whose it
  is. So a row gives up its other values, and the size of its text, before it cuts off a
  name of 20 letters. Try "Christopher Williams" and not "Agent 1": with short names,
  everything seems to fit.
- **Each queue has its own numbers.** Nothing is added up or averaged across queues.
- Below 1000px the columns go below each other and the page scrolls. Filling one screen
  is a promise for wall displays, not phones.

## 9. The admin

`src/admin/` is a page for the browser, and `scripts/admin.mjs` the small server behind it. It
writes the files in `companies/`, and git keeps their history.

- **It belongs to one computer.** The server only listens there (`127.0.0.1`), so it needs no
  login. It also refuses requests that another website could send through the browser: it checks
  the host, the origin and the type of what is sent (`scripts/admin/server.mjs`).
- **Each task has a page with its own address**, such as `#/dotone/cards/queues`, so the buttons of
  the browser work. A new page is a line in `MENU` (`navigation.ts`) and a `@case` in
  `admin.component.html`.
- **`CompanyDraft` has all that someone is working on**, and the pages only draw it. Every change
  goes through its `change()`, or undo misses it. Undo keeps whole drafts (`history.ts`): a draft
  is never altered, only replaced, so a step costs next to nothing.
- **Every change goes through the file.** The draft is written as `config.json` and read back by
  `parseConfig()`, the way a wall does it. So the mistakes that a page shows are those that a
  board would find. `subjectOf()` knows on which page each value is.
- **The forms are drawn from `MODULES`, `LIMITS` and `RESOURCES`.** They know no module by name.
- **Nothing is written over that was not seen.** Saving sends the `revision` of the files it is
  based on, and the server refuses when somebody has changed them since.
- **The preview is the real board** with sample numbers: a build of its own (`dist/preview`) in a
  frame, as large as a real screen and scaled down. A click finds the card by its place, because
  `inert` keeps the keyboard out and hides the cards from the mouse as well.
- **A template is an entry in `TEMPLATES`** (`core/config/templates.ts`): a name and a layout. The
  spec draws each one as a real board, and fails when something doesn't fit on one of the two
  screens of the preview.
- **All moves are functions in `pages/layout/layout.ts`**, shared by dragging and by the arrow
  buttons. Rows and gaps keep their size while something is dragged, because CDK measures the
  places to drop only once.
- **A text has to earn its place.** What a click or the preview shows needs no hint.

### 9.1 The connection test

The server of the admin asks the API, because a browser may not. The page then reads the answers
with the same functions as a board (`RESOURCES`), so "OK" means that a board can use them. It asks
only for what the cards show. For an API that the screens ask directly, it also looks whether
that one allows it (CORS).

### 9.2 Releases

The admin and `npm run release -- <company>` use the same code (`scripts/release/`).

- **A release is a production build with one company's settings.** The settings come after the
  build, so the code is the same for everybody. Nothing of the admin, the sample or another
  company gets in: the tests of `website.mjs` say what may.
- **The security policy is made for its API** (`allowApi()`), and allows no other server.
- **What the web server has to know is not in `config.json`**, which everybody can read who opens
  the board. It is in `server.json`, and ends up in `nginx.conf`.
- **Addresses are checked strictly** (`core/config/address.ts`), because they end up in the policy
  and in `nginx.conf`, where a space or a `;` would begin something else.
- **`released.json` says what a company got**: the version, the day and the settings. The admin
  compares it with the present ones.
- **The zip is not compressed.** That takes a few lines and no package, and the whole website is
  less than half a megabyte.

## 10. Open items

The meaning of these was assumed, because there is no confirmed contract with the
backend yet. Each has a `PROVISIONAL` comment in the code. Confirm them before go-live:

- **FCR**: what counts as resolved (one contact, or the same day), and the field's name.
- **The queue's wait and talk times**: "Current wait" is taken to be the longest caller
  waiting right now, "Longest wait" the longest wait so far, and "AVG Talk Time" the
  average time to handle a call.
- **AHT in KPI Metrics** is the opposite: the name says handle time, and the number is
  `avgTalkDuration`, the time to talk. `avgHandleDuration` is in the same response. One of the
  two, the name or the field, is probably wrong.
- **SLA of each queue**: the shape of the response.
- **Total Calls**: which period the totals cover, so the card doesn't say.
- **The list of queues**: the board shows as many as the backend sends. The sample data
  has three.

The band at the top makes "Current wait" the most prominent number on the board, so its
meaning matters more than before.

## 11. Next steps

1. Confirm §10 with the backend team.
2. If several people have to work with the admin: a server for it, with a login. Until then, git
   carries the settings from one computer to another.
3. What other wallboards have and this one doesn't: a sound for a new alert, several boards
   that take turns on one screen, and numbers of earlier days.
4. End-to-end tests against a real backend.

## 12. Security

- **The page carries a strict Content Security Policy** (`src/index.html`). It
  may only run code from, and talk to, the server it came from; inline scripts,
  `eval`, frames and forms are blocked. The admin has one of its own, which also allows its
  preview. Trusted Types makes the browser refuse
  text turned into HTML or script, except by Angular's own sanitizer.
- **Pictures are the one exception** and may come from any server, because the
  address of an agent's photo arrives with the data.
- **The board's script and style files have integrity hashes**, so a browser refuses one
  that was altered after the build.
- **Nothing comes from another company's server.** Fonts and icons are built into the
  app.
- **`config.json` is data, never code.** Titles are shown as text, and a module can only
  be one that is in the build.
- `npm run security:check` fails if a built page breaks the policy, for example
  after an Angular update starts adding an inline script.

What to change when the API is on another server, and what only the web server
can set, is in `CONFIGURATION.md` §5.
