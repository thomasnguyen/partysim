// Picking a guest and the rings on the ground under them: an invisible hit capsule per guest (click opens the guest
// card, hover names them), a pumpkin ring under the guest whose card is open, and the mood lens (every guest on a disc
// of their mood's colour while the Vibe readout is open). Reads simFrame.world.guests; no React state per guest.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { groundY } from '../sim/elevation'
import { simFrame, slotOf } from '../sim/host'
import { GRIPE, MAX_GUESTS, MOOD_GRUMPY, MOOD_HAPPY } from '../sim/types'
import { useToy } from '../state/store'
import { useInspect, type Lens } from '../state/inspect'
import { damp } from './env'

/** the hit capsule: fatter than the pawn, so a guest a few pixels wide is still easy to click */
const HIT_R = 0.42
const HIT_H = 1.75
/** mood lens and selection rings, world metres */
const LENS_IN = 0.2
const LENS_OUT = 0.42
const SEL_IN = 0.46
const SEL_OUT = 0.6
/** a narrowed lens also hangs a pin over each of its guests' heads, never smaller than PIN_MIN_PX on screen */
const PIN_H = 0.34
const PIN_Y = 2.05
const PIN_MIN_PX = 19

/** the mood colours from DESIGN.md: gold happy, peach okay, lavender grumpy (never red) */
const HAPPY = new THREE.Color('#ffc93f')
const OKAY = new THREE.Color('#ffe3cf')
/** --moon, one step deeper: the night's bloom washes the pale token to white on the lawn */
const GRUMPY = new THREE.Color('#7b55f2')
const SELECTED = new THREE.Color('#ff8a3d')
const HOVER = new THREE.Color('#ffe3cf')

/** a lens as numbers for the frame loop: 0 every guest by mood, 1 one mood band (0 okay, 1 happy, 2 grumpy), 2 one gripe byte */
const LENS_MODE: Record<Lens, [number, number]> = {
  all: [0, 0],
  okay: [1, 0],
  happy: [1, 1],
  grumpy: [1, 2],
  thirsty: [2, GRIPE.thirsty],
  crowded: [2, GRIPE.crowded],
  bored: [2, GRIPE.bored],
  loud: [2, GRIPE.loud],
  hungry: [2, GRIPE.hungry],
}

const m4 = new THREE.Matrix4()
const pos = new THREE.Vector3()
const scl = new THREE.Vector3()
const flatQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))
const unitQ = new THREE.Quaternion()
const col = new THREE.Color()

export function GuestPick() {
  const layout = useToy((s) => s.layout)
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const viewH = useThree((s) => s.size.height)
  const hitRef = useRef<THREE.InstancedMesh>(null)
  const lensRef = useRef<THREE.InstancedMesh>(null)
  const pinRef = useRef<THREE.InstancedMesh>(null)
  const selRef = useRef<THREE.Group>(null)
  const hovRef = useRef<THREE.Mesh>(null)
  const st = useRef({ lens: 0, mode: 0, want: 0, sel: 0, selId: -1, picked: false, pulse: 0 })

  const parts = useMemo(() => {
    const hit = new THREE.CylinderGeometry(HIT_R, HIT_R, HIT_H, 8)
    hit.translate(0, HIT_H / 2, 0)
    const lens = new THREE.RingGeometry(LENS_IN, LENS_OUT, 28)
    const sel = new THREE.RingGeometry(SEL_IN, SEL_OUT, 40)
    const lensMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, toneMapped: false })
    const selMat = new THREE.MeshBasicMaterial({ color: SELECTED, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })
    // a faint copy through the walls, so a guest behind the house is still marked
    const xrayMat = new THREE.MeshBasicMaterial({ color: SELECTED, transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false })
    const hovMat = new THREE.MeshBasicMaterial({ color: HOVER, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false })
    const pin = new THREE.ConeGeometry(PIN_H * 0.4, PIN_H, 6)
    pin.rotateX(Math.PI)
    const pinMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false })
    return { hit, lens, sel, pin, lensMat, selMat, xrayMat, hovMat, pinMat }
  }, [])

  // instanceColor must exist before the first draw, and the hit mesh's bounds cover the whole site (instances move)
  useEffect(() => {
    for (const mesh of [lensRef.current, pinRef.current]) {
      if (!mesh) continue
      for (let i = 0; i < MAX_GUESTS; i++) mesh.setColorAt(i, OKAY)
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    const hit = hitRef.current
    if (hit) hit.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200)
  }, [])

  // a click on the canvas that did not land on a guest closes the card (a guest's own click sets `picked` first)
  useEffect(() => {
    const el = gl.domElement
    const click = () => {
      if (st.current.picked) st.current.picked = false
      else if (useInspect.getState().id !== null) useInspect.getState().open(null)
    }
    el.addEventListener('click', click)
    return () => el.removeEventListener('click', click)
  }, [gl])

  useFrame((_, dt) => {
    const w = simFrame.world
    const hit = hitRef.current
    const lens = lensRef.current
    const sel = selRef.current
    const hov = hovRef.current
    const pin = pinRef.current
    if (!w || !hit || !lens || !sel || !hov || !pin) return
    const s = useToy.getState()
    const ins = useInspect.getState()
    const g = w.guests
    const a = simFrame.alpha
    const hx = layout.width / 2
    const hz = layout.depth / 2
    const pickable = s.phase === 'live' && s.stage === 'plan' && !s.cinematic && !s.editing && !s.activeProp && !s.party.dragging
    const reduced = s.reducedMotion

    st.current.lens = damp(st.current.lens, ins.lens && pickable ? 1 : 0, 10, dt)
    const lensOn = st.current.lens > 0.01
    if (ins.lens) {
      st.current.mode = LENS_MODE[ins.lens][0]
      st.current.want = LENS_MODE[ins.lens][1]
    }
    const mode = st.current.mode
    const want = st.current.want
    // a narrowed lens rings its guests a little larger, breathing, so a handful reads across the yard
    const focus = mode === 0 ? 1 : 1.18 + (reduced ? 0 : 0.07 * Math.sin(st.current.pulse * 4.2))
    const ortho = camera as THREE.OrthographicCamera
    const worldPerPx = (ortho.top - ortho.bottom || viewH) / ((ortho.zoom || 1) * Math.max(1, viewH))
    const pinK = Math.max(1, (PIN_MIN_PX * worldPerPx) / PIN_H) * st.current.lens
    const bob = reduced ? 0 : Math.sin(st.current.pulse * 3.1) * 0.08
    const selSlot = pickable ? slotOf(w, ins.id) : -1
    const hovSlot = pickable && ins.hover !== ins.id ? slotOf(w, ins.hover) : -1
    st.current.sel = damp(st.current.sel, selSlot >= 0 ? 1 : 0, 12, dt)
    if (ins.id !== st.current.selId) {
      st.current.selId = ins.id ?? -1
      st.current.pulse = 0
    }
    st.current.pulse += dt

    let n = 0
    for (let i = 0; i < g.count; i++) {
      const x = g.px[i] + (g.x[i] - g.px[i]) * a
      const y = g.py[i] + (g.y[i] - g.py[i]) * a
      const gy = groundY(layout, x, y)
      if (pickable) {
        pos.set(x - hx, gy, y - hz)
        m4.compose(pos, unitQ, scl.set(1, 1, 1))
        hit.setMatrixAt(i, m4)
      }
      const m = g.mood[i]
      const bandI = m >= MOOD_HAPPY ? 1 : m < MOOD_GRUMPY ? 2 : 0
      if (lensOn && (mode === 0 || (mode === 1 ? bandI === want : g.gripe[i] === want))) {
        col.copy(mode === 2 ? GRUMPY : bandI === 1 ? HAPPY : bandI === 2 ? GRUMPY : OKAY)
        pos.set(x - hx, gy + 0.025, y - hz)
        // the lens grows out from each guest's feet as it opens
        const k = (0.55 + 0.45 * st.current.lens) * focus
        m4.compose(pos, flatQ, scl.set(k, k, k))
        lens.setMatrixAt(n, m4)
        lens.setColorAt(n, col)
        if (mode !== 0) {
          pos.set(x - hx, gy + PIN_Y + bob + PIN_H * (pinK - 1) * 0.5, y - hz)
          m4.compose(pos, unitQ, scl.set(pinK, pinK, pinK))
          pin.setMatrixAt(n, m4)
          pin.setColorAt(n, col)
        }
        n++
      }
      if (i === hovSlot) {
        hov.position.set(x - hx, gy + 0.03, y - hz)
        hov.scale.setScalar(0.85)
      }
      if (i === selSlot) {
        // the selected guest's ring lands with a small overshoot, then breathes
        const t = st.current.pulse
        const land = reduced ? 1 : t < 0.36 ? 0.6 + 0.4 * Math.sin((t / 0.36) * Math.PI * 0.62) / Math.sin(Math.PI * 0.62) : 1
        const breathe = reduced ? 1 : 1 + 0.06 * Math.sin(t * 3.2)
        sel.position.set(x - hx, gy + 0.03, y - hz)
        sel.scale.setScalar(land * breathe)
      }
    }
    hit.count = pickable ? g.count : 0
    hit.instanceMatrix.needsUpdate = true
    lens.count = n
    lens.instanceMatrix.needsUpdate = true
    if (lens.instanceColor) lens.instanceColor.needsUpdate = true
    parts.lensMat.opacity = (mode === 0 ? 0.78 : 0.95) * st.current.lens
    lens.visible = lensOn
    pin.count = mode !== 0 ? n : 0
    pin.instanceMatrix.needsUpdate = true
    if (pin.instanceColor) pin.instanceColor.needsUpdate = true
    parts.pinMat.opacity = 0.95 * st.current.lens
    pin.visible = lensOn && mode !== 0 && n > 0
    parts.selMat.opacity = 0.95 * st.current.sel
    parts.xrayMat.opacity = 0.32 * st.current.sel
    sel.visible = st.current.sel > 0.01 && selSlot >= 0
    hov.visible = hovSlot >= 0
  })

  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    const w = simFrame.world
    if (!w || e.instanceId === undefined || e.instanceId >= w.guests.count) return
    const id = w.guests.id[e.instanceId]
    if (useInspect.getState().hover !== id) useInspect.getState().setHover(id)
    document.body.style.cursor = 'pointer'
  }
  const out = () => {
    if (useInspect.getState().hover !== null) useInspect.getState().setHover(null)
    document.body.style.cursor = ''
  }
  const click = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 5) return
    e.stopPropagation()
    const w = simFrame.world
    if (!w || e.instanceId === undefined || e.instanceId >= w.guests.count) return
    st.current.picked = true
    const id = w.guests.id[e.instanceId]
    const ins = useInspect.getState()
    const s = useToy.getState()
    s.selectRoom(null)
    s.selectAttraction(false)
    s.selectEvent(null)
    ins.open(ins.id === id ? null : id)
  }

  return (
    <>
      <instancedMesh
        ref={hitRef}
        args={[parts.hit, undefined, MAX_GUESTS]}
        visible={false}
        frustumCulled={false}
        onPointerMove={over}
        onPointerOut={out}
        onClick={click}
      />
      <instancedMesh ref={lensRef} args={[parts.lens, parts.lensMat, MAX_GUESTS]} frustumCulled={false} renderOrder={3} raycast={() => null} />
      <instancedMesh ref={pinRef} args={[parts.pin, parts.pinMat, MAX_GUESTS]} frustumCulled={false} renderOrder={7} raycast={() => null} visible={false} />
      <mesh ref={hovRef} geometry={parts.sel} material={parts.hovMat} quaternion={flatQ} renderOrder={3} raycast={() => null} visible={false} />
      <group ref={selRef} visible={false}>
        <mesh geometry={parts.sel} material={parts.selMat} quaternion={flatQ} renderOrder={3} raycast={() => null} />
        <mesh geometry={parts.sel} material={parts.xrayMat} quaternion={flatQ} renderOrder={7} raycast={() => null} />
      </group>
    </>
  )
}
