# Impasto Canvas 站外视觉实体、社媒与外链防重协作 SOP

> **适用范围**：仅限油画独立站 `https://impastocanvas.com`（`impasto-canvas-site` 仓库专属），严禁混入其他项目/品类的品牌、邮箱或链接。  
> **共享防重台账**：[offsite-links-ledger.csv](./offsite-links-ledger.csv)（每次提交前必查，提交后必回写）。

---

## 一、全平台统一品牌名片（NAP 绝对一致）

所有社媒主页、视觉作品集与设计目录必须使用以下完全一致的公开实体信息：

- **Brand Name**：`Impasto Canvas`
- **Website**：`https://impastocanvas.com/`
- **Public Trade Email（唯一对外邮箱）**：`trade@impastocanvas.com`
- **WhatsApp Direct**：`+86 13652667352`
- **Studio Location**：`Shilong Town, Dongguan, Guangdong, China`
- **Target Markets**：`United States, Canada, United Kingdom, Australia, Germany, France, Netherlands`
- **Core Trade Facts（严禁夸大或虚标）**：
  - 100% hand-painted heavy-body oil & acrylic impasto on primed canvas by human painters (no digital giclée base, no machine gel overprint)
  - Wholesale MOQ: 10 pieces assorted across designs & sizes
  - Paid Evaluation Samples: 1–2 pieces at sample cost + air courier freight (no free samples)
  - 14 standard trade sizes (8×10" up to 36×54" & 60×30") + custom dimensions, diptychs, palette adaptations
  - Standard delivery: gallery-wrapped canvas on kiln-dried solid wood stretcher bars, painted edges, hanging hardware mounted (outer matte black / champagne / natural oak float frames quoted separately; rolled canvas in protective tubes available for frame shops except deep 3D reliefs `PA-F04` & `PA-A08`)
  - Production: ~4–5 canvases per painter per day (team scales by order volume), typically 15–25 days confirmed in writing before deposit, FOB Shenzhen / Shanghai, natural daylight QC photos before export packing
  - Pricing: Strictly B2B private FOB price sheets (never publish wholesale prices publicly)

### 绝对红线
1. **严禁暴露内部邮箱**：任何站外资料、视频简介、目录表格绝不允许填写个人收件邮箱或系统表单发件地址，全网对外统一且只使用唯一公开外贸邮箱 `trade@impastocanvas.com`。
2. **严禁伪造本地地址**：在 Houzz、欧美设计目录入驻时如实写清东莞画室直供与出口服务范围，绝不虚构海外街道地址。
3. **严禁错配频道与垃圾外链**：不做 GitHub / Zenodo / Dev.to / Kaggle 等工业技术站；严禁购买“500 目录打包提交”或付费外链包；如遇 Crunchbase / Kompass / EC21 出口 IP 403，直接标 `BLOCKED_IP` 跳过，绝不绕过验证码或强冲风控。

---

## 二、主控与 Dot 的防撞车分工规则

1. **赛道错开**：
   - **主控 / 老板（`jayce_main`）**：负责高权重视觉与社媒官方实体（YouTube、Pinterest Business、Facebook 公共主页、Instagram 商业号、LinkedIn 公司主页、Behance），以及首批账号上线并发布 ≥3–5 条真实内容后回写官网 `Organization.sameAs`。
   - **Dot（`dot`）**：负责每周稳推 **3–8 个**正规免费酒店 FF&E / 室内设计 / 画廊 / 艺术批发垂直目录（如 Houzz、Archiproducts、Hospitality Design 类目录、区域室内设计供应商黄页）。
2. **提交前必查 CSV**：凡 [offsite-links-ledger.csv](./offsite-links-ledger.csv) 中已标为 `LIVE`、`SUBMITTED`、`BLOCKED_IP`、`SUSPENDED_AUTO_REVIEW` 的域名一律跳过；提交完成或审核通过后立即回写 `status`、`live_url`、`target_site_urls` 与 `last_updated`。
3. **外链目标分配（60% 首页 + 40% 高意图深链）**：
   - **首页（~60%）**：`https://impastocanvas.com/`
   - **高意图落地页 & 免费参考工具（~40%，按平台属性优先匹配）**：
     - 酒店 / 商装 FF&E 目录：`https://impastocanvas.com/trade/hospitality-art/`、`https://impastocanvas.com/guides/hotel-wall-art-sizing-ffe-guide/`
     - 室内设计师 / 软装平台：`https://impastocanvas.com/trade/interior-designers/`、`https://impastocanvas.com/tools/wall-art-sizing-packing-reference/`
     - 画廊 / 相框店目录：`https://impastocanvas.com/trade/galleries-frame-shops/`、`https://impastocanvas.com/guides/stretched-canvas-vs-rolled-tube-shipping/`
     - 工艺科普 / 避坑引用：`https://impastocanvas.com/guides/impasto-vs-giclee-gel-overprint/`、`https://impastocanvas.com/guides/wholesale-batch-qc-color-consistency/`、`https://impastocanvas.com/wholesale-faq/`
     - Pinterest 单品 Pin：直链对应 `https://impastocanvas.com/artworks/pa-xxx-.../`
4. **UTM 统一口径（便于 GA4 与询盘邮件自动归因）**：
   - 社媒主页固定简介优先使用干净规范 URL（不挂杂参，最利 SEO 权重传递）；
   - 如 Dot 提交外链目录需统计来源，统一使用 `utm_source=<domain>&utm_medium=dot_backlink&utm_campaign=impasto_offsite`（与现有 GA4 及 `app.js` 会话归因兼容）。

---

## 三、首批视觉实体起号文案包（可直接复制）

### 1. 通用英文品牌简介（Short / Full）
- **Short Bio（≤160 字符，适合 IG / Pinterest / YouTube 短句）**：  
  `Family-run painting studio in Dongguan, China supplying hand-painted heavy-impasto oil & acrylic canvases to galleries, designers & hotels. MOQ 10 · Trade Only.`
- **Full Bio（适合 YouTube About / Facebook / Behance / 目录档案）**：  
  `Impasto Canvas is a family-run hand-painting studio in Shilong Town, Dongguan, Guangdong, China. Backed by veteran painters, we supply 100% hand-painted heavy-body oil and acrylic impasto canvases—sculpted with steel palette knives and bristle brushes, never digital giclée prints—to art galleries, custom frame shops, interior designers, and hotel FF&E buyers across North America, Europe, and Australia. Wholesale MOQ starts at 10 assorted pieces across 14 standard sizes plus custom dimensions, with 1–2 paid evaluation samples, natural daylight QC sign-off, and FOB Shenzhen / Shanghai shipping.`

### 2. 各平台落地动作要点
- **YouTube 品牌频道（Priority 1）**：
  - 频道简介挂 5 条核心深链：官网首页、酒店采购页、画廊/框店页、设计师页、免费尺寸换算工具页；
  - 先发 `/Users/jayce/impasto-canvas-social/renders/` 已渲染的横/竖版视频，并尽快按 `/Users/jayce/impasto-canvas-social/docs/studio_shotlist.md` 补录东莞画师自然光刮刀厚涂、侧光看肌理高度、自然光打包质检 30–60 秒实拍；
  - 每条视频简介第 1 行放对应落地页深链，联系邮箱仅填 `trade@impastocanvas.com`。
- **Pinterest Business（Priority 1）**：
  - 认领官网域名（Claim Website）；建 4 个公开 Board：`Abstract Heavy Impasto Canvas Art`、`3D Floral & Botanical Oil Paintings`、`Panoramic Landscape & Cityscape Impasto`、`Hotel & Interior Wall Art Sizing Guide`；
  - 为 24 幅画依次发 Pin，标题写清 `SKU + 作品名 + 比例/尺寸`，链接直指对应 `/artworks/pa-xxx/` 详情页；把 9:16 实拍视频同步发成 Video Pin。
- **Facebook 公共主页**：
  - 建独立公共主页（Page），填齐官网与 `trade@impastocanvas.com`；发 1 条完整介绍 24 款目录、14 标准尺寸与免费墙面换算工具的贴文并置顶到精选。
- **Instagram 商业号**：
  - 一鱼多吃同步发 YouTube Shorts / Pinterest 同批 9:16 肌理实拍 Reels，主链挂 `https://impastocanvas.com/`。
- **LinkedIn 领英（严格防封黄榜规范）**：
  - 老板在固定常用网络下先每天加 3–5 位真实行业人脉（Hotel FF&E Procurement、Hospitality Art Consultant、Interior Design Principal、Gallery Director），攒满 **10–15 位真实好友**后再创建 `Impasto Canvas` 公司主页；
  - 发帖用冷静专业英文分享项目选型与免费尺寸工具页，每帖正文最多 1 条精准深链。

---

## 四、回写官网 `Organization.sameAs` 验收标准
当首批至少 **3 个以上**高权官方主页（例如 YouTube + Pinterest + Facebook / Instagram）上线并各自发布 **≥3 条真实内容** 后，将对应真实公开 URL 更新到 [offsite-links-ledger.csv](./offsite-links-ledger.csv)（状态改为 `LIVE`），再集中写入 `content/business.json` 的 `sameAs` 数组，一次构建并部署到全站所有页面的 `Organization` JSON-LD。
