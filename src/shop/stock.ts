// The hand-typed stock and price file: what the owner read off each retailer's page, by product id then retailer. The app never writes it. How to edit it: docs/stock-instructions.md
import type { ProductId } from './catalog'

export type Retailer = 'home-depot' | 'lowes' | 'spirit-halloween'

export type StockStatus = 'in' | 'out' | 'unknown'

type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'

type Year = `20${Digit}${Digit}`
type Month = '01' | '02' | '03' | '04' | '05' | '06' | '07' | '08' | '09' | '10' | '11' | '12'
type Day = `${'0' | '1' | '2' | '3'}${Digit}`

/**
 * a calendar date as the owner writes it: YYYY-MM-DD. Years 2000 to 2099 only: a full four-digit
 * union would exceed TypeScript's union size limit. Day 00 to 39 is a shape check, not a calendar check.
 */
export type IsoDay = `${Year}-${Month}-${Day}`

/** the product and retailer are the keys that hold it, so the entry repeats neither */
export interface StockEntry {
  /** the product page on that retailer's site, for the same pack the catalog prices */
  url: string
  /** US dollars for that pack, as the page shows it */
  price: number
  stock: StockStatus
  checkedOn: IsoDay
  /** optional store name or ZIP label */
  store?: string
}

/** keyed by product id, then retailer: a duplicate pair or an unknown id is a build error */
export type StockMap = Partial<Record<ProductId, Partial<Record<Retailer, StockEntry>>>>

// Hand checks from .kiro/specs/retailer-inventory-dashboard/stock-checks.md ("Ready for STOCK"), read 2026-11-12. Online availability only; no store recorded.
export const STOCK: StockMap = {
  'jack-o-lanterns': {
    'home-depot': {
      url: 'https://www.homedepot.com/p/Northlight-LED-Lighted-Jack-O-Lantern-Outdoor-Halloween-Decorations-Set-of-3-35681652/330880111',
      price: 75.98,
      stock: 'in',
      checkedOn: '2026-11-12',
    },
  },
  'flying-ghost': {
    'spirit-halloween': {
      url: 'https://www.spirithalloween.com/product/small-flying-ghost-decorations/55717.uts',
      price: 19.99,
      stock: 'in',
      checkedOn: '2026-11-12',
    },
  },
  'fog-400': {
    'home-depot': {
      url: 'https://www.homedepot.com/p/Eliminator-Lighting-VF400EP-400-Watt-Fog-Machine-with-Remote-VF400EP/330335507',
      price: 72.99,
      stock: 'in',
      checkedOn: '2026-11-12',
    },
  },
  'path-lights': {
    'home-depot': {
      url: 'https://www.homedepot.com/p/GIGALUMI-Solar-Black-integrated-LED-Path-Light-with-Waterproof-8-Pack-P-L-YD-WH1/316609782',
      price: 27.85,
      stock: 'in',
      checkedOn: '2026-11-12',
    },
  },
  'string-lights': {
    'home-depot': {
      url: 'https://www.homedepot.com/p/Westinghouse-24-Bulbs-48-ft-Indoor-Outdoor-Plug-in-Color-Changing-LED-Edison-String-Light-RMTHDSL009601HR/336065177',
      price: 59.98,
      stock: 'in',
      checkedOn: '2026-11-12',
    },
  },
  webbing: {
    'spirit-halloween': {
      url: 'https://www.spirithalloween.com/product/wicked-webbing/285558.uts',
      price: 21.99,
      stock: 'in',
      checkedOn: '2026-11-12',
    },
  },
  'straw-bale': {
    lowes: {
      url: 'https://www.lowes.com/pd/EZ-Straw-Decorative-Straw-Bale-Lightweight-No-Mess-Hay-Bale-for-Fall-Halloween-Decor/9035721',
      price: 24.33,
      stock: 'in',
      checkedOn: '2026-11-12',
    },
  },
  'fire-pit': {
    lowes: {
      url: 'https://www.lowes.com/pd/allen-roth-Aspen-32-In-Deep-Bowl-Fire-Pit/5005330887',
      price: 129.0,
      stock: 'in',
      checkedOn: '2026-11-12',
    },
  },
  reaper: {
    'home-depot': {
      url: 'https://www.homedepot.com/p/Joyfy-7-ft-Grim-Reaper-Skeleton-Halloween-Decoration-w-Scythe-Light-and-IR-Sensor-Animatronic-Indoor-Covered-Outdoor-Prop-16557/335367412',
      price: 249.99,
      stock: 'in',
      checkedOn: '2026-11-12',
    },
  },
  'fog-1200': {
    'home-depot': {
      url: 'https://www.homedepot.com/p/Justincity-1200-Watt-Fog-Machine-with-1-Gallon-Tank-and-Remote-Control-for-Halloween-Party-and-Stage-Decor-025SA1128D/337827779',
      price: 199.0,
      stock: 'in',
      checkedOn: '2026-11-12',
    },
  },
  'fog-fluid': {
    'spirit-halloween': {
      url: 'https://www.spirithalloween.com/product/fog-machine-fluid-gallon/3739.uts',
      price: 26.99,
      stock: 'in',
      checkedOn: '2026-11-12',
    },
  },
  markers: {
    'home-depot': {
      url: 'https://www.homedepot.com/p/Sharpie-Fine-Point-Permanent-Markers-Assorted-Colors-5-Pack-30653PPA/312657383',
      price: 8.97,
      stock: 'in',
      checkedOn: '2026-11-12',
    },
  },
}
