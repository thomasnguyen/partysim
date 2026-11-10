/* The shop's pictures: one small generated clay-toy icon per shopping line, game supplies included. Styled in
   shop.css and rail.css. */
import type { MapsTo } from '../shop/catalog'
import pumpkinPng from '../assets/icons/pumpkin.png'
import candlesPng from '../assets/icons/candles.png'
import ghostPng from '../assets/icons/ghost.png'
import fogPng from '../assets/icons/fog.png'
import animatronicPng from '../assets/icons/animatronic.png'
import tombstonesPng from '../assets/icons/tombstones.png'
import pathlightsPng from '../assets/icons/pathlights.png'
import stringlightsPng from '../assets/icons/stringlights.png'
import lanternsPng from '../assets/icons/lanterns.png'
import hayPng from '../assets/icons/hay.png'
import firepitPng from '../assets/icons/firepit.png'
import cobwebsPng from '../assets/icons/cobwebs.png'
import fogfluidPng from '../assets/icons/fogfluid.png'
import cupsPng from '../assets/icons/cups.png'
import pingpongPng from '../assets/icons/pingpong.png'
import glowballsPng from '../assets/icons/glowballs.png'
import toiletpaperPng from '../assets/icons/toiletpaper.png'
import carvingkitPng from '../assets/icons/carvingkit.png'
import applesPng from '../assets/icons/apples.png'
import tubPng from '../assets/icons/tub.png'
import micPng from '../assets/icons/mic.png'
import backdropPng from '../assets/icons/backdrop.png'
import glowsticksPng from '../assets/icons/glowsticks.png'
import markersPng from '../assets/icons/markers.png'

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
