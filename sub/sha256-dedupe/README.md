# Exact duplicate image dedupe (SHA-256) (`/tools/sha256-dedupe`)

Group byte-identical image files using native WebCrypto SHA-256 plus exact raw-byte comparison, then download local JSON/CSV manifests. This is exact raw-byte deduplication, not visual similarity.

## What it does

- Select **1–20** raster files (PNG / JPEG / GIF / WebP / BMP / AVIF; ≤64 MiB per file, ≤300 MiB total). File count/size violations fail with `SHA256-1004`; source types/headers whose leading bytes do not match one of those six image signatures fail with `SHA256-1003`. This is a magic-header signature check only, not a full image decode or validity guarantee; files are never decoded.
- Files are never decoded or re-encoded. The tool hashes the exact selected file bytes with `crypto.subtle.digest('SHA-256', bytes)`; if WebCrypto SHA-256 is unavailable or fails, the job fails explicitly with `SHA256-1002`. There is **no** FNV/hash fallback.
- Selection order and local entry IDs are preserved. The picker does **not** deduplicate by file name: same-name/same-bytes selections remain separate records, same-name/same-size different bytes are not merged, and same-pixel files with different metadata bytes are separate unique contents.
- Indexing is by `size:sha256`. Candidates are then confirmed by reading both sources in `64 KiB` chunks and comparing every raw byte before joining a duplicate group; a hypothetical hash/size collision cannot produce a false duplicate group.
- Duplicate groups are numbered `g1`, `g2`, … in first-selection order. Within a group, the first selected file is `original` and later members are `duplicate`; files without a duplicate are `unique`.
- Summary savings are explainable: `savedBytes = sum((count-1)*bytes) over duplicateGroups` (`savedFormula` in JSON).
- Outputs are local downloads only: `memejpg-sha256-dedupe.json` (`application/json`) and `memejpg-sha256-dedupe.csv` (`text/csv;charset=utf-8`). No upload, no new telemetry, no source file modification/deletion, no ZIP, no transcoding.
- Processing is sequential, releases byte buffers between files, yields between files and between 64 KiB comparison chunks, and supports cancellation (`SHA256-9001`). Preview/reports stay in the page until the user downloads them.

## Report formats

JSON report fields: `tool`, `version`, `algorithm`, `byteEquality`, `notice`, `files[]` (`id`, `index`, `name`, `bytes`, `sha256`, `role`, `groupId`, `memberIndex`), `duplicateGroups[]` (`groupId`, `sha256`, `bytes`, `count`, `savedBytes`, `members[]`), and `summary` (`totalFiles`, `totalBytes`, `uniqueContents`, `duplicateGroups`, `duplicateFiles`, `savedBytes`, `savedFormula`).

CSV header: `role,group_id,member_index,selection_index,file_id,name,bytes,sha256,group_count,group_saved_bytes`. Every cell is quoted/escaped per RFC-style CSV rules (`"` doubled, comma/CR/LF quoted). Cells beginning with `=`, `+`, `-`, `@` (including after leading whitespace/newlines), tab/CR, or full-width dangerous symbols `＝＋－＠`/`−` are prefixed with `'` to block spreadsheet formula injection. JSON preserves the original file names verbatim; only CSV cells receive the protective prefix.

## Scope and limits

- This is the official catalogue #96 exact duplicate dedupe tool. It is distinct from the collage's internal upload interception/FNV content hash, file renaming, pixel-diff, perceptual hashing, or similarity search; it never calls two different files visually similar.
- Limits: 20 files, 64 MiB per file, 300 MiB total, 64 KiB comparison chunks. Larger inputs fail `SHA256-1004` without partial output; unsupported/corrupt images fail `SHA256-1003`; empty selection/API input fails `SHA256-1006`; busy API fails `SHA256-429`.
- Errors: `SHA256-1001` invalid API/source input, `SHA256-1002` WebCrypto SHA-256 unavailable or read/encode failure, `SHA256-1003` unsupported source type or image header signature, `SHA256-1004` file/size/total limit, `SHA256-1006` missing files, `SHA256-429` a job is already running, `SHA256-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `Daninet/hash-wasm` (MIT) `v4.13.0`, commit `867bb9764fbff6dc4808a54f40e3249f474678f9`; the upstream SHA-256 entry `createSHA256().update(bytes).digest("hex")` was used only as a reference for SHA-256 digest semantics. This tool is an independent native WebCrypto implementation: no hash-wasm code, WASM, CDN, or third-party runtime dependency is imported.

## Automation

Namespace: `window.memejpgSha256Dedupe.v1` — see [MCP.md](./MCP.md).

## Development

Shared workbench/decoder/i18n live in [`../image-toolkit/`](../image-toolkit/README.md).

```bash
npx vitest run sub/image-toolkit/core/sha256-dedupe.spec.ts
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b25.spec.ts --project=chromium
```
