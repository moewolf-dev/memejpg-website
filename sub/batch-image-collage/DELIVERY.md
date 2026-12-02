# 交付说明

> 面向接手的人：这个工具现在是什么状态、怎么验证、还缺什么、下一步做什么。
> **已上线**：`https://memejpg.com/tools/batch-image-collage`（2026-12-02 首次部署并通过线上验证）。
> 最后更新：2026-12-02。

## 交付范围

`/tools/batch-image-collage` 的 P0 功能与测试基线，位于 `sub/batch-image-collage/`，
随主站工程构建（不新增 Page/Worker 项目）。

| 能力 | 状态 |
| --- | --- |
| 30 种布局（4.2 编号 01–30）+ 槽位不变量 + 确定性矩阵 | 完成 |
| 20 个平台预设 + 自定义尺寸（4096px / 16.78 Mpx 上限） | 完成 |
| 百分比间距、安全区、圆角/边框/阴影 | 完成 |
| PNG/JPEG/WebP 输出，批量 30 张，ZIP / 目录写入 / Web Share | 完成 |
| 动图 GIF 导出（透明、循环、帧数/内存/时长上限） | 完成 |
| PlaywrightAdapter + 每动作 Schema + 节流审计 | 完成 |
| 低分辨率实时预览（与导出同一合成器） | 完成 |
| 任务状态机、取消、暂停、卡住告警、诊断复制 | 完成 |
| 分享链接、最近配置恢复、8 语言 | 完成 |
| 离线（Service Worker + 缓存上限） | 完成 |
| 零外传隐私（有拦截用例） | 完成 |
| 页面自动化接口 `window.memejpgBatchCollage.v1` | 完成 |
| 测试基线（1199 单测 / 四 project E2E 461 passed / 231 张视觉基线 / 体积门禁） | 完成 |

## 怎么验证（含期望数字）

```bash
npm run check        # 类型(app+test) + lint + i18n + 1199 单测 + 体积门禁
npm run build && npm run verify:dist   # 产物校验 + 托管上限（179 文件 / 1.28 MB 最大文件）
npm run test:e2e     # 全量 E2E + 分类摘要门禁（productRegressions 必须为 0）
npm run test:visual  # 三端各 77 张基线
```

部署后核对线上（静态 + 浏览器）：

```bash
npm run check:live -- https://<域名> --require-tool --rendered
```

已在生产上执行通过：标题、canonical、结构化数据、`/sw.js` 头、sitemap、SPA 回退全部符合，详见 `DEPLOY-STATE.md`。

单个 project：`npx playwright test --project=chromium`（约 3 分钟）、`--project=chromium-preview`（离线 + 首响）。

> **推送前必须跑 `npm run build`**：它包含 `type-check:test`；只跑 `vue-tsc --build`
> （app 工程）不检查测试文件。真实发生过一次：测试里的类型转换让云端构建失败，两个提交
> 因此 30 分钟没有上线。

**注意**：E2E 必须**串行运行**（`workers: 1`），且不要与另一个 Playwright 进程并发——两者会争用
`test-results/artifacts`，表现为 `browserContext.close: ENOENT` 的假失败。

## 已知限制（P0 承诺边界）

- 不支持导出 SVG（输入 SVG 完整支持）
- 动图只用首帧；动画输出属 P1
- 目录写入依赖 `showDirectoryPicker`，不支持的浏览器回退下载/ZIP
- 大画布不分块渲染：实测 4096² 单次 464ms，分块会引入接缝风险（见计划 D-31）
- 离线需先成功访问并生成一次（首次访问离线不受支持）

## 遗留项与归属

| 项 | 归属 | 说明 |
| --- | --- | --- |
| ~~O-03 双项目构建验证~~ | 已完成 | 真实推送触发 Cloudflare 构建，约 1 分钟上线并通过线上检查 |
| O-04 博客 Node 版本 | 接受现状（用户决定） | 不进控制台；出问题表现为该侧构建报错 |
| O-05 变量名称清单 | 接受现状（用户决定） | 名称已盘点（下节）；缺失时值为 `undefined`，不会静默下线 |
| O-06 构建缓存评估 | 接受现状（用户决定） | 本地基线：`build-only` 2.4s、`build:blog` 1.4s、完整 `build` 13.4s |
| O-07 监视路径收窄 | 接受现状（用户决定，可选项） | 无功能影响 |
| O-09 回滚演练 | 接受现状（用户决定） | 需要回滚时按 `RELEASE.md` 流程，回滚后用 `check-live` 复核 |
| ~~O-10 预览部署验证~~ | 已完成 | `npm run check:live -- https://memejpg.com --require-tool --rendered` 通过 |
| ~~A-18a 博客 canonical~~ | 已关闭（D-32） | 用户决定博客保持现状；本工具自身 canonical 正确且有 E2E 断言 |
| 30 布局 / 动画 / PlaywrightAdapter | P1 | 不在本次交付范围 |

步骤与"如何判定为缺陷"在 [`MANUAL-CHECKS.md`](./MANUAL-CHECKS.md)。

## 环境变量（供 O-05 核对）

| 名称 | 使用方 | 说明 |
| --- | --- | --- |
| `NODE_VERSION` | Pages 控制台 | 期望 24；`package.json` 的 `engines` 为 `>=22 <25` |
| `VITE_COLLAGE_ENABLED` | 构建期 | `false` 时不注册工具路由（B-16 回滚开关） |
| `BLOG_SKIP_INSTALL` | `scripts/build-blog.mjs` | `1`/`true` 跳过博客依赖安装（CI 用） |
| `BLOG_INSTALL` | `scripts/build-blog.mjs` | `1`/`true` 强制安装 |

## 交付物清单

| 文件 | 内容 |
| --- | --- |
| `README.md` | 功能、实现要点、目录、命令 |
| `P0-STATUS.md` | 各阶段完成情况、线上结果、接受现状的未验证项 |
| `MANUAL-CHECKS.md` | 原人工项的去向（已被自动化或按决定接受） |
| `SECURITY.md` | 威胁模型与缓解 |
| `AUDIT.md` | 阶段 A 逐条证据（能力、性能、素材、托管上限） |
| `DEPLOY-STATE.md` | 生产状态与线上验证结果（已部署） |
| `MCP.md` | 自动化接口契约 |
| `i18n/GLOSSARY.md` | 8 语言术语表 |
| `../../RELEASE.md` | 构建、部署、回滚、视觉基线、无网络约定 |
