import { asToolkitError, ToolkitError } from '../core/errors'
import {
  MAX_MATCH_EDGE,
  MAX_MATCH_IMAGE_PIXELS,
  MAX_MATCH_TEMPLATE_PIXELS,
  templateMatchPixels,
} from '../core/template-match'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export async function processTemplateMatchFiles(
  files: File[],
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (files.length !== 2) throw new ToolkitError('MATCH-1006', 'template matching needs exactly two files: image then template')
    for (const file of files) {
      if (file.size > MAX_TOOLKIT_FILE_BYTES) {
        throw new ToolkitError('MATCH-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
      }
    }
    if (options.isCancelled?.()) throw new ToolkitError('MATCH-9001', 'cancelled')
    const image = await decodeFileToRgba(files[0], 'from-image', { maxPixels: MAX_MATCH_IMAGE_PIXELS, maxEdge: MAX_MATCH_EDGE })
    if (options.isCancelled?.()) throw new ToolkitError('MATCH-9001', 'cancelled')
    const template = await decodeFileToRgba(files[1], 'from-image', { maxPixels: MAX_MATCH_TEMPLATE_PIXELS, maxEdge: MAX_MATCH_EDGE })
    if (options.isCancelled?.()) throw new ToolkitError('MATCH-9001', 'cancelled')
    const result = await templateMatchPixels(
      image.data,
      image.width,
      image.height,
      template.data,
      template.width,
      template.height,
      rawConfig,
      { shouldCancel: options.isCancelled, imageName: files[0].name, templateName: files[1].name },
    )
    if (options.isCancelled?.()) throw new ToolkitError('MATCH-9001', 'cancelled')
    const markedPng = await sanitizedPng(result.marked, image.width, image.height, 'MATCH-1002')
    const reportBlob = new Blob([JSON.stringify(result.report, null, 2)], { type: 'application/json' })
    const base = baseName(files[0].name)
    const name = uniqueName(`${base}-template-match.png`, options.usedNames)
    const reportName = uniqueName(`${base}-template-match.json`, options.usedNames)
    return {
      id: options.id,
      name,
      mime: 'image/png',
      bytes: markedPng.size,
      width: image.width,
      height: image.height,
      blob: markedPng,
      reportBlob,
      reportName,
      totalPixels: image.width * image.height,
      modifiedPixels: result.report.matched ? 1 : 0,
      match: result.report,
    }
  } catch (error) {
    throw asToolkitError(error, 'match')
  }
}
