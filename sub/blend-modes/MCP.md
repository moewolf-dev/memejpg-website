# MCP / Browser Automation API: Two-Image Blend Modes

> API version: `1.0`　Namespace: `window.memejpgBlendModes.v1`
> Page: https://memejpg.com/tools/blend-modes

This project does not provide a standalone MCP server. Browser automation can call the page API, which shares state and the real processing pipeline with the UI.

## Permission boundary

- No local paths, other tabs or unauthorised files; source files are never modified.
- Files must be selected by the user or injected with `page.setInputFiles('[data-testid="blend-file-input"]', ['./base.png', './top.png'])` (exactly 2 rasters, base first, top second).
- Download uses the browser download event or the download button.
- All calls return `{ ok: true, value }` or `{ ok: false, error: { code, category, message } }` and never throw.

## Configuration

```js
{
  mode: 'multiply',      // multiply | screen | overlay
  align: 'center',       // center | top-left | bottom-right
}
```

Invalid enum values are ignored with `warnings`; non-object input returns `BLEND-1001`.

## Methods

| Method | Purpose |
| --- | --- |
| `capabilities()` | Input limits, output PNG limits, modes/aligns, compositing contract and selected files |
| `getConfig()` | Current configuration copy |
| `configure(partial)` | Normalize configuration and return `warnings`; invalid input returns `BLEND-1001` |
| `listFiles()` | Authorised file summaries (no paths) |
| `process({ config? })` | Blend base and top into one PNG; needs exactly 2 files (`BLEND-1006`) |
| `getJob({ jobId })` | Status, progress, failures and result metadata (`mode`, `align`, `offsetX`, `offsetY`, base/top sizes, `blendedPixels`, `totalPixels`) |
| `cancel({ jobId })` | Request cancellation at the next safe boundary |
| `getLastError()` | Most recent error code/message or `null` |
| `schema()` | Machine-readable method contract |

## Blend semantics

- The base canvas size wins (`width × height` from the base image).
- `center` offset = `(floor((baseW-topW)/2), floor((baseH-topH)/2))`; `top-left` = `(0,0)`; `bottom-right` = `(baseW-topW, baseH-topH)`.
- Offsets can be negative when the top is larger; pixels outside the base canvas are clipped and top pixels outside the base stay untouched.
- `multiply`: `Cb*Cs`; `screen`: `Cb+Cs-Cb*Cs`; `overlay`: `Cb <= 0.5 ? 2*Cb*Cs : 1-2*(1-Cb)*(1-Cs)`, with source-over alpha compositing and premultiplied math as documented in the README.
- Output PNG is stripped to pixel-required chunks.

## Playwright example

```js
await page.setInputFiles('[data-testid="blend-file-input"]', ['./base.png', './top.png'])
await page.evaluate(() => window.memejpgBlendModes.v1.configure({ mode: 'overlay', align: 'top-left' }))
const started = await page.evaluate(() => window.memejpgBlendModes.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgBlendModes.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0])
await page.click('[data-testid="blend-download"]')
```

## Stable selectors

| Element | Selector |
| --- | --- |
| File input (2 files, base then top) | `[data-testid="blend-file-input"]` |
| Mode / alignment | `blend-mode` / `blend-align` |
| Process / cancel | `blend-process` / `blend-cancel` |
| Preview / result / summary | `blend-preview` / `blend-result` / `blend-summary` |
| Download PNG | `[data-testid="blend-download"]` |
| Error / failure list | `[data-testid="blend-error"]` / `[data-testid="blend-failures"]` |
| Automation dialog | `[data-testid="blend-automation-open"]` |

## Errors

| Code | Meaning |
| --- | --- |
| `BLEND-1001` | Invalid input / unknown jobId |
| `BLEND-1002` | Browser could not decode or encode the image |
| `BLEND-1004` | File exceeds 64 MB, 8192 px edge or 16,777,216 pixels |
| `BLEND-1006` | Exactly two files are required |
| `BLEND-429` | A job is already running |
| `BLEND-9001` | Unclassified error |

## Known limitations

- No additional blend modes (darken/lighten/difference etc.), masks, curves or colour-space management beyond normalized sRGB channel math.
- Not a collage layout tool, watermark tool or diff visualizer.
