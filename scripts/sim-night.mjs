#!/usr/bin/env node
// Steps the default night headless on the boot house and the samples and prints what a viewer would read off it:
// give-ups (a stuck guest picking another goal), the top gripe at 9:00, 10:05 and 11:30 pm, how many minutes hungry is
// the top gripe, average talking, plates and food line, early leavers, and whether the same seed replays the same.
//   node scripts/sim-night.mjs                     this checkout, seeds 1 and 2 (and 1031, the app's own)
//   node scripts/sim-night.mjs --root <checkout>   another checkout (a before), same houses
//   node scripts/sim-night.mjs --seeds 1031 --houses home
//   node scripts/sim-night.mjs --cues '[{"kind":"scare",...}]'   the host's cues (JSON, or a .json file); prints each one's hits
// `fp` is the Night_Fingerprint: every guest's x, y, state and mood at minutes 60, 120 and 200, hashed.
//   node scripts/sim-night.mjs --arrangement '{"drinks":{"x":3,"y":-4,"yaw":0}}'   the house rearranged (layout/arrange.ts)
// The boot house is the owner's draft (docs/local/house/my-house.plan.json, private, dev only); without it, the samples.
import { build } from 'esbuild'
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const args = process.argv.slice(2)
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d)
const here = resolve(import.meta.dirname, '..')
const root = resolve(opt('--root', here))
const plan = join(here, 'docs/local/house/my-house.plan.json')
const seeds = opt('--seeds', '1,2,1031').split(',').map(Number)
const houses = opt('--houses', 'home,cottage,longhouse,lanterncourt').split(',')
const cuesArg = opt('--cues', null)
const cues = cuesArg ? JSON.parse(cuesArg.trim().startsWith('[') ? cuesArg : (await import('node:fs')).readFileSync(cuesArg, 'utf8')) : null
// an arrangement needs a checkout that has layout/arrange.ts; without the flag, every checkout runs the house as built
const arrangement = opt('--arrangement', null)
const arranges = existsSync(join(root, 'src/layout/arrange.ts'))
if (arrangement && !arranges) throw new Error(`--arrangement: ${root} has no src/layout/arrange.ts`)

const entry = `
import { createWorld } from '${root}/src/sim/world'
import { resolveEvents } from '${root}/src/sim/places'
import { layouts } from '${root}/src/layout/samples'
import { defaultEvents } from '${root}/src/sim/types'
import { siteOf } from '${root}/src/layout/derive'
import { compilePlan } from '${root}/src/editor/compile'
import * as decor from '${root}/src/shop/decorPlan'
${arranges ? `import { arrange, carryArrangement } from '${root}/src/layout/arrange'` : 'const arrange = (L) => L, carryArrangement = (a) => a'}
export function run(planJson, houses, seeds, cues, arrangement) {
  const cases = []
  if (planJson && houses.includes('home')) cases.push(['home', compilePlan(planJson).layout])
  for (const L of layouts) if (houses.includes(L.id)) cases.push([L.id, L])
  // the store's path: the arrangement kept to what the house has, folded into the layout
  if (arrangement) for (const c of cases) c[1] = arrange(c[1], carryArrangement(arrangement, c[1]))
  const COOL = new Set(['study', 'bedroom', 'bath'])
  const out = []
  for (const [name, L] of cases) {
    // the store's default room lights: the first cool room and the garage dark
    const lights = {}
    const cool = L.rooms.find((r) => COOL.has(r.kind))
    if (cool) lights[cool.id] = { light: 'dark' }
    for (const r of L.rooms) if (r.kind === 'garage') lights[r.id] = { light: 'dark' }
    const att = siteOf(L).attraction
    // the fire pit where the yard decor draws it (older checkouts: none)
    const fp = decor.firePitOf ? decor.firePitOf(L, decor.planDecor(L, 2)) : null
    const pit = fp ? { x: fp[0], y: fp[1] } : null
    const night = (seed) => {
      const ev = defaultEvents()
      const w = createWorld(L, seed, 50, resolveEvents(ev, L, att, []), [], [], lights, pit)
      w.setAttraction(att.x, att.y, att.yaw)
      if (cues) w.setCues(cues)
      let fp = 2166136261
      const mix = (v) => { fp = Math.imul(fp ^ Math.round(v * 1e4), 16777619) >>> 0 }
      const prev = new Float32Array(1024)
      let giveUps = 0, stuckS = 0, talk = 0, talkN = 0, hungryTop = 0, maxFoodLine = 0, simMs = 0
      const at = {}
      for (let m = 1; m <= 330; m++) {
        const t0 = performance.now()
        for (let k = 0; k < 30; k++) {
          w.step()
          const g = w.guests
          for (let i = 0; i < g.count; i++) {
            const st = w.__debug.guestInfo(i).stuck
            if (prev[g.id[i]] > 7.9 && st < 0.1) giveUps++
            if (st > 2) stuckS += 1 / 30
            prev[g.id[i]] = st
          }
        }
        simMs += performance.now() - t0
        const s = w.summary()
        if (m >= 30 && m <= 300) { talk += s.talking; talkN++; if (s.topGripe === 'hungry') hungryTop++ }
        maxFoodLine = Math.max(maxFoodLine, s.foodLine ?? 0)
        if (m === 60 || m === 125 || m === 210) at[m] = (s.topGripe ?? '-') + '/' + s.foodLine + 'q/' + s.total
        if (m === 60 || m === 120 || m === 200) for (let i = 0; i < w.guests.count; i++) { const g = w.guests; mix(g.x[i]); mix(g.y[i]); mix(g.state[i]); mix(g.mood[i]) }
      }
      const s = w.summary()
      let h = 0
      for (let i = 0; i < w.guests.count; i++) h += w.guests.x[i] * 3 + w.guests.y[i] * 7
      return { giveUps, stuck: Math.round(stuckS), at, hungryTop, talk: +(talk / talkN).toFixed(1), fed: s.fed, wait: +((s.foodWaited ?? 0) / Math.max(1, s.fed ?? 0)).toFixed(1), maxFoodLine, early: s.leftEarly, served: s.served, food: (w.foodTables ?? []).map((t) => t.x.toFixed(1) + ',' + t.y.toFixed(1)).join(' '), hash: (h + (s.fed ?? 0) * 13 + s.served * 11).toFixed(3), fp: fp.toString(16), hits: w.cueLog ? Array.from(w.cueLog.hits.subarray(0, w.cueLog.n)).join(',') : '', msPerStep: +(simMs / 9900).toFixed(3) }
    }
    for (const seed of seeds) {
      const a = night(seed)
      // the same seed must replay the same night
      const b = seed === seeds[0] ? night(seed) : null
      const again = b ? b.hash === a.hash && b.fp === a.fp && b.hits === a.hits : null
      out.push({ house: name, seed, ...a, replay: again })
    }
  }
  return out
}
`
const dir = mkdtempSync(join(tmpdir(), 'sim-night-'))
writeFileSync(join(dir, 'entry.ts'), entry)
await build({ entryPoints: [join(dir, 'entry.ts')], bundle: true, platform: 'node', format: 'esm', outfile: join(dir, 'out.mjs'), logLevel: 'error' })
const { run } = await import(pathToFileURL(join(dir, 'out.mjs')).href)
const { readFileSync } = await import('node:fs')
const planJson = existsSync(plan) ? JSON.parse(readFileSync(plan, 'utf8')) : null
for (const r of run(planJson, houses, seeds, cues, arrangement ? JSON.parse(arrangement) : null)) {
  const { house, seed, giveUps, stuck, at, hungryTop, talk, fed, wait, maxFoodLine, early, served, food, hash, fp, hits, msPerStep, replay } = r
  console.log(`${house.padEnd(9)} s${String(seed).padEnd(5)} giveUps ${String(giveUps).padStart(3)} stuck ${String(stuck).padStart(4)}m | 9:00 ${at[60]} 10:05 ${at[125]} 11:30 ${at[210]} | hungryTop ${hungryTop}m | talk ${talk} | fed ${fed} wait ${wait} maxLine ${maxFoodLine} | early ${early} drinks ${served} | food@${food} | ${msPerStep}ms ${hash} fp ${fp}${cues ? ` hits ${hits}` : ''}${replay === null ? '' : replay ? ' replays' : ' REPLAY DIFFERS'}`)
}
