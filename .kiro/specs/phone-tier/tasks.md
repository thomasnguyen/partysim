# Phone Tier Tasks

## Task 1: Baseline measurement

**Goal**: Capture current phone-tier performance before changes.

**Steps**:
1. Run the probe script at 390×844, 20 guests
2. Save the numbers as baseline in `docs/local/evidence/phone-tier-baseline.md`
3. Capture screenshot at 390×844

**Verification**: Baseline numbers captured.

**Commit**: "perf(phone-tier): capture baseline at 390×844, 20 guests"

---

## Task 2: Implement phone tier DPR and shadow settings

**Goal**: Cap DPR at 1.5 and disable shadows for phone viewport.

**Files**:
- `src/App.tsx`
- `src/scene/Lighting.tsx`

**Changes**:
1. Import `matches` and `PHONE` from `src/ui/media.ts` in App.tsx
2. Compute `const phone = matches(PHONE)` at module level
3. Change `dpr={[1, 2]}` to `dpr={phone ? [1, 1.5] : [1, 2]}`
4. Pass `shadows={!phone}` prop to Canvas (not the `shadows` prop on Canvas itself, but we need to pass it through context or a prop)
5. In Lighting.tsx, read the phone/shadows setting and conditionally set `castShadow` on the key light

Wait - the Canvas `shadows` prop enables the shadow map generation. If we set `shadows={false}` on the Canvas, it disables the entire shadow system. Let's check if that's the right approach.

Actually, looking at R3F docs, the `shadows` prop on Canvas enables shadow map generation. Setting it to `false` disables shadows entirely. This is the cleanest approach.

**Revised changes**:
1. Import `matches` and `PHONE` from `src/ui/media.ts` in App.tsx
2. Compute `const PHONE_TIER = matches(PHONE)` at module level
3. Change `shadows` to `shadows={!PHONE_TIER}`
4. Change `dpr={[1, 2]}` to `dpr={PHONE_TIER ? [1, 1.5] : [1, 2]}`

**Verification**: `npm run check` passes.

**Commit**: "feat(phone-tier): cap DPR at 1.5 and disable shadows on phone"

---

## Task 3: After measurement and documentation

**Goal**: Measure the optimized phone-tier performance.

**Steps**:
1. Run the probe script at 390×844, 20 guests
2. Compare with baseline
3. Save the numbers in `docs/local/evidence/phone-tier-result.md`
4. Capture screenshot at 390×844

**Verification**: After numbers show improvement, renderMs under 6, frame ms under 33.

**Commit**: "perf(phone-tier): record after measurements"

---

## Task 4: Update roadmap status

**Goal**: Mark the roadmap item as in review.

**Steps**:
1. Update `.kiro/roadmap/roadmap.md` Phase 6 phone-tier row from `ready` to `in review`
2. Add acceptance evidence path

**Verification**: Roadmap shows `in review`.

**Commit**: "chore(roadmap): phone-tier in review"
