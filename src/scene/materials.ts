// Module-level matte materials. Shared by everything; never disposed.
import * as THREE from 'three'
import { fileTexture } from './textures'
import paintUrl from '../assets/textures/paint-strokes.webp'
import plasterUrl from '../assets/textures/plaster.webp'
import boardsUrl from '../assets/textures/floor-boards.webp'

const flat = (color: string, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 })
/** a flat colour under the hand-painted brush strokes */
const matte = (color: string, roughness = 0.85) => painted(flat(color, roughness))

/** sample a tiling texture from object space on the three axes, weighted by the face's normal: no UVs needed */
const TRIPLANAR_GLSL = /* glsl */ `
  float triplanar(sampler2D map, vec3 p, vec3 n, float tile) {
    vec3 w = pow(abs(normalize(n)), vec3(4.0));
    w /= (w.x + w.y + w.z);
    vec3 q = p / tile;
    return texture2D(map, q.zy).g * w.x + texture2D(map, q.xz).g * w.y + texture2D(map, q.xy).g * w.z;
  }
`

/**
 * Hand-painted finish for the toy's flat-coloured parts: brush strokes (a generated greyscale texture, mid-grey
 * on average) multiplied over whatever colour the part already has. One texture for every merged mesh.
 * `tile` is metres per repeat; `strength` 0..1.
 */
export function painted<M extends THREE.MeshStandardMaterial>(m: M, strength = 0.85, tile = 1.6): M {
  const tex = fileTexture(paintUrl, { mirror: true, color: false })
  m.onBeforeCompile = (s) => {
    s.uniforms.uPaint = { value: tex }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPaintP;\nvarying vec3 vPaintN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaintP = position;\nvPaintN = normal;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPaintP;\nvarying vec3 vPaintN;\nuniform sampler2D uPaint;\n${TRIPLANAR_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\ndiffuseColor.rgb *= mix(1.0, 1.0 + (triplanar(uPaint, vPaintP, vPaintN, ${tile.toFixed(2)}) / 0.518 - 1.0) * 2.6, ${strength.toFixed(2)});`,
      )
  }
  m.customProgramCacheKey = () => `painted:${strength}:${tile}`
  return m
}

/** value noise in object space, shared by the plaster and floor patches */
const NOISE_GLSL = /* glsl */ `
  float gh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float gnoise(vec3 p){
    vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(gh(i), gh(i + vec3(1,0,0)), f.x), mix(gh(i + vec3(0,1,0)), gh(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(gh(i + vec3(0,0,1)), gh(i + vec3(1,0,1)), f.x), mix(gh(i + vec3(0,1,1)), gh(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
`

/**
 * Hand-plastered walls from one shader patch, no extra geometry: clay at the foot rising to the material's own
 * colour (`bottom`, between `h0` and `h1` in object-space y), a painted skirting band at the floor, a paler
 * coping on every face that looks up (so each wall top reads as a cap), and a trowelled mottle so the big
 * faces are never one flat fill.
 */
export function heightGradient(m: THREE.MeshStandardMaterial, bottom: string, h0: number, h1: number) {
  const top = m.color.clone()
  const b = new THREE.Color(bottom)
  const mul = new THREE.Color(b.r / Math.max(top.r, 1e-4), b.g / Math.max(top.g, 1e-4), b.b / Math.max(top.b, 1e-4))
  m.onBeforeCompile = (s) => {
    s.uniforms.uGradMul = { value: mul }
    s.uniforms.uPlaster = { value: fileTexture(plasterUrl, { mirror: true, color: false }) }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlasterP;\nvarying vec3 vPlasterN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlasterP = position;\nvPlasterN = normal;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPlasterP;\nvarying vec3 vPlasterN;\nuniform vec3 uGradMul;\nuniform sampler2D uPlaster;\n${NOISE_GLSL}\n${TRIPLANAR_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        diffuseColor.rgb *= mix(uGradMul, vec3(1.0), smoothstep(${h0.toFixed(3)}, ${h1.toFixed(3)}, vPlasterP.y));
        // trowel marks: a broad mottle and a fine tooth
        float mottle = gnoise(vPlasterP * 1.7) * 0.6 + gnoise(vPlasterP * 5.3 + 7.0) * 0.4;
        float trowel = triplanar(uPlaster, vPlasterP, vPlasterN, 2.2);
        diffuseColor.rgb *= 1.0 + (mottle - 0.5) * 0.07 + (trowel / 0.788 - 1.0) * 2.4;
        // the coping: faces that look up are the wall's cut top, a shade paler and warmer
        float up = smoothstep(0.35, 0.8, vPlasterN.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.925, 0.84), up * 0.7);
        // the skirting: a painted band at the floor, with a hairline above it
        float side = 1.0 - smoothstep(0.2, 0.5, abs(vPlasterN.y));
        float band = (1.0 - smoothstep(0.27, 0.282, vPlasterP.y)) * step(0.004, vPlasterP.y) * side;
        float line = smoothstep(0.282, 0.29, vPlasterP.y) * (1.0 - smoothstep(0.315, 0.323, vPlasterP.y)) * side;
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.72, 0.58, 0.62), band);
        diffuseColor.rgb *= 1.0 + line * 0.09;`,
      )
  }
  m.customProgramCacheKey = () => `plaster:${bottom}:${h0}:${h1}`
  return m
}

export type FloorStyle = 'planks' | 'checker' | 'tile'
/**
 * A room's floor as laid boards (or a kitchen's checker, a bathroom's small tile), drawn from world position in
 * the shader: each board its own shade with a staggered butt joint, so the floor is a floor and never a hole.
 */
export function floorFinish(m: THREE.MeshStandardMaterial, style: FloorStyle) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uBoards = { value: fileTexture(boardsUrl, { mirror: true }) }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFloorP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFloorP = position;')
    const body =
      style === 'planks'
        ? `// generated floorboards laid in world space; the material's colour is the stain over them
           vec3 boards = texture2D(uBoards, vFloorP.xz / 1.9).rgb;
           diffuseColor.rgb = boards * (diffuseColor.rgb / vec3(0.107, 0.033, 0.08)) * 0.9;`
        : `float T = ${style === 'checker' ? '0.46' : '0.24'};
           vec2 cell = floor(vFloorP.xz / T);
           vec2 f = fract(vFloorP.xz / T);
           float odd = mod(cell.x + cell.y, 2.0);
           float gap = 1.0 - smoothstep(0.0, 0.035, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)));
           float tone = gh(vec3(cell, 5.0));
           diffuseColor.rgb *= mix(${style === 'checker' ? '0.62' : '0.9'}, 1.22, odd) + (tone - 0.5) * 0.06;
           diffuseColor.rgb *= 1.0 - gap * 0.3;`
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vFloorP;\nuniform sampler2D uBoards;\n${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${body}`)
  }
  m.customProgramCacheKey = () => `floor:${style}`
  return m
}

export const mats = {
  wall: heightGradient(flat('#f6d3b8', 0.88), '#c98a74', -0.1, 1.9),
  plinth: matte('#de9f8c', 0.9),
  plinthLow: matte('#b9706f', 0.92),
  trim: matte('#5b3145'),
  doorWood: new THREE.MeshStandardMaterial({ color: '#8a4a3c', roughness: 0.85, metalness: 0, emissive: '#b5521f', emissiveIntensity: 0 }),
  knob: matte('#d9843e', 0.6),
  step: matte('#a8666a', 0.92),
  shrub: new THREE.MeshStandardMaterial({ color: '#5f8a3e', roughness: 0.95, flatShading: true, emissive: '#22342a', emissiveIntensity: 1 }),
  apricot: matte('#f4a066'),
  apricotDeep: matte('#e0814c'),
  clay: matte('#c7795a'),
  clayDark: matte('#a65f4f'),
  cream: matte('#f2d6b8'),
  lavender: matte('#9c86bc'),
  lavenderDeep: matte('#7c6a9e'),
  rug: matte('#e07b55', 0.95),
  rugCool: matte('#8d6f9f', 0.95),
  ink: matte('#3a2235'),
  canopyOlive: new THREE.MeshStandardMaterial({ color: '#5f8b3c', roughness: 0.95, metalness: 0, flatShading: true, emissive: '#2a3a4a', emissiveIntensity: 0 }),
  canopyRust: new THREE.MeshStandardMaterial({ color: '#c8682c', roughness: 0.95, metalness: 0, flatShading: true, emissive: '#5a3224', emissiveIntensity: 0 }),
}
