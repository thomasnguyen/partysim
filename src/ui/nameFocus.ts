// A one-shot handoff: the event library marks a new custom game, and the event editor focuses its name field once.

let pending: string | null = null

/** the library just created this event as a new game */
export const markNameFocus = (id: string) => {
  pending = id
}

/** true once for the marked event, then never again */
export const takeNameFocus = (id: string) => {
  if (pending !== id) return false
  pending = null
  return true
}
