// Invented party names for when the host has not typed a guest list. Fictional on purpose: no real people.
import { fnv1a } from './rng'
import { MAX_GUESTS, VARIANTS } from './types'

const FIRST = [
  'Mabel', 'Ozzie', 'Juniper', 'Rufus', 'Petra', 'Wendell', 'Clementine', 'Basil', 'Tilda', 'Monty',
  'Hazel', 'Ignatius', 'Posy', 'Barnaby', 'Delphine', 'Cosmo', 'Winnie', 'Alistair', 'Marigold', 'Fitz',
  'Odette', 'Bram', 'Lulu', 'Percy', 'Saffron', 'Edgar', 'Pippa', 'Thaddeus', 'Ivy', 'Gus',
  'Rosalind', 'Felix', 'Nell', 'Horace', 'Bettina', 'Otto', 'Flora', 'Mortimer', 'Greta', 'Ambrose',
  'Dottie', 'Cyril', 'Wren', 'Jasper', 'Agatha', 'Lionel', 'Bea', 'Silas', 'Opal', 'Ned',
]
const LAST = [
  'Hollow', 'Bramble', 'Thistlewood', 'Marrow', 'Quill', 'Ashgrove', 'Gourdley', 'Cobble', 'Nightjar', 'Fenwick',
  'Moth', 'Wickerby', 'Pumpernell', 'Crumb', 'Ravensby', 'Hob', 'Tallowmere', 'Grimsby', 'Pickett', 'Mosswell',
]

/** MAX_GUESTS fictional names, stable order */
export const INVENTED_NAMES: readonly string[] = FIRST.map((f, i) => `${f} ${LAST[(i * 7) % LAST.length]}`)

/** a name always wears the same costume */
export const variantForName = (name: string): number => fnv1a(name.trim().toLowerCase()) % VARIANTS

/** textarea text -> up to MAX_GUESTS clean names */
export const parseGuestList = (text: string, max = MAX_GUESTS): string[] =>
  text
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/\s+/g, ' ').slice(0, 32))
    .filter(Boolean)
    .slice(0, max)
