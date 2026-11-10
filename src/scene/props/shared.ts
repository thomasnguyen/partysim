// Shared prop geometry and materials. All glow is driven from one place: updatePropMaterials.
import * as THREE from 'three'
import { glowTexture } from '../textures'
import { smoothstep, lerp } from '../env'

const RIBS = 10
const ribR = (theta: number) => 1 + 0.085 * Math.pow(Math.abs(Math.cos((theta * RIBS) / 2)), 0.7)
const Y_SQUASH = 0.82

const lazy = <T,>(make: () => T) => {
  let v: T | null = null
  return () => (v ??= make())
}

export const pumpkinBody = lazy(() => {
  const g = new THREE.SphereGeometry(1, 20, 11).toNonIndexed()
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const R = ribR(Math.atan2(x, z))
    // dimple the crown so the stem sits in a dent
    const dimple = 1 - 0.22 * Math.pow(Math.abs(y), 6)
    p.setXYZ(i, x * R, y * Y_SQUASH * dimple, z * R)
  }
  g.computeVertexNormals()
  return g
})

export const pumpkinStem = lazy(() => {
  const g = new THREE.CylinderGeometry(0.11, 0.2, 0.42, 6, 2)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.21
    p.setX(i, p.getX(i) + t * t * 0.42)
  }
  const out = g.toNonIndexed()
  out.computeVertexNormals()
  return out
})

/** map a face coordinate on the sphere's front to the ridged surface, lifted slightly clear of it */
const onSurface = (x: number, y: number): [number, number, number] => {
  const lat = Math.asin(Math.max(-1, Math.min(1, y)))
  const cl = Math.cos(lat)
  const lon = Math.asin(Math.max(-1, Math.min(1, x / Math.max(cl, 0.01))))
  const R = ribR(lon) * 1.035
  return [Math.sin(lon) * cl * R, Math.sin(lat) * Y_SQUASH * 1.03, Math.cos(lon) * cl * R]
}

const faceGeo = (variant: number) => {
  const v: number[] = []
  const tri = (a: [number, number], b: [number, number], c: [number, number]) => {
    v.push(...onSurface(...a), ...onSurface(...b), ...onSurface(...c))
  }
  // triangular eyes, a little nose
  const ey = variant === 1 ? 0.3 : 0.26
  const es = variant === 1 ? 0.22 : 0.19
  const slant = variant === 1 ? 0.07 : 0
  tri([-0.2 - es, ey], [-0.2 + es * 0.7, ey - slant], [-0.24, ey + es * 1.15])
  tri([0.2 - es * 0.7, ey - slant], [0.2 + es, ey], [0.24, ey + es * 1.15])
  tri([-0.075, 0.03], [0.075, 0.03], [0, 0.16])
  // mouth: a curved strip with square teeth notched out
  const cols = 12
  const half = 0.58
  const teeth = variant === 1 ? [3, 8] : [2, 6, 9]
  for (let i = 0; i < cols; i++) {
    const x0 = -half + (2 * half * i) / cols
    const x1 = -half + (2 * half * (i + 1)) / cols
    const curve = (x: number) => -0.2 - 0.17 * (1 - (x / half) * (x / half))
    const thick = (x: number) => 0.2 * Math.sqrt(Math.max(0, 1 - Math.pow(x / half, 2)))
    const tooth = teeth.includes(i)
    const b0 = curve(x0) - thick(x0) * 0.55
    const b1 = curve(x1) - thick(x1) * 0.55
    const t0 = curve(x0) + thick(x0) * 0.55 - (tooth ? 0.075 : 0)
    const t1 = curve(x1) + thick(x1) * 0.55 - (tooth ? 0.075 : 0)
    tri([x0, b0], [x1, b1], [x1, t1])
    tri([x0, b0], [x1, t1], [x0, t0])
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  g.computeVertexNormals()
  return g
}
const faces = [lazy(() => faceGeo(0)), lazy(() => faceGeo(1))]
export const pumpkinFace = (variant: number) => faces[variant % 2]()

/** sheet ghost: a lathe with a flared, wavy hem */
export const ghostBody = lazy(() => {
  const pts: THREE.Vector2[] = []
  const profile: [number, number][] = [
    [0.001, 1.0], [0.1, 0.985], [0.2, 0.93], [0.28, 0.84], [0.32, 0.72], [0.335, 0.58], [0.35, 0.42], [0.38, 0.26], [0.42, 0.12], [0.47, 0],
  ]
  for (const [r, y] of profile) pts.push(new THREE.Vector2(r, y))
  const g = new THREE.LatheGeometry(pts, 22)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const k = Math.max(0, 1 - y / 0.42)
    const th = Math.atan2(x, z)
    const wav = Math.cos(th * 6)
    const s = 1 + wav * 0.1 * k
    p.setXYZ(i, x * s, y + wav * 0.05 * k, z * s)
  }
  g.computeVertexNormals()
  return g
})

const matte = (color: string, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 })

export const propMats = {
  pumpkin: new THREE.MeshStandardMaterial({ color: '#e96f1e', roughness: 0.72, metalness: 0, emissive: '#b5430a', emissiveIntensity: 0 }),
  stem: matte('#5e5a2c', 0.9),
  carved: new THREE.MeshStandardMaterial({ color: '#3a1a12', roughness: 1, metalness: 0, emissive: '#ff9016', emissiveIntensity: 0 }),
  wax: new THREE.MeshStandardMaterial({ color: '#f5e2c2', roughness: 0.7, metalness: 0, emissive: '#ff9c4a', emissiveIntensity: 0 }),
  sheet: new THREE.MeshStandardMaterial({ color: '#f8f1ea', roughness: 0.75, metalness: 0, emissive: '#b9a8f0', emissiveIntensity: 0, side: THREE.DoubleSide }),
  eye: new THREE.MeshBasicMaterial({ color: '#2a1630' }),
  flame: new THREE.MeshBasicMaterial({ color: '#ffb547', toneMapped: false, transparent: true, opacity: 0.6 }),
  pumpkinHalo: new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#ff8e36', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  candleHalo: new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#ffae55', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
}

/**
 * The stare: every carved face (step and toy pumpkins, and the instanced gate pumpkins, which share this material)
 * swings round its pumpkin to face the camera. One uniform, done in the vertex shader, so it costs no draw call and
 * no per-pumpkin work: the camera's facing is taken into each pumpkin's own space and the face turns about its
 * upright axis by `uStare` of the way there.
 */
const stareTurn = { value: 0 }
propMats.carved.onBeforeCompile = (shader) => {
  shader.uniforms.uStare = stareTurn
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nuniform float uStare;')
    .replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
      mat3 stM = mat3( modelMatrix );
      #ifdef USE_INSTANCING
        stM = stM * mat3( instanceMatrix );
      #endif
      // the camera's +Z (towards the viewer) in world space, then in the pumpkin's own space
      vec3 stCam = transpose( stM ) * vec3( viewMatrix[ 0 ][ 2 ], viewMatrix[ 1 ][ 2 ], viewMatrix[ 2 ][ 2 ] );
      float stYaw = uStare * atan( stCam.x, stCam.z );
      float stC = cos( stYaw );
      float stS = sin( stYaw );
      objectNormal = vec3( stC * objectNormal.x + stS * objectNormal.z, objectNormal.y, stC * objectNormal.z - stS * objectNormal.x );`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      transformed = vec3( stC * transformed.x + stS * transformed.z, transformed.y, stC * transformed.z - stS * transformed.x );
      // lift the face a touch while it turns, so it rides over the ribs instead of sinking into them
      transformed.xz *= 1.0 + 0.06 * uStare;`,
    )
}

const CARVED_GLOW = new THREE.Color('#ff9016')
const CARVED_STARE = new THREE.Color('#ffd27a')

/** called once per frame from the env driver; `stare` is the trailer's pumpkin stare (0 outside it), `turn` false under reduced motion */
export function updatePropMaterials(h: number, stare = 0, turn = true) {
  const k = smoothstep(0.15, 0.85, h)
  stareTurn.value = turn ? stare : 0
  // the eyes run hot while they stare
  propMats.carved.emissive.copy(CARVED_GLOW).lerp(CARVED_STARE, stare * 0.7)
  propMats.carved.emissiveIntensity = k * 2.1 * (1 + stare * 0.9)
  propMats.pumpkin.emissiveIntensity = k * 0.55
  propMats.wax.emissiveIntensity = k * 0.35
  propMats.sheet.emissiveIntensity = lerp(0, 0.34, k)
  propMats.flame.opacity = lerp(0.55, 1, k)
  propMats.pumpkinHalo.opacity = k * 0.55
  propMats.candleHalo.opacity = k * 0.6
}
