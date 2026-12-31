# MCP / Browser Automation API: Perceptual Hash Grouping

> API version: `1.0` **Namespace:** `window.memejpgPhashGroup.v1` **Page:** https://memejpg.com/tools/phash-group

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes 1–20 authorised local rasters; no paths, uploads, telemetry, source modification or deletion.
- Limits: ≤64 MiB/file, ≤300 MiB total, ≤4096 px edge, ≤4,000,000 pixels/image, ≤40,000,000 total pixels, ≤800,000,000 operations.

## Configuration

| Field | Range | Default | Notes |
| --- | --- | --- | --- |
| `bits` | `4 \| 8 \| 12 \| 16` | `8` | Grid side N → N² blocks/bits; hex length N²/4. |
| `threshold` | integer `0..bits²` | `8` | Pair distance `<= threshold` joins/links a group. |

`configure` keeps previous values and returns warnings for invalid fields; `process` throws `PHASH-1001` for invalid config.

## Semantics

- Flatten over opaque white (`alpha=0` ignores hidden RGB); `gray = 0.2126R + 0.7152G + 0.0722B`; floor-boundary non-empty blocks in row-major order; bit `1` if block mean `>=` median of all block means; lowercase hex hash.
- Hamming grouping is single-linkage connected components; groups ordered by first selected index; report includes all pairs, group edges, diameter, `isChain`, `chainExample`, nearest distances and a non-destructive/approximate notice.
- **Not byte equality**: resize, crop, compression, color edits or flat patterns can change bits or collide; chaining may connect members whose direct distance exceeds threshold. Files are never deleted or modified.
- JSON output `memejpg-phash-group.json` is deterministic `JSON.stringify(report, null, 2)` with no timestamp.

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="phash-file-input"]` |
| Bits / threshold | `phash-bits` / `phash-threshold` |
| Start / cancel | `phash-process` / `phash-cancel` |
| Result / summary / groups / notice | `phash-result` / `phash-summary` / `phash-groups` / `phash-notice` |
| Download JSON | `phash-download-json` |
| Error / failures / automation panel | `phash-error` / `phash-failures` / `phash-automation-open` |

## Errors

`PHASH-1001` invalid config/source/hash, `PHASH-1002` decode/encode failure, `PHASH-1003` unsupported, `PHASH-1004` limits, `PHASH-1006` no files, `PHASH-429` busy, `PHASH-9001` cancelled/unclassified.

## Upstream reference

`LinusU/blockhash-core` **MIT** `v0.1.0` / `c8c32ee9a91c22473b4ac3dec669aa00642224b5` (`blockhash-core@0.1.0`); actual exports `bmvbhash(data, bits)` / `bmvbhashEven(data, bits)`, `bits` = grid side (`bits²` bits), precise non-overlapping blocks. Grouping and the explicit Hamming/single-linkage chain report are independent; no upstream code or runtime dependency is imported.
