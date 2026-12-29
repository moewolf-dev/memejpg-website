# MCP / Browser Automation API: Connected Components Labeling

> API version: `1.0` **Namespace:** `window.memejpgConnectedComponents.v1` **Page:** https://memejpg.com/tools/connected-components

Browser automation calls the page API; it shares state and the real processing pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- No local paths, other tabs or unauthorised files; source files are never modified.
- Inject one raster with `page.setInputFiles('[data-testid="components-file-input"]', ['./photo.png'])`.
- Downloads use the browser download event or `[data-testid="components-download"]` (label PNG) / `[data-testid="components-download-report"]` (stats JSON).
- Every call returns `{ ok: true, value }` or `{ ok: false, error: { code, category, message } }` and never throws.

## Configuration

```js
{
  threshold: 128, // integer 0..255, default 128
}
```

Non-object input returns `CC-1001`; numeric values are rounded/clamped with `warnings` (`expected-number`, `clamped-0-255`).

## Methods

| Method | Purpose |
| --- | --- |
| `capabilities()` | Input/output formats, limits, threshold range, connectivity, alpha semantics, selected files |
| `getConfig()` / `configure(partial)` | Read/update threshold; returns normalized config and warnings |
| `listFiles()` | Authorized file summaries (no paths) |
| `process({ config? })` | Label the selected raster and build label PNG + stats JSON; no files returns `CC-1006` |
| `getJob({ jobId })` | Status, failures and result metadata (`width`, `height`, `bytes`, `threshold`, `totalComponents`, `foregroundPixels`, `backgroundPixels`, `reportName`) |
| `cancel({ jobId })` | Cancel at the next row-yield boundary |
| `getLastError()` / `schema()` | Last stable error or machine-readable contract |

## Semantics

- One raster (JPEG/PNG/WebP/GIF/AVIF/BMP; ≤64 MB, ≤8192 px edge, ≤4,000,000 pixels, ≤50,000 provisional labels/components); larger fails `CC-1004` without truncation.
- Foreground iff `alpha > 0` and `Math.round(0.2126R + 0.7152G + 0.0722B) >= threshold`. `alpha=0` is background (hidden RGB ignored); semi-transparent pixels participate fully by unweighted luma; every foreground output pixel is opaque.
- Fixed 4-connectivity (orthogonal only; diagonal pixels are separate; thin bridges connect). IDs `1..K` are stable row-major first-pixel order; each stats row has `id`, `pixels`, `left`, `top`, `width`, `height`.
- Output label PNG `${baseName}-labeled.png`: background `[0,0,0,0]`; foreground RGB = `(id * 0x9E3779B1) mod 2^24`, alpha 255 (unique pseudo-color per ID); metadata-stripped PNG.
- Output JSON `${baseName}-components.json`: full component table and counts (all components, no truncation). On-page table shows first 200 rows with shown/total count.
- Not color segmentation or object detection; not #37 binary threshold; not #93 whole-mask coverage; not a preview-only colored filter.

## Playwright example

```js
await page.setInputFiles('[data-testid="components-file-input"]', ['./photo.png'])
const started = await page.evaluate(() => window.memejpgConnectedComponents.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgConnectedComponents.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
console.log(job.value.results[0].totalComponents, job.value.results[0].foregroundPixels)
await page.click('[data-testid="components-download"]')
await page.click('[data-testid="components-download-report"]')
```

## Stable selectors

`components-file-input`, `components-threshold`, `components-process`, `components-cancel`, `components-preview`, `components-result`, `components-summary`, `components-list`, `components-more`, `components-download`, `components-download-report`, `components-error`, `components-failures`, `components-automation-open`.

## Errors

| Code | Meaning |
| --- | --- |
| `CC-1001` | Invalid API input/config or pixel buffer |
| `CC-1002` | Browser could not decode/encode PNG |
| `CC-1004` | File exceeds 64 MB or input exceeds 8192 px edge / 4,000,000 pixels / 50,000 provisional labels |
| `CC-1006` | Missing files / wrong file count |
| `CC-429` | A job is already running |
| `CC-9001` | Cancelled/unclassified |

## Known limitations

- Fixed 4-connectivity, single global grayscale threshold and one input raster only; no 8-connectivity option, color segmentation, object recognition, model inference or per-component crop export. Semi-transparent pixels use unweighted luma and all foreground output is opaque; transparent hidden RGB is ignored.
