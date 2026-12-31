# MCP / Browser Automation API: Auto Deskew Scan

> API version: `1.0` **Namespace:** `window.memejpgDeskew.v1` **Page:** https://memejpg.com/tools/deskew

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one file authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input raster: JPEG/PNG/GIF/WebP/AVIF/BMP, ≤64 MiB, ≤4096 px edge, ≤4,000,000 pixels.

## Configuration

| Field | Range | Default | Notes |
| --- | --- | --- | --- |
| `auto` | boolean | `true` | Auto text-line skew estimate; low confidence/blank fails `DESKEW-1005`. |
| `angle` | finite number −45..45 | `0` | Manual skew angle used when `auto=false`; positive = text slopes down-right (clockwise). |
| `background` | `#rrggbb` | `#ffffff` | Opaque expanded-canvas background; source alpha is flattened over it. |

`configure` keeps prior values and returns `warnings`; invalid `process` config fails `DESKEW-1001`.

## Semantics

- Auto search range −20°..+20° (0.5° steps, parabolic refinement); confidence threshold `0.15`; blank/low-contrast or insufficient ink returns detected=false and fails `DESKEW-1005` with manual fallback guidance.
- `skewAngle > 0` = clockwise text-line skew; correction rotates by `-skewAngle` (counter-clockwise). Output expands to rotated bounding box, bilinear sampling over opaque configured background; `alpha=0` hidden RGB never read.
- Output `<base>-deskewed.png`; `getJob` result includes `deskew` report (`sourceWidth`, `sourceHeight`, `width`, `height`, `skewAngle`, `correctionAngle`, `skewDirection`, `correctionDirection`, `confidence`, `mode`, `background`, `threshold`, `inkRatio`, `sampleWidth`, `sampleHeight`, `analysisReason`, `totalPixels`, `operations`, `semantics`).
- Limits: output ≤4096 px/4,000,000 px; operations ≤128,000,000; yields/cancellation `DESKEW-9001`.

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="deskew-file-input"]` |
| Auto / manual angle / background | `deskew-auto` / `deskew-angle` / `deskew-background` |
| Start / cancel | `deskew-process` / `deskew-cancel` |
| Result / summary / preview / download | `deskew-result` / `deskew-summary` / `deskew-preview` / `deskew-download` |
| Error / automation panel | `deskew-error` / `deskew-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="deskew-file-input"]', './scan.png')
const started = await page.evaluate(() => window.memejpgDeskew.v1.process({ config: { auto: true, background: '#ffffff' } }))
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgDeskew.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
console.log(job.value.results[0].deskew)
await page.click('[data-testid="deskew-download"]')
```

## Errors

`DESKEW-1001` invalid config/dimensions, `DESKEW-1002` decode/encode failure, `DESKEW-1004` limits, `DESKEW-1005` blank/insufficient-text/low-confidence/out-of-range auto estimate (manual angle fallback), `DESKEW-1006` no files, `DESKEW-429` busy, `DESKEW-9001` cancelled/unclassified.

## Upstream reference

`TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab` (`@techstark/opencv-js@5.0.0-release.1`, OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`); actual APIs `cv.minAreaRect(points)` → RotatedRect, `cv.getRotationMatrix2D(center,angle,scale)` → Mat, `cv.warpAffine(src,dst,M,dsize[,flags[,borderMode[,borderValue]]])`. Catalogue shorthand omits output args; this implementation is independent pure TypeScript with no OpenCV/WASM runtime dependency.
