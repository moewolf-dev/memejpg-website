import { DEFAULT_DIFF_CONFIG, normalizeDiffConfig, runPixelDiff, type DiffConfig, type DiffResult } from '../core/diff'
import { ToolkitError, asToolkitError } from '../core/errors'
import { decodeFileToRgba, rgbaToBlob } from './image-io'

export { DEFAULT_DIFF_CONFIG, normalizeDiffConfig }

export interface DiffSourceInfo {
  name: string
  width: number
  height: number
  bytes: number
  type: string
}

export interface DiffProcessedResult {
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  diffPixels: number
  totalPixels: number
  percent: number
  identical: boolean
  padded: boolean
  sourceA: DiffSourceInfo
  sourceB: DiffSourceInfo
}

function padTo(data: Uint8ClampedArray, width: number, height: number, targetWidth: number, targetHeight: number): Uint8ClampedArray {
  if (width === targetWidth && height === targetHeight) return data
  const out = new Uint8ClampedArray(targetWidth * targetHeight * 4)
  for (let y = 0; y < height; y += 1) {
    const srcStart = y * width * 4
    out.set(data.subarray(srcStart, srcStart + width * 4), y * targetWidth * 4)
  }
  return out
}

export async function processDiffFiles(
  fileA: File,
  fileB: File,
  rawConfig: unknown,
): Promise<DiffProcessedResult> {
  try {
    const { config }: { config: DiffConfig } = normalizeDiffConfig(rawConfig)
    const [a, b] = await Promise.all([decodeFileToRgba(fileA), decodeFileToRgba(fileB)])
    const sameSize = a.width === b.width && a.height === b.height
    if (!sameSize && config.mismatch === 'reject') {
      throw new ToolkitError(
        'DIFF-1005',
        `dimensions differ: ${a.width}×${a.height} vs ${b.width}×${b.height}; enable pad mode or resize one image first`,
      )
    }
    const width = Math.max(a.width, b.width)
    const height = Math.max(a.height, b.height)
    if (width * height > 16_777_216) throw new ToolkitError('DIFF-1004', 'comparison canvas is too large')
    const img1 = padTo(a.data, a.width, a.height, width, height)
    const img2 = padTo(b.data, b.width, b.height, width, height)
    const result: DiffResult = runPixelDiff(img1, img2, width, height, config)
    const blob = await rgbaToBlob(result.diff, width, height, 'image/png')
    return {
      name: 'memejpg-diff.png',
      mime: 'image/png',
      bytes: blob.size,
      width,
      height,
      blob,
      diffPixels: result.diffPixels,
      totalPixels: result.totalPixels,
      percent: result.percent,
      identical: result.identical,
      padded: !sameSize,
      sourceA: { name: fileA.name, width: a.width, height: a.height, bytes: fileA.size, type: fileA.type },
      sourceB: { name: fileB.name, width: b.width, height: b.height, bytes: fileB.size, type: fileB.type },
    }
  } catch (error) {
    throw asToolkitError(error, 'diff')
  }
}
