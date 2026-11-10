// Saves one product photo per catalog item into gitignored docs/local/previews/products/<id>.jpg, where the
// dev server's /__local/previews route serves them to the photo preview's shopping rail. Image URLs were read
// off each retailer's product page (og:image) on 2026-11-08. Private files only: nothing here is bundled.
//   node scripts/product-images.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const OUT = resolve(import.meta.dirname, '../docs/local/previews/products')
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'

const IMAGES = {
  'jack-o-lanterns': 'https://images.thdstatic.com/productImages/bc7a3466-9ccf-4093-beac-3e207b077b3d/svn/northlight-halloween-props-35681652-64_1000.jpg',
  'led-tapers': 'https://target.scene7.com/is/image/Target/GUEST_bf65fcc5-ac98-43cf-879c-1bc3a1b426b9?wid=800&hei=800&fmt=jpeg&qlt=85',
  'flying-ghost': 'https://spirit.scene7.com/is/image/Spirit/01031509-a?wid=800&hei=800&fmt=jpeg&qlt=85',
  'fog-400': 'https://images.thdstatic.com/productImages/6b63680ac9764aaa86baffc3656c7955/svn/eliminator-lighting-fog-machines-vf400ep-64_1000.jpg',
  'path-lights': 'https://images.thdstatic.com/productImages/b6a3f152-3f75-4df7-af44-45c894d17be9/svn/black-gigalumi-path-lights-p-l-yd-wh1-64_1000.jpg',
  'string-lights': 'https://images.thdstatic.com/productImages/9654f0c0-ef62-45c1-a153-3149d4a09e5e/svn/rgb-westinghouse-string-lights-rmthdsl009601hr-64_1000.jpg',
  'solar-lanterns': 'https://target.scene7.com/is/image/Target/GUEST_4d256bde-eea8-477a-bc71-2aea75c91aec?wid=800&hei=800&fmt=jpeg&qlt=85',
  tombstones: 'https://m.media-amazon.com/images/I/91Bgmk3UHJL._AC_SL800_.jpg',
  webbing: 'https://spirit.scene7.com/is/image/Spirit/07935927-a?wid=800&hei=800&fmt=jpeg&qlt=85',
  'straw-bale': 'https://mobileimages.lowes.com/productimages/5d1f9938-ee33-4027-b107-3c3cff904d2f/83044915.jpeg?size=pdhz',
  'fire-pit': 'https://mobileimages.lowes.com/productimages/676facdf-de39-464b-b737-084fb8706769/67930334.jpeg?size=pdhz',
  reaper: 'https://images.thdstatic.com/productImages/bdef69c5-67dc-40f8-a3da-008cfc42a032/svn/joyfy-halloween-animatronics-and-giants-16557-64_1000.jpg',
  'fog-1200': 'https://images.thdstatic.com/productImages/5ae6987de233412593f61fd12f442e31/svn/justincity-fog-machines-025sa1128d-64_1000.jpg',
  'fog-fluid': 'https://spirit.scene7.com/is/image/Spirit/00191858-a?wid=800&hei=800&fmt=jpeg&qlt=85',
}

mkdirSync(OUT, { recursive: true })
for (const [id, url] of Object.entries(IMAGES)) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'image/jpeg,image/*' } })
  if (!res.ok) {
    console.error(`${id}: ${res.status}`)
    continue
  }
  writeFileSync(resolve(OUT, `${id}.jpg`), Buffer.from(await res.arrayBuffer()))
  console.log(`${id}: saved`)
}
