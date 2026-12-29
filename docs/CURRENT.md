# Impasto Canvas 官网与站外实体当前进度（CURRENT）

> **维护规则**：严格控制在 1 页以内，每次重要任务收工归档前更新。视频制作与渲染动态请直接看 `/Users/jayce/impasto-canvas-social/docs/CURRENT.md`。  
> **最后更新**：2026-12-29

---

## 一、当前已就绪状态
- **官方独立站**：`https://impastocanvas.com` 已上线（Cloudflare Worker `impasto-canvas`，37 个规范页 + 404），含多页 B2B 架构、24 幅画详情页、免费墙面尺寸换算工具、CC-BY-4.0 数据集、Turnstile + Cloudflare Email Sending + KV 留底；`npm run check` 为发布门禁。
- **油画视频生产已解耦独立**：原 `video-demo/` 资产与模板已独立迁移至 `/Users/jayce/impasto-canvas-social/` 并通过双画幅隔离重渲验收（0 FAIL）；旧 `video-demo/` 暂保留为本机只读冷备（已在 `.gitignore` 中排除）。
- **站外实体与外链台账**：`docs/offsite-links-ledger.csv` 已建档，`hospitalitydesignmarketplace.com` 已 `LIVE`（Dot 提交），YouTube / Pinterest / Facebook / Instagram / LinkedIn / Behance 处于首批待上线状态。

## 二、下一步待办（按优先级）
1. **YouTube 品牌频道上线**：上传 `/Users/jayce/impasto-canvas-social/renders/` 已验收的横/竖版成片，上线后回写 `docs/offsite-links-ledger.csv`。
2. **站外矩阵回写 `sameAs`**：待 YouTube + Pinterest + Facebook/Instagram 中至少 3 个主页上线且各发 ≥3 条真实内容后，集中回写 `content/business.json -> sameAs` 并全站部署。
3. **配合油画实拍补齐**：东莞画室按 `/Users/jayce/impasto-canvas-social/docs/studio_shotlist.md` 补齐实拍后，在官网对应页面按需嵌入已公开的 YouTube 工艺视频 `VideoObject`。

## 三、跨会话勿忘硬要求
- 公开邮箱唯一使用 `trade@impastocanvas.com`，绝不暴露内部转发邮箱或混入喷墨信息。
- 严禁将大体积音视频资产提交进本官网 Git 仓库。
