#!/usr/bin/env node
// Writes solid-colour placeholder previews for a sample house: node scripts/placeholder-previews.mjs lanterncourt
// Real generated photos overwrite these files by name. The "before" files are .jpg by name but hold PNG bytes; browsers sniff the content.
import { mkdirSync, writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const id = process.argv[2] ?? 'lanterncourt'
const dir = new URL(`../public/samples/${id}/previews/`, import.meta.url).pathname
const rooms = ['front', 'back', 'living', 'kitchen', 'dining', 'study', 'entry']
const looks = { 'pumpkin-patch': [196, 98, 28], graveyard: [70, 84, 92], 'full-haunt': [96, 40, 120] }

const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
const chunk = (t, d) => { const o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length, 0); o.write(t, 4, 'latin1'); d.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + d.length)), 8 + d.length); return o }
const png = (w, h, [r, g, b]) => {
  const row = Buffer.alloc(1 + w * 3); for (let x = 0; x < w; x++) row.set([r, g, b], 1 + x * 3)
  const raw = Buffer.concat(Array.from({ length: h }, () => row))
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

mkdirSync(dir, { recursive: true })
const manifest = { rooms: {} }
for (const room of rooms) {
  // a .jpg name holding PNG bytes: browsers sniff the content, and the real JPEG overwrites it
  writeFileSync(dir + `${room}-before.jpg`, png(160, 100, [150, 140, 120]))
  const after = {}
  for (const [look, c] of Object.entries(looks)) {
    writeFileSync(dir + `${room}-${look}.png`, png(160, 100, c))
    after[look] = { url: `${room}-${look}.png`, items: [] }
  }
  manifest.rooms[room] = { before: `${room}-before.jpg`, after }
}
writeFileSync(dir + 'manifest.json', JSON.stringify(manifest, null, 2) + '\n')
console.log(`wrote ${rooms.length * 4 + 1} files to ${dir}`)
