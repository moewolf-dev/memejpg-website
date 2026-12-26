# ICC 色彩配置查看（`/tools/icc-viewer`）

只读查看 JPEG、PNG、WebP 中嵌入的 ICC 色彩配置并下载 JSON 报告；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 个文件（JPEG / PNG / WebP；单文件 ≤ 32 MB），全程本地读取，不修改图片
- 支持容器：
  - JPEG：读取多段 `APP2` `ICC_PROFILE` 块并按序号拼接（缺段/截断会标记警告）
  - PNG：读取 `iCCP` 块并用浏览器内置 `DecompressionStream('deflate')` 解压（不引入 zlib 运行时依赖）
  - WebP：读取 `RIFF` 中的 `ICCP` 块
- 解析 ICC 头部与标签：版本、设备类别、色彩空间签名、PCS、创建时间、主平台、渲染意图、`desc`/`cprt` 描述、`wtpt` 白点与标签表
- 显示输入格式与是否找到配置；未嵌入 ICC 时明确显示“未找到配置”，不伪造
- 截断配置按可用头部/标签表宽松解析并标记 `truncated: true` 与警告；配置 > 1 MiB 返回 `ICC-1004`
- 下载 `*-icc.json` 只读 JSON 报告；全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- **只读检查**：不导出/修改图片，也不做色彩空间转换。ICC 头部与标签值只描述配置本身，**不推断色域覆盖范围或颜色准确性，不把近似推断当色域保证**。
- PNG `iCCP` 依赖浏览器 `DecompressionStream`；缺失时返回 `ICC-1003`，不会回退到伪造结果。
- 文件上限 32 MB；ICC 配置上限 1 MiB（PNG 解压过程即限长）；不支持 AVIF/HEIF/JPEG XL/BMP/GIF 等容器（返回 `ICC-1003`）。
- 标签表最多读取 1024 项、标签文本按块边界保护；截断/损坏数据返回可解释警告或 `ICC-1003`。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一个 JPEG、PNG 或 WebP 文件。
2. 点击“开始处理”，查看输入格式、ICC 描述/版本/色彩空间/标签等字段。
3. 如需要，点击“下载”导出 `*-icc.json`。

## 上游参考

清单固定版本：`MikeKovarik/exifr` `exifr@7.1.3`（npm `gitHead` `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c`；GitHub tag `v7.1.3` 为 annotated tag，tag 对象 `facd9b7d100c2a0a0da8f3889fcbbf91987c8cd6`，peeled commit `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c` 与清单/npm 一致），MIT。本工具未复制上游代码、未引入运行时依赖；容器提取与 ICC 头部/标签解析为本地独立实现（PNG 使用浏览器内置解压流而非 exifr 的 Node zlib 路径）。

## 自动化

页面 API 命名空间：`window.memejpgIccViewer.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享队列、i18n 与 JSON 下载位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/icc-viewer
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b4.spec.ts --project=chromium
```
