// A minimal `document` whose canvas measures text by a fixed formula, so fitCard's measured branch runs in Node.
// Only fitCard.test.ts calls it; fitCard caches its canvas context in a module variable, so it has to run first.

/** advance per character as a fraction of the font size: wide enough that long names must shrink and hyphenate */
const ADVANCE = 0.62

/** the width the stub gives a string: `s.length * px * ADVANCE + s.length * spacing` */
export const stubWidth = (s: string, px: number, spacing: number): number => s.length * px * ADVANCE + s.length * spacing

interface StubContext {
  font: string
  letterSpacing: string
  measureText: (s: string) => { width: number }
}

export function installMeasureStub(): void {
  const ctx: StubContext = {
    font: '',
    letterSpacing: '0px',
    measureText(s) {
      const px = Number(/(\d+(?:\.\d+)?)px/.exec(this.font)?.[1] ?? 0) // the first pixel size in `font`
      const spacing = parseFloat(this.letterSpacing) || 0 // the pixel value of `letterSpacing`
      return { width: stubWidth(s, px, spacing) }
    },
  }
  const canvas = { getContext: (kind: string) => (kind === '2d' ? ctx : null) }
  Object.defineProperty(globalThis, 'document', {
    value: { createElement: (tag: string) => (tag === 'canvas' ? canvas : null) },
    configurable: true,
    writable: true,
  })
}
