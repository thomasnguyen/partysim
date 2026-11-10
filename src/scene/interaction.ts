// Pointer state read per-frame. Kept out of React so hovering never re-renders the scene.
export const interaction = {
  hoverRoomId: null as string | null,
  /** world position of the pointer on the hovered floor */
  x: 0,
  z: 0,
}
