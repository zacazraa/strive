# STRIVE Interface System

## Direction

The current interface is the approved design. It is a cinematic, photography-led
discovery experience with a restrained black-and-white chooser and a warm editorial
results surface. Maintenance work must preserve its visible appearance unless the
user explicitly requests a design change.

## Visual system

- The chooser uses black surfaces, white type, monochrome controls and full-bleed
  destination photography.
- The distance step uses the same dark surface with a grayscale interactive globe.
- Results and destination details use warm paper tones, dark ink, thin rules and
  muted terracotta/brown accents already defined in `src/styles.css`.
- Assistant and Instrument Sans are the active typefaces. Small uppercase labels and
  metadata may use the existing monospaced stack.
- Existing grain, gradients, image grading, borders, corner radii and active shadows
  are intentional parts of the approved interface.
- Do not introduce a new palette, token system or visual theme during maintenance.

## Discovery flow

1. A full-screen video introduction leads into the chooser.
2. Choose Adventure, Peace or Culture from three full-bleed image panels.
3. Choose one of the two category paths from two image panels.
4. Search for a departure airport and select a distance using the globe or range list.

The interface uses short supporting copy and keeps the category hierarchy visible.

## Results

- Use the existing “Places worth knowing” editorial presentation.
- Show twelve results initially, with additional results in twelve-place batches.
- Each card contains a strong image, exact place and country, a short description and
  up to three descriptive fit reasons.
- Category-specific refinements appear above results. Selected filters may influence
  fit-reason priority, but cards should describe the place rather than merely repeat
  the selected labels.
- Practical facts remain on the destination detail screen.

## Accessibility and responsive behavior

- Selection controls use `aria-pressed`; combobox and listbox states remain explicit.
- Keyboard focus must remain visible on every control.
- Preserve reduced-motion behavior and current contrast.
- The chooser, result cards and detail layout collapse at their existing breakpoints,
  with no horizontal scrolling on narrow screens.

## Change control

For refactors and cleanup, compare the same desktop and mobile screens before and
after. Remove CSS only when its selectors are provably unused. Preserve active colors,
type sizes, spacing, shadows, animation and interaction behavior.
