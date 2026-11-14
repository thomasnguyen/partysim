// Push a room back, or put it back: the room's centre pieces slide to its south wall (layout/pushBack.ts) and the
// night replays on the same seed, counting who talked in the room by the minute the host was at.
import { roomCenter } from '../layout/derive'
import { isPushed } from '../layout/pushBack'
import { replaySameSeed } from './sameSeed'
import { useToy } from './store'

/** push `roomId` back if it stands as built, else put it back */
export function togglePushBack(roomId: string): void {
  const { layout, arrangement, setArrangement } = useToy.getState()
  const room = layout.rooms.find((r) => r.id === roomId)
  if (!room) return
  const pushed = isPushed(layout, roomId)
  const rest = (arrangement.pushedBack ?? []).filter((id) => id !== roomId)
  const pushedBack = pushed ? rest : [...rest, roomId]
  replaySameSeed(() => setArrangement({ ...arrangement, pushedBack }), (w) => w.talkedIn(roomId), {
    label: 'talked in here by',
    at: roomCenter(room),
    lowerIsBetter: false,
  })
}
