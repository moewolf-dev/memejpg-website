import { ToolkitError } from '../core/errors'
import { stripPngMetadata } from '../core/png'
import { rgbaToBlob } from './image-io'

export async function sanitizedPng(data: Uint8ClampedArray, width: number, height: number, code: string): Promise<Blob> {
  const raw = await rgbaToBlob(data, width, height, 'image/png')
  try {
    const sanitized = stripPngMetadata(new Uint8Array(await raw.arrayBuffer()))
    return new Blob([sanitized], { type: 'image/png' })
  } catch {
    throw new ToolkitError(code as 'BLEND-1002', 'browser could not encode PNG')
  }
}
