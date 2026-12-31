# MCP / Browser Automation API: Images to PDF

> API version: `1.0` **Namespace:** `window.memejpgImagesToPdf.v1` **Page:** https://memejpg.com/tools/images-to-pdf

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the files authorised by the page picker in selection order; no paths, uploads, telemetry or source modification.
- Input rasters: JPEG/PNG/GIF/WebP/AVIF/BMP, 1–20 pages, ≤64 MiB each, ≤4096 px edge, ≤4,000,000 pixels per page, ≤16,000,000 total pixels.
- Output: one classic PDF 1.4 file ≤80 MiB.

## Configuration

| Field | Range | Default | Notes |
| --- | --- | --- | --- |
| `pageSize` | `a4` / `letter` | `a4` | A4 595.2756×841.8898 pt or Letter 612×792 pt. |
| `orientation` | `portrait` / `landscape` | `portrait` | Swaps page width and height. |
| `marginMm` | integer 0–50 | `10` | Margin per side in millimetres. |
| `quality` | number 0.5–1 | `0.9` | Browser JPEG encoder quality. |

`configure` keeps prior values and returns `warnings`; invalid `process` config fails `PDF-1001`.

## Semantics

- One page per selected image in picker order; uniform aspect-fit centering in the content box; `effectiveDpi = 72 / scale`.
- Classic PDF 1.4 with exact xref byte offsets, `/MediaBox [0 0 W H]`, content stream placement matrix and `/DCTDecode` DeviceRGB image XObjects.
- Transparent pixels composited over opaque white; JPEG APP1–APP13/APP15/COM stripped; no Info metadata, filenames, scripts, links or actions.
- Result name `images-print.pdf`; `getJob` result includes `pdf` report (`pageSize`, `orientation`, `marginMm`, `quality`, `pages` with dimensions/placement/effectiveDpi/jpegBytes, `totalPages`, `totalPixels`, `outputBytes`, `operations`, `semantics`).
- Cancellation `PDF-9001`; limits `PDF-1004`; missing files `PDF-1006`.

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| Multi-file input | `[data-testid="pdf-file-input"]` |
| Page order | `pdf-order` |
| Page size / orientation / margin / quality | `pdf-page-size` / `pdf-orientation` / `pdf-margin` / `pdf-quality` |
| Start / cancel | `pdf-process` / `pdf-cancel` |
| Result / summary / layout report / download | `pdf-result` / `pdf-summary` / `pdf-report` / `pdf-download` |
| Error / failures / automation panel | `pdf-error` / `pdf-failures` / `pdf-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="pdf-file-input"]', ['./page1.png', './page2.png'])
await page.evaluate(() => window.memejpgImagesToPdf.v1.configure({ pageSize: 'a4', orientation: 'portrait', marginMm: 10, quality: 0.9 }))
const started = await page.evaluate(() => window.memejpgImagesToPdf.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgImagesToPdf.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="pdf-download"]')
```

## Errors

`PDF-1001` invalid config/dimensions, `PDF-1002` decode/JPEG failure, `PDF-1004` limits, `PDF-1006` no files, `PDF-429` busy, `PDF-9001` cancelled/unclassified.

## Upstream reference

`Hopding/pdf-lib` **MIT** `v1.17.1` / `4beebbef7a261ed0be089bb1d63a5b6e28cc488a` (`pdf-lib@1.17.1`): `PDFDocument.create()`, embed, `addPage`, `drawImage`, `save()` concept only. Independent pure-TypeScript PDF writer; no pdf-lib runtime dependency.
