# MCP / Browser Automation API: Apply Grayscale Image as Alpha Mask

> API version: `1.0` **Namespace:** `window.memejpgAlphaMask.v1` **Page:** https://memejpg.com/tools/alpha-mask

Browser automation calls the page API; it shares state and the real processing pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- No local paths, other tabs or unauthorised files; source files are never modified.
- Inject two rasters in order base then mask with `page.setInputFiles('[data-testid="amask-file-input"]', ['./base.png', './mask.png'])`.
- Downloads use the browser download event or `[data-testid="amask-download"]`.
- Every call returns `{ ok: true, value }` or `{ ok: false, error: { code, category, message } }` and never throws.

## Configuration

```js
{} // read-only; no configurable fields
```

Non-object input returns `ALPHAMASK-1001`.

## Methods

| Method | Purpose |
| --- | --- |
| `capabilities()` | Input/output formats and limits, required order `['base','mask']`, luma/alpha/rounding semantics, selected files |
| `getConfig()` / `configure(partial)` | Read empty configuration; warnings are returned |
| `listFiles()` | Authorized file summaries in selection order (no paths) |
| `process({ config? })` | Apply mask; no files returns `ALPHAMASK-1006`; API requires 2 files (`minFiles: 2`) |
| `getJob({ jobId })` | Status, failures and result metadata (`width`, `height`, `bytes`) |
| `cancel({ jobId })` | Cancel at the next row-yield boundary |
| `getLastError()` / `schema()` | Last stable error or machine-readable contract |

## Semantics

- Require exactly two files: base first, mask second; both decoded with EXIF orientation and existing image limits (64 MB each, 8192 px edge, 16,777,216 px). Dimensions must match exactly or `ALPHAMASK-1005`.
- `L = Math.round(0.2126*R + 0.7152*G + 0.0722*B)` on the mask; mask alpha 0 yields mask 0; else `M = Math.round(L * maskAlpha / 255)`; `outAlpha = Math.round(baseAlpha * M / 255)`. Output alpha 0 clears RGB to `[0,0,0,0]`; source alpha 0 never becomes visible. Output is metadata-stripped transparent PNG `${baseName}-alpha-mask.png`.

## Playwright example

```js
await page.setInputFiles('[data-testid="amask-file-input"]', ['./base.png', './mask.png'])
const started = await page.evaluate(() => window.memejpgAlphaMask.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgAlphaMask.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
console.log(job.value.results[0].width, job.value.results[0].height)
await page.click('[data-testid="amask-download"]')
```

## Stable selectors

`amask-file-input`, `amask-process`, `amask-cancel`, `amask-preview`, `amask-result`, `amask-summary`, `amask-download`, `amask-error`, `amask-failures`, `amask-automation-open`.

## Errors

| Code | Meaning |
| --- | --- |
| `ALPHAMASK-1001` | Invalid API input or pixel buffer |
| `ALPHAMASK-1002` | Browser could not decode/encode PNG |
| `ALPHAMASK-1004` | File exceeds 64 MB or input exceeds 8192 px edge / 16,777,216 pixels |
| `ALPHAMASK-1005` | Base and mask dimensions differ (no resize/pad/crop) |
| `ALPHAMASK-1006` | Missing files / not exactly two files |
| `ALPHAMASK-429` | A job is already running |
| `ALPHAMASK-9001` | Cancelled/unclassified |

## Known limitations

- Requires a supplied grayscale mask; does not extract a mask, key colors, measure alpha coverage or perform a three-image composite. No silent scaling/padding/cropping; semi-transparent output RGB may round through browser PNG encoding.
