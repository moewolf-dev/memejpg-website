# EXIF 隐私清理工具（`/tools/exif-cleaner`）

查看 JPEG 元数据，移除 GPS 或全部 EXIF/IPTC/XMP/注释，并按 EXIF 方向摆正。直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加最多 50 张 JPEG（单张 ≤ 64 MB），逐张查看元数据标签（IFD0 / EXIF / GPS）、GPS 坐标与方向标签
- 「移除 GPS 与位置线索」：重建 EXIF TIFF，去掉 GPS IFD 与缩略图，同时移除 XMP、IPTC 与注释；保留相机 EXIF 与方向标签
- 「移除全部元数据」：无损失地移除 EXIF、XMP、IPTC、注释、缩略图；可选择保留 ICC 色彩配置（默认保留）
- 移除元数据前按 EXIF 方向摆正（仅当方向值不为 1 时触发 Canvas 重编码：JPEG 质量 0.92，有损；随后再次剥离 Canvas 附带的元数据）
- 下载元数据 JSON、清理后的单张 JPEG 或整批 ZIP
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- **本批仅支持 JPEG**。PNG/WebP/HEIC 暂不处理；不支持的文件会给出 `EXIF-1003`。
- GPS 模式在 JPEG 上保留相机 EXIF；因移除了 IFD1 缩略图与 XMP/IPTC/注释，其他元数据不会完整保留。无法解析的 EXIF 在隐私模式下会被丢弃而不是保留。
- 若关闭“按 EXIF 方向摆正”且方向值不为 1，方向标签会随全部元数据一起移除，像素不会自动旋转（界面会显示提示标签）。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。
- 输入上限：64 MB / 张、单边 8192 px、总像素 16,777,216；元数据查看只读取前 1 MB 预览，处理时读取完整文件。

## 使用步骤

1. 添加 JPEG 文件，选择列表中的文件查看元数据与 GPS 状态。
2. 选择“移除全部元数据”或“移除 GPS 与位置线索”，按需设置方向与 ICC 开关。
3. 点击“开始处理”，预览清理结果并下载单张或 ZIP；也可下载元数据 JSON。

## 自动化

页面 API 命名空间：`window.memejpgExifCleaner.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解析、浏览器管线、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/exif-cleaner
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit.spec.ts --project=chromium
```

## 上游参考（见开源清单）

`exifr`（MIT）与 `piexifjs`（MIT）为清单中验证过的上游参考；本工具首版为控制体积使用紧凑的本地 TIFF/IFD 解析器与 JPEG 段清理器实现。
