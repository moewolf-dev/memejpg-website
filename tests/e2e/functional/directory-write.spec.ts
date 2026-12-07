import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '../helpers/test'

/**
 * K-13 / G-09: writing results into a user-picked directory.
 *
 * The picker itself is a browser-owned dialog and cannot be automated. What *can*
 * be verified is our side of the contract: that we ask for permission, create
 * `MemeJPG-Collage/YYYY-MM-DD/<job>/`, and write each file exactly once with the
 * sanitised name. A fake handle records those writes.
 *
 * If this ever diverges from the real API the fake has to be updated — that is the
 * trade: the dialog stays manual (see MANUAL-CHECKS.md), the wiring is automated.
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

const INSTALL_FAKE_HANDLE = () => {
  type Write = { path: string; bytes: number }
  const scope = window as unknown as {
    __dirWrites?: Write[]
    __pickedName?: string
    showDirectoryPicker?: unknown
  }
  scope.__dirWrites = []

  const makeDirectory = (name: string, prefix: string) => ({
    kind: 'directory' as const,
    name,
    async getDirectoryHandle(child: string) {
      return makeDirectory(child, prefix === '' ? child : `${prefix}/${child}`)
    },
    async getFileHandle(child: string) {
      return {
        kind: 'file' as const,
        name: child,
        async createWritable() {
          return {
            async write(data: Uint8Array) {
              scope.__dirWrites?.push({ path: prefix === '' ? child : `${prefix}/${child}`, bytes: data.byteLength })
            },
            async close() {
              /* nothing to flush in the fake */
            },
            async abort() {
              /* nothing to roll back in the fake */
            },
          }
        },
      }
    },
    async queryPermission() {
      return 'granted' as const
    },
    async requestPermission() {
      return 'granted' as const
    },
  })

  scope.showDirectoryPicker = async () => {
    scope.__pickedName = 'ChosenFolder'
    return makeDirectory('ChosenFolder', '')
  }
}

test('writes results into MemeJPG-Collage/<date>/<job>/', async ({ page }) => {
  await page.addInitScript(INSTALL_FAKE_HANDLE)
  await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('collage-file-input')).toBeAttached()

  // The picker button only exists when the capability is detected.
  const pick = page.getByTestId('collage-pick-directory')
  await expect(pick).toBeVisible()
  await pick.click()

  // The UI confirms where the next batch will land.
  await expect(page.getByTestId('collage-directory-active')).toBeVisible()

  await page.getByTestId('collage-file-input').setInputFiles([
    fixture('solid-red-64x48.png'),
    fixture('solid-green-48x64.png'),
  ])
  await expect(page.getByText('2 images ready')).toBeVisible()

  // Two outputs so the destination is exercised more than once, and a filename
  // template so the directory write is checked against the same naming as downloads.
  await page.evaluate(() => {
    const api = (window as unknown as {
      memejpgBatchCollage?: { v1?: { configure?: (patch: unknown) => unknown } }
    }).memejpgBatchCollage?.v1
    api?.configure?.({ count: 2, naming: { pattern: 'dir-{index}-{width}x{height}' } })
  })

  await page.getByTestId('collage-generate').click()
  await expect(page.getByTestId('collage-task-stage')).toContainText('Done', { timeout: 60_000 })

  const jobId = (await page.getByTestId('collage-task-job').innerText()).trim()
  await page.getByTestId('collage-download').click()

  const writes = await page.evaluate(() => (window as unknown as { __dirWrites?: Array<{ path: string; bytes: number }> }).__dirWrites ?? [])
  const today = await page.evaluate(() => {
    const now = new Date()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')
    return `${now.getFullYear()}-${month}-${day}`
  })

  expect(writes).toHaveLength(2)
  for (const write of writes) {
    expect(write.path.startsWith(`MemeJPG-Collage/${today}/${jobId}/`), write.path).toBe(true)
    // The template applies here too, not only to browser downloads.
    expect(write.path, write.path).toMatch(/\/dir-00[12]-1080x1080\.png$/)
    expect(write.bytes).toBeGreaterThan(0)
  }
  // Distinct names: the writer must not overwrite its own output.
  expect(new Set(writes.map((write) => write.path)).size).toBe(2)
})
