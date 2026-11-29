---
inclusion: always
---

# Product: PartySim

**Your party invite is a horror movie trailer set in your real house.** A host turns their floor plan
into a haunted toy house, rehearses the party with eighty tiny guests, places the scares, sees what to buy,
and sends every guest a link that plays a trailer of the house with their name and the date on it.
Guests RSVP, claim a potluck slot, vote in polls, enter the costume contest, and post on the wall.

How the code fits together: `ARCHITECTURE.md`. Visual direction: `DESIGN.md` (binding). Register and anti-references:
`PRODUCT.md`. `docs/SPEC.md` is the original brainstorm, kept for its reasoning; it does not describe the product.

## Who it is for

Anyone hosting a Halloween party who wants people to actually come and does not know what to buy. The
guest side is a phone link with no account.

## The three stages the host walks through

1. **Your house.** Import or draw the plan (`src/editor`), add house photos, set the night. Three fictional
   sample layouts ship so the app is never empty.
2. **The night.** The 3D house with yards (`src/scene`), a party timeline of events, the guest simulation
   (`src/sim`), a Vibe readout, the decor tray and the shop sheet with real catalog products and a budget.
3. **The invite.** A phone-framed preview of the guest page and a copyable link. `?invite=1&to=Name`
   boots the full-screen guest page: trailer, RSVP, potluck, polls, contest, wall.

## The four moments that must look astonishing

Each says what exists today and, where it differs, what is still to build (see `docs/FEATURES.md`).

- **The flip:** the same house, daylight to haunted night. Night follows the party clock, and the sun or moon in
  stage 2's pill is a control: one tap turns the house over 2.8 s, room by room, while the party carries on.
- **The trailer:** a 22 s camera flight over the house with title cards, exported as MP4 with audio.
- **The invite:** a guest's phone, their name on the page, one RSVP tap. The trailer carries the guest's
  name and the date on one card before the scare (spec `invite-title-cards`).
- **The picture is the shopping list:** the shop sheet lists the real products for what is in the house,
  with prices, buy links and a running total against the budget. Tapping a prop in the 3D house does not
  open its product yet.

## Product rules

- **Sample content is invented.** Never put a real person's name, address or photo in code, mocks or seeds.
  The owner's photos and notes live only in gitignored `docs/local/`.
- **The default house is invented.** Every first load, desktop and phone, host and guest, boots Juniper House
  (`src/layout/homePlan.ts`, a fictional ranch plan) with its four generated photos (`public/samples/juniper/previews/`).
  A host's own plan replaces it in their browser; the owner's real plan loads only on his dev server
  (`LOCAL_HOUSE_PLAN`). The three samples are the other houses to try.
- **Scary, not graphic.** Invites reach people who did not ask for them. Dread, never gore. Guest names
  only, never generated faces.
- **Numbers are honest.** The simulation is illustrative, not a prediction. Tallies are captions, never
  hero numbers. Never claim a result the code or data cannot back.
- **Desktop first.** Hosts plan on a laptop. The guest page is phone first. Phones get a lighter tier of
  the 3D scene, not a port.
- **One bright thing.** "Preview my invite" is the only saturated orange fill on a screen; anything else
  orange is a live state.
