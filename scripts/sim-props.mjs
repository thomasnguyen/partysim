#!/usr/bin/env node
// Replays the pure party world and checks the invariants a headless run can decide.
// This is the headless replay gate, beside the Vitest suite (`npm test`): visual, audio and browser properties stay checked by looking.
//   node scripts/sim-props.mjs
import { build } from 'esbuild'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = resolve(import.meta.dirname, '..')
const entry = `
import { arrange, doorKey, isInteriorDoor } from '${root}/src/layout/arrange'
import { alongWall, siteOf } from '${root}/src/layout/derive'
import { layouts } from '${root}/src/layout/samples'
import { eventSpotOf, foodTablesOf, resolveEvents } from '${root}/src/sim/places'
import { cutOff } from '${root}/src/sim/reach'
import { siteNav } from '${root}/src/sim/siteNav'
import { defaultEvents } from '${root}/src/sim/types'
import { createWorld } from '${root}/src/sim/world'

const SEEDS = [7, 1031]
const MINUTES = [60, 120, 200]

function needsOf(layout) {
  const site = siteOf(layout)
  const needs = [
    { label: 'the drinks table', x: site.drinks.x, y: site.drinks.y },
    { label: 'the food table', x: foodTablesOf(layout, [])[0].x, y: foodTablesOf(layout, [])[0].y },
    { label: 'the reaper', x: site.attraction.x, y: site.attraction.y },
  ]
  for (const event of defaultEvents()) {
    const at = eventSpotOf(event, layout, site.attraction, [])
    if (!needs.some((need) => Math.hypot(need.x - at.x, need.y - at.y) < 0.5)) needs.push({ label: 'the ' + event.label.toLowerCase(), x: at.x, y: at.y })
  }
  for (const zone of site.zones) if (zone.kind === 'lawn') needs.push({ label: zone.y < 0 ? 'the back yard' : 'the front yard', x: zone.x, y: zone.y, w: zone.w, d: zone.d })
  return needs
}

function run(layout, seed) {
  const site = siteOf(layout)
  const world = createWorld(layout, seed, 50, resolveEvents(defaultEvents(), layout, site.attraction), [], [])
  world.setAttraction(site.attraction.x, site.attraction.y, site.attraction.yaw)
  const nav = siteNav(layout)
  let fingerprint = 2166136261
  let badCell = false
  for (let minute = 1; minute <= 200; minute++) {
    for (let step = 0; step < 30; step++) {
      world.step()
      const guests = world.guests
      for (let i = 0; i < guests.count; i++) {
        const col = world.grid.colOf(guests.x[i])
        const row = world.grid.rowOf(guests.y[i])
        if (!world.grid.inBounds(col, row) || world.grid.isBlocked(guests.x[i], guests.y[i]) || !nav.reachable[world.grid.cellIndex(col, row)]) badCell = true
      }
    }
    if (MINUTES.includes(minute)) {
      const guests = world.guests
      for (let i = 0; i < guests.count; i++) {
        fingerprint = Math.imul(fingerprint ^ Math.round(guests.x[i] * 1e4), 16777619) >>> 0
        fingerprint = Math.imul(fingerprint ^ Math.round(guests.y[i] * 1e4), 16777619) >>> 0
        fingerprint = Math.imul(fingerprint ^ guests.state[i], 16777619) >>> 0
        fingerprint = Math.imul(fingerprint ^ guests.mood[i], 16777619) >>> 0
      }
    }
  }
  return { fingerprint: fingerprint.toString(16), badCell }
}

export function check() {
  const out = []
  let replayOk = true
  let cellOk = true
  let accepted = 0
  let refused = 0
  let doorsOk = true
  for (const layout of layouts) {
    for (const seed of SEEDS) {
      const first = run(layout, seed)
      const second = run(layout, seed)
      if (first.fingerprint !== second.fingerprint) replayOk = false
      if (first.badCell || second.badCell) cellOk = false
    }
    for (const wall of layout.walls) for (const opening of wall.openings ?? []) {
      if (!isInteriorDoor(wall, opening)) continue
      const key = doorKey(wall, opening)
      const after = arrange(layout, { doorsShut: [key] })
      const lost = cutOff(layout, after, needsOf(after))
      if (lost.length) {
        refused++
        continue
      }
      accepted++
      const [x, y] = alongWall(wall, opening.at)
      const result = run(after, 1031)
      if (!siteNav(after).grid.isBlocked(x, y) || result.badCell) doorsOk = false
    }
  }
  out.push({ spec: 'playable-night Property 1', name: 'same seed replays the pure night', pass: replayOk })
  out.push({ spec: 'playable-night Property 4', name: 'accepted shut doors block their opening without stranding the default night', pass: doorsOk, detail: accepted + ' accepted, ' + refused + ' refused' })
  out.push({ spec: 'playable-night Property 4', name: 'simulated guests stay on reachable, unblocked cells', pass: cellOk })
  return out
}
`

const dir = mkdtempSync(join(tmpdir(), 'sim-props-'))
writeFileSync(join(dir, 'entry.ts'), entry)
await build({ entryPoints: [join(dir, 'entry.ts')], bundle: true, platform: 'node', format: 'esm', outfile: join(dir, 'out.mjs'), logLevel: 'error' })
const { check } = await import(pathToFileURL(join(dir, 'out.mjs')).href)
const results = check()
let failed = false
for (const result of results) {
  const status = result.pass ? 'PASS' : 'FAIL'
  console.log(`${status} ${result.spec} — ${result.name}${result.detail ? ` (${result.detail})` : ''}`)
  failed ||= !result.pass
}
if (failed) process.exitCode = 1
