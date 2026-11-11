// The loader painted by index.html (the little house, the name, one line): what it says, and how it leaves.
// main.tsx writes the line as boot progresses; the scene's 'hauntplan:scene-ready' takes it down as the house rises.
// The host's exit: the veil opens from the lantern, and the lantern, "Party" and "sim" fly onto the
// HUD's wordmark (its mark and its two lines) and land with one squash. A guest has no wordmark and does not wait.
import { REDUCED } from './media'
import { isGuestBoot } from './inviteLink'
import { DUR_BASE, DUR_INSTANT, DUR_STAGE, EASE_GLIDE, EASE_SNAP } from './motion'

/** the loader can never stick: if the scene never reports ready, it leaves on its own */
const FALLBACK_MS = 7000
/** the entrance's closing beats (index.html): the host's loader hands off only once these have played, by ~1.25 s */
const ENTRANCE = '.boot__title *, .boot__line, .boot__pose'
/** "sim" leaves this long after "Party", and both a little after the lantern */
const LINE_STAGGER_MS = 40
/** the house's lights take this long to come on (index.html's boot-on); the brand leaves as they finish */
const LIGHT_MS = 480

const el = () => (typeof document === 'undefined' ? null : document.getElementById('boot'))

/** say what is happening now; the new words fade in over the old */
export function bootLine(text: string) {
  const line = document.getElementById('boot-line')
  if (!line || line.textContent === text) return
  line.replaceChildren(Object.assign(document.createElement('span'), { textContent: text }))
}

/** fly `from` onto `to` (top-left anchored, centres matched vertically) at scale k */
function fly(from: HTMLElement, to: HTMLElement, k: number, delay: number) {
  const a = from.getBoundingClientRect()
  const b = to.getBoundingClientRect()
  const dy = b.top + b.height / 2 - (a.top + (a.height * k) / 2)
  from.style.transformOrigin = '0 0'
  const frames = [{ transform: 'none' }, { transform: `translate(${b.left - a.left}px, ${dy}px) scale(${k})` }]
  return from.animate(frames, { duration: DUR_STAGE, delay, easing: EASE_GLIDE, fill: 'forwards' }).finished
}

let leaving = false
/** take the loader down over the rising house and remove it */
function bootDone() {
  const boot = el()
  if (!boot || leaving) return
  leaving = true
  const stack = boot.querySelector<HTMLElement>('.boot__stack')
  const lantern = boot.querySelector<HTMLElement>('.boot__mark')
  // the veil's hole opens from the lantern (index.html reads --lx/--ly)
  if (lantern) {
    const r = lantern.getBoundingClientRect()
    boot.style.setProperty('--lx', `${r.left + r.width / 2}px`)
    boot.style.setProperty('--ly', `${r.top + r.height / 2}px`)
  }
  boot.classList.add('out')
  if (matchMedia(REDUCED).matches || !stack) return void window.setTimeout(() => boot.remove(), DUR_BASE + 40)
  // the HUD's wordmark (the guest page has none): the brand's landing spot
  const mark = document.querySelector<HTMLElement>('.wordmark__mark')
  const lines = document.querySelectorAll<HTMLElement>('.wordmark__text > span')
  const flyer = boot.querySelector<HTMLElement>('.boot__fly')
  const halves = boot.querySelectorAll<HTMLElement>('.boot__half')
  const pose = boot.querySelector<HTMLElement>('.boot__pose')
  if (!mark || !flyer || !pose || lines.length !== 2 || halves.length !== 2) {
    // no corner to fly to: the lantern and the words fade as the veil opens
    const fades = [...boot.querySelectorAll('.boot__mark, .boot__title')].map((e) => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DUR_STAGE * 0.6, easing: EASE_GLIDE, fill: 'forwards' }).finished)
    void Promise.all(fades).catch(() => undefined).then(() => window.setTimeout(() => boot.remove(), DUR_BASE))
    return
  }
  const size = (e: Element) => parseFloat(getComputedStyle(e).fontSize)
  const flights = [
    fly(flyer, mark, mark.getBoundingClientRect().width / flyer.getBoundingClientRect().width, 0),
    ...[...halves].map((h, i) => fly(h, lines[i], size(lines[i]) / size(h), (i + 1.5) * LINE_STAGGER_MS)),
    // the one snap beat: the lantern lands on its corner with a squash
    pose.animate([{ transform: 'none' }, { transform: 'scale(1.08, .92)', offset: 0.4 }, { transform: 'none' }], { duration: DUR_BASE + 40, delay: DUR_STAGE - 80, easing: EASE_SNAP }).finished,
  ]
  // landed: the HUD's wordmark shows under the brand (src/index.css hides it until .landed), which lets go over it
  void Promise.all(flights)
    .then(() => {
      boot.classList.add('landed')
      return stack.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DUR_INSTANT, fill: 'forwards' }).finished
    })
    .catch(() => undefined)
    .then(() => boot.remove())
}

/** arm the hand-off: the scene's ready event, or the fallback timer, whichever comes first. A host's loader holds until
 *  its entrance has played; a guest's does not. Either way the house's lights come on first: that is the ready signal. */
export function armBoot() {
  const boot = el()
  if (!boot) return
  // ready: the lights come on (after the scene's start-up work, so the ramp is never starved of frames), then it leaves
  const light = () => {
    if (leaving || boot.classList.contains('lit')) return
    boot.classList.add('lit')
    window.setTimeout(bootDone, matchMedia(REDUCED).matches ? 0 : LIGHT_MS - DUR_INSTANT)
  }
  const done = () => {
    if (isGuestBoot()) return light()
    // the entrance's own animations say when it is over (no clock to drift from the CSS); the loops never finish, so skip them
    const entrance = [...boot.querySelectorAll(ENTRANCE)].flatMap((e) => e.getAnimations()).filter((a) => a.effect?.getTiming().iterations !== Infinity)
    void Promise.all(entrance.map((a) => a.finished)).catch(() => undefined).then(light)
  }
  if (window.__sceneReady) return done()
  window.addEventListener('hauntplan:scene-ready', done, { once: true })
  window.setTimeout(light, FALLBACK_MS)
}
