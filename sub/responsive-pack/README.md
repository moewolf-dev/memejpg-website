# Responsive image pack and srcset (`/tools/responsive-pack`)

Generate multiple **downscaled** widths from one local raster, verify the actual encoded format by magic bytes, and export a ZIP plus matching `picture`/`srcset` HTML. Catalog item **#18 响应式图片套图与 srcset 代码** (`responsive-pack`).

## What it does

- Accepts one local raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB; source ≤4096 px edge and ≤4,000,000 pixels). No upload, telemetry, CDN, WASM or runtime dependency.
- Config: `widths` is 1–8 distinct integers 1–4096 (sorted ascending; default `[320, 640, 960]`), `format` is `png` / `jpeg` / `webp`, `quality` is 0.1–1 for JPEG/WebP (default 0.85). API `configure` keeps prior values and returns `warnings` for invalid fields.
- **No silent upscale**: widths greater than the source width are omitted and recorded in `skippedWidths`; output dimensions are `width × max(1, round(sourceHeight × width / sourceWidth))` and are rejected if any output height would exceed source height. If every requested width exceeds the source, processing fails `RESP-1005` instead of enlarging.
- **Resampling**: independent pure-TypeScript area-average downscale with premultiplied alpha over each destination pixel's exact fractional source support. `alpha=0` hidden RGB is never read; fully transparent output pixels stay `(0,0,0,0)`.
- **Real encoding and MIME verification**: PNG uses sanitized PNG output; JPEG/WebP use browser canvas encoding then every encoded blob is checked by magic bytes (`PNG`, `JPEG`, `RIFF…WEBP`) against the declared MIME. A fallback/mislabeled encoding fails `RESP-1002` instead of shipping a wrong extension/MIME.
- **ZIP + HTML**: ZIP contains `${stem}-${width}w.${ext}` images and `${stem}-responsive.html`; the HTML is generated from the actual encoded dimensions and uses only sanitized relative filenames (`[A-Za-z0-9_-]` stem, never `/`, `\`, `..`, quotes or markup) in `<source type="..." srcset="... 320w, ... 640w">` and `<img ... width height srcset>`. A separate HTML download is also provided.
- **Limits**: ≤8 widths; total output pixels ≤8,000,000; operations `totalOutputPixels×12 + sourcePixels ≤128,000,000`; encoded image total and ZIP size ≤64 MiB. Violations fail `RESP-1004`. Sequential per width, yields and checks cancellation (`RESP-9001`), source file untouched.

## Errors

`RESP-1001` invalid config/dimensions/unsafe output path, `RESP-1002` decode/encode/MIME mismatch/ZIP failure, `RESP-1003` unsupported, `RESP-1004` file/pixel/count/byte/operation limit, `RESP-1005` all requested widths exceed source (upscaling refused), `RESP-1006` no file, `RESP-429` busy, `RESP-9001` cancelled/unclassified.

## Upstream reference

Catalogue pins:
- `nodeca/pica` **MIT** `10.0.3` / `f897666f18e9daeff540fe03d2708ba74214a046` (`pica@10.0.3`). Actual v10 API: default export is a factory (`pica(config)`); the class is the named export `import { Pica } from 'pica'; new Pica({ features: ['ww'] })`. `.resize(from, to, { filter: 'mks2013', unsharpAmount: 0, unsharpRadius: 0, unsharpThreshold: 0, cancelToken? })` returns a Promise resolved with destination canvas; `.toBlob(canvas, mimeType[, quality])` is the promise wrapper. The catalogue entry omits that `Pica` is a named class export (or factory call) and documents only the resize call; pica's default features include WebWorkers/WASM, while this tool is an independent pure-TypeScript area resampler with no pica code or runtime dependency.
- Catalogue extra source `jamsinclair/jSquash` (`@jsquash/webp|avif encode() 多尺寸输出 + fflate zipSync`, commit `1b1964194611ece3ec984ab91c04726d1088f05e`) is a candidate WASM codec alternative; this tool does not use jSquash/WASM or any third-party runtime. It encodes via the browser's native PNG/JPEG/WebP canvas encoders and validates actual bytes, with its own ZIP writer (`zip-store`).

## Automation

Page API namespace: `window.memejpgResponsivePack.v1` — see [MCP.md](./MCP.md).
