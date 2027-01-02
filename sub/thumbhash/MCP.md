# MCP / Browser Automation API: ThumbHash placeholder generator

> API version: `1.0` **Namespace:** `window.memejpgThumbhash.v1` **Page:** https://memejpg.com/tools/thumbhash

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one raster authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input: one raster ≤64 MiB, ≤4096 px edge, ≤4,000,000 px; outputs: preview PNG (longest edge 32 px), Base64 text, JSON report.

## Configuration

No configuration fields (`configure({})`). Invalid process input is rejected with `THASH-*`.

## Semantics

- Straight-alpha RGBA is area-averaged with alpha weights down to ≤100 px on the longest edge (never upscaled); average alpha <1 enables the ThumbHash alpha flag and 5×5 alpha channel.
- Encodes the official ThumbHash 0.1.1 binary format independently (5/6-byte header + 4-bit AC nibbles, 5–35 bytes) and decodes it to the 32px-long-edge placeholder preview with P/Q saturation boost, plus average RGBA and approximate aspect ratio.
- Strict Base64 encode/decode and ThumbHash expected-length validation (`THASH-1002`); resize/encode/decode/PNG encoding run in a restricted cancellable module Worker terminated on success/error/cancel/timeout; cancellation `THASH-9001`.
- Outputs `<base>-thumbhash.png` (preview), `<base>-thumbhash.txt` (Base64) and `<base>-thumbhash.json` (report); `getJob` result includes `thumbHash` report (`width`, `height`, `sampleWidth`, `sampleHeight`, `previewWidth`, `previewHeight`, `hashBytes`, `hashBase64`, `hashHex`, `hasAlpha`, `average`, `approximateAspectRatio`, `operations`, `semantics`).

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="thumbhash-file-input"]` |
| Start / cancel | `thumbhash-process` / `thumbhash-cancel` |
| Result / summary / details / value | `thumbhash-result` / `thumbhash-summary` / `thumbhash-details` / `thumbhash-value` |
| Downloads | `thumbhash-download` (PNG) / `thumbhash-download-b64` (TXT) / `thumbhash-download-json` (JSON) |
| Error / automation panel | `thumbhash-error` / `thumbhash-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="thumbhash-file-input"]', './photo.png')
await page.evaluate(() => window.memejpgThumbhash.v1.configure({}))
const started = await page.evaluate(() => window.memejpgThumbhash.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgThumbhash.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="thumbhash-download"]')
```

## Errors

`THASH-1001` invalid argument/type, `THASH-1002` invalid image/Base64/hash length, `THASH-1004` limits, `THASH-1006` no files, `THASH-429` busy, `THASH-9001` cancelled/unclassified/worker failure.

## Upstream reference

`evanw/thumbhash` — `thumbhash@0.1.1` **MIT**, commit `d2e50a74ac26d1e2539c8b6160ea8828b5307de3`: `rgbaToThumbHash(w, h, rgba) + thumbHashToDataURL(hash)` concept only. Independent pure-TypeScript implementation; no thumbhash runtime dependency.
