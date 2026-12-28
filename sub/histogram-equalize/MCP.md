# MCP / Browser Automation API: Global Histogram Equalization

> API version: `1.0` **Namespace:** `window.memejpgHistogramEqualize.v1` **Page:** https://memejpg.com/tools/histogram-equalize

Browser automation calls the page API; it shares state and the real processing pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- No local paths, other tabs or unauthorised files; source files are never modified.
- Inject one raster with `page.setInputFiles('[data-testid="histeq-file-input"]', ['./photo.png'])`.
- Downloads use the browser download event or `[data-testid="histeq-download"]`.
- Every call returns `{ ok: true, value }` or `{ ok: false, error: { code, category, message } }` and never throws.

## Configuration

```js
{} // read-only; no configurable fields
```

Non-object input returns `HISTEQ-1001`.

## Methods

| Method | Purpose |
| --- | --- |
| `capabilities()` | Input/output formats, limits, grayscale luma/CDF semantics, selected files |
| `getConfig()` / `configure(partial)` | Read empty configuration; warnings are returned |
| `listFiles()` | Authorized file summaries (no paths) |
| `process({ config? })` | Equalize the selected raster; no files returns `HISTEQ-1006` |
| `getJob({ jobId })` | Status, failures and result metadata (`width`, `height`, `bytes`) |
| `cancel({ jobId })` | Cancel at the next row-yield boundary |
| `getLastError()` / `schema()` | Last stable error or machine-readable contract |

## Semantics

- One raster (JPEG/PNG/WebP/GIF/AVIF/BMP; ≤64 MB, ≤8192 px edge, ≤16,777,216 pixels, ≤33,554,432 operations); oversized fails `HISTEQ-1004`.
- `L = Math.round(0.2126R + 0.7152G + 0.0722B)`; histogram includes every `alpha > 0` pixel once; `alpha = 0` pixels (and hidden RGB) are excluded and output as `[0,0,0,0]`.
- If no included pixels, all output pixels are transparent black. If every included pixel has one luma `v`, output RGB is gray `v` with alpha preserved and no division. Otherwise `low` is the lowest non-empty bin, `N` included count, `scale = 255/(N - hist[low])`: `LUT[low]=0`, for `i>low` `LUT[i]=Math.round(cumulativeHistogram(i)*scale)`; output RGB is `[LUT[L]]*3`, input alpha preserved.
- Output is metadata-stripped transparent PNG `${baseName}-equalized.png`. Does not perform CLAHE, binary threshold, histogram statistics only, or simple brightness/contrast adjustment.

## Playwright example

```js
await page.setInputFiles('[data-testid="histeq-file-input"]', ['./photo.png'])
const started = await page.evaluate(() => window.memejpgHistogramEqualize.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgHistogramEqualize.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
console.log(job.value.results[0].width, job.value.results[0].height)
await page.click('[data-testid="histeq-download"]')
```

## Stable selectors

`histeq-file-input`, `histeq-process`, `histeq-cancel`, `histeq-preview`, `histeq-result`, `histeq-summary`, `histeq-download`, `histeq-error`, `histeq-failures`, `histeq-automation-open`.

## Errors

| Code | Meaning |
| --- | --- |
| `HISTEQ-1001` | Invalid API input or pixel buffer |
| `HISTEQ-1002` | Browser could not decode/encode PNG |
| `HISTEQ-1004` | File exceeds 64 MB or input exceeds 8192 px edge / 16,777,216 pixels / operation budget |
| `HISTEQ-1006` | Missing files / wrong file count |
| `HISTEQ-429` | A job is already running |
| `HISTEQ-9001` | Cancelled/unclassified |

## Known limitations

- Global only (no local/CLAHE); grayscale output; browser Canvas/PNG premultiplication may round semi-transparent output RGB at low alpha. Transparent hidden RGB is always cleared.
