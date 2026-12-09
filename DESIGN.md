# STRIVE Interface System

## Direction

A black, photography-led discovery experience. The photographs, the globe and the
researched facts carry the interface; nothing on screen is decoration. This system
replaced the earlier chooser in December 2026, which had a scrolling country banner,
animated film grain, 8 to 11px labels and a footer of placeholder links.

## Rules

- **Every element carries information.** No marquees, grain, letterbox bars, scroll
  cues, numbered row markers or placeholder links. If a link or control does nothing
  yet, it is not shown.
- **Type has a floor.** Body text is 17px; nothing is smaller than 14px. Headings use
  the scale in `src/styles.css` (`--text-xl`, `--text-2xl`, `--text-hero`).
- **One small-label style.** 14px, semibold, uppercase, lightly tracked, in the sans
  face. It is used only to say where you are or what a value means (the trail above a
  heading, a country on a card, a fact label). No monospace.
- **Two typefaces.** Instrument Sans for headings, Assistant for everything else.
- **Colour.** Near-black surfaces, white text at three strengths (`--strong`,
  `--text`, `--muted`), thin white rules. Photography supplies all other colour, with
  one light grade (`--grade`) so images from many sources sit together.
- **Motion.** Slow image scale on hover and short state transitions only, all disabled
  under `prefers-reduced-motion`.
- **Copy.** Plain sentences, no em dashes, and estimates are always called estimates.

## Structure

Every screen has its own address (`src/router.ts`), so Back, refresh, sharing and
bookmarks work:

| Address | Screen |
| --- | --- |
| `/` | Photo reel hero, then step 1: Adventure, Peace or Culture |
| `/adventure` | Step 2: the two paths in that category |
| `/adventure/extreme` | Step 3: departure airport, globe and travel range |
| `/adventure/extreme/jfk/worldwide` | Results |
| `/adventure/extreme/jfk/worldwide/<place-id>` | Place page |
| `/saved` | Saved places (the shortlist) |
| `/about` | How it works |

- One top bar on every screen: a back link on the left, the logo (home) in the centre,
  and the current step, or the Saved and How it works links, on the right. On narrow
  screens only Saved stays in the bar; How it works is in the footer.
- Any place can be saved from its result card or its own page. The shortlist lives in
  the browser (`src/saved.ts`, key `strive.saved`) with no account, and each entry keeps
  the address it was saved from so it reopens with the same airport and range.
- The footer holds only real links.

## Screens

- **Home.** A photo reel, one headline, one sentence saying what STRIVE does, one
  button. The reel cross-fades twelve hand-picked places from the knowledge base
  (`src/components/HeroReel.tsx`), six seconds each, starting on a different one each
  visit. The caption names the place and links to it. Reel photos are bright daylight
  scenes of lesser-known places, never night shots or famous landmarks. The cross-fade is the only motion; no zoom or pan. Step 1 follows as three
  full-screen panels, one per category, each a photograph from the collection with the
  category name, three descriptive words, its two depths and one outlined button. The
  hero and each panel pin to the top of the window while the next one slides up over
  them (CSS `position: sticky`). A small scroll handler lifts the pinned words and
  their gradient by the covered amount, so the label stays readable until the photo is
  nearly gone.
- **Distance.** The airport field comes first. Range rows show how many places are in
  reach and are disabled when there are none. The last airport used is remembered.
- **Results.** The heading states the count. A summary line names the departure
  airport and lets the visitor switch range in place. Path-specific filters sit in one
  row of chips. Twelve cards load at a time. A place with no real photograph shows a
  quiet placeholder, never satellite imagery.
- **Place.** Name and summary, one wide photograph with its source, five key facts,
  then how to reach it, what to do (a list, with no auto-matched photos), season and
  closures, what to expect, and the sources.
  Previous and next links follow the current result order.

## Accessibility and responsive behaviour

- Choices and cards are real links; filters are buttons with `aria-pressed`; the
  airport search is a labelled combobox with keyboard support.
- A visible focus ring on every control; tap targets are at least 44px.
- Layouts collapse at 900px and 700px with no horizontal scrolling.

## Change control

Run `npm run app:test`, `npm run kb:test` and a build, and compare desktop and mobile
screenshots of every screen above before and after any interface change.

## Shared details (December 2026, after reviewing nocta.com)

- Buttons are outlined rectangles with 14px uppercase tracked labels that fill white on
  hover. `.btn-solid` is the reverse. Uppercase is for buttons and the small-label style
  only, never headings or body text.
- Top-bar links carry a hollow dot that fills on hover. Hover and press transitions are
  0.3s colour or opacity fades; nothing moves or scales.
- Results photographs tile edge to edge with a 2px seam and no card borders. A switch in
  the filter row sets one, two or three per row and is remembered. Phones always get one.
- The place page is three columns from 1100px up: title, Save and facts on the left and
  "How to reach it" on the right both stay in view while the photo and reading scroll in
  the middle. Below 1100px it is one column: photo, title and facts, journey, reading.

## One screen, one photograph (December 2026)

Every screen now follows the home page: a photograph, a few words, one action.

- **Step 2** is two full-height halves, one per path, each with its name, one line and
  an outlined button. On phones they stack and pin.
- **Step 3** sits over a full-screen photograph for the chosen path. The range rows and
  the globe appear only after an airport is chosen.
- **Results** open with a photo banner carrying the path, the count and the airport.
  Distance, filters and the column switch share one slim bar that stays at the top.
- **Place** opens on its photograph at 70% of the window height with the name, country
  and Save over it. The photo pins while the three columns slide up over it.
- **How it works** is three pinned photo panels, then three short notes.
- **Saved** uses the same edge-to-edge grid as results.
- Backdrop photographs come from the collection through `src/data/backdrops.ts`, and
  each one is captioned with its place. The pinned-words behaviour is shared through
  `src/components/usePinnedLift.ts`.

## After the December 2026 walkthrough

- **Two questions, not three.** Each home panel offers its two paths as buttons that go
  straight to the airport step. The path screen stays for direct links only. The
  question "What do you strive for?" sits over the first panel; there is no black band.
- **Airport step.** The questions sit on a solid black panel on the left and the
  photograph stays untouched beside it. The globe is gone.
- **Result cards** carry the country and distance on one line, the name and one
  sentence. Save on a photo is an icon only.
- **Place body.** A five-fact strip under the photograph, the summary in display type,
  three numbered things to do, then the reading. The journey stays in a sticky side
  column. The page ends with a photo link to the next place.
- **Dead ends** (unknown address, missing place, empty shortlist) use `MessageScreen`:
  a photograph and one action. A short result list ends with a button to the next
  distance that holds more places.
- **Photographs are shown close to natural.** `--grade` is now a light touch.
- **Screens fade in over 0.3 seconds**, off under reduced motion.
- Culture is worldwide; no screen says otherwise.
- **No stock backdrops on the airport step or results.** Before an airport is chosen the
  airport step shows the home photograph the visitor clicked. After that it shows one
  real place per distance (nearest not yet shown; farthest for worldwide), switching on
  hover or focus, captioned with its distance. The results banner is the first place in
  the list, with a "Start with" link to it.
- Filter chips on the results bar are rounded pills (the owner prefers them to square chips).
- Cards load a 960px photograph (`cardPhotoUrl`); only full-screen uses load the large file.
- Results can be sorted: recommended, nearest first, lowest daily budget.
- The smallest text on the site is 14px, and muted text is lighter than before.
- Place pages hide research notes that only repeat the summary or each other.
- The place page side column ends with a "Search flights" link out (Google Flights, new
  tab), a locator map drawn in-house (`PlaceMap`, no map service) with the route when
  both ends fit on one face of the globe, and an "Open in Google Maps" link. Share sits
  beside Save on the photograph.
