# Alpha edge feather (`/tools/alpha-feather`)

Feather only the alpha contour with a separable Gaussian while keeping visible RGB intact and propagating source colors into newly visible pixels, avoiding hidden-RGB leaks and black fringes. Catalog item **#65 透明边缘羽化** (`alpha-feather`). It is not an ordinary RGB blur.

## What it does

- Accepts one local raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB; ≤4096 px edge / ≤4,000,000 pixels). No upload, telemetry, CDN, WASM or runtime dependency.
- Config: `radius` integer 1–16 (default `4`). Invalid values fail `FEATHER-1001` at process time and `configure` keeps prior values with `warnings`.
- **Alpha-only Gaussian**: kernel length `2r+1`, `sigma = r/2`, normalized weights `exp(-k²/(2σ²))`. Horizontal then vertical pass on the alpha channel only with **replicate-border** clamping; final alpha is `round(clamped 0..255)`. RGB is never blurred.
- **Color preservation / propagation**: pixels with original `alpha > 0` keep their RGB bytes unchanged. Pixels originally `alpha === 0` that become visible (`outAlpha > 0`) receive the RGB of the nearest original visible pixel by 8-neighborhood Chebyshev BFS seeded row-major up to depth `r` with fixed neighbor order `(-1,-1),(0,-1),(1,-1),(-1,0),(1,0),(-1,1),(0,1),(1,1)`. Hidden RGB at `alpha=0` is never read or leaked, so edges cannot turn black. Pixels with output `alpha === 0` clear RGB to `(0,0,0,0)`; if the source has no visible pixel, output stays fully transparent.
- Deterministic, yields during rows and BFS checks cancellation (`FEATHER-9001`); complexity `width×height×(2(2r+1)+4) ≤128,000,000` (`FEATHER-1004`). Output is sanitized PNG `<base>-feathered.png`; report contains `newlyVisiblePixels`, `clearedTransparentPixels`, `alphaChangedPixels`, `radius`, `sigma`.

## Errors

`FEATHER-1001` invalid config/dimensions/buffer, `FEATHER-1002` decode/PNG encode failure, `FEATHER-1004` file/pixel/complexity limit, `FEATHER-1006` no file, `FEATHER-429` busy, `FEATHER-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab` (package `@techstark/opencv-js@5.0.0-release.1`; OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`). Actual OpenCV API concept: `cv.GaussianBlur(alpha, alpha, { sigmaX: radius, sigmaY: radius })` on a single-channel alpha Mat. The catalogue entry is semantic only: OpenCV does not define RGB propagation, alpha-aware boundaries or hidden-RGB rules. This tool is an independent pure-TypeScript alpha-only separable Gaussian plus deterministic nearest-visible color propagation; no OpenCV/WASM/CDN/runtime dependency.

## Automation

Page API namespace: `window.memejpgAlphaFeather.v1` — see [MCP.md](./MCP.md).
