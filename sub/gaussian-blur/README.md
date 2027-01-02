# Gaussian blur (`/tools/gaussian-blur`)

Full-canvas **separable Gaussian convolution** with explicit sigma, kernel radius and boundary semantics, premultiplied-alpha convolution and RGB clearing at zero alpha. Catalog item **#52 高斯模糊** (`gaussian-blur`). Distinct from directional `motion-blur`, sharpening (`unsharp-mask`), median denoise (`median-denoise`) and `blur-background` composition.

## What it does

- Accepts one local raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB; source ≤4096 px edge / ≤4,000,000 pixels). No upload, telemetry, CDN, WASM or runtime dependency.
- Config: `sigma` number 0.1–16 (default `2`), `radius` integer 1–32 (default `6`), `boundary` `clamp` (default, replicate edge) / `reflect` (reflect-101 mirror) / `wrap` (periodic). Invalid values fail `GAUSS-1001` at process time; `configure` keeps prior values with `warnings`.
- **Kernel/math**: normalized symmetric weights `exp(-k²/(2σ²))` over integer offsets `-radius..radius` (length `2×radius+1`), horizontal then vertical pass.
- **Premultiplied alpha**: straight RGBA is converted to premultiplied channels before convolution (`alpha=0` hidden RGB is never read); after the vertical pass output is un-premultiplied, rounded and clamped to 0–255; output `alpha=0` clears RGB to `(0,0,0,0)` so hidden colour cannot leak.
- **Worker/limits**: convolution and PNG encode run in a restricted cancellable module Worker (terminated on success/error/cancel/timeout); source ≤4096 px edge / ≤4,000,000 pixels; operations `width×height×(4×radius+4) ≤128,000,000`; cancellation `GAUSS-9001`. Output RGBA PNG `<base>-gaussian-blur.png`; report includes dimensions, sigma, radius, boundary, kernel length, total pixels, operations, premultiplied flag and semantics.

## Errors

`GAUSS-1001` invalid config/dimensions/buffer, `GAUSS-1002` decode/encode failure, `GAUSS-1004` file/pixel/operation limit, `GAUSS-1006` no file, `GAUSS-429` busy, `GAUSS-9001` cancelled/unclassified worker failure.

## Upstream reference

Catalogue pin: `image-js/image-js` `v1.7.1` **MIT**, commit `21d5baabc4f967f947948329a00983f16cf8a05d` (package `image-js@1.7.1`) — concept `gaussianBlur(image, { sigma, size })`. This tool is an independent pure-TypeScript separable Gaussian convolution with explicit radius/boundary and premultiplied alpha; no image-js code or runtime dependency.

## Automation

Page API namespace: `window.memejpgGaussianBlur.v1` — see [MCP.md](./MCP.md).
