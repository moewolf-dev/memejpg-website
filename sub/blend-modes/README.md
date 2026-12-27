# Two-Image Blend Modes (`/tools/blend-modes`)

Mix a top image over a base image locally with `multiply`, `screen` or `overlay` blend modes.

## What it does

- Pick exactly two rasters (JPEG / PNG / WebP / GIF / AVIF / BMP; each ≤ 64 MB, edge ≤ 8192 px, ≤ 16,777,216 pixels): first is the base, second is the top.
- Output canvas uses **base-image coordinates and dimensions**; the top is placed by `center` (floor division), `top-left` or `bottom-right` and clipped to the base canvas; uncovered base pixels are copied unchanged.
- Separable blend formulas run in normalized sRGB channels with W3C source-over compositing and premultiplied-alpha math (`Co = as*(1-ab)*Cs + as*ab*B(Cb,Cs) + (1-as)*ab*Cb`, `ao = as + ab - as*ab`). Fully transparent pixels (`alpha = 0`) are ignored; unpremultiplied PNG output avoids dark halos.
- Output is a sanitized PNG `*-blended.png`; result metadata includes `mode`, `align`, `offsetX`, `offsetY`, base/top sizes and `blendedPixels`.
- Eight UI languages, versioned page API / MCP.

## Limits and scope

- Only `multiply`, `screen` and `overlay` are implemented; this is not a full Photoshop blend suite, collage layout, watermark or image diff.
- Exactly 2 files (`BLEND-1006` otherwise); corrupt files `BLEND-1002`; oversized/edge limits `BLEND-1004`; config warnings for invalid mode/align.
- Everything stays in the browser; no upload, login or third-party request.

## Upstream reference

Catalogue pin: `jimp-dev/jimp` `jimp@2.3.0` (MIT; GitHub tag `v2.3.0` annotated tag object `968e08c79e50b9dfa7c023954ae95321d44a5c43`, peeled commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`; `LICENSE` MIT, no `NOTICE`; re-checked 2026-12-27). No upstream code copied and no runtime dependency; `core/blend-modes.ts` is an independent implementation.

## Automation

Namespace: `window.memejpgBlendModes.v1` — see [MCP.md](./MCP.md).

## Development

Shared decoding, workbench and i18n live in [`../image-toolkit/`](../image-toolkit/README.md).

```bash
npx vitest run sub/image-toolkit sub/blend-modes
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b13.spec.ts --project=chromium
```
