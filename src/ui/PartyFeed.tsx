// The party feed: the guests say how their night is going in paper speech bubbles, under a bat below the Vibe pill. Each post is a
// real beat from the sim's story log (World.story) in the guest's own voice; the most interesting beat wins each slot,
// and a guest who just posted waits their turn. A complaint carries how many other guests share that gripe right now.
// One voice at a time: a post stands a few seconds and fades on its own, then waits behind the bat; point at the feed
// (or tab into it) to read the last few back. Tap a post to open that guest's card; tap the bat to mute the feed (kept
// on this device). Polls the world at 4 Hz.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useToy } from '../state/store'
import { useInspect } from '../state/inspect'
import { simFrame, slotOf } from '../sim/host'
import { clockLabel } from '../sim/clock'
import { variantForName } from '../sim/names'
import { COSTUMES, type World } from '../sim/types'
import { partyDb } from '../party/db'
import { toneOf } from './guestStory'
import { gripeOf, interest, postOf } from './feedWords'
import { firstOf } from './guestKit'
import batPng from '../assets/icons/bat.webp'
import witchPng from '../assets/icons/guest-witch.webp'
import pumpkinPng from '../assets/icons/guest-pumpkin.webp'
import ghostPng from '../assets/icons/guest-ghost.webp'
import vampirePng from '../assets/icons/guest-vampire.webp'
import skeletonPng from '../assets/icons/guest-skeleton.webp'
import catPng from '../assets/icons/guest-cat.webp'
import { cssVars } from './cssVars'
import { REDUCED, matches } from './media'
import { DUR_ARRIVE, EASE_GLIDE } from './motion'
import { exposeDev } from '../dev'
import './feed.css'

/** the guest a post comes from, one toy bust per row of COSTUMES */
const FACES = [witchPng, pumpkinPng, ghostPng, vampirePng, skeletonPng, catPng]

/** posts speaking at once: one voice */
const SHOWN = 1
/** posts kept behind the bat to read back */
const KEEP = 4
/** real seconds between posts at least: longer than a post's life, so the corner falls quiet between voices */
const GAP = 12
/** real seconds a post stays while the party plays (it holds while paused, and while the host reads the feed) */
const LIFE = 7
/** the read-back folds this long after the pointer leaves (ms): crossing the gap under the bat does not shut it */
const SHUT_MS = 320
/** party minutes after which a beat is old news and never posted */
const STALE = 4

interface Candidate {
  k: number
  t: number
  id: number
  kind: number
  arg: number
  score: number
}
interface Post {
  /** the bubble's list key: feed.count when it was posted, unique for the page (a story log index repeats once the house changes) */
  k: number
  id: number
  name: string
  variant: number
  at: string
  text: string
  tone: 'up' | 'down' | ''
  /** other guests with the same gripe when it was posted; 0 hides the count */
  agree: number
  age: number
  leaving: boolean
  /** it has had its say and waits behind the bat: drawn only while the host reads the feed back */
  past: boolean
  /** old news (another night, or a jump ahead): gone for good once its exit has played */
  old: boolean
}

/** the feed lives outside React so a remount (a stage round trip) keeps its place in the log */
const feed = {
  world: null as World | null,
  minute: 0,
  cursor: 0,
  since: GAP,
  lastKind: -1,
  /** the last few posters, newest first */
  recent: [] as number[],
  /** posts made per beat kind, so a kind's phrasings take turns */
  said: new Uint16Array(16),
  pending: [] as Candidate[],
  posts: [] as Post[],
  /** posts made since the page loaded: the bat flaps on each */
  count: 0,
  /** the host is reading the feed back: nothing ages out from under the pointer */
  reading: false,
}

/** every post steps out and stays out: the night they were about is not the one on screen */
function clear() {
  for (const p of feed.posts) {
    p.leaving = true
    p.old = true
  }
}

function reset(w: World) {
  feed.world = w
  // start a few beats back so a paused or freshly opened night has something to say
  feed.cursor = Math.max(0, w.story.written - 80)
  feed.since = GAP
  feed.lastKind = -1
  feed.recent.length = 0
  feed.said.fill(0)
  feed.pending.length = 0
  clear()
}

function post(w: World, c: Candidate) {
  const { party } = useToy.getState()
  const i = slotOf(w, c.id)
  const name = firstOf(w.nameOfId(c.id))
  const label = (k: number) => w.storyLabel(k)
  const nameOf = (id: number) => firstOf(w.nameOfId(id))
  const pick = feed.said[c.kind]++
  const g = gripeOf(c.kind, c.arg)
  let agree = 0
  if (g) for (let j = 0; j < w.guests.count; j++) if (j !== i && w.guests.gripe[j] === g) agree++
  feed.posts.unshift({
    k: feed.count,
    id: c.id,
    name,
    variant: i >= 0 ? w.guests.variant[i] : variantForName(name),
    at: clockLabel(c.t, party.startMin),
    text: postOf(c.kind, c.arg, pick, label, nameOf),
    tone: toneOf(c.kind, c.arg),
    agree: agree >= 2 ? agree : 0,
    age: 0,
    leaving: false,
    past: false,
    old: false,
  })
  feed.lastKind = c.kind
  feed.recent.unshift(c.id)
  feed.recent.length = Math.min(feed.recent.length, 4)
  feed.count++
  // the voice before it steps out (while the feed is being read back, it simply joins the ones behind the bat)
  for (const p of feed.posts.filter((p) => !p.leaving && !p.past).slice(SHOWN)) {
    if (feed.reading) p.past = true
    else p.leaving = true
  }
}

/** one poll: read new beats, maybe post the best, age the posts. Returns whether anything on screen changed. */
function tick(dt: number): boolean {
  const w = simFrame.world
  if (!w) return false
  let changed = false
  if (w !== feed.world || w.minute < feed.minute - 0.5) {
    reset(w)
    changed = true
  } else if (w.minute > feed.minute + STALE && feed.posts.some((p) => !p.leaving)) {
    // a jump forward (a seek, a replay): every post is old news, and the freshest beat may post at once
    clear()
    feed.since = GAP
    changed = true
  }
  feed.minute = w.minute
  const { playing, seeking } = useToy.getState().party
  const log = w.story
  for (let k = Math.max(feed.cursor, log.written - log.cap); k < log.written; k++) {
    const j = k % log.cap
    const score = interest(log.kind[j], log.arg[j])
    if (score > 0 && log.t[j] >= w.minute - STALE) feed.pending.push({ k, t: log.t[j], id: log.id[j], kind: log.kind[j], arg: log.arg[j], score })
  }
  feed.cursor = log.written
  feed.pending = feed.pending.filter((c) => c.t >= w.minute - STALE)

  feed.since += dt
  // never mid-seek: the world is still on its way to the minute the host asked for
  if (feed.since >= GAP && feed.pending.length && !seeking) {
    // the best beat wins; a repeat of the last post's kind, or a guest seen in the last few posts, makes way for someone new
    let best = 0
    let bestScore = -Infinity
    feed.pending.forEach((c, n) => {
      const s = c.score - (c.kind === feed.lastKind ? 3 : 0) - (feed.recent.includes(c.id) ? 4 : 0) + n * 1e-4
      if (s > bestScore) {
        bestScore = s
        best = n
      }
    })
    post(w, feed.pending[best])
    feed.pending.splice(best, 1)
    // keep the queue short and fresh: the strongest dozen
    feed.pending.sort((a, b) => b.score - a.score || b.k - a.k).length = Math.min(feed.pending.length, 12)
    feed.since = 0
    changed = true
  }

  for (const p of feed.posts) {
    if (playing && !feed.reading) p.age += dt
    if (!p.leaving && !p.past && p.age > LIFE) {
      p.leaving = true
      changed = true
    }
  }
  return changed
}

exposeDev('__feed', feed)

export function PartyFeed() {
  const live = useToy((s) => s.phase === 'live' && !s.cinematic)
  const [muted, setMuted] = useState(() => partyDb.pref('feed') === 'off')
  const [, render] = useState(0)
  const [reading, setReading] = useState(false)
  const shut = useRef(0)
  const read = (on: boolean) => {
    window.clearTimeout(shut.current)
    if (on) {
      feed.reading = true
      setReading(true)
    } else
      shut.current = window.setTimeout(() => {
        feed.reading = false
        setReading(false)
      }, SHUT_MS)
  }
  useEffect(
    () => () => {
      window.clearTimeout(shut.current)
      feed.reading = false
    },
    [],
  )

  useEffect(() => {
    if (!live || muted) return
    let last = performance.now()
    const id = window.setInterval(() => {
      const now = performance.now()
      const dt = Math.min(1, (now - last) / 1000)
      last = now
      if (tick(dt)) render((n) => n + 1)
    }, 250)
    return () => window.clearInterval(id)
  }, [live, muted])

  // a post that stepped out leaves the DOM once its exit has played
  const leaving = feed.posts.some((p) => p.leaving)
  useEffect(() => {
    if (!leaving) return
    const t = window.setTimeout(() => {
      // old news goes; a post that has had its say waits behind the bat with the last few
      feed.posts = feed.posts.filter((p) => !(p.leaving && p.old)).slice(0, KEEP)
      for (const p of feed.posts) {
        if (!p.leaving) continue
        p.leaving = false
        p.past = true
      }
      render((n) => n + 1)
    }, DUR_ARRIVE)
    return () => window.clearTimeout(t)
  })

  // FLIP: when a post lands on top (or one leaves), the others glide to their new place instead of jumping
  const listRef = useRef<HTMLOListElement>(null)
  const tops = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    const items = listRef.current?.children
    if (!items) return
    const next = new Map<string, number>()
    for (const el of items) {
      const li = el as HTMLElement
      const k = li.dataset.k ?? ''
      const top = li.offsetTop
      next.set(k, top)
      const was = tops.current.get(k)
      if (was !== undefined && was !== top && !matches(REDUCED)) li.animate([{ translate: `0 ${was - top}px` }, { translate: '0 0' }], { duration: DUR_ARRIVE, easing: EASE_GLIDE })
    }
    tops.current = next
  })

  if (!live) return null

  // the one voice, and behind it, while the host reads, the last few
  const shown = feed.posts.filter((p) => reading || !p.past)

  const toggle = () => {
    const next = !muted
    partyDb.setPref('feed', next ? 'off' : 'on')
    if (next) feed.posts = []
    else feed.world = null
    setMuted(next)
  }

  return (
    <section
      className={`feed${muted ? ' muted' : ''}${reading ? ' reading' : ''}`}
      aria-label="Party feed"
      data-testid="party-feed"
      onPointerEnter={() => read(true)}
      onPointerLeave={() => read(false)}
      onFocus={() => read(true)}
      onBlur={() => read(false)}
    >
      <button
        type="button"
        className="feed__bat"
        onClick={toggle}
        aria-pressed={!muted}
        title={muted ? 'Party feed is off. Turn it on' : 'Party feed: what the guests are saying. Point here to read back, tap to mute'}
        data-testid="party-feed-toggle"
      >
        {/* keyed by the post count: the bat hops once each time a post lands */}
        <img key={feed.count} className={`feed__batimg${feed.count ? ' go' : ''}`} src={batPng} alt="" draggable={false} />
        <span className="feed__label">{muted ? 'Feed off' : 'Party feed'}</span>
      </button>
      {!muted && (
        <ol className="feed__list" ref={listRef}>
          {shown.map((p, n) => (
            <li key={p.k} data-k={p.k} className={`feed__post${p.leaving ? ' leaving' : ''}${p.past ? ' past' : ''}${p.tone ? ` ${p.tone}` : ''}`} style={cssVars({ '--n': n })}>
              <button type="button" onClick={() => useInspect.getState().open(p.id)} data-testid="feed-post" title={`Open ${p.name}'s night`}>
                <span className="feed__bubble">
                  <b className="feed__name">{p.name}</b>
                  <span className="feed__text">{p.text}</span>
                  {p.agree > 0 && (
                    <span className="feed__agree" title="Other guests with the same complaint right now">
                      +{p.agree} feel the same
                    </span>
                  )}
                </span>
                <span className="feed__who">
                  <img className="feed__face" src={FACES[p.variant % FACES.length]} alt={COSTUMES[p.variant]?.name ?? ''} draggable={false} />
                  <time>{p.at}</time>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
