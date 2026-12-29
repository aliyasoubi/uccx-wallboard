# CCCX Call Center Wallboard

A wallboard for call centers, in Angular 22, and the admin that sets it up for each company.

- **The admin** runs on your computer only. It has all companies, with the look, the cards and
  the API of each.
- **A release** is what one company gets: its wallboard, ready for a server, without the admin.

## Start

```bash
npm install
npm run admin
```

It opens http://localhost:4300. The preview shows a call center that isn't there, with numbers
that change like real ones, so no backend is needed.

## What to do when

| You want to                                    | Do this                                                      |
| ---------------------------------------------- | ------------------------------------------------------------ |
| Set up a board for a company                   | `npm run admin`, [`CONFIGURATION.md`](CONFIGURATION.md) §2   |
| Put it on the company's server                 | The page Release in the admin, `CONFIGURATION.md` §3         |
| Connect the real backend                       | The page Data source in the admin, `CONFIGURATION.md` §4     |
| Give the code a new version                    | `npm version`, `CONFIGURATION.md` §3.1                       |
| Work on the wallboard itself                   | `npm start`, and http://localhost:4200/?board=dotone         |
| Add a number, a module or a new source of data | [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) §1            |
| Know why something is the way it is            | `docs/ARCHITECTURE.md`, and [the history](docs/CHANGELOG.md) |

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

`npm test` runs the tests of the wallboard again on every change, and `npm run test:admin`
those of the admin.
