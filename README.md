# Hauntplan

Your party invite is a horror movie trailer set in your own house.

A host turns a floor plan into a haunted 3D toy house, rehearses the night with fifty tiny guests, places
the scares, sees what to buy within a budget, and sends each guest a link. The link plays a trailer of the
house that ends with the guest's name and the date, then lets them RSVP, claim a potluck slot, vote in the
host's polls, enter the costume contest and post on the wall.

Built for [Kiroween 2026](https://kiroween.devpost.com/), Costume Contest category.

**Live app:** [hauntplan-kiro.netlify.app](https://hauntplan-kiro.netlify.app/)

## What's in it

- **Your house, as a toy.** Draw or import a floor plan in the editor, or start from one of two fictional
  sample houses. Rooms, walls, doors, yards, fence, driveway and furniture are generated from the plan.
- **The night, simulated.** Up to 50 guests arrive from the street, queue for drinks, gather for events,
  get scared by the reaper, and get bored or happy. Seeded, so a replay is the same party. Illustrative,
  not a prediction.
- **What to change.** The Vibe readout and the insight tag point at the night's worst problem, with a
  one-tap fix you can replay.
- **Decor and budget.** Three looks and a catalog of real products with prices, totalled against a budget.
- **The trailer.** A camera flight over your house at night with title cards, exported as an MP4.
- **The invite.** A phone-first guest page from a link: trailer, RSVP, potluck, polls, costume contest, wall.

## Run it

```
npm install
npm run dev        # http://localhost:5173
```

Useful URLs: `/?stage=setup`, `/?stage=invite`, `/?invite=1&to=Priya` (the guest page), `/?perf` (frame probe).

The shared party record uses [Convex](https://convex.dev). Without `VITE_CONVEX_URL` the app keeps
everything in the browser. To run the backend: `npm run convex` beside `npm run dev`.

## Code

React 19, TypeScript, three.js via React Three Fiber, zustand, plain CSS, Vite. How it fits together:
[ARCHITECTURE.md](ARCHITECTURE.md). Agent and Kiro instructions: [AGENTS.md](AGENTS.md) and
[.kiro/](.kiro/) (steering, specs, hooks, agents).

The copied source and Kiro CLI work are recorded in [docs/PORT.md](docs/PORT.md).
Deployment state and next steps are in [docs/DEPLOY.md](docs/DEPLOY.md).

```
npm run build      # typecheck + bundle
npm run lint       # oxlint, type-aware
npm run unused     # knip: unused files and exports
```

All sample houses, guest names and party content are invented.

## License

[MIT](LICENSE)
