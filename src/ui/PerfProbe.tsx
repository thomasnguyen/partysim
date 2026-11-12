// The ?perf probe: frame numbers on window.__perf, which .claude/skills/perf/scripts/probe.mjs reads, and a HUD chip.
import { useEffect, useRef } from 'react'
import type * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { simFrame } from '../sim/host'
import './perf.css'

/** Inside the Canvas. Enabled with ?perf: publishes fps / frame ms / draw calls to window.__perf and a HUD chip. */
export function PerfProbe() {
  const gl = useThree((s) => s.gl)
  const frames = useRef(0)
  // 0 until the first frame starts the first window
  const t0 = useRef(0)
  const el = useRef<HTMLDivElement | null>(null)
  const renderAcc = useRef(0)
  const simAcc = useRef(0)
  // time the CPU side of gl.render (draw submission); GPU time is not observable from JS
  // the post chain renders several passes per frame, so totals are kept across them and reset once per frame
  const last = useRef({ calls: 0, tris: 0 })
  // the renderer is three's, not React's: the probe patches it and puts it back on unmount
  useEffect(() => {
    // oxlint-disable-next-line react/immutability
    gl.info.autoReset = false
    return () => {
      gl.info.autoReset = true
    }
  }, [gl])
  useFrame(() => {
    last.current.calls = gl.info.render.calls
    last.current.tris = gl.info.render.triangles
    gl.info.reset()
  }, -100)
  useEffect(() => {
    const orig = gl.render.bind(gl)
    // oxlint-disable-next-line react/immutability
    gl.render = ((scene: THREE.Scene, camera: THREE.Camera) => {
      const t = performance.now()
      orig(scene, camera)
      renderAcc.current += performance.now() - t
    })
    return () => {
      gl.render = orig
    }
  }, [gl])
  useEffect(() => {
    const d = document.createElement('div')
    d.className = 'perf'
    d.setAttribute('data-testid', 'perf')
    document.body.appendChild(d)
    el.current = d
    window.__perf = { fps: 0, ms: 0, renderMs: 0, simMs: 0, calls: 0, tris: 0, samples: 0 }
    return () => {
      d.remove()
    }
  }, [])
  useFrame(() => {
    frames.current++
    simAcc.current += simFrame.simMs
    const now = performance.now()
    if (!t0.current) t0.current = now
    const dt = now - t0.current
    if (dt >= 500) {
      const fps = (frames.current * 1000) / dt
      const p = window.__perf!
      p.fps = Math.round(fps)
      p.ms = Math.round((dt / frames.current) * 10) / 10
      p.renderMs = Math.round((renderAcc.current / frames.current) * 100) / 100
      p.simMs = Math.round((simAcc.current / frames.current) * 100) / 100
      renderAcc.current = 0
      simAcc.current = 0
      p.calls = last.current.calls
      p.tris = last.current.tris
      p.samples++
      p.dpr = gl.getPixelRatio()
      if (el.current) el.current.textContent = `${p.fps} fps · ${p.ms} ms frame · ${p.renderMs} ms draw · ${p.simMs} ms sim · ${p.calls} calls · ${(p.tris / 1000).toFixed(0)}k tris · ${p.dpr}x`
      frames.current = 0
      t0.current = now
    }
  })
  return null
}
