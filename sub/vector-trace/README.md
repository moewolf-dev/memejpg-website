# Raster to SVG vector trace (`/tools/vector-trace`)

Trace a real raster into **SVG vector paths** with connected contour tracing, holes and closed-loop simplification. Catalog item **#79 图片转 SVG 矢量轮廓** (`vector-trace`). No upload, telemetry, CDN, WASM or runtime dependency.

## What it does

- Accepts one raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB; ≤2048 px edge; ≤1,000,000 px). Alpha <128 is transparent (background/holes) and hidden RGB at transparent pixels is never read. Opaque pixels are quantized with the deterministic independent median-cut quantizer into at most `colors` opaque layers (2–32, default 8; transparency is not counted as a colour).
- **Real contour tracing**: for each colour label the union of its pixel cells is followed along the integer lattice in 4-connectivity (right-turn resolution at diagonal saddles) into closed polygonal loops, including outer contours and holes. Not per-pixel rectangles, not an embedded image and not an edge map.
- **Simplification**: collinear vertices are removed, then closed loops are simplified with a perpendicular-distance tolerance `simplify` px (0–8, default 0.5) using deterministic iterative vertex removal, never below 3 vertices. Loops whose absolute area is below `minArea` px² (integer 0–1024, default 1) are dropped.
- **SVG output**: one `<path fill="#rrggbb" fill-rule="evenodd" d="M…L…Z …"/>` per colour group (all its contours and holes), ordered by weight descending then palette label. Every coordinate is a self-generated integer whitelist validated against the viewBox; no scripts, external links/hrefs, embedded `<image>`, styles, metadata or `innerHTML` are produced. Output `<base>-vector.svg`.
- **Limits**: 4096 loops, 500,000 boundary edges, 200,000 nodes, 64,000,000 operations, 4 MiB SVG and 1,000,000 source pixels (`TRACE-1004`). Decode runs on the main thread, tracing/SVG generation run in a restricted cancellable module Worker terminated on success/error/cancel/timeout; cancellation `TRACE-9001`.

## Errors

`TRACE-1001` invalid config/argument, `TRACE-1002` invalid dimensions/pixel buffer/decode/open contour, `TRACE-1004` file/edge/pixel/loop/edge/node/operation/output byte limit, `TRACE-1006` no file, `TRACE-429` busy, `TRACE-9001` cancelled/unclassified worker failure.

## Upstream reference

Catalogue pin: `jankovicsandras/imagetracerjs` — `imagetracerjs@1.2.6` **Unlicense**, tag `1.2.6` / commit `f66099fe02592378013d434922bf9b162ed0eb75`; entry concept `imagedataToSVG(imageData, options) / imagedataToTracedata + svgstring`. This tool is an independent pure-TypeScript lattice contour tracer with its own colour quantization, simplification and safe SVG writer; it imports no imagetracerjs code and ships no dependency/WASM.

## Automation

Page API namespace: `window.memejpgVectorTrace.v1` — see [MCP.md](./MCP.md).
