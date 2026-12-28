# MCP / Browser Automation API: Median Denoise

> API version: `1.0` **Namespace:** `window.memejpgMedianDenoise.v1` **Page:** https://memejpg.com/tools/median-denoise

Browser automation calls the page API; it shares state and the real processing pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- No local paths, other tabs or unauthorised files; source files are never modified.
- Inject one raster with `page.setInputFiles('[data-testid="median-file-input"]', ['./photo.png'])`.
- Downloads use the browser download event or `[data-testid="median-download"]`.
- Every call returns `{ ok: true, value }` or `{ ok: false, error: { code, category, message } }` and never throws.

## Configuration

```js
{} // fixed 3x3 mode, no configurable fields
```

Non-object input returns `MEDIAN-1001`.

## Methods

| Method | Purpose |
| --- | --- |
| `capabilities()` | Input/output limits, fixed `radius: 1`, `mode: '3x3'`, edge/alpha semantics and selected files |
| `getConfig()` / `configure(partial)` | Read empty configuration; warnings are returned |
| `listFiles()` | Authorized file summaries (no paths) |
| `process({ config? })` | Run median denoise; no files returns `MEDIAN-1006` |
| `getJob({ jobId })` | Status, failures and result metadata (`width`, `height`, `modifiedPixels`, `totalPixels`, `operations`) |
| `cancel({ jobId })` | Cancel at the next row yield boundary |
| `getLastError()` / `schema()` | Last stable error or machine-readable contract |

## Semantics

- Fixed radius 1 / 3×3 neighborhood with replicated (clamped) edges. Alpha output is the median of all 9 alpha samples; RGB medians include only `alpha > 0` samples; output pixels with `alpha = 0` have RGB cleared to `[0,0,0]`.
- For even visible RGB sample counts, average the middle two sorted values with `Math.round`; for odd counts, use the middle value.
- Limits: file ≤ 64 MB, edge ≤ 4096 px, pixels ≤ 2,000,000, operations `width*height*9` ≤ 18,000,000. Output is metadata-stripped PNG `${base}-denoised.png`.

## Playwright example

```js
await page.setInputFiles('[data-testid="median-file-input"]', ['./photo.png'])
const started = await page.evaluate(() => window.memejpgMedianDenoise.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgMedianDenoise.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
console.log(job.value.results[0].modifiedPixels)
await page.click('[data-testid="median-download"]')
```

## Stable selectors

`median-file-input`, `median-process`, `median-cancel`, `median-preview`, `median-result`, `median-summary`, `median-download`, `median-error`, `median-failures`, `median-automation-open`.

## Errors

| Code | Meaning |
| --- | --- |
| `MEDIAN-1001` | Invalid API input, image dimensions or pixel buffer |
| `MEDIAN-1002` | Browser could not decode/encode PNG |
| `MEDIAN-1004` | File exceeds 64 MB or image/cost exceeds 4096 px / 2,000,000 px / 18,000,000 operations |
| `MEDIAN-1006` | No files selected |
| `MEDIAN-429` | A job is already running |
| `MEDIAN-9001` | Cancelled/unclassified |

## Known limitations

- Fixed 3×3 radius only; no larger kernels, Gaussian blur, sharpening, AI denoise, RGB content analysis or format conversion. Fine texture can be smoothed inside each 3×3 window.
