# Configuration

Everything that can differ between companies is in one file for each board. The address
says which one:

| Address        | Settings                         |
| -------------- | -------------------------------- |
| `/`            | `assets/config.json`             |
| `/?board=acme` | `assets/boards/acme/config.json` |

A change needs no new build and no refresh: every screen reads its file again once a
minute. Only a new release of the board itself needs a refresh of the screens.

A mistake in the file costs only the value it is in, and the browser console says what was
wrong. A file with nothing usable in it, such as one without any cards, is not used at all:
a board that runs keeps its last settings, and one at `/?board=<name>` that has just started
says that it could not be loaded.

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

**The logo** is the address of a picture, or the picture itself, which is what the board
editor writes. Every theme but `light` is dark, and needs the light version of a logo.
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

## 2. The board editor

Add `#editor` to the address of a board, for example http://localhost:4200/#editor or
http://localhost:4200/?board=dotone#editor.

1. It starts with the settings of that board. To change another company's board, use
   **Open** with its `config.json`.
2. **Layout**: for a new board, start from the template that comes closest. It only changes
   which cards are on the board, and where. Then drag cards to their places: onto a row to
   share it, or between rows for a row of its own. Click one, there or in the preview, to
   change what it shows, its names and its limits, to move it without dragging, or to
   duplicate it. A name that is emptied goes back to the usual one.
3. **Look**: theme, color, logo and pictures of people. **Settings**: everything else, such
   as the title, the addresses of the API, times and the limits of all cards.
4. Look at the preview in both sizes. It is the real board, so what is cut off there
   is cut off on the wall. Under it, it says which cards have too much in them.
5. For a board that is already on a server, **Download settings** gives its new
   `config.json`, and the editor says which file it replaces. For a new server, or an API at
   another address, use **Release** (§3).

**Undo** takes back every step, also opening a file and starting over. Ctrl+Z and ⌘Z do the
same. The steps are gone when the page is closed.

Nothing changes on any wall until somebody puts these files on a server, so the editor needs no login. It is made
for a computer, not a phone.

| Template     | What it is for                                                                                                       |
| ------------ | -------------------------------------------------------------------------------------------------------------------- |
| Standard     | A bit of everything                                                                                                  |
| Small team   | Few cards, so queues and people have more room                                                                       |
| Large team   | The complete names of up to 60 agents at 1920x1080, and of 50 at 1366x768. The standard board has room for 32 and 28 |
| Many queues  | A wide table with all nine numbers of every queue. The standard board has room for five or six                       |
| For visitors | SLA and CSAT in very large type, and no names of people                                                              |

**To see a board with a full house**, add `?sample` to its address, or `?sample=large` for
nine queues and 28 agents. That shows a call center that isn't there, with numbers that
change like real ones, and works everywhere: `/?board=dotone&sample=large#editor`. The
board says that they are sample numbers.

## 3. Releases

A release is a zip file with all that a server needs: the website, the settings of nginx for
it, and `INSTALL.txt`, which says what to do with them. There are two ways to make one:

- **In the board editor of a board that is on a server**, under **Release**. It has the
  version of that board. Enter the company, and which backend answers its API.
- **From this repository**, with the version that is checked out:

  ```bash
  npm run release              # one website with the boards of all companies
  npm run release -- dotone    # a website for one company, on its own server
  ```

  The files are `dist/wallboard-<version>.zip` and `dist/wallboard-dotone-<version>.zip`.

With one company, its board is at `/` as well, and there is nothing about others in the
file. With all of them, each has its own address, such as `/?board=dotone`.

**On a shared website:**

- Give each company its own `apiBaseUrl`, such as `/api/dotone`. With the same one, they
  all show the same numbers.
- **The name in the address is not a password.** Who can open the website can open every
  board on it. Keep companies apart in the backend or the web server, or give each its
  own website.

**For a new company**, open the editor with `npm start`, set up its board, and use
**Release**. That gives a folder for `companies/`:

| File          | Holds                                                                      |
| ------------- | -------------------------------------------------------------------------- |
| `config.json` | The settings of its board (§1)                                             |
| `server.json` | For the web server: `backend` and `domain`. Not needed when both are empty |
| A logo        | If it is a file, and not in `config.json`                                  |

`npm start` then shows its board at `/?board=<name>`, and `npm run companies:check` finds a
misspelled setting. A release with one stops before it builds. **Don't make a branch for a
company:** every fix would have to be repeated on it.

- **`backend`** is the address that the web server passes `apiBaseUrl` on to: with
  `/api/dotone` and `http://10.0.0.5:8080/v1`, a request for `/api/dotone/csqs` goes to
  `http://10.0.0.5:8080/v1/csqs`. Without it, there is a gap to fill in `nginx.conf`. In
  Docker, `localhost` is the container and not its computer.
- **`server.json` is not on the website**, because everybody could read it there. But it is in
  this repository. If that is public and the address is not, leave `backend` empty.

### 3.1 Versions

A release has a number such as 2.1.0 ([semantic versioning](https://semver.org)), and a git
tag with the same one, `v2.1.0`. What has to go up depends on who has to do something:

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
   release with a list of its pull requests and `wallboard-2.1.0.zip` (§3) with the
   boards of all companies.

To let somebody try a version first, use `npm version preminor --preid rc`. That makes
`v2.1.0-rc.0`, which GitHub marks as a pre-release.

**A published version never changes.** With a mistake in it, release the next patch, and don't
move the tag.

The board editor shows the version next to its title: add `#editor` to the address of a
board. It is the version that is on the server. A screen that was not refreshed since then can
still show an older one. Anything but the exact files of a tag says so:
`v2.1.0+dev` is a build for development, and `v2.1.0+342e3bf` a release made from another
commit. With `.changed` at the end, it also had changes that are in no commit.

For the website of one company, check out the tag first: `git switch --detach v2.1.0`, then
`npm ci` and `npm run release -- dotone`.

## 4. Connecting the backend

`npm start` uses sample numbers; `npm run build` and `npm run release` use the
backend. That choice is `useMockFixtures` in `src/environments/`, and is the only
setting that needs a new build.

1. Set `apiBaseUrl`. If it is on another server than the board, see §5.
2. Compare the paths in `core/resources/resources.ts` with the backend's. Another one is
   a setting (`paths`).
3. Compare the responses with the `Dto` types in `core/resources/`, and
   the open questions in `docs/ARCHITECTURE.md` §10.

When the backend renames a field, change it in the `Dto` and in the function below
it, in the same file. Nothing else knows the backend's names.

## 5. Security policy: allowing another server

`index.html` carries a Content Security Policy that lets the page run code from,
and talk to, only the server it came from. Agent photos may come from anywhere.

**If `apiBaseUrl` is on another server, changing `config.json` is not enough.** The page
has to allow that server, and a release (§3) sees to it. Without one, the board shows
"Connection lost", until you add the address to `connect-src` in `index.html` on the server:

```
connect-src 'self' https://your-real-bff.example.com
```

Add only the exact address, never `*` or `https:`, and leave `script-src` alone. That
server also has to allow the address of the board (CORS).

It is simpler to have the web server pass the API on, as `nginx.conf` in a release does:
then the policy stays as it is, and nobody outside sees where the backend is.

Some protections can't be set in the page. The `nginx.conf` of a release has the first two.
Another web server has to send them as well:

- `Content-Security-Policy: frame-ancestors 'none'`, so that no other site can
  show the board inside its own page. If you do embed it somewhere, name that site
  instead of `'none'`. This adds to the policy in the page.
- `X-Content-Type-Options: nosniff`.
- `Strict-Transport-Security: max-age=31536000`, once it runs only over HTTPS.
