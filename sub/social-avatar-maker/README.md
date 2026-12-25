# 社交平台头像尺寸处理工具（`/tools/social-avatar-maker`）

把任意图片导出为社交平台所需的正方形头像。直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 22 个常见平台头像上传尺寸：Instagram、Instagram HD、Facebook、X、LinkedIn、YouTube、TikTok、WhatsApp、Telegram、Discord、Pinterest、Reddit、Snapchat、Threads、微信、微博、抖音、哔哩哔哩、GitHub、Twitch、Bluesky、Spotify
- 自定义正方形边长（1–4096 px）
- 批量选择最多 200 张图片，逐张处理并下载，或打包 ZIP
- PNG / JPEG 输出；JPEG 质量可调；PNG 支持透明背景
- 裁剪填满（cover）或保留全图并补背景（contain）
- 8 种界面语言，页面 API / MCP 调用

## 使用步骤

1. 添加一张或多张图片，或选择文件夹。
2. 选择平台，或选择「自定义尺寸」。
3. 选择裁剪方式、背景颜色和 PNG/JPEG。
4. 点击「处理」，预览并下载单张或 ZIP。

## 重要限制

- 平台只要求正方形上传源图，展示时可能再裁成圆形；本工具输出居中的正方形。
- 预设是常见上传尺寸，不保证未来平台规则不变；可在界面或 API 中自定义。
- 输出上限为单边 4096 px、总像素 16,777,216。
- GIF/APNG 取首帧；不支持在浏览器中无法解码的 HEIC/TIFF 等格式。
- 全部在本地浏览器处理，不上传照片，不需要登录。

## 自动化

页面 API 命名空间：`window.memejpgSocialAvatar.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享渲染、几何与配置逻辑位于 [`../image-fit-tools/`](../image-fit-tools/README.md)。

```bash
npx vitest run sub/image-fit-tools sub/social-avatar-maker
npx playwright test tests/e2e/functional/image-fit-tools.spec.ts --project=chromium
```
