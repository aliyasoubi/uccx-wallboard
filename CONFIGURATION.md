# Configuration

Everything that can differ between companies is in one file, `assets/config.json`.
The board reads it on every page load, so a change needs an edit and a refresh, not
a new build.

A mistake in the file never blanks the board. It costs only the value it is in, and
the browser console says what was wrong.

## 1. The settings

```json
{
  "title": "Company A Wallboard",
  "apiBaseUrl": "/api/v1/wallboard",
  "pollIntervalMs": 3000,
  "thresholds": {
    "slaPercent": { "warning": 85, "critical": 60 }
  },
  "board": {
    "columns": [
      { "width": 1.6, "rows": ["queues", ["sla", "csat"]] },
      { "width": 1, "rows": ["agent-summary", "kpi"] }
    ]
  },
  "modules": {
    "kpi": { "title": "Today", "fields": ["awd", "aht"] }
  }
}
```

Leave out what should be as usual.

| Setting          | Meaning                                                                                                                                        |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`          | At the top of the board and in the browser tab                                                                                                 |
| `apiBaseUrl`     | Where the backend is. On another server, also see §5                                                                                           |
| `pollIntervalMs` | Time between two updates, at least 500. Each update is one request for each kind of data on the board, so many boards with a low number add up |
| `thresholds`     | From where a number is amber (`warning`) or red (`critical`). The names and defaults are in `core/policies/status-thresholds.policy.ts`        |
| `board`          | Which modules show, and where                                                                                                                  |
| `modules`        | For each module: its `title`, and its `fields` in the order they show                                                                          |

**Columns** go left to right, and `width` is relative: 1.6 is 1.6 times as wide as 1.
**Rows** go top to bottom. A row is one module, or a list of modules side by side.
A module can be on the board once. One that is left out is gone, and its data is not
requested.

| Module           | Shows                                         | Fields                                                                                                    | Height        |
| ---------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------- |
| `calls-summary`  | Today's calls                                 | `incoming`, `outbound`, `answered`, `abandoned`                                                           | Its content   |
| `top-agents`     | Best agents of the day                        | `inbound`, `outbound`                                                                                     | Its content   |
| `kpi`            | Averages and scores                           | `fcr`, `awd`, `aht`, and only when asked for `calls-in-queue`                                             | Its content   |
| `agent-state`    | How many agents are ready, talking, not ready |                                                                                                           | Its content   |
| `agent-of-month` | Agent of the Month, or the best three         |                                                                                                           | Its content   |
| `call-totals`    | Total calls and talk time                     | `inbound`, `outbound`, `talk-in`, `talk-out`                                                              | Its content   |
| `sla`            | Service level gauge                           |                                                                                                           | Fills the gap |
| `csat`           | Customer satisfaction gauge                   |                                                                                                           | Fills the gap |
| `queues`         | One card for each queue, headed by its name   | `in-queue`, `current-wait`, `inbound`, `handled`, `abandons`, `longest-wait`, `talk-time`, `ready`, `sla` | Fills the gap |
| `agent-summary`  | The agent list                                |                                                                                                           | Fills the gap |

**Give every column a module that fills the gap**, or it ends in empty space.
`queues` has the most to show, so give it a tall row.

## 2. The board editor

Add `#editor` to the address of a board, for example http://localhost:4200/#editor.

1. It starts with the settings of that board. To change another company's board, use
   **Open a config.json**.
2. Drag modules to their places. Click one to change its title, fields and limits.
   Its arrow buttons move it without dragging.
3. Look at the preview in both sizes. It is the real board, so what is cut off there
   is cut off on the wall.
4. **Download config.json** and put it in `companies/<name>/` (then run
   `npm run format`), or in place of `assets/config.json` on the server.

Nothing changes on any wall until step 4, so the editor needs no login. It is made
for a computer, not a phone.

## 3. One release for each company

```bash
npm run release -- dotone
```

This builds `dist/dotone/browser`, with `companies/dotone/config.json` as its
settings. Copy the content to the web server of that company. Check `apiBaseUrl`
first.

For a new company, add a folder in `companies/` with its `config.json`, and one line
for it at the end of `core/config/app-config.spec.ts`. The tests then fail on a
misspelled setting. **Don't make a branch for a company:** every fix would have to be
repeated on it.

## 4. Connecting the backend

`npm start` uses the sample data; `npm run build` and `npm run release` use the
backend. That choice is `useMockFixtures` in `src/environments/`, and is the only
setting that needs a new build.

1. Set `apiBaseUrl`. If it is on another server than the board, see §5.
2. Compare the addresses in `core/data-access/resources.ts` with the backend's.
3. Compare the responses with the `Dto` types in `core/data-access/resources/`, and
   the open questions in `docs/ARCHITECTURE.md` §10.

When the backend renames a field, change it in the `Dto` and in the function below
it, in the same file. Nothing else knows the backend's names.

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
keep the policy unchanged, serve the API from the same address as the board, for
example under `/api` through the web server.

Some protections can't be set in the page. Have the web server send:

- `Content-Security-Policy: frame-ancestors 'none'`, so that no other site can
  show the board inside its own page. If you do embed it somewhere, name that site
  instead of `'none'`. This adds to the policy in the page.
- `X-Content-Type-Options: nosniff`.
- `Strict-Transport-Security: max-age=31536000`, once it runs only over HTTPS.
