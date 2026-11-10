# Requirements: The picture is the shopping list

## Scope

Link the 3D house's placed props to the shop sheet so each can highlight the other. Hover a shop line and its props lift and glow; click a prop and the sheet scrolls to its line.

## Requirements (EARS)

**WHEN** the host hovers a shop line,
**THE SYSTEM SHALL** lift and glow gold every placed prop that line maps to (via `catalog.mapsTo`),
**SO THAT** the host sees which toys in the house they would be buying.

**WHEN** the host clicks a placed prop in the 3D house,
**THE SYSTEM SHALL** open the shop sheet (if closed) and scroll to the line for that prop's product,
**SO THAT** the host can read the price and open the retailer link.

**WHEN** the host's system has `prefers-reduced-motion` enabled,
**THE SYSTEM SHALL** show the gold glow without the lift animation,
**SO THAT** motion-sensitive users still see the highlight without discomfort.

## Acceptance

1. Hover "Jack-o'-lanterns x6" in the shop sheet and all six pumpkins in the house lift 0.15 m and glow gold.
2. Click any pumpkin in the 3D house and the shop sheet opens scrolled to the "Jack-o'-lanterns" line.
3. With reduced motion, pumpkins glow without lifting.
4. No per-prop lights. No `setState` in `useFrame`.
