# 比较两张图片的元数据（`/tools/metadata-compare`）

在本地对比两张图片的元数据字段差异并导出 JSON 报告；GPS 坐标与序列号默认隐藏，只有用户主动开启“显示敏感字段”后才会显示与写入报告。直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加两张 JPEG / PNG / WebP 图片（每张 ≤ 32 MB），逐字段对比：
  - 容器基础字段：格式、文件字节数、宽、高
  - JPEG EXIF（仅 JPEG 解析）：方向、IFD0/EXIF/GPS 标签（Make/Model/Software/DateTimeOriginal/曝光/镜头/序列号等）与是否含 EXIF/GPS/XMP/IPTC/注释/缩略图
  - GPS 坐标（`gps.latitude` / `gps.longitude`）与 GPS 标签
  - 序列号类字段：`BodySerialNumber`、`LensSerialNumber`、`CameraOwnerName`、`ImageUniqueID`
  - ICC 色彩配置（JPEG/PNG/WebP 容器）：是否存在、描述、版本、设备类别、色彩空间、PCS、是否截断
- **默认隐藏敏感字段**：未开启开关时，所有 GPS 与序列号字段的值在界面与导出 JSON 中都是 `[hidden]`，不会出现真实坐标或序列号
- 勾选“显示敏感 GPS/序列号字段”后主动显示（仅影响本次本地处理；默认关闭）
- 页面列出所有不相同的字段（含隐藏字段标记）并下载完整对比 JSON `*-vs-*-metadata.json`
- 全部 8 种界面语言、版本化页面 API / MCP 接口；全程本地读取，无远程读写

## 重要限制

- 仅 JPEG / PNG / WebP；其他格式返回 `META-1003`。必须恰好选择两张图片。
- 每张文件 ≤ 32 MB；嵌入 ICC 配置 ≤ 1 MiB（PNG `iCCP` 解压后同样限长，超限返回 `META-1004`）。
- EXIF/GPS/序列号标签只解析 JPEG；PNG/WebP 仅比较容器基础字段与 ICC 头部，不解析 PNG `eXIf`/文本块或 WebP EXIF 块（对应 EXIF 标志记为 `false`）。
- 仅对比元数据字段，不解码或修改像素，也不会自动移除任何元数据。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 分别在 Image A 与 Image B 选择一张图片。
2. 需要查看 GPS/序列号时，勾选“显示敏感 GPS/序列号字段”。
3. 点击“开始处理”，查看差异表并下载 JSON 报告。

## 上游参考

清单固定版本：`MikeKovarik/exifr` `exifr@7.1.3`（MIT；npm `gitHead` `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c`；GitHub tag `v7.1.3` annotated tag 对象 `facd9b7d100c2a0a0da8f3889fcbbf91987c8cd6`，peeled commit `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c`，与清单/npm 一致，2026-12-26 复核；npm 包内含 `package/LICENSE`，无 NOTICE 文件）。本工具未复制上游代码、未引入运行时依赖；复用 `sub/image-toolkit/core/exif.ts` 本地 TIFF/IFD 解析器与 `core/icc.ts` 本地 ICC 解析器，为独立轻量实现。

## 自动化

页面 API 命名空间：`window.memejpgMetadataCompare.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解析、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/metadata-compare
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b6.spec.ts --project=chromium
```
