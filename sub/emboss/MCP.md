# MCP / Browser Automation API: Emboss Filter

> API version: `1.0` **Namespace:** `window.memejpgEmboss.v1` **Page:** https://memejpg.com/tools/emboss

Browser automation calls the page API; it shares state and the real processing pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- No local paths, other tabs or unauthorised files; source files are never modified.
- Inject one raster with `page.setInputFiles('[data-testid="emboss-file-input"]', ['./photo.png'])`.
- Downloads use the browser download event or `[data-testid="emboss-download"]`.
- Every call returns `{ ok: true, value }` or `{ ok: false, error: { code, category, message } }` and never throws.

## Configuration

```js
{} // read-only; no configurable fields
```

Non-object input returns `EMBOSS-1001`.

## Methods

| Method | Purpose |
| --- | --- |
| `capabilities()` | Input/output formats, limits, fixed kernel/offset/grayscale/edge/alpha semantics, selected files |
| `getConfig()` / `configure(partial)` | Read empty configuration; warnings are returned |
| `listFiles()` | Authorized file summaries (no paths) |
| `process({ config? })` | Emboss the selected raster; no files returns `EMBOSS-1006` |
| `getJob({ jobId })` | Status, failures and result metadata (`width`, `height`, `bytes`) |
| `cancel({ jobId })` | Cancel at the next row-yield boundary |
| `getLastError()` / `schema()` | Last stable error or machine-readable contract |

## Semantics

- One raster (JPEG/PNG/WebP/GIF/AVIF/BMP; ≤64 MB, ≤8192 px edge, ≤4,000,000 pixels, ≤36,000,000 operations); larger fails `EMBOSS-1004`.
- `L = Math.round(0.2126R + 0.7152G + 0.0722B)`; kernel `[-2,-1,0; -1,0,1; 0,1,2]`, center `(1,1)`; `V = clamp(128 + ΣK*neighborLuma, 0, 255)`; output RGB `[V,V,V]`, input alpha preserved; output alpha 0 is `[0,0,0,0]`.
- Out-of-bounds samples use clamp-to-edge; `alpha=0` neighbor samples ignore hidden RGB and use center pixel luma.
- Uniform blocks map to neutral gray 128; paired bright/dark emboss values appear around directional ridges. Output is metadata-stripped transparent PNG `${baseName}-embossed.png`. Not USM (#55), edge map (#56), normal map (#77) or preview-only filter.

## Playwright example

```js
await page.setInputFiles('[data-testid="emboss-file-input"]', ['./photo.png'])
const started = await page.evaluate(() => window.memejpgEmboss.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgEmboss.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
console.log(job.value.results[0].width, job.value.results[0].height)
await page.click('[data-testid="emboss-download"]')
```

## Stable selectors

`emboss-file-input`, `emboss-process`, `emboss-cancel`, `emboss-preview`, `emboss-result`, `emboss-summary`, `emboss-download`, `emboss-error`, `emboss-failures`, `emboss-automation-open`.

## Errors

| Code | Meaning |
| --- | --- |
| `EMBOSS-1001` | Invalid API input or pixel buffer |
| `EMBOSS-1002` | Browser could not decode/encode PNG |
| `EMBOSS-1004` | File exceeds 64 MB or input exceeds 8192 px edge / 4,000,000 pixels / operation budget |
| `EMBOSS-1006` | Missing files / wrong file count |
| `EMBOSS-429` | A job is already running |
| `EMBOSS-9001` | Cancelled/unclassified |

## Known limitations

- Fixed grayscale emboss only; no configurable direction/depth/offset, USM, edge map, normal map or CLAHE. Browser Canvas/PNG premultiplication may round semi-transparent output RGB at low alpha; transparent hidden RGB is always cleared.
