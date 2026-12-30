# MCP / Browser Automation API: Exact Duplicate Dedupe (SHA-256)

> API version: `1.0` **Namespace:** `window.memejpgSha256Dedupe.v1` **Page:** https://memejpg.com/tools/sha256-dedupe

Browser automation calls the page API; it shares state and the real raw-byte pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- No local paths, other tabs or unauthorised files; source files are never modified, rewritten or deleted.
- Inject up to 20 rasters with `page.setInputFiles('[data-testid="dedupe-file-input"]', ['./a.png', './copy-a.png'])`.
- Downloads use the browser download event or `[data-testid="dedupe-download-json"]` / `[data-testid="dedupe-download-csv"]`.
- Every call returns `{ ok: true, value }` or `{ ok: false, error: { code, category, message } }` and never throws.

## Configuration

There are no configurable options (`configure` accepts only `{}`; non-object input returns `SHA256-1001`).

```js
{}
```

## Methods

| Method | Purpose |
| --- | --- |
| `capabilities()` | Input formats, limits (`maxFiles`, `maxFileBytes`, `maxTotalBytes`), output formats (`application/json`, `text/csv`), `algorithm: 'SHA-256'`, `byteEquality: 'chunked-exact-bytes'`, `modifiesSources: false`, selected files |
| `getConfig()` / `configure(partial)` | Read/update the empty config object; invalid input returns `SHA256-1001` |
| `listFiles()` | Authorized file summaries in selection order (no paths) |
| `process({ config? })` | Hash and group the selected files; no files returns `SHA256-1006`; returns a job id and creates JSON + CSV result blobs |
| `getJob({ jobId })` | Status, failures and result metadata (`name`, `mime`, `bytes`, `width: 0`, `height: 0`, `csvName`, `dedupe` report) |
| `cancel({ jobId })` | Cancel at the next file/chunk yield boundary |
| `getLastError()` / `schema()` | Last stable error or machine-readable contract |

## Semantics

- Inputs: 1–20 raster files (JPEG/PNG/GIF/WebP/BMP/AVIF; ≤64 MiB per file, ≤300 MiB total; larger fails `SHA256-1004`). Magic-header signature validation allows only those six signatures (`SHA256-1003`); this is not full image decode/validity verification and the tool never decodes pixels.
- Native WebCrypto SHA-256 only: `crypto.subtle.digest('SHA-256', rawBytes)`; missing/failed WebCrypto or file read/encode failure returns `SHA256-1002`; never an FNV fallback.
- Raw bytes are never decoded, re-encoded, modified or deleted. Selection order and local IDs are preserved; duplicate names/same-name same-size different bytes stay distinct records.
- Index key `size:sha256`; candidates are confirmed by raw-byte comparison in 64 KiB chunks (`readChunk`) before grouping. Groups are `g1…` in first-selection order; first member `original`, later members `duplicate`, non-duplicates `unique`.
- `savedBytes = sum((count-1)*bytes) over duplicateGroups` (`savedFormula: 'sum((count-1)*bytes) over duplicateGroups'`).
- JSON download is deterministic `JSON.stringify(report, null, 2)` (no timestamp) and keeps original file names verbatim; CSV header is `role,group_id,member_index,selection_index,file_id,name,bytes,sha256,group_count,group_saved_bytes` with formula-injection protection (`= + - @` including after leading whitespace/newlines, full-width `＝＋－＠`/`−`, and leading tab/CR prefixed by `'`; commas/quotes/newlines RFC-escaped).
- Sequential processing releases byte buffers; 64 KiB yields between files and chunks; `SHA256-9001` cancellation. Not visual similarity, perceptual hash, rename, pixel diff or collage FNV hash.

## Playwright example

```js
await page.setInputFiles('[data-testid="dedupe-file-input"]', ['./a.png', './copy-a.png', './same.png'])
const started = await page.evaluate(() => window.memejpgSha256Dedupe.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgSha256Dedupe.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
console.log(job.value.results[0].dedupe.summary, job.value.results[0].csvName)
await page.click('[data-testid="dedupe-download-json"]')
await page.click('[data-testid="dedupe-download-csv"]')
```

## Stable selectors

`dedupe-file-input`, `dedupe-file-count`, `dedupe-clear-files`, `dedupe-process`, `dedupe-cancel`, `dedupe-result`, `dedupe-summary`, `dedupe-groups`, `dedupe-download-json`, `dedupe-download-csv`, `dedupe-error`, `dedupe-failures`, `dedupe-automation-open`.

## Errors

| Code | Meaning |
| --- | --- |
| `SHA256-1001` | Invalid API/source input |
| `SHA256-1002` | WebCrypto SHA-256 unavailable, or file read/encode failure |
| `SHA256-1003` | Unsupported source type or unrecognised image header signature (not full decode validation) |
| `SHA256-1004` | File count >20, file >64 MiB, or total >300 MiB |
| `SHA256-1006` | Missing files |
| `SHA256-429` | A job is already running |
| `SHA256-9001` | Cancelled/unclassified |

## Known limitations

- Exact raw-byte equality only; same pixels with different metadata/encoding bytes are intentionally separate files. No visual similarity, perceptual hash, rename, delete, ZIP export, transcoding or partial manifest for failed jobs; JSON/CSV are local blobs.
- Native WebCrypto is mandatory; browsers without `crypto.subtle` fail explicitly with `SHA256-1002`.
