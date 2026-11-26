// The one place the app's sound is wired: the first gesture unlocks the audio, one delegated pointerdown and click
// listener give every control its foley (a recorded button's press as the finger goes down, its release on the click), and one store subscription voices what changes in the house (a toy set down, a look
// landing, the stage turning, the flip). Components carry no sound code; a control that needs a different sound
// than its role suggests takes `data-sfx="tap|toggle|open|close|copy|cta|fix|dice|remove|none"`.
//
//   useSound(isGuestPage)   // once, in App

import { useEffect } from 'react'
import { useToy } from '../state/store'
import type { ToyState } from '../state/store'
import { audio, duckMusic, play } from './party'
import * as foley from './foley'
import { press } from './buttons'
import type { ButtonRole } from './buttons'

type Sfx = 'tap' | 'toggle' | 'open' | 'close' | 'copy' | 'cta' | 'fix' | 'dice' | 'remove' | 'rsvp' | 'none'
const SFX: ReadonlySet<string> = new Set<Sfx>(['tap', 'toggle', 'open', 'close', 'copy', 'cta', 'fix', 'dice', 'remove', 'rsvp', 'none'])

/**
 * Controls whose sound is not their role's. 'none' where the store voices the result instead (the stage turning,
 * the sheet sliding, a toy picked up, a look landing), so one press never sounds twice.
 */
const BY_TESTID: [RegExp, Sfx][] = [
  [/^sound-toggle$/, 'none'],
  [/^stage-(setup|plan|invite)$/, 'none'],
  [/^sky-flip$/, 'none'],
  [/^(rail-shop|shop-close)$/, 'none'],
  [/^toy-/, 'none'],
  [/^look-(?!clear$|applied$)/, 'none'],
  [/^event-at-(earlier|later|playhead)$/, 'none'],
  [/^invite-copy$/, 'copy'],
  [/^rsvp-(going|maybe|cant)$/, 'rsvp'],
  [/^preview-invite$/, 'cta'],
  [/^insight-action-/, 'fix'],
  [/^event-twist-roll$/, 'dice'],
  [/^(timeline-event-delete|room-clear|look-clear|editor-delete-room|editor-delete-opening|potluck-undo-\d+)$/, 'remove'],
]

const CONTROL = 'button, a[href], [role="button"], [role="radio"], [role="switch"], [role="tab"], [role="menuitem"], [role="option"], input[type="checkbox"], summary, [data-sfx]'

const sfxOf = (el: Element): Sfx => {
  const set = el.getAttribute('data-sfx')
  if (set && SFX.has(set)) return set as Sfx
  const id = el.getAttribute('data-testid')
  if (id) for (const [re, s] of BY_TESTID) if (re.test(id)) return s
  // an event chip opens its popover
  if (el.hasAttribute('data-popover-root')) return 'open'
  if (el.hasAttribute('aria-expanded')) return el.getAttribute('aria-expanded') === 'true' ? 'close' : 'open'
  if (el.hasAttribute('aria-pressed') || el.getAttribute('role') === 'switch' || (el instanceof HTMLInputElement && el.type === 'checkbox')) return 'toggle'
  return 'tap'
}

/** the state a switch is about to land in: read in the capture phase, before React flips it */
const willBeOn = (el: Element) => {
  if (el instanceof HTMLInputElement) return !el.checked
  const role = el.getAttribute('role')
  if (role === 'radio' || role === 'tab' || role === 'option') return true
  const on = el.getAttribute('aria-pressed') ?? el.getAttribute('aria-checked')
  return on !== 'true'
}

/** a timeline chip that moved under the pointer: its click is the drop, already voiced */
let draggedChip: Element | null = null

/** the control an event landed on, if it should sound at all */
const controlOf = (target: EventTarget | null) => {
  const el = target instanceof Element ? target.closest(CONTROL) : null
  // a region marked data-sfx="none" keeps its own counsel
  if (!el || el.closest('[data-sfx="none"]')) return null
  if (el.matches(':disabled, [aria-disabled="true"]')) return null
  return el
}

/** the recorded button a control's sound starts with; null where the store voices the result */
const buttonOf = (el: Element, sfx: Sfx): ButtonRole | null => {
  switch (sfx) {
    case 'none':
      return null
    case 'toggle':
      return willBeOn(el) ? 'toggleOn' : 'toggleOff'
    case 'copy':
    case 'tap':
    case 'open':
    case 'close':
    case 'cta':
    case 'fix':
    case 'dice':
    case 'remove':
    case 'rsvp':
      return sfx
    default: {
      const unhandled: never = sfx
      return unhandled
    }
  }
}

/** the control the pointer went down on, and whether its recorded press played: then its click plays only the release */
let pressed: { el: Element; ok: boolean } | null = null

const onPress = (ev: PointerEvent) => {
  pressed = null
  if (ev.button !== 0) return
  const el = controlOf(ev.target)
  if (!el) return
  const role = buttonOf(el, sfxOf(el))
  if (!role) return
  const p = { el, ok: false }
  pressed = p
  // the very first press waits for the audio to start; by then its click may have played the whole button itself
  play('press', (e) => {
    if (pressed === p) p.ok = press(e, role)
  })
}

const onClick = (ev: MouseEvent) => {
  const el = controlOf(ev.target)
  const was = pressed
  pressed = null
  if (!el) return
  if (el === draggedChip) {
    draggedChip = null
    return
  }
  const down = was?.el === el && was.ok
  const sfx = sfxOf(el)
  switch (sfx) {
    case 'none':
      return
    case 'tap':
      play('tap', (e) => foley.tap(e, 1, down))
      return
    case 'toggle': {
      const on = willBeOn(el)
      play('toggle', (e) => foley.toggle(e, on, down))
      return
    }
    case 'open':
      play('open', (e) => foley.open(e, down))
      return
    case 'close':
      play('close', (e) => foley.close(e, down))
      return
    case 'copy':
      play('copied', (e) => foley.copied(e, down))
      return
    case 'cta':
      play('cta', (e) => foley.cta(e, down))
      return
    case 'fix':
      // the fix replays the night from the top; its day comes back under the fix's own sound, not a second flip
      lastFlip = performance.now()
      play('fixLands', (e) => foley.fixLands(e, down))
      return
    case 'dice':
      play('dice', (e) => foley.dice(e, down))
      return
    case 'remove':
      play('remove', (e) => foley.remove(e, down))
      return
    case 'rsvp': {
      const id = el.getAttribute('data-testid') ?? ''
      const answer = id.endsWith('going') ? 'going' : id.endsWith('maybe') ? 'maybe' : 'cant'
      play('rsvp', (e) => foley.rsvp(e, answer, down))
      return
    }
    default: {
      const unhandled: never = sfx
      return unhandled
    }
  }
}

/** the first press anywhere starts the audio inside the gesture (browsers only allow it there); the sound button starts its own */
const unlock = (ev: Event) => {
  if (audio.muted) return
  if (ev.target instanceof Element && ev.target.closest('[data-testid="sound-toggle"]')) return
  if (ev instanceof KeyboardEvent && (ev.key === 'Escape' || ev.key === 'Tab' || ev.metaKey || ev.ctrlKey)) return
  void audio.start()
}

/** an event chip dragged along the timeline ticks once per snap step it crosses (it moves by its --x) */
const onPointerDown = (ev: PointerEvent) => {
  const chip = ev.target instanceof Element ? ev.target.closest('[data-testid^="timeline-event-"]') : null
  if (!(chip instanceof HTMLElement) || ev.button !== 0) return
  const x0 = chip.style.getPropertyValue('--x')
  let lastX = x0
  let lastTick = 0
  const watch = new MutationObserver(() => {
    const x = chip.style.getPropertyValue('--x')
    if (x === lastX) return
    lastX = x
    draggedChip = chip
    const now = performance.now()
    if (now - lastTick < 28) return
    lastTick = now
    const px = Number.parseFloat(x) || 0
    play('detent', (e) => foley.detent(e, Math.max(0, Math.min(360, px / 3))))
  })
  watch.observe(chip, { attributes: true, attributeFilter: ['style'] })
  const end = () => {
    watch.disconnect()
    window.removeEventListener('pointerup', end, true)
    window.removeEventListener('pointercancel', end, true)
    // a drag's click arrives right after pointerup; a plain press keeps its sound
    window.setTimeout(() => {
      if (draggedChip === chip) draggedChip = null
    }, 60)
  }
  window.addEventListener('pointerup', end, true)
  window.addEventListener('pointercancel', end, true)
}

// ── what the house does, voiced from the store ─────────────────────────────────────────────────

/** each kind of decor toy keeps its own size of knock */
const pitchOf = (kind: string) => {
  let h = 0
  for (let i = 0; i < kind.length; i++) h = (h * 31 + kind.charCodeAt(i)) >>> 0
  return 0.8 + (h % 1000) / 1000 * 0.45
}

const STAGE_INDEX: Record<ToyState['stage'], number> = { setup: 0, plan: 1, invite: 2 }
/** a haunt step this big in one update is the flip (a stage turning, a restart, a long seek), not the clock drifting */
const FLIP_STEP = 0.35
const FLIP_GAP_MS = 1200

let lastFlip = 0
let lookUntil = 0
let cinematicEnded = 0

const onStore = (s: ToyState, p: ToyState) => {
  const reduced = s.reducedMotion
  if (s.cinematic !== p.cinematic && !s.cinematic) cinematicEnded = performance.now()
  if (s.stage !== p.stage) play('stage', (e) => foley.stage(e, STAGE_INDEX[s.stage], reduced))
  if (s.shopOpen !== p.shopOpen) play('sheet', (e) => foley.sheet(e, s.shopOpen))
  if (s.activeProp !== p.activeProp && s.activeProp) play('pickup', foley.pickup)

  // a look lands as one cascade (the toys it swaps out go quietly); a single toy as one knock; toys taken away as a pop
  if (s.lookId !== p.lookId && s.lookId) {
    lookUntil = performance.now() + 600
    play('lookLands', foley.lookLands)
  } else if (s.props !== p.props && performance.now() > lookUntil) {
    if (s.props.length === p.props.length + 1 && s.lastPlacedId !== p.lastPlacedId) {
      const kind = s.props[s.props.length - 1]?.kind ?? ''
      play('place', (e) => foley.place(e, pitchOf(kind)))
    } else if (s.props.length < p.props.length && s.lookId === p.lookId && !s.editing) play('remove', foley.remove)
  }

  // the reaper put down after a drag
  if (p.party.dragging && !s.party.dragging) play('placeHeavy', foley.placeHeavy)

  // an event dropped somewhere new on the night lands like a ticket on the table; a new one too
  if (s.party.events !== p.party.events) {
    const n = s.party.events.length
    const m = p.party.events.length
    if (n === m + 1) play('place', (e) => foley.place(e, 1.35))
    else if (n === m) {
      const was = new Map(p.party.events.map((ev) => [ev.id, ev.at]))
      const moved = s.party.events.some((ev) => was.has(ev.id) && was.get(ev.id) !== ev.at)
      if (moved) play('place', (e) => foley.place(e, 1.25))
    }
  }

  // the flip: day to haunted night (or back) in one step
  const dh = s.haunt - p.haunt
  const now = performance.now()
  if (Math.abs(dh) >= FLIP_STEP && !s.cinematic && !p.cinematic && now - cinematicEnded > 1500 && now - lastFlip > FLIP_GAP_MS) {
    lastFlip = now
    play('flip', (e) => {
      foley.flip(e, dh > 0, reduced)
      duckMusic(5, 2.2)
    })
  }
}

/** install the whole sound layer; returns its teardown */
const install = (guest: boolean) => {
  audio.setGuest(guest)
  const opts = { capture: true, passive: true }
  for (const t of ['pointerdown', 'keydown', 'touchend'] as const) document.addEventListener(t, unlock, opts)
  document.addEventListener('click', onClick, true)
  document.addEventListener('pointerdown', onPress, opts)
  document.addEventListener('pointerdown', onPointerDown, true)
  const unsub = guest ? () => {} : useToy.subscribe(onStore)
  return () => {
    for (const t of ['pointerdown', 'keydown', 'touchend'] as const) document.removeEventListener(t, unlock, opts)
    document.removeEventListener('click', onClick, true)
    document.removeEventListener('pointerdown', onPress, opts)
    document.removeEventListener('pointerdown', onPointerDown, true)
    unsub()
  }
}

/** mount once at the top of the app */
export function useSound(guest: boolean) {
  useEffect(() => install(guest), [guest])
}
