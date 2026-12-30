# SSIM image similarity (`/tools/ssim`)

Compare exactly two equal-size local rasters and return a true local structural similarity (SSIM) map plus its arithmetic mean, with a downloadable visualization PNG and verification JSON. SSIM is a documented statistic under the settings below — it is not a pixel-difference map and does not guarantee visual quality.

## What it does

- Catalog item **#88 结构相似度 SSIM** (`ssim`); distinct from `image-diff` (pixel difference heatmap), `image-size-report` and `blur-detect`.
- Accepts exactly two rasters **in order: image A then image B** (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB each). Limits: ≤4096 px edge, ≤1,000,000 equal pixels, ≤200,000,000 operations (`pixels × (windowSize×12 + 8)`). Different dimensions are rejected with `SSIM-1005` before scanning; missing/extra files `SSIM-1006`; exceeding limits `SSIM-1004`.
- **Configuration**:
  - `windowSize`: odd integer 3–15, default `7`.
  - `background`: `#rrggbb`, default `#ffffff`.
  - Invalid values are rejected during processing (`SSIM-1001`); page API `configure` keeps the previous value and returns `warnings`.
- **Flatten + luma** (per image):
  - `alpha=0` uses the opaque background and never reads hidden RGB.
  - `alpha=255` uses `(R,G,B)`.
  - Otherwise per channel `comp = round((C×alpha + bg×(255−alpha)) / 255)`.
  - `luma = round(0.2126×R + 0.7152×G + 0.0722×B)` in 0..255.
- **Local SSIM**: uniform `w×w` (`w = windowSize`) box window over every pixel with reflect-101 borders (also for images smaller than the window; a size-1 axis maps to itself). Over `N = w²` samples: population means `ux, uy`, variances `varX, varY` (clamped ≥0 for floating error) and covariance `cov`. With `L=255`, `K1=0.01`, `K2=0.03`, `C1=6.5025`, `C2=58.5225`:
  `ssim = clamp( ((2·ux·uy + C1)(2·cov + C2)) / ((ux² + uy² + C1)(varX + varY + C2)), −1, 1 )`.
- **Outputs**:
  - `mssim` = arithmetic mean of the full-size `w×h` SSIM map; `min`/`max` = map extrema.
  - Visualization PNG `<baseA>-ssim.png`: opaque grayscale, `gray = clamp(round((ssim+1)×127.5), 0, 255)`, alpha 255.
  - Verification JSON `<baseA>-ssim.json`: `tool`, `version`, `imageA`/`imageB` (name/dimensions), `config`, `luma`, `alphaRule`, `boundary`, `window`, `constants`, `mapGray`, `mssim`, `min`, `max`, `ssimMap {width,height,data:number[]}` (full float map in row-major order) and `notice`.
- Deterministic, work-counted yields/cancellation (`SSIM-9001`), source untouched, no upload/telemetry/CDN/script execution.

## Errors

`SSIM-1001` invalid dimensions/config/pixels, `SSIM-1002` decode/PNG encode failure, `SSIM-1004` file/dimension/pixel/operation limit, `SSIM-1005` size mismatch, `SSIM-1006` need exactly image A then image B, `SSIM-429` busy, `SSIM-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `obartra/ssim` **MIT** `v5.0.1` / commit `cd8c8b5c1f6f8ea81d2d214aab217609eb62f0ba`, package `ssim.js@5.0.1`. The actual v5 API is `ssim(image1, image2, { ssim: 'gaussian' | 'weber', windowSize, map: true, downsample: false | 'wang' | 'original' | 'fast', rgb2grayVersion: 'original' | 'integer' | 'matlab', k1, k2, bitDepth, maxSize })` returning `{ mssim, ssim_map?: { width, height, data: number[] }, performance }`; `ssim_map` is only returned with `map: true`. v5.0.1 removed the old `fast`/`original`/`bezkrovny` algorithm options, so the catalogue entry `"ssim: 'weber' | 'fast'"` and the `ssimMap` property name are inaccurate (the real option is `ssim` and the returned property is `ssim_map`; the default v5 path is Gaussian/Wang/Matlab, while `weber` is the legacy denser box variant). This tool is an independent pure-TypeScript implementation in `core/ssim.ts` with its own uniform box window, explicit `C1`/`C2`, alpha flattening, rounded Rec.709 luma, reflect-101 borders and map visualization; no ssim.js code or runtime dependency is imported.

## Automation

Page API namespace: `window.memejpgSsim.v1` — see [MCP.md](./MCP.md).
