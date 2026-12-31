# MCP / Browser Automation API: Responsive Image Pack

> API version: `1.0` **Namespace:** `window.memejpgResponsivePack.v1` **Page:** https://memejpg.com/tools/responsive-pack

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one file authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input raster: JPEG/PNG/GIF/WebP/AVIF/BMP, ≤64 MiB, ≤4096 px edge, ≤4,000,000 pixels. Never upscales.

## Configuration

| Field | Range | Default | Notes |
| --- | --- | --- | --- |
| `widths` | 1–8 distinct integers 1–4096 (or comma-separated string in UI) | `[320,640,960]` | Sorted ascending; widths above source are skipped and reported. |
| `format` | `png` / `jpeg` / `webp` | `png` | Real encoded MIME verified by file magic bytes. |
| `quality` | 0.1–1 | `0.85` | Used for JPEG/WebP. |

`configure` keeps prior values and returns `warnings`; invalid `process` config fails `RESP-1001`.

## Semantics and outputs

- Output height `max(1, round(sourceHeight*width/sourceWidth))`; all widths > source are skipped (no silent upscale); if none fit, `RESP-1005`.
- Area-average premultiplied-alpha resampling; `alpha=0` hidden RGB never read; sanitized PNG or Canvas JPEG/WebP; actual MIME checked against PNG/JPEG/WebP magic bytes (`RESP-1002` on mismatch).
- Main result is `application/zip` `<stem>-responsive.zip` containing `<stem>-<width>w.<ext>` files and `<stem>-responsive.html`; `getJob` result includes `responsive` report (`files` actual width/height/file/mime/bytes, `skippedWidths`, `totalPixels`, `totalBytes`, `zipBytes`, `operations`, `html`, `semantics`). `reportBlob`/`reportName` is the standalone HTML download.
- HTML uses safe relative filenames (sanitized stem `[A-Za-z0-9_-]`) and actual largest width/height; no path traversal or HTML injection.
- Limits: total output pixels ≤8,000,000; operations ≤128,000,000; encoded image total and ZIP ≤64 MiB (`RESP-1004`). Yields/cancellation `RESP-9001`.

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="resp-file-input"]` |
| Widths / format / quality | `resp-widths` / `resp-format` / `resp-quality` |
| Start / cancel | `resp-process` / `resp-cancel` |
| Result / summary / HTML / skipped | `resp-result` / `resp-summary` / `resp-html` / `resp-skipped` |
| Download ZIP / HTML | `resp-download-zip` / `resp-download-html` |
| Error / automation panel | `resp-error` / `resp-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="resp-file-input"]', './photo.png')
await page.evaluate(() => window.memejpgResponsivePack.v1.configure({ widths: [320, 640], format: 'png' }))
const started = await page.evaluate(() => window.memejpgResponsivePack.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgResponsivePack.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="resp-download-zip"]')
await page.click('[data-testid="resp-download-html"]')
```

## Errors

`RESP-1001` invalid config/dimensions/unsafe path, `RESP-1002` decode/encode/MIME mismatch/ZIP failure, `RESP-1003` unsupported, `RESP-1004` limits, `RESP-1005` all widths exceed source (upscaling refused), `RESP-1006` no files, `RESP-429` busy, `RESP-9001` cancelled/unclassified.

## Upstream reference

`nodeca/pica` **MIT** `10.0.3` / `f897666f18e9daeff540fe03d2708ba74214a046` (`pica@10.0.3`): named class `new Pica({features:['ww']})` or default factory `pica(...)`, `.resize(from,to,{filter,unsharpAmount,unsharpRadius,unsharpThreshold,cancelToken})`, `.toBlob()`. Catalogue entry's bare `new Pica` omits named/factory distinction; independent pure-TypeScript implementation, no pica/jSquash/WASM runtime.
