# Percent Rectangle Crop (`/tools/percent-crop`)

Crop one image to an explicitly chosen percentage rectangle with defined pixel rounding, a 1×1 pixel minimum and edge clamping.

## What it does

- One raster (JPEG / PNG / WebP / GIF / AVIF / BMP; ≤ 64 MB, edge ≤ 8192 px, ≤ 16,777,216 pixels).
- Config `{ x, y, width, height }` in percent. Defaults are `0, 0, 100, 100` (full image); `x`/`y` clamp to 0–100, `width`/`height` must be positive (≤0 returns warning and processing fails `CROP-1007`; values >100 clamp to 100).
- **Pixel rounding and alignment:** each edge is rounded with `Math.round` to the nearest integer pixel: `left = round(x% × W)`, `right = round((x+width)% × W)`, `top = round(y% × H)`, `bottom = round((y+height)% × H)`; each edge is then clamped to `[0, W]`/`[0, H]` (left/top to `W-1`/`H-1`). If a tiny percentage rounds right/top onto the left/top edge, the crop expands to the **1×1 pixel minimum** at that edge. Results are never out of bounds and never zero-sized.
- Same percentage selection is resolution-independent and unaffected by CSS display scaling, viewport size, zoom or device pixel ratio: output pixels depend only on natural image dimensions and the percent config.
- Output is a metadata-stripped PNG `${base}-cropped.png`; opaque pixel bytes and alpha semantics are preserved exactly. The core crop copies raw RGBA bytes, but browser Canvas/PNG encoding uses premultiplied alpha and may round hidden RGB of semi-transparent pixels (`alpha=0` hidden RGB is not retained in PNG); no hidden-RGB lossless claim. Job metadata includes `sourceWidth`, `sourceHeight`, `width`, `height` and `rect: {x,y,width,height}`.
- Errors: `CROP-1004` file/edge/pixel limit, `CROP-1007` missing/invalid rectangle (zero or negative size), `CROP-1002` decode/encode, `CROP-1001` invalid buffer/dimensions, `CROP-1006` no files, `CROP-429` busy.
- Eight UI languages, versioned API `window.memejpgPercentCrop.v1`; fully browser-local, no upload/login/third-party requests.

## Scope and limits

- Not a preset/template crop (document photo, social avatar), not centered/contain/cover resize, not circle/rounded crop and not nine-grid slicing. No drag handles or rotation; percentages are entered explicitly.

## Upstream reference

Catalogue pin: `image-js/image-js` `image-js@1.7.1` (MIT; GitHub tag `v1.7.1` lightweight at commit `21d5baabc4f967f947948329a00983f16cf8a05d`; `LICENSE` MIT, no `NOTICE`; re-checked 2026-12-27). No upstream code copied and no runtime dependency; `core/percent-crop.ts` is an independent implementation.

## Automation

Namespace: `window.memejpgPercentCrop.v1` — see [MCP.md](./MCP.md).

## Development

Shared workbench/decoder/i18n live in [`../image-toolkit/`](../image-toolkit/README.md).

```bash
npx vitest run sub/image-toolkit/core/percent-crop.spec.ts
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b15.spec.ts --project=chromium
```
