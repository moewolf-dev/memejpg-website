# Sprite Sheet Frame Splitter (`/tools/sprite-split`)

Split a sprite sheet into individual PNG frames using an explicit JSON frame table; unlike nine-grid slicing this is not a regular grid.

## What it does

- Accepts one raster sprite sheet (JPEG / PNG / WebP / GIF / AVIF / BMP; ≤ 64 MB, edge ≤ 8192 px, ≤ 16,777,216 pixels) and an explicit frame table.
- Frame table schema (strict JSON, exact keys only):

```json
{
  "frames": [
    { "name": "idle", "x": 0, "y": 0, "w": 16, "h": 16 },
    { "name": "gem.png", "x": 32, "y": 0, "w": 16, "h": 16 }
  ]
}
```

- `frames` must contain 1–128 objects; each has exactly `name`, `x`, `y`, `w`, `h` (non-negative integer coordinates, positive integer size). No external URL, image or metadata fields are accepted.
- Names must be safe ASCII basenames (`^[A-Za-z0-9][A-Za-z0-9._-]{0,59}$`, no `..`, no trailing dot, no Windows reserved device names); output names are case-insensitively unique and end in `.png`.
- Frames are cropped on exact sheet coordinates (overlap and non-grid positions supported) with RGBA/alpha copied unchanged; every frame is encoded as metadata-stripped PNG and packed at the ZIP root; total output pixels are limited to 64,000,000.
- Output ZIP is `${sheetBase}-sprites.zip`; errors: invalid JSON/schema/names/count/duplicates `SPRITE-1010`, frame outside sheet `SPRITE-1009`, resource/total pixels `SPRITE-1004`, decode `SPRITE-1002`.
- Eight UI languages, versioned page API / MCP.

## Limits and scope

- No automatic frame detection, grid slicing, external frame-sheet URLs, nested folders or ICO/manifest outputs.
- Not nine-grid slicing, long-image slicing or generic crop.
- Everything stays in the browser; no upload, login or third-party request.

## Upstream reference

Catalogue pin: `image-js/image-js` `image-js@1.7.1` (MIT; GitHub tag `v1.7.1` is a lightweight tag directly at commit `21d5baabc4f967f947948329a00983f16cf8a05d`; `LICENSE` MIT, no `NOTICE`; re-checked 2026-12-27). No upstream code copied and no runtime dependency; `core/sprite-split.ts` is an independent implementation.

## Automation

Namespace: `window.memejpgSpriteSplit.v1` — see [MCP.md](./MCP.md).

## Development

Shared decoding, workbench and i18n live in [`../image-toolkit/`](../image-toolkit/README.md).

```bash
npx vitest run sub/image-toolkit sub/sprite-split
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b13.spec.ts --project=chromium
```
