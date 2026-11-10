# Hauntplan: spec

> **Historical brainstorm (2026-11-07). Not the current product.** The build went a different way: a 3D toy
> house from the floor plan with a guest simulation, an in-engine trailer, and a guest page. There is no AI
> photo-to-video pipeline and no gates. What exists today is in `.kiro/steering/product.md` and
> `ARCHITECTURE.md`. Read this file only for the original reasoning (limits, privacy, why Convex).

Brainstorm, 2026-11-07. Options with a recommendation; nothing here is settled until the gates pass.

## The pitch

**Your party invite is a horror movie trailer set in your real house.**

Take a few photos of your house. Get it back haunted, get a shopping list to make that real, and send every guest a trailer that ends with their name and your date.

**Who it's for:** anyone hosting a Halloween party who wants people to actually come, and who doesn't know what to buy.

**Why not just use an image generator?** A generator gives you one picture. It won't plan what to buy, keep the picture matched to real products, make a trailer, personalize it for every guest, or collect RSVPs. The trailer is the part people forward.

## The four moments on screen

These decide everything. Each has to look astonishing as a still and in motion.

1. **The flip.** Your house in daylight. Drag, and night falls and it's haunted. Same walls, same windows, same driveway. The thumbnail and the cover.
2. **The trailer.** 10 to 15 seconds: slow push toward your front door, a light going out upstairs, something in the window, then title cards. The video's big moment.
3. **The invite.** A guest's phone opens a link. The trailer plays. "PRIYA. SATURDAY THE 31ST. COME ALONE." Then an RSVP button.
4. **The picture is the shopping list.** Tap the fog machine on your porch and see the real product, its price and a buy link. A running total against your budget.

## The flow

```
Host                                     Guest
1. Photos of the house (or sample house)
2. AI picks the rooms that matter
3. Budget and vibe
4. THE FLIP: haunted house images
5. Shopping list from the picture
6. Trailer renders
7. Guest list and date ----------------> 8. Personal trailer on their phone
9. RSVPs come back    <----------------- RSVP
```

A light plan (menu, music, setup timeline) sits behind this and is generated, not edited. It's useful but not worth screen time.

## The pipeline

| Step | Does | Options | Recommendation |
|---|---|---|---|
| Choose photos | Vision model picks entry, exterior, yard, living room; skips bedrooms | Claude, Gemini | Claude |
| Plan decor | Picks items from **our catalog** within budget, places them per photo | Structured model output | Claude |
| Haunt the image | Edits the photo, keeping the structure, using product images as references | Gemini image, OpenAI image, Flux Kontext | Test all three at Gate 0 |
| Animate | Turns stills into 3 or 4 short shots | See cost table | Test two at Gate 0 |
| Title cards | Guest name, date, address | **Rendered by us, never by AI:** AI text garbles | HTML to frames |
| Assemble | Shots + cards + music + sound | ffmpeg, Remotion | ffmpeg |

**The key idea: generate footage once, personalize free.** One house gets one set of shots. Each guest's trailer is only new title cards over the same footage, so 30 guests cost the same as 1.

**Keeping the picture honest.** Decorations come from a hand-picked catalog, and product images are references for the edit. Then each item in the picture is something you can buy. The picture will still only approximate the product, and the UI should say "similar to".

## What it might cost (needs checking)

Prices for a 15-second trailer, from third-party trackers dated Aug-Oct 2026, [invideo](https://invideo.io/blog/ai-video-model-pricing) and [devtk](https://devtk.ai/en/blog/ai-video-generation-pricing-2026/). Check vendor pages before budgeting.

| Model | Per second | 15 seconds |
|---|---|---|
| Veo 3.1 Lite, 720p | $0.03 | $0.45 |
| Runway Gen-4 Turbo | $0.05 | $0.75 |
| Veo 3.1 Fast, 720p | $0.10 | $1.50 |
| Runway Gen-4.5 | $0.12 | $1.80 |
| Kling 3.0 Turbo, 720p with audio | $0.11 | $1.65 |

So roughly $0.50 to $2 per house before image edits. **Abuse control is required before a public link:** judges get a pre-rendered sample house plus a small quota for their own.

## Products and links

- **Amazon's API is out.** Its Creators API needs an approved Associates account and [10 qualifying sales in 30 days](https://affiliate-program.amazon.com/creatorsapi/docs/). We don't have those.
- **Recommendation:** a hand-picked catalog of about 60 real products (images, prices, categories), stored as JSON with plain retailer links. It's small, it's reliable, and it's what makes the picture match. Add affiliate tags later if an account gets approved.
- **Prices go stale,** so show the date checked.

## Photos in: Redfin or upload

- **Main path: upload or snap photos.** Current, and your actual party rooms.
- **Sample houses:** one click, no photos needed, so anyone can see it work. Must be images we have rights to.
- **Listing link: optional, later.** Redfin's terms and bot blocking are unverified, and listing photos belong to someone. Don't build the demo on it.

## Backend

| Option | For | Against |
|---|---|---|
| **Convex (recommended)** | Live progress while the trailer renders, file storage, background jobs, and we know it well | None serious for this |
| Supabase | Familiar to many | More to wire up for live job progress |
| None, for the POC | Fastest for Gates 0-1 | Needed by the invite link |

Gates 0 and 1 use no backend: scripts and a static page. Add Convex at Gate 2.

## Limits we set

- **Guest names only, no faces.** Faked faces in horror scenes raise consent problems and look uncanny.
- **Original style, generated or licensed music.** No imitation of a specific film. The rules bar unlicensed music.
- **Scary, not graphic.** Invites go to people who didn't ask for them. Keep it dread, not gore.
- **House photos stay private** to the host and invited guests, with a way to delete them. An invite shows someone's home and date, so links are unguessable and the street address appears only after an RSVP.

## The gates

Each gate can kill or reshape the idea. No tests: we judge by looking.

**Gate 0: the trailer test. Does it look real?** No app. A script takes one house photo to a haunted image and a 10-second clip, across 2 or 3 models. Result is one sheet. **Fails if** the house changes shape, or the clip looks cheesy. Then the fallback is the flip plus an animated invite with no generated video.

**Gate 1: the flip.** Static page with the real before/after drag, then a set of images from 3 houses. **Fails if** it only works on one lucky house.

**Gate 2: the whole loop, for one host.** Photos to invite link, with a real guest's phone playing a real trailer. Render progress is visible and designed. Then we move to Kiro.

**Gate 3: Kiro does the real build.** See below.

## Moving to Kiro

The POC is built in Paseo. The rules need a working app that **uses Kiro,** and the write-up must truthfully explain how. Moving code over at the end doesn't meet that, so Kiro has to do substantial work.

**What Kiro builds after the move:** the product, as a spec-driven build from the POC's lessons: host flow, guest flow, RSVPs, shopping, polish.

**What to show in the write-up:**
- Specs: one per flow, in `.kiro/specs/`
- Steering: product rules and `eye-candy`
- Custom agents: `design-lead`, `designer`, `design-critic`
- Hooks: UI save counting, and more that earn their place
- MCP: for video, image or catalog tools
- Property-based testing: a good honest fit is the title-card renderer, where any guest name must fit (this is the one place testing would earn its keep, and it's in the write-up questions)
- Crew: fan out variants, if it proves useful

**Say plainly in the write-up:** the POC and the setup used Claude Code and Paseo.

## Calendar

| By | What |
|---|---|
| Nov 8 | Gate 0 verdict |
| Nov 10 | Gate 1. Design direction set |
| Nov 11 | Devpost Build Session, 10:00 AM PT |
| Nov 14 | Gate 2, whole loop. Move to Kiro |
| Nov 15-25 | Kiro builds the product |
| Nov 25 | Feature freeze. Live URL works for strangers |
| Nov 28 | Video picture lock. Thomas writes the script from a prep page |
| Dec 1 | Last call for free Kiro credits, 12:00 PM PT. Request them well before this |
| Dec 2 | Devpost page done, blog and social posts out |
| Dec 3 | Repo public, **submit a day early** |
| Dec 4 | Deadline, 2:00 PM PT |

## Risks

| Risk | Plan |
|---|---|
| Generated video looks fake | Gate 0, first. Fallback exists |
| Rendering takes minutes | Make the wait a designed moment; the flip appears first, the trailer later |
| Judges won't wait or won't upload | Pre-rendered sample house, instant |
| Cost abuse on a public link | Quotas, sample house by default |
| It's December when judges see it | It's Kiroween, so own it. Consider a one-click holiday party mode only if time allows |
| Weak Kiro story | Real spec-driven build, not a transfer |
| Picture doesn't match products | Catalog-first generation, "similar to" labels |

## Open questions

1. Which image and video models survive Gate 0?
2. Do we need sound in the trailer from the model, or add our own? Sound may matter more than picture.
3. Can one trailer template feel fresh, or do we need 2 or 3 styles?
4. What does the host do while it renders?
5. Is a real startup behind this credible for the Best Startup prize? It requires being a founder with a startup website.
6. Exterior only for the POC? Interiors multiply image costs and failure cases.
7. How much should the app itself be haunted, given Costume Contest judges the interface?
