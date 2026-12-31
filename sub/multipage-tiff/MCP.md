# MCP / Browser Automation API: Multi-page TIFF merge

> API version: `1.0` **Namespace:** `window.memejpgMultipageTiff.v1` **Page:** https://memejpg.com/tools/multipage-tiff

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the files authorised by the page picker in selection order; no paths, uploads, telemetry or source modification.
- Input rasters: JPEG/PNG/GIF/WebP/AVIF/BMP, 1–12 pages, ≤64 MiB each, ≤4096 px edge, ≤4,000,000 pixels per page, ≤8,000,000 pixels total.
- Output: one uncompressed little-endian classic multi-page RGBA TIFF ≤40 MiB.

## Configuration

No options (`configure` accepts only `{}`; non-object input returns `TIFF-1001`). Page order is the picker selection order.

## Semantics

- One page per selected file, in selection order; each page has its own IFD linked by real `nextIFD` byte offsets ending in `0`.
- Tags: `BitsPerSample=[8,8,8,8]`, `Compression=1` (none), `PhotometricInterpretation=2` (RGB), `SamplesPerPixel=4`, `RowsPerStrip=height`, `PlanarConfiguration=1`, `ExtraSamples=2` (unassociated alpha).
- RGBA pixel bytes and alpha are copied byte-for-byte from the decoded page; no upscaling, flattening or reordering.
- Output `<first-base>-multipage.tiff`; `getJob` result includes `tiff` report (`pages`, `totalPages`, `totalPixels`, `outputBytes`, `firstIfdOffset`, per-page `ifdOffset`/`bitsPerSampleOffset`/`dataOffset`/`pixelBytes`/`nextIfdOffset`, `semantics`).
- Yields between pages/rows; cancellation `TIFF-9001`; limits `TIFF-1004`; missing files `TIFF-1006`.

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| Multi-file input | `[data-testid="tiff-file-input"]` |
| Page order | `tiff-order` |
| Start / cancel | `tiff-process` / `tiff-cancel` |
| Result / summary / IFD report / download | `tiff-result` / `tiff-summary` / `tiff-report` / `tiff-download` |
| Error / failures / automation panel | `tiff-error` / `tiff-failures` / `tiff-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="tiff-file-input"]', ['./page1.png', './page2.png'])
const started = await page.evaluate(() => window.memejpgMultipageTiff.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgMultipageTiff.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="tiff-download"]')
```

## Errors

`TIFF-1001` invalid dimensions/pixels/config, `TIFF-1002` decode failure, `TIFF-1003` unsupported input, `TIFF-1004` count/edge/pixel/memory/output/operation limit, `TIFF-1006` no files, `TIFF-429` busy, `TIFF-9001` cancelled/unclassified.

## Upstream reference

`photopea/UTIF.js` **MIT** commit `27f1098a67c3cfd4348c9b8fd887fcd8cd171095` (`utif@3.1.0`): actual `UTIF.encodeImage(rgba, w, h, metadata?)` (single uncompressed TIFF ArrayBuffer) and `UTIF.encode(ifds)` (IFD array; mainly EXIF). This tool is an independent pure-TypeScript multi-page TIFF writer with no UTIF.js/pako dependency.
