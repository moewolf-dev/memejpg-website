import { describe, expect, it } from 'vitest'

import {
  classifyFailure,
  cleanTitle,
  errorCodeIn,
  evidenceDir,
  isProductClass,
  redact,
  stageForErrorCode,
} from '../../tests/e2e/reporters/classify'

function classify(message: string, title = 'a test', annotations: Array<{ type: string; description?: string }> = []) {
  return classifyFailure({ message, title, annotations })
}

describe('classifyFailure', () => {
  it('treats artifact plumbing as infrastructure, not a regression', () => {
    const result = classify('browserContext.close: ENOENT: no such file or directory, open .../trace.zip')
    expect(result.problemClass).toBe('infrastructure')
    expect(result.countsAsProductRegression).toBe(false)
  })

  it('treats a crashed engine as a compatibility failure', () => {
    expect(classify('browser.newPage: Target crashed').problemClass).toBe('browser-compatibility')
    expect(classify("Executable doesn't exist at .../firefox").problemClass).toBe('browser-compatibility')
  })

  it('maps permission codes', () => {
    expect(classify('failed with COL-3001').problemClass).toBe('permission')
    expect(classify('NotAllowedError: the request is not allowed').problemClass).toBe('permission')
  })

  it('maps encode/decode codes to format', () => {
    expect(classify('COL-4003: cannot encode image/webp').problemClass).toBe('format')
    expect(classify('COL-1002: decode failed').problemClass).toBe('format')
  })

  it('maps resource limits', () => {
    expect(classify('COL-2002: output exceeds 4096px').problemClass).toBe('resource')
  })

  it('maps page-API contract failures to automation', () => {
    expect(classify('COL-7001: schema invalid').problemClass).toBe('automation')
  })

  it('maps element assertions to ui', () => {
    expect(classify("expect(locator).toBeVisible() failed").problemClass).toBe('ui')
  })

  it('falls back to functional so unmatched failures still get a product fix', () => {
    const result = classify('something nobody predicted')
    expect(result.problemClass).toBe('functional')
    expect(result.countsAsProductRegression).toBe(true)
  })

  it('honours an explicit annotation over the heuristics', () => {
    const result = classify('COL-4003', 'explicit', [{ type: 'problem-class', description: 'ui' }])
    expect(result.problemClass).toBe('ui')
    expect(result.reason).toBe('declared by test annotation')
  })

  it('never classifies a real product code as infrastructure', () => {
    for (const code of ['COL-1002', 'COL-2002', 'COL-3001', 'COL-4003', 'COL-5004', 'COL-7001']) {
      expect(classify(code).problemClass).not.toBe('infrastructure')
    }
  })
})

describe('evidenceDir', () => {
  it('lays evidence out by project, class, test and run', () => {
    const dir = evidenceDir('chromium', 'ui', 'tool page visuals > empty state', 'run-42')
    expect(dir).toBe('test-results/chromium/ui/tool-page-visuals-empty-state/run-42')
  })

  it('sanitises awkward names so a path cannot escape', () => {
    const dir = evidenceDir('../../etc', 'format', '../..\\weird name', 'a/b')
    expect(dir.startsWith('test-results/')).toBe(true)
    expect(dir).not.toContain('..')
    expect(dir).not.toContain('\\')
  })
})

describe('isProductClass', () => {
  it('only infrastructure is excluded', () => {
    expect(isProductClass('infrastructure')).toBe(false)
    expect(isProductClass('ui')).toBe(true)
    expect(isProductClass('functional')).toBe(true)
  })
})

describe('redact (K-21)', () => {
  it('removes ANSI escapes', () => {
    expect(redact('\u001b[31mred\u001b[39m')).toBe('red')
  })

  it('removes absolute paths and blob urls', () => {
    const text = redact(
      'at /Volumes/13EjectionPlug/code/x.png and /Users/me/photo.png and blob:http://localhost/abc and file:///tmp/a.png',
    )
    expect(text).not.toContain('/Volumes')
    expect(text).not.toContain('/Users')
    expect(text).not.toContain('blob:')
    expect(text).not.toContain('file://')
  })

  it('keeps relative names so the report stays useful', () => {
    const text = redact('solid-red-64x48.png failed with COL-1002')
    expect(text).toContain('solid-red-64x48.png')
    expect(text).toContain('COL-1002')
  })
})

describe('cleanTitle', () => {
  it('drops empty segments', () => {
    expect(cleanTitle(['', 'chromium', 'a.spec.ts', 'a test'])).toBe('chromium > a.spec.ts > a test')
  })
})

describe('stageForErrorCode (K-24)', () => {
  it('maps each code family to the stage that produced it', () => {
    expect(stageForErrorCode('COL-1002')).toBe('preparing')
    expect(stageForErrorCode('COL-2002')).toBe('rendering')
    expect(stageForErrorCode('COL-3001')).toBe('writing')
    expect(stageForErrorCode('COL-4003')).toBe('encoding')
    expect(stageForErrorCode('COL-5004')).toBe('rendering')
    expect(stageForErrorCode('COL-7001')).toBe('validating')
  })

  it('returns undefined for unknown input', () => {
    expect(stageForErrorCode('boom')).toBeUndefined()
    expect(stageForErrorCode('COL-9001')).toBeUndefined()
  })

  it('finds the first code in a message', () => {
    expect(errorCodeIn('failed with COL-4003: cannot encode')).toBe('COL-4003')
    expect(errorCodeIn('nothing here')).toBeUndefined()
    expect(errorCodeIn(undefined)).toBeUndefined()
  })
})

describe('screenshot diffs are visual, not resource', () => {
  it('classifies a Playwright image diff as ui', () => {
    const result = classify(
      'expect(page).toHaveScreenshot(expected) failed\n  1234 pixels (ratio 0.01 of all image pixels) are different.',
    )
    expect(result.problemClass).toBe('ui')
    expect(result.reason).toBe('visual diff')
  })
})
