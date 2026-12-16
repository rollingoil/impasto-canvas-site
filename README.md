# Impasto Canvas — B2B Wholesale Website

- **Production Domain**: `https://impastocanvas.com`
- **Hosting**: Cloudflare Workers with Static Assets + Edge-Cached Artwork CDN
- **Bot Protection**: Cloudflare Turnstile (secret stored exclusively in Cloudflare Worker Secrets)
- **Form Delivery**: Native Cloudflare Email Sending (`forms.impastocanvas.com`) with buyer email in `Reply-To` and fixed subject prefix `[Impasto Canvas Web Inquiry]`

## Adding More Artwork Photos
1. Save new WebP or JPG images into `public/images/` (e.g. `PA-A09.webp`).
2. Add the item entry to `public/catalog.json`.
3. Commit and push to `main`, then redeploy static assets if `catalog.json` changed.
