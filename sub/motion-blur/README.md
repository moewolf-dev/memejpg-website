# Motion blur (`/tools/motion-blur`)

Directional linear motion blur with explicit angle and kernel length, premultiplied-alpha bilinear sampling and replicate borders. Catalog item **#53 运动模糊** (`motion-blur`). It is not a region/box blur and is **not** advertised as a secure privacy redaction tool.

## What it does

- Accepts one local raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB; ≤4096 px edge / ≤4,000,000 pixels). No upload, telemetry, CDN, WASM or runtime dependency.
- Config: `angle` number 0–180° (default `0`; `0` horizontal, `90` vertical; positive rotates clockwise in image y-down coordinates), `length` integer 1–64 (default `9`). Invalid values fail `MOTION-1001` at process time and `configure` keeps prior values with `warnings`.
- **Kernel/boundary**: linear PSF with `length` equal-weight taps evenly spaced from `-(length-1)/2` to `+(length-1)/2` along `(cos angle, sin angle)`; each tap sampled with bilinear interpolation, coordinates clamped/replicated to image bounds. Length 1 preserves visible RGBA bytes (and clears hidden RGB at `alpha=0`).
- **Premultiplied alpha**: each sample uses premultiplied RGBA; `alpha=0` hidden RGB is never read; taps are averaged and output is un-premultiplied; output `alpha=0` clears RGB. This prevents dark/colored fringes and alpha-weighted bleeding.
- Deterministic, yields every 16 rows and cancellation `MOTION-9001`; complexity `width×height×length×4 ≤128,000,000` (`MOTION-1004`). Output is sanitized PNG `<base>-motion-blur.png`; report includes angle, length, operations and premultiplied flag.
- Not a security control: motion blur is a visual effect and may be insufficient or reversible for redaction.

## Errors

`MOTION-1001` invalid config/dimensions/buffer, `MOTION-1002` decode/PNG encode failure, `MOTION-1004` file/pixel/complexity limit, `MOTION-1006` no file, `MOTION-429` busy, `MOTION-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab` (package `@techstark/opencv-js@5.0.0-release.1`; OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`). Actual concept `cv.filter2D(src, dst, -1, kernel)` with a linear motion PSF kernel; this tool is an independent pure-TypeScript bilinear linear-tap implementation with premultiplied alpha and replicate borders; no OpenCV/WASM/CDN/runtime dependency.

## Automation

Page API namespace: `window.memejpgMotionBlur.v1` — see [MCP.md](./MCP.md).
