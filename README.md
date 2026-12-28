# CCCX Call Center Wallboard

A wallboard for call centers, in Angular 22. One website serves every company: what
its board shows, where, and in which color, is in a settings file.

## Start

```bash
npm install
npm start
```

- The board: http://localhost:4200
- The same with nine queues and 28 agents: http://localhost:4200/?sample=large
- The board of a company in `companies/`: http://localhost:4200/?board=dotone
- The board editor: http://localhost:4200/#editor

They show a call center that isn't there, with numbers that change like real ones, so no
backend is needed. A production build asks the real backend.

## What to do when

| You want to                                    | Do this                                                           |
| ---------------------------------------------- | ----------------------------------------------------------------- |
| Change a board: cards, places, names, limits   | Use the board editor, [`CONFIGURATION.md`](CONFIGURATION.md) §2   |
| Put a company's board on a server              | The editor's Release, or `npm run release`, `CONFIGURATION.md` §3 |
| Give a release its version and tag             | `npm version`, `CONFIGURATION.md` §3.1                            |
| Connect the real backend                       | `CONFIGURATION.md` §4                                             |
| Add a number, a module or a new source of data | [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) §1                 |
| Know why something is the way it is            | `docs/ARCHITECTURE.md`, and [the history](docs/CHANGELOG.md)      |

Some numbers have a meaning that the backend team still has to confirm:
`docs/ARCHITECTURE.md` §10.

## Before you push

CI runs all of these, and each has to pass:

```bash
npm run format:check
npm run lint
npm run icons:check      # if this fails: npm run icons, then commit the result
npm run companies:check  # the settings of every company
npm run test:scripts
npm run test:ci          # fails below the coverage floor in karma.conf.js
npm run build            # fails above the size budgets in angular.json
npm run security:check   # needs the build
npm audit --omit=dev
```

`npm test` runs the tests again on every change.
