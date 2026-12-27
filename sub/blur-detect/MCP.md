# MCP / Browser Automation API: Batch Blur Detector

> API version: `1.0`　Namespace: `window.memejpgBlurDetect.v1`
> Page: https://memejpg.com/tools/blur-detect

Browser automation can call the page API; it shares state and the real processing pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- No local paths, other tabs or unauthorised files; source files are never modified or deleted.
- Inject up to 20 rasters with `page.setInputFiles('[data-testid="blur-file-input"]', ['./a.png', './b.png'])`.
- Report download uses the browser download event or the download button.
- All calls return `{ ok: true, value }` or `{ ok: false, error: { code, category, message } }` and never throw.

## Configuration

```js
{
  threshold: 100, // integer 0..100000; score < threshold => blurred
}
```

Invalid/non-numeric values are ignored with warnings; out-of-range numbers are rounded/clamped; non-object input returns `FOCUS-1001`.

## Methods

| Method | Purpose |
| --- | --- |
| `capabilities()` | Input/output limits, `thresholdRange: [0,100000]`, `sampleEdge: 256`, algorithm, alpha semantics, notice, `exportsReport: 'blur-report.json'` |
| `getConfig()` | Current configuration copy |
| `configure(partial)` | Normalise configuration and return `warnings`; invalid input returns `FOCUS-1001` |
| `listFiles()` | Authorised file summaries (no paths) |
| `process({ config? })` | Analyse each file; no files returns `FOCUS-1006` |
| `getJob({ jobId })` | Status, progress, failures and per-file metadata (`score`, `threshold`, `blurred`, `kind`, `validNeighborhoods`, `sampleWidth`, `sampleHeight`, alpha counts, dimensions) |
| `cancel({ jobId })` | Request cancellation at the next file boundary |
| `getLastError()` | Most recent error code/message or `null` |
| `schema()` | Machine-readable contract |

## Analysis semantics

- Rec.709 luma is area-box sampled to at most 256 px on the longest edge (`sampleEdge`), preserving aspect ratio.
- Laplacian variance uses the 4-neighbor kernel over 3×3 visible neighborhoods only.
- `alpha = 0` is ignored for colour/Laplacian but counted; `alpha > 0` is visible (partial alpha included).
- All-transparent image: `kind: "transparent"`, `score: 0`, `blurred: false`.
- Otherwise `blurred = score < threshold`; `kind` is `"blurred"` or `"sharp"`.
- Report files are ordered by ascending score (`rank` 1 = softest) and include failures; no timestamps.

## Playwright example

```js
await page.setInputFiles('[data-testid="blur-file-input"]', ['./sharp.png', './blurred.png'])
await page.evaluate(() => window.memejpgBlurDetect.v1.configure({ threshold: 1000 }))
const started = await page.evaluate(() => window.memejpgBlurDetect.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgBlurDetect.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results.map((r) => [r.name, r.score, r.kind]))
await page.click('[data-testid="blur-download-report"]')
```

## Stable selectors

| Element | Selector |
| --- | --- |
| File input | `[data-testid="blur-file-input"]` |
| Threshold input | `blur-threshold` |
| Process / cancel | `blur-process` / `blur-cancel` |
| Summary / result rows | `blur-summary` / `blur-row-0` … (sorted by score) |
| Download JSON report | `[data-testid="blur-download-report"]` |
| Error / failure list | `[data-testid="blur-error"]` / `[data-testid="blur-failures"]` |
| Automation dialog | `[data-testid="blur-automation-open"]` |

## Errors

| Code | Meaning |
| --- | --- |
| `FOCUS-1001` | Invalid API input / unknown jobId |
| `FOCUS-1002` | Browser could not decode image |
| `FOCUS-1004` | File exceeds 64 MB, 8192 px edge or 16,777,216 pixels |
| `FOCUS-1006` | No files selected |
| `FOCUS-429` | A job is already running |
| `FOCUS-9001` | Unclassified error |

## Known limitations

- Relative indicator only; does not guarantee human-perceived sharpness and can misclassify intentional bokeh/texture.
- No blank/overexposure/underexposure detection, no image output, no source deletion or renaming.
