import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '../helpers/test'

/**
 * C-input: images can arrive by file picker, folder picker, or by dragging onto the
 * upload card. The empty state has always said "drag a folder or pick files above",
 * so the drop path is part of the promise, not a bonus.
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

/**
 * A 64×48 PNG, inlined as base64.
 *
 * The drag tests run against the built preview (which only serves `dist/`), so they
 * cannot fetch the repository's fixtures. Four lines of base64 keep the drop tests
 * engine-independent, and the bytes are a real PNG that the decoder accepts.
 */
const RED_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwCAIAAAAuKetIAAAAjElEQVR42u3XMQrAIBBE0TmO9z9P7rISsDAQMaWffLG0mCnUfalpXa1t92nng05fVUGnHwW46e8C6PSfChx+y4NOvymAeGGDTr8sAPrdgk7/UgA3WQSd/lEAOtUFnX4UQE/U0QN6QA/oAT2gB/SAHtADekAP6AE9oAf0gB7QA3pAD+gBPaAH9MDvPNABcVuEHtzhO3cAAAAASUVORK5CYII='
const GREEN_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAABACAIAAADTQmMRAAAAkElEQVR42u3WMQqAMBAF0X8cz+SJvdWKkEJBiY3JgBNSppgi7L7U6Szb2r1fvw+qpqqCqmlBnJojCFXzKmjwrw+qphM0ZSIEVfMYNHFaBlVzEzR9kwRVcwmCbNmgaloQSiDRQ3pID+khPaSH9JAe0kN6SA/pIT2kh/SQHtJDekgP6SE9pIf0kB7SQ3roxx7aAVroki1Gtp3sAAAAAElFTkSuQmCC'

/** Navigates and waits for the card to mount: drag handlers only exist after that. */
async function openTool(page: import('@playwright/test').Page) {
  await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('collage-drop-zone')).toBeVisible()
}

/** Builds a DataTransfer in the page from fixture bytes, so the drop is realistic. */
async function dropFiles(page: import('@playwright/test').Page, names: string[]) {
  const selector = '[data-testid="collage-drop-zone"]'
  await page.evaluate(
    async ({ names: fileNames, sources }: { names: string[]; sources: Record<string, string> }) => {
      const transfer = new DataTransfer()
      for (const name of fileNames) {
        const response = await fetch(sources[name] ?? sources.default)
        const blob = await response.blob()
        transfer.items.add(new File([blob], name, { type: 'image/png' }))
      }
      const zone = document.querySelector('[data-testid="collage-drop-zone"]')!
      zone.dispatchEvent(new DragEvent('dragenter', { dataTransfer: transfer, bubbles: true, cancelable: true }))
      zone.dispatchEvent(new DragEvent('dragover', { dataTransfer: transfer, bubbles: true, cancelable: true }))
      zone.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true, cancelable: true }))
    },
    { names, sources: { default: RED_PNG, 'solid-green-48x64.png': GREEN_PNG } },
  )
  void selector
}

test.describe('adding images', () => {
  test('one file through the picker', async ({ page }) => {
    await openTool(page)
    await page.getByTestId('collage-file-input').setInputFiles(fixture('solid-red-64x48.png'))
    await expect(page.getByText('1 image ready')).toBeVisible()
  })

  test('several files through the picker', async ({ page }) => {
    await openTool(page)
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
      fixture('solid-blue-64x64.png'),
    ])
    await expect(page.getByText('3 images ready')).toBeVisible()
  })

  test('a folder through the folder picker', async ({ page }) => {
    await openTool(page)
    // The folder input carries `webkitdirectory`, so Playwright needs a real
    // directory path rather than a list of files.
    const directory = path.dirname(fixture('solid-red-64x48.png'))
    await page.getByTestId('collage-folder-input').setInputFiles(directory)
    // The fixture directory holds more than a dozen images, including a deliberately
    // broken one; what matters is that the folder selection is accepted in bulk.
    await expect(page.getByText(/(\d+) images? ready/).first()).toBeVisible()
    const count = await page.evaluate(
      () => document.querySelectorAll('[data-testid^="collage-candidate-"]').length,
    )
    expect(count).toBeGreaterThan(5)
  })

  test('one file dropped onto the card', async ({ page }) => {
    await openTool(page)
    await dropFiles(page, ['solid-red-64x48.png'])
    await expect(page.getByText('1 image ready')).toBeVisible()
  })

  test('several files dropped at once', async ({ page }) => {
    await openTool(page)
    await dropFiles(page, ['solid-red-64x48.png', 'solid-green-48x64.png', 'wide-320x80.png'])
    await expect(page.getByText('3 images ready')).toBeVisible()
  })

  test('a dropped folder is walked recursively', async ({ page }) => {
    await openTool(page)

    // A real directory drag cannot be produced from a test, so the entries API is
    // stubbed with the same shape the browser hands over: nested folders, plus
    // files the app must skip (.DS_Store).
    await page.evaluate(async ({ red, green }) => {
      // Real PNG bytes (inlined) so the decoder accepts them on any server; a
      // truncated header would be rejected and the test would pass for the wrong reason.
      const bytesOf = async (source: string) => (await fetch(source)).blob()
      const [first, second] = await Promise.all([bytesOf(red), bytesOf(green)])

      const makeFile = (name: string, blob: Blob) => ({
        isFile: true,
        isDirectory: false,
        name,
        file: (onSuccess: (file: File) => void) => onSuccess(new File([blob], name, { type: 'image/png' })),
      })
      const makeDir = (name: string, children: unknown[]) => ({
        isFile: false,
        isDirectory: true,
        name,
        createReader: () => {
          let drained = false
          return {
            readEntries: (onSuccess: (entries: unknown[]) => void) => {
              if (drained) return onSuccess([])
              drained = true
              onSuccess(children)
            },
          }
        },
      })

      const root = makeDir('holiday', [
        makeFile('a.png', first),
        makeDir('day2', [makeFile('b.png', second), makeFile('.DS_Store', first)]),
      ])

      // Firefox refuses to redefine `items` on a real DataTransfer, so the event
      // carries a stand-in with the same surface the app reads (items → entries).
      const transfer = { files: [], items: [{ kind: 'file', webkitGetAsEntry: () => root }] }
      const event = new Event('drop', { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'dataTransfer', { value: transfer })
      const zone = document.querySelector('[data-testid="collage-drop-zone"]')!
      zone.dispatchEvent(event)
    }, { red: RED_PNG, green: GREEN_PNG })

    await expect(page.getByText('2 images ready')).toBeVisible({ timeout: 10_000 })
  })

  test('a drop with nothing usable explains itself', async ({ page }) => {
    await openTool(page)
    await page.evaluate(() => {
      const transfer = new DataTransfer()
      const zone = document.querySelector('[data-testid="collage-drop-zone"]')!
      zone.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true, cancelable: true }))
    })
    await expect(page.getByTestId('collage-drop-error')).toBeVisible()
  })

  test('dragging over the card highlights it', async ({ page }) => {
    await openTool(page)
    await page.evaluate(() => {
      const transfer = new DataTransfer()
      const zone = document.querySelector('[data-testid="collage-drop-zone"]')!
      zone.dispatchEvent(new DragEvent('dragenter', { dataTransfer: transfer, bubbles: true, cancelable: true }))
    })
    await expect(page.getByTestId('collage-drop-hint')).toBeVisible()
    await expect(page.getByTestId('collage-drop-zone')).toHaveClass(/drop-active/)
  })
})
