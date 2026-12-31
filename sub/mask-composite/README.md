# Three-image mask composite (`/tools/mask-composite`)

Composite an equal-size **foreground**, **background** and **grayscale mask** (in that selection order) with an explicit straight-alpha source-over rule and preserved output alpha. Catalog item **#68 自定义蒙版合成** (`mask-composite`). This is a three-input compositing tool, distinct from the single-image `alpha-mask` tool.

## What it does

- Accepts exactly **3** local rasters in order **foreground → background → mask** (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB each, ≤4096 px edge, ≤4,000,000 pixels). Wrong file count fails `MASKCOMP-1006`; unequal dimensions fail `MASKCOMP-1005`. All processing is local; no upload, telemetry, CDN, WASM or runtime dependency.
- **Exact mask rule**: for each pixel, `maskAlpha = mask[3]`; `maskValue = maskAlpha === 0 ? 0 : round(round(0.2126*R + 0.7152*G + 0.0722*B) * maskAlpha / 255)`. A transparent mask pixel ignores hidden RGB and hides the foreground; colored masks use rounded Rec.709 luma (this is explicitly different from Jimp's linear-light sRGB luminance rule for colored masks).
- **Exact foreground + source-over rule**: effective foreground alpha `fs = round(foregroundAlpha * maskValue / 255)`; background alpha `ba = backgroundAlpha`; `den = fs*255 + ba*(255-fs)`. If `den == 0`, output is `(0,0,0,0)`; otherwise for each channel `C`: `outC = round((Fc*fs*255 + Bc*ba*(255-fs)) / den)` and `outA = round(den / 255)`. Source `alpha=0` hidden RGB is never read; transparent output RGB is cleared.
- The mask scales the foreground alpha only; the real output alpha is retained (including when the background is transparent or semi-transparent). The tool is not byte dedupe, collage, watermark or the single-image alpha-mask.
- **Limits**: `width × height ≤ 4,000,000`; operations = `pixels × 24 ≤ 128,000,000` (both fail `MASKCOMP-1004`). Deterministic, yields every 16 rows with cancellation checks (`MASKCOMP-9001`), source untouched.
- **Output**: sanitized PNG `<foreground-base>-composite.png`; preview available; result metadata includes `maskComposite` counts and semantics.

## Errors

`MASKCOMP-1001` invalid config/dimensions/buffers, `MASKCOMP-1002` decode/PNG encode failure, `MASKCOMP-1003` unsupported, `MASKCOMP-1004` file/pixel/operation limit, `MASKCOMP-1005` dimension mismatch, `MASKCOMP-1006` wrong/missing file count, `MASKCOMP-429` busy, `MASKCOMP-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `jimp-dev/jimp` **MIT** `v2.3.0` / commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`, package `jimp@2.3.0`. Actual v2 APIs are `image.mask(src: Jimp): this` or `image.mask({ src, x?, y? }): this` (mutates the image; Jimp 2 rounds alpha × mask gray × mask alpha, and colored masks use linear-light sRGB luminance) and `image.composite(src, x?, y?, options?: { mode?: BlendMode; opacitySource?: number; opacityDest?: number }): this` with default `BlendMode.SRC_OVER`. The catalogue's `foreground.mask(maskImage, 0, 0)` positional call is inaccurate: the mask source/position uses a `src` image or `{src,x,y}` object, and Jimp's colored-mask luminance differs from this tool's explicit Rec.709 rule. This tool is an independent pure-TypeScript implementation; no Jimp code or runtime dependency is imported.

## Automation

Page API namespace: `window.memejpgMaskComposite.v1` — see [MCP.md](./MCP.md).
