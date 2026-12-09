# STRIVE

Category-first destination-discovery engine backed by a curated Excel knowledge
base. See [README.md](README.md) for architecture, [KNOWLEDGE_BASE.md](KNOWLEDGE_BASE.md)
for the editorial workflow, and [PRODUCT.md](PRODUCT.md) / [DESIGN.md](DESIGN.md) for
the product and current interface contract.

## Design context

- The interface is black and photography-led: one type scale with a 14px floor, one
  small-label style, two typefaces, no decorative motion or placeholder links.
- Every screen has its own address through `src/router.ts`; keep Back, refresh and
  shared links working when adding screens.
- Do not reintroduce the scrolling banner, film grain, monospace micro-labels,
  satellite photo fallbacks or links that go nowhere.
- Copy avoids em dashes and always labels estimates as estimates.
- Full rules and the screen-by-screen contract live in [DESIGN.md](DESIGN.md).
