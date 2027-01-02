# MCP / Browser Automation API: PNG lossless optimizer

> API version: `1.0` **Namespace:** `window.memejpgPngLosslessOptimize.v1` **Page:** https://memejpg.com/tools/png-lossless-optimize

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one PNG file authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input: static non-interlaced 8-bit RGB/RGBA PNG, ≤64 MiB, ≤4096 px edge, ≤4,000,000 pixels, ≤20 MiB decompressed scanlines.
- Output: PNG of the same dimensions/color type ≤64 MiB; returns the exact original bytes when optimization does not reduce size.

## Configuration

No configuration fields (`configure({})`). Invalid process input is rejected with `PNGOPT-*`.

## Semantics

- Strict signature/chunk order/length/CRC32/zlib header/Adler-32 validation; APNG, indexed, grayscale, other bit depths, interlacing and unknown critical chunks are rejected.
- Rows are unfiltered with PNG filters 0–4 and re-filtered with adaptive or fixed filters plus zlib level 9 recompression; pixel samples (including hidden RGB at alpha=0) are byte-exact.
- Every non-IDAT chunk is preserved byte-for-byte in order; metadata is not stripped (privacy reminder shown in UI/docs). No Canvas re-encoding and no palette quantization.
- If optimized bytes are not smaller, the exact original input bytes are returned with `optimized: false`.
- Re-encode runs in a restricted cancellable module Worker terminated on success/error/cancel/timeout; limits 4096 px / 4,000,000 px / 64 MiB / 128,000,000 ops; cancellation `PNGOPT-9001`.
- Output `<base>-optimized.png`; `getJob` result includes `pngOptimize` report (`inputBytes`, `outputBytes`, `optimized`, `filterStrategy`, `originalFilters`, `preservedChunkTypes`, `metadataChunkTypes`, `metadataPreserved`, `operations`, `semantics`).

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="pngopt-file-input"]` |
| Privacy reminder | `pngopt-privacy` |
| Start / cancel | `pngopt-process` / `pngopt-cancel` |
| Result / summary / status / download | `pngopt-result` / `pngopt-summary` / `pngopt-status` / `pngopt-download` |
| Error / automation panel | `pngopt-error` / `pngopt-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="pngopt-file-input"]', './photo.png')
await page.evaluate(() => window.memejpgPngLosslessOptimize.v1.configure({}))
const started = await page.evaluate(() => window.memejpgPngLosslessOptimize.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgPngLosslessOptimize.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="pngopt-download"]')
```

## Errors

`PNGOPT-1001` invalid input type, `PNGOPT-1002` invalid PNG/zlib/Adler-32/scanlines, `PNGOPT-1003` unsupported PNG variant, `PNGOPT-1004` limits, `PNGOPT-1006` no files, `PNGOPT-429` busy, `PNGOPT-9001` cancelled/unclassified/worker failure.

## Upstream reference

`jamsinclair/jSquash` — `@jsquash/oxipng@2.3.0` **Apache-2.0**, commit `68a7201e5b4d9703bf65670fb0284d16536dd145`: `optimise(pngBuffer, { level, optimiseAlpha, interlace })` concept only. Independent pure-TypeScript implementation with existing fflate; no oxipng/WASM/jSquash runtime dependency.
