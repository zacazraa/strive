# STRIVE

Category-first destination discovery for Adventure, Peace, and Culture. The browser
only recommends destinations that have been curated and published in
`knowledge-base.xlsx`; external airport and photo services may enrich those records
but never add or rank destinations.

See [KNOWLEDGE_BASE.md](KNOWLEDGE_BASE.md) for the editorial workflow,
[PRODUCT.md](PRODUCT.md) for product direction, and [DESIGN.md](DESIGN.md) for the
interface system.

```bash
npm install
npm run kb:check    # validate without writing generated data
npm run kb:test     # exercise category and chooser contracts
npm run kb:report   # show category coverage and two-filter research gaps
npm run kb:sync     # generate src/data/kb/destinations.json
npm run kb:verify   # run tests, validation, and coverage report together
npm run dev         # watch the workbook and serve http://localhost:5180
npm run build
```

## Live architecture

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
src/components/DistanceGlobe.tsx    Interactive airport-centered distance map
        │
        ▼
ResultsScreen / PlaceScreen         Presentation only
```

`npm run dev` synchronizes once at startup, then watches the root `knowledge-base.xlsx`.
Every valid Excel save regenerates the website data and reloads the page. An invalid save
leaves the last valid website data in place and prints the validation errors in the dev
terminal. `npm run build` also synchronizes once before building. A malformed
Published row stops the build rather than silently dropping or repairing data.
New Published rows must be `Verified`; the importer rejects missing field-specific
sources and stale verification dates.

## Current limitations

- Flight tolerance is a rough great-circle estimate from the departure airport to
  the destination coordinates. It is not a route, fare, or total journey estimate.
- Gateway IATA codes and final-transfer instructions are curated; schedules remain
  planning guidance and must be rechecked before travel.
- All six result paths use deterministic, path-specific editorial profiles, optional
  refinements and twelve-place batches.
- Photography is resolved at runtime when a curated hero image is absent.
