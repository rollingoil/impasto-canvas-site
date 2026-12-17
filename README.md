# Impasto Canvas — B2B Wholesale Website

- **Production Domain**: `https://impastocanvas.com`
- **Architecture**: 32 static pre-rendered SEO + GEO HTML pages (Homepage + 3 Collections + 3 Trade Buyer Guides + Wholesale FAQ + 24 Artwork Detail Pages) + `/llms.txt` + `/sitemap.xml` + `/robots.txt`
- **Hosting**: Cloudflare Workers with native Static Assets (`env.ASSETS`)
- **Bot Protection**: Cloudflare Turnstile (`action=trade_inquiry`, secret stored exclusively in Cloudflare Worker Secrets)
- **Form Delivery**: Native Cloudflare Email Sending (`forms.impastocanvas.com`) with buyer email in `Reply-To` and fixed subject prefix `[Impasto Canvas Web Inquiry]`

## Editing Content & Adding New Artworks
1. Save new WebP artwork images into `public/images/` (e.g. `PA-A09.webp`).
2. Update `content/artworks.json` (and `content/business.json` or `content/pages.json` if studio terms or trade guides change).
3. Run the static build and automated quality gate:
   ```bash
   node scripts/build.mjs && node scripts/verify.mjs
   ```
4. Commit and push to `main`, then deploy the Worker script and Static Assets bundle to Cloudflare Worker `impasto-canvas`.
