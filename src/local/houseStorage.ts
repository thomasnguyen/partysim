// The user's own house never ships in the bundle: it enters through a JSON file
// picked in the browser and lives in localStorage from then on. Two slots: the imported draft
// (what "Reset to draft" returns to) and the current, corrected plan.
import { ConvexHttpClient } from 'convex/browser'
import { api } from '../../convex/_generated/api'
import { isHousePlan, type HousePlan } from '../layout/plan'

const KEY_PLAN = 'cth.house.plan'
const KEY_DRAFT = 'cth.house.draft'
const KEY_PARTY_ID = 'cth.party.id'

const read = (key: string): HousePlan | null => {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const v = JSON.parse(raw)
    return isHousePlan(v) ? v : null
  } catch {
    return null
  }
}

const write = (key: string, plan: HousePlan | null) => {
  try {
    if (plan) localStorage.setItem(key, JSON.stringify(plan))
    else localStorage.removeItem(key)
  } catch {
    /* private mode or quota: the session still works, it just will not survive a reload */
  }
}

export const loadSavedPlan = () => read(KEY_PLAN)
export const loadSavedDraft = () => read(KEY_DRAFT)
export const savePlan = (plan: HousePlan) => write(KEY_PLAN, plan)
export const saveDraft = (plan: HousePlan) => write(KEY_DRAFT, plan)
export const clearSavedHouse = () => {
  write(KEY_PLAN, null)
  write(KEY_DRAFT, null)
}

/** this browser's hosted party id, minted once when a Convex backend is configured (party/partyId.ts) */
export const loadPartyId = (): string | null => {
  try {
    return localStorage.getItem(KEY_PARTY_ID)
  } catch {
    return null
  }
}
export const savePartyId = (id: string) => {
  try {
    localStorage.setItem(KEY_PARTY_ID, id)
  } catch {
    /* private mode: the id lasts the session, a fresh one is minted next time */
  }
}

/** parse a picked/dropped JSON file into a plan, or explain why not */
export const parsePlanFile = async (file: File): Promise<{ plan: HousePlan } | { error: string }> => {
  try {
    const text = await file.text()
    const v = JSON.parse(text)
    if (!isHousePlan(v)) return { error: 'That file is not a house plan (expected version 1 with rooms, openings and site).' }
    return { plan: v }
  } catch {
    return { error: 'Could not read that file as JSON.' }
  }
}

/** download a plan as a JSON file the user owns */
export const downloadPlan = (plan: HousePlan, filename = 'my-house.plan.json') => {
  const blob = new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * The dev server (vite.config.ts) serves the owner's private draft at this URL from gitignored
 * docs/local; production has no such file. Returns null quietly in every other case.
 */
export const fetchLocalPlan = async (): Promise<HousePlan | null> => {
  // the dev server's plugin serves /__local; in production the request only costs a round trip before the house query
  if (!import.meta.env.DEV) return null
  try {
    const r = await fetch('/__local/house.plan.json', { cache: 'no-store' })
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return null
    const v = await r.json()
    return isHousePlan(v) ? v : null
  } catch {
    return null
  }
}

/** the owner's house from Convex (convex/homeHouse.ts), the default before a visitor loads their own; null without a backend */
export const fetchHomePlan = async (): Promise<HousePlan | null> => {
  const url = import.meta.env.VITE_CONVEX_URL as string | undefined
  if (!url) return null
  try {
    const v: unknown = await new ConvexHttpClient(url).query(api.homeHouse.get, {})
    return isHousePlan(v) ? v : null
  } catch {
    return null
  }
}
