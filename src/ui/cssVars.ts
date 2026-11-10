// Typed CSS custom properties for a style prop: cssVars({ '--i': i }) in place of a cast. Plain properties ride along.
import type { CSSProperties } from 'react'

type CssVarStyle = CSSProperties & { [name: `--${string}`]: string | number | undefined }

export const cssVars = (style: CssVarStyle): CSSProperties => style
