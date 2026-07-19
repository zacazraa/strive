# Offbeat

Category-first destination-discovery engine backed by a curated Excel knowledge
base. See [README.md](README.md) for architecture, [KNOWLEDGE_BASE.md](KNOWLEDGE_BASE.md)
for the editorial workflow, and [PRODUCT.md](PRODUCT.md) / [DESIGN.md](DESIGN.md) for
the product and current interface contract.

## Design context

- The current black-and-white cinematic chooser and warm editorial results interface
  are approved and must remain visually unchanged during maintenance work.
- Preserve the active colors, typography, spacing, image treatment, shadows,
  animation and interactions in `src/styles.css`.
- Do not replace the current design with an older palette or “Field Ledger” concept.
- Remove CSS only when its selectors are proven unused, and verify equivalent desktop
  and mobile screenshots before and after cleanup.
- Full behavior and component guidance lives in [DESIGN.md](DESIGN.md).
