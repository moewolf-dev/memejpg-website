import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import config from '../../playwright.config'
import {
  SCREENSHOT_CAPTURE_DISABLED_REASON,
  SCREENSHOT_CAPTURE_ENV,
  assertLegacyScreenshotPath,
  screenshotCaptureEnabled,
} from '../e2e/helpers/capture-safety'

/**
 * Regression guard for the macOS WindowServer/IOSurface capture-safety contract.
 * See playwright.config.ts, tests/e2e/helpers/capture-safety.ts and
 * scripts/check-test-hygiene.mjs for the incident rationale and enforcement layers.
 */
describe('Playwright capture safety', () => {
  it('keeps automatic capture disabled globally and validates every existing project', () => {
    expect(process.env.PLAYWRIGHT_LEGACY_SCREENSHOT).toBe('1')
    expect(config.use).toMatchObject({
      headless: true,
      trace: 'off',
      screenshot: 'off',
      video: 'off',
    })
    expect(config.fullyParallel).toBe(false)
    expect(config.workers).toBe(1)
    expect(config.projects?.length).toBeGreaterThan(0)
    for (const project of config.projects ?? []) {
      const use = (project.use ?? {}) as Record<string, unknown>
      expect(use.headless === undefined || use.headless === true, project.name).toBe(true)
      for (const key of ['trace', 'screenshot', 'video']) {
        expect(use[key] === undefined || use[key] === 'off', `${project.name}:${key}`).toBe(true)
      }
      expect(use.recordVideo, project.name).toBeUndefined()
      const launch = use.launchOptions as { headless?: unknown } | undefined
      expect(launch?.headless, project.name).not.toBe(false)
    }
  })

  it('requires explicit opt-in for visual screenshot capture and forces the legacy Chromium path', () => {
    const previous = process.env[SCREENSHOT_CAPTURE_ENV]
    try {
      delete process.env[SCREENSHOT_CAPTURE_ENV]
      expect(screenshotCaptureEnabled()).toBe(false)
      expect(SCREENSHOT_CAPTURE_DISABLED_REASON).toContain('test:visual')
      process.env[SCREENSHOT_CAPTURE_ENV] = '1'
      expect(screenshotCaptureEnabled()).toBe(true)
    } finally {
      if (previous === undefined) delete process.env[SCREENSHOT_CAPTURE_ENV]
      else process.env[SCREENSHOT_CAPTURE_ENV] = previous
    }
    expect(() => assertLegacyScreenshotPath({})).toThrow(/PLAYWRIGHT_LEGACY_SCREENSHOT/)
    expect(() => assertLegacyScreenshotPath({ PLAYWRIGHT_LEGACY_SCREENSHOT: '1' })).not.toThrow()

    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> }
    expect(pkg.scripts['test:e2e']).toContain('PLAYWRIGHT_LEGACY_SCREENSHOT=1')
    expect(pkg.scripts['test:visual']).toContain('PLAYWRIGHT_LEGACY_SCREENSHOT=1')
    expect(pkg.scripts['test:visual']).toContain('PLAYWRIGHT_ALLOW_SCREENSHOTS=1')
    expect(pkg.scripts['test:visual:update']).toContain('PLAYWRIGHT_LEGACY_SCREENSHOT=1')
    expect(pkg.scripts['test:visual:update']).toContain('PLAYWRIGHT_ALLOW_SCREENSHOTS=1')
    expect(readFileSync('scripts/check-live.mjs', 'utf8')).toContain("process.env.PLAYWRIGHT_LEGACY_SCREENSHOT = '1'")
    expect(readFileSync('playwright.config.ts', 'utf8')).toContain("cliOptionValue('--trace')")
  })

  it('keeps every visual spec behind the opt-in gate and documents the hygiene rules', () => {
    for (const file of ['tests/e2e/visual/tool-page.spec.ts', 'tests/e2e/visual/layouts.spec.ts']) {
      const text = readFileSync(file, 'utf8')
      expect(text, file).toContain('screenshotCaptureEnabled()')
      expect(text, file).toContain('test.skip(')
      expect(text, file).toMatch(/capture-safety/)
    }
    const hygiene = readFileSync('scripts/check-test-hygiene.mjs', 'utf8')
    expect(hygiene).toContain('CAPTURE_OPTION')
    expect(hygiene).toContain('DIRECT_CAPTURE')
    expect(hygiene).toContain('PLAYWRIGHT_ALLOW_SCREENSHOTS')
    expect(hygiene).toContain('helpers/base-test')
  })
})
