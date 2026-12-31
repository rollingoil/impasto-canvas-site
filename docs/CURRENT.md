# Impasto Canvas 官网与站外实体当前进度（CURRENT）

> **维护规则**：严格控制在 1 页以内，每次重要任务收工归档前更新。视频制作与渲染动态请直接看 `/Users/jayce/impasto-canvas-social/docs/CURRENT.md`。  
> **最后更新**：2027-01-01

---

## 一、当前已就绪状态
- **官方独立站**：`https://impastocanvas.com` 已上线（Cloudflare Worker `impasto-canvas`，37 个规范页 + 404），含多页 B2B 架构、24 幅画详情页、免费墙面尺寸换算工具、CC-BY-4.0 数据集、Turnstile + Cloudflare Email Sending + KV 留底；`npm run check` 为发布门禁。
- **油画视频生产已解耦独立**：原 `video-demo/` 资产与模板已独立迁移至 `/Users/jayce/impasto-canvas-social/` 并通过双画幅隔离重渲验收（0 FAIL），旧冷备目录已清理，本仓恢复轻量纯净官网结构。
- **站外实体与外链台账（5 个已 `LIVE`）**：`docs/offsite-links-ledger.csv` 已同步——`hospitalitydesignmarketplace.com`（Dot 提交）、YouTube（`@ImpastoCanvas`，4 条公开视频）、Pinterest Business（`/impastocanvas/`，域名已通过 `p:domain_verify` 认领，4 画板 27 Pin）、Facebook Business Page（`/impastocanvas/`，4 条 B2B 图文贴）、Behance（`/impastocanvas`，3 组系列作品集覆盖全套 24 幅画）均已 `LIVE`；四大官方社媒/作品集实体已写入 `content/business.json -> sameAs`。Instagram 为 `SUBMITTED`（验证审核中，切勿重复建号），LinkedIn / Houzz / Archiproducts 为 `TODO`。

## 二、下一步待办（按优先级）
1. **配合东莞画室实拍补齐与工艺视频回嵌**：待 `/Users/jayce/impasto-canvas-social/` 按 `docs/studio_shotlist.md` 补齐 S01–S10 实拍并发布工艺证明片后，在官网对应页面按需嵌入已公开 YouTube 工艺视频 `VideoObject`。
2. **补齐剩余官方实体（`jayce_main`）**：待 Instagram 验证通过后发布已备好的 4 条首批内容并追加至 `sameAs`；LinkedIn 按黄榜规矩先在固定网络攒 10–15 位真实行业好友再建公司页。
3. **持续推进设计/酒店目录外链（`dot`）**：按 `docs/dot-social-and-backlink-sop.md` 推进 Houzz、Archiproducts 等目录并补齐 `hospitalitydesignmarketplace.com` 精确 `live_url`。

## 三、跨会话勿忘硬要求
- 公开邮箱唯一使用 `trade@impastocanvas.com`，绝不暴露内部转发邮箱或混入喷墨信息。
- 严禁将大体积音视频资产提交进本官网 Git 仓库。
