# Configuration

Everything that can differ between companies is in one folder for each of them,
`companies/<name>/`. The admin (§2) writes these files, so nobody has to do it by hand:

| File            | Holds                                                                          |
| --------------- | ------------------------------------------------------------------------------ |
| `config.json`   | The settings of its board (§1)                                                 |
| `server.json`   | For its web server: `backend` and `domain`. Not needed when both are empty     |
| `released.json` | What its last release was made of, so that the admin can say what is new since |
| A logo          | If it is a file, and not in `config.json`                                      |

In a release, `config.json` is at `assets/config.json`. A change of it on the server needs no
new release and no refresh: every screen reads it again once a minute.

A mistake in the file costs only the value it is in, and the browser console says what was
wrong. A file with nothing usable in it, such as one without any cards, is not used at all: a
board that runs keeps its last settings.

## 1. The settings

```json
{
  "title": "Company A Wallboard",
  "brand": { "theme": "graphite", "logo": "assets/boards/company-a/logo.svg", "color": "#7c3aed" },
  "apiBaseUrl": "/api/v1/wallboard",
  "pollIntervalMs": 3000,
  "thresholds": {
    "slaPercent": { "warning": 85, "critical": 60 }
  },
  "board": {
    "columns": [
      { "width": 1.6, "rows": ["queues:vip", "queues", ["sla", "csat"]] },
      { "width": 1, "rows": ["agent-summary", "kpi"] }
    ]
  },
  "modules": {
    "kpi": {
      "title": "Today",
      "fields": ["awd", "aht"],
      "labels": { "awd": "Average wait" }
    },
    "queues:vip": {
      "only": ["VIP", "Partners"],
      "limits": { "callsWaiting": { "warning": 1, "critical": 2 } }
    }
  }
}
```

Leave out what should be as usual.

| Setting                  | Meaning                                                                                                                                                                 |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`                  | At the top of the board and in the browser tab                                                                                                                          |
| `brand`                  | The `theme`, the company's `logo` and `color`, and how people are shown (`faces`), see below                                                                            |
| `apiBaseUrl`             | Where the backend is: a path on the board's own server, or a complete address (§5)                                                                                      |
| `paths`                  | Where each kind of data is behind that address, such as `"queues": "/csqs"`. The names and defaults are in `core/resources/resources.ts`                                |
| `pollIntervalMs`         | Time between two updates, a whole number from 500 to 2147483647. Each update is one request for each kind of data on the board, so many boards with a low number add up |
| `requestTimeoutMs`       | How long to wait for an answer, from 1000 to 120000. Usually 8000                                                                                                       |
| `missedPollsBeforeStale` | After how many failed updates in a row the numbers count as old, from 1 to 100. Usually 3                                                                               |
| `attention`              | `false` takes away the band at the top that says what needs attention                                                                                                   |
| `thresholds`             | From where a number is amber (`warning`) or red (`critical`). The names and defaults are in `core/policies/status-thresholds.policy.ts`                                 |
| `board`                  | Which cards show, and where                                                                                                                                             |
| `modules`                | The settings of each card, see below                                                                                                                                    |

**The theme** is the look of the whole board: `midnight` (the usual one), `graphite`, `nord`,
`dracula`, `catppuccin` or `light`, which is for bright rooms. Green, amber and red mean the
same in all of them.

**The logo** is the address of a picture, or the picture itself, which is what the admin
writes. Every theme but `light` is dark, and needs the light version of a logo.
When it can't be loaded, the usual one shows.

**The color** takes the place of the one of the theme, everywhere on the board. It is made
lighter, or in `light` darker, when it is hard to read on a card. Green, amber, red and gray
are refused, because they already mean something: a company with a red logo keeps the color
of the theme, and its logo shows in red.

**People** without a photo are animals. Everybody always has the same one, in the color of
their state. With `"faces": "initials"` they have their initials instead.

**Limits** count for a number as it shows: 4.6% abandoned shows as 5%, so it is amber from
a limit of 5% on, which is `0.05` in the file.

**Columns** go left to right, and `width` is relative: 1.6 is 1.6 times as wide as 1.
**Rows** go top to bottom. A row is one card, or a list of cards side by side. A module
that is left out is gone, and its data is not requested.

**A second card of the same module** needs a name of its own after a colon, such as
`queues:vip`. It has its own settings, under that name.

### 1.1 The modules

| Module           | Shows                                         | Fields                                                                                                    | Height        |
| ---------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------- |
| `calls-summary`  | Today's calls                                 | `incoming`, `outbound`, `answered`, `abandoned`                                                           | Its content   |
| `top-agents`     | Best agents of the day                        | `inbound`, `outbound`                                                                                     | Its content   |
| `kpi`            | Averages and scores                           | `fcr`, `awd`, `aht`, and only when asked for `calls-in-queue`                                             | Its content   |
| `numbers`        | Any numbers a company wants side by side      | See below                                                                                                 | Its content   |
| `agent-state`    | How many agents are ready, talking, not ready |                                                                                                           | Its content   |
| `agent-of-month` | Agent of the Month, or the best three         |                                                                                                           | Its content   |
| `call-totals`    | Total calls and talk time                     | `inbound`, `outbound`, `talk-in`, `talk-out`                                                              | Its content   |
| `sla`            | Service level, and how it changed in an hour  |                                                                                                           | Fills the gap |
| `csat`           | Customer satisfaction, and how it changed     |                                                                                                           | Fills the gap |
| `queues`         | The queues, as cards or as a table            | `in-queue`, `current-wait`, `ready`, `sla`, `abandons`, `handled`, `inbound`, `longest-wait`, `talk-time` | Fills the gap |
| `agent-summary`  | The team, who is ready first                  |                                                                                                           | Fills the gap |

`numbers` can show `incoming`, `outbound`, `answered`, `abandoned`, `calls-in-queue`,
`awd`, `aht`, `sla`, `csat`, `fcr`, `total-inbound`, `total-outbound`, `total-talk-in` and
`total-talk-out`.

**Give every column a module that fills the gap**, or it ends in empty space. Several of
them share the height evenly. `queues` has the most to show, so give it a tall row.

### 1.2 The settings of a card

| Setting  | Meaning                                                                                     |
| -------- | ------------------------------------------------------------------------------------------- |
| `title`  | Its heading. A queue's card is headed by the name of the queue                              |
| `fields` | What it shows, in this order. Put what matters most first: a table leaves out from the end  |
| `labels` | Other names for the fields                                                                  |
| `limits` | Like `thresholds`, for this card alone                                                      |
| `only`   | For `queues`: the names of the queues to show, in this order. Without it, all of them       |
| `view`   | For `queues`: `cards`, `table`, or `auto`, which is a table when there is no room for cards |
| `order`  | For `agent-summary`: `state`, with who is ready first, or `given`, as the backend sends it  |

In a queue's card, `in-queue` and `current-wait` are always the two large numbers at the
top, wherever they are in the list.

A large team gets simpler rows in `agent-summary`, so that everybody fits: on a usual board
at 1920x1080, their calls are left out from 15 agents on, and their pictures from 29. In a
wider column, more of it stays.

## 2. The admin

```bash
npm run admin
```

This opens http://localhost:4300, with all companies. It runs on your computer and nobody else
can reach it, so it has no login. Nothing of it is in a release.

1. **Companies**: add one, from the standard board or like another company. A copy never takes
   the address of the API with it.
2. **Layout**: start from the template that comes closest, and drag the cards to their places:
   onto a row to share it, or between rows for a row of its own. Click one to move it without
   dragging, or to duplicate it.
3. **Cards**: what each one shows, its names and its limits. A name that is emptied goes back to
   the usual one. **Appearance**: theme, color and logo. **Limits**: for all cards.
4. **Data source**: the address of the API. **Test connection** asks it for everything that the
   board shows, and says what is missing or has another format (§4).
5. **Preview**: the real board with sample numbers, on two sizes of screen. What is cut off there
   is cut off on the wall.
6. **Release**: the file for the company's server (§3).

**Save** writes the files in `companies/`. Until then nothing is changed, and Undo takes back
every step.

| Template     | What it is for                                                                                                       |
| ------------ | -------------------------------------------------------------------------------------------------------------------- |
| Standard     | A bit of everything                                                                                                  |
| Small team   | Few cards, so queues and people have more room                                                                       |
| Large team   | The complete names of up to 60 agents at 1920x1080, and of 50 at 1366x768. The standard board has room for 32 and 28 |
| Many queues  | A wide table with all nine numbers of every queue. The standard board has room for five or six                       |
| For visitors | SLA and CSAT in very large type, and no names of people                                                              |

## 3. Releases

A release is one zip file with all that the server of a company needs: its wallboard, the
settings for a web server, and `INSTALL.txt`, which says what to do with them. There is no
admin in it, no sample numbers, and nothing about other companies.

Make it on the page **Release** of the admin, or with `npm run release -- dotone`. The file is
`dist/wallboard-dotone-<version>.zip`. On the server, with Docker:

```bash
docker compose up -d
```

Without Docker, any nginx can serve it, with the `nginx.conf` in the file.

- **The web server passes the API on.** With `apiBaseUrl` `/api/v1/wallboard` and the `backend`
  `http://10.0.0.5:8080/v1`, a request for `/api/v1/wallboard/csqs` goes to
  `http://10.0.0.5:8080/v1/csqs`. The admin calls the second one the address of the API. In
  Docker, `localhost` is the container and not its computer.
- **`server.json` is in this repository**, and so is `released.json`. If the repository is public
  and the address of a backend is not, leave it empty and fill it in on the server.
- **Don't make a branch for a company:** every fix would have to be repeated on it.

`npm run companies:check` finds a misspelled setting in any of the files. A release with one
stops before it builds.

### 3.1 Versions

The code has a version such as 2.1.0 ([semantic versioning](https://semver.org)), and a git tag
with the same number, `v2.1.0`. What has to go up depends on who has to do something:

| Part  | When                                                                                                | Command             |
| ----- | --------------------------------------------------------------------------------------------------- | ------------------- |
| Major | An update needs work first: an old `config.json` means something else, or the backend has to change | `npm version major` |
| Minor | There is something new, and everything goes on as before                                            | `npm version minor` |
| Patch | Something is fixed                                                                                  | `npm version patch` |

1. On an up-to-date `main` with nothing left to commit, run the command. It runs the checks,
   raises the version in `package.json`, and makes the commit and the tag. Never change the
   number or make a tag by hand.
2. Push both:

   ```bash
   git push --follow-tags
   ```

3. GitHub runs all checks again (`.github/workflows/release.yml`), and then publishes the
   version with a list of its pull requests. It has no file: those are made for each company.

To let somebody try a version first, use `npm version preminor --preid rc`. That makes
`v2.1.0-rc.0`, which GitHub marks as a pre-release.

**A published version never changes.** With a mistake in it, release the next patch, and don't
move the tag.

The admin shows the version of the code at the bottom of its menu, and on the page Release the
one that a company got last. The page of a board has it in its source, as `<meta name="version">`.
Anything but the exact code of a tag says so: `2.1.0+342e3bf` is made from another commit. With
`.changed` at the end, it also had changes that are in no commit. The settings in `companies/`
don't count for this, because they change all the time.

For a release with a plain number, check out the tag first: `git switch --detach v2.1.0`, then
`npm ci`. Take the present settings with you: `git checkout main -- companies`.

## 4. Connecting the backend

1. In the admin, enter the address of the API on the page **Data source**, and press **Test
   connection**.
2. **"Answers with 404"**: the path is another one. Change it there.
3. **"Has another format"**: compare the answer with the example beside it. The board can't use
   it before either the API or the code changes, see below.
4. **"OK, but nothing for …"**: these numbers show as a dash. That can be right, for example
   before the first call of the day.
5. Go through the open questions in `docs/ARCHITECTURE.md` §10 with the backend team. A number can
   have the right format and mean something else.

The mode "through the web server of the wallboard" is the better one: nobody outside sees where
the backend is, and it needs no changes. For the other one see §5.

When the backend has another name for a field, change it in the `Dto` in `core/resources/` and in
the function below it, in the same file. Nothing else knows the backend's names.

## 5. Security policy: allowing another server

`index.html` carries a Content Security Policy that lets the page run code from,
and talk to, only the server it came from. Agent photos may come from anywhere.

**If `apiBaseUrl` is on another server**, the page has to allow that server, and a release sees to
it. Whoever changes the address in `config.json` on the server has to change `connect-src` in
`index.html` as well, or the board shows "Connection lost":

```
connect-src 'self' https://your-real-bff.example.com
```

Add only the exact address, never `*` or `https:`, and leave `script-src` alone. That
server also has to allow the address of the board (CORS).

Some protections can't be set in the page. The `nginx.conf` of a release has the first two.
Another web server has to send them as well:

- `Content-Security-Policy: frame-ancestors 'none'`, so that no other site can
  show the board inside its own page. If you do embed it somewhere, name that site
  instead of `'none'`. This adds to the policy in the page.
- `X-Content-Type-Options: nosniff`.
- `Strict-Transport-Security: max-age=31536000`, once it runs only over HTTPS.
