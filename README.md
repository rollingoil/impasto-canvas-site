# Impasto Canvas — B2B Wholesale Website

- **Production Domain**: `https://impastocanvas.com`
- **Architecture**: 32 static pre-rendered SEO + GEO HTML pages (Homepage + 3 Collections + 3 Trade Buyer Guides + Wholesale FAQ + 24 Artwork Detail Pages) + `/llms.txt` + `/sitemap.xml` + `/robots.txt` + IndexNow key file
- **Hosting**: Cloudflare Workers with native Static Assets (`env.ASSETS`, self-hosted WOFF2 fonts, fingerprinted images & thumbnails)
- **Bot Protection**: Cloudflare Turnstile (`action=trade_inquiry`, lazy-loaded near `#inquiry`, secret stored exclusively in Cloudflare Worker Secrets)
- **Form Delivery & Backup**: Native Cloudflare Email Sending (`forms.impastocanvas.com`) with buyer email in `Reply-To`, fixed subject prefix `[Impasto Canvas Web Inquiry]`, plus 90-day Cloudflare KV backup (`INQUIRY_BACKUPS`) with degraded `202` persistence fallback
- **Analytics**: Cloudflare Web Analytics (edge-enabled) + optional GA4 with EEA/UK/CH Consent Mode v2 (`content/business.json -> analytics.ga4MeasurementId`)

## Editing Content, Styles & Adding New Artworks
1. Save new WebP artwork images into `public/images/` (e.g. `PA-A09.webp`) and matching 520px thumbnail into `public/images/thumbs/PA-A09.webp`.
2. Edit styles in `src/styles.css` (compiled and minified to `public/styles.css` during build), scripts in `public/app.js`, or data in `content/*.json`.
3. Run the static build and automated quality gate:
   ```bash
   npm run check
   ```
4. Commit and push to `main`, deploy to Cloudflare Worker `impasto-canvas`, and ping IndexNow:
   ```bash
   npm run deploy && npm run indexnow
   ```
