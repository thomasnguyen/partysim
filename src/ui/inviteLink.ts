/*
 * The invite link: whose invite stage 3 shows, the link that carries the night to another device, and what the guest
 * page reads back out of it. The night rides in the link (date, start, the two headline events, the guest's first name).
 */
import { create } from 'zustand'
import { useToy } from '../state/store'
import { dateLine, eventsLine } from '../trailer/timeline'
import { firstOf } from './guestKit'
import { partyDb } from '../party/db'

interface InviteState {
  /** whose invite the preview shows: undefined = the first guest on the list, '' = anyone */
  to: string | undefined
  copied: boolean
  /** the last copy did not reach the clipboard (no permission, an insecure origin): the button says so instead of "copied" */
  failed: boolean
  /** the house at night, grabbed from the canvas when stage 3 opens */
  poster: string | null
  setTo: (to: string) => void
  /** the host's Where line: saved on this device, sent in the link as `wh`, shown only on the guest page */
  where: string
  setWhere: (where: string) => void
}
export const useInvite = create<InviteState>((set) => ({
  where: partyDb.pref('where') ?? '',
  setWhere: (s) => {
    const where = s.trim().slice(0, 80)
    partyDb.setPref('where', where)
    set({ where })
  },
  to: undefined,
  copied: false,
  failed: false,
  poster: null,
  setTo: (to) => set({ to, copied: false, failed: false }),
}))

const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

/** the preview's guest: the picked one, else the first on the list, else nobody ("You.") */
export const addresseeOf = (to: string | undefined, names: string[]) => (to === undefined ? firstOf(names[0] ?? '') : to)
export const useAddressee = () => {
  const to = useInvite((s) => s.to)
  const names = useToy((s) => s.party.guestNames)
  return addresseeOf(to, names)
}

/** origin + "/?invite=1", plus the night so another device shows the same party */
export const inviteLink = (to: string) => {
  const p = useToy.getState().party
  const q = new URLSearchParams({ invite: '1' })
  if (to) q.set('to', to)
  // a hosted party: the guest's phone reads the host's real house and night by this id (Requirement 7)
  if (partyDb.partyId !== 'local') q.set('p', partyDb.partyId)
  q.set('on', p.date)
  q.set('at', hhmm(p.startMin))
  const ev = eventsLine(p.events, p.startMin)
  if (ev) q.set('ev', ev)
  // last: the Where line rides in the link, so anyone holding the link can read it
  const wh = useInvite.getState().where
  if (wh) q.set('wh', wh)
  return `${location.origin}/?${q.toString()}`
}

/** the same invite for someone else: `href` with `to` set to `name`, every other parameter kept, `to` last (never a hash) */
export const linkForName = (href: string, name: string): string => {
  const url = new URL(href)
  url.searchParams.delete('to')
  url.searchParams.set('to', name)
  url.hash = ''
  return url.toString()
}

/** put text on the clipboard; false when the browser refused (no permission, an insecure origin, no clipboard at all) */
export const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

export const copyInvite = async () => {
  const link = inviteLink(addresseeOf(useInvite.getState().to, useToy.getState().party.guestNames))
  // only a write the browser confirmed says "copied"; a refused one points at the printed link for a long-press copy
  const ok = await copyText(link)
  useInvite.setState({ copied: ok, failed: !ok })
  window.setTimeout(() => useInvite.setState({ copied: false, failed: false }), 2600)
}

/** the invitation as a message for a chat: who, when, the two headline events, then their own link */
export const inviteMessage = (to: string): string => {
  const p = useToy.getState().party
  const events = eventsLine(p.events, p.startMin)
  return `${to ? `${to}, you're` : "You're"} invited. ${dateLine(p.date, p.startMin)}.${events ? ` ${events}.` : ''}\n${inviteLink(to)}`
}

/** one line per guest on the list, each with their own link: "Mabel: https://…" */
export const allInviteLinks = (): string =>
  useToy
    .getState()
    .party.guestNames.map((n) => `${firstOf(n)}: ${inviteLink(firstOf(n))}`)
    .join('\n')

/** at most `max` characters, cut at a space: a long name loses whole words from the end, never half a word */
const wholeWords = (s: string, max: number): string => {
  const t = s.trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max + 1).lastIndexOf(' ')
  return cut > 0 ? t.slice(0, cut).trimEnd() : t.slice(0, max)
}

/** what the guest page reads: the link's params first, else this device's party */
export const isGuestBoot = () => typeof location !== 'undefined' && new URLSearchParams(location.search).get('invite') === '1'
export const readLink = () => {
  const q = new URLSearchParams(location.search)
  const at = q.get('at')?.match(/^(\d{1,2}):(\d{2})$/)
  return {
    to: wholeWords(q.get('to') ?? '', 24),
    date: /^\d{4}-\d{2}-\d{2}$/.test(q.get('on') ?? '') ? q.get('on')! : undefined,
    startMin: at ? Number(at[1]) * 60 + Number(at[2]) : undefined,
    events: q.get('ev')?.slice(0, 90) ?? undefined,
    where: q.get('wh')?.trim().slice(0, 80) || undefined,
  }
}
