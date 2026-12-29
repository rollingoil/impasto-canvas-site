# AGENTS.md — Impasto Canvas 官网与 SEO/GEO 仓库规则

> **全系统总图**：`/Users/jayce/外贸系统总图.md`（本仓库归属工作区 **`03｜油画品牌`**）。  
> **配套全局 Skill**：`b2b-site-growth-playbook`（SEO/GEO）；油画视频与社媒生产已独立至 `/Users/jayce/impasto-canvas-social/`（配套 `b2b-video-production-playbook`）。

## 1. 唯一品牌身份与对外口径（严禁串台）

- **品牌名**：`Impasto Canvas`
- **生产官网**：`https://impastocanvas.com`（GitHub `rollingoil/impasto-canvas-site` → Cloudflare Worker `impasto-canvas`）
- **唯一公开外贸邮箱**：`trade@impastocanvas.com`（**严禁暴露个人邮箱或系统发件地址**）
- **WhatsApp**：`+86 13652667352`
- **核心真实业务口径**：
  - 东莞石龙家族画室 100% 纯手工钢制调色刀/鬃毛刷厚涂油画与丙烯画（非喷绘打印、非机器胶肌理）；
  - 批发 MOQ 10 幅混款混尺寸；支持 1–2 幅付费评估样（无免费样品）；14 种标准尺寸 + 定制尺寸；
  - 绝不公开 B2B 批发底价；如实标注东莞画室直供，严禁伪造欧美本地街道地址。

## 2. 隔离与资产边界

1. **严禁跨品牌串台**：绝不混入喷墨站（`PUHUA INKJET` / `puhuainkjet.com` / `trade@puhuainkjet.com`）的任何文案、邮箱、账号、频道或资产。
2. **严禁触碰外贸中枢**：绝不读写 `/Users/jayce/外贸 V2/` 或 `~/.config/ultra-maximizer/`。
3. **本仓库只管网站、SEO/GEO 与外链台账**：
   - 油画宣传片制作、素材与渲染已独立迁至 `/Users/jayce/impasto-canvas-social/`；
   - 历史遗留的本地 `video-demo/` 仅作只读冷备留存（已在 `.gitignore` 中排除），严禁将大体积音视频资产提交进本官网 Git 仓库。

## 3. 必读文档与高频命令

- **官网开发与发布**（改动上线前必跑 `npm run check`）：
  ```bash
  npm run check
  npm run deploy && npm run indexnow
  ```
- **站外社媒与外链防重**：提交前必查 `docs/offsite-links-ledger.csv`，遵守 `docs/dot-social-and-backlink-sop.md`。
- **油画宣传片制作与验收**：请直接在 `/Users/jayce/impasto-canvas-social/` 按其 `AGENTS.md` → `docs/CURRENT.md` → `WORKFLOW_SOP.md` → `docs/REFERENCE_VIDEOS.md` 执行。
