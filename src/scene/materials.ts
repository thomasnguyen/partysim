// Module-level matte materials. Shared by everything; never disposed.
import * as THREE from 'three'

const matte = (color: string, roughness = 0.85) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 })

/**
 * Darken a material toward `bottom` below `h1` (object-space y), so walls read as volumes: clay at the
 * foot, the material's own colour at the top. One shader patch, no extra geometry.
 */
export function heightGradient(m: THREE.MeshStandardMaterial, bottom: string, h0: number, h1: number) {
  const top = m.color.clone()
  const b = new THREE.Color(bottom)
  const mul = new THREE.Color(b.r / Math.max(top.r, 1e-4), b.g / Math.max(top.g, 1e-4), b.b / Math.max(top.b, 1e-4))
  m.onBeforeCompile = (s) => {
    s.uniforms.uGradMul = { value: mul }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vGradY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGradY = position.y;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGradY;\nuniform vec3 uGradMul;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\ndiffuseColor.rgb *= mix(uGradMul, vec3(1.0), smoothstep(${h0.toFixed(3)}, ${h1.toFixed(3)}, vGradY));`,
      )
  }
  m.customProgramCacheKey = () => `grad:${bottom}:${h0}:${h1}`
  return m
}

export const mats = {
  wall: heightGradient(matte('#f6d3b8', 0.88), '#c98a74', -0.1, 1.9),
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
