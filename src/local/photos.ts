/*
 * Stage 1's four room photos. The house's haunted-preview manifest supplies the "before" shots (the default house ships
 * its own; an imported plan's are the owner's, on the dev machine only);
 * anything a host drops is scaled down and kept in this browser's localStorage (no upload, this device only).
 */
import { useEffect, useState } from 'react'
import { usePreviews } from '../preview/manifest'

export const SLOTS = [
  { kind: 'front', label: 'Front yard', short: 'Front' },
  { kind: 'living', label: 'Living room', short: 'Living' },
  { kind: 'dining', label: 'Dining room', short: 'Dining' },
  { kind: 'back', label: 'Backyard', short: 'Back' },
] as const
export type PhotoKind = (typeof SLOTS)[number]['kind']
const PHOTO_KEY = 'hauntplan.photo.'
/** a stored photo is a JPEG data URL (toDataUrl); anything else in the key is ignored */
const readPhoto = (kind: PhotoKind) => {
  try {
    const v = localStorage.getItem(PHOTO_KEY + kind)
    return v?.startsWith('data:image/') ? v : null
  } catch {
    return null
  }
}
const readPhotos = (): Record<PhotoKind, string | null> => ({ front: readPhoto('front'), living: readPhoto('living'), dining: readPhoto('dining'), back: readPhoto('back') })

/** a dropped photo, scaled to 960 px on its long side and kept as a JPEG data URL (no upload, this device only) */
const toDataUrl = (f: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(f)
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, 960 / Math.max(img.naturalWidth, img.naturalHeight))
      const c = document.createElement('canvas')
      c.width = Math.round(img.naturalWidth * k)
      c.height = Math.round(img.naturalHeight * k)
      c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('not an image'))
    }
    img.src = url
  })

/** the four room photos: the preview manifest's before shots first, then anything dropped on this device */
export function usePhotos(base: string) {
  const previews = usePreviews(base)
  const [local, setLocal] = useState(readPhotos)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(null), 4000)
    return () => clearTimeout(t)
  }, [error])

  const srcOf = (kind: PhotoKind) => previews?.rooms[kind]?.before ?? local[kind] ?? null
  const removable = (kind: PhotoKind) => !previews?.rooms[kind] && !!local[kind]
  const ready = SLOTS.filter((s) => srcOf(s.kind)).length
  const put = async (kind: PhotoKind, f: File | undefined) => {
    if (!f || !f.type.startsWith('image/')) return setError('That file is not a photo.')
    try {
      const url = await toDataUrl(f)
      localStorage.setItem(PHOTO_KEY + kind, url)
      setLocal((l) => ({ ...l, [kind]: url }))
    } catch {
      setError('That photo is too big to keep on this device.')
    }
  }
  const drop = (kind: PhotoKind) => {
    localStorage.removeItem(PHOTO_KEY + kind)
    setLocal((l) => ({ ...l, [kind]: null }))
  }
  return { ready, srcOf, removable, put, drop, error }
}
export type Photos = ReturnType<typeof usePhotos>
