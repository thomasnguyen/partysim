// Yard building blocks: a coloured triangle soup for thousands of tiny pieces (pickets, grass strokes, leaves),
// the chunky picket fence, faceted tree parts, and the shader patches for the lawn, the asphalt and the wind sway.
import * as THREE from 'three'
import { hash01 } from '../sim/rng'

type V3 = [number, number, number]

/** position + normal + colour triangles, built straight into flat arrays so a long fence is one geometry */
export class ColorSoup {
  pos: number[] = []
  nor: number[] = []
  col: number[] = []
  /** one triangle, flat normal, wound so the normal faces `out` (or its own cross product when omitted) */
  tri(a: V3, b: V3, c: V3, col: THREE.Color, n?: V3) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]
    let fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx
    const l = Math.hypot(fx, fy, fz)
    if (l < 1e-12) return
    fx /= l
    fy /= l
    fz /= l
    let p = [a, b, c]
    if (n && fx * n[0] + fy * n[1] + fz * n[2] < 0) {
      p = [a, c, b]
      fx = -fx
      fy = -fy
      fz = -fz
    }
    const nn = n ?? [fx, fy, fz]
    for (const v of p) {
      this.pos.push(v[0], v[1], v[2])
      this.nor.push(nn[0], nn[1], nn[2])
      this.col.push(col.r, col.g, col.b)
    }
  }
  quad(a: V3, b: V3, c: V3, d: V3, col: THREE.Color, n: V3) {
    this.tri(a, b, c, col, n)
    this.tri(a, c, d, col, n)
  }
  /** an axis-aligned box without its bottom face */
  box(cx: number, y0: number, cz: number, sx: number, sy: number, sz: number, col: THREE.Color) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, z0 = cz - sz / 2, z1 = cz + sz / 2, y1 = y0 + sy
    this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], col, [0, 1, 0])
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, [0, 0, 1])
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], col, [0, 0, -1])
    this.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], col, [1, 0, 0])
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, [-1, 0, 0])
  }
  /** a four-sided pyramid cap on a square of half-size `r` at height y */
  pyramid(cx: number, y: number, cz: number, r: number, h: number, col: THREE.Color) {
    const t: V3 = [cx, y + h, cz]
    const c: V3[] = [[cx - r, y, cz - r], [cx + r, y, cz - r], [cx + r, y, cz + r], [cx - r, y, cz + r]]
    for (let i = 0; i < 4; i++) {
      const a = c[i], b = c[(i + 1) % 4]
      const ox = (a[0] + b[0]) / 2 - cx, oz = (a[2] + b[2]) / 2 - cz
      this.tri(a, b, t, col, [ox, r * 0.8, oz])
    }
  }
  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    return g
  }
}

/**
 * A picket: a thin slab with a pointed top, facing along `n` (unit, horizontal). `along` is the run direction.
 * 14 triangles: two pentagon faces, two sides, two roof slopes.
 */
export function picket(s: ColorSoup, cx: number, y0: number, cz: number, along: [number, number], w: number, t: number, h: number, tip: number, col: THREE.Color) {
  const [ax, az] = along
  const nx = -az, nz = ax
  const hw = w / 2, ht = t / 2
  const P = (u: number, y: number, v: number): V3 => [cx + ax * u + nx * v, y, cz + az * u + nz * v]
  const y1 = y0 + h, y2 = y1 + tip
  for (const v of [ht, -ht]) {
    const face: V3 = [nx * Math.sign(v), 0, nz * Math.sign(v)]
    s.quad(P(-hw, y0, v), P(hw, y0, v), P(hw, y1, v), P(-hw, y1, v), col, face)
    s.tri(P(-hw, y1, v), P(hw, y1, v), P(0, y2, v), col, face)
  }
  s.quad(P(hw, y0, -ht), P(hw, y0, ht), P(hw, y1, ht), P(hw, y1, -ht), col, [ax, 0, az])
  s.quad(P(-hw, y0, -ht), P(-hw, y0, ht), P(-hw, y1, ht), P(-hw, y1, -ht), col, [-ax, 0, -az])
  const k = tip / hw
  s.quad(P(hw, y1, -ht), P(hw, y1, ht), P(0, y2, ht), P(0, y2, -ht), col, [ax * k, 1, az * k])
  s.quad(P(-hw, y1, -ht), P(-hw, y1, ht), P(0, y2, ht), P(0, y2, -ht), col, [-ax * k, 1, -az * k])
}

/** two thin grass strokes leaning apart, each a back-to-back pair so they read from any side */
export function grassPair(s: ColorSoup, x: number, y: number, z: number, h: number, seed: string, col: THREE.Color) {
  const a0 = hash01(seed) * Math.PI
  for (let k = 0; k < 2; k++) {
    const a = a0 + k * 1.9
    const dx = Math.cos(a), dz = Math.sin(a)
    const lean = (k ? -1 : 1) * 0.35 * h
    const bx = x + dz * 0.05 * (k ? -1 : 1), bz = z - dx * 0.05 * (k ? -1 : 1)
    const w = 0.03
    const l: V3 = [bx - dx * w, y, bz - dz * w]
    const r: V3 = [bx + dx * w, y, bz + dz * w]
    const tip: V3 = [bx + dz * lean, y + h * (0.8 + 0.4 * hash01(`${seed}${k}`)), bz - dx * lean]
    s.tri(l, r, tip, col, [0, 1, 0])
    s.tri(l, tip, r, col, [0, 1, 0])
  }
}

/** a little flat-topped flower dot: a squashed six-sided cap */
export function flowerDot(s: ColorSoup, x: number, y: number, z: number, r: number, col: THREE.Color, heart: THREE.Color) {
  const top: V3 = [x, y + r * 0.55, z]
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, b = ((i + 1) / 6) * Math.PI * 2
    const pa: V3 = [x + Math.cos(a) * r, y + r * 0.3, z + Math.sin(a) * r]
    const pb: V3 = [x + Math.cos(b) * r, y + r * 0.3, z + Math.sin(b) * r]
    s.tri(pa, pb, top, i % 2 ? col : heart, [0, 1, 0])
  }
}

/** a fallen leaf: a flat diamond lying on the lawn */
export function leaf(s: ColorSoup, x: number, y: number, z: number, len: number, ang: number, col: THREE.Color) {
  const dx = Math.cos(ang) * len, dz = Math.sin(ang) * len
  const wx = -dz * 0.45, wz = dx * 0.45
  const tilt = 0.01
  s.quad([x - dx, y, z - dz], [x + wx, y + tilt, z + wz], [x + dx, y, z + dz], [x - wx, y + tilt, z - wz], col, [0, 1, 0])
}

/* ---------- shader patches ---------- */

/** GLSL value noise, smooth, about 0..1 */
const NOISE = /* glsl */ `
float yHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float yNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(yHash(i), yHash(i + vec2(1.0, 0.0)), f.x), mix(yHash(i + vec2(0.0, 1.0)), yHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
`

/** shared wind uniforms: the time and an amplitude that reduced motion holds at 0 */
export const wind = { time: { value: 0 }, amp: { value: 1 } }

/**
 * Wind sway: a vertex bend that grows with local height above `base`, period ~5.5 s, phase from the object's
 * world position and the vertex's own x/z so a hedge row ripples. `rad` is the lean in radians per metre of height
 * (about 1.5 degrees for a tree crown).
 */
function swayChunk(base: number, rad: number) {
  return /* glsl */ `
  {
    vec3 wo = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float hgt = max(0.0, transformed.y - ${base.toFixed(3)});
    float ph = uWindTime * 1.14 + wo.x * 0.37 + wo.z * 0.23 + (transformed.x + transformed.z) * 0.25;
    float b = uWindAmp * ${rad.toFixed(4)} * hgt;
    transformed.x += b * sin(ph);
    transformed.z += b * 0.6 * sin(ph * 0.83 + 1.7);
  }`
}

/** patch a material with the sway (it replaces the material's compile hook) */
export function addSway(m: THREE.MeshStandardMaterial, base: number, rad: number, key: string) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWindTime = wind.time
    sh.uniforms.uWindAmp = wind.amp
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;\nuniform float uWindAmp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${swayChunk(base, rad)}`)
  }
  m.customProgramCacheKey = () => `sway:${key}`
  return m
}

/** world rects (x0, z0, x1, z1) the lawn darkens toward: the fence line and the house */
export const lawnRects = { fence: { value: new THREE.Vector4() }, house: { value: new THREE.Vector4() } }

/**
 * Lawn: soft blended patches at three scales (about +-6 % lightness, darker patches a touch cooler), mow stripes
 * in 1 m bands (+-4 %), a darker rim along the fence and the house, and the grain image as a faint nudge.
 */
export function patchLawn(m: THREE.MeshStandardMaterial) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFenceR = lawnRects.fence
    sh.uniforms.uHouseR = lawnRects.house
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLawnW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvLawnW = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLawnW;\nuniform vec4 uFenceR;\nuniform vec4 uHouseR;\n${NOISE}`)
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        vec2 lw = vLawnW.xz;
        float n = yNoise(lw / 7.0) * 0.5 + yNoise(lw / 2.6 + 11.3) * 0.32 + yNoise(lw / 0.9 + 4.1) * 0.18;
        n = (n - 0.5) * 2.0;
        diffuseColor.rgb *= 1.0 + 0.1 * n;
        diffuseColor.rgb += vec3(0.012, 0.014, -0.014) * n;
        float stripe = smoothstep(-0.2, 0.2, sin(lw.x * 3.14159 / 1.0));
        diffuseColor.rgb *= mix(0.955, 1.045, stripe);
        float df = min(min(lw.x - uFenceR.x, uFenceR.z - lw.x), min(lw.y - uFenceR.y, uFenceR.w - lw.y));
        vec2 dh2 = max(vec2(uHouseR.x - lw.x, uHouseR.y - lw.y), vec2(lw.x - uHouseR.z, lw.y - uHouseR.w));
        float dh = length(max(dh2, 0.0)) + min(max(dh2.x, dh2.y), 0.0);
        float rim = max(1.0 - smoothstep(0.0, 0.7, df), 1.0 - smoothstep(0.0, 0.55, dh));
        diffuseColor.rgb *= 1.0 - 0.16 * rim;
        float grain = dot(texture2D(map, vMapUv).rgb, vec3(0.3, 0.59, 0.11)) / 0.42;
        diffuseColor.rgb *= mix(1.0, grain, 0.08);`,
      )
  }
  m.customProgramCacheKey = () => 'lawn-v2'
  return m
}

/** asphalt: fine speckle flecks on the dark road surface only (the kerb and dashes stay clean) */
export function patchAsphalt(m: THREE.MeshStandardMaterial, fleck: THREE.Color) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFleck = { value: fleck }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRoadW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRoadW = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRoadW;\nuniform vec3 uFleck;\n${NOISE}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        float dark = 1.0 - smoothstep(0.08, 0.16, dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)));
        float f = step(0.83, yHash(floor(vRoadW.xz * 26.0))) * dark;
        float soft = (yNoise(vRoadW.xz * 0.9) - 0.5) * 0.08 * dark;
        diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 + soft), uFleck, f * 0.85);`,
      )
  }
  m.customProgramCacheKey = () => 'asphalt-v1'
  return m
}
