# MCP / Browser Automation API: Image Dithering

> API version: `1.0` **Namespace:** `window.memejpgDither.v1` **Page:** https://memejpg.com/tools/dither

Browser automation calls the page API; it shares state and the real processing pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- No local paths, other tabs or unauthorised files; source files are never modified.
- Inject one raster with `page.setInputFiles('[data-testid="dither-file-input"]', ['./photo.png'])`.
- Downloads use the browser download event or `[data-testid="dither-download"]`.
- Every call returns `{ ok: true, value }` or `{ ok: false, error: { code, category, message } }` and never throws.

## Configuration

```js
{
  mode: 'floyd-steinberg', // 'bayer' | 'floyd-steinberg'
  levels: 2,               // 2 | 4 | 8 rounded grayscale levels
}
```

Non-object input returns `DITHER-1001`; invalid values return warnings (`expected-bayer-or-floyd-steinberg`, `expected-2-4-8`) and keep the previous/default value.

## Methods

| Method | Purpose |
| --- | --- |
| `capabilities()` | Input/output formats, limits, modes, levels, palette, Bayer matrix/origin/spread, Floyd–Steinberg weights/scan/two-row buffer, alpha semantics, selected files |
| `getConfig()` / `configure(partial)` | Read/update mode and levels; returns normalized config and warnings |
| `listFiles()` | Authorized file summaries (no paths) |
| `process({ config? })` | Dither the selected raster and export PNG; no files returns `DITHER-1006` |
| `getJob({ jobId })` | Status, failures and result metadata (`width`, `height`, `bytes`, `mode`, `levels`) |
| `cancel({ jobId })` | Cancel at the next row-yield boundary |
| `getLastError()` / `schema()` | Last stable error or machine-readable contract |

## Semantics

- One raster (JPEG/PNG/WebP/GIF/AVIF/BMP; ≤64 MB, ≤8192 px edge, ≤4,000,000 pixels); larger fails `DITHER-1004`.
- Rounded Rec.709 luma: `round(0.2126R + 0.7152G + 0.0722B)`. Unified rounded palettes: 2 `[0,255]`, 4 `[0,85,170,255]`, 8 `[0,36,73,109,146,182,219,255]`. Quantize to nearest palette value, ties choose the smaller value.
- Bayer: fixed 4×4 row-major matrix `[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]`, origin top-left, offset `(M+0.5)/16 - 0.5`, spread `255/(levels-1)`; no state between pixels.
- Floyd–Steinberg: left-to-right, top-to-bottom; right 7/16, down-left 3/16, down 5/16, down-right 1/16; two bounded row buffers; edge/boundary terms dropped.
- Alpha preserved for visible pixels; `alpha=0` outputs `[0,0,0,0]`; hidden transparent RGB never read and error never propagated into transparent pixels; semi-transparent pixels use unweighted luma normally.
- Output metadata-stripped transparent PNG `${baseName}-dithered.png`. Not #37 simple binary threshold, CSS/preview filter or palette extraction (#48); both modes are one tool/item.

## Playwright example

```js
await page.setInputFiles('[data-testid="dither-file-input"]', ['./photo.png'])
await page.evaluate(() => window.memejpgDither.v1.configure({ mode: 'bayer', levels: 4 }))
const started = await page.evaluate(() => window.memejpgDither.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgDither.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
console.log(job.value.results[0].mode, job.value.results[0].levels)
await page.click('[data-testid="dither-download"]')
```

## Stable selectors

`dither-file-input`, `dither-mode`, `dither-levels`, `dither-process`, `dither-cancel`, `dither-preview`, `dither-result`, `dither-summary`, `dither-download`, `dither-error`, `dither-failures`, `dither-automation-open`.

## Errors

| Code | Meaning |
| --- | --- |
| `DITHER-1001` | Invalid API input/config or pixel buffer |
| `DITHER-1002` | Browser could not decode/encode PNG |
| `DITHER-1004` | File exceeds 64 MB or input exceeds 8192 px edge / 4,000,000 pixels |
| `DITHER-1006` | Missing files / wrong file count |
| `DITHER-429` | A job is already running |
| `DITHER-9001` | Cancelled/unclassified |

## Known limitations

- Only 2/4/8 rounded grayscale palettes; no arbitrary palette, color palette, Atkinson/Jarvis/Stucki kernels, configurable serpentine or Bayer size; one input raster only. Semi-transparent pixels use unweighted luma and keep their original alpha.
