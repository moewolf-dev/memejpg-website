# Batch damaged/unsupported image check (`/tools/damaged-detect`)

Try actual local browser decoding on up to 20 files and download a stable JSON/CSV status report. Magic-header recognition is only used to route classification; it never alone declares a file corrupt, and a decode result is not a proof of security or lossless integrity.

## What it does

- Catalog item **#99 批量损坏/不支持的图片检测** (`damaged-detect`); distinct from header-only `magic-format-detect` and per-tool decode errors. Limits: 1–20 files, ≤64 MiB per file, ≤300 MiB total, ≤8192 px edge, ≤16,777,216 pixels.
- Reads **only the first 4096 bytes** (hard read boundary) for signature and bounded dimension recognition. SVG/HTML/script markup is detected and **blocked without decoding, rendering or executing**, so no remote resources or scripts can run.
- **Safe decode gate**: only **PNG / JPEG / GIF / WebP / BMP** are decodable formats. Before any actual decode, the tool must parse finite, positive header dimensions within the pixel/edge limits and the runtime baseline probe for that format must pass. The decoder receives a Blob slice with the recognized safe raster MIME (`image/png`, `image/jpeg`, `image/gif`, `image/webp`, `image/bmp`) — never the user MIME and never SVG/HTML bytes. Each decoded bitmap is closed immediately per file.
- **Recognized but not decoded**:
  - `TIFF`, `ICO`, `AVIF`, `HEIF` have no bounded dimension parser in this tool and are reported `unsupported` / `unsupported-header-dimensions` **without decoding**; they are not called corrupt.
  - Recognized PNG/JPEG/GIF/WebP/BMP whose dimensions cannot be safely parsed inside the first 4096 bytes (for example JPEG SOF beyond the head boundary, truncated header) are reported `uncertain` / `dimensions-unavailable` **without decoding**; unknown dimensions are not damage.
  - Parsed dimensions outside limits are `limited` / `pixel-limit` **before decoding**.
- **Runtime baseline probes**: small generated PNG/JPEG/WebP/GIF/BMP fixtures are actually decoded with `createImageBitmap`; the `probeSupport` results are included in the report. Failed probe (`false`) → `unsupported` / `format-probe-unsupported` without decoding; missing/unverified probe → `uncertain` / `format-support-unknown` without decoding. Supported and uncertain states are kept distinct.
- **Decode scope**: `createImageBitmap` decodes the first/default frame of an image. Browsers differ in tolerance for truncated or malformed data: one engine may decode a truncated PNG stream as a readable first frame while another rejects it. A successful decode therefore only means the current browser produced a first/default frame; it does not prove the input is intact, lossless or safe, and trailing bytes, appended data, metadata, whole-file integrity and full animation are not verified. No upload, telemetry, CDN, source modification or remote resource.
- **Status taxonomy**:
  - `ok` (`decoded`): bounded header dimensions in limits, baseline probe passed, actual browser decode succeeded.
  - `unsupported`: active SVG/HTML blocked, decoder API unavailable, baseline probe failed, or recognized format lacks bounded header dimension parsing.
  - `unrecognized` (`unknown-signature`): header signature not recognized; not called corrupt.
  - `failed` (`decoder-rejected`): bounded PNG/JPEG/GIF/WebP/BMP dimensions in limits, baseline probe passed, actual decoder rejected the bytes (e.g. truncated PNG IDAT). This is an actual decoder failure, not proof of maliciousness.
  - `uncertain`: dimensions-unavailable, format-support-unknown, decode-invalid-dimensions, or header read error. Never called corrupt.
  - `limited`: file-size-limit or pixel-limit; skipped before decoding when known from header.
- Outputs deterministic JSON (`memejpg-damaged-detect.json`) and CSV (`memejpg-damaged-detect.csv`, formula-injection protected with `'` prefix for dangerous cells; JSON keeps original names). Processing yields sequentially between files and supports cancellation (`DAMAGE-9001`).

## Report fields

JSON: `tool`, `version`, `decoder`, `probeSupport`, `notice`, `files[]` (`id`, `index`, `name`, `bytes`, `status`, `reason`, `format`, `width`, `height`, `error`), `summary` (`totalFiles`, `totalBytes`, `ok`, `unsupported`, `unrecognized`, `failed`, `uncertain`, `limited`, `decodedPixels`).

CSV header: `index,file_id,name,bytes,status,reason,format,width,height,error`.

## Errors

`DAMAGE-1001` invalid input, `DAMAGE-1004` count/total-byte limit, `DAMAGE-1006` no files, `DAMAGE-429` busy, `DAMAGE-9001` cancelled/unclassified. Per-file decode/format issues are reported in the batch result instead of aborting the job.

## Upstream reference

Catalogue pin: `image-js/image-js` MIT `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`; its `decode(bytes)` exception semantics were used only as reference for capturing decode failures. No image-js code or runtime dependency is imported; this tool calls the browser's actual safe raster decoder only after the bounded-dimension/probe gate.

## Automation

Page API namespace: `window.memejpgDamagedDetect.v1` — see [MCP.md](./MCP.md).
