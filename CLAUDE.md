# CCCX Call Center Wallboard — Claude Code Instructions

Angular 22 standalone-component wallboard (`src/app/`), and the admin that sets it up and makes
its releases (`src/admin/`, `scripts/`). Read this before making any change. The
"why" behind these rules is in `docs/ARCHITECTURE.md`. History of past passes is in
`docs/CHANGELOG.md`: add an entry there if a change is significant, never here or in
ARCHITECTURE.md.

## Stack (do not deviate without asking)

- Angular 22, **standalone components only** — no NgModules, no zone.js.
- TypeScript `strict: true`.
- State = **Angular Signals in injectable services**. No NgRx. Do not introduce a new
  state library.
- Live data = polling behind the `DataSource` interface
  (`core/data-access/data-source.token.ts`). Never call HTTP directly from a component
  or the store.
- Backend = BFF only. Never point anything at a raw telephony/reporting endpoint.
- Runtime config = `assets/config.json`, or `assets/boards/<name>/config.json` for
  `?board=<name>`, via `AppConfigService` (`AppConfig` has the list). It can change while the
  board runs, so read it inside a `computed()`, never once. A new setting also goes into
  the admin. `useMockFixtures` IS a
  build-time `environment.ts` flag — leave that one alone.
- Styling = SCSS + CSS custom properties in `shared/styles/_tokens.scss` and
  `_typography.scss`. **Never hardcode a color, spacing value, or font size in a
  component.** Use the tokens.
- A theme is a block in `shared/styles/_themes.scss` and a line in `THEMES`
  (`core/config/themes.ts`). Look at a change of color in all of them, also in `light`.
- Motion = the browser's own animations, no library. The rules are in
  `docs/ARCHITECTURE.md` §6.4: read them before animating anything.
- Testing = Jasmine/Karma. `npm test` and `npm run test:admin` (interactive) /
  `npm run test:ci` (headless, both apps).
  Lint = `npm run lint`.
- Version = `package.json`, raised only by `npm version`, which makes the tag as well
  (`CONFIGURATION.md` §3.1). Never write the number anywhere else, and never move a tag.
- No new runtime package without asking. Everything the board loads reaches every wall.
- **A company gets the wallboard and nothing else.** Nothing in `src/app/` may use or mention the
  admin, and no sample number may reach a release.

## Numbers, modules and data

- A number is a line in `CALLS` or `QUEUE_FIELDS` (`core/metrics/`): name, format, source,
  limit. **Never read, format or judge a number in a component**: `measuresOf(card, data)`
  does all three.
- A module is a line in `MODULES` (`core/config/modules.ts`). A card of numbers or a gauge
  needs nothing more. A new `look` also needs a component in `src/app/modules/` and a
  `@case` in `board.component.html`; the build fails while that is missing.
- A board can have several cards of one module: `queues` and `queues:vip`. Never assume
  that there is one.
- A kind of data is a line in `RESOURCES` (`core/resources/resources.ts`) and a file
  in `core/resources/` with its DTO and mapper. Only that file knows the backend's field
  names.
- A company is a folder, `companies/<name>/`, with its `config.json` and, for the web server
  only, `server.json` (never on the website). `released.json` is written by a release. It is never a branch, and never an
  `if (company)` in a shared module. A company's own version of a module is a new module
  with its own name. A smaller difference is one of its `choices` in `MODULES`.
- The admin works from `MODULES`, `LIMITS` and `RESOURCES`. Don't teach it about a single module.
  Every change goes through `CompanyDraft.change()`, or undo misses it. A new kind of value in the
  files needs a line in `companies/subject.ts`, or its mistakes show on the wrong page.
- Keep the admin plain and its text short: only what prevents a mistake, and only when it helps.
  It has to be easy to use at 1366x768.
- Only this computer may reach the server of the admin. Keep the checks in
  `scripts/admin/server.mjs`.
- A ready-made board is an entry in `TEMPLATES` (`core/config/templates.ts`). It has to
  fit on 1366x768, and its spec says for how many queues and agents.
- What the browser remembers gets its key from `BOARD_MEMORY`. Never call `localStorage`
  with a fixed key: all boards share one storage, and sample numbers must leave no trace.

## Component rules

- `ChangeDetectionStrategy.OnPush`, signal `input()`s, standalone.
- Only `BoardComponent` reads the store. Every other component receives data
  via `input()` — never inject the store into a module.
- **A folder may only use the ones below it** (`LAYERS` in `eslint.config.js`). When lint
  refuses an import, move the code to where it belongs. Never switch the rule off.
- Look in `shared/components/` and `src/admin/controls/` before writing markup for something
  that is there: an icon is `<app-icon>`, never an `<i class="ti">`.
- Shared components (`shared/`) must stay free of HTTP/store knowledge. If a component
  needs to fetch data, it's not a shared one.
- Every module has a `card` input, which has its settings, limits and status, and passes it
  to its panel: `<app-panel [card]="card()">`.
- **Top Inbound Agent and Top Outbound Agent are one card, but two components.**
  `TopAgentsComponent` owns the card; the two are bare columns in it, each with its own
  file, selector and spec. Don't merge them into one component with a `direction` input.
  They share `TopAgentBase`.
- **The title says each thing once**: the card is "Top Agents", its columns "Inbound"
  and "Outbound". Their labels carry `white-space: nowrap`: a wrapped label pushes one
  of the two big numbers down.
- `@Directive()` on `TopAgentBase` is required, not optional. Without it the build fails
  with `NG8002`, because Angular doesn't see its `input()`s.
- `TopAgentTracker` is a plain class, intentionally NOT a DI singleton: each of the two
  owns its own. Don't "fix" this into a shared service.
- A module's host style is `modules/filling-module.scss` when `fill` is true in
  `MODULES`, and `modules/compact-module.scss` otherwise. Never `height: 100%` on a
  compact one: that is a height that depends on itself.
- **Everybody keeps their animal.** Never change the order in `animals.ts`, its coats or
  `hash()`: a spec fails, because every agent would get another picture.

## Signals gotchas — read before touching effect()/computed()

1. Never write to a signal from inside `computed()` — Angular throws `NG0600`. Do
   stateful construction/mutation inside `effect()`.
2. Don't expose derived state as `computed(() => x?.y() ?? fallback)` when `x` starts
   null/undefined — the `?.` short-circuit on the first read means Angular records zero
   dependencies and freezes the result forever, even after `x` becomes populated. Write
   into a plain owned `signal()` from an `effect()` instead. (`TopAgentBase` is the
   reference implementation of the correct pattern.)

## Thresholds / severity

- Every limit is in `LIMITS` in `core/policies/status-thresholds.policy.ts`, and a
  company's own values in `config.json`, for all cards or for one. Never inline a
  threshold number in a component.
- Amber and red mean "needs attention" and nothing else, and always come with an icon.
- Only a number with `now: true`, which somebody can still do something about, lights up a
  card or the band at the top. The results of the day don't.

## Layout

- The board is one screen: no page scroll above 1000px width, and no panel scrolls.
  Below 1000px, columns stack and scrolling re-enables.
- Use `fr`/`flex` proportions and `rem`, never fixed pixel sizes.
- Queues are cards, or one table when there are too many. Either way each has its own
  numbers: no math across queues.
- A list that can be longer than the screen measures how much fits (`elementSize()`), and
  says what it leaves out. Agents are never left out.
- Names go last: a row gives up its other values before it cuts off a name of 20 letters.
  Try long names, never only "Agent 1".
- Motion only as in `docs/ARCHITECTURE.md` §6.4. Numbers never flip, roll or fade.

## Security

- The page's Content Security Policy (`src/index.html`) stays strict: no inline script,
  nothing from another server, no `innerHTML`. `npm run security:check` tests the build.
- Never let `config.json` or the admin bring HTML or code onto a board.

## Known-provisional fields — flag, don't assume

Mocked or guessed until the backend's contract is confirmed (`docs/ARCHITECTURE.md`
§10). If a task touches them, call it out explicitly instead of silently treating the
current definition as final:

- `CustomerServiceMetricsDto.fcr` / `ServiceMetrics.fcrPercent`
- `Queue.currentWaitSeconds`, `maxWaitSeconds` and `avgTalkSeconds`
- `CsqDto.serviceMetrics` (SLA of each queue)
- `CallTotals` (which period the totals cover)
- The list of queues, which is sample data

## Before you write code

1. State the plan (files to touch, approach) before editing anything non-trivial.
2. Check `status-thresholds.policy.ts` and `_tokens.scss` before adding any number or
   color.
3. Check the code before trusting a doc: this repo has drifted from its docs before.
4. If a change touches a provisional field above, say so.

## After you write code

- Run `npm run test:ci` before calling a task done. CI also runs the other commands in
  `README.md`.
- New components need specs alongside them. Sample data is in `src/app/testing/`, and helpers for
  the admin in `src/admin/testing/`.
- If the change is significant enough to explain to a future reader, add an entry to
  `docs/CHANGELOG.md`.
