// Yard decorations, generated from planDecor(layout). Draw-call budget per family:
//   static pieces (graves, dead tree, hay, corn, couches, tables, posts, cords, car, mailbox, cat, fire pit): 1
//   string-light bulbs + their halos: 2   ·  lanterns: 1   ·  gate jack-o'-lanterns: 2   ·  fire flames + embers: 2
//   light pools: 1   ·  bats: 1   ·  moon haze: 1   ·  cobwebs: 1
// Everything animated runs off env.time in shaders or a handful of instance matrices; reduced motion freezes it.
// The party tables and the fire pit are their own meshes (one each, plus the pit's flames, embers and glow), so the
// host can carry them (./yardDrag) and a move rebuilds only the decor that changed, not the whole yard.
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { painted } from '../materials'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Layout, Table } from '../../layout/types'
import { courtAt, drivewayOf, fenceRect, gatesOf, isCoveredPatio, isSidePassage, tablesOf, toWorld } from '../../layout/derive'
import { PLINTH_MARGIN } from '../../sim/elevation'
import { useToy } from '../../state/store'
import { arrivalClock, popScale, useArrival, WAVE } from '../arrival'
import { batGeometry } from '../Atmosphere'
import { clamp01, env, lerp, smoothstep, trailerFx, twistFx } from '../env'
import { propMats, pumpkinBody, pumpkinFace, pumpkinStem } from '../props/shared'
import { fileTexture, glowTexture } from '../textures'
import { firePitOf, planDecor, type DecorPlan, type P2, type Placed } from '../../shop/decorPlan'
import { foodPropsOf } from '../../sim/places'
import { canStand, moveTable, PIT_CLEAR, TABLE_CLEAR, type Movable } from '../../state/tableActions'
import { newCarry, newRingFade, poseCarried, poseRing, ringGeo, ringMaterial, useGroundDrag, type Carry, type RingFade } from '../yardDrag'
import * as kit from './kit'
import bulbGlowUrl from '../../assets/textures/bulb-glow.png'
import emberUrl from '../../assets/textures/ember.png'
import cobwebUrl from '../../assets/textures/cobweb.webp'
import moonHazeUrl from '../../assets/textures/moon-haze.webp'
import { FLOOR_Y, YARD_Y } from '../../layout/heights'
import { hash01 } from '../../sim/rng'

/* ---------------- shared uniforms: one write per frame drives every glowing family ---------------- */

const U = {
  uTime: { value: 0 },
  /** night factor for lights, 0..1 */
  uOn: { value: 0 },
  /** metres travelled by the evening light chase from the gate; -1 = not started */
  uChase: { value: -1 },
  /** 1 while the chase front is still moving, fades after */
  uRun: { value: 0 },
  uFreeze: { value: 0 },
}

const BULB_GLSL = /* glsl */ `
  uniform float uTime; uniform float uOn; uniform float uChase; uniform float uRun; uniform float uFreeze;
  attribute float aChain; attribute float aPhase; attribute vec3 aCol;
  float bulbLevel() {
    float tw = 1.0 - 0.28 * (0.5 + 0.5 * sin(uTime * (1.1 + aPhase * 1.9) + aPhase * 37.0)) * (1.0 - uFreeze);
    float passed = smoothstep(aChain - 0.3, aChain + 0.5, uChase);
    float front = exp(-pow((uChase - aChain) * 0.9, 2.0)) * uRun;
    return (mix(0.42, 1.0, passed) + front * 1.8) * tw * uOn;
  }
`

const bulbMat = new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: /* glsl */ `
    ${BULB_GLSL}
    varying vec3 vCol;
    void main() {
      float l = bulbLevel();
      vec3 day = vec3(0.86, 0.74, 0.55);
      vCol = day * (1.0 - uOn * 0.75) + aCol * l * 3.2;
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vCol;
    void main() { gl_FragColor = vec4(vCol, 1.0); }`,
})

const haloMat = new THREE.ShaderMaterial({
  uniforms: { ...U, uMap: { value: null as THREE.Texture | null } },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    ${BULB_GLSL}
    attribute float aSize;
    varying vec3 vCol; varying vec2 vUv;
    void main() {
      vUv = uv;
      vCol = aCol * bulbLevel() * 0.9;
      vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      c.xy += position.xy * aSize;
      gl_Position = projectionMatrix * c;
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap; varying vec3 vCol; varying vec2 vUv;
    void main() { float a = texture2D(uMap, vUv).a; gl_FragColor = vec4(vCol * a, a); }`,
})

/** the decor statics' material, shared by the arriving car so it takes the same night tint */
export const decorMat = painted(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, flatShading: true, emissive: '#2c2a58', emissiveIntensity: 0 }))

/** lanterns: dark iron with glass that glows from a per-vertex mask, flickering per instance */
const lanternMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0, flatShading: true })
const lanternGlow = { value: 0.3 }
lanternMat.onBeforeCompile = (s) => {
  s.uniforms.uGlow = lanternGlow
  s.uniforms.uTime = U.uTime
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;\nuniform float uTime;')
    .replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvGlow = aGlow * (0.86 + 0.14 * sin(uTime * 8.3 + float(gl_InstanceID) * 2.1) * sin(uTime * 3.1 + float(gl_InstanceID)));',
    )
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vGlow;\nuniform float uGlow;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow * uGlow;')
}
lanternMat.customProgramCacheKey = () => 'lantern-glow'

const pumpkinMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0, emissive: '#b5430a', emissiveIntensity: 0 })

const flameMat = new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: /* glsl */ `
    uniform float uTime; uniform float uOn; uniform float uFreeze;
    attribute float aPhase; varying float vH; varying float vB;
    void main() {
      vec3 p = position;
      float t = uTime * (1.0 - uFreeze);
      float k = clamp(p.y / 0.55, 0.0, 1.0);
      p.xz *= 1.0 + 0.18 * sin(t * 11.0 + aPhase * 6.0) * k;
      p.y *= 1.0 + 0.22 * sin(t * 7.3 + aPhase * 4.0);
      p.x += sin(t * 5.0 + aPhase * 3.0) * 0.05 * k;
      vH = k; vB = mix(0.95, 1.7, uOn);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying float vH; varying float vB;
    void main() { gl_FragColor = vec4(mix(vec3(1.0, 0.66, 0.22), vec3(0.95, 0.26, 0.05), vH) * vB, 1.0); }`,
})

const emberMat = new THREE.ShaderMaterial({
  uniforms: { ...U, uMap: { value: null as THREE.Texture | null }, uPx: { value: 60 } },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform float uTime; uniform float uOn; uniform float uPx; uniform float uFreeze;
    attribute float aSeed; varying float vA;
    void main() {
      float t = fract((uTime * (1.0 - uFreeze) + 7.0) * (0.2 + 0.14 * fract(aSeed * 7.31)) + aSeed);
      vec3 p = position;
      float ang = aSeed * 40.0 + t * 5.0;
      p.x += sin(ang) * (0.06 + 0.4 * t);
      p.z += cos(ang * 0.8) * (0.06 + 0.4 * t);
      p.y += 0.22 + t * 2.3;
      vA = (1.0 - t) * smoothstep(0.0, 0.1, t) * mix(0.35, 1.0, uOn);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = uPx * (0.55 + 0.45 * (1.0 - t));
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap; varying float vA;
    void main() { float a = texture2D(uMap, gl_PointCoord).a * vA; gl_FragColor = vec4(vec3(1.0, 0.45, 0.12) * 1.7 * a, a); }`,
})

const poolMat = new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
/** the glow under a piece that moves on its own (the fire pit, a round table's lantern): poolMat in one colour */
const pitPoolMat = poolMat.clone()
pitPoolMat.color.set('#ff7a2a')
const lampPoolMat = poolMat.clone()
lampPoolMat.color.set('#ffa24a')
const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
const batMat = new THREE.MeshBasicMaterial({ color: '#160c1e', side: THREE.DoubleSide })
const hazeMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, color: '#cdb8ff' })
const webMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, color: '#efe4ff', alphaTest: 0.04 })

/* ---------------- helpers ---------------- */

const AMBER = new THREE.Color('#ffbe7a')
const ORANGE = new THREE.Color('#ff8a3a')
const VIOLET = new THREE.Color('#c79bff')
const CAT_EYE = new THREE.Color('#d8ff6a')

/* ---------------- dressing: the owner's-house pieces, still derived from the site ---------------- */

const DRESS = {
  post: new THREE.Color('#c98a74'),
  postFoot: new THREE.Color('#a86a58'),
  beam: new THREE.Color('#b06f5c'),
  slat: new THREE.Color('#f0cfae'),
  iron: new THREE.Color('#2e2232'),
  binA: new THREE.Color('#577f94'),
  binB: new THREE.Color('#6a8a4c'),
  binLid: new THREE.Color('#40385a'),
}

interface Pergola {
  /** the four post feet (plan) */
  posts: P2[]
  /** beam lines: plan y of the outer and house-side beams, x span */
  yOuter: number
  yHouse: number
  x0: number
  x1: number
}
interface Dressed extends DecorPlan {
  pergola: Pergola | null
  /** hinge post, latch post (plan, on the street fence line) */
  gate: { hinge: P2; latch: P2 } | null
  bins: Placed[]
}

/** posts 2.4 m above the yard, beams on them, slats across at ~2.5 m */
const PERGOLA_H = 2.36
const BEAM_H = 0.18

/**
 * Turn the generic decor plan into the owner's: a covered patio gets a pergola (its string lights move onto
 * the beams), a side passage gets an iron gate in the street fence, and a driveway gets the car and the bins.
 */
function dress(layout: Layout, plan: DecorPlan): Dressed {
  const site = plan.site
  const D = layout.depth
  const out: Dressed = { ...plan, pergola: null, gate: null, bins: [] }
  const patio = site.zones.find(isCoveredPatio) ?? null
  if (patio) {
    const behind = patio.y + patio.d <= 0.3
    // the outer posts stand where the plan's patio posts did; the house-side pair clears the plinth
    const yOuter = behind ? patio.y + 0.25 : patio.y + patio.d - 0.25
    const yHouse = behind ? Math.min(patio.y + patio.d, -PLINTH_MARGIN) - 0.3 : Math.max(patio.y, D + PLINTH_MARGIN) + 0.3
    const x0 = patio.x + 0.25
    const x1 = patio.x + patio.w - 0.25
    const posts: P2[] = [[x0, yOuter], [x1, yOuter], [x0, yHouse], [x1, yHouse]]
    out.pergola = { posts, yOuter, yHouse, x0, x1 }
    // the fire pit stays out in the open (shop/decorPlan.ts firePitOf; the guests walk round the same spot)
    out.firePit = firePitOf(layout, plan)
    const inPatio = (x: number, y: number) => x > patio.x - 0.4 && x < patio.x + patio.w + 0.4 && y > patio.y - 0.4 && y < patio.y + patio.d + 0.4
    out.posts = plan.posts.filter(([x, y]) => !posts.some((p) => Math.hypot(p[0] - x, p[1] - y) < 0.4))
    // the patio's own swags (wall to posts) give way to runs along the beams and down the middle
    out.swags = plan.swags.filter((s) => !(inPatio(s.a[0], s.a[1]) && inPatio(s.b[0], s.b[1])))
    const runY = [yOuter, (yOuter + yHouse) / 2, yHouse]
    for (const y of runY) {
      const n = Math.max(1, Math.round((x1 - x0) / 2.5))
      for (let i = 0; i < n; i++) {
        const a = x0 + ((x1 - x0) * i) / n
        const b = x0 + ((x1 - x0) * (i + 1)) / n
        out.swags.push({ a: [a, y, PERGOLA_H - 0.02], b: [b, y, PERGOLA_H - 0.02], sag: 0.16 })
      }
    }
  }

  // the iron gate where a side passage meets the street fence
  const passage = gatesOf(site).find((z) => isSidePassage(layout, z))
  if (passage) {
    const fy = fenceRect(site).y1
    const east = passage.x + passage.w / 2 > layout.width / 2
    // hinge on the outer post, so the open leaf folds back against the side fence, clear of the walk
    const outer: P2 = [east ? passage.x + passage.w + 0.12 : passage.x - 0.12, fy]
    const inner: P2 = [east ? passage.x - 0.12 : passage.x + passage.w + 0.12, fy]
    out.gate = { hinge: outer, latch: inner }
  }

  // a driveway takes the car off the street, and the bins wait by the garage corner
  const drive = drivewayOf(layout, site)
  if (drive) {
    const hayX = plan.hay.length ? plan.hay.reduce((s, h) => s + h.x, 0) / plan.hay.length : drive.x
    const left = hayX > drive.x + drive.w / 2
    const x = left ? drive.x + Math.min(1.3, drive.w / 2) : drive.x + drive.w - Math.min(1.3, drive.w / 2)
    const y = Math.max(drive.y + 2.2, drive.y + drive.d - 2.1)
    out.car = { x, y, yaw: Math.PI / 2, s: 1 }
    const door = layout.features.find((f) => f.kind === 'garageDoor')
    const garage = layout.rooms.find((r) => r.kind === 'garage')
    if (door && garage) {
      const right = garage.x + garage.w
      const bx = Math.min(door.x + (door.w ?? 4) / 2 + 0.7, right - 0.4)
      const by = D + PLINTH_MARGIN + 0.42
      out.bins = [
        { x: bx - 0.33, y: by, yaw: 0.06, s: 1 },
        { x: bx + 0.33, y: by + 0.04, yaw: -0.1, s: 1 },
      ]
    }
  }
  return out
}

/** a rafter: a beam whose two ends are cut away underneath, the way a carpenter finishes them */
function rafter(len: number, h: number, d: number) {
  const s = new THREE.Shape()
  const cut = Math.min(0.18, len * 0.1)
  s.moveTo(-len / 2 + cut, 0)
  s.lineTo(len / 2 - cut, 0)
  s.lineTo(len / 2, h * 0.5)
  s.lineTo(len / 2, h)
  s.lineTo(-len / 2, h)
  s.lineTo(-len / 2, h * 0.5)
  s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false })
  g.translate(0, 0, -d / 2)
  return g
}

function pergola(k: kit.Kit, base: (x: number, y: number) => THREE.Matrix4, p: Pergola) {
  const mx = (p.x0 + p.x1) / 2
  for (const [x, y] of p.posts) {
    const b = base(x, y)
    k.add(kit.rounded(0.28, 0.14, 0.28, 0.05), DRESS.postFoot, b, kit.xf(0, 0.07, 0))
    k.add(kit.rounded(0.2, 0.06, 0.2, 0.03), DRESS.beam, b, kit.xf(0, 0.17, 0))
    k.box(b, DRESS.post, 0, PERGOLA_H / 2, 0, 0.16, PERGOLA_H, 0.16)
    // a capital under the beam, and a knee brace toward the middle
    k.add(kit.rounded(0.24, 0.08, 0.24, 0.03), DRESS.beam, b, kit.xf(0, PERGOLA_H - 0.04, 0))
    const dir = Math.sign(mx - x) || 1
    k.box(b, DRESS.beam, dir * 0.24, PERGOLA_H - 0.25, 0, 0.6, 0.08, 0.08, 0, 0, dir * Math.PI / 4)
  }
  const over = 0.3
  const len = p.x1 - p.x0 + over * 2
  for (const y of [p.yOuter, p.yHouse]) {
    k.add(rafter(len, BEAM_H, 0.14), DRESS.beam, base(mx, y), kit.xf(0, PERGOLA_H, 0))
  }
  // slats across the beams: 0.12 wide every 0.42 m, so the camera sees the party between them
  const yA = Math.min(p.yOuter, p.yHouse) - 0.3
  const yB = Math.max(p.yOuter, p.yHouse) + 0.3
  const n = Math.floor((len - 0.12) / 0.42)
  const start = mx - (n * 0.42) / 2
  for (let i = 0; i <= n; i++) {
    const b = base(start + i * 0.42, (yA + yB) / 2)
    k.add(rafter(yB - yA, 0.08, 0.12), DRESS.slat, b, kit.xf(0, PERGOLA_H + BEAM_H, 0, 0, Math.PI / 2, 0))
  }
}

function gate(k: kit.Kit, base: (x: number, y: number, yaw?: number) => THREE.Matrix4, g: NonNullable<Dressed['gate']>) {
  const H = 1.2
  for (const [x, y] of [g.hinge, g.latch]) {
    const b = base(x, y)
    k.box(b, DRESS.iron, 0, (H + 0.1) / 2, 0, 0.11, H + 0.1, 0.11)
    k.add(new THREE.SphereGeometry(0.08, 8, 6), DRESS.iron, b, kit.xf(0, H + 0.14, 0))
  }
  // the leaf hangs off the hinge toward the latch, swung into the yard and back along the fence
  const L = Math.hypot(g.latch[0] - g.hinge[0], g.latch[1] - g.hinge[1]) - 0.14
  const dir = Math.sign(g.latch[0] - g.hinge[0]) || 1
  const open = 1.36
  // local +X runs from the hinge toward the latch; yaw swings it toward -y (the yard)
  const yaw = dir > 0 ? open : Math.PI - open
  const leaf = base(g.hinge[0], g.hinge[1], yaw)
  k.box(leaf, DRESS.iron, 0.07 + L / 2, H - 0.03, 0, L, 0.06, 0.05)
  k.box(leaf, DRESS.iron, 0.07 + L / 2, 0.16, 0, L, 0.04, 0.04)
  for (let i = 0; i < 5; i++) {
    const x = 0.07 + 0.06 + ((L - 0.12) * i) / 4
    k.box(leaf, DRESS.iron, x, H / 2, 0, 0.035, H - 0.06, 0.035)
    k.add(new THREE.ConeGeometry(0.04, 0.12, 4), DRESS.iron, leaf, kit.xf(x, H + 0.05, 0))
  }
}

function bin(k: kit.Kit, b: THREE.Matrix4, c: THREE.Color) {
  const deep = c.clone().multiplyScalar(0.82)
  // a body that widens toward the top, with a rim
  const body = new THREE.BoxGeometry(0.56, 0.8, 0.64)
  const p = body.attributes.position
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * 1.07, p.getY(i), p.getZ(i) * 1.06)
  k.add(body, c, b, kit.xf(0, 0.46, 0))
  k.add(kit.rounded(0.62, 0.07, 0.7, 0.03), deep, b, kit.xf(0, 0.85, 0))
  // ribs down the front and the sides
  for (const x of [-0.16, 0, 0.16]) k.box(b, deep, x, 0.44, 0.326, 0.05, 0.6, 0.03, 0, -0.035)
  for (const s of [-1, 1]) for (const z of [-0.14, 0.14]) k.box(b, deep, s * 0.288, 0.44, z, 0.03, 0.6, 0.05, 0, 0, s * 0.03)
  // the lid with a lip over the front, its hinge and handle at the back
  k.add(kit.rounded(0.64, 0.06, 0.74, 0.03), DRESS.binLid, b, kit.xf(0, 0.92, 0.02, -0.03))
  k.box(b, DRESS.binLid, 0, 0.885, 0.38, 0.4, 0.05, 0.04)
  k.box(b, DRESS.binLid, 0, 0.88, -0.38, 0.5, 0.05, 0.06)
  for (const x of [-0.2, 0.2]) k.box(b, DRESS.binLid, x, 0.83, -0.38, 0.04, 0.1, 0.06)
  // wheels on an axle at the back foot
  k.box(b, DRESS.binLid, 0, 0.08, -0.3, 0.5, 0.04, 0.04)
  for (const x of [-0.26, 0.26]) {
    k.add(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 10), kit.PAL.tyre, b, kit.xf(x, 0.09, -0.3, 0, 0, Math.PI / 2))
    k.add(new THREE.CylinderGeometry(0.04, 0.04, 0.07, 6), kit.PAL.hubcap, b, kit.xf(x, 0.09, -0.3, 0, 0, Math.PI / 2))
  }
}

/** a lantern (frame and glass, aGlow marks the glass), hanging from its hook at the origin; one, shared */
let lanternGeo: THREE.BufferGeometry | null = null
function lanternGeometry() {
  if (lanternGeo) return lanternGeo
  const frame = new kit.Kit()
  const glass = new kit.Kit()
  const I = new THREE.Matrix4()
  frame.box(I, kit.PAL.iron, 0, -0.05, 0, 0.012, 0.1, 0.012)
  frame.add(new THREE.ConeGeometry(0.12, 0.1, 4), kit.PAL.iron, I, kit.xf(0, -0.12, 0, 0, Math.PI / 4))
  frame.box(I, kit.PAL.iron, 0, -0.36, 0, 0.17, 0.03, 0.17)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) frame.box(I, kit.PAL.iron, sx * 0.065, -0.255, sz * 0.065, 0.018, 0.2, 0.018)
  glass.add(new THREE.CylinderGeometry(0.055, 0.06, 0.18, 6), new THREE.Color('#ffb860'), I, kit.xf(0, -0.255, 0))
  const f = frame.build()!
  const g = glass.build()!
  f.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(f.attributes.position.count), 1))
  g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1))
  lanternGeo = mergeGeometries([f, g], false)
  f.dispose()
  g.dispose()
  return lanternGeo
}

/** the fire pit's stones and logs, its flames and its embers, at the origin; one set, shared */
let pitGeo: { stones: THREE.BufferGeometry; flames: THREE.BufferGeometry; embers: THREE.BufferGeometry } | null = null
function pitGeometry() {
  if (pitGeo) return pitGeo
  const k = new kit.Kit()
  kit.firePit(k, kit.xf(0, 0, 0))
  const parts: THREE.BufferGeometry[] = []
  const ph: number[] = []
  const cones: [number, number, number, number, number][] = [
    [0, 0, 0.2, 0.62, 0],
    [0.09, 0.05, 0.13, 0.42, 1.3],
    [-0.08, -0.06, 0.12, 0.38, 2.6],
    [0.0, -0.1, 0.1, 0.33, 3.9],
  ]
  for (const [x, z, r, hgt, p] of cones) {
    const g = new THREE.ConeGeometry(r, hgt, 6).toNonIndexed()
    g.translate(x, hgt / 2 + 0.08, z)
    g.deleteAttribute('uv')
    g.deleteAttribute('normal')
    parts.push(g)
    ph.push(...new Array<number>(g.attributes.position.count).fill(p))
  }
  const flames = mergeGeometries(parts, false)
  for (const g of parts) g.dispose()
  flames.setAttribute('aPhase', new THREE.Float32BufferAttribute(ph, 1))
  const N = 64
  const pos = new Float32Array(N * 3)
  const seed = new Float32Array(N)
  for (let i = 0; i < N; i++) seed[i] = hash01(`ember${i}`)
  const embers = new THREE.BufferGeometry()
  embers.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  embers.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
  embers.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 3)
  pitGeo = { stones: k.build()!, flames, embers }
  return pitGeo
}

/** one party table at the origin (a long one's cups vary with its index), turned to its yaw by its group */
function tableGeometry(kind: Table['kind'], i: number) {
  const k = new kit.Kit()
  if (kind === 'long') kit.longTable(k, kit.xf(0, 0, 0), i)
  else kit.roundTable(k, kit.xf(0, 0, 0))
  return k.build()!
}

interface Built {
  statics: THREE.BufferGeometry | null
  bulbs: { geo: THREE.BufferGeometry; mats: THREE.Matrix4[]; halo: THREE.BufferGeometry; haloCount: number } | null
  lanterns: { geo: THREE.BufferGeometry; at: { p: THREE.Vector3; yaw: number; sway: number }[] } | null
  pumpkins: { body: THREE.BufferGeometry; face: THREE.BufferGeometry; mats: THREE.Matrix4[] } | null
  pools: { at: THREE.Vector3; r: number; c: THREE.Color }[]
  webs: THREE.BufferGeometry | null
  siteCenter: [number, number]
  span: number
  back: number
  maxChain: number
}

function build(layout: Layout, plan: Dressed): Built {
  const W2 = layout.width / 2
  const D2 = layout.depth / 2
  // yard-relative world: the decor root sits at YARD_Y
  const at = (x: number, y: number, h = 0) => new THREE.Vector3(x - W2, h, y - D2)
  const base = (x: number, y: number, yaw = 0, s = 1, h = 0) => kit.xf(x - W2, h, y - D2, 0, yaw, 0, s)
  const k = new kit.Kit()
  const pools: Built['pools'] = []

  plan.tombstones.forEach((t, i) => kit.tombstone(k, base(t.x, t.y, t.yaw, t.s), i + Math.floor(hash01(layout.id) * 3)))
  if (plan.deadTree) kit.deadTree(k, base(plan.deadTree.x, plan.deadTree.y, plan.deadTree.yaw, 1.05), hash01(layout.id))
  for (const hb of plan.hay) kit.hayBale(k, base(hb.x, hb.y, hb.yaw, 1, hb.s < 0 ? 0.44 : 0))
  for (const c of plan.corn) kit.cornSheaf(k, base(c.x, c.y, c.yaw, c.s))
  if (plan.mailbox) kit.mailbox(k, base(plan.mailbox.x, plan.mailbox.y, Math.PI / 2))
  if (plan.car) kit.car(k, base(plan.car.x, plan.car.y, plan.car.yaw, 1, -0.008))
  if (plan.cat) kit.cat(k, base(plan.cat.x, plan.cat.y, 0.25, 1.15, 0.62))
  for (const c of plan.couches) kit.couch(k, base(c.x, c.y, c.yaw, 1, 0.034))
  if (plan.coffeeTable) kit.coffeeTable(k, base(plan.coffeeTable.x, plan.coffeeTable.y, 0.2, 1, 0.034))
  for (const [x, y, h] of plan.posts) kit.post(k, base(x, y), h)
  if (plan.pergola) {
    const pg = plan.pergola
    pergola(k, base, pg)
    // a warm pool under the slats at night, two wide so it fills the long patio
    const cy = (pg.yOuter + pg.yHouse) / 2
    const r = Math.min(4.6, (pg.x1 - pg.x0) * 0.62)
    for (const t of [0.2, 0.5, 0.8]) pools.push({ at: at(pg.x0 + (pg.x1 - pg.x0) * t, cy, 0.05), r, c: new THREE.Color('#ffa04a') })
  }
  if (plan.gate) gate(k, base, plan.gate)
  plan.bins.forEach((b, i) => bin(k, base(b.x, b.y, b.yaw), i % 2 ? DRESS.binB : DRESS.binA))
  for (const l of plan.lanterns) {
    kit.lanternPost(k, base(l.x, l.y, l.yaw))
    pools.push({ at: at(l.x + Math.cos(l.yaw) * 0.26, l.y - Math.sin(l.yaw) * 0.26, 0.03), r: 1.5, c: new THREE.Color('#ffa24a') })
  }
  const site = plan.site
  if (plan.couches.length) {
    const c = plan.couches.reduce((a, b) => ({ x: a.x + b.x / plan.couches.length, y: a.y + b.y / plan.couches.length }), { x: 0, y: 0 })
    pools.push({ at: at(c.x, c.y, 0.06), r: 3.2, c: new THREE.Color('#ff9a4a') })
  }

  // string lights: cords into the static mesh, bulbs and halos instanced
  const bulbMats: THREE.Matrix4[] = []
  const chain: number[] = []
  const phase: number[] = []
  const col: number[] = []
  const tmp = new THREE.Vector3()
  const [gx, gz] = [plan.chaseFrom[0] - W2, plan.chaseFrom[1] - D2]
  const one = (p: THREE.Vector3, c: THREE.Color, ch: number, ph: number, s = 1) => {
    bulbMats.push(new THREE.Matrix4().compose(p.clone(), new THREE.Quaternion(), new THREE.Vector3(s, s * 1.25, s)))
    chain.push(ch)
    phase.push(ph)
    col.push(c.r, c.g, c.b)
  }
  let maxChain = 1
  for (const sw of plan.swags) {
    const a = at(sw.a[0], sw.a[1], sw.a[2])
    const b = at(sw.b[0], sw.b[1], sw.b[2])
    kit.cord(k, a, b, sw.sag)
    const len = a.distanceTo(b)
    const n = Math.max(2, Math.round(len / 0.4))
    for (let i = 1; i < n; i++) {
      kit.swagPoint(a, b, sw.sag, i / n, tmp)
      tmp.y -= 0.05
      const ph = hash01(`${tmp.x.toFixed(2)},${tmp.z.toFixed(2)}`)
      const ch = Math.hypot(tmp.x - gx, tmp.z - gz)
      maxChain = Math.max(maxChain, ch)
      one(tmp, ph > 0.86 ? ORANGE : ph < 0.06 ? VIOLET : AMBER, ch, ph)
    }
  }
  const haloCount = bulbMats.length
  if (plan.cat) {
    for (const s of [-1, 1]) {
      const e = new THREE.Vector3(s * 0.045, 0.43, 0.13).multiplyScalar(1.15).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.25)
      one(at(plan.cat.x, plan.cat.y, 0.62).add(e), CAT_EYE, -10, 0.5, 0.32)
    }
  }
  let bulbs: Built['bulbs'] = null
  if (bulbMats.length) {
    const geo = new THREE.IcosahedronGeometry(0.048, 0)
    const halo = new THREE.PlaneGeometry(1, 1)
    const n = bulbMats.length
    for (const g of [geo, halo]) {
      g.setAttribute('aChain', new THREE.InstancedBufferAttribute(new Float32Array(chain), 1))
      g.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(phase), 1))
      g.setAttribute('aCol', new THREE.InstancedBufferAttribute(new Float32Array(col), 3))
    }
    halo.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(n).fill(0.62), 1))
    bulbs = { geo, mats: bulbMats, halo, haloCount }
  }

  // lanterns: frame + glass, aGlow marks the glass; origin is the hook, the body hangs below it
  let lanterns: Built['lanterns'] = null
  {
    const items: { p: THREE.Vector3; yaw: number; sway: number }[] = []
    for (const l of plan.lanterns) {
      const hx = Math.cos(l.yaw) * kit.HOOK[0]
      const hz = -Math.sin(l.yaw) * kit.HOOK[0]
      items.push({ p: at(l.x, l.y, kit.HOOK[1]).add(new THREE.Vector3(hx, 0, hz)), yaw: l.yaw, sway: 1 })
    }
    if (items.length) lanterns = { geo: lanternGeometry(), at: items }
  }

  // jack-o'-lanterns at the gates
  let pumpkins: Built['pumpkins'] = null
  if (plan.gatePumpkins.length) {
    const R = 0.33
    const body = pumpkinBody().clone()
    body.scale(R, R, R).translate(0, R * 0.8, 0)
    const stem = pumpkinStem().clone()
    stem.scale(R, R, R).translate(0, R * 0.8 + 0.84 * R, 0)
    const pk = new kit.Kit()
    const I = new THREE.Matrix4()
    pk.add(body, propMats.pumpkin.color, I)
    pk.add(stem, propMats.stem.color, I)
    const merged = pk.build()!
    const face = pumpkinFace(0).clone()
    face.scale(R, R, R).translate(0, R * 0.8, 0)
    pumpkins = {
      body: merged,
      face,
      mats: plan.gatePumpkins.map((p) => base(p.x, p.y, p.yaw, p.s)),
    }
    for (const p of plan.gatePumpkins) pools.push({ at: at(p.x, p.y + 0.15, 0.03), r: 1.1 * p.s, c: new THREE.Color('#ff7a26') })
  }

  // cobwebs: apex at the post top (texture top-left), mirrored on the right-hand side
  let webs: THREE.BufferGeometry | null = null
  {
    const cx = site.x + site.w / 2
    const parts = plan.cobwebs.map((c) => {
      const patio = c.s < 0
      const size = patio ? 0.9 : 0.66
      const top = patio ? 2.4 : 0.62
      const g = new THREE.PlaneGeometry(size, size)
      g.translate(size / 2, -size / 2, 0)
      if (c.x > cx) g.scale(-1, 1, 1)
      g.translate(c.x - W2, top, c.y - D2 + (patio ? 0.07 : 0.06))
      return g
    })
    if (parts.length) {
      webs = mergeGeometries(parts, false)
      for (const g of parts) g.dispose()
    }
  }

  const siteCenter = toWorld(layout, site.x + site.w / 2, site.y + site.d / 2)
  return {
    statics: k.build(),
    bulbs,
    lanterns,
    pumpkins,
    pools,
    webs,
    siteCenter,
    span: Math.max(layout.width, layout.depth) * 0.5 + 1.6,
    back: site.y - D2,
    maxChain,
  }
}

/* ---------------- components ---------------- */

function useInstanced(ref: React.RefObject<THREE.InstancedMesh | null>, mats: THREE.Matrix4[] | undefined) {
  useLayoutEffect(() => {
    const m = ref.current
    if (!m || !mats) return
    mats.forEach((x, i) => m.setMatrixAt(i, x))
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [ref, mats])
}

function Bats({ span, N }: { span: number; N: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const geo = useMemo(() => {
    const g = batGeometry().clone()
    g.rotateX(-Math.PI / 2)
    return g
  }, [])
  const m = useMemo(() => new THREE.Matrix4(), [])
  const p = useMemo(() => new THREE.Vector3(), [])
  const qq = useMemo(() => new THREE.Quaternion(), [])
  const e = useMemo(() => new THREE.Euler(), [])
  const s = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    const mesh = ref.current
    if (!mesh) return
    const k = smoothstep(0.55, 0.9, env.haunt) * (arrivalClock.t > WAVE.at + WAVE.spread ? 1 : 0)
    mesh.visible = k > 0.01
    if (!mesh.visible) return
    const t = useToy.getState().reducedMotion ? 3 : env.time
    for (let i = 0; i < N; i++) {
      const ph = (i / N) * Math.PI * 2 + Math.sin(i * 2.7) * 0.4
      const a = t * 0.42 + ph
      const r = span * (0.85 + 0.18 * Math.sin(i * 1.9 + t * 0.3))
      // a single loose loop around the house, a little wobble in height
      p.set(Math.cos(a) * r, 3.4 + Math.sin(t * 1.3 + i) * 0.35 + (i % 3) * 0.25, Math.sin(a) * r * 0.82)
      const flap = Math.sin(t * 14 + i * 1.7)
      e.set(0.25 * flap, -a, Math.sin(t * 0.8 + i) * 0.25)
      qq.setFromEuler(e)
      const sz = 1.6 * k * (0.85 + (i % 4) * 0.08)
      s.set(sz * (0.55 + 0.45 * Math.abs(flap)), sz, sz)
      m.compose(p, qq, s)
      mesh.setMatrixAt(i, m)
    }
    mesh.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[geo, batMat, N]} frustumCulled={false} raycast={() => null} />
}

function Lanterns({ data }: { data: NonNullable<Built['lanterns']> }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const m = useMemo(() => new THREE.Matrix4(), [])
  const qq = useMemo(() => new THREE.Quaternion(), [])
  const e = useMemo(() => new THREE.Euler(), [])
  const one = useMemo(() => new THREE.Vector3(1, 1, 1), [])
  useFrame(() => {
    const mesh = ref.current
    if (!mesh) return
    const t = useToy.getState().reducedMotion ? 0 : env.time
    data.at.forEach((l, i) => {
      e.set(Math.sin(t * 1.1 + i * 1.7) * 0.06 * l.sway, l.yaw, Math.sin(t * 1.6 + i) * 0.08 * l.sway)
      qq.setFromEuler(e)
      m.compose(l.p, qq, one)
      mesh.setMatrixAt(i, m)
    })
    mesh.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[data.geo, lanternMat, data.at.length]} castShadow={false} frustumCulled={false} raycast={() => null} />
}

function Pools({ pools }: { pools: Built['pools'] }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), [])
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    pools.forEach((p, i) => {
      mesh.setMatrixAt(i, new THREE.Matrix4().compose(p.at, new THREE.Quaternion(), new THREE.Vector3(p.r, 1, p.r)))
      mesh.setColorAt(i, p.c)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [pools])
  if (!pools.length) return null
  return <instancedMesh ref={ref} args={[geo, poolMat, pools.length]} renderOrder={2} raycast={() => null} />
}

function MoonHaze({ built }: { built: Built }) {
  const ref = useRef<THREE.Mesh>(null)
  const camera = useThree((s) => s.camera)
  useMemo(() => {
    hazeMat.map = fileTexture(moonHazeUrl)
  }, [])
  const [cx] = built.siteCenter
  useFrame(() => {
    const mesh = ref.current
    if (!mesh) return
    const k = smoothstep(0.35, 1, env.haunt)
    hazeMat.opacity = k * 0.38
    mesh.visible = k > 0.01
    mesh.quaternion.copy(camera.quaternion)
  })
  const size = built.span * 3.4
  return (
    <mesh ref={ref} position={[cx - 2, 3.2, built.back - 1.5]} material={hazeMat} renderOrder={-10} raycast={() => null}>
      <planeGeometry args={[size, size]} />
    </mesh>
  )
}

/** a look changed the yard's density after the arrival: the new decor grows up out of the lawn with a squash */
const GROW_DUR = 0.42
function useRegrow(ref: React.RefObject<THREE.Group | null>, key: unknown) {
  const start = useRef<number | null>(null)
  const first = useRef(true)
  const ps = useMemo(() => ({ xz: 1, y: 1 }), [])
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (arrivalClock.done && !useToy.getState().reducedMotion) start.current = -1
  }, [key])
  useFrame(() => {
    const g = ref.current
    if (!g || start.current === null) return
    if (start.current < 0) start.current = env.time
    const k = (env.time - start.current) / GROW_DUR
    if (k >= 1) {
      g.scale.set(1, 1, 1)
      start.current = null
      return
    }
    popScale(k, ps)
    g.scale.set(1, Math.max(1e-3, ps.y), 1)
  })
}

/** what build() draws, as text: equal keys draw the same yard (the moved pieces are drawn on their own) */
function staticKey(layout: Layout, p: Dressed) {
  const { x, y, w, d } = p.site
  return JSON.stringify([
    layout.id, layout.width, layout.depth, x, y, w, d, p.swags, p.posts, p.lanterns, p.gatePumpkins, p.tombstones, p.deadTree, p.couches,
    p.coffeeTable, p.hay, p.corn, p.mailbox, p.car, p.cat, p.cobwebs, p.chaseFrom, p.pergola, p.gate, p.bins,
  ])
}

let lastBuilt: { key: string; built: Built } | null = null
/** build(), skipped when the key says the yard it would draw is the one already built */
function builtFor(layout: Layout, plan: Dressed): Built {
  const key = staticKey(layout, plan)
  if (lastBuilt?.key !== key) lastBuilt = { key, built: build(layout, plan) }
  return lastBuilt.built
}

/** a piece standing out in a court sits on its paving, level with the floors; elsewhere on the yard (the decor root) */
const liftAt = (layout: Layout) => (x: number, y: number) => (courtAt(layout, x, y) ? FLOOR_Y - YARD_Y : 0)

/** the carry for one of the house's pieces: its drag, its pose each frame, its ring */
function useCarried(layout: Layout, m: Movable, x: number, y: number, r: number) {
  const { drag, handlers } = useGroundDrag(layout, { x, y }, r, (nx, ny) => moveTable(m, nx, ny), {
    ok: (nx, ny) => canStand(layout, m, nx, ny),
    homeOnRefuse: true,
    onGround: true,
  })
  const root = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)
  const ringMat = useMemo(ringMaterial, [])
  const carry = useRef<Carry>(newCarry())
  const fade = useRef<RingFade>(newRingFade())
  const ground = liftAt(layout)
  useFrame((_, dt) => {
    const g = root.current
    if (!g) return
    poseCarried(g, carry.current, drag.current, x, y, layout, ground, dt)
    if (ring.current) poseRing(ring.current, ringMat, fade.current, drag.current, carry.current, layout, ground, r, dt)
  })
  const ringMesh = <mesh ref={ring} geometry={ringGeo} material={ringMat} visible={false} renderOrder={2} raycast={() => null} />
  return { root, handlers, ringMesh }
}

/** a yard party table: drawn where the site has it, carried by the host (state/tableActions.ts) */
function PartyTable({ layout, t, i, lantern }: { layout: Layout; t: Table; i: number; lantern: boolean }) {
  const geo = useMemo(() => tableGeometry(t.kind, i), [t.kind, i])
  useLayoutEffect(() => () => geo.dispose(), [geo])
  const m = useMemo<Movable>(() => ({ kind: 'table', i }), [i])
  const { root, handlers, ringMesh } = useCarried(layout, m, t.x, t.y, TABLE_CLEAR[t.kind])
  const lamp = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const l = lamp.current
    if (!l) return
    l.setMatrixAt(0, new THREE.Matrix4().compose(new THREE.Vector3(0.12, 1.08 + 0.36, -0.1), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.3, 0)), new THREE.Vector3(1, 1, 1)))
    l.instanceMatrix.needsUpdate = true
    l.computeBoundingSphere()
  }, [lantern])
  return (
    <>
      {ringMesh}
      <group ref={root}>
        <group rotation={[0, t.yaw, 0]}>
          <mesh geometry={geo} material={decorMat} castShadow receiveShadow raycast={() => null} />
          {/* the grab handle: an invisible box round the table and its chairs' reach */}
          <mesh visible={false} position={[0, 0.55, 0]} {...handlers}>
            <boxGeometry args={t.kind === 'long' ? [2.0, 1.1, 1.0] : [1.3, 1.2, 1.3]} />
          </mesh>
        </group>
        {lantern && (
          <>
            <instancedMesh ref={lamp} args={[lanternGeometry(), lanternMat, 1]} castShadow={false} raycast={() => null} />
            <mesh geometry={poolGeo} material={lampPoolMat} position={[0.12, 0.03, -0.1]} scale={[1.6, 1, 1.6]} renderOrder={2} raycast={() => null} />
          </>
        )}
      </group>
    </>
  )
}

const PIT: Movable = { kind: 'pit' }

/** the fire pit with its flames, embers and glow: drawn where firePitOf has it, carried by the host */
function FirePit({ layout, x, y }: { layout: Layout; x: number; y: number }) {
  const geo = pitGeometry()
  const { root, handlers, ringMesh } = useCarried(layout, PIT, x, y, PIT_CLEAR + 0.3)
  return (
    <>
      {ringMesh}
      <group ref={root}>
        <mesh geometry={geo.stones} material={decorMat} castShadow receiveShadow raycast={() => null} />
        <mesh geometry={geo.flames} material={flameMat} raycast={() => null} />
        <points geometry={geo.embers} material={emberMat} frustumCulled={false} raycast={() => null} />
        <mesh geometry={poolGeo} material={pitPoolMat} position={[0, 0.03, 0]} scale={[3.4, 1, 3.4]} renderOrder={2} raycast={() => null} />
        <mesh visible={false} position={[0, 0.4, 0]} {...handlers}>
          <cylinderGeometry args={[0.75, 0.75, 0.8, 10]} />
        </mesh>
      </group>
    </>
  )
}

export function Decor({ layout }: { layout: Layout }) {
  const level = useToy((s) => s.decorLevel)
  // the yard decor keeps clear of the food tables in effect: rebuilt when one moves, not when any yard prop does
  const foods = useToy((s) => foodPropsOf(s.yardProps))
  const plan = useMemo(() => dress(layout, planDecor(layout, level, foods)), [layout, level, foods])
  // a new layout object comes with every change to the arrangement (a door shut, a table moved): the yard's meshes
  // rebuild only when what they draw changed, so a table carried across the lawn rebuilds the table, not the yard
  const built = useMemo(() => builtFor(layout, plan), [layout, plan])
  const tables = tablesOf(plan.site)
  useLayoutEffect(
    () => () => {
      built.statics?.dispose()
      built.bulbs?.geo.dispose()
      built.bulbs?.halo.dispose()
      built.pumpkins?.body.dispose()
      built.pumpkins?.face.dispose()
      built.webs?.dispose()
      if (lastBuilt?.built === built) lastBuilt = null
    },
    [built],
  )
  const root = useRef<THREE.Group>(null)
  const grow = useRef<THREE.Group>(null)
  // strings, lanterns and pumpkins come up with the wave
  useArrival(root, 'rise', WAVE.at + 0.1, WAVE.spread + WAVE.dur - 0.1)
  useRegrow(grow, level)
  const bulbRef = useRef<THREE.InstancedMesh>(null)
  const haloRef = useRef<THREE.InstancedMesh>(null)
  const bodyRef = useRef<THREE.InstancedMesh>(null)
  const faceRef = useRef<THREE.InstancedMesh>(null)
  useInstanced(bulbRef, built.bulbs?.mats)
  useInstanced(haloRef, built.bulbs?.mats.slice(0, built.bulbs.haloCount))
  useInstanced(bodyRef, built.pumpkins?.mats)
  useInstanced(faceRef, built.pumpkins?.mats)
  const gl = useThree((s) => s.gl)

  useMemo(() => {
    haloMat.uniforms.uMap.value = fileTexture(bulbGlowUrl)
    emberMat.uniforms.uMap.value = fileTexture(emberUrl)
    webMat.map = fileTexture(cobwebUrl)
  }, [])

  const chase = useRef({ on: false, t: 0 })
  useFrame((_, dt) => {
    const h = env.haunt
    const reduced = useToy.getState().reducedMotion
    U.uTime.value = env.time
    U.uFreeze.value = reduced ? 1 : 0
    // the strings, lanterns and pools are outdoor lamps: a game's twist turns them down with the rest of the yard
    U.uOn.value = smoothstep(0.22, 0.72, h) * twistFx.yard * trailerFx.yard
    // the evening chase: once the slider passes 0.8, light runs from the guests' gate out along every string
    const c = chase.current
    if (!c.on && h > 0.8 && arrivalClock.done) {
      c.on = true
      c.t = 0
    } else if (c.on && h < 0.7) c.on = false
    if (c.on) c.t += Math.min(dt, 0.1)
    const speed = built.maxChain / 0.9
    U.uChase.value = c.on ? (reduced ? 1e4 : c.t * speed) : -1
    U.uRun.value = c.on && !reduced ? clamp01(1.6 - c.t) : 0
    lanternGlow.value = lerp(0.35, 3.2, U.uOn.value)
    poolMat.opacity = U.uOn.value * 0.42
    pitPoolMat.opacity = poolMat.opacity
    lampPoolMat.opacity = poolMat.opacity
    decorMat.emissiveIntensity = smoothstep(0.15, 1, h) * 0.38
    pumpkinMat.emissiveIntensity = propMats.pumpkin.emissiveIntensity
    webMat.opacity = lerp(0.42, 0.85, h)
    emberMat.uniforms.uPx.value = 52 * gl.getPixelRatio()
  })

  return (
    <group ref={root} position={[0, YARD_Y, 0]}>
      <group ref={grow}>
      {built.statics && <mesh geometry={built.statics} material={decorMat} castShadow receiveShadow raycast={() => null} />}
      {built.bulbs && (
        <>
          <instancedMesh ref={bulbRef} args={[built.bulbs.geo, bulbMat, built.bulbs.mats.length]} raycast={() => null} />
          <instancedMesh ref={haloRef} args={[built.bulbs.halo, haloMat, built.bulbs.haloCount]} renderOrder={3} frustumCulled={false} raycast={() => null} />
        </>
      )}
      {built.lanterns && <Lanterns data={built.lanterns} />}
      {built.pumpkins && (
        <>
          <instancedMesh ref={bodyRef} args={[built.pumpkins.body, pumpkinMat, built.pumpkins.mats.length]} castShadow raycast={() => null} />
          <instancedMesh ref={faceRef} args={[built.pumpkins.face, propMats.carved, built.pumpkins.mats.length]} raycast={() => null} />
        </>
      )}
      {tables.map((t, i) => (
        <PartyTable key={i} layout={layout} t={t} i={i} lantern={level >= 1 && t.kind === 'round'} />
      ))}
      {plan.firePit && <FirePit layout={layout} x={plan.firePit[0]} y={plan.firePit[1]} />}
      <Pools pools={built.pools} />
      {built.webs && <mesh geometry={built.webs} material={webMat} renderOrder={4} raycast={() => null} />}
      </group>
      {level >= 2 && <Bats key={level} span={built.span} N={level >= 3 ? 12 : 8} />}
      <MoonHaze built={built} />
    </group>
  )
}
