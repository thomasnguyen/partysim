/* The shop's pictures: one small generated clay-toy icon per shopping line, game supplies included. Styled in
   shop.css and rail.css. */
import type { MapsTo } from '../shop/catalog'
import pumpkinPng from '../assets/icons/pumpkin.webp'
import candlesPng from '../assets/icons/candles.webp'
import ghostPng from '../assets/icons/ghost.webp'
import fogPng from '../assets/icons/fog.webp'
import animatronicPng from '../assets/icons/animatronic.webp'
import tombstonesPng from '../assets/icons/tombstones.webp'
import pathlightsPng from '../assets/icons/pathlights.webp'
import stringlightsPng from '../assets/icons/stringlights.webp'
import lanternsPng from '../assets/icons/lanterns.webp'
import hayPng from '../assets/icons/hay.webp'
import firepitPng from '../assets/icons/firepit.webp'
import cobwebsPng from '../assets/icons/cobwebs.webp'
import fogfluidPng from '../assets/icons/fogfluid.webp'
import cupsPng from '../assets/icons/cups.webp'
import pingpongPng from '../assets/icons/pingpong.webp'
import glowballsPng from '../assets/icons/glowballs.webp'
import toiletpaperPng from '../assets/icons/toiletpaper.webp'
import carvingkitPng from '../assets/icons/carvingkit.webp'
import applesPng from '../assets/icons/apples.webp'
import tubPng from '../assets/icons/tub.webp'
import micPng from '../assets/icons/mic.webp'
import backdropPng from '../assets/icons/backdrop.webp'
import glowsticksPng from '../assets/icons/glowsticks.webp'
import markersPng from '../assets/icons/markers.webp'

/** every placeable's generated toy icon; a new MapsTo (a new game supply too) fails the build until it has one */
const TOY_ICON: Record<MapsTo, string> = {
  'prop:pumpkin': pumpkinPng,
  'prop:candle': candlesPng,
  'prop:ghost': ghostPng,
  'prop:fog': fogPng,
  'yard:fogmachine': fogPng,
  reaper: animatronicPng,
  'decor:tombstones': tombstonesPng,
  'yard:pathlights': pathlightsPng,
  'decor:stringlights': stringlightsPng,
  'decor:lanterns': lanternsPng,
  'decor:hay': hayPng,
  'decor:firepit': firepitPng,
  'decor:cobwebs': cobwebsPng,
  'supply:fogfluid': fogfluidPng,
  'supply:cups': cupsPng,
  'supply:pingpong': pingpongPng,
  'supply:glowballs': glowballsPng,
  'supply:toiletpaper': toiletpaperPng,
  'supply:carvingkit': carvingkitPng,
  'supply:apples': applesPng,
  'supply:tub': tubPng,
  'supply:mic': micPng,
  'supply:backdrop': backdropPng,
  'supply:glowsticks': glowsticksPng,
  'supply:markers': markersPng,
}

/** a shop line's 28 px picture, by the placeable it buys */
export function ShopPicture({ to }: { to: MapsTo }) {
  const src = TOY_ICON[to]
  // the fog cloud is wide and low: let it fill the tile's width
  return <img className={`shop__pic${src === fogPng ? ' is-wide' : ''}`} src={src} alt="" width={28} height={28} draggable={false} />
}
