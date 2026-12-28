# MCP / Browser Automation API: Percent Rectangle Crop

> API version: `1.0` **Namespace:** `window.memejpgPercentCrop.v1` **Page:** https://memejpg.com/tools/percent-crop

Browser automation calls the page API; it shares state and the real processing pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- No local paths, other tabs or unauthorised files; source files are never modified.
- Inject one raster with `page.setInputFiles('[data-testid="crop-file-input"]', ['./photo.png'])`.
- Downloads use the browser download event or `[data-testid="crop-download"]`.
- Every call returns `{ ok: true, value }` or `{ ok: false, error: { code, category, message } }` and never throws.

## Configuration

```js
{ x: 10, y: 20, width: 50, height: 40 } // percentages; defaults 0,0,100,100
```

`x`/`y` are clamped to 0–100; `width`/`height` must be > 0 (zero/negative returns `expected-positive` warning and processing fails `CROP-1007`), values over 100 clamp to 100. Non-object input returns `CROP-1001`.

## Methods

| Method | Purpose |
| --- | --- |
| `capabilities()` | Limits, percent range, rounding rule, minimum size and selected files |
| `getConfig()` / `configure(partial)` | Read or normalize rectangle; warnings are returned |
| `listFiles()` | Authorized file summaries (no paths) |
| `process({ config? })` | Crop; no files returns `CROP-1006` |
| `getJob({ jobId })` | Status, failures and result metadata (`sourceWidth`, `sourceHeight`, `width`, `height`, `rect`) |
| `cancel({ jobId })` | Cancel at the next safe boundary |
| `getLastError()` / `schema()` | Last stable error or machine-readable contract |

## Semantics

- `left = round(x/100 × W)`, `right = round((x+width)/100 × W)`, clamped to `[0,W]` (left limited to `W-1`); same for top/bottom. Minimum output is 1×1 px.
- `Math.round` (JS half toward +∞) is applied to both edges before clamping; pixel coordinates are integer boundaries and always inside the image.
- `rect: {x,y,width,height}` in result metadata is the exact integer pixel rectangle; `width`/`height` are output dimensions. Alpha is preserved and opaque pixels are exact; browser Canvas/PNG premultiplied encoding may round semi-transparent RGB and does not retain hidden RGB at `alpha=0` (no hidden-RGB lossless claim). Output is sanitized PNG `${base}-cropped.png`.
- Percentages are independent of viewport/CSS/device scaling.

## Playwright example

```js
await page.setInputFiles('[data-testid="crop-file-input"]', ['./photo.png'])
await page.evaluate(() => window.memejpgPercentCrop.v1.configure({ x: 10, y: 20, width: 50, height: 40 }))
const started = await page.evaluate(() => window.memejpgPercentCrop.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgPercentCrop.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
console.log(job.value.results[0].rect)
await page.click('[data-testid="crop-download"]')
```

## Stable selectors

`crop-file-input`, `crop-x`, `crop-y`, `crop-width`, `crop-height`, `crop-process`, `crop-cancel`, `crop-preview`, `crop-result`, `crop-summary`, `crop-download`, `crop-error`, `crop-failures`, `crop-automation-open`.

## Errors

| Code | Meaning |
| --- | --- |
| `CROP-1001` | Invalid API input, image dimensions or pixel buffer |
| `CROP-1002` | Browser could not decode/encode PNG |
| `CROP-1004` | File exceeds 64 MB / 8192 px edge / 16,777,216 px |
| `CROP-1006` | No files selected |
| `CROP-1007` | Invalid crop rectangle (zero/negative size) |
| `CROP-429` | A job is already running |
| `CROP-9001` | Cancelled/unclassified |

## Known limitations

- Explicit percentage rectangle only: no preset/template, centered crop, circle/rounded mask, drag handles, rotation or perspective correction. Not a resize or avatar generator.
