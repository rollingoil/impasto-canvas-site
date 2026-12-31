# Impasto Canvas 官网与站外实体当前进度（CURRENT）

> **维护规则**：严格控制在 1 页以内，每次重要任务收工归档前更新。视频制作与渲染动态请直接看 `/Users/jayce/impasto-canvas-social/docs/CURRENT.md`。  
> **最后更新**：2027-01-01

---

## 一、当前已就绪状态
- **官方独立站（41 规范页 + 404 已上线）**：`https://impastocanvas.com`（Cloudflare Worker `impasto-canvas`，Version `f5c94246-a2cc-488d-8265-a19836bc5d21`），含首页、3 系列页、3 行业买家页、Wholesale FAQ（20 问）、**8 篇高意图采购决策指南**（已补齐 HS 9701 关税与落地成本、画廊 MOQ 10 混款选品、室内设计师定制配色与连画改构、沿海酒店防潮防眩光与安全挂钩 4 篇新指南）、免费 60%–75% 墙面尺寸计算工具 + CC-BY-4.0 数据集、24 幅画详情页。`npm run check` 为发布门禁。
- **视频回嵌与 `VideoObject` 闭环**：首页（2 条）、`/trade/hospitality-art/`（`iK8MzyYe9Ho`）与 `/guides/impasto-vs-giclee-gel-overprint/`（`1T1OOujCn7o`）已嵌入隐私增强点击加载 YouTube façade（本地 1280×720 WebP 封面、初始零 `<iframe>` 零第三方 Cookie）及规范 `VideoObject` JSON-LD。
- **301 收口与强推收录**：基于 Cloudflare Workers Observability 7 天实测 404 日志，已确认绝大部分 404 为 WordPress/env 扫描器探针（保持真 404），并将观察到的 2019–2020 老站有效路径（`/category/paintings/*`、`/cityscape/*`、`/greenery/`、`/sunny-day`、`/coming-back-home/`、`/boat/`、`/contact`、`/shop/` 等）及 `http://www.` 统一收口为单跳 301（Cloudflare Dynamic Redirect 守护静态资源与 `/api/*` + Worker 处理 HTML 规范化）。最新全站 41 页已一次性推送 IndexNow 双端点与 Bing Webmaster API `SubmitUrlBatch`（均 HTTP 200，Bing 剩余月额度 `59/100`）。
- **GSC / GA4 基线（2026-12-31 实测）**：GSC `sc-domain:impastocanvas.com` 已收录 9 页（含首页、3 系列、3 行业页、FAQ、1 作品页），已出现首批美国自然展示（21 次展示 / 1 次点击），无安全/人工处罚，23 个作品页处于「已发现未索引」；GA4 `G-KQSNT5VCWV` 近 28 天 58 名访客（美国 37 人）、70 浏览，Facebook 与外链目录已开始产生真实互动与 `sku_copy`/`file_download` 事件。
- **站外实体与外链台账（5 个已 `LIVE`）**：`docs/offsite-links-ledger.csv` 已同步——`hospitalitydesignmarketplace.com`（Dot 提交）、YouTube（`@ImpastoCanvas`，4 条公开视频）、Pinterest Business（`/impastocanvas/`，已认领域名，4 画板 27 Pin）、Facebook Business Page（`/impastocanvas/`，4 贴）、Behance（`/impastocanvas`，3 组作品集覆盖全套 24 幅画）均已 `LIVE`；4 大官方社媒/作品集实体已写入 `Organization.sameAs`。

## 二、仅剩外部阻塞与下一步待办
1. **东莞画室真机实拍（待提供 S01–S10 手机素材）**：素材落盘 `/Users/jayce/impasto-canvas-social/assets/studio/` 后，制作首条工艺证明实拍成片并同步升级官网 `VideoObject` 工艺视频。
2. **Instagram 官方号（`SUBMITTED` 审核中，切勿重复建号）**：待平台验证通过后，立即启用 scratch 目录已备好的 4 条首批物料（1 条 Reel + 3 组无裁切多图）发布并补入 `sameAs`。
3. **LinkedIn 公司页（黄榜防封规则）**：个人号先在固定网络手动累积 10–15 位真实行业好友，再建公司页并补入 `sameAs`。
4. **站外设计/酒店目录外链（`dot`）**：按 `docs/dot-social-and-backlink-sop.md` 推进 Houzz、Archiproducts 并补齐 `hospitalitydesignmarketplace.com` 精确 `live_url`。

## 三、跨会话勿忘硬要求
- 公开邮箱唯一使用 `trade@impastocanvas.com`，绝不暴露内部转发邮箱或混入喷墨信息；严禁将大体积音视频资产提交进本官网 Git 仓库。
