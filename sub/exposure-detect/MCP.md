# MCP / Browser Automation API: Over/Under Exposure Detector

> API version: `1.0`　Namespace: `window.memejpgExposureDetect.v1`
> Page: https://memejpg.com/tools/exposure-detect

Browser automation can call the page API; it shares state and the real processing pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- No local paths, other tabs or unauthorised files; source files are never modified.
- Inject one raster with `page.setInputFiles('[data-testid="exposure-file-input"]', ['./photo.png'])`.
- Downloads use the browser download event or the download buttons.
- All calls return `{ ok: true, value }` or `{ ok: false, error: { code, category, message } }` and never throw.

## Configuration

```js
{ low: 5, high: 250 } // integers 0..255; score <= low => shadow, >= high => highlight; low < high
```

Out-of-range numbers are clamped/rounded with warnings; inverted `low >= high` returns the prior config with a `thresholds` warning; non-object input returns `EXPOSE-1001`.

## Methods

| Method | Purpose |
| --- | --- |
| `capabilities()` | Input/output limits, threshold range, `luma: 'rec709'`, alpha semantics, marker colors, report filename |
| `getConfig()` | Current configuration copy |
| `configure(partial)` | Normalize thresholds and return `warnings`; invalid input returns `EXPOSE-1001` |
| `listFiles()` | Authorised file summaries (no paths) |
| `process({ config? })` | Produce marked PNG and metadata; no files returns `EXPOSE-1006` |
| `getJob({ jobId })` | Status, progress, failures and result metadata (`low`, `high`, counts, ratios, markers, dimensions) |
| `cancel({ jobId })` | Request cancellation at the next file boundary |
| `getLastError()` | Most recent error code/message or `null` |
| `schema()` | Machine-readable contract |

## Analysis/marker semantics

- Rec.709 luma: `round(0.2126R + 0.7152G + 0.0722B)`.
- `alpha = 0` ignored; `alpha > 0` visible (partial alpha included). Transparent pixels remain transparent in the marker PNG.
- Highlight (`luma >= high`) → opaque `#ff0000`; shadow (`luma <= low`) → opaque `#0000ff`; normal visible → original RGBA copied.
- Ratios are `highlightPixels / evaluatedPixels` and `shadowPixels / evaluatedPixels`, rounded to 4 decimals (0 if no visible pixels).
- `exposure-report.json` is generated in the page from result metadata and contains `markers`, `luma`, `alphaSemantics` and `summary`.

## Playwright example

```js
await page.setInputFiles('[data-testid="exposure-file-input"]', ['./photo.png'])
await page.evaluate(() => window.memejpgExposureDetect.v1.configure({ low: 5, high: 250 }))
const started = await page.evaluate(() => window.memejpgExposureDetect.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgExposureDetect.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0].highlightPixels, job.value.results[0].shadowPixels)
await page.click('[data-testid="exposure-download-report"]')
await page.click('[data-testid="exposure-download"]')
```

## Stable selectors

| Element | Selector |
| --- | --- |
| File input | `[data-testid="exposure-file-input"]` |
| Low / high thresholds | `exposure-low` / `exposure-high` |
| Process / cancel | `exposure-process` / `exposure-cancel` |
| Preview / result / summary | `exposure-preview` / `exposure-result` / `exposure-summary` |
| Download PNG / JSON report | `exposure-download` / `exposure-download-report` |
| Error / failure list | `[data-testid="exposure-error"]` / `[data-testid="exposure-failures"]` |
| Automation dialog | `[data-testid="exposure-automation-open"]` |

## Errors

| Code | Meaning |
| --- | --- |
| `EXPOSE-1001` | Invalid API input / unknown jobId |
| `EXPOSE-1002` | Browser could not decode/encode image |
| `EXPOSE-1004` | File exceeds 64 MB, 8192 px edge or 16,777,216 pixels |
| `EXPOSE-1006` | No files selected |
| `EXPOSE-429` | A job is already running |
| `EXPOSE-9001` | Unclassified error |

## Known limitations

- Global luma thresholds only; no local exposure correction, tone mapping or histogram. Not a black/white threshold converter.
