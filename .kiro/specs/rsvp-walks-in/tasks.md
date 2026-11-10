# Tasks: Your RSVP walks into the house

- [x] 1. Hear the reply
  - `PartyDb.loaded` (optional; Convex answers from its cache); baseline on first load; queue new or changed Going
    replies, skipping anything older than ten minutes.
  - _Requirements: 1.1 to 1.4_
- [x] 2. Carry the look
  - `ReplyDoc.look`; `useReply` writes the device's picked costume for its own name.
  - _Requirements: 2.2_
- [x] 3. The walker
  - `routeOf` with sampled ground; crowd pawns instanced per costume, faces, contact shadows; the name flag sprite;
    queue spacing and three slots; trailer hold; reduced motion; host only.
  - _Requirements: 2.1, 2.3 to 2.8, 3.2, 3.3_
- [x] 4. Two browsers
  - `docs/local/evidence/rsvp-walks-in/accept.mjs`: a laptop context and a phone context on one dev server, a fresh
    party on Convex dev; tap Going, poll the host's probe, shoot the tap, the path and the door. Repeated on the
    local record with two pages in one context.
  - _Requirements: 1.5_
- [x] 5. Replay and frame
  - Same seed, restart and seek to 9:30 pm, guest buffers hashed with and without three walkers: identical.
    `?perf`: 465 calls idle, 481 to 483 with three walkers; renderMs 1.25 to 1.34.
  - _Requirements: 3.1 to 3.3_
- [x] 6. `npm run check` with zero warnings; commit.
