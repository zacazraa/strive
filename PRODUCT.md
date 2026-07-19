# STRIVE — Product Direction

## Goal

Introduce travelers to places worth knowing through the feeling they want from a
trip: Adventure, Peace, or Culture. STRIVE is an editorial discovery product, not an
itinerary builder, booking service, or live flight tracker.

## Product promise

> Tell us what you strive for, and we will introduce you to a few places worth
> knowing about.

## Principles

1. **Category first.** Build depth within one experience path across the world rather
   than filling the database country by country.
2. **Few and excellent.** Every Published destination must earn its place through
   specific, sourced facts.
3. **No invented inventory.** Suggestions come only from the canonical workbook.
4. **Never fake precision.** Budgets and travel times are planning ranges, not quotes.
5. **The journey matters.** Explain the gateway, onward route, and final connection.
6. **Separate stable and volatile facts.** Place identity is durable; safety,
   transport, access, and prices require repeated verification.
7. **Suggest, do not schedule.** Things to do are independent recommendations, not
   a prescribed order, day plan, or nightlife itinerary.

## Current experience paths

- Adventure — Extreme
- Adventure — Standard
- Peace — Hidden Gems
- Peace — Established
- Culture — Culture & History
- Culture — Nightlife

Adventure and Peace may be researched worldwide. Culture & History and Nightlife are
Europe-only. Category-specific publication gates, evidence requirements and refresh
policy live in the workbook's `Research Standard` sheet.

## Core flow

1. Choose Adventure, Peace, or Culture.
2. Choose one of that category's two paths.
3. Enter a departure airport and choose a visible travel range: within 1,500 km,
   within 4,000 km, the airport's continent, or worldwide.
4. Receive the matching Published collection. Every path uses deterministic editorial
   ranking with optional category-specific refinements and concise fit reasons.
5. Open a destination record for experience, access, budget, safety, tourism, cash,
   and language context.

## Knowledge-base standard

The workbook is the only destination source. One shared `Destinations` sheet holds
every country so research can be organized by category without creating parallel
country databases. `Match paths` are explicit editorial decisions, not inferred by
code from marketing copy.

See [KNOWLEDGE_BASE.md](KNOWLEDGE_BASE.md) for field ownership and publication rules.
