# Perceptual hash grouping (`/tools/phash-group`)

Group visually similar images approximately with an explainable block-mean perceptual hash and Hamming distance, and download a deterministic JSON report. Catalog item **#89 相似图片感知哈希分组** (`phash-group`). This is **not** byte-identical deduplication, and it **never** modifies or deletes files.

## What it does

- Select **1–20** local rasters (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB per file, ≤300 MiB total, ≤4,000,000 pixels and ≤4096 px edge per image, ≤40,000,000 total pixels, ≤800,000,000 operations). Count/size/pixel/operation violations fail `PHASH-1004`; empty selection fails `PHASH-1006`.
- **Block-mean hash** (`bits` ∈ `{4, 8, 12, 16}`, default 8): flatten over opaque white (`alpha=0` never reads hidden RGB); `gray = 0.2126*R + 0.7152*G + 0.0722*B` (float); partition into `bits × bits` non-overlapping floor-boundary blocks in row-major order (blocks stay non-empty for tiny images); block mean; bit = `1` when block mean `>=` median of all block means (even median = average of two middle values); lowercase hex hash of `bits²` bits (4/16/36/64 hex chars).
- **Grouping**: compute all pairwise Hamming distances and build **single-linkage connected components** of pairs with distance `<= threshold` (default `8`; valid integer `0..bits²`). Groups `g1, g2, …` are ordered by first selected member index; members preserve selection order. Files not in a multi-member group are `unique`.
- **Explainable JSON report** (`memejpg-phash-group.json`): `algorithm: "block-mean-hash"`, `distance: "hamming"`, `semantics`, `notice`, every `pair` with distance/withinThreshold, `files` (hash, role, groupId, nearestIndex, nearestDistance), `groups` with member list, threshold edges, `diameter` (max pairwise distance), `isChain` and a concrete `chainExample` (`path`, `edgeDistances`, `endpointDistance`) when endpoints exceed threshold. The notice states that grouping is approximate, not byte equality, and can have false positives (e.g. resizing/compression/flat patterns) or chained relationships; files are never modified or deleted.
- UI: bits grid select, Hamming threshold input, group list with hashes/diameter/chain marker, notice, and JSON export. No image output is produced.
- Deterministic, yields while hashing and between images, cancellation `PHASH-9001`, source untouched.

## Errors

`PHASH-1001` invalid config/source/hash metadata, `PHASH-1002` decode/encode failure, `PHASH-1003` unsupported, `PHASH-1004` file/count/size/pixel/operation limit, `PHASH-1006` no files, `PHASH-429` busy, `PHASH-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `LinusU/blockhash-core` **MIT** `v0.1.0` / commit `c8c32ee9a91c22473b4ac3dec669aa00642224b5`, package `blockhash-core@0.1.0`. Actual exports are `bmvbhash(data, bits)` and `bmvbhashEven(data, bits)`; README example `bmvbhash(imageData, 16)` returns a 64-hex-character (256-bit) hash, `bits` is the grid side (`bits²` bits) and `bmvbhash` uses precise non-overlapping blocks. The catalogue's `bmvbhash(imageData, bits) + 按汉明距离分组` is accurate for the hash entry (grouping is not in this core package), while this tool's explicit white-alpha flattening, non-empty block boundaries for tiny images, bits choices, Hamming threshold and single-linkage chain report are independent documented semantics. No blockhash-core code or runtime dependency is imported.

## Automation

Page API namespace: `window.memejpgPhashGroup.v1` — see [MCP.md](./MCP.md).
