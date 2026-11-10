# Tasks

## 1. One set of lines
_Requirements: R1, R3_
- [x] `src/layout/ink.ts`: `inkLines`, `inkUnit`, `INK_STROKE`, `INK_DASH`, `INK_PAD`
- [x] `PlanLineArt` in `ui/Setup.tsx` draws from it

## 2. Hand over the sheet
_Requirements: R1, R5_
- [x] `state/planInk.ts`: `planInk`, `beginPlanInk`, `PlanMatch`, `InkTiming`
- [x] `sheetMatch()` in `ui/Setup.tsx`; the store subscription in `ui/Stages.tsx` (skipped under reduced motion and in the editor)

## 3. The cut in the scene
_Requirements: R1, R2, R4, R5_
- [x] `InkDriver` (priority -1) and `PlanInk` in `scene/PlanInk.tsx`, mounted in `Scene.tsx`
- [x] the sheet canvas, drawn after the post chain; the chalk in the lit scene; both programs linked on mount
- [x] `replayArrival` in `scene/arrival.ts`; crowd and placed toys join the replayed wave
- [x] camera mode `ink` in `CameraRig.tsx`; the trailer flight starts from the sheet (`OPENER_INK`)

## 4. Verify
_Requirements: R1 to R6_
- [x] `npm run check` passes with zero warnings; `npm run unused` reports nothing new
- [x] stage 1 sheet, first frame, overlay and measured offset on Corner Cottage, Long Bungalow and the imported house
- [x] held rise frames at 0.15, 0.4, 0.9, 1.6 s and the settled view on all three; a real-time clip of the cut
- [x] trailer opener held frames and a real-time clip; title, beats and ending unchanged
- [x] reduced motion lands on the night with no cut; first-load intro unchanged; phone 390x844 checked
