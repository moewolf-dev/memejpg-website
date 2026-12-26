import { asToolkitError, ToolkitError } from '../core/errors'
import { extractPalette, normalizePaletteConfig, paletteCss, type PaletteColor, type PaletteConfig } from '../core/palette'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'

export { DEFAULT_PALETTE_CONFIG, normalizePaletteConfig } from '../core/palette'

export interface PaletteProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  css: string
  colors: PaletteColor[]
}

export async function processPaletteFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<PaletteProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('PALETTE-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: PaletteConfig } = normalizePaletteConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const colors = extractPalette(decoded.data, decoded.width, decoded.height, config)
    if (colors.length === 0) throw new ToolkitError('PALETTE-1002', 'no opaque pixels found')
    const css = paletteCss(colors)
    const blob = new Blob([css], { type: 'text/css' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-palette.css`, options.usedNames),
      mime: 'text/css',
      bytes: blob.size,
      width: decoded.width,
      height: decoded.height,
      blob,
      css,
      colors,
    }
  } catch (error) {
    throw asToolkitError(error, 'palette')
  }
}
