# Requirements: Your RSVP walks into the house

## Introduction

Roadmap row: "Your RSVP walks into the house: a Going tap on the phone adds one clay figure in the chosen costume
walking up the path under a name flag on the host's screen (fallback: one porch candle per yes)." Acceptance: two
browsers; tap Going on the phone, the figure enters on the laptop within a second, without a reload.

A reply is party-record data (`partyDb`, Convex when hosted); the guests the host watches are the seeded
simulation (`useToy.party`). This spec joins the two with a picture only: a live Going reply sends one painted
pawn up the front path. The simulation does not change, and a seed replays the same party.

## Glossary

- **Reply:** a `replies` doc (`ReplyDoc`, `src/party/seed.ts`): `by` (the guest's first name), `answer`, `costume`
  (free text), and now an optional `look`.
- **Look:** a `COSTUMES` index (`src/sim/types.ts`). A guest who typed their name picked one in the name ask (the
  device pref `costume`); everyone else wears the look their name hashes to (`variantForName`), the same one their
  disc shows on the guest page.
- **Walker:** one presentational pawn on the host's screen; not a sim guest.
- **Route:** the kerb outside the gate (`frontPathOf`, `streetYOf`), up the path, the doorstep of the front door
  (`openingPoint(layout, 'front')`), and one step inside.
- **Baseline:** the replies as the backend first reports them to the host's page.

## Requirement 1: a live Going walks in

1.1 WHEN a reply that is not in the baseline arrives with answer `going` and was written less than ten minutes ago,
THE host's scene SHALL queue one walker for it.
1.2 WHEN a reply in the baseline changes its answer to `going` from anything else, THE host's scene SHALL queue one
walker for it.
1.3 THE host's scene SHALL NOT queue a walker for any reply present in the baseline, for a reply that stays
`going`, or for seeded replies arriving later (written hours ago).
1.4 WHILE the hosted backend has not yet answered for `replies`, THE host's scene SHALL NOT take the baseline
(`PartyDb.loaded`), so a slow first load is never mistaken for news.
1.5 THE walker SHALL appear without a reload, within one second of the tap (measured: 157 to 174 ms over Convex
dev, 12 ms over the local record).

## Requirement 2: the walker

2.1 THE walker SHALL grow in at the kerb outside the gate, walk up the front path to the front door, step inside
and shrink away in the doorway, in four to six seconds.
2.2 THE walker SHALL wear the look in its reply when present, ELSE the look its name hashes to.
2.3 THE walker SHALL carry a flag with the guest's first name only (at most 14 characters): no surname, no face
picture, nothing generated.
2.4 WHEN several walkers are queued, THE scene SHALL send them from the gate at least 1.6 s apart, at most three on
the path at once.
2.5 WHILE the trailer plays, THE scene SHALL hold the queue and hide walkers, and resume after.
2.6 WHERE the page is a guest's (`?invite=1`), THE scene SHALL draw no walkers.
2.7 WHERE the layout has no front door on the street face, THE walker SHALL stop and vanish at the top of the
front path; with no path at all, nothing walks.
2.8 WHEN reduced motion is on, THE walker SHALL glide without the bob, sway or grow-in.

## Requirement 3: the sim and the frame

3.1 THE simulation (`src/sim/**`) SHALL NOT change; a seed SHALL replay the same guests with walkers running.
3.2 THE frame loop SHALL NOT allocate; ground heights along the route are sampled once per layout.
3.3 THE feature SHALL add no light. Idle, it SHALL add no draw call; walking, a few per walker.
