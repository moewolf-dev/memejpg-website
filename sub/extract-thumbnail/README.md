# 提取 EXIF 内嵌缩略图（`/tools/extract-thumbnail`）

只读取 JPEG 原始 EXIF IFD1 中内嵌的缩略图字节，不重新编码，也绝不从整张图片生成替代缩略图；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 张 JPEG（≤ 32 MB），读取 EXIF IFD1 的 `JPEGInterchangeFormat`（0x0201）与 `JPEGInterchangeFormatLength`（0x0202）
- 校验缩略图确实是 JPEG（SOI + SOF 尺寸），按原始字节原样导出 `*-thumbnail.jpg`（不重编码、不改尺寸）
- 当没有可提取的缩略图时，明确显示原因并导出 `*-thumbnail-report.json`，**绝不生成替代图片**：
  - `no-exif`：JPEG 中没有 EXIF APP1 段
  - `invalid-exif`：EXIF TIFF/IFD 结构损坏
  - `no-thumbnail`：没有 IFD1 偏移或缺少 0x0201/0x0202 条目
  - `truncated-thumbnail`：声明长度超过可用字节（报告包含 `declaredLength`、`availableLength`、`offset`）
  - `invalid-thumbnail`：指向的字节不是可识别的 JPEG
  - `too-large`：缩略图超过 1 MiB 上限（`THUMB-1004`）
- 下载单张缩略图或 JSON 报告；全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- **仅 JPEG**；PNG/WebP/HEIC 等返回 `THUMB-1003`（界面选择器也会拒绝非 JPEG）。
- **只提取原始内嵌缩略图**：如果 JPEG 没有 EXIF 缩略图，不会缩放大图来伪造结果。
- 限额：输入文件 ≤ 32 MB；内嵌缩略图 ≤ 1 MiB（`THUMB-1004`）。
- 单文件处理；每次选择新文件会替换当前输入。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张 JPEG 文件。
2. 点击“开始处理”，查看提取到的缩略图预览与尺寸；若不存在缩略图则显示具体原因。
3. 点击“下载”导出 `*-thumbnail.jpg` 或 `*-thumbnail-report.json`。

## 上游参考

清单固定版本：`MikeKovarik/exifr` `exifr@7.1.3`（MIT；npm `gitHead` `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c`；GitHub tag `v7.1.3` 为 annotated tag，tag 对象 `facd9b7d100c2a0a0da8f3889fcbbf91987c8cd6`，peeled commit `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c`，与清单/npm 一致）。本工具未复制上游代码、未引入运行时依赖；`extractExifThumbnail()` 复用 `sub/image-toolkit/core/exif.ts` 的本地 TIFF/IFD 解析器与 JPEG 段扫描器，为独立轻量实现。

## 自动化

页面 API 命名空间：`window.memejpgExtractThumbnail.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享 EXIF 解析、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/extract-thumbnail
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b5.spec.ts --project=chromium
```
