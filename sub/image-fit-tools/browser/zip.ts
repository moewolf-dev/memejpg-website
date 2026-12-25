import { zip } from 'fflate'

import { FitError } from '../core/errors'
import type { ProcessedFile } from '../core/types'

export const MAX_ZIP_BYTES = 300 * 1024 * 1024

/** Packages already-encoded images. Images do not benefit from deflate. */
export async function buildZip(files: ProcessedFile[]): Promise<Blob> {
  if (files.length === 0) throw new FitError('FIT-1006', 'nothing to archive')
  const total = files.reduce((sum, file) => sum + file.bytes, 0)
  if (total > MAX_ZIP_BYTES) throw new FitError('FIT-1004', 'ZIP would exceed 300 MB')

  const entries: Record<string, Uint8Array> = {}
  for (const file of files) {
    if (entries[file.name]) throw new FitError('FIT-9001', `duplicate ZIP entry: ${file.name}`)
    entries[file.name] = new Uint8Array(await file.blob.arrayBuffer())
  }
  const data = await new Promise<Uint8Array>((resolve, reject) => {
    zip(entries, { level: 0 }, (error, output) => {
      if (error) reject(new FitError('FIT-9001', error.message))
      else resolve(output)
    })
  })
  return new Blob([data], { type: 'application/zip' })
}

export function zipName(kind: 'document' | 'avatar', date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `memejpg-${kind}-${year}${month}${day}.zip`
}
