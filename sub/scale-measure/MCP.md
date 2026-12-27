# MCP / Browser Automation API: Calibrated Scale Measure

> API version: `1.0`　Namespace: `window.memejpgScaleMeasure.v1`
> Page: https://memejpg.com/tools/scale-measure

Browser automation can call the page API; it shares state and the real processing pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- No local paths, other tabs or unauthorised files; source files are never modified.
- Inject one raster with `page.setInputFiles('[data-testid="scale-file-input"]', ['./photo.png'])`; configure coordinates in natural image pixels or click on the preview.
- Download uses the browser download event or the download button.
- All calls return `{ ok: true, value }` or `{ ok: false, error: { code, category, message } }` and never throw.

## Configuration

```js
{
  reference: { x1: 30, y1: 30, x2: 150, y2: 30 }, // natural image pixel coordinates
  unitLength: 120,                               // > 0, <= 1e9
  unit: 'mm',                                    // letters only, 1..8 chars
  segments: [{ name: 'line-1', x1: 30, y1: 150, x2: 110, y2: 210 }],
}
```

- 1–20 segments; `name` optional (default `line-N`, trimmed max 64 chars); numeric finite coordinates only.
- Invalid structural fields return `warnings`; invalid unitLength/unit become invalid values and processing rejects them with `SCALE-1011`.
- Non-object `configure` input returns `SCALE-1001`.

## Methods

| Method | Purpose |
| --- | --- |
| `capabilities()` | Input/output limits, `maxSegments: 20`, unit pattern, zero-length rejection, device independence, planar assumption and report filename |
| `getConfig()` | Current configuration copy |
| `configure(partial)` | Normalize config and return `warnings`; invalid input returns `SCALE-1001` |
| `listFiles()` | Authorised file summaries (no paths) |
| `process({ config? })` | Decode image, validate bounds/calibration and return a JSON measurement result; no files returns `SCALE-1006` |
| `getJob({ jobId })` | Status, progress, failures and result metadata (`unit`, `unitLength`, `unitsPerPixel`, `reference`, `measurements`, `measurementCount`, `assumptions`, `deviceIndependent`) |
| `cancel({ jobId })` | Request cancellation at the next safe boundary |
| `getLastError()` | Most recent error code/message or `null` |
| `schema()` | Machine-readable contract |

## Measurement semantics

- Coordinates are natural image pixels (not CSS/device pixels). Click mapping in the UI uses `getBoundingClientRect` and `naturalWidth`/`naturalHeight`, so CSS scaling/zoom/DPR do not change calibrated results.
- `referencePixelLength = hypot(x2-x1, y2-y1)`; `unitsPerPixel = unitLength / referencePixelLength`.
- Each segment uses `hypot` and `length = round6(pixelLength * unitsPerPixel)`; `pixelLength` and reference length are rounded to 6 decimals, `unitsPerPixel` to 9 decimals.
- Zero-length reference or segment, invalid unit/unitLength or missing segments fail with `SCALE-1011`; coordinates outside `0..width`/`0..height` fail with `SCALE-1009`.
- Explicit assumption: `Planar image measurement only; no perspective or non-planar correction.`

## Playwright example

```js
await page.setInputFiles('[data-testid="scale-file-input"]', ['./photo.png'])
await page.evaluate(() => window.memejpgScaleMeasure.v1.configure({
  reference: { x1: 30, y1: 30, x2: 150, y2: 30 },
  unitLength: 120,
  unit: 'mm',
  segments: [{ name: 'line-1', x1: 30, y1: 150, x2: 110, y2: 210 }],
}))
const started = await page.evaluate(() => window.memejpgScaleMeasure.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgScaleMeasure.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0].measurements)
await page.click('[data-testid="scale-download"]')
```

## Stable selectors

| Element | Selector |
| --- | --- |
| File input | `[data-testid="scale-file-input"]` |
| Source preview (click pairs) | `[data-testid="scale-source"]` |
| Reference length / unit | `scale-unit-length` / `scale-unit` |
| Reference/measure mode buttons | `scale-pick-reference` / `scale-pick-measure` |
| Process / cancel | `scale-process` / `scale-cancel` |
| Result / summary | `scale-result` / `scale-summary` |
| Download JSON report | `[data-testid="scale-download"]` |
| Error / failure list | `[data-testid="scale-error"]` / `[data-testid="scale-failures"]` |
| Automation dialog | `[data-testid="scale-automation-open"]` |

## Errors

| Code | Meaning |
| --- | --- |
| `SCALE-1001` | Invalid API input / unknown jobId |
| `SCALE-1002` | Browser could not decode image |
| `SCALE-1004` | File exceeds 64 MB, 8192 px edge or 16,777,216 pixels |
| `SCALE-1006` | No files selected |
| `SCALE-1009` | Reference or measurement line is outside image bounds |
| `SCALE-1011` | Zero-length line, invalid unit/unitLength, missing/invalid segments or invalid calibration |
| `SCALE-429` | A job is already running |
| `SCALE-9001` | Unclassified error |

## Known limitations

- Planar image only; no perspective, lens-distortion or non-planar surface correction. Accuracy depends on reference placement/known real length. Not geo-location, photogrammetry or 3D measurement.
