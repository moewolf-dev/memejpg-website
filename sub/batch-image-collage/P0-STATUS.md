# P0 交付状态

> 结论：**P0 全部可执行项已完成，并已上线验证。** 没有需要人工执行的待办。
> 最后更新：2026-12-02（首次部署后）

## 数字摘要（均为本仓库实际输出）

| 指标 | 数值 |
| --- | --- |
| 提交 | 91（含本轮文档修正） |
| 单元 / 组件测试 | 789 |
| E2E | 四 project：chromium 106 / preview 8 / firefox 105 / webkit 104，合计 323 passed、5 skipped、0 failed |
| 视觉基线 | 141 张（chromium / firefox / webkit 各 47，按 project 隔离） |
| i18n | 8 语言 × 134 键 |
| 体积（gzip） | main 157.3 kB / collage 72.2 kB / total 263.9 kB |
| 4096² 端到端 | Chromium 464ms / Firefox 265ms / WebKit 435ms |
| 100 文件长跑 | 上传 173ms、端到端 565ms、堆 42.6MB |
| 连续三次生成 | 堆 24.8MB → 24.8MB → 24.8MB |

## 线上状态（已部署）

| 检查 | 结果 |
| --- | --- |
| 工具页 / 标题 / canonical / 结构化数据 | 通过 |
| `/sw.js`（JS + `no-store`）/ sitemap / SPA 回退 | 通过 |
| 真实生成（Chromium 访问生产） | 1080×1080，下载入口出现，0 控制台错误 |
| 离线（断网刷新 + 生成） | 成功，缓存 `memejpg-collage-v4`（40 条） |

复现：`npm run check:live -- https://memejpg.com --require-tool --rendered`
细节见 [`DEPLOY-STATE.md`](./DEPLOY-STATE.md)。

## 阶段完成情况

| 阶段 | 状态 |
| --- | --- |
| A 产品定义与技术验证 | 完成（含托管上限数值与来源） |
| B 官网集成 | 完成（路由、SEO、sitemap、发布开关、消息协议） |
| C 输入 | 完成（分类、排序、缩略图、降级、格式矩阵） |
| D 布局与渲染 | P0 15 种完成；11–30 属 P1 |
| E 样式与尺寸 | 完成（百分比、安全区、边框阴影、色彩管理、上限表） |
| F 预览与调度 | 完成（实时预览、取消/暂停、卡死告警、诊断、恢复、分享链接） |
| G 导出与离线 | 完成（ZIP、目录写入、Web Share、SW 与缓存上限、零外传） |
| J1/J3 自动化接口 | 完成（`window.memejpgBatchCollage.v1` + `MCP.md`） |
| K 测试基线 | 完成（789 单测、四 project E2E、141 基线、四类门禁） |
| O 部署加固 | 线上核对与真实生成为自动化并通过；4 项控制台类核对按用户决定接受现状（见下） |

## 未验证但已接受（用户决定不进入控制台）

| 项 | 说明 |
| --- | --- |
| O-04 博客 Node 版本 | 未核对；出问题表现为该侧构建报错 |
| O-05 控制台变量名 | 未核对；变量缺失时值为 `undefined`，`VITE_COLLAGE_ENABLED` 默认开启，不会静默下线 |
| O-06 构建缓存开关 | 未对比冷/热；本地基线已记录 |
| O-07 监视路径 | 未收窄（可选项，无功能影响） |
| O-09 回滚演练 | 未执行；需要回滚时按 `RELEASE.md` 流程，回滚后用 `check-live` 复核 |

这些**不是"已完成"**，而是明确接受的未验证项；若出故障先查这一节。

## 范围外（不在本次交付）

- 11–30 号扩展布局、动画输出（GIF/APNG/WebP）、`PlaywrightAdapter` → P1
- 博客仓库、博客配置、博客部署：**本项目不改动**（D-32）

## 文档索引

| 文件 | 内容 |
| --- | --- |
| [`README.md`](./README.md) | 功能、实现要点、目录、命令 |
| [`DELIVERY.md`](./DELIVERY.md) | 交付范围、验证命令、环境变量、遗留项 |
| [`DEPLOY-STATE.md`](./DEPLOY-STATE.md) | 生产状态、线上验证结果、A-18a 关闭说明 |
| [`MANUAL-CHECKS.md`](./MANUAL-CHECKS.md) | 原人工项的去向（已被自动化或按决定接受） |
| [`SECURITY.md`](./SECURITY.md) | 威胁模型与缓解 |
| [`AUDIT.md`](./AUDIT.md) | 阶段 A 逐条证据 |
| [`MCP.md`](./MCP.md) | 自动化接口契约 |
| [`i18n/GLOSSARY.md`](./i18n/GLOSSARY.md) | 8 语言术语表 |
