# Roadmap

The ordered work toward `north_star.md`. Phases run in order; inside a phase, items run top to bottom. The next
item for an autonomous session is the first `ready` item in the first unfinished phase; `running` and `blocked`
items are skipped. Statuses: `idea` · `specified` · `ready` · `running` · `blocked` · `in review` · `done`.
Agents may move an item forward as far as `in review`; only the owner marks `done`. Updated 2026-11-10.

## Phase 1 · The guest loop is real

The host's party and the guests' replies live in one hosted record, so a reply on a phone reaches the host.

| Item | Status | Spec | Acceptance |
|---|---|---|---|
| Convex adapter behind `PartyDb`; party id in every link; seed once per party | `in review` | `shared-party-record` tasks 2–6 | Two browsers, one party id: an RSVP on one appears on the other without a reload |
| Host's house, night and decor travel to the guest and survive a reload | `in review` | `shared-party-record` tasks 7–8 | Reload the host tab: events, date, guests, budget, props and look are back; the guest's phone shows the host's house |
| Contest photos in Convex storage | `in review` | `shared-party-record` task 6.3 | A photo entered on a phone shows on the host's Pulse |
| Two-browser check on the dev deployment, recorded | `in review` | `shared-party-record` task 8 | A recording under `docs/local/evidence/` of phone to laptop |

## Phase 2 · A live URL

| Item | Status | Spec | Acceptance |
|---|---|---|---|
| Convex production deployment and host environment | `in review` | `convex-prod-deploy` | `VITE_CONVEX_URL` points at prod in the host's env; `npx convex deploy` from CI or by hand |
| Static host (Cloudflare Pages, Netlify before it) serving `dist/`, no private files | `in review` | `convex-prod-deploy` | A stranger's first load is the owner's real floor plan in The Night stage at sunset; `/__local/*` returns no private data |
| Stranger's first minute: which house boots, what to tap first, where the invite is | `in review` | `stranger-first-minute` | A first-time viewer reaches "Preview my invite" without help, at 1440x900 and 390x844 |

## Phase 3 · The invite says the guest's name

| Item | Status | Spec | Acceptance |
|---|---|---|---|
| Guest-name title card in the trailer, on screen and in the MP4, any name fits | `in review` | `invite-title-cards` | "MABEL. SATURDAY THE 31ST." lands in both renderers; a 14-letter name does not clip |

## Phase 4 · The payoffs

| Item | Status | Spec | Acceptance |
|---|---|---|---|
| The costume winner's photo appears on the stage at the end of the contest | `in review` | `winner-photo` | At 10:55 pm the winner's photo is on the event stage in the 3D yard, not only their name |
| The decision beat: a jam, the one-tap fix, replay the same seed, before and after number on screen | `in review` | `decision-beat` | One uninterrupted take shows the number fall after the fix on the same seed |
| Trailer audio: a low hit under the date card, a riser into the scare | `in review` | `trailer-audio` | The exported MP4 carries both cues in sync with the cards |
| Scavenger hunt "Lights out": hunters walk the rooms so the glow sticks read indoors | `in review` | none (small sim change: `huntPoint` in `sim/world.ts`) | During the twist, at least a third of the attending guests are inside the house |

## Phase 5 · Wow moments

The owner's picks of 2026-11-09 from a four-model brainstorm (the merge and the raw answers are in
`docs/local/overnight/wow-shortlist.md` and `wow-plan.html`). Each is one spec, with a still or a clip under
`docs/local/evidence/` as its proof. All stay illustrative and honest: no second storey, no new
shadow light, no per-guest allocation, no number the sim cannot back.

| Item | Status | Spec | Acceptance |
|---|---|---|---|
| The picture is the shopping list: hover a shop line and its props pulse gold with price tags; click a prop and its line scrolls into view | `in review` | `shop-picture-link` | Hover "Jack-o'-lanterns x6" and all six pumpkins lift and glow; click one pumpkin and the shop sheet opens on its line |
| Three trailer beats: one lightning frame on the scare beat, a bat flock across the date card, a lights-out ending driven by departures with one porch light left on | `in review` | `trailer-beats` | All three show on screen and in the exported MP4; windows go dark as their guests go home, not on a timer |
| Your RSVP walks into the house: a Going tap on the phone adds one clay figure in the chosen costume walking up the path under a name flag on the host's screen (fallback: one porch candle per yes) | `in review` | `rsvp-walks-in` | Two browsers: tap Going on the phone, the figure enters on the laptop within a second, without a reload |
| The music: the bar becomes movable (a second one allowed), a `dj` event preset with a booth, a speaker yard prop with a reach ring, guests inside the ring bob on the beat | `in review` | `music-dj` | Drag the speaker, replay the same seed, more guests join the dance floor; the bar line shortens with a second bar; every caption says "illustrative"; no dB figure anywhere |
| Plan ink becomes the house: a match cut from the confirmed plan to the same geometry at night, as the stage 1 to 2 transition and the trailer's opener | `in review` | `plan-ink` | Walls rise out of the plan's lines with no visible offset on both sample houses and an imported plan |
| Room close-up: tap a room tag and the camera punches in, the rest of the house dims, the room's furniture, props and guests read at toy scale; tap again to come back | `in review` | `room-closeup` | Every room in both samples has a framed close-up at 1440x900; the frame budget holds while in close |
| Path fog on cue: the fog machine's roll advances up the front path toward the door at a chosen time | `in review` | `path-fog` | At the cue the fog reaches the doorstep within 10 party minutes and reads in a still from the street |
| Pumpkin eyes: on the trailer's scare beat every step pumpkin's eyes snap to the camera for one beat | `in review` | `pumpkin-eyes` | Visible in the MP4 at 1440x900 without a punch-in |
| Arrival wave: a headlight sweep across the facade and fence, one car stopping at the gate, a group walking up the path with phone lights | `in review` | `arrival-wave` | One uninterrupted take from the street at 8 pm; no new light rig, the headlight pool is painted |

## Phase 6 · Fit and finish

| Item | Status | Spec | Acceptance |
|---|---|---|---|
| Phone tier on a real device: fewer effects, lower DPR, 30 fps acceptable | `in review` | `phone-tier` | The perf probe at 390x844 reports under 16 ms render on the phone tier (emulated: 1.04 ms render, 213 calls, 77k tris at 20 guests; evidence: `docs/local/evidence/phone-tier-results.md`) |
| Public build has no story that needs the owner's private photos | `done` | none yet | Photo pins and previews hide or use sample media when `/__local/*` is absent |
| README rewrite for the public repo | `done` | none yet | README matches `docs/FEATURES.md` and the live URL |

## Phase 7 · The four moments, finished

| Item | Status | Spec | Acceptance |
|---|---|---|---|
| The flip on a tap: the sky in stage 2's pill flips the same house between daylight and haunted night, room by room, while the party carries on | `in review` | `sky-flip` | One take at 1440x900 from the street: tap the sun, the rooms catch one by one; tap the moon, day comes back; the party clock never moves (evidence: `docs/local/evidence/sky-flip/`) |
| The DJ set in the trailer: when the night has a DJ set, the trailer's night beat shows the packed dance floor round the booth | `in review` | `dj-in-trailer` | With a DJ set on the night, the dance floor and the booth read in the trailer at 1440x900, on screen and in the saved MP4; a night without one plays the trailer exactly as before |
| The lights-out hunt fills the house from the start: hunters head indoors as the twist begins | `in review` | `hunt-indoors` | During the lights-out twist at least a third of attending guests are inside the house within its first 3 party minutes, on the owner's house and both samples; nights without the hunt replay unchanged |
| A slow phone sees the house sooner: the first load ships less script before the house rises | `in review` | `slow-phone-load` | On emulated 3G the loader gives way to the owner's house at least 30% sooner than today's ~8.7 s, with nothing missing once it is up (not met: 8.74 s to 7.89 s on emulated 3G, 10%; the rest is ~3 MB of PNG textures and icons, see docs/local/evidence/slow-phone-load/REPORT.md) |
| Reduced motion holds still everywhere: the flip, the DJ set, RSVP walk-ins and the trailer beats respect it | `in review` | `reduced-motion` | With reduced motion on, every new moment is filmed and none moves the camera, hops or flashes; each still reads what it shows |

## Phase 8 · The invite as an event

Built by Kiro (Haiku 5.5) from its own specs; checked by eye before review.

| Item | Status | Spec | Acceptance |
|---|---|---|---|
| The invite is a door you enter: the guest's phone opens on the house's own front door at night with their name; one tap swings it open and the trailer starts | `in review` | `door-enter` | At 390x844 on `/?invite=1&to=Mabel` the first screen is the front door with "Mabel" on it; one tap opens it and the trailer plays with sound unlocked; reduced motion cuts instead of swinging |
| Crown moment: at the costume winner's highest hop, the confetti hangs, the camera arcs and the crowd raises cups in a ripple, then the night resumes | `in review` | `crown-moment` | At the contest's end on the owner's house, one take at 1440x900 shows the hang, the arc and the ripple in under 4 s; reduced motion holds a still instead; the same seed replays the same night |
| Movie poster: a 9:16 one-sheet of the house small under a huge moon, the guest's name as billing and the night's events as credits | `in review` | `movie-poster` | "Save poster" in stage 3 downloads a 1080x1920 PNG of the owner's house at night with the guest's name and the events legible at phone size; no real person's face or address on it |

## Phase 9 · A co-host

| Item | Status | Spec | Acceptance |
|---|---|---|---|
| Ask Jack: a jack-o'-lantern co-host at the rail's foot answers questions about the night from the rehearsal and does the one thing he suggests in a tap; Decor and Yard become one tray | `in review` | `cohost-jack` | At 1440x900 the nudge names the night's jam; tapping it opens Jack, his reply and card, and the button changes the night (Done); with the backend off he still answers the three starters; no Jack on a phone or during the trailer |

## Phase 4 · The real party

The next Halloween party is the first real test of PartySim. The rows live in `p3.md` (briefs in `p3/`), in order of
need: record the invite, keep the setup, start clean, predict the night, compare it, share the recap.

| Item | Status | Spec | Acceptance |
|---|---|---|---|
| The invite records when each guest opened and answered, and the host reads a "the invite" card in stage 3 | `ready` | `invite-timing` | Stage 3 shows opened, answered (going / maybe / can't), changed their mind, the median time to answer, potluck claims, poll votes and wall posts, all from the party record; old records without timestamps still load |
| The guest list survives a reload; the rest of the night's setup is checked to survive too | `in review` | none (`p3/guest-list-kept`) | Reload and the same names are in `setup-guest-names`; the drinks tables, food, speaker and events are still in the house |
| One tap clears the invented demo guests before the real invites go out | `in review` | none (`p3/clear-demo-guests`) | Replies reads "0 going" and the guest page's Bring list holds only the host's slots |
| A "Check on the night" card of the simulation's predictions for this house, printable beside the run of show | `in review` | none (`p3/night-check-card`) | Three predictions with a time each and an "illustrative" caption; the printed sheet has a blank "What happened" column |
| After the party the host writes what really happened against each prediction | `in review` | none (`p3/night-notes`) | A note per prediction survives a reload and is kept on this device only |
| A post-party recap the host can copy: the invite numbers and the predictions against the night | `idea` | none (`p3/party-recap-share`) | "Copy recap" says "Copied" only when the clipboard write landed; the text has no guest names |
| On the night the host ticks who arrived | `in review` | none (`p3/door-list`) | "2 of 5 here" under the Going list, kept across a reload |

## Done

- Three-stage host flow; plan editor; two sample houses.
- 50-guest seeded simulation with moods, gripes, emotes, events, Vibe and the one-tap insight.
- Decor toys, looks, catalog with real prices, budget, photo previews.
- In-engine trailer with title cards, exported as MP4 with audio.
- Guest page: RSVP, potluck, polls, contest, wall, game sign-ups.
- Games with rules, Halloween twists and supplies; twists that change the house while the game is live.
- The 2026-11-08 redesign pass: trailer grade, HUD chrome, timeline, guest poster, drafting-sheet setup, shop
  flights, night atmosphere, generated clay-toy icons.
