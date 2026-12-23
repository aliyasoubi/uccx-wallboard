# Configuration guide

This covers: how to point the app at a real backend/database address, how
runtime config actually works now, what to do when a backend field gets
renamed, and how often the dashboard polls. See README.md §3 for _why_ the
app is shaped this way (the BFF architecture); this is the practical "how
do I actually change it" reference.

There are two layers of config instead:

```
src/environments/                    # build-time — baked into the bundle
├── environment.ts                   #   used by `npm start` (dev)
├── environment.staging.ts           #   used by `ng build --configuration=staging`
└── environment.production.ts        #   used by `ng build --configuration=production`

src/assets/config.json               # runtime — read fresh on every page load
```

`environment.*.ts` exports:

```typescript
export const environment = {
  production: false,
  useMockFixtures: true, // true = read src/assets/fixtures/*.json
};
```

`assets/config.json` holds the two values you're most likely to want to
change on a deployed server without rebuilding:

```json
{
  "apiBaseUrl": "assets/fixtures",
  "pollIntervalMs": 3000
}
```

## 2. How to point the app at a real backend/DB — the easy way (no rebuild)

**This is now the primary, working mechanism** — in an earlier pass,
`AppConfigService` and `assets/config.json` existed in the codebase but
were never actually registered with the app, so editing the JSON file had
no effect and the app silently kept using the compiled-in
`environment.ts` values instead. That's fixed: `app.config.ts` now runs
`AppConfigService.load()` via `provideAppInitializer` before the app renders,
and both `BffClientService` (the API address) and `PollingDataSource` (the
poll interval) read from `AppConfigService.config()` — which is exactly
`assets/config.json` — instead of `environment.ts`.

To point at a real backend/DB address:

1. Edit `src/assets/config.json` on the deployed server (or in your local
   `src/assets/` before building):
   ```json
   {
     "apiBaseUrl": "https://your-real-bff.example.com/api",
     "pollIntervalMs": 3000
   }
   ```
   If that address is not the server the dashboard itself is on, also allow
   it in the page's security policy, or the browser blocks every request: §5.
2. Set `useMockFixtures: false` in the relevant `environment.*.ts` (this
   one stays build-time — it's a deployment-target decision, not something
   you'd flip at runtime).
3. Refresh the page. No rebuild, no redeploy of the JS bundle — just the
   one JSON file.
4. Check the route paths in `BffClientService` (`src/app/core/
data-access/bff-client.service.ts`). Each resource has a placeholder
   real-mode path, e.g. `/agents`, `/call-stats`, `/csqs` — update the
   `realPath` argument in each `this.endpoint(...)` call to match the real
   BFF's actual route names.

Nothing else changes. The mappers, the store, and every component are
already decoupled from where the data comes from — that's the entire
point of the DataSource/BFF layering described in README.md §3–4.

If the real backend _is_ a database you're standing up yourself (rather
than an existing telephony system), that DB sits behind the BFF, not
behind Angular — the BFF is what should have a real `.env`/config for its
DB connection string, credentials, etc. That's a separate service from
this repo.

## 3. A backend field got renamed — what do I change?

This is exactly the failure mode the mapper layer exists to contain. The
fix is always two edits, never more:

**Example: the backend renames `agentID` to `agent_id` on `AgentStates`.**

1. **Update the DTO** — `src/app/core/models/dto/agent.dto.ts` is the only
   place allowed to know the wire format:
   ```typescript
   export interface AgentStateDto {
     agent_id: string; // was: agentID
     // ...
   }
   ```
2. **Update the matching mapper line** —
   `src/app/core/mappers/agent.mapper.ts`:
   ```typescript
   export function mapAgent(dto: AgentDto): Agent {
     return {
       id: dto.agent_id, // was: dto.agentID
       // ...
     };
   }
   ```

TypeScript will catch you if you miss a usage — changing the DTO field name
breaks the mapper at compile time. No component, no template, no fixture
other than the one JSON file itself needs to change, because everything
downstream of the mapper only ever sees the clean domain model, never the
raw DTO.

If a **new** field gets added rather than renamed, add it to the DTO, add
it to the domain model if the UI needs it, then map it across — same
two-or-three-file pattern. This exact pattern is how CWD/MAD/ACT, per-queue
SLA, and FCR were added in this pass — see `queue-timing-stats.dto.ts`,
`queue.mapper.ts`, and `service-metrics.mapper.ts` for worked examples.

## 4. Poll interval

**Currently 3000ms (3 seconds)**, set in `assets/config.json`'s
`pollIntervalMs` and read by `PollingDataSource` via `AppConfigService`.
To change it, edit that one JSON file on the server and refresh — no
rebuild needed (see §2).

Worth knowing: this fires up to 8 parallel `HTTP GET`s every interval, one for
each resource that a module on the board uses (§6), via `forkJoin`. At 3s that's manageable for a
handful of dashboard clients hitting fixtures or a fast BFF, but if this
scales to many simultaneous wallboards hitting a real BFF, that's the
moment to prioritize the WebSocket phase from README.md §4/§10 —
push-based updates remove the polling cost entirely rather than requiring
interval tuning.

## 5. Security policy: allowing another server

`index.html` carries a Content Security Policy that lets the page run code from,
and talk to, only the server it came from. Agent photos may come from anywhere.

**If `apiBaseUrl` is on another server, changing `config.json` is not enough.**
The board shows "Connection lost" and the browser console says what was blocked,
until you also add the address to `connect-src` in the deployed `index.html` (no
rebuild):

```
connect-src 'self' https://your-real-bff.example.com
```

Add only the exact address, never `*` or `https:`. Leave `script-src` alone. To
keep the policy unchanged, serve the API from the same address as the dashboard,
for example under `/api` through the web server.

Some protections can't be set in the page. Have the web server send:

- `Content-Security-Policy: frame-ancestors 'none'`, so that no other site can
  show the dashboard inside its own page. If you do embed it somewhere, name
  that site instead of `'none'`. This adds to the policy in the page.
- `X-Content-Type-Options: nosniff`.
- `Strict-Transport-Security: max-age=31536000`, once it runs only over HTTPS.

## 6. Choosing what the board shows

The `board` block in `assets/config.json` says which modules appear and where, so
each company can have its own board from the same build. Edit it and refresh:

```json
"board": {
  "columns": [
    { "width": 1.6, "rows": ["queues", ["sla", "csat"]] },
    { "width": 1, "rows": ["agent-summary", "kpi"] }
  ]
}
```

- **Columns** go left to right. `width` is relative: 1.6 is 1.6 times as wide as 1.
- **Rows** go top to bottom. A row is one module, or a list of modules to put
  side by side.
- Leave a module out and it is gone, and its data is no longer requested.

| Name             | Shows                                   | Height        |
| ---------------- | --------------------------------------- | ------------- |
| `calls-summary`  | Incoming, outbound, answered, abandoned | Its content   |
| `top-agents`     | Best inbound and outbound agent         | Its content   |
| `kpi`            | FCR, AWD, AHT (or your choice, §7)      | Its content   |
| `agent-state`    | Ready, talking, not ready               | Its content   |
| `agent-of-month` | Agent of the Month, or the best three   | Its content   |
| `call-totals`    | Total calls and talk time, by direction | Its content   |
| `sla`            | Service level gauge                     | Fills the gap |
| `csat`           | Customer satisfaction gauge             | Fills the gap |
| `queues`         | One card per queue, next to each other  | Fills the gap |
| `agent-summary`  | The agent list                          | Fills the gap |

**Put at least one module that fills the gap in every column**, or the column
ends in empty space. `queues` has the most to show: give it a tall row, and look
at the result on the smallest screen you use.

A mistake never blanks the board. An unknown name is left out, and with no usable
module at all the default board appears. The browser console says what was wrong.
Without a `board` block the default board is used, so existing installations need
no change.

To write a new module, see `docs/ARCHITECTURE.md` §1.1.

## 7. Changing what a module shows

The `modules` block in `assets/config.json` changes a module for one company.
Leave out what should stay as it is.

```json
"modules": {
  "kpi": { "fields": ["awd", "aht"] }
}
```

- `kpi.fields`: which numbers KPI Metrics shows, in that order. Choose from `fcr`,
  `awd`, `aht` and `calls-in-queue`. The default is `fcr`, `awd`, `aht`.

## 8. One release for each company

Every company runs the same build from the same branch. What is different is its
settings file, `companies/<name>/config.json`, which holds only the settings that
are not the default. To make the release for DotOne:

```bash
npm run build
cp companies/dotone/config.json dist/cccx-dashboard/browser/assets/config.json
```

For a new company, add a folder with its `config.json`, and add it to the check in
`core/config/board.spec.ts`, which fails the build on a misspelled module or field.
**Don't make a branch for a company:** every fix would have to be repeated on it.
Check `apiBaseUrl` before each release; if the API is on another server, see §5.

## Changelog

### This pass

- **Runtime config actually wired up.** `AppConfigService` +
  `assets/config.json` existed before but had no effect — now registered
  via `APP_INITIALIZER`, and both `apiBaseUrl` and `pollIntervalMs` are
  genuinely runtime-editable. See §2.
- **Queue Displays extended** with CWD/MAD/ACT/SLA (`QueueTimingStatsDto`,
  `CsqDto.serviceMetrics` now actually mapped) — see README.md §9 for the
  documented/mocked-field caveats on these.
- **FCR added** to `CustomerServiceMetricsDto` for the new KPI Metrics
  module — mocked pending a real backend field.

### Prior pass

- DTOs aligned to the real API contract (`AgentDto` nested `state`/
  `stateStats`/`inboundCallStats`/`outboundCallStats`; `CsqDto` nested
  `callStats`/`agentStateCounts`). Domain models and presentational
  components were unaffected — the mapper layer doing its job.
- Fixtures rewritten to match; the `handledlCalls` typo corrected at the
  mapper level (domain model uses `handledCalls`).
- Top Skills and Shift Metrics removed (unused DTOs/models/mappers/
  fixtures deleted).
- Multi-language disabled for this release, not deleted — see
  `app.config.ts` for the 3-step re-enable process.
