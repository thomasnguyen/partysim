// The plan-ink match cut: where stage 1's sheet sat on screen when the host left it for the night, so the scene can
// open on the same lines at the same place and raise the walls out of them. Written by the stage stepper (ui), read
// by the scene (scene/PlanInk.tsx, the camera rig). A plain object, like simFrame: nothing re-renders on it.

/** a moment of the cut, in seconds */
export interface InkTiming {
  /** the exact match holds this long before anything moves */
  hold: number
  /** the paper fades over this, from the end of the hold */
  paper: number
  /** the camera's way from the sheet to the night view, from the end of the hold */
  fly: number
}

export interface PlanMatch {
  /** canvas px per plan metre: the sheet's scale */
  scale: number
  /** where plan (0, 0) sat, in px from the canvas's top-left */
  x: number
  y: number
  /** the paper, in px from the canvas's top-left, and its corner radius */
  sheet: { x: number; y: number; w: number; h: number; r: number }
  timing: InkTiming
}

export const planInk = {
  /** bumps on every cut; the scene starts one when it sees a take it has not played */
  take: 0,
  match: null as PlanMatch | null,
}

/** stage 1 handed over: the scene opens on this sheet */
export function beginPlanInk(match: PlanMatch) {
  planInk.match = match
  planInk.take++
}
