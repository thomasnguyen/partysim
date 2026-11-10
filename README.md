# Hauntplan

Your party invite is a horror movie trailer set in your own house.

A host imports or draws a floor plan, adds photos of each room, and the app generates a haunted 3D toy version. They plan the night—guests, events, scares, music—then watch it play out with 50 simulated guests. The shop shows real products with prices within budget. The trailer exports as MP4. Each guest gets a phone-first link: trailer, RSVP, potluck, polls, costume contest and wall.

**Live app:** [hauntplan-kiro.netlify.app](https://hauntplan-kiro.netlify.app/)

Built for [Kiroween 2026](https://kiroween.devpost.com/).

## Features

### Host journey

- **Your house.** Start from one of two fictional samples (Corner Cottage or Long Bungalow), or import a floor plan as JSON. The editor fixes rooms, walls, doors and yard margins.
- **Room photos.** Drop or upload four photos (front yard, living room, dining room, backyard). The app shows them alongside AI-rendered previews of each room in the chosen decor look.
- **The night.** Play, pause and scrub through an 8 pm to 2 am timeline. Up to 50 guests arrive, queue for drinks, join events, get scared by the reaper, and leave.
- **Events.** Add games, moments and scares from the library. Each has a pitch, run-by, bring list, prize and music cue. The camera leans into the action when an event starts.
- **Vibe and insight.** A readout shows the party's overall mood. The insight tag points at the worst problem with a one-tap fix you can replay.
- **Decor and shop.** Three looks (Graveyard, Apothecary, Carnivale) apply to the whole house. The catalog shows real products with prices; the budget totals against your target.
- **Trailer export.** A cinematic camera flight with title cards, saved as an MP4 with audio.
- **Invite link.** A phone-first guest page with the trailer, RSVP, potluck sign-up, polls, costume contest and wall.

### Guest journey

Open an invite link on any phone. The trailer plays, then the guest can:

- RSVP (Going / Can't go)
- Claim a potluck slot
- Vote in the host's polls
- Enter the costume contest
- Post on the wall

Guests see the same 3D house at night, but no HUD or editing tools.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
```

URL shortcuts for testing:
- `/?stage=setup` — host stage 1 (house, photos, night settings)
- `/?stage=invite` — host stage 3 (invite link and reply pulse)
- `/?invite=1&to=Mabel` — guest page preview
- `/?perf` — performance probe

The shared party record uses [Convex](https://convex.dev). Without `VITE_CONVEX_URL` the app stores everything in the browser. Run the backend with `npm run convex` alongside `npm run dev`.

## Stack

- React 19, TypeScript
- three.js via React Three Fiber for 3D
- zustand for state
- Vite for build
- plain CSS with CSS variables for theming
- Convex for the backend (production deployment at https://abundant-jay-632.convex.cloud)

See [ARCHITECTURE.md](ARCHITECTURE.md) for how it fits together. Agent and Kiro instructions are in [AGENTS.md](AGENTS.md) and [docs/kiroween/.kiro/](docs/kiroween/.kiro/).

## Build and lint

```bash
npm run build      # typecheck + production bundle
npm run lint       # oxlint with type awareness
```

## License

MIT
