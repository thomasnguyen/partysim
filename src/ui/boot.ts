// The loader painted by index.html (the doorway, the wordmark, one line): what it says, and how it leaves.
// main.tsx writes the line as boot progresses; the scene's 'hauntplan:scene-ready' takes it down as the house rises:
// the veil and the line fade, and the brand flies into the HUD's wordmark corner and lands on it.
import { REDUCED } from './media'
import { DUR_INSTANT, DUR_STAGE, EASE_GLIDE } from './motion'

/** the loader can never stick: if the scene never reports ready, it leaves on its own */
const FALLBACK_MS = 7000
/** the brand and the line come up only after this long (index.html's .boot__stack delay); a faster load never saw them */
const SHOW_AFTER_MS = 400

const el = () => (typeof document === 'undefined' ? null : document.getElementById('boot'))

/** say what is happening now; the new words fade in over the old */
export function bootLine(text: string) {
  const line = document.getElementById('boot-line')
  if (!line || line.textContent === text) return
  line.replaceChildren(Object.assign(document.createElement('span'), { textContent: text }))
}

let leaving = false
/** take the loader down over the rising ground and remove it */
function bootDone() {
  const boot = el()
  if (!boot || leaving) return
  leaving = true
  // a fast load: the words never came up, so there is nothing to fly; the veil goes and the house is simply there
  if (performance.now() < SHOW_AFTER_MS) return boot.remove()
  const brand = boot.querySelector<HTMLElement>('.boot__brand')
  const door = boot.querySelector<HTMLElement>('.boot__door')
  // the HUD's wordmark (the guest page has none): the brand's landing spot
  const target = document.querySelector<HTMLElement>('.wordmark__mark')
  const reduced = matchMedia(REDUCED).matches
  boot.classList.add('out')
  if (brand && door && target && !reduced) {
    // a real trajectory: the brand scales from the loader's door onto the HUD's mark (the door is the brand's
    // top-left corner, so one transform carries the words along), then fades out over the settled wordmark
    const from = door.getBoundingClientRect()
    const to = target.getBoundingClientRect()
    const k = to.width / from.width
    brand.style.transformOrigin = '0 0'
    brand.animate([{ transform: 'none' }, { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${k})` }], { duration: DUR_STAGE, easing: EASE_GLIDE, fill: 'forwards' })
    brand.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DUR_INSTANT, delay: DUR_STAGE - 40, easing: EASE_GLIDE, fill: 'forwards' })
  } else if (brand) {
    brand.style.opacity = '0'
  }
  window.setTimeout(() => boot.remove(), reduced ? 0 : DUR_STAGE + DUR_INSTANT + 40)
}

/** arm the hand-off: the scene's ready event, or the fallback timer, whichever comes first */
export function armBoot() {
  if (!el()) return
  if (window.__sceneReady) return bootDone()
  window.addEventListener('hauntplan:scene-ready', bootDone, { once: true })
  window.setTimeout(bootDone, FALLBACK_MS)
}
