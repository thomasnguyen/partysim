# Design: winner photo on stage

## What shows today

- Winner guest hops with a name tag (text) and optional photo billboard above it (Crowd.tsx lines 444-470)
- Event stage shows the pumpkin ring and light under the contest gathering (EventStage.tsx)
- Contest leader in store: `{ name, costume, photo? }` from `party/contest.ts`

## What changes

**EventStage.tsx**: Add a photo plane above the ring, visible only when:
1. The shown event is the costume contest (preset `costume`)
2. The contest is live (shownEvent.live is true)
3. The party's `contestLeader` has a `.photo` URL

**Implementation**:

1. **State ref** in EventStage: `{ photoUrl: string | null, photoTex: THREE.Texture | null }`
2. **Photo plane**: one `PlaneGeometry` (1:1 aspect), `MeshBasicMaterial` with the photo texture, transparent, double-sided
3. **Position**: centered on the ring, elevated 1.5 m above ground, facing the camera's typical angle
4. **Load**: when `contestLeader.photo` changes and the contest is live, use `THREE.TextureLoader` to load the URL, dispose the old texture
5. **Render order**: after the ring (renderOrder 2), so it draws on top
6. **No setState in useFrame**: all texture work in refs, material opacity driven by existing `vis` fade

## Motion

- Photo fades in with the ring's existing fade (`--dur-stage` / `IN_S = 0.36s` eased)
- No separate animation; the photo's material opacity tracks `mat.opacity`
- Reduced motion: still shows (opacity animation only, no transform)

## Fallbacks

- No photo: nothing renders on the stage (ring only)
- Load fails: log a warning, keep ring visible, no photo
- No backend/storage: data URLs still work locally

## Files changed

- `src/scene/EventStage.tsx`: photo plane, texture loading, disposal

## Perf

- One texture load per winner change (not per frame)
- One plane geometry, one material (created once, disposed on unmount)
- No new lights or post effects
