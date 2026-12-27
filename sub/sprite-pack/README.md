# Sprite Sheet Packer & JSON Atlas (`/tools/sprite-pack`)

Pack multiple images into one PNG sprite sheet plus a JSON frame table in a ZIP; the strict frame JSON is compatible with [sprite-split](../sprite-split/README.md) for pixel round-trips.

## What it does

- Accepts 1–20 local rasters (JPEG / PNG / WebP / GIF / AVIF / BMP; each ≤ 64 MB, edge ≤ 8192 px, ≤ 16,777,216 pixels).
- Config: `maxWidth` 4–8192 (default 2048), `padding` 0–16 px (default 0, transparent gaps/background).
- Deterministic shelf packing: frames are ordered by height descending, width descending, then input index; rows are placed left-to-right with padding and wrapped at `maxWidth`.
- Frame names are safe ASCII basenames derived from source file names (path separators/unsafe characters replaced, reserved Windows device names prefixed, duplicates resolved deterministically as `name`, `name-2`, `name-3` in input order).
- Output ZIP `${firstStem}-sprite-pack.zip` contains only root paths `atlas.png` (metadata-stripped PNG, exact RGBA/alpha copied) and `atlas.json` (`{"frames":[{"name","x","y","w","h"}]}` exactly, no extra keys). `atlas.json` can be pasted into sprite-split with `atlas.png` for an exact pixel round-trip.
- Output atlas is limited to 8192 px per edge and 16,777,216 pixels; errors `PACK-1001` invalid input/count/frame, `PACK-1002` decode/encode, `PACK-1004` file or atlas limits, `PACK-1006` no files, `PACK-429` busy, `PACK-9001` unexpected.
- Eight UI languages, versioned page API / MCP; fully browser-local, no upload/login/third-party requests.

## Scope and limits

- Not sprite-split, nine-grid slicing, collage or image diff. No rotation, trimming, trimming of transparent bounds, folders/manifests, external URLs or ICO output.

## Upstream reference

Catalogue pin: `soimy/maxrects-packer` `maxrects-packer@3.0.0` (MIT; annotated GitHub tag `v3.0.0` peels to commit `88b5d746b41b2bfed500e6aeaafd6d8e7c10b60e`; `LICENSE` MIT, no `NOTICE` file in the tag tree; `package.json` version 3.0.0; re-checked 2026-12-27). No upstream code copied and no runtime dependency; `core/sprite-pack.ts` is an independent shelf-packing implementation.

## Automation

Namespace: `window.memejpgSpritePack.v1` — see [MCP.md](./MCP.md).

## Development

Shared workbench/decoder/i18n live in [`../image-toolkit/`](../image-toolkit/README.md).

```bash
npx vitest run sub/image-toolkit sub/sprite-pack
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b14.spec.ts --project=chromium
```
