import { CONNECTED_COMPONENTS_SEMANTICS, MAX_CC_EDGE, MAX_CC_PIXELS, connectedComponentsPixels, normalizeConnectedComponentsConfig } from '../core/connected-components'
import { baseName, uniqueName } from './image-io'
import { processSinglePngFile } from './b14-shared'
import type { B14ProcessedResult } from './b14-types'

export function processConnectedComponentsFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  const { config } = normalizeConnectedComponentsConfig(rawConfig)
  return processSinglePngFile(
    file,
    null,
    options,
    'CC',
    'cc',
    'labeled',
    (decoded) => connectedComponentsPixels(decoded.data, decoded.width, decoded.height, config, { shouldCancel: options.isCancelled }),
    { maxPixels: MAX_CC_PIXELS, maxEdge: MAX_CC_EDGE },
    (result, source, _name, usedNames) => {
      const backgroundPixels = result.width * result.height - result.foregroundPixels
      const report = {
        tool: 'connected-components',
        version: '1.0',
        file: source.name,
        width: result.width,
        height: result.height,
        threshold: result.threshold,
        connectivity: 4,
        semantics: CONNECTED_COMPONENTS_SEMANTICS,
        totalComponents: result.totalComponents,
        foregroundPixels: result.foregroundPixels,
        backgroundPixels,
        components: result.components,
      }
      return {
        threshold: result.threshold,
        totalComponents: result.totalComponents,
        foregroundPixels: result.foregroundPixels,
        backgroundPixels,
        components: result.components,
        reportBlob: new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }),
        reportName: uniqueName(`${baseName(source.name)}-components.json`, usedNames),
      }
    },
  )
}
