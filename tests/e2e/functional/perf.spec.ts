import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

/**
 * E-13 evidence: how long does a single-pass render actually take?
 *
 * The product ceiling is 4096px / 16.78 Mpx. Before adding a second (striped)
 * render path we measure the single-pass cost at three sizes. The assertion is a
 * loose regression tripwire, and the run must genuinely succeed — a failed job
 * would otherwise look fast.
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

const SIZES = [
  { label: '1080', width: 1080, height: 1080 },
  { label: '2048', width: 2048, height: 2048 },
  { label: '4096', width: 4096, height: 4096 },
]

test.describe('single-pass render cost', () => {
  for (const size of SIZES) {
    test(`renders ${size.label}px successfully within budget`, async ({ page }) => {
      await page.goto('/tools/batch-image-collage')
      await page.getByTestId('collage-file-input').setInputFiles([
        fixture('solid-red-64x48.png'),
        fixture('solid-green-48x64.png'),
        fixture('solid-blue-64x64.png'),
      ])
      await expect(page.getByText('3 images ready')).toBeVisible()

      const result = await page.evaluate(async ({ width, height }) => {
        type Result<T> = { ok: true; value: T } | { ok: false; error: { code: string; message: string } }
        const api = (window as unknown as {
          memejpgBatchCollage?: {
            v1?: {
              configure?: (patch: unknown) => Result<unknown>
              generate?: () => Promise<Result<{ jobId: string }>>
              getJob?: (input: { jobId: string }) => Result<{ status: string; error?: unknown }>
            }
          }
        }).memejpgBatchCollage?.v1
        if (!api?.configure || !api.generate || !api.getJob) return { ms: -1, status: 'no-api' }

        api.configure({ output: { width, height }, count: 1 })
        const started = performance.now()
        const generated = await api.generate()
        if (!generated.ok) return { ms: -2, status: generated.error.code }

        for (let attempt = 0; attempt < 400; attempt += 1) {
          const state = api.getJob({ jobId: generated.value.jobId })
          const status = state.ok ? state.value.status : ''
          if (status === 'succeeded' || status === 'failed' || status === 'cancelled') {
            return { ms: Math.round(performance.now() - started), status }
          }
          await new Promise((resolve) => setTimeout(resolve, 25))
        }
        return { ms: Math.round(performance.now() - started), status: 'timeout' }
      }, size)

      expect(result.status, `job did not succeed: ${JSON.stringify(result)}`).toBe('succeeded')
      // 10s is the budget from §11; above it the UI would feel hung.
      expect(result.ms).toBeLessThan(10_000)
      console.log(`[perf] ${size.label}px = ${result.ms}ms`)
    })
  }
})
