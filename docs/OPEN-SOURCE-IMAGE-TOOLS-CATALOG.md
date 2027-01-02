# MemeJPG 在线图片处理工具：已验证开源上游功能清单（100 项）

生成时间：2026-12-26T04:29:21.974Z　验证方法：Upstream repos, tags, commits and licenses verified through GitHub REST API and npm registry; entries inspected in pinned package tarballs (2026-12-26).

本清单是 `docs/OPEN-SOURCE-IMAGE-TOOLS-KICKOFF-2026-12-26.md` 第 2 步的存档，先于首批开发完成。机器可读版本见 [`open-source-image-tools-catalog.json`](./open-source-image-tools-catalog.json)（含每项完整上游、tag/commit、许可证、依赖许可、入口与验证字段）。

## 交付状态（2027-01-02，B37 验收回填）

- 正式计数：**独立新增 90 / 100 工具、清单目录项 92 / 100**。
- 最新批次 **B37** 交付 **#16 SVG 转高清透明 PNG（`svg-rasterize`）**、**#17 SVG 压缩与安全清理（`svg-optimize`）**、**#71 照片日期戳水印（`date-stamp`）**，按用户口径计 **3 款新增工具 / 3 项清单目录项**；B37 集成/测试/文档更新、保留 3024 项旧八语条目（新增 48 项，共 384 键 / 3072 值）、将 `src/shims/vuetify-{color-utils,divider,progress-circular,table}.ts` 恢复为与 HEAD 逐字一致（保留 APCA 前景色选择、主题类、命名尺寸、线宽与进度状态）、真正延迟加载非 fit 专用 `vuetify-progress-circular` 与 image-fit `AutomationDialog`、route-bundles 嵌套动态导入闭包测试辅助修正（未放宽断言/门禁）及 B37 站点/工具文案均**不**计为额外工具。
- B37 产品提交 `f450794b7cc34444c5335d8ce8eb62a879c2c45e`（父 `3e9f9d6ace403b0156429c2cd87d11d335c24152`）；生产验收版本同此提交。CI **53279286206** / Pages **53ffb27f-6891-4fa4-9427-1a3f8c3d1e4d** 成功，生产入口 `index-QZM0LULf.js` 两轮一致；生产实测 **13/13** 覆盖三款真实导入→处理→下载与 SW 隔离；三款冷加载 JS gzip：`svg-rasterize` **171,552 B**、`svg-optimize` **172,890 B**、`date-stamp` **181,148 B**；93 路由，总 JS gzip **960,050 / 972,800 B**；1804 单测，228 三引擎专项，23 离线路由，6 恢复。修复分组数后全量回归 **1,004 通过 / 236 跳过（219 截图保护 + 17 既有）/ 2 失败**，失败的 WebKit 两组以同快照原断言重测 **2/2 通过**（不得写成一次全绿）。三引擎隐私审计保留复核记录：首轮 WebKit `frames-to-gif` 两次 GA POST 未命中标记；后续锐化（`unsharp-mask`）导航出现 `www.google.com` 偏离对照，均经复核，根因未定；最终三引擎各 **90** 款工具处理阶段无第三方请求或写入、跨组泄漏 **0**，未放宽门禁。回滚参考 B36 台账 `3e9f9d6ace403b0156429c2cd87d11d335c24152` / Pages `c398e8a2-8a25-4ce1-a64d-daed80319403`。
- B36 历史验收记录保留：产品提交 `390850d8d030e83ddc5fcea6a7c777923f590c57`（父 `79bf86025cf6933bfb5b5ba446e54dc9616d0763`）；CI **53245998349** / Pages **3d793cf4-3270-4e8e-80a2-4da352293928**，详见 [`OPEN-SOURCE-IMAGE-TOOLS-PROGRESS.md`](./OPEN-SOURCE-IMAGE-TOOLS-PROGRESS.md) 的 Batch B36/B37 与 Gate log，以及 [`RELEASE.md`](../RELEASE.md) §20/§21。
- 本清单其余条目的候选上游/差异/复杂度为 2026-12-26 预开发存档；实际已交付范围以进度台账为准。

## 约束与边界

- 处理方式：browser-local by default; no image upload; no third-party CDN; no new paid services; no SVG script or remote resource execution。
- 去重原则：Merged format-conversion matrix, compression parameter variants, auto-trim modes, dithering algorithms, GIF parameter variants and metadata viewing/export; covered existing-site features are excluded/replaced and noted per item.
- 清单规模：**100 个互不重复功能**，引用 **38 个开源仓库 / 43 个 npm 包**。同一库可支撑多个真正不同的功能，**不是 100 个独立开源项目**。
- 既有站点已覆盖项不重复计入：`/tools` 的 4 个站内路由（拼图、证件照、社交头像、Color Tone）与 19 个子域名工具（背景移除、字体压缩、重命名、尺寸调整、压缩、ICO、美颜、私域转化及 11 类卡片/二维码）。逐项差异见下文「与现有站点差异」。
- 许可证：全部为开源/宽松或已注明义务（MPL-2.0、LGPL-3.0、Apache-2.0、MIT、ISC、BSD、Unlicense）。**不使用 GPL 代码**；`heic2any` 捆绑的 `libheif` 为 LGPL-3.0，需保留声明与可替换/重新链接义务，列入风险；`@resvg/resvg-wasm` 为 MPL-2.0，需保留许可证与源码链接。
- 不造证据：WebP 动画逐帧/合成所需的编码器未在此轮充分验证，已用 APNG 拆帧（seed 68 替换）补位并在对应条目明示；未能验证的能力不写入条目。

## 上游清单与固定版本（38 个仓库）

| 源 | 仓库 | 固定 tag / commit SHA | 许可证（GitHub / npm） | npm 版本与依赖许可 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `exifr` | [MikeKovarik/exifr](https://github.com/MikeKovarik/exifr) | `v7.1.3` / `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c`（tag，2021-08-05T08:00:24Z） | MIT / MIT | 包: exifr@7.1.3 [MIT]。依赖许可: 无直接依赖 | EXIF/XMP/ICC/IPTC/GPS parsing, thumbnail extraction and rotation helpers; pure browser ES module. |
| `piexifjs` | [hMatoba/piexifjs](https://github.com/hMatoba/piexifjs) | `1.0.6` / `2180d60b8cdf638e236e0a6703b7c378bb4f5785`（tag，2019-06-21T16:37:32Z） | MIT / MIT | 包: piexifjs@1.0.6 [MIT]。依赖许可: 无直接依赖 | JPEG EXIF read/write (load/dump/insert); last published 2021 — needs input validation and size limits. |
| `file-type` | [sindresorhus/file-type](https://github.com/sindresorhus/file-type) | `v22.4.0` / `5c400da13d4c03aefa9604f6fccefbd1da6dc689`（tag，2026-12-17T17:37:03Z） | MIT / MIT | 包: file-type@22.4.0 [MIT]。依赖许可: @borewit/text-codec (MIT), @tokenizer/inflate (MIT), @tokenizer/token (MIT), debug (MIT), ieee754 (BSD-3-Clause), ms (MIT), strtok3 (MIT), token-types (MIT), uint8array-extras (MIT) | Magic-byte format detection; fileTypeFromBlob/Buffer are browser-safe; requires Node >=22 for tooling. |
| `probe-image-size` | [nodeca/probe-image-size](https://github.com/nodeca/probe-image-size) | `7.5.0` / `55ab15a2ae532c21dbb4569344279faf3c2f4436`（tag，2026-10-26T20:23:48Z） | MIT / MIT | 包: probe-image-size@7.5.0 [MIT]。依赖许可: iconv-lite (MIT), lodash.merge (MIT), needle (MIT), safer-buffer (MIT), sax (BlueOak-1.0.0) | Browser-safe sync dimension headers via probe-image-size/sync; reads headers only, never a full decode. |
| `heic2any` | [alexcorvi/heic2any](https://github.com/alexcorvi/heic2any) | `0.0.4` / `3428539e643e112323a5b8a2c77c6402cb1372f6`（tag，2023-03-29T08:35:40Z） | MIT / MIT | 包: heic2any@0.0.4 [MIT]。依赖许可: 无直接依赖 | Browser HEIC/HEIF decoding; bundles libheif (LGPL-3.0, strukturag/libheif v1.23.7) — LGPL notice and relinking obligations must be respected. 附带资产: strukturag/libheif LGPL-3.0 v1.23.7 `12a259a5882d` |
| `jSquash` | [jamsinclair/jSquash](https://github.com/jamsinclair/jSquash) | `1b1964194611ece3ec984ab91c04726d1088f05e`（npm_git_head，2025-05-12T15:05:59Z） | Apache-2.0 / Apache-2.0 | 包: @jsquash/webp@1.5.0 [Apache-2.0]; @jsquash/avif@2.1.1 [Apache-2.0]; @jsquash/jxl@1.3.0 [Apache-2.0]; @jsquash/png@3.1.1 [Apache-2.0]; @jsquash/jpeg@1.6.0 [Apache-2.0]; @jsquash/oxipng@2.3.0 [Apache-2.0]。依赖许可: wasm-feature-detect (Apache-2.0) | WASM codecs for browsers/Workers. Embedded codec origins: libwebp (BSD-3-Clause), libavif (BSD-2-Clause), libjxl (BSD-3-Clause), mozjpeg/libjpeg-turbo (BSD-style), png crate (Apache-2.0), oxipng (MIT); wasm-feature-detect (Apache-2.0). Large WASM assets must be self-hosted. Package-level gitHead SHAs are recorded per package in JSON. 附带资产: webmproject/libwebp BSD-3-Clause v1.6.0 `4fa219123383`; AOMediaCodec/libavif BSD-2-Clause v1.4.2 `c5240fc79fe5`; libjxl/libjxl BSD-3-Clause v0.13.0 `5a7da8344721`; mozilla/mozjpeg BSD-3-Clause / IJG v4.1.5 `6c9f0897afa1`; image-rs/image-png Apache-2.0 v0.17.16 `fbf256669ff2`; shssoichiro/oxipng MIT v10.2.1 `36f3ef8aac65` |
| `utif` | [photopea/UTIF.js](https://github.com/photopea/UTIF.js) | `27f1098a67c3cfd4348c9b8fd887fcd8cd171095`（npm_git_head，2019-06-18T08:37:22Z） | MIT / MIT | 包: utif@3.1.0 [MIT]。依赖许可: pako ((MIT AND Zlib)) | TIFF/IFD decoder and encoder (UTIF.decode/decodeImage/toRGBA8/encodeImage/encode); depends on pako (MIT). |
| `upng` | [photopea/UPNG.js](https://github.com/photopea/UPNG.js) | `5e5af183a3dda1e320b90a1830b3f64bc92010d4`（npm_git_head，2017-12-12T10:58:22Z） | MIT / MIT | 包: upng-js@2.1.0 [MIT]。依赖许可: pako ((MIT AND Zlib)) | PNG encoder with palette quantization; depends on pako (MIT). |
| `bmp-js` | [shaozilee/bmp-js](https://github.com/shaozilee/bmp-js) | `0.1.0` / `60fa5ad6ac2f0ce0d2d157de187831a82cdb2cd6`（tag，2018-04-23T04:26:17Z） | MIT / MIT | 包: bmp-js@0.1.0 [MIT]。依赖许可: 无直接依赖 | Pure JS BMP decoder; legacy but small and auditable. |
| `tga-js` | [vthibault/tga.js](https://github.com/vthibault/tga.js) | `4877572f33058053adb3a892684fb3f822885bd9`（npm_git_head，2020-10-01T19:36:51Z） | MIT / MIT | 包: tga-js@1.1.1 [MIT]。依赖许可: 无直接依赖 | Browser TGA loader; unmaintained since 2020 — treat files as untrusted input. |
| `pcx-js` | [warpdesign/pcx-js](https://github.com/warpdesign/pcx-js) | `v1.1.1` / `a38688b24d3c271317ed4bba61f62c3c1093a893`（tag，2025-01-29T15:19:21Z） | MIT / MIT | 包: pcx-js@1.1.1 [MIT]。依赖许可: 无直接依赖 | PCX decoder for Node/browser; narrow format support. |
| `resvg` | [yisibl/resvg-js](https://github.com/thx/resvg-js) | `v2.6.2` / `9ca058462ac529120c8cc84ddcd6fef644cc5406`（tag，2024-03-26T13:32:20Z） | MPL-2.0 / MPL-2.0 | 包: @resvg/resvg-wasm@2.6.2 [MPL-2.0]。依赖许可: 无直接依赖 | WASM SVG rasterizer wrapping linebender/resvg; no DOM scripts; load WASM from same origin. 附带资产: linebender/resvg Apache-2.0 v0.51.0 `b923c756ac3f` |
| `svgo` | [svg/svgo](https://github.com/svg/svgo) | `v4.1.0` / `5765cbe4e0a930dca648c6b81d335b1522cd7375`（tag，2026-08-24T11:56:23Z） | MIT / MIT | 包: svgo@4.1.0 [MIT]。依赖许可: boolbase (ISC), commander (MIT), css-select (BSD-2-Clause), css-tree (MIT), css-what (BSD-2-Clause), csso (MIT), dom-serializer (MIT), domelementtype (BSD-2-Clause), domhandler (BSD-2-Clause), domutils (BSD-2-Clause), mdn-data (CC0-1.0), nth-check (BSD-2-Clause), picocolors (ISC), sax (BlueOak-1.0.0) … +1 | SVG optimizer with browser export (svgo/browser); run in Worker for large SVG, never execute SVG. |
| `pica` | [nodeca/pica](https://github.com/nodeca/pica) | `10.0.3` / `f897666f18e9daeff540fe03d2708ba74214a046`（tag，2026-08-15T12:26:40Z） | MIT / MIT | 包: pica@10.0.3 [MIT]。依赖许可: glur (MIT), multimath (MIT) | High-quality browser resize (Lanczos/box), can use Web Workers; zero remote requests. |
| `pdf-lib` | [Hopding/pdf-lib](https://github.com/Hopding/pdf-lib) | `v1.17.1` / `4beebbef7a261ed0be089bb1d63a5b6e28cc488a`（tag，2021-11-06T22:28:25Z） | MIT / MIT | 包: pdf-lib@1.17.1 [MIT]。依赖许可: @pdf-lib/standard-fonts (MIT), @pdf-lib/upng (MIT), pako ((MIT AND Zlib)), tslib (0BSD) | Browser PDF creation; decode/encode JPEG/PNG via embedJpg/embedPng. |
| `pdfjs` | [mozilla/pdf.js](https://github.com/mozilla/pdf.js) | `v6.5.438` / `0a4153349dc473ba950fc17941c5ca7eda43c1de`（tag，2026-10-31T21:49:42Z） | Apache-2.0 / Apache-2.0 | 包: pdfjs-dist@6.5.438 [Apache-2.0]。依赖许可: 无直接依赖 | Browser PDF rendering; worker + wasm assets must be self-hosted; larger bundle, process in Worker. |
| `image-js` | [image-js/image-js](https://github.com/image-js/image-js) | `v1.7.1` / `21d5baabc4f967f947948329a00983f16cf8a05d`（tag，2026-09-30T11:04:54Z） | MIT / MIT | 包: image-js@1.7.1 [MIT]。依赖许可: @tokenizer/inflate (MIT), binary-search (CC0-1.0), bresenham-zingl (MIT), cheminfo-types (MIT), colord (MIT), fast-bmp (MIT), fast-jpeg (MIT), fast-png (MIT), fflate (MIT), fft.js (MIT), file-type (MIT), image-type (MIT), iobuffer (MIT), is-any-array (MIT) … +31 | Pure JS image processing toolkit (crop, threshold, blur, morphology, perspective, histograms); browser canvas adapters; tree-shake and lazy-load. |
| `jimp` | [jimp-dev/jimp](https://github.com/jimp-dev/jimp) | `v2.3.0` / `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`（tag，2026-12-04T08:09:36Z） | MIT / MIT | 包: jimp@2.3.0 [MIT]。依赖许可: @jimp/core (MIT), @jimp/diff (MIT), @jimp/file-ops (MIT), @jimp/image-q (MIT), @jimp/jpeg-js (BSD-3-Clause AND Apache-2.0 AND IJG), @jimp/js-bmp (MIT), @jimp/js-gif (MIT), @jimp/js-ico (MIT), @jimp/js-jpeg (MIT), @jimp/js-png (MIT), @jimp/js-tiff (MIT), @jimp/plugin-blit (MIT), @jimp/plugin-blur (MIT), @jimp/plugin-border (MIT) … +41 | Browser build (jimp/dist/browser) for JPEG/PNG/BMP/GIF/TIFF/ICO; heavy if imported whole — lazy-load; unmaintained plugins vary. |
| `opencv-js` | [TechStark/opencv-js](https://github.com/TechStark/opencv-js) | `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（tag，2026-06-24T07:25:49Z） | Apache-2.0 / Apache-2.0 | 包: @techstark/opencv-js@5.0.0-release.1 [Apache-2.0]。依赖许可: 无直接依赖 | OpenCV WASM build (OpenCV Apache-2.0); ~10 MB asset, must be lazy-loaded and capped to safe input sizes. 附带资产: opencv/opencv Apache-2.0 5.1.0 `e4f78fbcf1a7` |
| `colorjs` | [color-js/color.js](https://github.com/color-js/color.js) | `v0.7.1` / `1251997f0dda2f95c41724e4981c071f1defb180`（tag，2026-07-24T16:28:17Z） | MIT / MIT | 包: colorjs.io@0.7.1 [MIT]。依赖许可: 无直接依赖 | Color space conversion, gamut mapping, interpolation and contrast functions; pure JS. |
| `colorthief` | [lokesh/color-thief](https://github.com/lokesh/color-thief) | `v3.5.0` / `ff26aa9651280612ca21f495a4b11da597f2e7d6`（tag，2026-08-02T23:23:41Z） | MIT / MIT | 包: colorthief@3.5.0 [MIT]。依赖许可: 无直接依赖 | Dominant colors/palettes from browser image sources (dist/index.browser.js). |
| `ditherdance` | [biering/ditherdance](https://github.com/biering/ditherdance) | `v0.3.0` / `629bde3b3009d5271baea0b5927458372a68c970`（tag，2026-10-16T09:17:31Z） | Apache-2.0 / Apache-2.0 | 包: ditherdance@0.3.0 [Apache-2.0]。依赖许可: 无直接依赖 | Browser/Worker dithering (Bayer, Floyd–Steinberg, Atkinson and more); ~2 kB gzip image module, no dependencies. |
| `pixelmatch` | [mapbox/pixelmatch](https://github.com/mapbox/pixelmatch) | `v7.1.1` / `973afc76ad1f609261a6b3b503d341e9ed9056e4`（tag，2026-04-28T15:32:48Z） | ISC / ISC | 包: pixelmatch@7.1.1 [ISC]。依赖许可: pngjs (MIT) | Pixel diff core accepts RGBA typed arrays in browsers; npm 7.1.1 declares pngjs for its CLI, index.js itself has no imports and bundles without pngjs. |
| `ssim` | [obartra/ssim](https://github.com/obartra/ssim) | `v5.0.1` / `cd8c8b5c1f6f8ea81d2d214aab217609eb62f0ba`（tag，2026-12-05T17:39:33Z） | MIT / MIT | 包: ssim.js@5.0.1 [MIT]。依赖许可: 无直接依赖 | SSIM/MSSIM for Node and browsers (dist/ssim.web.js); use local maps for diff explanations. |
| `blockhash` | [LinusU/blockhash-core](https://github.com/LinusU/blockhash-core) | `v0.1.0` / `c8c32ee9a91c22473b4ac3dec669aa00642224b5`（tag，2019-12-07T13:15:14Z） | MIT / MIT | 包: blockhash-core@0.1.0 [MIT]。依赖许可: 无直接依赖 | Perceptual blockhash from ImageData; pure JS, no I/O. |
| `hash-wasm` | [Daninet/hash-wasm](https://github.com/Daninet/hash-wasm) | `v4.13.0` / `867bb9764fbff6dc4808a54f40e3249f474678f9`（tag，2026-11-07T14:52:03Z） | NOASSERTION / MIT | 包: hash-wasm@4.13.0 [MIT]。依赖许可: 无直接依赖 | WASM hashing (sha256); hasWASM fallback; small WASM asset self-hosted. LICENSE 文件首行: "MIT License" |
| `gifuct` | [matt-way/gifuct-js](https://github.com/matt-way/gifuct-js) | `c497192922d79acc537ec9f4796dfa2d89aaa13a`（npm_git_head，2021-11-04T12:28:07Z） | MIT / MIT | 包: gifuct-js@2.1.2 [MIT]。依赖许可: js-binary-schema-parser (MIT) | GIF parser/decompressor; returns frame patches and disposal metadata; depends on js-binary-schema-parser (MIT). |
| `apng-js` | [davidmz/apng-js](https://github.com/davidmz/apng-js) | `v1.1.5` / `84acd1e7e62c5b7cea84208779ed0f8795802bed`（tag，2025-01-25T09:23:16Z） | MIT / MIT | 包: apng-js@1.1.5 [MIT]。依赖许可: 无直接依赖 | APNG parser/player; createImages for frame canvases; pure JS. |
| `gifenc` | [mattdesl/gifenc](https://github.com/mattdesl/gifenc) | `v1.0.3` / `15e2c3e65ed03c977b42fec48de59b05ee9b9f54`（tag，2021-03-07T11:09:18Z） | MIT / MIT | 包: gifenc@1.0.3 [MIT]。依赖许可: 无直接依赖 | Fast browser/Worker GIF encoder with palette quantization; no dithering built in. |
| `maxrects-packer` | [soimy/maxrects-packer](https://github.com/soimy/maxrects-packer) | `v3.0.0` / `88b5d746b41b2bfed500e6aeaafd6d8e7c10b60e`（tag，2026-10-15T09:23:32Z） | MIT / MIT | 包: maxrects-packer@3.0.0 [MIT]。依赖许可: 无直接依赖 | 2D max-rects sprite packing; pure JS, emit frame JSON ourselves. |
| `imagetracerjs` | [jankovicsandras/imagetracerjs](https://github.com/jankovicsandras/imagetracerjs) | `1.2.6` / `f66099fe02592378013d434922bf9b162ed0eb75`（tag，2020-05-18T12:47:01Z） | Unlicense / Unlicense | 包: imagetracerjs@1.2.6 [Unlicense]。依赖许可: 无直接依赖 | Raster to SVG tracing; output is untrusted SVG text and must be sanitized before preview/download. |
| `blurhash` | [woltapp/blurhash](https://github.com/woltapp/blurhash) | `712a47f946b98c30097eb1ada086ea00b18681ec`（default_branch_head，2024-05-21T11:49:45Z） | MIT / MIT | 包: blurhash@2.0.5 [MIT]。依赖许可: 无直接依赖 | BlurHash encode/decode; ESM browser build; only a short placeholder string is stored. |
| `thumbhash` | [evanw/thumbhash](https://github.com/evanw/thumbhash) | `d2e50a74ac26d1e2539c8b6160ea8828b5307de3`（npm_git_head，2023-03-22T07:33:57Z） | MIT / MIT | 包: thumbhash@0.1.1 [MIT]。依赖许可: 无直接依赖 | ThumbHash RGBA encoding; pure JS, input limited to <=100x100 in library. |
| `jsqr` | [cozmo/jsQR](https://github.com/cozmo/jsQR) | `49a9633931fb8030ac2fc9cecc121d6e5a19f9a3`（npm_git_head，2021-04-24T02:56:41Z） | Apache-2.0 / Apache-2.0 | 包: jsqr@1.4.0 [Apache-2.0]。依赖许可: 无直接依赖 | Pure JS QR decoder from ImageData; browser safe; old but audit-friendly. |
| `tesseract` | [naptha/tesseract.js](https://github.com/naptha/tesseract.js) | `v7.0.0` / `42eae669e4b3a66429d8516f078912cc747a89df`（tag，2025-12-15T03:37:07Z） | Apache-2.0 / Apache-2.0 | 包: tesseract.js@7.0.0 [Apache-2.0]。依赖许可: bmp-js (MIT), data-uri-to-buffer (MIT), fetch-blob (MIT), formdata-polyfill (MIT), idb-keyval (Apache-2.0), is-url (MIT), node-domexception (MIT), node-fetch (MIT), opencollective-postinstall (MIT), regenerator-runtime (MIT), tesseract.js-core (Apache-2.0), wasm-feature-detect (Apache-2.0), zlibjs (MIT) | OCR WASM wrapper over Tesseract (Apache-2.0); language traineddata must be self-hosted (no CDN), heavy worker asset. 附带资产: tesseract-ocr/tesseract Apache-2.0 5.5.6 `fd17c671c51d`; naptha/tesseract.js-core Apache-2.0 v7.0.0 `acffef2b66eb` |
| `photon` | [silvia-odwyer/photon](https://github.com/silvia-odwyer/photon) | `685f5b155b36c5611c08ca678bb78ddbab3edbac`（npm_git_head，2025-05-10T18:19:22Z） | Apache-2.0 / Apache-2.0 | 包: @silvia-odwyer/photon@0.3.3 [Apache-2.0]。依赖许可: 无直接依赖 | Rust/WASM image effects (oil, halftone, emboss, etc.); WASM asset self-hosted; older API, verify browser packaging. |
| `cantoo` | [cantoo-scribe/color-blindness](https://github.com/cantoo-scribe/color-blindness) | `v1.0.5` / `986d221f0226ac8de5fb9bcdce0e9af529877188`（tag，2025-07-11T00:47:15Z） | MIT / MIT | 包: @cantoo/color-blindness@1.0.5 [MIT]。依赖许可: 无直接依赖 | Brettel–Viénot–Mollon color-blindness simulation; pure TS, per-pixel or color use. |
| `color-convert` | [Qix-/color-convert](https://github.com/Qix-/color-convert) | `3.1.3` / `5c106a633b5cd2de554d9c287ad31f9eeca7a271`（tag，2025-11-14T18:26:32Z） | MIT / MIT | 包: color-convert@3.1.3 [MIT]。依赖许可: color-name (MIT) | Plain RGB/CMYK/HSL conversion; pure JS. |

## 去重与替换记录

- seed 12：Image Compressor 已有 Max File Size 目标压缩参数；精确目标压缩并入 #23 编码调优实验台
- seed 13：Image Compressor/Resize 已支持 JPEG/PNG/WebP/GIF 常规压缩
- seed 20：目录树批量压缩与现有批量压缩 + ZIP 重叠，作为参数而非独立功能剔除
- seed 71/76：查看与 JSON 导出保留为独立条目 #1/#2，但由同一 B1 工具页面提供
- seed 1-6, 8-10：格式矩阵合并为 #13 多格式转换工作台；HEIC (#12) 因用户群不同单列
- seed 11, 16-19：压缩参数/格式对比合并为 #23 编码调优实验台；PNG 无损 #21 与调色板量化 #22 单列
- seed 23/24：透明边/纯色边裁切合并为 #24 自动裁边的两个模式
- seed 48/49：有序/误差扩散抖动合并为 #58 图片抖动降色的算法模式
- seed 63-67：GIF 调速/循环/倒放/截取/降帧合并为 #74 GIF 动画编辑
- seed 68：WebP 动画逐帧导出上游实现未充分验证，改为 APNG（#72）并明示
- seed 85：保留为 #82 像素网格预览；#83 最近邻放大单列，输出不同（网格叠加 vs 纯像素放大）

## 100 项功能清单（按类别）

### 元数据与隐私（11 项）

#### 1. EXIF 信息查看（`exif-viewer`）

- **来源/去重**：seed 71
- **开源上游与入口**：
  - [MikeKovarik/exifr](https://github.com/MikeKovarik/exifr) — MIT — tag `v7.1.3` / commit `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c`；包：exifr@7.1.3；入口：`exifr.parse(file, { tiff, exif, gps, xmp, iptc, icc })`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（纯 JS，File/Blob）；WASM：否
- **与现有站点差异**：站点无元数据查看工具；子域名工具均不展示 EXIF。
- **复杂度**：低　**隐私/资源风险**：低：只读，不写文件；需限制文件大小并处理坏 EXIF 异常。
- **优先级**：P0　**建议批次**：B1

#### 2. 导出图片元数据 JSON（`metadata-json`）

- **来源/去重**：seed 76
- **开源上游与入口**：
  - [MikeKovarik/exifr](https://github.com/MikeKovarik/exifr) — MIT — tag `v7.1.3` / commit `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c`；包：exifr@7.1.3；入口：`exifr.parse(file, true) + JSON.stringify`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无；与 EXIF 查看共用解析结果，但输出机器可读 JSON 供归档/自动化。
- **复杂度**：低　**隐私/资源风险**：中：JSON 可能包含 GPS/设备序列号，导出前需提示隐私。
- **优先级**：P1　**建议批次**：B1

#### 3. EXIF 隐私清理（GPS/全部元数据/方向纠正）（`exif-privacy-cleaner`）

- **来源/去重**：seed 72 + 73 + 74（合并为同一隐私工作流）
- **开源上游与入口**：
  - [MikeKovarik/exifr](https://github.com/MikeKovarik/exifr) — MIT — tag `v7.1.3` / commit `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c`；包：exifr@7.1.3；入口：`exifr.gps(file) / exifr.orientation(file) / exifr.parse(file, { exif: true, gps: true })`
  - [hMatoba/piexifjs](https://github.com/hMatoba/piexifjs) — MIT — tag `1.0.6` / commit `2180d60b8cdf638e236e0a6703b7c378bb4f5785`；包：piexifjs@1.0.6；入口：`piexif.load(dataURL) / piexif.dump(exifObj) / piexif.remove(dataURL) / piexif.insert(exifBytes, dataURL)`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（piexifjs 仅 JPEG EXIF）；PNG/WebP 段过滤需自实现并单测；WASM：否
- **与现有站点差异**：无；现有压缩/尺寸工具重编码会丢元数据但无法定向清除 GPS 或保留其他 EXIF。
- **复杂度**：中　**隐私/资源风险**：高隐私收益：必须默认不记录原文件；严格段/长度校验防越界；避免把 GPS 留作“孤立字节”。
- **优先级**：P0　**建议批次**：B1

#### 4. 按 EXIF 方向自动摆正（`auto-orient`）

- **来源/去重**：seed 74（与隐私清理同页提供）
- **开源上游与入口**：
  - [MikeKovarik/exifr](https://github.com/MikeKovarik/exifr) — MIT — tag `v7.1.3` / commit `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c`；包：exifr@7.1.3；入口：`exifr.orientation(file) / exifr.rotation(file) + canvas transform`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：现有压缩/调整尺寸工具依赖浏览器自动旋转，未见明确 EXIF 方向校正与控制。
- **复杂度**：中　**隐私/资源风险**：中：Safari 自动旋转差异（exifr.rotation 提供 css/canvas 指示）；重编码为有损 JPEG，需告知。
- **优先级**：P1　**建议批次**：B2

#### 5. 提取 EXIF 内嵌缩略图（`extract-thumbnail`）

- **来源/去重**：seed 75
- **开源上游与入口**：
  - [MikeKovarik/exifr](https://github.com/MikeKovarik/exifr) — MIT — tag `v7.1.3` / commit `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c`；包：exifr@7.1.3；入口：`exifr.thumbnail(file) / exifr.thumbnailUrl(file)`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无。
- **复杂度**：低　**隐私/资源风险**：低：仅读文件内嵌缩略图；需校验返回长度并释放 Object URL。
- **优先级**：P2　**建议批次**：B3

#### 6. 查看 ICC 色彩配置（`icc-viewer`）

- **来源/去重**：seed 77
- **开源上游与入口**：
  - [MikeKovarik/exifr](https://github.com/MikeKovarik/exifr) — MIT — tag `v7.1.3` / commit `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c`；包：exifr@7.1.3；入口：`exifr.parse(file, { icc: true, multiSegment: true })`
- **浏览器 / Worker / WASM**：浏览器：JPEG/TIFF/HEIF 可解析；PNG ICC 解压在 exifr 仅 Node（zlib）可用；WASM：否
- **与现有站点差异**：无；Color Tone 仅做 sRGB 画布调色。
- **复杂度**：中　**隐私/资源风险**：中：PNG 压缩 ICC 需额外 inflate（可用 fflate 自行解压）并校验块大小。
- **优先级**：P2　**建议批次**：B3

#### 7. 比较两张图片的元数据（`metadata-compare`）

- **来源/去重**：seed 78
- **开源上游与入口**：
  - [MikeKovarik/exifr](https://github.com/MikeKovarik/exifr) — MIT — tag `v7.1.3` / commit `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c`；包：exifr@7.1.3；入口：`exifr.parse(fileA, true) vs exifr.parse(fileB, true)`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无。
- **复杂度**：低　**隐私/资源风险**：中：可能展示 GPS/序列号；需明确本地处理提示。
- **优先级**：P2　**建议批次**：B3

#### 8. 通过文件签名识别格式（`magic-format-detect`）

- **来源/去重**：seed 79
- **开源上游与入口**：
  - [sindresorhus/file-type](https://github.com/sindresorhus/file-type) — MIT — tag `v22.4.0` / commit `5c400da13d4c03aefa9604f6fccefbd1da6dc689`；包：file-type@22.4.0；入口：`fileTypeFromBlob(blob) / fileTypeFromBuffer(uint8array)`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（只读头部字节）；WASM：否
- **与现有站点差异**：现有工具按扩展名/MIME 过滤，无魔数校验；可帮助识别伪装后缀文件。
- **复杂度**：低　**隐私/资源风险**：低：仅读前若干 KB；需拒绝超过上限文件避免整文件读入。
- **优先级**：P2　**建议批次**：B4

#### 9. 批量生成图片尺寸与字节数清单（`image-size-report`）

- **来源/去重**：seed 80
- **开源上游与入口**：
  - [nodeca/probe-image-size](https://github.com/nodeca/probe-image-size) — MIT — tag `7.5.0` / commit `55ab15a2ae532c21dbb4569344279faf3c2f4436`；包：probe-image-size@7.5.0；入口：`probe-image-size/sync (probeBuffer) 读取各格式头部尺寸`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（sync 入口仅 pure JS 解析器）；WASM：否
- **与现有站点差异**：现有尺寸/压缩工具显示单文件信息，但没有批量 CSV/JSON 清单导出。
- **复杂度**：低　**隐私/资源风险**：低：只读头部字节；对损坏/不支持文件逐项记录错误不中断批次。
- **优先级**：P1　**建议批次**：B2

#### 10. 按 EXIF 拍摄时间批量重命名（`exif-rename`）

- **来源/去重**：new（替换压缩参数类种子）
- **开源上游与入口**：
  - [MikeKovarik/exifr](https://github.com/MikeKovarik/exifr) — MIT — tag `v7.1.3` / commit `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c`；包：exifr@7.1.3；入口：`exifr.parse(file, ["DateTimeOriginal", "CreateDate", "DateTime"])`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：现有 Image Renamer 支持前缀/序号与按文件修改时间排序，不读取 EXIF DateTimeOriginal。
- **复杂度**：低　**隐私/资源风险**：低：无 EXIF 回退到文件时间并明确标记。
- **优先级**：P1　**建议批次**：B3

#### 11. 写入作者与版权 EXIF（`exif-copyright`）

- **来源/去重**：new（替换不适用的专业检测种子）
- **开源上游与入口**：
  - [hMatoba/piexifjs](https://github.com/hMatoba/piexifjs) — MIT — tag `1.0.6` / commit `2180d60b8cdf638e236e0a6703b7c378bb4f5785`；包：piexifjs@1.0.6；入口：`piexif.load(dataURL) + piexif.dump(exifObj) + piexif.insert(bytes, dataURL)`
- **浏览器 / Worker / WASM**：浏览器/Worker：JPEG 支持；WASM：否
- **与现有站点差异**：无。
- **复杂度**：中　**隐私/资源风险**：中：需只修改 Artist/Copyright/ImageDescription 白名单字段，保留其余 EXIF 并做大小上限。
- **优先级**：P2　**建议批次**：B4


### 格式与兼容（9 项）

#### 12. HEIC/HEIF 转 JPG/PNG（`heic-convert`）

- **来源/去重**：new（高需求格式转换）
- **开源上游与入口**：
  - [alexcorvi/heic2any](https://github.com/alexcorvi/heic2any) — MIT — tag `0.0.4` / commit `3428539e643e112323a5b8a2c77c6402cb1372f6`；包：heic2any@0.0.4；入口：`heic2any({ blob, toType: "image/jpeg" | "image/png", quality })`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（WASM 解码，主线程包装）；WASM：是（libheif）
- **与现有站点差异**：现有压缩/调整尺寸不接受 HEIC；Windows/Android 浏览器常无法直接解码 iPhone 照片。
- **复杂度**：中　**隐私/资源风险**：中：LGPL-3.0（libheif）合规与 WASM 体积；大图解码内存峰值；需取消/超时。
- **优先级**：P1　**建议批次**：B2

#### 13. 多格式转换工作台（WebP/AVIF/JXL/TIFF/BMP/TGA/PCX/GIF → PNG/JPG/WebP）（`universal-converter`）

- **来源/去重**：seed 1–6 + 8–10（合并为统一转换工作台，避免按格式组合凑数）
- **开源上游与入口**：
  - [jamsinclair/jSquash](https://github.com/jamsinclair/jSquash) — Apache-2.0 — 无匹配 tag / commit `1b1964194611ece3ec984ab91c04726d1088f05e`；包：@jsquash/webp@1.5.0, @jsquash/avif@2.1.1, @jsquash/jxl@1.3.0, @jsquash/png@3.1.1, @jsquash/jpeg@1.6.0, @jsquash/oxipng@2.3.0；入口：`@jsquash/webp|avif|jxl|png|jpeg: decode() / encode(imageData, options)`
  - [photopea/UTIF.js](https://github.com/photopea/UTIF.js) — MIT — 无匹配 tag / commit `27f1098a67c3cfd4348c9b8fd887fcd8cd171095`；包：utif@3.1.0；入口：`UTIF.decode(buffer) + UTIF.decodeImage(buffer, ifd) + UTIF.toRGBA8(ifd)`
  - [shaozilee/bmp-js](https://github.com/shaozilee/bmp-js) — MIT — tag `0.1.0` / commit `60fa5ad6ac2f0ce0d2d157de187831a82cdb2cd6`；包：bmp-js@0.1.0；入口：`bmp.decode(buffer)`
  - [vthibault/tga.js](https://github.com/vthibault/tga.js) — MIT — 无匹配 tag / commit `4877572f33058053adb3a892684fb3f822885bd9`；包：tga-js@1.1.1；入口：`new TGA(buffer) -> getDataURL()/getImageData()`
  - [warpdesign/pcx-js](https://github.com/warpdesign/pcx-js) — MIT — tag `v1.1.1` / commit `a38688b24d3c271317ed4bba61f62c3c1093a893`；包：pcx-js@1.1.1；入口：`new PCX(buffer) -> getDataURL()`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（WASM 编解码 + 纯 JS 解析器）；WASM：是（jSquash）
- **与现有站点差异**：现有压缩/调整尺寸只处理 JPEG/PNG/WebP/GIF（GIF 变静态 PNG）；不读 AVIF/JXL/TIFF/BMP/TGA/PCX，也不做目标格式切换。
- **复杂度**：高　**隐私/资源风险**：中：多个解析器需隔离坏文件/解压炸弹；WASM 资产自托管；输出统一受 4096/16.78M 像素上限保护。
- **优先级**：P1　**建议批次**：B3

#### 14. 多页 TIFF 拆分为 PNG ZIP（`tiff-split`）

- **来源/去重**：seed 7
- **开源上游与入口**：
  - [photopea/UTIF.js](https://github.com/photopea/UTIF.js) — MIT — 无匹配 tag / commit `27f1098a67c3cfd4348c9b8fd887fcd8cd171095`；包：utif@3.1.0；入口：`UTIF.decode(buffer) -> IFD array; UTIF.decodeImage(buffer, ifd) + UTIF.toRGBA8(ifd) -> RGBA -> PNG + ZIP`（仅概念参考；UTIF 支持多种压缩，本工具实现严格经典未压缩 8 位 RGB/RGBA 子集）
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无 TIFF 支持。
- **复杂度**：中　**隐私/资源风险**：中：TIFF 压缩编码（LZW/CCITT/JPEG）覆盖有限，需逐页失败报告与页数上限。
- **优先级**：P2　**建议批次**：B3
- **交付状态**：**已交付（B33，2027-01-01）** — `/tools/tiff-split`，`window.memejpgTiffSplit.v1`；固定上游参考 `photopea/UTIF.js` **MIT** commit `27f1098a67c3cfd4348c9b8fd887fcd8cd171095`（`utif@3.1.0`）实际 `UTIF.decode(buffer)` 返回 IFD 数组，`UTIF.decodeImage(buffer, ifd)` 解码条带，`UTIF.toRGBA8(ifd)` 转 RGBA；本工具独立纯 TS 严格子集：`II`/`MM` 小端/大端经典 TIFF magic 42、`Compression=1` 未压缩、`PhotometricInterpretation=2` RGB、`SamplesPerPixel=3/4`、8 位、`PlanarConfiguration=1` chunky、单条带或多条带且每带字节长度精确等于 `rows×width×samples`、条带不重叠且偏移/范围在文件内、完整覆盖全部行；`ExtraSamples` 缺失/0/2 按非预乘直通（`alpha=0` 清零隐藏 RGB），1 按预乘反解；拒绝 BigTIFF、压缩（LZW/CCITT/JPEG/Deflate 等）、分离平面、CMYK/调色板/灰度、16 位；读取标签值前按语义限制 count（标量标签 count 1、`BitsPerSample` 1..4、`StripOffsets`/`StripByteCounts` 1..4096），每页重复标签拒绝且不覆盖；校验 IFD 链边界/对齐/循环/重复偏移；硬性限制输入 64 MiB / 16 页 / 4096 px 边 / 单页 4,000,000 px / 总计 16,000,000 px / 128,000,000 运算 / ZIP 输出 80 MiB；逐页错误写入结果报告和 `tiff-split-errors.json`，全部失败则任务失败，部分成功明确报告失败页数，绝不假成功；ZIP 确定性输出 `page-01.png`、`page-02.png` 等；让出/取消 `TIFFSPLIT-9001`，错误 `TIFFSPLIT-*`；无 UTIF.js/pako/CDN/运行时依赖；只计这一款工具/一项功能（累计 78/100 新增工具、80/100 清单功能）。

#### 15. 多张图片合并为多页 TIFF（`tiff-merge`）

- **来源/去重**：new（与拆分成对）
- **开源上游与入口**：
  - [photopea/UTIF.js](https://github.com/photopea/UTIF.js) — MIT — 无匹配 tag / commit `27f1098a67c3cfd4348c9b8fd887fcd8cd171095`；包：utif@3.1.0；入口：`UTIF.encodeImage(rgba, w, h, metadata?) -> ArrayBuffer`（单张未压缩 TIFF，metadata 可选 IFD 对象）、`UTIF.encode(ifds) -> ArrayBuffer`（IFD 数组，主要用于 EXIF）；原清单 `encodeImage + encode` 把单图辅助与多 IFD 编码混写
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无 TIFF 输出。
- **复杂度**：中　**隐私/资源风险**：中：多页 TIFF 未压缩会变大，需页数/总像素上限；下游兼容性因阅读器而异。
- **优先级**：P2　**建议批次**：B3
- **交付状态**：**已交付（B31，2026-12-31）** — `/tools/multipage-tiff`，`window.memejpgMultipageTiff.v1`；固定上游参考 `photopea/UTIF.js` **MIT** commit `27f1098a67c3cfd4348c9b8fd887fcd8cd171095`（`utif@3.1.0`）实际 API `UTIF.encodeImage(rgba, w, h, metadata?)` 返回单张未压缩 TIFF 的 `ArrayBuffer`、`UTIF.encode(ifds)` 编码 IFD 对象数组（项目说明主要用于 EXIF 类数据，图像用 `encodeImage`）；原清单 `encodeImage + encode` 未说明二者分工；独立纯 TS 实现小端经典 TIFF（`II`、魔数 `42`、32 位偏移），按选择顺序每页独立 IFD 并以真实 `nextIFD` 字节偏移链接（尾页为 0），页序不重排、不缩放、不压平；每页 `BitsPerSample=[8,8,8,8]`、`Compression=1`（无压缩）、`PhotometricInterpretation=2`（RGB）、`SamplesPerPixel=4`、`RowsPerStrip=height`、`PlanarConfiguration=1`、`ExtraSamples=2`（非预乘 Alpha），单 strip 逐字节保留解码后 RGBA 与 Alpha，尺寸/像素/Alpha 可独立回读（验收另用 Pillow 独立解码三页 RGBA 通过）；限制 1–12 页 / 单页 4096 px 与 4,000,000 像素 / 总计 8,000,000 像素 / 128,000,000 运算 / 输出 40 MiB，顺序解码与取消 `TIFF-9001`，错误 `TIFF-*`，输出 `<first-base>-multipage.tiff`；不是 TIFF 压缩（LZW/CCITT/JPEG）、拆分、PDF 或动图；无 UTIF.js/pako/CDN/运行时依赖；只计这一款工具/一项功能（累计 72/100 新增工具、74/100 清单功能）。

#### 16. SVG 转高清透明 PNG（`svg-rasterize`）

- **来源/去重**：seed 81 + 82（合并：尺寸/背景为参数，不另列功能）
- **开源上游与入口**：
  - [yisibl/resvg-js](https://github.com/thx/resvg-js) — MPL-2.0 — tag `v2.6.2` / commit `9ca058462ac529120c8cc84ddcd6fef644cc5406`；包：@resvg/resvg-wasm@2.6.2；入口：`await initWasm(wasmUrl); new Resvg(svgText, { fitTo: { mode: "width", value: width }, background }).render().asPng()`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（WASM 自托管）；WASM：是
- **与现有站点差异**：现有证件照/头像工具仅把 SVG 当普通图片解码到固定画布；无矢量源高分辨率导出。
- **复杂度**：中　**隐私/资源风险**：高：SVG 不可执行脚本但可能含外部引用；resvg 默认不加载远程资源；需限制 SVG 大小/嵌套/字体并禁用外部资源。
- **优先级**：P1　**建议批次**：B3
- **交付状态**：**已交付（B37，2027-01-02）** — `/tools/svg-rasterize`，`window.memejpgSvgRasterize.v1`；固定上游参考 `yisibl/resvg-js` **MPL-2.0** `@resvg/resvg-wasm@2.6.2` / tag `v2.6.2` / commit `9ca058462ac529120c8cc84ddcd6fef644cc5406`（附带 `linebender/resvg` **Apache-2.0** `v0.51.0` / commit `b923c756ac3fbbbac9d456a1485bdd8158438b7f`）实际概念入口 `await initWasm(wasmUrl); new Resvg(svgText, { fitTo: { mode: "width", value: width }, background }).render().asPng()`（仅概念参考，不复制代码）；独立纯 TS 严格静态 SVG 子集解析/重建/光栅化：仅接受 `svg/g/path/rect/circle/ellipse/line/polyline/polygon`（`title`/`desc`/`metadata` 与注释忽略/丢弃），拒绝脚本、事件、外链/href/use/image/foreignObject、CSS/style/class、渐变/滤镜/裁剪/蒙版、动画/SMIL、文本、DTD/实体/CDATA、未知命名空间、transform 与不支持颜色语法；保持 viewBox 比例，`width` 1–4096（默认 512）、`scale` 0.1–8（默认 1，输出宽度 `round(width×scale)`）、`background` 透明或 `#rgb/#rrggbb`；支持 nonzero/evenodd 填充（含孔洞）、描边（距离场，显著角点 miter/bevel 连接多边形近似）、填充/描边/组透明度与完整 `M/L/H/V/C/S/Q/T/A/Z` 路径规范化；4×4 超采样 straight-alpha source-over 合成，经 `encodeRgbaPng` 输出无元数据 RGBA PNG（透明像素 `rgba(0,0,0,0)`）；限制 2 MiB 输入、深度 16、5000 节点、每节点 32 属性、100,000 路径指令、500,000 坐标、100,000 多边形点、200,000,000 采样运算、4096 px 边、8,000,000 像素、20 MiB 输出；受限可取消 module Worker 在成功/错误/取消/超时后终止，错误 `SVGRASTER-*`，输出 `<base>-raster.png`；不是完整 SVG 渲染器（不插 DOM、不用 innerHTML、不加载外部资源、无 resvg/WASM/CDN/运行时依赖）；只计这一款工具/一项清单目录项（累计 90/100 新增工具、92/100 清单目录项）。

#### 17. SVG 压缩与安全清理（`svg-optimize`）

- **来源/去重**：new（替换 seed 82 参数变体）
- **开源上游与入口**：
  - [svg/svgo](https://github.com/svg/svgo) — MIT — tag `v4.1.0` / commit `5765cbe4e0a930dca648c6b81d335b1522cd7375`；包：svgo@4.1.0；入口：`svgo/browser optimize(svg, { multipass: true, plugins: [...] })`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（svgo/browser ESM）；WASM：否
- **与现有站点差异**：无；现有工具不处理 SVG 文本/属性优化。
- **复杂度**：中　**隐私/资源风险**：高：SVG 不可执行脚本；解析/输出文本需 DOMPurify 或 SVGO 安全插件，禁止外链与事件属性。
- **优先级**：P1　**建议批次**：B4
- **交付状态**：**已交付（B37，2027-01-02）** — `/tools/svg-optimize`，`window.memejpgSvgOptimize.v1`；固定上游参考 `svg/svgo` **MIT** `svgo@4.1.0` / tag `v4.1.0` / commit `5765cbe4e0a930dca648c6b81d335b1522cd7375` 实际概念入口 `svgo/browser optimize(svg, { multipass: true, plugins: [...] })`（仅概念参考，不复制代码）；独立纯 TS 严格静态 SVG 子集结构优化/清理/重建：仅接受同款静态子集并移除 `title`/`desc`/`metadata` 与注释，拒绝脚本、事件、外链/href、CSS/嵌图、动画、DTD/实体、未知命名空间、transform 与不支持元素/属性（`SVGOPT-1003`）；去除元数据/标题/描述/注释、默认绘制属性（黑色填充、nonzero、透明度 1、无描边、线宽 1、butt/miter）、空组与无效图形，展开不透明度 1 组并保留不透明度 <1 组，路径规范化为绝对 `M/L/C/Q/A/Z`，按 `precision` 0–4（默认 3）四舍五入并输出紧凑 ASCII 白名单 XML；解析/重优化自身输出验证字节级幂等，通过共享光栅器比较原图/优化图（有界通道容差）验证渲染等价，失败闭锁 `SVGOPT-1002`；限制 2 MiB 输入、4 MiB 输出、深度 16、5000 节点、32 属性/节点、100,000 路径指令、500,000 坐标；受限可取消 module Worker 成功/错误/取消/超时后终止，错误 `SVGOPT-*`，输出 `<base>-optimized.svg`；不是完整 SVGO 插件移植（拒绝 transform/渐变/CSS/文本/滤镜/蒙版/外部引用而非近似；极低精度可能因渲染差异被拒绝）；无 svgo/CDN/运行时依赖；只计这一款工具/一项清单目录项（累计 90/100 新增工具、92/100 清单目录项）。

#### 18. 响应式图片套图与 srcset 代码（`responsive-pack`）

- **来源/去重**：new（与现有单尺寸 Resize 不同）
- **开源上游与入口**：
  - [nodeca/pica](https://github.com/nodeca/pica) — MIT — tag `10.0.3` / commit `f897666f18e9daeff540fe03d2708ba74214a046`；包：pica@10.0.3；入口：`import { Pica } from 'pica'; new Pica({ features: ['ww'] }).resize(fromCanvas, toCanvas, { filter: 'mks2013', unsharpAmount: 0, unsharpRadius: 0, unsharpThreshold: 0, cancelToken? }) -> Promise<canvas>` 与 `.toBlob(canvas, mimeType[, quality])`（v10 默认导出是工厂 `pica()`，`Pica` 是命名类；原清单 `new Pica` 未说明命名/工厂区别）
  - [jamsinclair/jSquash](https://github.com/jamsinclair/jSquash) — Apache-2.0 — 无匹配 tag / commit `1b1964194611ece3ec984ab91c04726d1088f05e`；包：@jsquash/webp@1.5.0, @jsquash/avif@2.1.1, @jsquash/jxl@1.3.0, @jsquash/png@3.1.1, @jsquash/jpeg@1.6.0, @jsquash/oxipng@2.3.0；入口：`@jsquash/webp|avif encode() 多尺寸输出 + fflate zipSync`（清单候选 WASM 编解码备选；本工具未使用）
- **浏览器 / Worker / WASM**：浏览器/Worker：pica 可在 Worker；WASM：是（WebP/AVIF）
- **与现有站点差异**：现有 Image Resizer 只输出单一目标尺寸且不生成 WebP/AVIF 或 HTML 代码。
- **复杂度**：高　**隐私/资源风险**：中：多尺寸多格式批量内存与耗时高；需限制尺寸档数、总像素、取消和 ZIP 上限。
- **优先级**：P1　**建议批次**：B4
- **交付状态**：**已交付（B30，2026-12-31）** — `/tools/responsive-pack`，`window.memejpgResponsivePack.v1`；固定上游参考 `nodeca/pica` **MIT** `10.0.3` / `f897666f18e9daeff540fe03d2708ba74214a046`（`pica@10.0.3`）v10 实际 API 为命名类 `new Pica({features:['ww']})` 或默认工厂 `pica()`、`.resize(from,to,{filter,unsharpAmount,unsharpRadius,unsharpThreshold,cancelToken})` 返回目标 canvas Promise 及 `.toBlob(canvas,mime,quality)`（原清单 `new Pica` 省略命名/工厂区别）；jSquash 作为清单候选 WASM 编解码来源未使用；独立纯 TS 实现单图 1–8 个目标宽度（1–4096，升序去重）、高度 `max(1,round(sourceHeight×width/sourceWidth))`、超过源宽跳过并报告（绝不静默放大，全部超源宽 `RESP-1005`）；面积平均预乘 Alpha 重采样、`alpha=0` 不读隐藏 RGB；浏览器原生 PNG（净化）/JPEG/WebP 真实编码并按文件魔数校验 MIME（不符 `RESP-1002`）；ZIP 含安全相对 `[A-Za-z0-9_-]` 文件名图片与匹配实际宽高的 `picture/srcset` HTML（HTML 属性转义、无跨目录/引号注入），另提供独立 HTML 下载；限制 8 宽度 / 源 64 MiB / 4096 px / 4,000,000 像素 / 总输出像素 8,000,000 / 运算 128,000,000 / 图片与 ZIP 输出 64 MiB；让出/取消 `RESP-9001`，错误 `RESP-*`；无 pica/jSquash/WASM/CDN/运行时依赖；只计这一款工具/一项功能（累计 69/100 新增工具、71/100 清单功能）。

#### 19. 多张图片合并为 PDF（`images-to-pdf`）

- **来源/去重**：new（高需求文档输出）
- **开源上游与入口**：
  - [Hopding/pdf-lib](https://github.com/Hopding/pdf-lib) — MIT — tag `v1.17.1` / commit `4beebbef7a261ed0be089bb1d63a5b6e28cc488a`；包：pdf-lib@1.17.1；入口：`PDFDocument.create(); embedJpg(bytes)/embedPng(bytes); addPage([width,height]); drawImage(image,{x,y,width,height}); save()`（原清单简写省略 `drawImage` 与页面尺寸设置）
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无。
- **复杂度**：中　**隐私/资源风险**：中：页面尺寸/DPI/方向需明确；大图压缩与总页数上限；不读取本地路径。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B32，2027-01-01）** — `/tools/images-to-pdf`，`window.memejpgImagesToPdf.v1`；固定上游参考 `Hopding/pdf-lib` **MIT** `v1.17.1` / `4beebbef7a261ed0be089bb1d63a5b6e28cc488a`（`pdf-lib@1.17.1`）实际概念 API `PDFDocument.create()`、`embedJpg`/`embedPng`、`addPage([width,height])`、`drawImage(image,{x,y,width,height})`、`save()`；原清单 `create + embedJpg/embedPng + addPage + save` 省略 `drawImage` 与页面尺寸；独立纯 TS 打印排版 PDF 写入器：`pageSize` A4（595.2756×841.8898 pt）或 Letter（612×792 pt）、`orientation` 竖/横互换、`marginMm` 0–50（默认 10）、`quality` 0.5–1（默认 0.9）；1–20 张按选择顺序，每页内容框内等比居中 `scale=min(contentW/imgW,contentH/imgH)` 并报告 `effectiveDpi=72/scale`；直通 RGBA 先逐通道合成不透明白底再编码 JPEG，清除 JPEG APP1–APP13/APP15/COM 元数据段；经典 PDF 1.4 精确字节偏移 xref、trailer 仅 Size/Root、每页 MediaBox 与 `q … cm /Im0 Do Q` 内容流、DCTDecode DeviceRGB 8 位图像 XObject，固定输出 `images-print.pdf`，不嵌入 Info/原始元数据/文件名/脚本/外链/JavaScript/Launch/AA；限制 20 页 / 4096 px 边 / 单页 4,000,000 px / 总 16,000,000 px / 128,000,000 运算 / 80 MiB 输出，顺序解码与取消 `PDF-9001`，错误 `PDF-*`；验收另用 CoreGraphics 独立渲染双页 Letter 横版通过；不是 TIFF/格式包装；无 pdf-lib/CDN/运行时依赖；只计这一款工具/一项功能（累计 75/100 新增工具、77/100 清单功能）。

#### 20. PDF 页面转为 PNG/JPG（`pdf-to-image`）

- **来源/去重**：new（与图片转 PDF 成对）
- **开源上游与入口**：
  - [mozilla/pdf.js](https://github.com/mozilla/pdf.js) — Apache-2.0 — tag `v6.5.438` / commit `0a4153349dc473ba950fc17941c5ca7eda43c1de`；包：pdfjs-dist@6.5.438；入口：`pdfjsLib.getDocument({ data, workerSrc }).promise -> page.render({ canvasContext, viewport }).promise`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（PDF.js worker）；WASM：部分字体/图像解码使用 WASM 资产
- **与现有站点差异**：无。
- **复杂度**：高　**隐私/资源风险**：高：PDF 解析攻击面大，必须自托管 worker/cmaps/wasm；限制页数/尺寸，逐页渲染可取消。
- **优先级**：P2　**建议批次**：B5


### 压缩与体积优化（3 项）

#### 21. PNG 无损优化（`png-lossless-optimize`）

- **来源/去重**：seed 14
- **开源上游与入口**：
  - [jamsinclair/jSquash](https://github.com/jamsinclair/jSquash) — Apache-2.0 — 无匹配 tag / commit `1b1964194611ece3ec984ab91c04726d1088f05e`；包：@jsquash/webp@1.5.0, @jsquash/avif@2.1.1, @jsquash/jxl@1.3.0, @jsquash/png@3.1.1, @jsquash/jpeg@1.6.0, @jsquash/oxipng@2.3.0；入口：`@jsquash/oxipng optimise(pngBuffer, { level, optimiseAlpha, interlace })`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（WASM，自托管）；WASM：是
- **与现有站点差异**：现有 Image Compressor 对 PNG 走 Canvas 重编码，可能变大且不是真无损优化。
- **复杂度**：中　**隐私/资源风险**：中：WASM 体积/内存；超大 PNG 在 Worker 中处理；输出不保留元数据（需提示）。
- **优先级**：P1　**建议批次**：B3
- **交付状态**：**已交付（B35，2027-01-02）** — `/tools/png-lossless-optimize`，`window.memejpgPngLosslessOptimize.v1`；固定上游参考 `jamsinclair/jSquash` **Apache-2.0** `@jsquash/oxipng@2.3.0` / commit `68a7201e5b4d9703bf65670fb0284d16536dd145` 实际封装 API `optimise(pngBuffer, { level, optimiseAlpha, interlace })`（WASM oxipng 优化器，支持更广 PNG 输入，仅概念参考；本工具不复制其代码/不使用 WASM）；独立纯 TS 严格无损实现：仅支持静态非交错 8 位 RGB（colorType 2）或 RGBA（colorType 6）PNG，严格校验签名、块类型/顺序/长度/边界/每块 CRC32、IHDR 尺寸与 4096 块上限（含 IHDR/IEND），拒绝 IEND 尾随字节、重复 IHDR/PLTE、非连续 IDAT、APNG（`acTL`/`fcTL`/`fdAT`）、索引色/灰度/其他位深/交错、未知关键块与非法 tRNS；IDAT 拼接为单一 zlib 流，校验头、有界解压（硬上限与预期扫描行大小再 +1 检测溢出）与 Adler-32；对全部五种 PNG 行滤波（0–4）精确反滤波，逐字节保留所有原始样本（含 `alpha=0` 隐藏 RGB）；尝试自适应及固定 0–4 滤波并用既有 `fflate` zlib level 9 重压 IDAT；按原顺序逐字节保留所有非 IDAT 块（色彩、文本、EXIF、XMP、时间等），输出隐私提醒（不静默清元数据）；若未变小则返回精确原始字节并标记 `optimized:false`、`filterStrategy:'original'`；限制输入/输出 64 MiB / 20 MiB 解压扫描行 / 4096 块 / 4096 px 边 / 4,000,000 px / 128,000,000 运算；受限可取消 module Worker 在成功/错误/取消/超时后终止，错误 `PNGOPT-*`，输出 `<base>-optimized.png`；不是 Canvas 重编码、元数据清理或调色板量化；无 oxipng/WASM/CDN/运行时依赖；只计这一款工具/一项功能（累计 84/100 新增工具、86/100 清单目录项）。

#### 22. PNG 调色板量化（`png-palette-quantize`）

- **来源/去重**：seed 15
- **开源上游与入口**：
  - [photopea/UPNG.js](https://github.com/photopea/UPNG.js) — MIT — 无匹配 tag / commit `5e5af183a3dda1e320b90a1830b3f64bc92010d4`；包：upng-js@2.1.0；入口：`UPNG.encode([rgba.buffer], width, height, colors)`（RGBA buffer 数组、宽高、颜色数、可选帧延时；colors=0 不量化（仍可能无损使用调色板）、2–256 为调色板量化；上游使用 pako 和内置 UPNG.quantize，仅概念参考；本工具为独立中位切分与索引色 PNG 写入器）
- **浏览器 / Worker / WASM**：浏览器/Worker：是（纯 JS）；WASM：否
- **与现有站点差异**：现有压缩器不支持调色板/颜色数控制。
- **复杂度**：中　**隐私/资源风险**：中：大图调色板量化耗 CPU；需限制颜色数/像素数并放到 Worker；有损需预览对比。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B34，2027-01-02）** — `/tools/png-palette-quantize`，`window.memejpgPngPaletteQuantize.v1`；固定上游参考 `photopea/UPNG.js` **MIT** commit `5e5af183a3dda1e320b90a1830b3f64bc92010d4`（`upng-js@2.1.0`）实际 API `UPNG.encode([rgba.buffer], width, height, colors)`（RGBA buffer 数组、宽高、颜色数、可选帧延时；colors=0 不量化（仍可能无损使用调色板）、2–256 为调色板量化；上游使用 pako 和内置 UPNG.quantize，仅概念参考）；独立纯 TS 实现：`colors` 整数 2–256（默认 64）、`transparency` `keep`/`binary`/`flatten`（默认 `keep`）；确定性 4-bit RGBA 直方图加权中位切分调色板（≤请求色数）、最近调色板映射无误抖动；输出真实索引色 PNG（IHDR colorType=3、bitDepth=8、PLTE、可选 tRNS、IDAT filter 0 经既有 fflate zlib、IEND、无元数据/文本块）；`keep` 为 RGBA 调色板 + 逐项 tRNS Alpha（`alpha=0` 归一透明黑），`binary` 将 `alpha<128` 映射到保留透明索引 0（`tRNS[0]=0`）、`alpha≥128` 直通 RGB 不透明，`flatten` 直通 RGBA 在白底上合成并输出不透明调色板/无 tRNS；有损预览报告 `paletteEntries`、`meanAbsError`、`maxAbsError`、透明/不透明/半透明计数、输出字节/运算量；限制文件 64 MiB / 4096 px 边 / 4,000,000 px / 128,000,000 运算 / 输出 64 MiB；受限可取消 module Worker 在成功/错误/取消/超时后终止；错误 `QUANT-*`，输出 `<base>-palette.png`；不是色阶调整或调色板 CSS 提取；无 UPNG/pako/CDN/运行时依赖；只计这一款工具/一项功能（累计 81/100 新增工具、83/100 清单目录项）。

#### 23. 图片编码调优实验台（渐进式/色度采样/位深/AVIF 对比）（`encoding-lab`）

- **来源/去重**：seed 11 + 16 + 17 + 18 + 19（合并为编码参数对比，替换重复压缩参数）
- **开源上游与入口**：
  - [jamsinclair/jSquash](https://github.com/jamsinclair/jSquash) — Apache-2.0 — 无匹配 tag / commit `1b1964194611ece3ec984ab91c04726d1088f05e`；包：@jsquash/webp@1.5.0, @jsquash/avif@2.1.1, @jsquash/jxl@1.3.0, @jsquash/png@3.1.1, @jsquash/jpeg@1.6.0, @jsquash/oxipng@2.3.0；入口：`@jsquash/jpeg|webp|avif|png encode() 多参数候选 + @jsquash/oxipng optimise()`
  - [obartra/ssim](https://github.com/obartra/ssim) — MIT — tag `v5.0.1` / commit `cd8c8b5c1f6f8ea81d2d214aab217609eb62f0ba`；包：ssim.js@5.0.1；入口：`ssim(imageA, imageB, { ssim: "bezkrovny" | "fast" }).mssim`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（WASM + 纯 JS）；WASM：是
- **与现有站点差异**：现有压缩器只给单一结果；没有同图跨编码/质量/SSIM 对照与参数解释。
- **复杂度**：高　**隐私/资源风险**：中：多候选并行耗 CPU/内存；需队列、取消和每次只保留必要候选；不虚称支持所有编码器特性（渐进式/色度采样能力按编码器实测）。
- **优先级**：P2　**建议批次**：B4


### 几何与画布（13 项）

#### 24. 自动裁边（透明边/纯色边）（`auto-trim`）

- **来源/去重**：seed 23 + 24（合并为同一自动裁边工具的两个检测模式）
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`cropAlpha(image, { borderType, tolerance })`
  - [jimp-dev/jimp](https://github.com/jimp-dev/jimp) — MIT — tag `v2.3.0` / commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`；包：jimp@2.3.0；入口：`jimp.autocrop({ tolerance, threshold, cropOnlyFrames })`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（纯 JS）；WASM：否
- **与现有站点差异**：现有 Resize/Social Avatar 只做中心裁剪/补边，不会按内容边界自动裁切透明或纯色边。
- **复杂度**：低　**隐私/资源风险**：低：纯本地像素扫描；需明确全透明/全同色图像的错误与容差范围。
- **优先级**：P0　**建议批次**：B1

#### 25. 添加边框/留白（`add-border`）

- **来源/去重**：replacement（替换 seed 30 镜像边距，通用留白更常用）
- **开源上游与入口**：
  - [jimp-dev/jimp](https://github.com/jimp-dev/jimp) — MIT — tag `v2.3.0` / commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`；包：jimp@2.3.0；入口：`image.border(edge, color) / image.contain({ w, h, align, background })`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：现有证件照/头像支持补背景，但没有通用边框/留白设计工具。
- **复杂度**：低　**隐私/资源风险**：低：输出尺寸上限与颜色解析校验。
- **优先级**：P2　**建议批次**：B4

#### 26. 九宫格自动切片（`nine-grid-slice`）

- **来源/去重**：seed 22
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`crop(image, { x, y, width, height }) 逐格导出 + fflate.zipSync`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：现有 Collage 是反向拼图；没有把一张方图切成九宫格发圈的工具。
- **复杂度**：低　**隐私/资源风险**：低：输出 9 张与 ZIP；需处理非正方形输入缩放策略。
- **优先级**：P1　**建议批次**：B2

#### 27. 长图等宽分片（`long-image-slice`）

- **来源/去重**：seed 25
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`crop(image, { x, y, width, height }) 按固定高度分片 + ZIP`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无长图切片；现有 Resize 只缩放整图。
- **复杂度**：低　**隐私/资源风险**：低：分片数量上限、避免超过单边 4096/总像素限制。
- **优先级**：P1　**建议批次**：B2

#### 28. 文档透视拉直（含边框检测）（`perspective-straighten`）

- **来源/去重**：seed 26 + 96（合并文档边框检测与透视校正）
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.findContours(image, contours, hierarchy, mode, method)`、`cv.approxPolyDP(curve, approxCurve, epsilon, closed)`、`cv.getPerspectiveTransform(src, dst[, solveMethod])`、`cv.warpPerspective(src, dst, M, dsize[, flags[, borderMode[, borderValue]]])`（原清单箭头式入口省略输出 Mat/MatVector 参数，为伪代码）
- **浏览器 / Worker / WASM**：浏览器/Worker：是（WASM 自托管）；WASM：是
- **与现有站点差异**：无文档扫描/透视工具。
- **复杂度**：高　**隐私/资源风险**：中：OpenCV WASM ~10MB；需手动拖四角兜底；限制输入像素，Worker 处理可取消。
- **优先级**：P1　**建议批次**：B4
- **交付状态**：**已交付（B29，2026-12-31）** — `/tools/perspective-straighten`，`window.memejpgPerspectiveStraighten.v1`；固定上游参考 `TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（`@techstark/opencv-js@5.0.0-release.1`，对应 OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`）实际 API `findContours(image,contours,hierarchy,mode,method)`、`approxPolyDP(curve,approxCurve,epsilon,closed)`、`getPerspectiveTransform(src,dst[,solveMethod])`、`warpPerspective(src,dst,M,dsize[,flags[,borderMode[,borderValue]]])`（原清单箭头表达式为伪代码）仅作语义参考，无 OpenCV/WASM/CDN/运行时依赖；独立实现自动文档边框检测（白底合成、≤256 px 缩放、边缘背景估计、最大通道差 Otsu、最大 4 连通域、凸包收敛四角）与四角拖动兜底（归一化顺时针 TL,TR,BR,BL，检测失败用 0.05–0.95 内缩四角）；拒绝退化、反向、非凸、自交与越界四角（面积 ≥ `1e-4`）；8×8 高斯消元求输出→源图逆单应，像素中心双线性采样、预乘 Alpha 与边缘钳制（`alpha=0` 不读隐藏 RGB，透明输出清零）；输出净化 PNG；限制 64 MiB / 4096 px / 4,000,000 像素 / 128,000,000 运算（output×24+source）；逐行让出/取消 `STRAIGHTEN-9001`，错误 `STRAIGHTEN-*`；只计这一款工具/一项功能（累计 66/100 新增工具、68/100 清单功能）。

#### 29. 扫描件自动纠偏（`deskew`）

- **来源/去重**：seed 27
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.minAreaRect(points) -> RotatedRect`、`cv.getRotationMatrix2D(center, angle, scale) -> Mat`、`cv.warpAffine(src, dst, M, dsize[, flags[, borderMode[, borderValue]]])`（原清单简写省略输出 Mat/目标参数，为伪代码）
- **浏览器 / Worker / WASM**：浏览器/Worker：是（WASM）；WASM：是
- **与现有站点差异**：无。
- **复杂度**：高　**隐私/资源风险**：中：角度估计需阈值化+轮廓；低对比度图片需回退手动角度；限制尺寸。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B30，2026-12-31）** — `/tools/deskew`，`window.memejpgDeskew.v1`；固定上游参考 `TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（`@techstark/opencv-js@5.0.0-release.1`，对应 OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`）实际 `minAreaRect(points)` 返回 RotatedRect、`getRotationMatrix2D(center,angle,scale)` 返回 Mat、`warpAffine(src,dst,M,dsize[,flags[,borderMode[,borderValue]]])`（清单简写为伪代码）仅作语义参考，无 OpenCV/WASM/CDN/运行时依赖；独立实现自动估角（白底合成、≤480 px 降采样、Otsu 深色墨迹阈值、−20°..+20° 以 0.5° 步进投影轮廓方差与抛物线细化、与至少相距 1° 的次优分数分离度计算置信度）；空白/低对比（灰度极差 <24）、墨迹不足/过多、边界角与置信度 <0.15 明确失败 `DESKEW-1005` 并提示 `auto=false` 手动角度兜底（手动范围 −45..45，置信度 1）；明确方向：正 `skewAngle` 表示文字基线向右下倾斜（顺时针），`correctionAngle=-skewAngle`；扩画布仿射双线性纠偏，背景 `#rrggbb` 可配，源 Alpha 与背景合成且 `alpha=0` 不读隐藏 RGB；输出净化不透明 PNG；限制源 64 MiB / 源与输出 4096 px / 4,000,000 像素 / 128,000,000 运算；让出/取消 `DESKEW-9001`，错误 `DESKEW-*`；不是手动任意旋转界面或四角透视；只计这一款工具/一项功能（累计 69/100 新增工具、71/100 清单功能）。

#### 30. 任意角度旋转并扩展画布（`rotate-expand`）

- **来源/去重**：seed 28
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.getRotationMatrix2D + 计算外接矩形 + cv.warpAffine`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：现有 Resize 不支持任意角度旋转；证件照仅固定裁剪。
- **复杂度**：中　**隐私/资源风险**：低：旋转后画布上限；透明/白底输出选择。
- **优先级**：P2　**建议批次**：B4

#### 31. 图片极坐标变换（`warp-polar`）

- **来源/去重**：seed 29
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.warpPolar(src, dst, center, maxRadius, flags)`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：无。
- **复杂度**：中　**隐私/资源风险**：低：CPU 处理大图较慢，限制输出尺寸；适合低优先级创意工具。
- **优先级**：P2　**建议批次**：B5
- **交付状态**：**已交付（B26，2026-12-30）** — `/tools/warp-polar`，`window.memejpgWarpPolar.v1`；固定上游参考 `TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（对应 OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`）的 `cv.warpPolar`，仅算法语义参考；独立纯 TypeScript 实现，无 OpenCV/WASM/CDN/运行时依赖；只计这一款工具/一项功能（累计 57/100 新增工具、59/100 清单功能）。

#### 32. 图片局部打码（马赛克/模糊隐私遮挡）（`region-mosaic`）

- **来源/去重**：new（高需求隐私工具）
- **开源上游与入口**：
  - [jimp-dev/jimp](https://github.com/jimp-dev/jimp) — MIT — tag `v2.3.0` / commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`；包：jimp@2.3.0；入口：`image.pixelate(size) / image.blur(radius)，按选区和羽化复制回原图`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：现有 Color Tone 无选区/打码；无隐私遮挡工具。
- **复杂度**：中　**隐私/资源风险**：低：仅本地；需确保选区外像素不被修改并导出验证。
- **优先级**：P1　**建议批次**：B3

#### 33. 圆形/圆角裁切（`circle-crop`）

- **来源/去重**：new
- **开源上游与入口**：
  - [jimp-dev/jimp](https://github.com/jimp-dev/jimp) — MIT — tag `v2.3.0` / commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`；包：jimp@2.3.0；入口：`image.circle() 或按半径做 alpha 圆角遮罩`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：现有 Social Avatar Maker 输出正方形（平台自行圆形裁切），不提供透明圆形/圆角 PNG。
- **复杂度**：低　**隐私/资源风险**：低：输出 PNG 保留透明；限制尺寸。
- **优先级**：P2　**建议批次**：B3

#### 34. 批量翻转/镜像（`batch-flip`）

- **来源/去重**：new
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`flip(image, { horizontal: true }) / flip(image, { vertical: true })`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：现有 Resize 只缩放/裁剪，无翻转；证件/头像无镜像功能。
- **复杂度**：低　**隐私/资源风险**：低：纯几何变换，保留 alpha。
- **优先级**：P2　**建议批次**：B4

#### 35. 模糊背景填充画布（`blur-background`）

- **来源/去重**：new（社交媒体常用）
- **开源上游与入口**：
  - [jimp-dev/jimp](https://github.com/jimp-dev/jimp) — MIT — tag `v2.3.0` / commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`；包：jimp@2.3.0；入口：`image.blur(radius) + image.contain({ w, h, background }) + composite 前景`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：现有 Resize 的 contain 模式用纯色/透明补边，不做模糊背景填充。
- **复杂度**：中　**隐私/资源风险**：低：目标尺寸与模糊半径上限；大图先缩放再模糊以省 CPU。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B35，2027-01-02）** — `/tools/blur-background`，`window.memejpgBlurBackground.v1`；固定上游参考 `jimp-dev/jimp` **MIT** `v2.3.0` / commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`（`jimp@2.3.0`）实际概念 API `image.blur(radius: number): this`、`image.contain({ w, h, align?, background? }): this`、`image.composite(src, x?, y?, options?): this`（清单 `image.blur(radius) + image.contain({ w, h, background }) + composite 前景` 为组合简写，Jimp 本身不提供合成式模糊背景画布，仅概念参考）；独立纯 TS 实现：单张光栅（JPEG/PNG/GIF/WebP/AVIF/BMP；≤64 MiB；源 ≤4096 px 边 / ≤4,000,000 px），配置 `width`/`height` 整数 1–4096（默认 1080×1080，目标 ≤4,000,000 px）、`blurRadius` 整数 0–64（默认 16）、`background` 显式 `#rrggbb`（默认 `#ffffff`）；背景层先将源直通 RGBA 在指定不透明底色上 flatten（`alpha=0` 仅用底色、不读隐藏 RGB），再以 `cover=max(outW/srcW,outH/srcH)` 居中裁切、确定双线性采样，再以可分离高斯核（`sigma=max(0.5,blurRadius/2)`、半径 `blurRadius`、复制边界）模糊；前景层完整保留清晰源图，以 `contain=min(outW/srcW,outH/srcH)` 等比缩放、四舍五入前景尺寸、`floor` 居中偏移、预乘 Alpha 双线性采样，永不裁切或模糊；前景以直通 Alpha source-over 合成到不透明模糊背景，输出不透明 RGBA PNG（Alpha 恒 255）；透明语义显式（前景 Alpha 透出模糊背景，背景层自身已按底色 flatten），不是纯色/透明 contain 补边；运算 `targetPixels×(2×(2×blurRadius+1)+16)+sourcePixels×2 ≤128,000,000`；受限可取消 module Worker 在成功/错误/取消/超时后终止，错误 `BLURBG-*`，输出 `<base>-blur-background.png`；无 Jimp/CDN/运行时依赖；只计这一款工具/一项功能（累计 84/100 新增工具、86/100 清单目录项）。

#### 36. 百分比/选区裁剪（`percent-crop`）

- **来源/去重**：seed 21
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`crop(image, { x, y, width, height }) 以百分比换算像素矩形`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：现有 Resize 只有居中的 contain/cover/stretch；无法指定任意裁剪矩形或百分比。
- **复杂度**：中　**隐私/资源风险**：低：输入矩形 clamp 到图像边界，最小 1×1。
- **优先级**：P1　**建议批次**：B3


### 颜色与调色（15 项）

#### 37. 黑白阈值化（`threshold`）

- **来源/去重**：seed 31
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`threshold(image, { threshold, algorithm: "otsu" | "fixed" }) / computeThreshold(image)`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：Color Tone 仅预设黑白色彩，不含手动阈值/Otsu 二值化导出。
- **复杂度**：低　**隐私/资源风险**：低：输出黑白 PNG，注意透明通道处理。
- **优先级**：P2　**建议批次**：B4

#### 38. RGB 通道拆分（`rgb-split`）

- **来源/去重**：seed 32
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`split(image) -> 每通道 Image / 分别导出 PNG`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无。
- **复杂度**：低　**隐私/资源风险**：低：输出通道数需与模型一致（灰度/alpha 情况单测）。
- **优先级**：P2　**建议批次**：B4

#### 39. 通道重新组合（`channel-merge`）

- **来源/去重**：seed 33
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`merge([rImage, gImage, bImage, aImage])`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无。
- **复杂度**：低　**隐私/资源风险**：低：要求同尺寸，不一致时报错不裁剪。
- **优先级**：P2　**建议批次**：B4

#### 40. 指定颜色替换（容差）（`color-replace`）

- **来源/去重**：seed 34
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.inRange(src, low, high, mask) + cv.copyTo(dst, src, mask)`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：无。
- **复杂度**：中　**隐私/资源风险**：低：容差/目标色校验；大图用 Worker。
- **优先级**：P1　**建议批次**：B3

#### 41. 参考色卡白平衡/色彩校正（`color-correct`）

- **来源/去重**：seed 35
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`correctColor(image, measuredColors, referenceColors)`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：Color Tone 提供温度/色调滑杆，但没有基于参考色块的白平衡校正。
- **复杂度**：中　**隐私/资源风险**：低：需用户选择参考色/色卡区域，明确不是自动 AI 白平衡。
- **优先级**：P2　**建议批次**：B4

#### 42. 全局直方图均衡（`histogram-equalize`）

- **来源/去重**：seed 36
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.equalizeHist(gray, dst)`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：Color Tone 的亮度/对比度/高光阴影滑杆不提供直方图均衡算法。
- **复杂度**：低　**隐私/资源风险**：低：建议灰度或亮度通道均衡后合并，避免偏色；大图限制。
- **优先级**：P2　**建议批次**：B4

#### 43. CLAHE 局部对比度增强（`clahe`）

- **来源/去重**：new（替换重复压缩种子）
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.createCLAHE(clipLimit, tileGridSize).apply(src, dst)`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：Color Tone 没有局部对比度增强。
- **复杂度**：中　**隐私/资源风险**：低：clipLimit/tile 参数范围限制；大图注意耗时。
- **优先级**：P2　**建议批次**：B4

#### 44. 色盲预览模拟（`colorblind-sim`）

- **来源/去重**：seed 37
- **开源上游与入口**：
  - [cantoo-scribe/color-blindness](https://github.com/cantoo-scribe/color-blindness) — MIT — tag `v1.0.5` / commit `986d221f0226ac8de5fb9bcdce0e9af529877188`；包：@cantoo/color-blindness@1.0.5；入口：`simulate(hexOrRgb, { type: ColorBlindnessType.Deuteranopia | Protanopia | Tritanopia | ..., anomalize }) 或 deuteranopia()/protanopia()/tritanopia() 等`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（纯 TS）；WASM：否
- **与现有站点差异**：无；对无障碍/设计检查有价值。
- **复杂度**：低　**隐私/资源风险**：低：逐像素调用需预计算/查表；说明仅模拟不构成医疗诊断。
- **优先级**：P1　**建议批次**：B2

#### 45. CMYK 分色预览（`cmyk-separation`）

- **来源/去重**：seed 38
- **开源上游与入口**：
  - [Qix-/color-convert](https://github.com/Qix-/color-convert) — MIT — tag `3.1.3` / commit `5c106a633b5cd2de554d9c287ad31f9eeca7a271`；包：color-convert@3.1.3；入口：`convert.rgb.cmyk(r, g, b) 逐像素转换 + 四张通道预览/导出`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无分色/印刷预览；仅 Color Tone 的 sRGB 调色。
- **复杂度**：中　**隐私/资源风险**：低：朴素转换不包含真实 ICC 分色/黑版生成（GCR），需在说明中标注。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B26，2026-12-30）** — `/tools/cmyk-separation`，`window.memejpgCmykSeparation.v1`；固定上游参考 `Qix-/color-convert` **MIT** `3.1.3` / `5c106a633b5cd2de554d9c287ad31f9eeca7a271` 的 `rgb.cmyk` 数学语义，独立实现无运行时依赖；数学墨量 0=无墨/255=满墨，真实灰度 PNG 输出为 `255−墨量`（0=黑/满墨、255=白/无墨），alpha=0 四通道清零为 `(0,0,0,0)`；明确非 ICC/GCR 印刷分色；只计这一款工具/一项功能（累计 57/100 新增工具、59/100 清单功能）。

#### 46. 色阶直方图与截断（`levels`）

- **来源/去重**：seed 39
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`histogram(image) + level(image, { inputMin, inputMax, outputMin, outputMax, gamma })`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：Color Tone 有高光/阴影滑杆，但无直方图与输入/输出色阶端点控制。
- **复杂度**：中　**隐私/资源风险**：低：gamma 范围与极值校验；预览节流。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B27，2026-12-31）** — `/tools/levels`，`window.memejpgLevels.v1`；固定上游参考 `image-js/image-js` **MIT** `v1.7.1` / `21d5baabc4f967f947948329a00983f16cf8a05d`（包 `image-js@1.7.1`）的 `level(image, { inputMin, inputMax, outputMin, outputMax, gamma })` 公式语义，仅语义参考、无代码或运行时依赖；独立实现显式手动 0–255 输入/输出端（不使用上游按图像极值自动取端点的默认行为，不自动色阶/不均衡）；真实全量输入 RGB 与 Rec.709 亮度直方图；按 `clamp → ratio → ratio^(1/gamma) → Math.round` 输出并校验 `inputMin < inputMax`、`outputMin ≤ outputMax`、端点整数 0–255、gamma 0.1–10；保留 alpha、alpha=0 隐藏 RGB 清零，导出净化 PNG，错误 `LEVELS-*`；只计这一款工具/一项功能（累计 60/100 新增工具、62/100 清单功能）。

#### 47. 双色调渐变映射（`duotone`）

- **来源/去重**：seed 40
- **开源上游与入口**：
  - [color-js/color.js](https://github.com/color-js/color.js) — MIT — tag `v0.7.1` / commit `1251997f0dda2f95c41724e4981c071f1defb180`；包：colorjs.io@0.7.1；入口：`new Color(a).range(new Color(b), { space: "oklab" }) / mix 与灰度亮度映射`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：Color Tone 提供预设色调但没有自定义双色渐变映射。
- **复杂度**：低　**隐私/资源风险**：低：输入色校验；大图逐像素建议 Worker。
- **优先级**：P2　**建议批次**：B4

#### 48. 主色提取与 CSS 调色板变量（`palette-css`）

- **来源/去重**：seed 83
- **开源上游与入口**：
  - [lokesh/color-thief](https://github.com/lokesh/color-thief) — MIT — tag `v3.5.0` / commit `ff26aa9651280612ca21f495a4b11da597f2e7d6`；包：colorthief@3.5.0；入口：`getPalette(image, { colorCount: 5 }) / getSwatches(image)`
  - [color-js/color.js](https://github.com/color-js/color.js) — MIT — tag `v0.7.1` / commit `1251997f0dda2f95c41724e4981c071f1defb180`；包：colorjs.io@0.7.1；入口：`new Color(hex).to("oklch").toString({ format: "css" })`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（browser export）；WASM：否
- **与现有站点差异**：Color Tone 只调色，不提取主色或生成 CSS 变量。
- **复杂度**：中　**隐私/资源风险**：低：大图先缩采样；输出仅为文本；跨域图片受 Canvas 污染需用户本地文件。
- **优先级**：P1　**建议批次**：B3

#### 49. 直方图查看与曝光检查（`histogram-view`）

- **来源/去重**：replacement（替换 seed 97 亮度剖面）
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`histogram(image, { channel: "rgb" | 0 | 1 | 2 })`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：Color Tone 无直方图；摄影师检查过曝/欠曝有用。
- **复杂度**：低　**隐私/资源风险**：低：只读分析；高分辨率按步长采样降低 UI 卡顿。
- **优先级**：P2　**建议批次**：B3

#### 50. 取色器与无障碍对比度（`color-picker-contrast`）

- **来源/去重**：new
- **开源上游与入口**：
  - [color-js/color.js](https://github.com/color-js/color.js) — MIT — tag `v0.7.1` / commit `1251997f0dda2f95c41724e4981c071f1defb180`；包：colorjs.io@0.7.1；入口：`new Color(pixel).to("srgb").toString({ format: "hex" }) + contrast() / contrastAPCA()`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无；可作为设计与无障碍辅助。
- **复杂度**：低　**隐私/资源风险**：低：无文件写入；只读取点击像素。
- **优先级**：P2　**建议批次**：B4

#### 51. 色调分离/海报化（`posterize`）

- **来源/去重**：new
- **开源上游与入口**：
  - [jimp-dev/jimp](https://github.com/jimp-dev/jimp) — MIT — tag `v2.3.0` / commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`；包：jimp@2.3.0；入口：`image.posterize(n): this`（就地修改；v2 将 n 四舍五入并钳制到 2..256，各 RGB 通道取 n 个均匀色阶的最近级，Alpha 不变；清单风险将本工具范围限定 2..8，且本站实现清除 `alpha=0` 隐藏 RGB）
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：Color Tone 无色调分离；属于轻量创意效果。
- **复杂度**：低　**隐私/资源风险**：低：n 范围限制（2..8），输出格式与原格式。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B30，2026-12-31）** — `/tools/posterize`，`window.memejpgPosterize.v1`；固定上游参考 `jimp-dev/jimp` **MIT** `v2.3.0` / `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`（`jimp@2.3.0`）实际 API `image.posterize(n): this` 就地修改，v2 对每个 R/G/B 通道取 n 个均匀色阶最近级并保持 Alpha，但 n 允许四舍五入/钳制到 **2..256**（本站按清单范围限定 2–8），Jimp 文档未规定 `alpha=0` 清除隐藏 RGB；独立纯 TS 实现逐通道独立 2–8 级海报化 `level=round(C×(levels−1)/255)`、`out=round(level×255/(levels−1))`（2–8 内与 Jimp v2 最近级语义一致），保留 Alpha 字节，`alpha=0` 清零隐藏 RGB 为 `(0,0,0,0)`，输出净化 PNG；限制源 64 MiB / 4096 px / 4,000,000 像素 / 128,000,000 运算；让出/取消 `POSTERIZE-9001`，错误 `POSTERIZE-*`；明确不是双色映射、阈值二值化或抖动；无 Jimp/CDN/运行时依赖；只计这一款工具/一项功能（累计 69/100 新增工具、71/100 清单功能）。


### 像素滤镜（9 项）

#### 52. 高斯模糊（`gaussian-blur`）

- **来源/去重**：seed 41
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`gaussianBlur(image, { sigma, size })`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：Color Tone 无空间滤镜；现有工具只做尺寸/调色。
- **复杂度**：低　**隐私/资源风险**：低：大半径 O(n·r) 较慢，建议可分离实现/Worker；限制 sigma。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B35，2027-01-02）** — `/tools/gaussian-blur`，`window.memejpgGaussianBlur.v1`；固定上游参考 `image-js/image-js` **MIT** `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`（`image-js@1.7.1`）实际概念 `gaussianBlur(image, { sigma, size })`（仅概念参考，不复制代码/无运行时依赖）；独立纯 TS 实现：单张光栅（JPEG/PNG/GIF/WebP/AVIF/BMP；≤64 MiB；源 ≤4096 px 边 / ≤4,000,000 px），配置 `sigma` 数字 0.1–16（默认 2）、`radius` 整数 1–32（默认 6，核长 `2×radius+1`）、`boundary` `clamp`（默认，复制边缘）/`reflect`（reflect-101 镜像）/`wrap`（周期环绕）；全画布可分离高斯卷积，归一化对称核 `exp(-k²/(2σ²))` 覆盖 `-radius..radius`，先水平后垂直；直通 RGBA 先转预乘通道后卷积（`alpha=0` 隐藏 RGB 永不读取），垂直后反预乘并四舍五入/钳制 0–255，输出 `alpha=0` 清零 RGB；明确不是定向运动模糊、锐化或中值降噪；运算 `width×height×(4×radius+4) ≤128,000,000`；受限可取消 module Worker 在成功/错误/取消/超时后终止，错误 `GAUSS-*`，输出 `<base>-gaussian-blur.png`；无 image-js/CDN/运行时依赖；只计这一款工具/一项功能（累计 84/100 新增工具、86/100 清单目录项）。

#### 53. 运动模糊（`motion-blur`）

- **来源/去重**：seed 42
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.filter2D(src, dst, -1, kernel)` 使用线性运动 PSF 核（仅概念参考；本工具使用显式角度/长度线性 tap PSF）
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：无。
- **复杂度**：中　**隐私/资源风险**：低：核长度上限与边界复制策略；大图限制。
- **优先级**：P2　**建议批次**：B5
- **交付状态**：**已交付（B33，2027-01-01）** — `/tools/motion-blur`，`window.memejpgMotionBlur.v1`；固定上游参考 `TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（`@techstark/opencv-js@5.0.0-release.1`，OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`）的 `cv.filter2D(src, dst, -1, kernel)` 线性运动 PSF 仅语义参考；独立纯 TS 实现：`angle` 数字 0–180°（默认 0；0° 水平、90° 垂直；图像 y 向下坐标中正角顺时针），`length` 整数 1–64（默认 9）；线性核为 `length` 个等权 tap，沿 `(cos angle, sin angle)` 从 `-(length-1)/2` 到 `+(length-1)/2` 等距分布；每个 tap 双线性采样并 clamp/复制边界；预乘 RGBA 采样（`alpha=0` 不读取隐藏 RGB），等权平均后反预乘输出且 `alpha=0` 清零 RGB；`length=1` 保留可见 RGBA 字节并清除 `alpha=0` 隐藏 RGB；复杂度 `width×height×length×4 ≤128,000,000`，每 16 行让出/取消 `MOTION-9001`，错误 `MOTION-*`，输出净化 PNG `<base>-motion-blur.png`；明确不是区域/盒式模糊，也不宣传为安全隐私脱敏工具；无 OpenCV/WASM/CDN/运行时依赖；只计这一款工具/一项功能（累计 78/100 新增工具、80/100 清单功能）。

#### 54. 中值降噪（`median-denoise`）

- **来源/去重**：seed 44
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`medianFilter(image, { radius })`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：Image Beautifier 是 AI/美颜向，不提供明确中值降噪。
- **复杂度**：低　**隐私/资源风险**：中：大图大半径 CPU 成本高；限制半径与像素数。
- **优先级**：P2　**建议批次**：B4

#### 55. 锐化遮罩 USM（`unsharp-mask`）

- **来源/去重**：seed 45
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.GaussianBlur + cv.addWeighted(src, 1 + amount, blurred, -amount, 0)`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：Image Beautifier 未暴露 USM 参数；无通用锐化工具。
- **复杂度**：中　**隐私/资源风险**：低：amount/radius 范围限制；避免过度光晕。
- **优先级**：P1　**建议批次**：B3

#### 56. 边缘检测（`edge-detect`）

- **来源/去重**：seed 46
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`cannyEdgeDetector(image, { lowThreshold = 0.04, highThreshold = 0.1, gaussianBlurOptions = { sigma: 1 }, hysteresis = true })`（仅 GREY，返回 Mask；原清单 `blur` 字段不准确）
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无。
- **复杂度**：中　**隐私/资源风险**：中：纯 JS Canny 大图耗时；限制尺寸并 Worker 化。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B28，2026-12-31）** — `/tools/edge-detect`，`window.memejpgEdgeDetect.v1`；固定上游参考 `image-js/image-js` **MIT** `v1.7.1` / `21d5baabc4f967f947948329a00983f16cf8a05d`（`image-js@1.7.1`）的实际 Canny 选项 `lowThreshold/highThreshold/gaussianBlurOptions/hysteresis`（仅 GREY、返回 Mask；清单原 `blur` 字段不准确）仅作语义参考，无代码/WASM/CDN/运行时依赖；独立实现 rounded Rec.709 灰度（`alpha=0` 按 0 且不读隐藏 RGB）、固定可分离二项式 `[1,6,15,20,15,6,1]/64` 边缘钳制平滑、内部 3×3 Sobel 8 位梯度、4 方向 NMS（`mag>0` 且 ≥ 两邻点）、整数阈值 0–255（`low<=high`，默认 30/90）、8 邻域滞后连接、外 1px 边界 0 与 `<3px` 全黑；输出不透明 0/255 PNG；限制 64 MiB / 4096 px / 4,000,000 像素 / 128,000,000 运算；逐行让出/取消 `EDGE-9001`，错误 `EDGE-*`；不是浮雕或锐化；只计这一款工具/一项功能（累计 63/100 新增工具、65/100 清单功能）。

#### 57. 浮雕滤镜（`emboss`）

- **来源/去重**：seed 47
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.filter2D(src, dst, -1, embossKernel) + 灰度/偏移`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：无。
- **复杂度**：低　**隐私/资源风险**：低：固定 3×3 核；输出可转灰度。
- **优先级**：P2　**建议批次**：B4

#### 58. 图片抖动降色（Bayer/误差扩散）（`dither`）

- **来源/去重**：seed 48 + 49（合并：算法模式，不拆成两个功能）
- **开源上游与入口**：
  - [biering/ditherdance](https://github.com/biering/ditherdance) — Apache-2.0 — tag `v0.3.0` / commit `629bde3b3009d5271baea0b5927458372a68c970`；包：ditherdance@0.3.0；入口：`dither(imageData, { method: "bayer" | "floyd-steinberg" | "atkinson" | ..., palette })`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（纯像素 ImageData）；WASM：否
- **与现有站点差异**：Color Tone 无抖动/位图降色。
- **复杂度**：中　**隐私/资源风险**：低：像素数上限；调色板色数限制；输出 PNG。
- **优先级**：P2　**建议批次**：B4

#### 59. 连通域标记与计数（`connected-components`）

- **来源/去重**：seed 50
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.connectedComponentsWithStats(binary, labels, stats, centroids)`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：无；偏专业分析工具。
- **复杂度**：中　**隐私/资源风险**：低：先阈值化；标签可视化需伪彩色；限制像素数。
- **优先级**：P2　**建议批次**：B5

#### 60. 油画艺术滤镜（`oil-paint`）

- **来源/去重**：new（替换低价值检测种子）
- **开源上游与入口**：
  - [silvia-odwyer/photon](https://github.com/silvia-odwyer/photon) — Apache-2.0 — 无匹配 tag / commit `685f5b155b36c5611c08ca678bb78ddbab3edbac`；包：@silvia-odwyer/photon@0.3.3；入口：`oil(photonImage, radius: number, intensity: number): void`（原地修改 `PhotonImage`，对应 Rust `photon_rs::effects::oil(&mut PhotonImage, radius: i32, intensity: f64)`；原清单 `new PhotonImage(...); oil(...)` 简写省略原地修改，且 Photon 用等权通道均值、较窄边界与不透明输出）
- **浏览器 / Worker / WASM**：浏览器/Worker：是（WASM 自托管）；WASM：是
- **与现有站点差异**：现有 Image Beautifier 偏美颜，无绘画风格滤镜。
- **复杂度**：中　**隐私/资源风险**：中：WASM 资产需自托管；油画滤镜大图很慢，需缩放预览/限制像素；不执行任何远程资源。
- **优先级**：P2　**建议批次**：B5
- **交付状态**：**已交付（B31，2026-12-31）** — `/tools/oil-paint`，`window.memejpgOilPaint.v1`；固定上游参考 `silvia-odwyer/photon` **Apache-2.0** commit `685f5b155b36c5611c08ca678bb78ddbab3edbac`（`@silvia-odwyer/photon@0.3.3`）实际 `oil(photonImage, radius: number, intensity: number): void` 原地修改 `PhotonImage`，对应 Rust `photon_rs::effects::oil(&mut PhotonImage, radius: i32, intensity: f64)`；原清单 `new PhotonImage(pixelArray, width, height); oil(photonImage, radius, intensity)` 省略原地修改；Photon 以等权 `(R+G+B)/3` 计亮度、边界判断更窄并写不透明 Alpha；独立纯 TS 实现 `radius` 整数 1–8（默认 2）方形邻域与 `intensity` 整数 2–64（默认 20）亮度桶：仅中心 `alpha>0` 处理，邻域裁剪到图像边界并跳过 `alpha=0`（不读隐藏 RGB），`luma=round(0.2126R+0.7152G+0.0722B)`，`bucket=min(intensity−1,floor(luma×intensity/256))`，取像素数最多桶（同数取最低桶号），输出该桶 RGB 四舍五入逐通道均值，中心 Alpha 字节保留；中心 `alpha=0` 输出 `(0,0,0,0)`；复杂度 `width×height×(2r+1)² ≤128,000,000`，每 16 行让出/取消 `OIL-9001`，错误 `OIL-*`，输出净化 PNG `<base>-oil-paint.png`；明确不是海报化（连续均值非量化色阶）或中值滤波（无顺序统计）；无 Photon/WASM/CDN/运行时依赖；只计这一款工具/一项功能（累计 72/100 新增工具、74/100 清单功能）。


### 透明度与合成（11 项）

#### 61. 提取 Alpha 通道为灰度蒙版（`alpha-extract`）

- **来源/去重**：seed 51 + 52（合并 Alpha 导出/提取）
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.extractChannel(rgba, alpha, 3) / cv.cvtColor(src, dst, cv.COLOR_RGBA2GRAY)`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：无；现有 PNG 工具只处理颜色。
- **复杂度**：低　**隐私/资源风险**：低：无 alpha 通道时提示并输出全白；PNG 导出。
- **优先级**：P2　**建议批次**：B4

#### 62. 灰度图应用为透明蒙版（`alpha-mask`）

- **来源/去重**：seed 52
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`copyAlpha(maskImage, targetImage)`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无。
- **复杂度**：低　**隐私/资源风险**：低：两图尺寸不一致报错；纯本地。
- **优先级**：P2　**建议批次**：B4

#### 63. 色键透明化（`chroma-key`）

- **来源/去重**：seed 53
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.inRange(hsv, low, high, mask) + cv.merge([r,g,b, mask])`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：现有 Background Remover 是 AI 自动抠图且子域名；无色键/容差/边缘处理手动工具。
- **复杂度**：中　**隐私/资源风险**：低：本地处理；HSV 范围与溢出校验；绿幕边缘可配合羽化/去色溢。
- **优先级**：P1　**建议批次**：B3

#### 64. 透明边缘去色溢（`defringe`）

- **来源/去重**：seed 54
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.dilate / cv.erode 处理 alpha 边界 + cv.GaussianBlur 扩展前景颜色 + 重新合成`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：无。
- **复杂度**：中　**隐私/资源风险**：低：只改边缘半透明像素颜色，保留几何与 alpha；需预览对比。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B27，2026-12-31）** — `/tools/defringe`，`window.memejpgDefringe.v1`；固定上游参考 `TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（包 `@techstark/opencv-js@5.0.0-release.1`；对应 OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`）的 `dilate/erode + GaussianBlur` 仅作高层参考；独立纯 TypeScript 实现，无 OpenCV/WASM/CDN/运行时依赖；仅用裁剪方形切比雪夫半径 1–8 内 `alpha=255` 可信不透明邻居的未预乘 RGB 舍入均值修正半透明边缘，透明/半透明邻居不作色源；不透明像素、几何与 Alpha 字节不变，无可信邻居保持原 RGB 不臆造，`alpha=0` 隐藏 RGB 清零为 `(0,0,0,0)`；提供原图/结果前后对比与净化 PNG，错误 `DEFRINGE-*`；只计这一款工具/一项功能（累计 60/100 新增工具、62/100 清单功能）。

#### 65. 透明边缘羽化（`alpha-feather`）

- **来源/去重**：seed 55
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.GaussianBlur(src, dst, ksize, sigmaX[, sigmaY[, borderType]])` / JS `cv.GaussianBlur(alpha, alpha, { sigmaX: radius, sigmaY: radius })`（仅单通道 Alpha 概念；OpenCV 未定义 RGB 传播、Alpha 感知边界或隐藏 RGB 规则）
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：无。
- **复杂度**：低　**隐私/资源风险**：低：半径限制；保留原图 RGB/透明信息。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B32，2027-01-01）** — `/tools/alpha-feather`，`window.memejpgAlphaFeather.v1`；固定上游参考 `TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（`@techstark/opencv-js@5.0.0-release.1`，OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`）的 `cv.GaussianBlur(alpha, alpha, {sigmaX: radius, sigmaY: radius})` 仅作语义参考，OpenCV 不定义 RGB 传播/透明边界规则；独立纯 TS 仅羽化 Alpha 轮廓：`radius` 整数 1–16（默认 4），核长 `2r+1`、`sigma=r/2`、归一化 `exp(-k²/(2σ²))`，先横后纵可分离高斯，边界复制延拓，输出 Alpha 四舍五入并钳制 0–255；原 `alpha>0` 可见像素 RGB 字节原样保留；原 `alpha=0` 且新变为可见的像素按行优先种子、固定 8 邻域顺序的 Chebyshev BFS 在深度 `r` 内传播最近原始可见像素 RGB；`alpha=0` 隐藏 RGB 永不读取/泄漏，不产生黑边；输出 `alpha=0` 清零 RGB；全透明保持全透明；复杂度 `width×height×(2(2r+1)+4) ≤128,000,000`，让出/取消 `FEATHER-9001`，错误 `FEATHER-*`，输出净化 PNG `<base>-feathered.png`；明确不是普通 RGB 模糊；无 OpenCV/WASM/CDN/运行时依赖；只计这一款工具/一项功能（累计 75/100 新增工具、77/100 清单功能）。

#### 66. 按 Alpha 生成投影（`alpha-shadow`）

- **来源/去重**：seed 56
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.GaussianBlur(src, dst, ksize, sigmaX[, sigmaY[, borderType]]) + cv.addWeighted(src1, alpha, src2, beta, gamma, dst) / 逐像素合成`（原清单 `cv.GaussianBlur(alpha, shadow, offset)` 为伪代码）
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：无。
- **复杂度**：低　**隐私/资源风险**：低：画布扩展尺寸上限；阴影颜色/偏移/模糊参数校验。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B28，2026-12-31）** — `/tools/alpha-shadow`，`window.memejpgAlphaShadow.v1`；固定上游参考 `TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（`@techstark/opencv-js@5.0.0-release.1`，对应 OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`）的实际 `GaussianBlur(src,dst,ksize,sigmaX[,sigmaY[,borderType]])` 与 `addWeighted(...)`/逐像素合成仅作语义参考（清单原入口为伪代码），无 OpenCV/WASM/CDN/运行时依赖；独立实现仅基于真实 Alpha（`alpha=0` 跳过且不读隐藏 RGB）、`#rrggbb` 颜色、不透明度 0–100、有符号整数偏移 ±1024、模糊半径 0–10；画布按半径与偏移溢出扩展不裁切；可分离 Pascal/二项式 `C(2r,k)/2^(2r)` 零填充模糊；`shadowAlpha=round(blurred×opacity/100)`，原图在上 straight-alpha source-over 合成且 `alpha=0` 清零；输出净化 PNG；限制 64 MiB、源/输出 4096 px / 4,000,000 像素与 200,000,000 运算；让出/取消 `SHADOW-9001`，错误 `SHADOW-*`；不是加边框/纯色合成/色键；只计这一款工具/一项功能（累计 63/100 新增工具、65/100 清单功能）。

#### 67. 透明 PNG 合成纯色背景（`flatten-background`）

- **来源/去重**：seed 57
- **开源上游与入口**：
  - [jimp-dev/jimp](https://github.com/jimp-dev/jimp) — MIT — tag `v2.3.0` / commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`；包：jimp@2.3.0；入口：`new Jimp(w, h, color) + image.composite(foreground, 0, 0)`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：证件照/头像工具可补背景，但不支持任意透明 PNG 快速合成纯色/JPG 导出。
- **复杂度**：低　**隐私/资源风险**：低：颜色校验；大图内存限制。
- **优先级**：P2　**建议批次**：B3

#### 68. 自定义蒙版合成（`mask-composite`）

- **来源/去重**：seed 58
- **开源上游与入口**：
  - [jimp-dev/jimp](https://github.com/jimp-dev/jimp) — MIT — tag `v2.3.0` / commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`；包：jimp@2.3.0；入口：`image.mask(src)` / `image.mask({ src, x?, y? })` + `image.composite(src, x?, y?, { mode?, opacitySource?, opacityDest? })`（默认 `BlendMode.SRC_OVER`；原清单位置参数 `foreground.mask(maskImage, 0, 0)` 不准确，且 Jimp v2 彩色蒙版使用线性光 sRGB 亮度）
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无。
- **复杂度**：中　**隐私/资源风险**：低：蒙版尺寸校验；避免读取跨域图片。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B29，2026-12-31）** — `/tools/mask-composite`，`window.memejpgMaskComposite.v1`；固定上游参考 `jimp-dev/jimp` **MIT** `v2.3.0` / `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`（`jimp@2.3.0`）实际 API `image.mask(src)` / `image.mask({src,x,y})`（v2 四舍五入 `alpha×灰度×maskAlpha`，彩色蒙版按线性光 sRGB 亮度回编码）与 `image.composite(src,x,y,{mode?,opacitySource?,opacityDest?})`（默认 `SRC_OVER`）仅作语义参考；原清单位置参数 `mask(maskImage,0,0)` 不准确，且 Jimp 彩色蒙版亮度规则与本站显式 rounded Rec.709 规则不同；独立实现严格等尺寸三图（顺序前景/背景/灰度蒙版）：`maskValue=maskAlpha=0 ? 0 : round(round(Rec.709 luma)*maskAlpha/255)`，`fs=round(fgAlpha*maskValue/255)`，`ba=bgAlpha`，`den=fs*255+ba*(255-fs)`，`den=0` 输出 `(0,0,0,0)`，否则 `outC=round((Fc*fs*255+Bc*ba*(255-fs))/den)`、`outA=round(den/255)`；straight-alpha source-over 保留真实 Alpha，`alpha=0` 不读隐藏 RGB；输出净化 PNG；限制每图 64 MiB / 4096 px / 4,000,000 像素 / 128,000,000 运算；数量不符 `MASKCOMP-1006`、尺寸不符 `MASKCOMP-1005`，让出/取消 `MASKCOMP-9001`；明确区别于单图 alpha-mask；无 Jimp 运行时依赖；只计这一款工具/一项功能（累计 66/100 新增工具、68/100 清单功能）。

#### 69. 两图混合模式（`blend-modes`）

- **来源/去重**：seed 59
- **开源上游与入口**：
  - [jimp-dev/jimp](https://github.com/jimp-dev/jimp) — MIT — tag `v2.3.0` / commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`；包：jimp@2.3.0；入口：`base.composite(top, x, y, { mode: "multiply" | "screen" | "overlay" | "darken" | "lighten" | ... })`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：现有 Collage 只按布局拼接，不支持混合模式。
- **复杂度**：中　**隐私/资源风险**：低：两图尺寸默认以底图为准并居中；列出实际支持的混合模式，不虚称 Photoshop 全集。
- **优先级**：P2　**建议批次**：B4

#### 70. 批量加水印（文字/图片、平铺、旋转）（`watermark`）

- **来源/去重**：new（高需求）
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.putText + cv.warpAffine + cv.addWeighted（图片水印用 transpose/rotate + 合成）`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：现有卡片工具生成带文字卡片，但不能给任意照片批量加水印。
- **复杂度**：中　**隐私/资源风险**：低：本地处理；文字长度/字体限制（OpenCV Hershey 字体，中文需预渲染文字位图，需在说明书说明）。
- **优先级**：P1　**建议批次**：B3

#### 71. 照片日期戳水印（可读 EXIF 拍摄时间）（`date-stamp`）

- **来源/去重**：new（替换劣质/filler 候选）
- **开源上游与入口**：
  - [MikeKovarik/exifr](https://github.com/MikeKovarik/exifr) — MIT — tag `v7.1.3` / commit `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c`；包：exifr@7.1.3；入口：`exifr.parse(file, ["DateTimeOriginal", "CreateDate"])`
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.putText + cv.addWeighted`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：无；与通用水印相比自动读取 EXIF 拍摄日期并可批量输出。
- **复杂度**：中　**隐私/资源风险**：低：缺 EXIF 时用用户指定/当前日期需明确确认；本地处理。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B37，2027-01-02）** — `/tools/date-stamp`，`window.memejpgDateStamp.v1`；固定上游参考 `MikeKovarik/exifr` **MIT** `exifr@7.1.3` / tag `v7.1.3` / commit `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c`（实际概念 `exifr.parse(file, ["DateTimeOriginal", "CreateDate"])`；本工具仅读取 `DateTimeOriginal`，不回退 `CreateDate`/`DateTime`/文件 mtime/当前日期）与 `TechStark/opencv-js` **Apache-2.0** `@techstark/opencv-js@5.0.0-release.1` / tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（对应 OpenCV `5.1.0` / commit `e4f78fbcf1a773fbed69e14500e8b734963eb585`，实际概念 `cv.putText + cv.addWeighted`；本工具用独立 3×5 位图字体与像素合成，不移植 OpenCV）；独立纯 TS 本地 JPEG 日期戳管线：1–20 张 JPEG（每张 ≤64 MiB；≤4096 px 边 / ≤4,000,000 px；非 JPEG `DATESTAMP-1003`）；严格校验真实 EXIF `DateTimeOriginal` 的 `YYYY:MM:DD HH:MM:SS` 格式与日历/闰年，不做时区换算、不推测时间；缺失或无效日期抛 `DATESTAMP-1008`，除非提供有效 `manualDate`（`YYYY-MM-DD`，兼容 `YYYY:MM:DD` 规范化）并显式 `confirmManualDate=true`，报告 `dateSource` 为 `exif` 或 `manual-confirmed`；先按 EXIF Orientation 1–8 应用方向（5–8 含浏览器自动旋转检测）；以仅支持数字与连字符的内置 3×5 位图字体绘制 `YYYY-MM-DD`，黑色描边 + 配置填充色写入真实像素；配置 `position` 四角（默认 bottom-right）、`fontSize` 8–128（默认 24，自动缩小）、`color` `#rgb/#rrggbb`（默认 `#ffffff`）、`opacity` 10–100（默认 85）、`quality` 50–100（默认 92）；Canvas 重编码 JPEG 后经 `stripJpegMetadata` 移除全部 EXIF/XMP/IPTC/ICC/注释；输出同名防冲突（`<base>-datestamp.jpg`、`-datestamp (1).jpg`…）、逐图下载与 store-only ZIP；过小无法容纳 1× 字形的图片 `DATESTAMP-1004`；受限可取消 module Worker 执行盖戳并在成功/错误/取消/超时后终止；错误 `DATESTAMP-*`；区别于通用文字水印与 `exif-rename`；无 exifr/OpenCV/WASM/CDN/运行时依赖；只计这一款工具/一项清单目录项（累计 90/100 新增工具、92/100 清单目录项）。


### 动画（3 项）

#### 72. 动图逐帧导出（GIF/APNG，含首帧缩略图）（`animation-frames`）

- **来源/去重**：seed 61 + 68 + 70（合并逐帧/首帧；WebP 动画解码上游未充分验证，替换为 APNG，遵循“不造证据”）
- **开源上游与入口**：
  - [matt-way/gifuct-js](https://github.com/matt-way/gifuct-js) — MIT — 无匹配 tag / commit `c497192922d79acc537ec9f4796dfa2d89aaa13a`；包：gifuct-js@2.1.2；入口：`parseGIF(arrayBuffer) + decompressFrames(gif, true)`
  - [davidmz/apng-js](https://github.com/davidmz/apng-js) — MIT — tag `v1.1.5` / commit `84acd1e7e62c5b7cea84208779ed0f8795802bed`；包：apng-js@1.1.5；入口：`parseAPNG(arrayBuffer) + apng.createImages() / apng.getPlayer(ctx)`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（纯 JS）；WASM：否
- **与现有站点差异**：现有压缩/尺寸工具对 GIF 只取第一帧并变静态 PNG，不能逐帧导出；无 APNG 工具。
- **复杂度**：中　**隐私/资源风险**：中：帧数/总像素上限（GIF 炸弹）；正确实现 disposal 合成；逐帧输出 ZIP 大小限制。
- **优先级**：P1　**建议批次**：B3

#### 73. 序列图合成 GIF（`frames-to-gif`）

- **来源/去重**：seed 62
- **开源上游与入口**：
  - [mattdesl/gifenc](https://github.com/mattdesl/gifenc) — MIT — tag `v1.0.3` / commit `15e2c3e65ed03c977b42fec48de59b05ee9b9f54`；包：gifenc@1.0.3；入口：`quantize(rgba, maxColors) + applyPalette(rgba, palette) + GIFEncoder().writeFrame({palette, delay, repeat, transparent, transparentIndex, dispose}) + finish()`（仅概念参考；本工具使用独立纯 TS GIF89a/LZW 编码器与逐帧本地调色板）
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无 GIF 编码；现有工具不会输出 GIF。
- **复杂度**：中　**隐私/资源风险**：中：帧数/尺寸/调色板限制；编码在 Worker；透明与帧间残影需支持或明确限制。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B34，2027-01-02）** — `/tools/frames-to-gif`，`window.memejpgFramesToGif.v1`；固定上游参考 `mattdesl/gifenc` **MIT** `v1.0.3` / `15e2c3e65ed03c977b42fec48de59b05ee9b9f54`（`gifenc@1.0.3`）实际概念 API `quantize(rgba, maxColors)`、`applyPalette(rgba, palette)`、`GIFEncoder().writeFrame({palette, delay, repeat, transparent, transparentIndex, dispose})`、`finish()`（仅概念参考；本工具独立实现 GIF89a/LZW，不依赖 gifenc）；独立纯 TS 实现：2–60 张等尺寸本地光栅按选择顺序（每张 ≤64 MiB；单帧 ≤2048 px 边 / 1,000,000 px；总计 ≤8,000,000 px；≤128,000,000 运算；输出 ≤64 MiB）；`delayMs` 整数 10–10000（默认 100；GIF 厘秒 `max(1,round(delayMs/10))`，报告实际 `delayMs=delayCs×10`）、`loop` 整数 0–65535（默认 0，NETSCAPE2.0，0=无限）、`transparent` 布尔（默认 false）与 `background` `#rrggbb`（默认 `#ffffff`）；`transparent=true` 时将 `alpha<128` 映射为保留透明索引、`alpha≥128` 直通 RGB 不透明，否则每帧合成到明确底色；全画布帧 + disposal method 2（恢复背景）+ 逐帧本地色表（≤256 独立中位切分调色板）避免残影；独立 LZW 编码器含 clear/EOI、码宽增长、字典重置、子块 ≤255，最后一个 prefix 触发位宽增长时 EOI 按增长后位宽写出（上限 12 位）；受限可取消 module Worker 在成功/错误/取消/超时后终止；错误 `GIFSEQ-*`（尺寸不一致 `GIFSEQ-1005`、少于 2 帧 `GIFSEQ-1006`）；输出 `<first-base>-animation.gif`；不是 GIF 拆帧/逐帧导出；无 gifenc/WASM/CDN/运行时依赖；只计这一款工具/一项功能（累计 81/100 新增工具、83/100 清单目录项）。

#### 74. GIF 动画编辑（调速/倒放/循环/截取/降帧）（`gif-edit`）

- **来源/去重**：seed 63 + 64 + 65 + 66 + 67（合并同一 GIF 编辑器的参数）
- **开源上游与入口**：
  - [matt-way/gifuct-js](https://github.com/matt-way/gifuct-js) — MIT — 无匹配 tag / commit `c497192922d79acc537ec9f4796dfa2d89aaa13a`；包：gifuct-js@2.1.2；入口：`parseGIF + decompressFrames 解码并重建完整帧`
  - [mattdesl/gifenc](https://github.com/mattdesl/gifenc) — MIT — tag `v1.0.3` / commit `15e2c3e65ed03c977b42fec48de59b05ee9b9f54`；包：gifenc@1.0.3；入口：`GIFEncoder({ auto: true }) + writeFrame({ delay, repeat }) + finish()`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无 GIF 编辑工具。
- **复杂度**：中　**隐私/资源风险**：中：重新编码会量化颜色；保留原尺寸/帧率说明；帧数与内存上限。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B36，2027-01-02）** — `/tools/gif-edit`，`window.memejpgGifEdit.v1`；固定上游参考 `matt-way/gifuct-js` **MIT** `gifuct-js@2.1.2` / commit `c497192922d79acc537ec9f4796dfa2d89aaa13a` 实际 API `parseGIF + decompressFrames`（返回帧补丁与尺寸/延迟/disposal/透明元数据，不做时间线编辑或重编码）与 `mattdesl/gifenc` **MIT** `v1.0.3` / `15e2c3e65ed03c977b42fec48de59b05ee9b9f54`（`gifenc@1.0.3`）实际概念 API `GIFEncoder({ auto: true }) + writeFrame({ delay, repeat }) + finish()`（仅概念参考，不复制代码）；独立纯 TS 实现：真实 GIF87a/GIF89a 动画（2–100 帧；输入 ≤32 MiB；≤2048 px 边 / 单帧 ≤1,000,000 px / 总像素 ≤8,000,000 / 运算 ≤128,000,000 / 输出 ≤64 MiB），完整合成局部/全局调色板、局部帧矩形、透明、交错与 disposal 0–3；config `startFrame` 1–100（默认 1）、`endFrame` 0–100（0=末帧，默认 0）、`reverse` 布尔（默认 false）、`speed` 0.25–4（默认 1）、`frameStep` 1–10（默认 1）、`loop` 0–65535（默认 0）；顺序为截取 1 起算闭区间 → 可选倒放 → 每 `frameStep` 保留一帧，至少保留 2 帧；延迟 `delayCs=clamp(round(originalDelayMs/speed/10),1,65535)`，NETSCAPE2.0 写入循环；输出全画布局部调色板 GIF89a（disposal 2、存在 alpha<128 时透明索引 0、独立中位切分 ≤256 色、纯 TS LZW）；受限可取消 module Worker 成功/错误/取消/超时后终止；错误 `GIFEDIT-*`，输出 `<base>-edited.gif`；不是拆帧或静图序列合成；无 gifuct-js/gifenc/WASM/CDN/运行时依赖；只计这一款工具/一项功能（累计 87/100 新增工具、89/100 清单目录项）。


### 设计与资源导出（12 项）

#### 75. 精灵表打包与 JSON 帧表（`sprite-pack`）

- **来源/去重**：seed 87
- **开源上游与入口**：
  - [soimy/maxrects-packer](https://github.com/soimy/maxrects-packer) — MIT — tag `v3.0.0` / commit `88b5d746b41b2bfed500e6aeaafd6d8e7c10b60e`；包：maxrects-packer@3.0.0；入口：`new MaxRectsPacker(maxW, maxH, padding, options).addArray(sprites)，读取 rect.x/y 绘制图集，自写 JSON 帧表`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无；现有拼图不是游戏精灵表/帧表。
- **复杂度**：中　**隐私/资源风险**：低：输入纹理数量/尺寸上限；输出 PNG+JSON ZIP；旋转标记需与帧表一致。
- **优先级**：P2　**建议批次**：B5

#### 76. 精灵表按帧表拆分（`sprite-split`）

- **来源/去重**：seed 88
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`crop(sheet, { x: frame.x, y: frame.y, width: frame.w, height: frame.h }) 按帧表逐帧导出`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无。
- **复杂度**：中　**隐私/资源风险**：低：帧表 JSON 结构严格校验，越界帧跳过并报错；限制帧数。
- **优先级**：P2　**建议批次**：B5

#### 77. 法线贴图生成（`normal-map`）

- **来源/去重**：seed 89
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.Sobel 在灰度高度图上计算 dx/dy，合成 RGB 法线向量并归一化`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：无；面向游戏/3D 用户。
- **复杂度**：中　**隐私/资源风险**：低：输出约定 OpenGL/DirectX Y 轴方向可选；限制像素数。
- **优先级**：P2　**建议批次**：B5

#### 78. PWA 多尺寸图标包与 manifest（`pwa-icons`）

- **来源/去重**：seed 90
- **开源上游与入口**：
  - [jimp-dev/jimp](https://github.com/jimp-dev/jimp) — MIT — tag `v2.3.0` / commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`；包：jimp@2.3.0；入口：`image.resize({ w, h }) 生成 72/96/128/144/152/192/384/512 PNG + fflate.zipSync + manifest JSON`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：现有 ICO Converter 生成 .ico 多尺寸；不生成 PNG 图标集、maskable 与 PWA manifest。
- **复杂度**：中　**隐私/资源风险**：低：尺寸/数量上限；输出 ZIP；图标安全区域仅提示不自动裁切。
- **优先级**：P2　**建议批次**：B4

#### 79. 图片转 SVG 矢量轮廓（`vector-trace`）

- **来源/去重**：new（替换低价值种子）
- **开源上游与入口**：
  - [jankovicsandras/imagetracerjs](https://github.com/jankovicsandras/imagetracerjs) — Unlicense — tag `1.2.6` / commit `f66099fe02592378013d434922bf9b162ed0eb75`；包：imagetracerjs@1.2.6；入口：`imagedataToSVG(imageData, options) / imagedataToTracedata + svgstring`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（纯 JS）；WASM：否
- **与现有站点差异**：无；SVG 输出工具空缺。
- **复杂度**：中　**隐私/资源风险**：中：输出 SVG 仅由生成器产生，不嵌入原图元数据；下载前按文本处理不做 innerHTML；限制像素数与颜色层数。
- **优先级**：P2　**建议批次**：B5
- **交付状态**：**已交付（B36，2027-01-02）** — `/tools/vector-trace`，`window.memejpgVectorTrace.v1`；固定上游参考 `jankovicsandras/imagetracerjs` **Unlicense** `1.2.6` / commit `f66099fe02592378013d434922bf9b162ed0eb75`（`imagetracerjs@1.2.6`）实际概念 API `imagedataToSVG(imageData, options) / imagedataToTracedata + svgstring`（仅概念参考，不复制代码）；独立纯 TS 实现：单张光栅（JPEG/PNG/GIF/WebP/AVIF/BMP；≤64 MiB；≤2048 px 边 / ≤1,000,000 px），`colors` 整数 2–32（默认 8，不透明中位切分颜色层，透明不计入且 alpha<128 不读隐藏 RGB）、`simplify` 数字 0–8 px（默认 0.5）、`minArea` 整数 0–1024 px²（默认 1）；整数格线 4 连通边界追踪（对角鞍点右转消歧）生成含外轮廓与孔洞的闭合多边形环；去除共线顶点，闭合环按垂直距离简化且最少保留 3 个顶点，按 `minArea` 丢弃过小环；每色合并为 `fill-rule="evenodd"` 路径，坐标全为自生成整数白名单；无脚本、外链、嵌入图片、逐像素矩形、边缘图或元数据；限制 4096 环 / 500,000 边 / 200,000 节点 / 64,000,000 运算 / 4 MiB SVG；受限可取消 module Worker 成功/错误/取消/超时后终止；错误 `TRACE-*`，输出 `<base>-vector.svg`；区别于上游颜色层叠/曲线/roundcoords 选项，无 imagetracerjs/CDN/WASM/运行时依赖；只计这一款工具/一项功能（累计 87/100 新增工具、89/100 清单目录项）。

#### 80. 生成 BlurHash 占位符（`blurhash`）

- **来源/去重**：new
- **开源上游与入口**：
  - [woltapp/blurhash](https://github.com/woltapp/blurhash) — MIT — 无匹配 tag / commit `712a47f946b98c30097eb1ada086ea00b18681ec`；包：blurhash@2.0.5；入口：`encode(rgbaPixels, width, height, componentX, componentY)`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（ESM browser）；WASM：否
- **与现有站点差异**：无。
- **复杂度**：低　**隐私/资源风险**：低：本地计算字符串；组件数限制（4×3 等）避免慢。
- **优先级**：P1　**建议批次**：B3

#### 81. 生成 ThumbHash 占位符（`thumbhash`）

- **来源/去重**：new
- **开源上游与入口**：
  - [evanw/thumbhash](https://github.com/evanw/thumbhash) — MIT — 无匹配 tag / commit `d2e50a74ac26d1e2539c8b6160ea8828b5307de3`；包：thumbhash@0.1.1；入口：`rgbaToThumbHash(w, h, rgba) + thumbHashToDataURL(hash)`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（纯 JS）；WASM：否
- **与现有站点差异**：无。
- **复杂度**：低　**隐私/资源风险**：低：库限制输入 ≤100×100，先缩采样；本地处理。
- **优先级**：P2　**建议批次**：B3
- **交付状态**：**已交付（B36，2027-01-02）** — `/tools/thumbhash`，`window.memejpgThumbhash.v1`；固定上游参考 `evanw/thumbhash` **MIT** commit `d2e50a74ac26d1e2539c8b6160ea8828b5307de3`（`thumbhash@0.1.1`）实际概念 API `rgbaToThumbHash(w, h, rgba) + thumbHashToDataURL(hash)`（运行时编码器仅接受 ≤100×100，仅概念参考，不复制代码）；独立纯 TS 实现：官方 0.1.1 二进制格式与 DCT 数学兼容；单张光栅（≤64 MiB；≤4096 px 边 / ≤4,000,000 px），直通 Alpha RGBA 以 Alpha 加权面积平均缩样至长边 ≤100 px（不放大），平均 Alpha<1 时启用 Alpha 标记与 5×5 Alpha 系数；编码 5/6 字节头 + 4 位打包 AC 系数（5–35 字节）；解码 32 px 长边占位预览 RGBA 并报告平均 RGBA/近似宽高比；严格 Base64 与期望字节长度校验；输出预览 PNG（核心 PNG 编码器，`<base>-thumbhash.png`）、Base64 文本（`.txt`）与 JSON 报告（`.json`）；限制输入 64 MiB / 4096 px 边 / 4,000,000 px / 128,000,000 运算；受限可取消 module Worker 成功/错误/取消/超时后终止；错误 `THASH-*`；独立单测覆盖官方字节/Base64/平均色/预览像素向量（含 Alpha）；不是 BlurHash 换名，无 thumbhash/CDN/WASM/运行时依赖；只计这一款工具/一项功能（累计 87/100 新增工具、89/100 清单目录项）。

#### 82. 像素网格预览（`pixel-grid`）

- **来源/去重**：seed 85
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`drawLineOnImage 逐格绘制网格 + 最近邻放大`（仅概念参考；本工具增加 28 px 标尺、对齐网格单元、5×7 位图坐标标签、棋盘格 Alpha 合成与原始坐标/RGBA 交互检查）
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无。
- **复杂度**：低　**隐私/资源风险**：低：网格数/放大倍数上限，Canvas 尺寸限制。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B34，2027-01-02）** — `/tools/pixel-grid`，`window.memejpgPixelGrid.v1`；固定上游参考 `image-js/image-js` **MIT** `v1.7.1` / `21d5baabc4f967f947948329a00983f16cf8a05d`（`image-js@1.7.1`）的 `drawLineOnImage` 逐格网格 + 最近邻放大仅概念参考；独立纯 TS 实现：单张光栅（≤64 MiB；源 ≤4096 px 边 / ≤4,000,000 px）；`scale` 整数 4–64 px/源像素格（默认 16）、`labelEvery` 整数 1–16（默认 1）；输出 `(28+sourceWidth×scale) × (28+sourceHeight×scale)`，含 28 px 上/左标尺，每个源像素对齐于 `(28+x×scale, 28+y×scale)`；透明/半透明像素合成到确定浅色棋盘格（`alpha=0` 隐藏 RGB 忽略）；每格边界线与每 `labelEvery` 主网格线、5×7 位图数字坐标标签；输出不透明 RGBA PNG（colorType 6、bitDepth 8）无元数据；限制输出边 ≤4096 px / 输出像素 ≤4,000,000 / 运算 ≤128,000,000 / 输出字节 ≤64 MiB；交互预览报告原始源坐标 `x,y` 与 `RGBA`；渲染/PNG 编码在受限可取消 module Worker 中执行并在成功/错误/取消/超时后终止；错误 `PGRID-*`，输出 `<base>-pixel-grid.png`；不是简单最近邻放大或九宫格切片；无 image-js/CDN/运行时依赖；只计这一款工具/一项功能（累计 81/100 新增工具、83/100 清单目录项）。

#### 83. 像素画最近邻放大（`pixel-nearest`）

- **来源/去重**：seed 84
- **开源上游与入口**：
  - [jimp-dev/jimp](https://github.com/jimp-dev/jimp) — MIT — tag `v2.3.0` / commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`；包：jimp@2.3.0；入口：`image.resize({ w, h, mode: ResizeStrategy.NEAREST_NEIGHBOR })`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：现有 Resize 用 Canvas 平滑缩放，不能显式保证最近邻（像素画会糊）。
- **复杂度**：低　**隐私/资源风险**：低：放大倍数/输出尺寸上限。
- **优先级**：P2　**建议批次**：B4

#### 84. 生成低质量图片占位图（LQIP/blur-up）（`lqip`）

- **来源/去重**：new（与 BlurHash 互补：真实小图）
- **开源上游与入口**：
  - [jamsinclair/jSquash](https://github.com/jamsinclair/jSquash) — Apache-2.0 — 无匹配 tag / commit `1b1964194611ece3ec984ab91c04726d1088f05e`；包：@jsquash/webp@1.5.0, @jsquash/avif@2.1.1, @jsquash/jxl@1.3.0, @jsquash/png@3.1.1, @jsquash/jpeg@1.6.0, @jsquash/oxipng@2.3.0；入口：`@jsquash/webp encode(imageData, { quality: 20 }) 生成小图 + base64 Data URL + CSS 片段`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（WASM）；WASM：是
- **与现有站点差异**：无。
- **复杂度**：中　**隐私/资源风险**：低：限制缩略图尺寸（≤32px 宽）与文件大小；WASM 自托管。
- **优先级**：P2　**建议批次**：B4

#### 85. 照片转铅笔素描线稿（`sketch`）

- **来源/去重**：new
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`grey(image) + gaussianBlur + invert + color-dodge blend`（仅概念参考；本工具明确 Rec.709 舍入灰度、复制边界的可分离高斯、blend 钳制与透明纸 Alpha 规则）
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：Image Beautifier 是美颜增强，不输出素描线稿。
- **复杂度**：中　**隐私/资源风险**：低：纯滤镜本地处理；限制像素数/Worker。
- **优先级**：P2　**建议批次**：B5
- **交付状态**：**已交付（B33，2027-01-01）** — `/tools/sketch`，`window.memejpgSketch.v1`；固定上游参考 `image-js/image-js` **MIT** `v1.7.1` / `21d5baabc4f967f947948329a00983f16cf8a05d`（`image-js@1.7.1`）的 `grey(image) + gaussianBlur + invert + dodge` 仅语义参考；独立纯 TS 实现：`radius` 整数 1–16（默认 4）；可见像素 `gray=round(0.2126R+0.7152G+0.0722B)`，`alpha=0` 按白纸 255 处理且不读取隐藏 RGB；`inverted=255−gray`；对反相灰度做可分离高斯（核长 `2r+1`、`sigma=r/2`、归一化、先横后纵、复制边界）；颜色减淡 `out=min(255, round(gray×255/(255−blurredInverted)))`，`blurredInverted` 四舍五入并钳制 0–254 使分母 ≥1，`gray=0 → 0`；输出灰度 RGB 且可见 Alpha 字节逐字节保留，输出 `alpha=0` 清零 RGB；报告 `visiblePixels`、`transparentPixels`、`minGray`、`maxGray`、`distinctGrayLevels`；复杂度 `width×height×(2(2r+1)+4) ≤128,000,000`，每 16 行让出/取消 `SKETCH-9001`，错误 `SKETCH-*`，输出净化 PNG `<base>-sketch.png`；明确是保留明暗层次的铅笔素描，不是边缘检测或二值阈值；无 image-js/CDN/运行时依赖；只计这一款工具/一项功能（累计 78/100 新增工具、80/100 清单功能）。

#### 86. 图片倒影效果（`reflection`）

- **来源/去重**：seed 30 变体（镜像反射边距）
- **开源上游与入口**：
  - [jimp-dev/jimp](https://github.com/jimp-dev/jimp) — MIT — tag `v2.3.0` / commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`；包：jimp@2.3.0；入口：`image.flip({ vertical: true }): this`、`image.fade(f: number): this`（移除当前 Alpha 的 `f` 比例，等价 `opacity(1−f)`）、`image.composite(src, x?, y?, options?): this`；原清单 `flip(...).fade(0.6) + composite` 为概念简写，并非单次调用
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无；与通用边框不同，输出带渐隐倒影的展示图。
- **复杂度**：低　**隐私/资源风险**：低：高度/画布上限；渐变参数校验。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B31，2026-12-31）** — `/tools/reflection`，`window.memejpgReflection.v1`；固定上游参考 `jimp-dev/jimp` **MIT** `v2.3.0` / `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`（`jimp@2.3.0`）实际 `image.flip({ vertical: true }): this` 原地修改、`image.fade(f: number): this` 移除当前不透明度 `f` 比例（等价 `opacity(1−f)`）、`image.composite(src, x?, y?, options?): this`；原清单 `flip(...).fade(0.6) + composite 到扩展画布` 是概念组合而非单一 API；独立纯 TS 实现 `gap` 整数 0–1024 px（默认 16）、`heightPercent` 整数 1–100（默认 50）与 `opacity` 整数 0–100（默认 50）：输出宽度=源宽，`reflectionHeight=max(1,round(sourceHeight×heightPercent/100))`，输出高度=`sourceHeight+gap+reflectionHeight`（≤4096 px、≤4,000,000 输出像素），原图行 `[0,sourceHeight)` 逐字节保留、间距行透明 `(0,0,0,0)`，倒影第 `k` 行映射源行 `sourceHeight−1−k`，`alpha=round(sourceAlpha×opacity/100×fade)` 且 `fade=(reflectionHeight−1−k)/(reflectionHeight−1)`（单行时为 1），因此首行按配置不透明度、末行渐隐到 0；源 `alpha=0` 或结果 Alpha 0 保持透明且不复制隐藏 RGB；运算 `(outputPixels×8+sourcePixels) ≤128,000,000`，每 32 行让出/取消 `REFLECT-9001`，错误 `REFLECT-*`，输出净化 PNG `<base>-reflection.png`；按行线性渐隐区别于 Jimp 统一 `fade`；不是简单垂直翻转或投影；无 Jimp/CDN/运行时依赖；只计这一款工具/一项功能（累计 72/100 新增工具、74/100 清单功能）。


### 检测与专业用途（14 项）

#### 87. 两图像素差异热图（`image-diff`）

- **来源/去重**：seed 91
- **开源上游与入口**：
  - [mapbox/pixelmatch](https://github.com/mapbox/pixelmatch) — ISC — tag `v7.1.1` / commit `973afc76ad1f609261a6b3b503d341e9ed9056e4`；包：pixelmatch@7.1.1；入口：`pixelmatch(img1, img2, diffOutput, width, height, { threshold, includeAA, diffMask, diffColor, alpha })`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（接收 RGBA typed array）；WASM：否
- **与现有站点差异**：无；站点没有对比/回归工具。
- **复杂度**：低　**隐私/资源风险**：低：两图尺寸不一致时明确报错或提供补齐策略；大图像素数上限；本地处理。
- **优先级**：P0　**建议批次**：B1

#### 88. 结构相似度 SSIM 评分（`ssim`）

- **来源/去重**：seed 92
- **开源上游与入口**：
  - [obartra/ssim](https://github.com/obartra/ssim) — MIT — tag `v5.0.1` / commit `cd8c8b5c1f6f8ea81d2d214aab217609eb62f0ba`；包：ssim.js@5.0.1；入口：`ssim(image1, image2, { ssim: "gaussian" | "weber", windowSize, map: true, downsample: false | "wang" | "original" | "fast", rgb2grayVersion: "original" | "integer" | "matlab", k1, k2, bitDepth, maxSize }) -> { mssim, ssim_map?: { width, height, data }, performance }`（仅 `map: true` 返回 `ssim_map`；v5.0.1 已移除旧 `fast`/`original`/`bezkrovny` 选项，原清单 `ssim:"weber"|"fast"` 与 `ssimMap` 不准确）
- **浏览器 / Worker / WASM**：浏览器/Worker：是（dist/ssim.web.js）；WASM：否
- **与现有站点差异**：无。
- **复杂度**：中　**隐私/资源风险**：低：尺寸需一致；大图先按选项 downscale；数值仅作参考不替代人眼。
- **优先级**：P1　**建议批次**：B3
- **交付状态**：**已交付（B28，2026-12-31）** — `/tools/ssim`，`window.memejpgSsim.v1`；固定上游参考 `obartra/ssim` **MIT** `v5.0.1` / `cd8c8b5c1f6f8ea81d2d214aab217609eb62f0ba`（`ssim.js@5.0.1`）实际 API `ssim(image1,image2,{ssim:"gaussian"|"weber",windowSize,map:true,downsample,rgb2grayVersion,k1,k2,bitDepth,maxSize})` 返回 `{mssim,ssim_map?,performance}`，仅 `map:true` 返回 `ssim_map`，v5 已移除旧 `fast/original/bezkrovny` 选项，清单原 `ssim:"weber"|"fast"` 与 `ssimMap` 不准确；仅语义参考、无运行时依赖；独立实现严格两张等尺寸图 A→B，按不透明背景合成 `comp=round((C*alpha+bg*(255-alpha))/255)`（`alpha=0` 用背景且不读隐藏 RGB）、rounded Rec.709 亮度、均匀奇数窗口 3–15（默认 7）与 reflect-101 边界（含小于窗口的小图）、总体均值/方差/协方差及 `C1=6.5025,C2=58.5225` 的钳制 SSIM；输出同尺寸完整浮点图/算术均值/min/max、可视化不透明灰度 PNG（`clamp(round((ssim+1)*127.5),0,255)`）和完整浮点映射 JSON；限制单图 64 MiB / 4096 px / 1,000,000 像素 / 200,000,000 运算，尺寸不符 `SSIM-1005`、数量不符 `SSIM-1006`，让出/取消 `SSIM-9001`；明确不是像素差异图、不保证视觉质量；只计这一款工具/一项功能（累计 63/100 新增工具、65/100 清单功能）。

#### 89. 相似图片感知哈希分组（`phash-group`）

- **来源/去重**：seed 93
- **开源上游与入口**：
  - [LinusU/blockhash-core](https://github.com/LinusU/blockhash-core) — MIT — tag `v0.1.0` / commit `c8c32ee9a91c22473b4ac3dec669aa00642224b5`；包：blockhash-core@0.1.0；入口：`bmvbhash(data, bits)` / `bmvbhashEven(data, bits)`（`bits` 为网格边长 N → N² 位；README 示例 `bmvbhash(imageData,16)` 返回 64 位十六进制；分组不在该 core 包内）
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：现有 Image Renamer 只重命名，不去重/分组。
- **复杂度**：中　**隐私/资源风险**：低：批量数量上限；哈希距离阈值说明“近似相似非相同”。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B29，2026-12-31）** — `/tools/phash-group`，`window.memejpgPhashGroup.v1`；固定上游参考 `LinusU/blockhash-core` **MIT** `v0.1.0` / `c8c32ee9a91c22473b4ac3dec669aa00642224b5`（`blockhash-core@0.1.0`）实际导出 `bmvbhash(data,bits)` / `bmvbhashEven(data,bits)`，`bits` 为网格边长（N² 位，16 返回 64 位十六进制）并采用精确非重叠块；原清单 `bmvbhash(imageData,bits) + 按汉明距离分组` 对哈希入口准确，分组为本站独立扩展；独立实现块均值感知哈希：白底合成（`alpha=0` 忽略隐藏 RGB）、浮点 Rec.709 亮度、`bits`∈{4,8,12,16}（默认 8）、行优先 floor 边界非空 N×N 块、块均值 ≥ 全体中位数（偶数取中间两值平均）记 1、小写 N² 位十六进制；Hamming 距离单链连通分组（阈值 0..N² 默认 8，组按首次选入顺序编号）；可解释 JSON 含全部 pair 距离、组内阈值边、diameter、`isChain` 与具体 `chainExample` 路径，明确声明近似而非字节一致、可能误判或链式连接、绝不修改或删除文件；限制 1–20 文件 / 每文件 64 MiB / 总 300 MiB / 4096 px / 每图 4,000,000 像素 / 总 40,000,000 像素 / 800,000,000 运算；错误 `PHASH-*`，让出/取消 `PHASH-9001`；无 blockhash-core 运行时依赖；只计这一款工具/一项功能（累计 66/100 新增工具、68/100 清单功能）。

#### 90. 扫描件局部自适应二值化（`adaptive-threshold`）

- **来源/去重**：seed 94
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.adaptiveThreshold(src, dst, maxValue, adaptiveMethod, thresholdType, blockSize, C)` 搭配 `cv.ADAPTIVE_THRESH_GAUSSIAN_C` / `cv.THRESH_BINARY`（OpenCV 要求 `blockSize` 为 >1 的奇数、`C` 为 double，默认 replicate 边界；本工具使用整数偏移校验、白底透明语义与复杂度上限）
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：无专门扫描件二值化；Color Tone 预设不适用文档。
- **复杂度**：中　**隐私/资源风险**：中：块大小/常数校验；大图在 Worker；WASM 自托管。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B32，2027-01-01）** — `/tools/adaptive-threshold`，`window.memejpgAdaptiveThreshold.v1`；固定上游参考 `TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（`@techstark/opencv-js@5.0.0-release.1`，OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`）实际 `cv.adaptiveThreshold(gray, dst, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, blockSize, C)`；独立纯 TS 实现：`blockSize` 奇数整数 3–31（默认 11）、`offset` 整数 −20..20（默认 2），偶数/越界/非整数失败 `ADAPTIVE-1001`；直通 RGBA 逐通道合成不透明白底（`alpha=0` 按白 255 且不读隐藏 RGB）后取 `round(Rec.709)` 灰度；`sigma=0.3×((blockSize−1)×0.5−1)+0.8`，归一化可分离高斯核先横后纵并复制边界，`threshold=localMean−offset`，按 OpenCV `THRESH_BINARY` 规则 `gray>threshold ? 255 : 0`（严格大于）输出不透明 0/255 黑白 PNG（Alpha 恒 255）；同时报告全局 Otsu 阈值、Otsu 黑像素数、与全局 Otsu 不同像素数及 `differentFromOtsu`，证明光照不均时与全局 Otsu 实质不同；限制 4096 px 边 / 4,000,000 px / 运算 `width×height×(2×blockSize+6) ≤128,000,000`，每 16 行让出/取消 `ADAPTIVE-9001`，错误 `ADAPTIVE-*`，输出净化 PNG `<base>-adaptive-threshold.png`；区别于全局手动/Otsu `threshold` 工具；无 OpenCV/WASM/CDN/运行时依赖；只计这一款工具/一项功能（累计 75/100 新增工具、77/100 清单功能）。

#### 91. 图片模板匹配（`template-match`）

- **来源/去重**：seed 95
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.matchTemplate(image, template, result, cv.TM_CCOEFF_NORMED) + cv.minMaxLoc`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：无；专业向（找小图/水印位置）。
- **复杂度**：中　**隐私/资源风险**：中：模板必须小于原图；耗时 O(N²)，需上限/Worker；输出坐标框。
- **优先级**：P2　**建议批次**：B5
- **交付状态**：**已交付（B27，2026-12-31）** — `/tools/template-match`，`window.memejpgTemplateMatch.v1`；固定上游参考 `TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（包 `@techstark/opencv-js@5.0.0-release.1`；对应 OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`）的 `matchTemplate(..., TM_CCOEFF_NORMED) + minMaxLoc` 仅作语义参考；独立同尺度灰度归一化互相关（NCC）实现，无 OpenCV/WASM/CDN/运行时依赖，不声称 AI 识别/目标检测/尺度或旋转不变；模板按搜索图后顺序输入，限制大图 ≤4096 px / 4,000,000 像素、模板 ≤4096 px / 1,000,000 像素且不超出大图、窗口 ≤1,000,000、最坏 `image+template+windows×template ≤100,000,000` 操作并提前拒绝（`MATCH-1004`，模板超界 `MATCH-1009`）；明确模板/图像 `alpha=0` 配对排除、常量零方差/空模板/无有效窗口边界、严格更高分替换与上→下/左→右同分先胜、`threshold` 默认 0.8；配套标记 PNG（命中时框内 2px 不透明红色边框）与 JSON 报告，错误 `MATCH-*`；取消修复：模板预处理每 65,536 个尝试像素、NCC 内循环每 1,000,000 次尝试配对（透明跳过也计数）让出事件循环，每次让出前后检查取消，使单大窗口/同高宽图/97 窗口/退化窗口可在匹配中途抛 `MATCH-9001` 且不产生结果，同时保持精确匹配语义；只计这一款工具/一项功能（累计 60/100 新增工具、62/100 清单功能）。

#### 92. 批量纯色/空白图片检测（`blank-detect`）

- **来源/去重**：new
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`variance(image) / mean(image) / getExtrema(image) 判断纯色或近空白`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无；可用于素材质检。
- **复杂度**：低　**隐私/资源风险**：低：阈值说明；扫描像素数限制。
- **优先级**：P2　**建议批次**：B4

#### 93. 蒙版覆盖率/透明面积统计（`mask-coverage`）

- **来源/去重**：seed 99
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.countNonZero(alphaMask) / (rows * cols) 与 boundingRect`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：无。
- **复杂度**：低　**隐私/资源风险**：低：只读统计；输出百分比与不透明包围盒。
- **优先级**：P2　**建议批次**：B5

#### 94. 图片模糊度检测（失焦筛选）（`blur-detect`）

- **来源/去重**：new
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.Laplacian(gray, dst, cv.CV_64F) + cv.meanStdDev 取方差`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：无；批量筛选废片有用。
- **复杂度**：低　**隐私/资源风险**：低：分数为相对指标，不保证与人眼判断一致；说明局限。
- **优先级**：P2　**建议批次**：B5

#### 95. 图片过曝/欠曝区域检测（`exposure-detect`）

- **来源/去重**：new
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`histogram(image) / getExtrema 统计 0–5 与 250–255 像素占比`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：无。
- **复杂度**：低　**隐私/资源风险**：低：只读分析；阈值可配置。
- **优先级**：P2　**建议批次**：B4

#### 96. 完全相同图片去重（SHA-256）（`sha256-dedupe`）

- **来源/去重**：new
- **开源上游与入口**：
  - [Daninet/hash-wasm](https://github.com/Daninet/hash-wasm) — MIT — tag `v4.13.0` / commit `867bb9764fbff6dc4808a54f40e3249f474678f9`；包：hash-wasm@4.13.0；入口：`createSHA256().update(bytes).digest("hex")`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（WebAssembly）；WASM：是
- **与现有站点差异**：Image Renamer 不基于内容去重；无重复检测工具。
- **复杂度**：低　**隐私/资源风险**：低：只算本地哈希；大文件计算可放 Worker；仅识别字节级相同，不替代感知哈希。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B25，2026-12-30）** — `/tools/sha256-dedupe`，`window.memejpgSha256Dedupe.v1`；独立实现固定 MIT 上游参考 `Daninet/hash-wasm` `v4.13.0` / `867bb9764fbff6dc4808a54f40e3249f474678f9`（仅 SHA-256 语义参考，实际使用原生 WebCrypto，无 hash-wasm 代码/WASM/运行时依赖）；只计这一款工具/这一项功能（累计 54/100 新增工具、56/100 清单功能）。

#### 97. 标尺校准后测量图像距离（`scale-measure`）

- **来源/去重**：seed 100
- **开源上游与入口**：
  - [TechStark/opencv-js](https://github.com/TechStark/opencv-js) — Apache-2.0 — tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；包：@techstark/opencv-js@5.0.0-release.1；入口：`cv.norm(pointA, pointB, cv.NORM_L2) / cv.arcLength 与用户标尺比例换算`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：是
- **与现有站点差异**：无；低频专业工具。
- **复杂度**：中　**隐私/资源风险**：低：结果依赖用户校准精度，需显著免责声明；不做地理定位。
- **优先级**：P2　**建议批次**：B5

#### 98. 图片二维码识别（`qr-decode`）

- **来源/去重**：new（与现有 QR 生成器互补）
- **开源上游与入口**：
  - [cozmo/jsQR](https://github.com/cozmo/jsQR) — Apache-2.0 — 无匹配 tag / commit `49a9633931fb8030ac2fc9cecc121d6e5a19f9a3`；包：jsqr@1.4.0；入口：`jsQR(imageData.data, width, height, { inversionAttempts: "attemptBoth" })`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（纯 JS）；WASM：否
- **与现有站点差异**：现有 QR Generator 子域名只生成不识别；站内无扫码工具。
- **复杂度**：低　**隐私/资源风险**：低：本地解码；大图先降到解码上限；不自动跳转链接。
- **优先级**：P2　**建议批次**：B4

#### 99. 批量损坏/不支持的图片检测（`damaged-detect`）

- **来源/去重**：new
- **开源上游与入口**：
  - [image-js/image-js](https://github.com/image-js/image-js) — MIT — tag `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`；包：image-js@1.7.1；入口：`decode(bytes) / decodePng/decodeJpeg 捕获异常并报告格式与错误`
- **浏览器 / Worker / WASM**：浏览器/Worker：是；WASM：否
- **与现有站点差异**：现有工具逐个报错但不提供批量“可用性体检”清单。
- **复杂度**：低　**隐私/资源风险**：低：只读尝试解码，不上传、不执行；限制文件大小/数量。
- **优先级**：P2　**建议批次**：B4
- **交付状态**：**已交付（B26，2026-12-30）** — `/tools/damaged-detect`，`window.memejpgDamagedDetect.v1`；固定上游参考 `image-js/image-js` **MIT** `v1.7.1` / `21d5baabc4f967f947948329a00983f16cf8a05d` 的 `decode(bytes)` 异常语义，仅语义参考、无代码/运行时依赖；仅对 4096 字节内解析出受限尺寸且基线探针通过的 PNG/JPEG/GIF/WebP/BMP 以安全 MIME Blob 切片实际解码（仅首帧/默认帧，不代表全文件完整/安全），TIFF/ICO/AVIF/HEIF 与未知尺寸/超限头不解码并按 `unsupported`/`uncertain`/`limited` 精确报告；只计这一款工具/一项功能（累计 57/100 新增工具、59/100 清单功能）。

#### 100. 图片 OCR 文字识别（本地）（`ocr`）

- **来源/去重**：new（替换低价值检测种子）
- **开源上游与入口**：
  - [naptha/tesseract.js](https://github.com/naptha/tesseract.js) — Apache-2.0 — tag `v7.0.0` / commit `42eae669e4b3a66429d8516f078912cc747a89df`；包：tesseract.js@7.0.0；入口：`createWorker(lang, oem, { workerPath, corePath, langPath }) + worker.recognize(image) + terminate()`
- **浏览器 / Worker / WASM**：浏览器/Worker：是（Worker + WASM）；WASM：是
- **与现有站点差异**：无 OCR 工具。
- **复杂度**：高　**隐私/资源风险**：高：WASM 与语言模型体积大（eng 约数 MB），必须自托管、禁止回退 CDN；限制图片大小/语言数；需明确本地识别与准确率限制。
- **优先级**：P2　**建议批次**：B5

## 批次规划

- **B1**：1, 2, 3, 24, 87
- **B2**：4, 9, 12, 26, 27, 44
- **B3**：5, 6, 7, 10, 13, 14, 15, 16, 21, 32, 33, 36, 40, 48, 49, 55, 63, 67, 70, 72, 80, 81, 88
- **B4**：8, 11, 17, 18, 19, 22, 23, 25, 28, 29, 30, 34, 35, 37, 38, 39, 41, 42, 43, 45, 46, 47, 50, 51, 52, 54, 56, 57, 58, 61, 62, 64, 65, 66, 68, 69, 71, 73, 74, 78, 82, 83, 84, 86, 89, 90, 92, 95, 96, 98, 99
- **B5**：20, 31, 53, 59, 60, 75, 76, 77, 79, 85, 91, 93, 94, 97, 100

> 首批 B1 仅推进已选定的高价值低风险项；其余批次须在上一批门禁与上线验证通过后再排期。
