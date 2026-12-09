# STRIVE

A travel discovery app. Pick a mood (Adventure, Peace, or Culture), your home airport, and how far you will fly. It shows places worth the trip, drawn only from a list I checked by hand.

**Live site: [strive-travel.vercel.app](https://strive-travel.vercel.app)**

![STRIVE home screen](docs/home.jpg)

| Results | Place page |
|---|---|
| ![Results for a search from Raleigh-Durham](docs/results.jpg) | ![Place page for the Tongariro Alpine Crossing](docs/place.jpg) |

## Why I built it

Travel sites rank whatever pays them. I wanted a short list I could trust, where every place has a source and a date it was last checked.

## What is in it

* 363 destinations across six category paths, each with sources and a verification date
* One address per screen, so Back, refresh, and shared links all work
* A saved places list kept in the browser, with no account
* An Excel workbook as the single source of truth. Save the file and the site rebuilds. A malformed row stops the build.
* 37 app tests and 22 data contract tests

## How to run it

You need Node 20 or newer and Python 3.11 or newer.

```bash
pip3 install -r requirements.txt
npm install
npm run dev        # http://localhost:5180, rebuilds when the workbook is saved
npm run verify     # tests, data checks, and a production build
```

Other commands:

```bash
npm run kb:check   # validate the workbook without writing data
npm run kb:audit   # also fail on rows that are overdue for review
npm run kb:report  # category coverage and research gaps
npm run app:test   # app tests only
```

## Stack

React, TypeScript, Vite, and d3-geo. Python validates the workbook and generates the site data. Hosted on Vercel, which rebuilds the site on every push to `main`.

[KNOWLEDGE_BASE.md](KNOWLEDGE_BASE.md) covers the editorial workflow, [PRODUCT.md](PRODUCT.md) the product direction, and [DESIGN.md](DESIGN.md) the interface.

## How the data flows

```text
knowledge-base.xlsx                 Canonical editorial source
  Choices                           Six allowed category paths and inclusion rules
  Destinations                      Draft and Published destination records
  Category Evidence                 Machine-readable category review and media status
  Research Standard                Publication gates, source hierarchy and refresh policy
        │
        ▼
scripts/kb_import_xlsx.py           Validation and deterministic JSON generation
        │
        ▼
src/data/kb/destinations.json       Generated build artifact; never edit directly
        │
        ▼
src/engine/kb.ts                    Exact category, kilometer and continent filtering
src/engine/range.ts                 Central travel-range rules and continent matching
        │
        ▼
src/router.ts                       One address per screen (Back, refresh, share)
src/saved.ts                        The saved-places shortlist, kept in the browser
ChooserScreens / ResultsScreen /
PlaceScreen / SavedScreen /
AboutScreen                         Presentation only
```

`npm run dev` synchronizes once at startup, then watches the root `knowledge-base.xlsx`.
Every valid Excel save regenerates the website data and reloads the page. An invalid save
leaves the last valid website data in place and prints the validation errors in the dev
terminal. `npm run build` also synchronizes once before building. A malformed
Published row stops the build rather than silently dropping or repairing data.
New Published rows must be `Verified`; the importer rejects missing field-specific
sources. Overdue verification dates are a warning by default and an error under
`npm run kb:audit`.

## Current limitations

- Flight tolerance is a rough great-circle estimate from the departure airport to
  the destination coordinates. It is not a route, fare, or total journey estimate.
- Gateway IATA codes and final-transfer instructions are curated; schedules remain
  planning guidance and must be rechecked before travel.
- All six result paths use deterministic, path-specific editorial profiles, optional
  refinements and twelve-place batches.
- Photography is resolved at runtime when a curated hero image is absent.
- Verification dates expire: 90 days for extreme adventure routes, 180 days for the rest. Overdue rows still build with a warning. `npm run kb:audit` lists them.

## How it was built

I chose the product, the data rules, and every destination. I used Claude Code and Codex to write much of the code.
