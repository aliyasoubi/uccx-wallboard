# Running this project

```bash
npm install
npm start
```

Then open http://localhost:4200.

## What's real vs. mocked right now

- **Data**: `BffClientService` reads JSON fixtures in `src/assets/fixtures/`
  instead of calling a live backend. The dashboard polls them (interval set
  by `assets/config.json`'s `pollIntervalMs`, 3s by default) and re-renders
  through the same store/signal pipeline a real backend would use.
- **Provisional/mocked fields** — see `docs/ARCHITECTURE.md` §11 for the full
  list and the reasoning behind each. Short version: `fcr` (KPI Metrics), `timings`
  / CWD-MAD-ACT (Queue Displays), and per-queue `serviceMetrics`/SLA are
  all mocked in the fixtures pending a confirmed backend contract. Each is
  marked `PROVISIONAL` in a comment at its DTO.
- **To connect a real backend**: two steps, both in CONFIGURATION.md:
  1. Set `useMockFixtures: false` and the real `apiBaseUrl` — either in
     `environment.ts`/`environment.production.ts` (build-time) or in
     `assets/config.json` (runtime, no rebuild — see below).
     If it is on another server than the dashboard, also allow it in the
     page's security policy: CONFIGURATION.md §5.
  2. Check the route paths in `BffClientService`'s `endpoint(...)` calls
     match the real BFF's actual routes.
- **To change the API/DB address or poll interval without rebuilding**:
  edit `src/assets/config.json` on the deployed server and refresh the
  page. This is loaded by `AppConfigService` via `provideAppInitializer`
  before the app renders — see CONFIGURATION.md §2 for details. (This
  mechanism previously existed in code but wasn't actually wired up; it is
  now.)
- **To move to WebSocket later**: implement a `WebSocketDataSource`
  matching the `DataSource` interface in
  `src/app/core/data-access/data-source.token.ts`, then change one line in
  `src/app/app.config.ts`: `{ provide: DATA_SOURCE, useClass:
WebSocketDataSource }`.
- **Theme**: `src/app/shared/styles/_tokens.scss` is the confirmed
  navy-blue palette. Change it there once and every component picks it up.

## Module reference

See `docs/ARCHITECTURE.md` §1 for the full table mapping each of the 12 required
dashboard modules (Call Summary Displays, Top Inbound/Outbound Agent,
Agent Summary, Agent of the Month, Agent State, SLA Gauge, Customer
Satisfaction, KPI Metrics, Queue Displays, Header, Footer) to its component
selector and source path.

## Tests

```bash
npm test           # interactive, Karma launches a real Chrome window
npm run test:ci     # headless single run with coverage (CI-friendly)
```

`test:ci` prints the coverage and fails below the floor set in
`karma.conf.js`. Among other things, the specs cover:

- Every function in `core/mappers/*`, including the previously-dropped
  `Agent.inboundCalls`/`outboundCalls` mapping and the previously-unmapped
  `CsqDto.serviceMetrics` contract-drift fix.
- `getSeverity()` / `getInverseSeverity()` / `getRatioSeverity()` in
  `core/policies/status-thresholds.policy.ts`.
- `PollingDataSource`'s error/backoff behavior (stale → error escalation,
  recovery, and that failed ticks never leak a null/undefined snapshot
  onto `updates$`).
- `AgentStateDonutComponent` — segment math always sums to the displayed
  total, and the arc lengths sum to the full SVG circumference.
- `TopAgentTracker` — dynamic-max semantics (rises, never falls on a dip),
  the 24-hour reset window, and `localStorage` persistence across
  instances (survives a page refresh).
- `AgentSummaryComponent` — direct regression test that every agent in the
  input array renders as its own row with its own data, addressing the
  originally reported "only the first list item works" symptom (which
  wasn't reproducible against this codebase).
- `AppConfigService`, `DashboardStoreService`, and most of the new/changed
  dashboard components (`HeaderComponent`'s clock, `FooterComponent`'s
  status text, `QueueListComponent`'s per-queue, unaggregated
  9-parameter single-column list (one panel per queue, no cross-queue
  math), `TopInboundAgentComponent`/`TopOutboundAgentComponent`'s
  per-direction wiring, `CallSummaryDisplaysComponent`).
- `MetricTileComponent`'s optional `icon` input — renders when provided,
  stays absent (backward compatible) when not.
- `DashboardComponent` — each panel is marked stale when, and only when, the
  endpoint that feeds it keeps failing.

## Before you push

CI runs these; all of them have to pass:

```bash
npm run format:check
npm run lint
npm run icons:check   # if this fails: npm run icons, then commit the result
npm run test:ci
npm run build
npm run security:check   # needs the build; the page must keep to its own policy
npm audit --omit=dev     # no known vulnerabilities in production packages
```
