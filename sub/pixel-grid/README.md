# Pixel grid preview (`/tools/pixel-grid`)

Render a ruler-aligned pixel grid preview and PNG export from a local raster, with original-coordinate/RGBA inspection. Catalog item **#82 像素网格预览** (`pixel-grid`). Distinct from plain nearest-neighbor upscale (`pixel-nearest`) and nine-grid slicing (`nine-grid-slice`).

## What it does

- Accepts one local raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB; source ≤4096 px edge / ≤4,000,000 pixels). No upload, telemetry, CDN, WASM or runtime dependency.
- Config: `scale` integer 4–64 px per source pixel cell (default `16`), `labelEvery` integer 1–16 source pixels between coordinate ruler labels and major grid lines (default `1`). Invalid values fail `PGRID-1001`; `configure` keeps prior values with warnings.
- **Grid geometry/PNG**: output width = `28 + sourceWidth×scale`, height = `28 + sourceHeight×scale` (28 px top/left rulers; ≤4096 px edge / ≤4,000,000 output pixels / ≤128,000,000 operations / ≤64 MiB output). Every source pixel becomes an aligned `scale×scale` cell; transparent pixels (`alpha=0` hidden RGB ignored) and semi-transparent pixels are composited over a deterministic light checkerboard cell background; grid boundary lines are drawn at every cell and stronger major lines at `labelEvery` coordinates; 5×7 bitmap digit labels mark source x/y coordinates on rulers. Output opaque RGBA PNG (`<base>-pixel-grid.png`, color type 6) with no metadata.
- **Interactive inspection**: preview shows the exported ruler-aligned grid image; moving over or clicking the preview reports the original source coordinate `x,y` and source `RGBA(r,g,b,a)` (decoded locally from the selected file). Out-of-grid positions show the hint.
- **Worker/limits**: grid rendering + RGBA PNG encoding run in a restricted cancellable module Worker terminated on success/error/cancel/timeout; cancellation `PGRID-9001`.

## Errors

`PGRID-1001` invalid config/dimensions/buffer, `PGRID-1002` decode/encode failure, `PGRID-1004` file/source/output/operation limit, `PGRID-1006` no file, `PGRID-429` busy, `PGRID-9001` cancelled/worker failure/timeout.

## Upstream reference

Catalogue pin: `image-js/image-js` **MIT** `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d` (package `image-js@1.7.1`). Actual concept `drawLineOnImage` per-cell grid + nearest-neighbor scale; this tool is an independent pure-TypeScript rasterizer with aligned rulers/bitmap labels/checkerboard alpha and interactive coordinate/RGBA inspection; no image-js runtime dependency.

## Automation

Page API namespace: `window.memejpgPixelGrid.v1` — see [MCP.md](./MCP.md).
