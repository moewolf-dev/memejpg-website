# MCP / Browser Automation API: Mask Coverage Statistics

> API version: `1.0` **Namespace:** `window.memejpgMaskCoverage.v1` **Page:** https://memejpg.com/tools/mask-coverage

Browser automation calls the page API; it shares state and the real processing pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- No local paths, other tabs or unauthorised files; source files are never modified.
- Inject one raster with `page.setInputFiles('[data-testid="mask-file-input"]', ['./photo.png'])`.
- Downloads use the browser download event or `[data-testid="mask-download"]`.
- Every call returns `{ ok: true, value }` or `{ ok: false, error: { code, category, message } }` and never throws.

## Configuration

```js
{} // read-only statistics; no configuration fields
```

Non-object input returns `MASK-1001`.

## Methods

| Method | Purpose |
| --- | --- |
| `capabilities()` | Limits, alpha semantics, report name and selected files |
| `getConfig()` / `configure(partial)` | Read empty configuration; warnings are returned |
| `listFiles()` | Authorized file summaries (no paths) |
| `process({ config? })` | Analyze alpha; no files returns `MASK-1006` |
| `getJob({ jobId })` | Status, failures and result metadata (`width`, `height`, counts, ratios, `boundingBox`) |
| `cancel({ jobId })` | Cancel at the next safe boundary |
| `getLastError()` / `schema()` | Last stable error or machine-readable contract |

## Semantics

- `alpha = 0` transparent; `1..254` semi-transparent; `255` opaque. Sources without alpha are decoded as all opaque.
- Counts sum to `width * height`; ratios are 0–1 fractions of `totalPixels`; `nonzeroAlphaPixels = semiTransparentPixels + opaquePixels`.
- `boundingBox` is `{x,y,width,height}` covering all pixels with `alpha > 0`, or `null` when all pixels are transparent. JSON download is `${base}-mask-coverage.json`.

## Playwright example

```js
await page.setInputFiles('[data-testid="mask-file-input"]', ['./photo.png'])
const started = await page.evaluate(() => window.memejpgMaskCoverage.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgMaskCoverage.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
console.log(job.value.results[0].boundingBox)
await page.click('[data-testid="mask-download"]')
```

## Stable selectors

`mask-file-input`, `mask-process`, `mask-cancel`, `mask-result`, `mask-summary`, `mask-download`, `mask-error`, `mask-failures`, `mask-automation-open`.

## Errors

| Code | Meaning |
| --- | --- |
| `MASK-1001` | Invalid API input, image dimensions or pixel buffer |
| `MASK-1002` | Browser could not decode the image |
| `MASK-1004` | File exceeds 64 MB / image exceeds 8192 px edge or 16,777,216 pixels |
| `MASK-1006` | No files selected |
| `MASK-429` | A job is already running |
| `MASK-9001` | Cancelled/unclassified |

## Known limitations

- Read-only alpha statistics only: no alpha mask image output, no blank/exposure classification, no RGB content analysis and no image modification.
