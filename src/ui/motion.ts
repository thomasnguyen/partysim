/*
 * JS copies of the motion tokens in src/index.css (:root, --ease-* and --dur-*), for the Web Animations API and
 * timers, which cannot read a CSS variable. Change one, change both. CSS should keep using the variables.
 */
export const EASE_GLIDE = 'cubic-bezier(0.16, 1, 0.3, 1)'
/** --ease-snap: climax beats only */
export const EASE_SNAP = 'cubic-bezier(0.34, 1.56, 0.64, 1)'
/** --dur-base */
export const DUR_BASE = 220
/** --dur-instant */
export const DUR_INSTANT = 120
/** --dur-arrive */
export const DUR_ARRIVE = 360
/** --dur-stage */
export const DUR_STAGE = 500
/** --dur-hero */
export const DUR_HERO = 900
