/**
 * Bridge between the 3D scene and HTML pills. The scene projects each anchor's plan point to
 * screen every frame and moves the HUD element; pills live in the HUD, so clicks never reach the canvas.
 *
 * The four fixed tags below are always registered. Anything else (the photo pins) registers its own
 * anchor with registerAnchor() and removes it with the returned function.
 */
export interface Anchor {
  el: HTMLElement | null
  /** plan-space point; null = not shown */
  point: [number, number] | null
  /** world height above the ground at that point */
  height: number
  /** a moving anchor (a guest) rewrites `point` here each frame, before it is projected; false hides it */
  follow?: (a: Anchor) => boolean
  /** a tall pill that would cross `top` (CSS px) hangs below its point instead (projected at `height`, data-below on the
   *  element), and either way stays between `top` and `bottom` (px kept clear at each edge); `lift` is its tether.
   *  `stay` never hangs it below (it would cover what it is about): it is only held inside the band */
  flip?: { top: number; bottom: number; height: number; lift: number; stay?: boolean }
  /** hidden while its pill would stand under `cover` (the open Looks tray), instead of peeking out half covered at its edge */
  under?: boolean
  /** a pill with no band that the captions placed after it (the flip anchors) still stack clear of; the number is its
   *  tether, the px between its foot and its point (the event tag's --tag-lift in eventtag.css) */
  blocks?: number
}
/** the open Looks tray's box in CSS px (left, top, right, bottom), written by LooksTray.tsx; all 0 while the tray is shut */
export const cover = new Float32Array(4)
/** the Flow lens pill's box in CSS px (left, top, right, bottom), written by LensPill.tsx; all 0 while it is not shown */
export const lensBox = new Float32Array(4)
/** the hero block at top left (the pitch and the guide's line), set by Hud.tsx; the Flow sentence stands clear of its words */
export const heroBlock: { el: HTMLElement | null } = { el: null }
export const roomAnchor: Anchor = { el: null, point: null, height: 1.15 }
export const attractionAnchor: Anchor = { el: null, point: null, height: 2.75 }
/** the active or focused event's tag, over its spot */
export const eventAnchor: Anchor = { el: null, point: null, height: 1.6, blocks: 14 }
/** the crowd-flow insight's pill, over the worst jam */
export const insightAnchor: Anchor = { el: null, point: null, height: 1.4, flip: { top: 96, bottom: 120, height: 0.1, lift: 12, stay: true } }

const registry: Anchor[] = [roomAnchor, attractionAnchor, eventAnchor, insightAnchor]
/** every live anchor; AnchorFrame walks this each frame (an array, so the loop never allocates) */
export const anchors: readonly Anchor[] = registry

/** Add an anchor to the per-frame projection. Returns the function that takes it out again. */
export function registerAnchor(a: Anchor): () => void {
  if (!registry.includes(a)) registry.push(a)
  return () => {
    const i = registry.indexOf(a)
    if (i >= 0) registry.splice(i, 1)
  }
}
