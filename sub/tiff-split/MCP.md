# MCP / Browser Automation API: Multi-page TIFF to PNG ZIP

> API version: `1.0` **Namespace:** `window.memejpgTiffSplit.v1` **Page:** https://memejpg.com/tools/tiff-split

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one TIFF authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input: classic TIFF (`II`/`MM`, magic 42), ≤64 MiB, ≤16 pages, ≤4096 px edge, ≤4,000,000 px/page, ≤16,000,000 total pixels.
- Output: ZIP with `page-01.png` … deterministic order; `tiff-split-errors.json` only when some page fails; ≤80 MiB.

## Configuration

No options (`configure` accepts only `{}`; non-object input returns `TIFFSPLIT-1001`).

## Semantics

- Supports `Compression=1`, `PhotometricInterpretation=2`, `SamplesPerPixel=3/4`, 8-bit chunky, one or more strips, exact strip byte lengths, non-overlap, `ExtraSamples` absent/0/2 unassociated or 1 associated (un-premultiplied); IFD chain bounds/alignment/cycles validated.
- `alpha=0` clears hidden RGB. Unsupported compression/planar/CMYK/palette/grayscale/16-bit/BigTIFF rejected `TIFFSPLIT-1003`.
- Per-page failures are returned in `tiffSplit.pages[].error` and `tiff-split-errors.json`; if all pages fail the job fails; partial success reports failed count and is not faked as full success.
- Result name `<base>-pages.zip`; `getJob` result includes `tiffSplit` report (`byteOrder`, `firstIfdOffset`, `totalPages`, `successPages`, `failedPages`, `pages`, `totalPixels`, `outputBytes`, `operations`, `semantics`).
- Cancellation `TIFFSPLIT-9001`; limits `TIFFSPLIT-1004`; malformed `TIFFSPLIT-1005`; unsupported `TIFFSPLIT-1003`.

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="tiffsplit-file-input"]` |
| Start / cancel | `tiffsplit-process` / `tiffsplit-cancel` |
| Result / summary / report / download | `tiffsplit-result` / `tiffsplit-summary` / `tiffsplit-report` / `tiffsplit-download` |
| Error / automation panel | `tiffsplit-error` / `tiffsplit-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="tiffsplit-file-input"]', './multi-page.tiff')
const started = await page.evaluate(() => window.memejpgTiffSplit.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgTiffSplit.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="tiffsplit-download"]')
```

## Errors

`TIFFSPLIT-1001` invalid input, `TIFFSPLIT-1002` encode failure, `TIFFSPLIT-1003` unsupported feature, `TIFFSPLIT-1004` limits, `TIFFSPLIT-1005` malformed/IFD/strip, `TIFFSPLIT-1006` no files, `TIFFSPLIT-429` busy, `TIFFSPLIT-9001` cancelled/unclassified.

## Upstream reference

`photopea/UTIF.js` **MIT** commit `27f1098a67c3cfd4348c9b8fd887fcd8cd171095` (`utif@3.1.0`): `UTIF.decode(buffer)` → IFD array → `UTIF.decodeImage`/`UTIF.toRGBA8` concept only. Independent pure-TypeScript strict subset; no UTIF.js/pako runtime dependency.
