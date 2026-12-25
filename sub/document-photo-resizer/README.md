# 证件照尺寸处理工具（`/tools/document-photo-resizer`）

把任意浏览器可读取的照片导出为证件照、护照、签证、冲印等常用尺寸。与批量图片拼接器一样，它直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 1 寸、小 1 寸、2 寸、小 2 寸、大 2 寸、3 寸，以及中国身份证、驾驶证、社保卡、中国护照
- ICAO 35×45 mm、美国护照/签证 2×2 英寸、加拿大护照 50×70 mm
- 2.5 寸、3 寸冲印尺寸，以及 55×84 mm 的 3 寸证件照
- 自定义毫米宽高与 72–1200 DPI；像素按 `毫米 ÷ 25.4 × DPI` 计算
- 批量选择最多 200 张照片或整个文件夹，逐张处理并下载，或打包 ZIP
- PNG / JPEG 输出；JPEG 质量可调；PNG 可保留透明背景
- 两种适配方式：裁剪填满（cover）或保留全图并补背景（contain）
- 8 种界面语言，页面 API / MCP 调用

## 使用步骤

1. 添加一张或多张照片，或选择文件夹。
2. 选择尺寸；需要特殊规格时点「自定义尺寸」并填写毫米数。
3. 确认 DPI、背景、裁剪方式和导出格式。
4. 点击「处理」，预览并下载单张或 ZIP。

## 重要限制

- 只控制尺寸、裁剪和背景；头部比例、表情、光线、服装等合规要求由签发机构决定。
- 不保证签证/护照审核通过，提交前务必核对签发机构的最新照片规定。
- 输出上限为单边 4096 px、总像素 16,777,216。
- GIF/APNG 取首帧；不支持在浏览器中无法解码的 HEIC/TIFF 等格式。
- 全部在本地浏览器处理，不上传照片，不需要登录。

## 自动化

页面 API 命名空间：`window.memejpgDocumentPhoto.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享渲染、几何与配置逻辑位于 [`../image-fit-tools/`](../image-fit-tools/README.md)。

```bash
npx vitest run sub/image-fit-tools sub/document-photo-resizer
npx playwright test tests/e2e/functional/image-fit-tools.spec.ts --project=chromium
```
