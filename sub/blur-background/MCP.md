# MCP / Browser Automation API: Blurred background canvas

> API version: `1.0` **Namespace:** `window.memejpgBlurBackground.v1` **Page:** https://memejpg.com/tools/blur-background

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one file authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input raster: JPEG/PNG/GIF/WebP/AVIF/BMP, ≤64 MiB, source ≤4096 px edge and ≤4,000,000 pixels.
- Output: opaque RGBA PNG at the configured target size.

## Configuration

| Field | Range | Default | Notes |
| --- | --- | --- | --- |
| `width` | integer 1–4096 | `1080` | Target canvas width; target pixels ≤4,000,000. |
| `height` | integer 1–4096 | `1080` | Target canvas height. |
| `blurRadius` | integer 0–64 | `16` | Background Gaussian kernel radius (sigma `max(0.5, radius/2)`). |
| `background` | `#rrggbb` | `#ffffff` | Opaque colour used to flatten the background layer before cover crop and blur. |

`configure` keeps prior values and returns `warnings`; invalid `process` config fails `BLURBG-1001`.

## Semantics

- Background: flatten source over `background` (alpha=0 ignores hidden RGB), cover scale `max(outW/srcW, outH/srcH)` with centered crop, bilinear sampling, separable Gaussian blur with replicate borders.
- Foreground: complete sharp source, contain scale `min(outW/srcW, outH/srcH)`, rounded dimensions, centered by floor offsets, never cropped or blurred, premultiplied-alpha bilinear sampling.
- Composite foreground over blurred opaque background using source-over; output alpha is always 255. Explicitly not a solid-colour or transparent contain pad.
- Re-encode runs in a restricted cancellable module Worker terminated on success/error/cancel/timeout; source/target 4096 px and 4,000,000 px, 128,000,000 operations; cancellation `BLURBG-9001`.
- Output `<base>-blur-background.png`; `getJob` result includes `blurBg` report (`width`, `height`, `sourceWidth`, `sourceHeight`, `blurRadius`, `background`, `foreground`, `totalPixels`, `operations`, `semantics`).

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="blurbg-file-input"]` |
| Width / height / radius / background | `blurbg-width` / `blurbg-height` / `blurbg-radius` / `blurbg-background` |
| Start / cancel | `blurbg-process` / `blurbg-cancel` |
| Result / summary / preview / download | `blurbg-result` / `blurbg-summary` / `blurbg-preview` / `blurbg-download` |
| Error / automation panel | `blurbg-error` / `blurbg-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="blurbg-file-input"]', './photo.png')
await page.evaluate(() => window.memejpgBlurBackground.v1.configure({ width: 1080, height: 1080, blurRadius: 16, background: '#ffffff' }))
const started = await page.evaluate(() => window.memejpgBlurBackground.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgBlurBackground.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="blurbg-download"]')
```

## Errors

`BLURBG-1001` invalid config/dimensions, `BLURBG-1002` decode/encode failure, `BLURBG-1004` limits, `BLURBG-1006` no files, `BLURBG-429` busy, `BLURBG-9001` cancelled/unclassified/worker failure.

## Upstream reference

`jimp-dev/jimp` `v2.3.0` **MIT**, commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc` (`jimp@2.3.0`): `image.blur(radius) + image.contain({ w, h, background }) + composite foreground` concept only. Independent pure-TypeScript implementation; no Jimp runtime dependency.
