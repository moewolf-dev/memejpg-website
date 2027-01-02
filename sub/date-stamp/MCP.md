# MCP / Browser Automation API: Photo date stamp watermark

> API version: `1.0` **Namespace:** `window.memejpgDateStamp.v1` **Page:** https://memejpg.com/tools/date-stamp

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the JPEG files authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input: up to 20 JPEGs ≤64 MiB each, ≤4096 px edge / ≤4,000,000 pixels; output: metadata-free JPEG (and optional ZIP).

## Configuration

| Field | Range | Default | Meaning |
| --- | --- | --- | --- |
| `position` | `top-left`/`top-right`/`bottom-left`/`bottom-right` | `bottom-right` | Stamp corner |
| `fontSize` | integer 8–128 | `24` | Desired glyph size in px (auto-shrinks to fit) |
| `color` | `#rgb`/`#rrggbb` | `#ffffff` | Fill text colour (black outline always drawn) |
| `opacity` | integer 10–100 | `85` | Stamp opacity percent |
| `quality` | integer 50–100 | `92` | JPEG re-encode quality |
| `manualDate` | `YYYY-MM-DD` (or `YYYY:MM:DD`) | empty | Manual fallback date used only for missing/invalid EXIF |
| `confirmManualDate` | boolean | `false` | Explicit confirmation required to use `manualDate` |

Invalid `configure` values return warnings (`expected-known-position`, `expected-integer-8-128`, `expected-hex-color`, `expected-integer-10-100`, `expected-integer-50-100`, `expected-date-YYYY-MM-DD`, `expected-boolean`). Invalid process config returns `DATESTAMP-1001`; missing/invalid EXIF date without confirmed fallback returns `DATESTAMP-1008`.

## Semantics

- Reads only real JPEG EXIF `DateTimeOriginal`, validates `YYYY:MM:DD HH:MM:SS` and calendar date/time strictly; never falls back to `CreateDate`/`DateTime`/file mtime/current date and never converts timezones. Displays `YYYY-MM-DD`.
- Applies EXIF Orientation 1–8 to pixels before stamping; strips all EXIF/XMP/IPTC/ICC/comments via JPEG segment filtering after canvas JPEG re-encode.
- 3×5 bitmap font (digits/hyphen), configured fill + black outline composited into real pixels; report includes bbox, glyphScale, stamped/outline/changed pixels.
- Batch supports same-name disambiguation (`-datestamp.jpg`, `-datestamp (1).jpg`, …), independent downloads and a store-only ZIP action.
- Stamping runs in a restricted cancellable module Worker terminated on success/error/cancel/timeout; cancellation `DATESTAMP-9001`.
- `getJob` result includes `dateStamp` report (`dateSource`, `exifDate`, `exifStatus`, `shownDate`, `orientation`, `rotated`, `position`, `fontSize`, `color`, `opacity`, `quality`, `bbox`, `glyphScale`, `spacing`, `outlineRadius`, `stampedPixels`, `outlinePixels`, `changedPixels`, `metadataRemoved`, `metadataSegmentsRemoved`, `outputWidth`, `outputHeight`, `outputBytes`, `semantics`).

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="datestamp-file-input"]` |
| Position / font / color / opacity / quality | `datestamp-position` / `datestamp-fontsize` / `datestamp-color` / `datestamp-opacity` / `datestamp-quality` |
| Manual date / confirm checkbox | `datestamp-manualdate` / `datestamp-confirm` |
| Start / cancel | `datestamp-process` / `datestamp-cancel` |
| Result / summary / details / download | `datestamp-result` / `datestamp-summary` / `datestamp-details` / `datestamp-download` |
| ZIP download | `datestamp-download-zip` |
| Error / automation panel | `datestamp-error` / `datestamp-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="datestamp-file-input"]', ['./a.jpg', './b.jpg'])
await page.evaluate(() => window.memejpgDateStamp.v1.configure({ position: 'bottom-right', fontSize: 24, opacity: 85 }))
const started = await page.evaluate(() => window.memejpgDateStamp.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgDateStamp.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="datestamp-download"]')
```

## Errors

`DATESTAMP-1001` config/text, `DATESTAMP-1002` decode/pixels, `DATESTAMP-1003` non-JPEG, `DATESTAMP-1004` limits/image too small, `DATESTAMP-1006` no files, `DATESTAMP-1008` missing/invalid EXIF date, `DATESTAMP-429` busy, `DATESTAMP-9001` cancelled/worker failure.

## Upstream reference

`MikeKovarik/exifr` — `exifr@7.1.3` **MIT**, tag `v7.1.3` / commit `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c` (`exifr.parse(file, ["DateTimeOriginal", "CreateDate"])` concept); `TechStark/opencv-js` — `@techstark/opencv-js@5.0.0-release.1` **Apache-2.0**, tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab` (OpenCV `5.1.0` / commit `e4f78fbcf1a773fbed69e14500e8b734963eb585`, `cv.putText + cv.addWeighted` concept). Independent pure-TypeScript implementation; no exifr/OpenCV runtime dependency or WASM.
