/**
 * Builds the `capabilities()` payload from live data (J-02).
 *
 * Everything is derived from the registries rather than hard-coded, so adding a
 * layout or preset automatically shows up in the automation contract.
 */

import { FORMAT_CAPABILITIES } from '../core/formats'
import { listLayouts } from '../core/layouts'
import { MAX_BATCH_COUNT, MAX_EDGE, MAX_FILES, MAX_INPUT_BYTES, MAX_PIXELS } from '../core/limits'
import { listPresets } from '../data/platform-presets'
import type { Capabilities } from '../browser/capabilities'
import type { CapabilitiesPayload } from './window-api'
import { API_VERSION } from './schema'

export interface DeviceInfo {
  tier: 'low' | 'medium' | 'high'
  batchMax: number
  residentInputPixels: number
  deviceMemory?: number
  hardwareConcurrency?: number
}

export function buildCapabilitiesPayload(browser: Capabilities, device?: DeviceInfo): CapabilitiesPayload {
  return {
    apiVersion: API_VERSION,
    tool: 'batch-image-collage',
    build: typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev',
    input: {
      formats: Object.values(FORMAT_CAPABILITIES).map((format) => ({
        format: format.format,
        level: format.level,
        transparent: format.transparent,
        animated: format.animated,
        decodePath: format.decodePath,
      })),
      maxFiles: MAX_FILES,
      maxBytes: MAX_INPUT_BYTES,
      maxEdge: MAX_EDGE,
      maxPixels: MAX_PIXELS,
    },
    output: {
      mimes: Object.entries(browser.encodable)
        .filter(([, supported]) => supported)
        .map(([mime]) => mime),
      maxEdge: MAX_EDGE,
      maxPixels: MAX_PIXELS,
      // The effective cap for this device, not the global maximum: automation should
      // not be told it can queue 30 outputs when the tier clamps it to 10.
      batchMax: device?.batchMax ?? MAX_BATCH_COUNT,
    },
    layouts: listLayouts().map((layout) => ({
      id: layout.id,
      category: layout.category,
      minCount: layout.minCount,
      maxCount: layout.maxCount,
      recommendedCount: layout.recommendedCount,
      usesSvgPath: layout.usesSvgPath === true,
      // L-03: lets an automation client decide whether the seed or the canvas ratio
      // matters before it runs anything.
      aspectSensitivity: layout.aspectSensitivity ?? 'medium',
      seedSensitive: layout.seedSensitive === true,
    })),
    presets: listPresets({ p0Only: true }).map((preset) => ({
      id: preset.id,
      platform: preset.platform,
      purpose: preset.purpose,
      format: preset.format,
      width: preset.width,
      ...(preset.height === undefined ? {} : { height: preset.height }),
      category: preset.category,
    })),
    ...(device ? { device } : {}),
    browser: {
      offscreenCanvas: browser.offscreenCanvas,
      fileSystemAccess: browser.fileSystemAccess,
      webShareFiles: browser.webShareFiles,
      encodable: browser.encodable,
    },
    can: {
      chooseDirectory: browser.fileSystemAccess,
      share: browser.webShareFiles,
      // ZIP packaging lands with G-02/G-14; the flag is honest until then.
      zip: false,
    },
  }
}
