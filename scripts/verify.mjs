#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import workerModule from "../src/worker.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONTENT_DIR = path.join(ROOT, "content");
const PUBLIC_DIR = path.join(ROOT, "public");

const business = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, "business.json"), "utf8"));
const artworks = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, "artworks.json"), "utf8"));
const pages = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, "pages.json"), "utf8"));
const guidesData = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, "guides.json"), "utf8"));
const guides = guidesData.guides;
const refTool = guidesData.referenceTool;

const SITE_URL = business.siteUrl.replace(/\/$/, "");
const INDEXNOW_KEY = String(business.indexNowKey || "").trim();
const GA4_ID = String(business.analytics?.ga4MeasurementId || "").trim();
const errors = [];

function assert(cond, msg) {
  if (!cond) errors.push(msg);
}

function webpSize(buf) {
  const chunk = buf.toString("ascii", 12, 16);
  if (chunk === "VP8X") {
    return {
      w: 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16)),
      h: 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16)),
    };
  }
  if (chunk === "VP8 ") {
    return {
      w: buf.readUInt16LE(26) & 0x3fff,
      h: buf.readUInt16LE(28) & 0x3fff,
    };
  }
  if (chunk === "VP8L") {
    const bits = buf.readUInt32LE(21);
    return {
      w: (bits & 0x3fff) + 1,
      h: ((bits >> 14) & 0x3fff) + 1,
    };
  }
  return null;
}

// 1. Expected 41 canonical pages (32 core + 8 procurement guides + 1 sizing/packing reference tool)
const expectedPaths = [
  "/",
  ...pages.collections.map((c) => c.url),
  ...pages.trade.map((t) => t.url),
  pages.faqPage.url,
  ...guides.map((g) => g.url),
  refTool.url,
  ...artworks.map((a) => `/artworks/${a.slug}/`),
];
const expectedPathSet = new Set(expectedPaths);

assert(expectedPaths.length === 41, `Expected 41 canonical pages, got ${expectedPaths.length}`);

// Expected YouTube VideoObject + privacy-enhanced click-to-play embeds
const studioVideos = business.studioVideos || [];
const videoById = new Map(studioVideos.map((v) => [v.id, v]));
const EXPECTED_PAGE_VIDEOS = new Map([
  ["/", ["1T1OOujCn7o", "iK8MzyYe9Ho"]],
  ["/trade/hospitality-art/", ["iK8MzyYe9Ho"]],
  ["/guides/impasto-vs-giclee-gel-overprint/", ["1T1OOujCn7o"]],
]);

for (const v of studioVideos) {
  const posterDisk = path.join(PUBLIC_DIR, v.poster.replace(/^\//, ""));
  assert(fs.existsSync(posterDisk), `Missing video poster WebP: ${v.poster}`);
  if (fs.existsSync(posterDisk)) {
    const psz = webpSize(fs.readFileSync(posterDisk));
    assert(
      psz && psz.w === v.posterWidth && psz.h === v.posterHeight,
      `Video poster dimension mismatch on ${v.id}: actual ${JSON.stringify(psz)} vs ${v.posterWidth}x${v.posterHeight}`
    );
  }
}

// Check self-hosted fonts
const expectedFonts = [
  "cormorant-garamond-normal-400-500-latin.woff2",
  "cormorant-garamond-italic-400-latin.woff2",
  "plus-jakarta-sans-normal-400-700-latin.woff2",
];
for (const fontFile of expectedFonts) {
  const full = path.join(PUBLIC_DIR, "fonts", fontFile);
  assert(fs.existsSync(full), `Missing self-hosted font: /fonts/${fontFile}`);
  if (fs.existsSync(full)) {
    const magic = fs.readFileSync(full).subarray(0, 4).toString("ascii");
    assert(magic === "wOF2", `Invalid WOFF2 magic bytes in ${fontFile}: ${magic}`);
  }
}

// Check mobile hero variant
const hero640 = path.join(PUBLIC_DIR, "images", "PA-A03-640.webp");
assert(fs.existsSync(hero640) && webpSize(fs.readFileSync(hero640))?.w === 640, "Missing or invalid /images/PA-A03-640.webp");

// Check unique SKUs, slugs, actual image pixel dimensions, and thumbnails
const skuSet = new Set();
const slugSet = new Set();
for (const a of artworks) {
  assert(!skuSet.has(a.code), `Duplicate SKU: ${a.code}`);
  assert(!slugSet.has(a.slug), `Duplicate slug: ${a.slug}`);
  skuSet.add(a.code);
  slugSet.add(a.slug);
  const imgFull = path.join(PUBLIC_DIR, a.image.replace(/^\//, ""));
  assert(fs.existsSync(imgFull), `Missing artwork image: ${a.image}`);
  if (fs.existsSync(imgFull)) {
    const sz = webpSize(fs.readFileSync(imgFull));
    assert(sz && sz.w === a.width && sz.h === a.height, `Dimension mismatch on ${a.code}: ${JSON.stringify(sz)} vs ${a.width}x${a.height}`);
  }
  const thumbFull = path.join(PUBLIC_DIR, "images", "thumbs", `${a.code}.webp`);
  assert(fs.existsSync(thumbFull), `Missing artwork thumbnail: /images/thumbs/${a.code}.webp`);
  if (fs.existsSync(thumbFull)) {
    const tsz = webpSize(fs.readFileSync(thumbFull));
    assert(tsz && tsz.w > 0 && tsz.w <= 560, `Unexpected thumbnail width on ${a.code}: ${JSON.stringify(tsz)}`);
  }
}

// 2. Check generated HTML pages, SEO tags, OG dimensions, JSON-LD, links, pure <a href> graph, anchors, copy red lines
const titles = new Map();
const descriptions = new Map();
const inboundLinks = new Map(expectedPaths.map((p) => [p, 0]));
const navGraph = new Map(expectedPaths.map((p) => [p, new Set()]));

const FORBIDDEN_PATTERNS = [
  { re: /jayce@impastocanvas\.com/i, label: "internal inbox email leaked" },
  { re: /inquiry@forms\.impastocanvas\.com/i, label: "internal form sender leaked" },
  { re: /fonts\.googleapis\.com|fonts\.gstatic\.com/i, label: "external Google Fonts dependency remaining" },
  { re: /500\s*\/\s*mo|500\s+pcs|500\s+framed/i, label: "unapproved 500/month capacity claim" },
  { re: /100%\s+credited|credited\s+(in\s+full|against|on)/i, label: "unapproved sample credit claim" },
  { re: /no freebies/i, label: "informal phrasing 'no freebies'" },
  { re: /\bWhether you(?:'re| are| need)\b/i, label: "AI-tell opener 'Whether you...'" },
  { re: /\b(?:delve|tapestry|game-changer|best-in-class|world-class|seamless|seamlessly|elevate|unlock|streamline|unleash)\b/i, label: "AI-tell buzzword" },
  { re: /\b(?:it'?s not|this isn'?t)\s+[^.]{1,40},\s*it'?s\b/i, label: "AI-tell contrast reveal" },
  { re: /"@type"\s*:\s*"Product"/i, label: "bare retail Product schema without price" },
  { re: /"price"\s*:\s*(?:0|"0"|"Contact)/i, label: "fake schema price" },
  { re: /\b(?:puhuainkjet|printhead|i3200|xp600|dx5|senyang|hoson)\b/i, label: "cross-site industrial inkjet leak" },
];

function relPathToFile(urlPath) {
  if (urlPath === "/") return path.join(PUBLIC_DIR, "index.html");
  if (urlPath === "/404.html") return path.join(PUBLIC_DIR, "404.html");
  return path.join(PUBLIC_DIR, urlPath.replace(/^\//, ""), "index.html");
}

function resolvePublicTarget(href) {
  const clean = href.split("#")[0].split("?")[0];
  if (!clean || clean === "/") return path.join(PUBLIC_DIR, "index.html");
  if (clean.endsWith("/")) return path.join(PUBLIC_DIR, clean.replace(/^\//, ""), "index.html");
  return path.join(PUBLIC_DIR, clean.replace(/^\//, ""));
}

function checkSamePageAnchors(html, label) {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of html.matchAll(/\bhref="#([^"]+)"/g)) {
    const anchor = m[1];
    assert(ids.has(anchor), `Broken same-page anchor "#${anchor}" on ${label}`);
  }
}

for (const urlPath of expectedPaths) {
  const filePath = relPathToFile(urlPath);
  assert(fs.existsSync(filePath), `Missing generated HTML: ${filePath}`);
  if (!fs.existsSync(filePath)) continue;

  const html = fs.readFileSync(filePath, "utf8");
  const canonicalUrl = `${SITE_URL}${urlPath}`;

  const titleMatch = html.match(/<title>([^<]+)<\/title>/);
  const descMatch = html.match(/<meta name="description" content="([^"]+)"/);
  const canonMatch = html.match(/<link rel="canonical" href="([^"]+)"/);
  const h1Matches = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) || [];
  const ogImgMatch = html.match(/<meta property="og:image" content="([^"]+)"/);
  const ogWMatch = html.match(/<meta property="og:image:width" content="(\d+)"/);
  const ogHMatch = html.match(/<meta property="og:image:height" content="(\d+)"/);

  assert(titleMatch && titleMatch[1].trim().length >= 20, `Missing/short <title> on ${urlPath}`);
  assert(descMatch && descMatch[1].trim().length >= 70, `Missing/short meta description on ${urlPath}`);
  assert(canonMatch && canonMatch[1] === canonicalUrl, `Canonical mismatch on ${urlPath}: got ${canonMatch?.[1]}`);
  assert(h1Matches.length === 1, `Expected exactly 1 <h1> on ${urlPath}, found ${h1Matches.length}`);
  assert(html.includes('property="og:title"') && ogImgMatch, `Missing OG tags on ${urlPath}`);
  assert(html.includes('name="twitter:card"'), `Missing Twitter card on ${urlPath}`);
  assert(
    html.includes('id="trade-inquiry-form" method="post" action="/api/inquiry"') &&
      html.includes('id="turnstile-widget"'),
    `Missing safe POST Turnstile form on ${urlPath}`
  );
  assert(html.includes("/fonts/cormorant-garamond-normal-400-500-latin.woff2"), `Missing self-hosted serif font on ${urlPath}`);
  assert(html.includes("/fonts/plus-jakarta-sans-normal-400-700-latin.woff2"), `Missing self-hosted sans font on ${urlPath}`);

  // GA4 Consent Mode v2 invariant check when configured
  if (GA4_ID) {
    assert(html.includes(`data-ga4-id="${GA4_ID}"`), `Missing GA4 dataset attribute on ${urlPath}`);
    assert(html.includes(`data-canonical-path="${urlPath}"`), `Missing canonical-path dataset attribute on ${urlPath}`);
    assert(html.includes("analytics_storage:'denied'") && html.includes("region:['AT'"), `Missing EEA Consent Mode v2 default on ${urlPath}`);
    assert(html.includes("page_location:location.origin+cp") && html.includes("page_referrer:cr"), `Missing canonical page_location/page_referrer sanitization in GA4 config on ${urlPath}`);
    assert(html.includes('id="consent-bar"'), `Missing consent bar markup on ${urlPath}`);
  } else {
    assert(!html.includes("googletagmanager.com"), `Unexpected gtag.js reference while GA4 disabled on ${urlPath}`);
  }
  assert(
    html.includes('data-room-living="/images/rooms/room-living.webp?v='),
    `Missing fingerprinted room preview dataset on ${urlPath}`
  );

  // Verify OG image width/height match actual WebP file on disk
  if (ogImgMatch && ogWMatch && ogHMatch) {
    const relImg = ogImgMatch[1].replace(SITE_URL, "").replace(/^\//, "");
    const imgDisk = path.join(PUBLIC_DIR, relImg);
    assert(fs.existsSync(imgDisk), `Missing og:image file ${relImg} on ${urlPath}`);
    if (fs.existsSync(imgDisk) && imgDisk.endsWith(".webp")) {
      const sz = webpSize(fs.readFileSync(imgDisk));
      assert(
        sz && sz.w === Number(ogWMatch[1]) && sz.h === Number(ogHMatch[1]),
        `og:image dimensions mismatch on ${urlPath}: declared ${ogWMatch[1]}x${ogHMatch[1]}, actual ${sz?.w}x${sz?.h}`
      );
    }
  }

  if (titleMatch) {
    const t = titleMatch[1].trim();
    assert(!titles.has(t), `Duplicate title "${t}" on ${urlPath} and ${titles.get(t)}`);
    titles.set(t, urlPath);
  }
  if (descMatch) {
    const d = descMatch[1].trim();
    assert(!descriptions.has(d), `Duplicate description on ${urlPath} and ${descriptions.get(d)}`);
    descriptions.set(d, urlPath);
  }

  // JSON-LD parse & @graph validation
  const ldMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert(ldMatches.length === 1, `Expected 1 JSON-LD script on ${urlPath}, got ${ldMatches.length}`);
  if (ldMatches[0]) {
    try {
      const parsed = JSON.parse(ldMatches[0][1]);
      assert(parsed["@context"] === "https://schema.org", `Invalid @context on ${urlPath}`);
      assert(Array.isArray(parsed["@graph"]) && parsed["@graph"].length >= 3, `Incomplete @graph on ${urlPath}`);
      const graphTypes = new Set(parsed["@graph"].map((n) => n["@type"]));
      if (urlPath.startsWith("/guides/")) {
        assert(graphTypes.has("Article") && graphTypes.has("FAQPage") && graphTypes.has("BreadcrumbList"), `Guide page missing Article/FAQPage/BreadcrumbList schema on ${urlPath}`);
      }
      if (urlPath === refTool.url) {
        assert(graphTypes.has("Dataset") && graphTypes.has("FAQPage") && graphTypes.has("BreadcrumbList"), `Reference tool page missing Dataset/FAQPage/BreadcrumbList schema`);
        const ds = parsed["@graph"].find((n) => n["@type"] === "Dataset");
        const distUrls = new Set((ds?.distribution || []).map((d) => d.contentUrl));
        assert(
          ds &&
            Array.isArray(ds.distribution) &&
            ds.distribution.length === 2 &&
            ds.license === refTool.datasetLicense &&
            distUrls.has(`${SITE_URL}${refTool.datasetCsvPath}`) &&
            distUrls.has(`${SITE_URL}${refTool.datasetJsonPath}`),
          "Dataset schema missing exact CC-BY-4.0 CSV & JSON DataDownload contentUrls"
        );
      }
      if (EXPECTED_PAGE_VIDEOS.has(urlPath)) {
        const expectedVids = EXPECTED_PAGE_VIDEOS.get(urlPath);
        const videoNodes = parsed["@graph"].filter((n) => n["@type"] === "VideoObject");
        assert(
          videoNodes.length === expectedVids.length,
          `Expected ${expectedVids.length} VideoObject node(s) on ${urlPath}, got ${videoNodes.length}`
        );
        for (const vid of expectedVids) {
          const expectedMeta = videoById.get(vid);
          const vNode = videoNodes.find((n) => n.embedUrl === `https://www.youtube-nocookie.com/embed/${vid}`);
          assert(Boolean(vNode), `Missing VideoObject for YouTube ID ${vid} on ${urlPath}`);
          if (vNode && expectedMeta) {
            assert(vNode.uploadDate === expectedMeta.uploadDate, `VideoObject uploadDate mismatch for ${vid} on ${urlPath}`);
            assert(vNode.duration === expectedMeta.duration, `VideoObject duration mismatch for ${vid} on ${urlPath}`);
            assert(vNode.url === `https://www.youtube.com/watch?v=${vid}`, `VideoObject url mismatch for ${vid} on ${urlPath}`);
            assert(
              !("contentUrl" in vNode),
              `VideoObject on ${urlPath} must omit contentUrl for YouTube embeds (watch URLs are HTML pages, not direct media files)`
            );
            assert(
              Array.isArray(vNode.thumbnailUrl) && vNode.thumbnailUrl.includes(`${SITE_URL}${expectedMeta.poster}`),
              `VideoObject thumbnailUrl missing local poster for ${vid} on ${urlPath}`
            );
          }
          assert(html.includes(`data-yt-embed="${vid}"`), `Missing click-to-play facade button for ${vid} on ${urlPath}`);
          assert(
            html.includes(`href="https://www.youtube.com/watch?v=${vid}"`),
            `Missing no-JS YouTube fallback link for ${vid} on ${urlPath}`
          );
        }
      }
    } catch (err) {
      assert(false, `Invalid JSON-LD on ${urlPath}: ${err.message}`);
    }
  }

  // Zero eager <iframe> across ALL canonical pages (guarantees Lighthouse 100 & zero third-party embed load before click)
  assert(!/<iframe\b/i.test(html), `Raw HTML on ${urlPath} must NOT contain any eager <iframe>`);

  if (urlPath === "/" || urlPath.startsWith("/trade/")) {
    assert(
      html.includes("data-quick-brief") && html.includes("data-qb-apply") && html.includes("data-qb-wa"),
      `Missing 3-step Quick Brief widget controls on ${urlPath}`
    );
  }
  if (urlPath === refTool.url) {
    assert(
      html.includes("data-wall-calc") &&
        html.includes(`href="${refTool.datasetCsvPath}" download`) &&
        html.includes(`href="${refTool.datasetJsonPath}" download`),
      "Reference tool missing calculator or actual CSV/JSON download anchor buttons"
    );
  }

  // ARIA tablist children & nav menu hygiene guard
  assert(!html.includes('class="nav-dropdown" role="menu"'), `Invalid role="menu" on nav-dropdown on ${urlPath}`);
  for (const tm of html.matchAll(/<div[^>]*role="tablist"[^>]*>([\s\S]*?)<\/div>/g)) {
    const btns = [...tm[1].matchAll(/<button\b[^>]*>/g)];
    assert(btns.length > 0, `Empty role="tablist" on ${urlPath}`);
    for (const b of btns) {
      assert(b[0].includes('role="tab"') && b[0].includes('aria-selected='), `Button inside role="tablist" missing role="tab"/aria-selected on ${urlPath}: ${b[0]}`);
    }
  }

  // Parse-check EVERY inline <script> (excluding application/ld+json) to mechanically prevent JS syntax errors
  for (const sm of html.matchAll(/<script(?:\s+[^>]*)?>([\s\S]*?)<\/script>/g)) {
    const tagOpen = sm[0].slice(0, sm[0].indexOf(">") + 1);
    if (tagOpen.includes("application/ld+json") || tagOpen.includes("src=")) continue;
    try {
      new Function(sm[1]);
    } catch (err) {
      assert(false, `Inline <script> JS syntax error on ${urlPath}: ${err.message}`);
    }
  }

  // Internal assets/links and same-page anchors
  checkSamePageAnchors(html, urlPath);
  for (const m of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
    const target = m[1];
    if (target.startsWith("/api/")) continue;
    const disk = resolvePublicTarget(target);
    assert(fs.existsSync(disk), `Broken internal reference "${target}" on ${urlPath}`);
  }

  // Pure <a href> navigation graph strictly for crawlability & BFS from "/"
  for (const m of html.matchAll(/<a\b[^>]*\bhref="(\/[^"]*)"/g)) {
    const norm = m[1].split("#")[0].split("?")[0];
    if (expectedPathSet.has(norm) && norm !== urlPath) {
      inboundLinks.set(norm, inboundLinks.get(norm) + 1);
      navGraph.get(urlPath).add(norm);
    }
  }

  // Copy SKU check on artwork detail pages
  if (urlPath.startsWith("/artworks/")) {
    assert(html.includes('data-copy-source="detail"'), `Missing Copy SKU button on artwork page ${urlPath}`);
  }

  // Archive search & ratio filter check on homepage & collection pages
  if (urlPath === "/" || urlPath.startsWith("/collections/")) {
    assert(
      html.includes('id="archive-search"') && html.includes('id="archive-ratio"') && html.includes('id="archive-count"'),
      `Missing archive filter controls on ${urlPath}`
    );
  }

  for (const pat of FORBIDDEN_PATTERNS) {
    if (pat.re.test(html)) {
      assert(false, `Forbidden pattern (${pat.label}) found on ${urlPath}`);
    }
  }
}

// Verify 404.html links, fonts, zero GA4 (prevents unknown-path PII tracking), zero eager iframes, and same-page anchors
const html404 = fs.readFileSync(path.join(PUBLIC_DIR, "404.html"), "utf8");
checkSamePageAnchors(html404, "/404.html");
assert(!/<iframe\b/i.test(html404), "/404.html must NOT contain any eager <iframe>");
assert(!/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(html404), "External Google Fonts remaining on /404.html");
assert(
  !html404.includes("data-ga4-id=") && !html404.includes("gtag(") && (!GA4_ID || !html404.includes(GA4_ID)),
  "/404.html must NOT load GA4 so arbitrary unknown URLs cannot leak PII into analytics"
);
for (const m of html404.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
  const target = m[1];
  if (target.startsWith("/api/")) continue;
  assert(fs.existsSync(resolvePublicTarget(target)), `Broken internal reference "${target}" on /404.html`);
}

// Pure <a href> BFS reachability strictly from "/" across all canonical pages
const visited = new Map([["/", 0]]);
const queue = ["/"];
let maxDepth = 0;
while (queue.length > 0) {
  const cur = queue.shift();
  const depth = visited.get(cur);
  if (depth > maxDepth) maxDepth = depth;
  for (const next of navGraph.get(cur) || []) {
    if (!visited.has(next)) {
      visited.set(next, depth + 1);
      queue.push(next);
    }
  }
}
for (const p of expectedPaths) {
  assert(visited.has(p), `BFS from "/" cannot reach canonical page via <a href>: ${p}`);
  if (p !== "/") {
    assert(inboundLinks.get(p) >= 1, `Orphan page with 0 <a href> inbound links: ${p}`);
  }
}

// 3. Homepage static crawlability & Copy SKU / data-search check
const homeHtml = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf8");
for (const a of artworks) {
  assert(homeHtml.includes(`href="/artworks/${a.slug}/"`), `Homepage raw HTML missing artwork link for ${a.code}`);
  assert(homeHtml.includes(`data-copy-sku="${a.code}"`), `Homepage raw HTML missing Copy SKU button for ${a.code}`);
}
for (const s of business.standardSizes) {
  assert(homeHtml.includes(`data-preview-size="${s.key}"`), `Homepage raw HTML missing standard size ${s.key}`);
}
if (business.pinterestDomainVerify) {
  assert(
    homeHtml.includes(`<meta name="p:domain_verify" content="${business.pinterestDomainVerify}" />`),
    "Homepage missing Pinterest domain verification meta tag"
  );
}
if (Array.isArray(business.sameAs) && business.sameAs.length > 0) {
  for (const profileUrl of business.sameAs) {
    assert(homeHtml.includes(`"${profileUrl}"`), `Homepage Organization JSON-LD missing sameAs URL: ${profileUrl}`);
  }
}

// 4. Verify sitemap.xml exact 1:1 unique match
const sitemapXml = fs.readFileSync(path.join(PUBLIC_DIR, "sitemap.xml"), "utf8");
const locUrls = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const locSet = new Set(locUrls);
const expectedAbsSet = new Set(expectedPaths.map((p) => `${SITE_URL}${p}`));
assert(locUrls.length === expectedPaths.length, `Sitemap URL count ${locUrls.length} !== ${expectedPaths.length}`);
assert(locSet.size === expectedPaths.length, `Sitemap contains duplicate URLs (${locSet.size} unique of ${locUrls.length})`);
for (const expected of expectedAbsSet) {
  assert(locSet.has(expected), `Missing expected URL in sitemap.xml: ${expected}`);
}
assert(!sitemapXml.includes("<priority>") && !sitemapXml.includes("<changefreq>"), "Sitemap should omit deprecated priority/changefreq");

// 5. Verify robots.txt
const robotsTxt = fs.readFileSync(path.join(PUBLIC_DIR, "robots.txt"), "utf8");
assert(robotsTxt.includes("User-agent: *\nAllow: /\nDisallow: /api/"), "robots.txt must include wildcard allow + /api/ disallow");
for (const bot of ["OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Perplexity-User", "Claude-SearchBot", "Claude-User"]) {
  assert(
    robotsTxt.includes(`User-agent: ${bot}\nAllow: /\nDisallow: /api/`),
    `robots.txt missing explicit Allow + /api/ Disallow for ${bot}`
  );
}
for (const bot of ["GPTBot", "ClaudeBot", "Google-Extended"]) {
  assert(
    robotsTxt.includes(`User-agent: ${bot}\nAllow: /\nDisallow: /images/\nDisallow: /api/`),
    `robots.txt missing text-allow / images+api-disallow rule for ${bot}`
  );
}
for (const bot of ["CCBot", "Applebot-Extended"]) {
  assert(robotsTxt.includes(`User-agent: ${bot}\nDisallow: /`), `robots.txt missing Disallow for ${bot}`);
}
assert(robotsTxt.includes(`Sitemap: ${SITE_URL}/sitemap.xml`), "robots.txt missing sitemap declaration");

const assetsIgnorePath = path.join(PUBLIC_DIR, ".assetsignore");
assert(
  fs.existsSync(assetsIgnorePath) && fs.readFileSync(assetsIgnorePath, "utf8").includes(".DS_Store"),
  "public/.assetsignore must exist and exclude .DS_Store from Wrangler asset uploads"
);

// Verify CC-BY-4.0 CSV & JSON dataset downloads on disk
const csvDisk = path.join(PUBLIC_DIR, refTool.datasetCsvPath.replace(/^\//, ""));
const jsonDisk = path.join(PUBLIC_DIR, refTool.datasetJsonPath.replace(/^\//, ""));
assert(fs.existsSync(csvDisk), `Missing dataset CSV: ${refTool.datasetCsvPath}`);
assert(fs.existsSync(jsonDisk), `Missing dataset JSON: ${refTool.datasetJsonPath}`);
if (fs.existsSync(csvDisk)) {
  const csvLines = fs.readFileSync(csvDisk, "utf8").trim().split("\n");
  assert(csvLines.length === business.standardSizes.length + 1, `Dataset CSV expected ${business.standardSizes.length + 1} lines, got ${csvLines.length}`);
}
if (fs.existsSync(jsonDisk)) {
  const dsJson = JSON.parse(fs.readFileSync(jsonDisk, "utf8"));
  assert(Array.isArray(dsJson.standardTradeSizes) && dsJson.standardTradeSizes.length === 14, "Dataset JSON missing 14 standardTradeSizes");
}

// Verify offsite shared ledger & SOP have zero leaked internal emails
const ledgerPath = path.join(ROOT, "docs", "offsite-links-ledger.csv");
assert(fs.existsSync(ledgerPath), "Missing docs/offsite-links-ledger.csv");
if (fs.existsSync(ledgerPath)) {
  const ledgerTxt = fs.readFileSync(ledgerPath, "utf8");
  assert(
    ledgerTxt.startsWith("platform_domain,platform_name,category,status,owner,live_url,target_site_urls,contact_email_used,last_updated,notes\n"),
    "docs/offsite-links-ledger.csv header mismatch"
  );
  assert(!/jayce@impastocanvas\.com|inquiry@forms\.impastocanvas\.com/i.test(ledgerTxt), "Internal email leaked in docs/offsite-links-ledger.csv");
}
const sopPath = path.join(ROOT, "docs", "dot-social-and-backlink-sop.md");
assert(fs.existsSync(sopPath), "Missing docs/dot-social-and-backlink-sop.md");
if (fs.existsSync(sopPath)) {
  const sopTxt = fs.readFileSync(sopPath, "utf8");
  assert(!/jayce@impastocanvas\.com|inquiry@forms\.impastocanvas\.com/i.test(sopTxt), "Internal email leaked in docs/dot-social-and-backlink-sop.md");
}

// Verify favicon.ico binary exists and starts with valid ICO header (00 00 01 00)
const faviconIcoPath = path.join(PUBLIC_DIR, "favicon.ico");
assert(fs.existsSync(faviconIcoPath), "Missing public/favicon.ico");
if (fs.existsSync(faviconIcoPath)) {
  const icoMagic = fs.readFileSync(faviconIcoPath).subarray(0, 4).toString("hex");
  assert(icoMagic === "00000100", `Invalid ICO magic bytes in public/favicon.ico: ${icoMagic}`);
}

// 6. Verify llms.txt exact Markdown link URL set covers all canonical pages
const llmsTxt = fs.readFileSync(path.join(PUBLIC_DIR, "llms.txt"), "utf8");
const llmsLinks = new Set([...llmsTxt.matchAll(/\]\((https:\/\/[^)\s]+)\)/g)].map((m) => m[1]));
for (const expected of expectedAbsSet) {
  assert(llmsLinks.has(expected), `llms.txt missing exact markdown link for ${expected}`);
}
for (const pat of FORBIDDEN_PATTERNS) {
  if (pat.re.test(llmsTxt)) {
    assert(false, `Forbidden pattern (${pat.label}) found in llms.txt`);
  }
}

// 7. Verify IndexNow key file, safe _headers caching, and clean app.js sourceUrl
assert(/^[a-f0-9]{32}$/i.test(INDEXNOW_KEY), `Invalid indexNowKey in content/business.json: ${INDEXNOW_KEY}`);
const indexNowDisk = path.join(PUBLIC_DIR, `${INDEXNOW_KEY}.txt`);
assert(fs.existsSync(indexNowDisk), `Missing IndexNow key file: public/${INDEXNOW_KEY}.txt`);
if (fs.existsSync(indexNowDisk)) {
  assert(fs.readFileSync(indexNowDisk, "utf8").trim() === INDEXNOW_KEY, "IndexNow key file content mismatch");
}

const headersTxt = fs.readFileSync(path.join(PUBLIC_DIR, "_headers"), "utf8");
assert(
  headersTxt.includes("/images/*\n  Cache-Control: public, max-age=604800, stale-while-revalidate=86400"),
  "_headers /images/* must use safe 7-day SWR cache (not immutable on fixed filenames)"
);
assert(
  headersTxt.includes("/fonts/*\n  Cache-Control: public, max-age=31536000, immutable"),
  "_headers /fonts/* should use immutable 1-year cache"
);

const appJs = fs.readFileSync(path.join(PUBLIC_DIR, "app.js"), "utf8");
try {
  new Function(appJs);
} catch (err) {
  assert(false, `public/app.js syntax error: ${err.message}`);
}
assert(!appJs.includes("sourceUrl: window.location.href"), "app.js must not send raw window.location.href as sourceUrl");
assert(appJs.includes("sourceUrl: cleanPageUrl()"), "app.js must send query-stripped cleanPageUrl() as sourceUrl");
assert(appJs.includes('"quick_brief"') && appJs.includes('"sizing_calc"'), "app.js missing quick_brief / sizing_calc whatsapp_click placement attribution");
assert(appJs.includes("function upsertManagedBriefLine("), "app.js missing non-destructive upsertManagedBriefLine helper");

// Enforce exact synchronization of GA4 safe same-origin path whitelist across build.mjs & public/app.js (works even when GA4 is disabled)
const appReMatch = appJs.match(/const SAFE_SAME_ORIGIN_PATH_RE\s*=\s*\/([^;]+)\/;/);
assert(Boolean(appReMatch), "Could not extract SAFE_SAME_ORIGIN_PATH_RE from public/app.js");
if (appReMatch) {
  const appRe = new RegExp(appReMatch[1]);
  for (const p of expectedPaths) {
    assert(appRe.test(p), `public/app.js SAFE_SAME_ORIGIN_PATH_RE missing canonical path ${p}`);
  }
}
const buildSrc = fs.readFileSync(path.join(ROOT, "scripts", "build.mjs"), "utf8");
const buildReMatch = buildSrc.match(/const safePathReSrc\s*=\s*JSON\.stringify\(\s*"([^"]+)"\s*\);/);
assert(Boolean(buildReMatch), "Could not extract safePathReSrc from scripts/build.mjs");
if (buildReMatch) {
  const buildRe = new RegExp(JSON.parse(`"${buildReMatch[1]}"`));
  for (const p of expectedPaths) {
    assert(buildRe.test(p), `scripts/build.mjs safePathReSrc missing canonical path ${p}`);
  }
}
if (GA4_ID) {
  const inlineReMatch = homeHtml.match(/new RegExp\("([^"]+)"\)\.test\(rp\)/);
  assert(Boolean(inlineReMatch), "Could not extract inline GA4 same-origin path regex from homepage HTML");
  if (inlineReMatch) {
    const inlineRe = new RegExp(JSON.parse(`"${inlineReMatch[1]}"`));
    for (const p of expectedPaths) {
      assert(inlineRe.test(p), `Inline GA4 bootstrap regex missing canonical path ${p}`);
    }
  }
}

const workerSrc = fs.readFileSync(path.join(ROOT, "src", "worker.js"), "utf8");
for (const p of expectedPaths) {
  assert(workerSrc.includes(`"${p}"`), `src/worker.js KNOWN_CANONICAL_PATHS missing ${p}`);
}

const compiledCss = fs.readFileSync(path.join(PUBLIC_DIR, "styles.css"), "utf8");
assert(
  !/:(not|is|where|has|nth-child|nth-of-type|lang)\s+\(/.test(compiledCss),
  "Minified CSS corrupted a functional pseudo-class (unexpected space before '(')"
);
assert(
  compiledCss.includes(".ledger-cell:not(:first-child)"),
  "Minified CSS missing intact .ledger-cell:not(:first-child) selector"
);
assert(
  compiledCss.includes(".sku-copy-btn{") && compiledCss.includes("min-height:24px"),
  "Minified CSS missing >=24px WCAG touch target size on .sku-copy-btn"
);

const wranglerCfg = JSON.parse(fs.readFileSync(path.join(ROOT, "wrangler.jsonc"), "utf8"));
assert(
  Array.isArray(wranglerCfg.kv_namespaces) &&
    wranglerCfg.kv_namespaces.some((ns) => ns.binding === "INQUIRY_BACKUPS" && /^[a-f0-9]{32}$/i.test(ns.id || "")),
  "wrangler.jsonc must bind INQUIRY_BACKUPS to a valid 32-hex Cloudflare KV namespace ID"
);
assert(
  Array.isArray(wranglerCfg.assets?.run_worker_first) &&
    wranglerCfg.assets.run_worker_first.includes("!/fonts/*") &&
    wranglerCfg.assets.run_worker_first.includes("!/favicon.ico"),
  "wrangler.jsonc assets.run_worker_first must exclude !/fonts/* and !/favicon.ico"
);

// 8. Unit-test Worker routing, IndexNow, region API, safe image headers, KV backup & fallback, and /api/inquiry guards
const baseAssets = {
  async fetch(req) {
    const u = new URL(req.url);
    const disk = path.join(PUBLIC_DIR, u.pathname.replace(/^\//, ""));
    if (!fs.existsSync(disk) || fs.statSync(disk).isDirectory()) {
      return new Response("Not Found", { status: 404 });
    }
    const buf = fs.readFileSync(disk);
    const ext = path.extname(disk);
    const ct =
      ext === ".html"
        ? "text/html"
        : ext === ".xml"
          ? "application/xml"
          : ext === ".json"
            ? "application/json"
            : ext === ".txt"
              ? "text/plain"
              : ext === ".webp"
                ? "image/webp"
                : ext === ".woff2"
                  ? "font/woff2"
                  : "application/octet-stream";
    return new Response(req.method === "HEAD" ? null : buf, {
      status: 200,
      headers: { "Content-Type": ct },
    });
  },
};

const mockEnv = { ASSETS: baseAssets };

async function runWorkerTests() {
  const rHealth = await workerModule.fetch(new Request("https://impastocanvas.com/api/health"), mockEnv);
  assert(rHealth.status === 200, `/api/health expected 200, got ${rHealth.status}`);

  // /api/region EEA vs non-EEA
  for (const [cc, expEea] of [["DE", true], ["GB", true], ["CH", true], ["US", false], ["AU", false]]) {
    const req = new Request("https://impastocanvas.com/api/region");
    Object.defineProperty(req, "cf", { value: { country: cc } });
    const rReg = await workerModule.fetch(req, mockEnv);
    const jReg = await rReg.json();
    assert(rReg.status === 200 && jReg.eea === expEea && jReg.country === cc, `/api/region failed for ${cc}: ${JSON.stringify(jReg)}`);
    assert(rReg.headers.get("cache-control") === "no-store", "/api/region must return Cache-Control: no-store");
  }

  // Legacy 2019-2023 structural & WordPress URL 301s (single-hop)
  for (const [legacyUrl, expectedLoc] of [
    ["http://www.impastocanvas.com/all-paintings", "https://impastocanvas.com/"],
    ["https://impastocanvas.com/all-paintings/", "https://impastocanvas.com/"],
    ["https://impastocanvas.com/home", "https://impastocanvas.com/"],
    ["https://impastocanvas.com/about", "https://impastocanvas.com/"],
    ["https://impastocanvas.com/about-us/", "https://impastocanvas.com/#studio"],
    ["https://impastocanvas.com/get-in-touch?utm_source=bing", "https://impastocanvas.com/?utm_source=bing#inquiry"],
    ["https://impastocanvas.com/contact", "https://impastocanvas.com/#inquiry"],
    ["https://impastocanvas.com/contact-us/", "https://impastocanvas.com/#inquiry"],
    ["https://impastocanvas.com/shop/", "https://impastocanvas.com/#archive"],
    ["https://impastocanvas.com/paintings", "https://impastocanvas.com/#archive"],
    ["https://impastocanvas.com/paintings/", "https://impastocanvas.com/#archive"],
    ["https://impastocanvas.com/gallery", "https://impastocanvas.com/#archive"],
    ["https://impastocanvas.com/gallery/", "https://impastocanvas.com/#archive"],
    ["https://impastocanvas.com/collections", "https://impastocanvas.com/#series"],
    ["https://impastocanvas.com/collections/", "https://impastocanvas.com/#series"],
    ["https://impastocanvas.com/faq", "https://impastocanvas.com/wholesale-faq/"],
    ["https://impastocanvas.com/category/paintings/", "https://impastocanvas.com/#archive"],
    ["https://impastocanvas.com/category/paintings/page/2/", "https://impastocanvas.com/#archive"],
    ["https://impastocanvas.com/cityscape/", "https://impastocanvas.com/collections/landscape-city-paintings/"],
    ["http://www.impastocanvas.com/cityscape/index.html?utm_source=bing", "https://impastocanvas.com/collections/landscape-city-paintings/?utm_source=bing"],
    ["https://impastocanvas.com/cityscape-2", "https://impastocanvas.com/collections/landscape-city-paintings/"],
    ["https://impastocanvas.com/sunny-day", "https://impastocanvas.com/collections/landscape-city-paintings/"],
    ["https://impastocanvas.com/coming-back-home/", "https://impastocanvas.com/collections/landscape-city-paintings/"],
    ["https://impastocanvas.com/boat/", "https://impastocanvas.com/collections/landscape-city-paintings/"],
    ["https://impastocanvas.com/greenery/", "https://impastocanvas.com/collections/floral-botanical-paintings/"],
  ]) {
    const rLeg = await workerModule.fetch(new Request(legacyUrl), mockEnv);
    assert(
      rLeg.status === 301 && rLeg.headers.get("location") === expectedLoc,
      `Legacy 301 failed for ${legacyUrl}: ${rLeg.status} -> ${rLeg.headers.get("location")}`
    );
  }

  // WordPress / vulnerability scanner probes MUST remain true 404 (never soft-redirected)
  for (const scannerPath of ["/wp-login.php", "/wp-includes/wlwmanifest.xml", "/boat/feed/", "/.env", "/docker-compose.yml"]) {
    const rScan = await workerModule.fetch(new Request(`https://impastocanvas.com${scannerPath}`), mockEnv);
    assert(rScan.status === 404, `Scanner path ${scannerPath} must return 404, got ${rScan.status}`);
  }

  // Single-hop 301s (including HTTP -> HTTPS)
  const rHttpRoot = await workerModule.fetch(new Request("http://impastocanvas.com/"), mockEnv);
  assert(
    rHttpRoot.status === 301 && rHttpRoot.headers.get("location") === "https://impastocanvas.com/",
    `HTTP root 301 failed: ${rHttpRoot.status} -> ${rHttpRoot.headers.get("location")}`
  );

  const rHttpCombo = await workerModule.fetch(
    new Request("http://www.impastocanvas.com/wholesale-faq?utm_source=test"),
    mockEnv
  );
  assert(
    rHttpCombo.status === 301 &&
      rHttpCombo.headers.get("location") === "https://impastocanvas.com/wholesale-faq/?utm_source=test",
    `Single-hop http+www+no-slash 301 failed: ${rHttpCombo.status} -> ${rHttpCombo.headers.get("location")}`
  );

  const rLocalDev = await workerModule.fetch(new Request("http://localhost:8787/"), mockEnv);
  assert(rLocalDev.status === 200, `Local http dev should not redirect, got ${rLocalDev.status}`);

  const rWww = await workerModule.fetch(
    new Request("https://www.impastocanvas.com/wholesale-faq?utm_source=test"),
    mockEnv
  );
  assert(
    rWww.status === 301 && rWww.headers.get("location") === "https://impastocanvas.com/wholesale-faq/?utm_source=test",
    `Single-hop www+no-slash 301 failed: ${rWww.status} -> ${rWww.headers.get("location")}`
  );

  const rIdx = await workerModule.fetch(new Request("https://impastocanvas.com/index.html"), mockEnv);
  assert(rIdx.status === 301 && rIdx.headers.get("location") === "https://impastocanvas.com/", `/index.html 301 failed`);

  const rNoSlash = await workerModule.fetch(
    new Request("https://impastocanvas.com/artworks/pa-a03-gilded-mosaic"),
    mockEnv
  );
  assert(
    rNoSlash.status === 301 &&
      rNoSlash.headers.get("location") === "https://impastocanvas.com/artworks/pa-a03-gilded-mosaic/",
    `No-slash artwork 301 failed`
  );

  // True 404s
  const r404 = await workerModule.fetch(new Request("https://impastocanvas.com/does-not-exist"), mockEnv);
  assert(r404.status === 404, `Nonexistent path expected direct 404, got ${r404.status}`);

  const r404Direct = await workerModule.fetch(new Request("https://impastocanvas.com/404.html"), mockEnv);
  assert(r404Direct.status === 404, `/404.html direct expected 404, got ${r404Direct.status}`);
  const rHeadersDirect = await workerModule.fetch(new Request("https://impastocanvas.com/_headers"), mockEnv);
  assert(rHeadersDirect.status === 404, `/_headers direct expected 404, got ${rHeadersDirect.status}`);
  const rDsStore = await workerModule.fetch(new Request("https://impastocanvas.com/.DS_Store"), mockEnv);
  assert(rDsStore.status === 404, `/.DS_Store direct expected 404, got ${rDsStore.status}`);
  const rAssetsIgnore = await workerModule.fetch(new Request("https://impastocanvas.com/.assetsignore"), mockEnv);
  assert(rAssetsIgnore.status === 404, `/.assetsignore direct expected 404, got ${rAssetsIgnore.status}`);

  // GET/HEAD parity including IndexNow key file, guides, tool, and CC-BY-4.0 dataset downloads
  for (const p of [
    "/",
    "/wholesale-faq/",
    "/guides/impasto-vs-giclee-gel-overprint/",
    "/guides/hand-painted-oil-painting-hs-9701-duty-freight-guide/",
    "/guides/gallery-opening-assortment-moq-10-guide/",
    "/guides/custom-color-matching-diptych-recomposition/",
    "/guides/coastal-hotel-wall-art-humidity-glare-hardware/",
    "/tools/wall-art-sizing-packing-reference/",
    "/artworks/pa-l01-rainy-boulevard/",
    "/llms.txt",
    "/robots.txt",
    "/sitemap.xml",
    "/favicon.ico",
    refTool.datasetCsvPath,
    refTool.datasetJsonPath,
    `/${INDEXNOW_KEY}.txt`,
  ]) {
    const rGet = await workerModule.fetch(new Request(`https://impastocanvas.com${p}`), mockEnv);
    const rHead = await workerModule.fetch(new Request(`https://impastocanvas.com${p}`, { method: "HEAD" }), mockEnv);
    assert(rGet.status === 200 && rHead.status === 200, `GET/HEAD failed for ${p}: ${rGet.status}/${rHead.status}`);
    assert(rGet.headers.get("content-type") === rHead.headers.get("content-type"), `Content-Type mismatch on HEAD for ${p}`);
    if (p.endsWith("/")) {
      assert(
        rGet.headers.get("content-type") === "text/html; charset=utf-8",
        `HTML Content-Type for ${p} must include charset=utf-8, got ${rGet.headers.get("content-type")}`
      );
    }
    if (p === "/favicon.ico") {
      assert(rGet.headers.get("content-type") === "image/x-icon", `Unexpected /favicon.ico Content-Type: ${rGet.headers.get("content-type")}`);
    }
    if (p === refTool.datasetCsvPath) {
      assert(rGet.headers.get("content-type") === "text/csv; charset=utf-8", `Dataset CSV Content-Type mismatch: ${rGet.headers.get("content-type")}`);
    }
    if (p === refTool.datasetJsonPath) {
      assert(rGet.headers.get("content-type") === "application/json; charset=utf-8", `Dataset JSON Content-Type mismatch: ${rGet.headers.get("content-type")}`);
    }
    if (p === `/${INDEXNOW_KEY}.txt`) {
      const txt = (await rGet.text()).trim();
      assert(txt === INDEXNOW_KEY, `IndexNow route body mismatch: ${txt}`);
      assert(rGet.headers.get("content-type") === "text/plain; charset=utf-8", "IndexNow Content-Type must be text/plain; charset=utf-8");
    }
  }

  // Safe image cache vs immutable font cache
  const rImg = await workerModule.fetch(new Request("https://impastocanvas.com/images/PA-A03.webp"), mockEnv);
  const imgCc = rImg.headers.get("cache-control") || "";
  assert(imgCc.includes("max-age=604800") && !imgCc.includes("immutable"), `Unexpected /images/* Cache-Control: ${imgCc}`);

  const rFont = await workerModule.fetch(
    new Request("https://impastocanvas.com/fonts/plus-jakarta-sans-normal-400-700-latin.woff2"),
    mockEnv
  );
  assert((rFont.headers.get("cache-control") || "").includes("immutable"), "Fonts should be immutable cached");

  // Exact byte-limit test: 12,000 Chinese chars = 36,000 UTF-8 bytes (>32KB) with NO Content-Length header
  const bigMultibyte = JSON.stringify({ message: "画".repeat(12_000) });
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(bigMultibyte));
      controller.close();
    },
  });
  const rBig = await workerModule.fetch(
    new Request("https://impastocanvas.com/api/inquiry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stream,
      duplex: "half",
    }),
    mockEnv
  );
  assert(rBig.status === 413, `>32KB UTF-8 stream expected 413, got ${rBig.status}`);

  // No-JS form-urlencoded POST guard
  const rFormPost = await workerModule.fetch(
    new Request("https://impastocanvas.com/api/inquiry", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "name=Test&email=test@example.com",
    }),
    mockEnv
  );
  assert(rFormPost.status === 400, `Form-urlencoded no-JS POST expected 400, got ${rFormPost.status}`);

  // Honeypot & incomplete JSON guard & 405
  const rGetInq = await workerModule.fetch(new Request("https://impastocanvas.com/api/inquiry"), mockEnv);
  assert(rGetInq.status === 405, `GET /api/inquiry expected 405, got ${rGetInq.status}`);

  const rHp = await workerModule.fetch(
    new Request("https://impastocanvas.com/api/inquiry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ website_hp: "spam-bot" }),
    }),
    mockEnv
  );
  assert(rHp.status === 403, `Honeypot expected 403, got ${rHp.status}`);

  const rBad = await workerModule.fetch(
    new Request("https://impastocanvas.com/api/inquiry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Test" }),
    }),
    mockEnv
  );
  assert(rBad.status === 400, `Incomplete inquiry expected 400, got ${rBad.status}`);

  // KV 90-day backup + email failure fallback tests (mock Turnstile fetch)
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes("challenges.cloudflare.com/turnstile/v0/siteverify")) {
      return new Response(
        JSON.stringify({ success: true, action: "trade_inquiry", hostname: "impastocanvas.com" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    return origFetch(url);
  };

  try {
    const validPayload = {
      name: "Claire Bennett",
      email: "claire@mercer-studio.example",
      company: "Mercer Interior Studio",
      buyerType: "Interior Designer / Home Staging",
      country: "United States (US)",
      quantity: "10-25 pcs (Initial Wholesale MOQ)",
      mounting: "Gallery-Wrapped Stretched Canvas (Standard · Ready to Hang)",
      skus: "PA-A03 24x36",
      message: "Need FOB Shenzhen pricing for 12 assorted paintings.",
      website_hp: "",
      "cf-turnstile-response": "valid-mock-token",
      sourceUrl: "https://www.impastocanvas.com/artworks/pa-a03-gilded-mosaic/?utm_source=test&ref=abc#inquiry",
    };

    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    function assertRecoverableKvRecord(kvEntry, expectedSubId, label) {
      assert(kvEntry?.opts?.expirationTtl === 7_776_000, `${label}: Expected 90d TTL (7776000), got ${kvEntry?.opts?.expirationTtl}`);
      const rec = kvEntry?.value;
      assert(rec?.submissionId === expectedSubId, `${label}: KV record submissionId mismatch`);
      assert(rec?.buyer?.name === validPayload.name, `${label}: KV record missing buyer.name`);
      assert(rec?.buyer?.email === validPayload.email, `${label}: KV record missing buyer.email`);
      assert(rec?.buyer?.company === validPayload.company, `${label}: KV record missing buyer.company`);
      assert(rec?.buyer?.skus === validPayload.skus, `${label}: KV record missing buyer.skus`);
      assert(rec?.message === validPayload.message, `${label}: KV record missing message`);
      assert(
        rec?.sourceUrl === "https://impastocanvas.com/artworks/pa-a03-gilded-mosaic/",
        `${label}: sourceUrl query/www not stripped: ${rec?.sourceUrl}`
      );
    }

    function createStrictKvStore() {
      const store = new Map();
      return {
        store,
        binding: {
          async put(k, v, opts) {
            if (store.has(k)) {
              throw new Error(`429 KV same-key write contention on ${k}`);
            }
            store.set(k, { value: JSON.parse(v), opts });
          },
        },
      };
    }

    // Intercept logs during Worker inquiry tests to enforce ZERO PII / email leakage
    const capturedLogs = [];
    const origLog = console.log;
    console.log = (...args) => {
      capturedLogs.push(args.map((a) => String(a)).join(" "));
    };

    try {
      // Scenario 1: Email succeeds + Write-Ahead KV inquiry & separate status key succeed (200, zero same-key contention)
      const kv1 = createStrictKvStore();
      let sentMail1 = null;
      let kvWrittenBeforeEmail = false;
      const envSuccess = {
        ASSETS: baseAssets,
        TURNSTILE_SECRET: "mock-secret",
        EMAIL: {
          async send(msg) {
            kvWrittenBeforeEmail = kv1.store.size === 1;
            sentMail1 = msg;
            return { messageId: "mock-msg-1" };
          },
        },
        INQUIRY_BACKUPS: kv1.binding,
      };
      const rOk = await workerModule.fetch(
        new Request("https://impastocanvas.com/api/inquiry", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(validPayload),
        }),
        envSuccess
      );
      const jOk = await rOk.json();
      assert(rOk.status === 200 && jOk.ok === true && jOk.persisted === true, `Email+KV success failed: ${rOk.status} ${JSON.stringify(jOk)}`);
      assert(kvWrittenBeforeEmail === true, "KV write-ahead backup MUST run BEFORE EMAIL.send()");
      assert(UUID_RE.test(jOk.submissionId), `Invalid UUID4 submissionId: ${jOk.submissionId}`);
      assert(kv1.store.size === 2, `Expected 2 distinct KV keys (inquiry + status), got ${kv1.store.size}`);
      const inqKey1 = [...kv1.store.keys()].find((k) => k.startsWith("inquiry:") && k.endsWith(`:${jOk.submissionId}`));
      const statKey1 = [...kv1.store.keys()].find((k) => k.startsWith("status:") && k.endsWith(`:${jOk.submissionId}`));
      assert(Boolean(inqKey1 && statKey1), `Missing inquiry/status KV keys: ${[...kv1.store.keys()]}`);
      assertRecoverableKvRecord(kv1.store.get(inqKey1), jOk.submissionId, "Scenario 1");
      assert(kv1.store.get(statKey1)?.opts?.expirationTtl === 7_776_000, "Scenario 1 status TTL mismatch");
      assert(kv1.store.get(statKey1)?.value?.email_sent === true && kv1.store.get(statKey1)?.value?.email_error === null, "KV status email_sent mismatch");
      assert(sentMail1?.text?.includes(`Submission ID: ${jOk.submissionId}`), "Email text missing Submission ID");

      // Scenario 2: Email throws with sensitive emails + unknown numeric sourceUrl + KV succeeds (202 + zero PII logs)
      const kv2 = createStrictKvStore();
      const envEmailFail = {
        ASSETS: baseAssets,
        TURNSTILE_SECRET: "mock-secret",
        EMAIL: {
          async send() {
            throw new Error("SMTP rejected claire@mercer-studio.example / jayce@impastocanvas.com");
          },
        },
        INQUIRY_BACKUPS: kv2.binding,
      };
      const rFallback = await workerModule.fetch(
        new Request("https://impastocanvas.com/api/inquiry", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...validPayload,
            country: "secret@buyer-pii.test",
            sourceUrl: "https://impastocanvas.com/artworks/13800000000/",
          }),
        }),
        envEmailFail
      );
      const jFb = await rFallback.json();
      assert(
        rFallback.status === 202 && jFb.ok === true && jFb.persisted === true && jFb.emailSent === false,
        `Email-fail KV-fallback expected 202 persisted: ${rFallback.status} ${JSON.stringify(jFb)}`
      );
      assert(UUID_RE.test(jFb.submissionId) && typeof jFb.message === "string" && jFb.message.includes("Ref:"), "Fallback missing ref message");
      const inqKey2 = [...kv2.store.keys()].find((k) => k.startsWith("inquiry:"));
      const statKey2 = [...kv2.store.keys()].find((k) => k.startsWith("status:"));
      assert(kv2.store.get(inqKey2)?.value?.buyer?.email === validPayload.email, "Scenario 2 missing buyer email");
      assert(kv2.store.get(inqKey2)?.opts?.expirationTtl === 7_776_000, "Scenario 2 inquiry TTL mismatch");
      assert(kv2.store.get(statKey2)?.value?.email_sent === false && kv2.store.get(statKey2)?.value?.email_error_code === "email_send_failed", "KV fallback error_code mismatch");
      assert(
        !String(kv2.store.get(statKey2)?.value?.email_error || "").includes("@"),
        `KV email_error leaked unredacted email: ${kv2.store.get(statKey2)?.value?.email_error}`
      );

      // Scenario 3: Email hangs indefinitely -> bounded timeout returns 202 AND write-ahead KV already saved complete lead
      const kv3 = createStrictKvStore();
      const envEmailHang = {
        ASSETS: baseAssets,
        TURNSTILE_SECRET: "mock-secret",
        EMAIL_TIMEOUT_MS: 40,
        EMAIL: {
          send() {
            return new Promise(() => {}); // never resolves
          },
        },
        INQUIRY_BACKUPS: kv3.binding,
      };
      const rHang = await workerModule.fetch(
        new Request("https://impastocanvas.com/api/inquiry", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(validPayload),
        }),
        envEmailHang
      );
      const jHang = await rHang.json();
      assert(rHang.status === 202 && jHang.ok === true && jHang.persisted === true, `Hung email expected 202 persisted, got ${rHang.status}`);
      const inqKey3 = [...kv3.store.keys()].find((k) => k.startsWith("inquiry:"));
      const statKey3 = [...kv3.store.keys()].find((k) => k.startsWith("status:"));
      assertRecoverableKvRecord(kv3.store.get(inqKey3), jHang.submissionId, "Scenario 3 (Hang)");
      assert(kv3.store.get(statKey3)?.value?.email_error_code === "email_timeout", `Hung email expected email_timeout, got ${kv3.store.get(statKey3)?.value?.email_error_code}`);

      // Scenario 4: Both Email and KV fail (502)
      const envAllFail = {
        ASSETS: baseAssets,
        TURNSTILE_SECRET: "mock-secret",
        EMAIL: {
          async send() {
            throw new Error("SMTP down for inquiry@forms.impastocanvas.com");
          },
        },
        INQUIRY_BACKUPS: {
          async put() {
            throw new Error("KV unavailable");
          },
        },
      };
      const rFail = await workerModule.fetch(
        new Request("https://impastocanvas.com/api/inquiry", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(validPayload),
        }),
        envAllFail
      );
      const jFail = await rFail.json();
      assert(rFail.status === 502 && jFail.ok === false && jFail.persisted === false, `Total failure expected 502: ${rFail.status} ${JSON.stringify(jFail)}`);
      assert(!sentMail1?.text?.includes("UTM Source:"), "Direct visit without body.utm must omit UTM lines");

      // Scenario 5: Structured UTM passthrough + strict PII/injection/same-origin rejection
      const kv5 = createStrictKvStore();
      let sentMail5 = null;
      const envUtm = {
        ASSETS: baseAssets,
        TURNSTILE_SECRET: "mock-secret",
        EMAIL: {
          async send(msg) {
            sentMail5 = msg;
            return { messageId: "mock-msg-5" };
          },
        },
        INQUIRY_BACKUPS: kv5.binding,
      };
      const rUtm = await workerModule.fetch(
        new Request("https://impastocanvas.com/api/inquiry", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...validPayload,
            utm: {
              utm_source: "facebook",
              utm_medium: "dot_social",
              utm_campaign: "impasto_202612\r\nBcc:evil@attacker.test",
              utm_content: "hospitality_art",
              utm_term: "pii@leak.example",
              entry_path: "/trade/hospitality-art/",
              referrer_host: "https://l.facebook.com/l.php?u=secret@leak.test",
            },
          }),
        }),
        envUtm
      );
      const jUtm = await rUtm.json();
      assert(rUtm.status === 200 && jUtm.ok === true && jUtm.persisted === true, `UTM scenario failed: ${rUtm.status}`);
      const inqKey5 = [...kv5.store.keys()].find((k) => k.startsWith("inquiry:"));
      const savedAttr = kv5.store.get(inqKey5)?.value?.attribution;
      assert(savedAttr?.utm_source === "facebook", `UTM source mismatch: ${JSON.stringify(savedAttr)}`);
      assert(savedAttr?.utm_medium === "dot_social", `UTM medium mismatch: ${JSON.stringify(savedAttr)}`);
      assert(!savedAttr?.utm_campaign, `UTM campaign containing '@' must be dropped: ${JSON.stringify(savedAttr)}`);
      assert(savedAttr?.utm_content === "hospitality_art", `UTM content mismatch: ${JSON.stringify(savedAttr)}`);
      assert(!savedAttr?.utm_term, `UTM term containing '@' must be dropped: ${JSON.stringify(savedAttr)}`);
      assert(savedAttr?.entry_path === "/trade/hospitality-art/", `UTM entry_path mismatch: ${JSON.stringify(savedAttr)}`);
      assert(savedAttr?.referrer_host === "l.facebook.com", `UTM referrer_host mismatch: ${JSON.stringify(savedAttr)}`);
      assert(
        sentMail5?.text?.includes("UTM Source: facebook\nUTM Medium: dot_social\nUTM Content: hospitality_art\nEntry Landing Path: /trade/hospitality-art/\nExternal Referrer: l.facebook.com"),
        `Email text missing expected sanitized UTM block:\n${sentMail5?.text}`
      );
      assert(
        !sentMail5?.text?.includes("pii@leak.example") && !sentMail5?.text?.includes("evil@attacker.test"),
        "Email text leaked rejected UTM PII payload"
      );
      assert(sentMail5?.html?.includes("Traffic Attribution"), "Email HTML missing Traffic Attribution row");

      // Scenario 5b: Reject same-origin referrer & non-canonical entry_path
      const kv5b = createStrictKvStore();
      let sentMail5b = null;
      const rUtmBad = await workerModule.fetch(
        new Request("https://impastocanvas.com/api/inquiry", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...validPayload,
            utm: {
              utm_source: "houzz.com",
              utm_campaign: "impasto_seo",
              entry_path: "/artworks/13800000000/",
              referrer_host: "www.impastocanvas.com",
            },
          }),
        }),
        {
          ...envUtm,
          INQUIRY_BACKUPS: kv5b.binding,
          EMAIL: {
            async send(msg) {
              sentMail5b = msg;
              return { messageId: "mock-msg-5b" };
            },
          },
        }
      );
      assert(rUtmBad.status === 200, `UTM bad-ref scenario failed: ${rUtmBad.status}`);
      const inqKey5b = [...kv5b.store.keys()].find((k) => k.startsWith("inquiry:"));
      const savedAttr5b = kv5b.store.get(inqKey5b)?.value?.attribution;
      assert(savedAttr5b?.utm_source === "houzz.com" && savedAttr5b?.utm_campaign === "impasto_seo", "Valid houzz UTM missing");
      assert(!savedAttr5b?.entry_path, `Non-canonical entry_path must be dropped: ${JSON.stringify(savedAttr5b)}`);
      assert(!savedAttr5b?.referrer_host, `Same-origin referrer_host must be dropped: ${JSON.stringify(savedAttr5b)}`);
      assert(sentMail5b?.text?.includes("UTM Source: houzz.com\nUTM Campaign: impasto_seo"), "Email text missing houzz UTM");
    } finally {
      console.log = origLog;
    }

    // Zero-PII observability log assertion across all 4 scenarios (including unknown numeric path /artworks/13800000000/)
    for (const line of capturedLogs) {
      assert(!line.includes("@"), `Observability log leaked email/PII: ${line}`);
      assert(!line.includes("13800000000"), `Observability log leaked unknown numeric path: ${line}`);
      assert(!line.includes("claire") && !line.includes("Mercer"), `Observability log leaked buyer identity: ${line}`);
    }
  } finally {
    globalThis.fetch = origFetch;
  }
}

// 9. Behavioral guard tests for public/app.js (Quick Brief priority, Spec Sheet mount preservation, non-destructive brief upsert, 14-size & cm-bound sizing calculator)
function runClientBehaviorTests() {
  function makeClassList(initial = []) {
    const set = new Set(initial);
    return {
      add(...cls) { cls.forEach((c) => set.add(c)); },
      remove(...cls) { cls.forEach((c) => set.delete(c)); },
      toggle(c, force) {
        if (force === undefined) {
          if (set.has(c)) { set.delete(c); return false; }
          set.add(c); return true;
        }
        if (force) set.add(c); else set.delete(c);
        return Boolean(force);
      },
      contains(c) { return set.has(c); },
    };
  }

  function makeEl(tag, { id = "", attrs = {}, classes = [], value = "", textContent = "" } = {}) {
    const listeners = new Map();
    const attrMap = new Map(Object.entries(attrs));
    const dataset = {};
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith("data-")) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        dataset[camel] = v;
      }
    }
    const el = {
      tagName: tag.toUpperCase(),
      id,
      value,
      textContent,
      innerHTML: "",
      disabled: false,
      hidden: false,
      href: "",
      min: "",
      max: "",
      className: classes.join(" "),
      classList: makeClassList(classes),
      dataset,
      style: { setProperty() {} },
      options: [],
      selectedIndex: 0,
      children: [],
      appendChild(child) {
        this.children.push(child);
        if (child && typeof child.textContent === "string") {
          this.textContent += child.textContent;
        }
        return child;
      },
      getAttribute(k) { return attrMap.has(k) ? attrMap.get(k) : null; },
      setAttribute(k, v) { attrMap.set(k, String(v)); },
      hasAttribute(k) { return attrMap.has(k); },
      addEventListener(ev, fn) {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      dispatch(ev, extra = {}) {
        const evt = { type: ev, target: el, preventDefault() {}, stopPropagation() {}, ...extra };
        for (const fn of listeners.get(ev) || []) fn(evt);
      },
      closest(sel) {
        const m = sel.match(/^\[([a-z0-9-]+)\]$/i);
        if (m && attrMap.has(m[1])) return el;
        return null;
      },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      scrollIntoView() {},
      focus() {},
      reset() {},
      reportValidity() { return true; },
    };
    return el;
  }

  const byId = new Map();
  const reg = (el) => { if (el.id) byId.set(el.id, el); return el; };

  const fName = reg(makeEl("input", { id: "f-name" }));
  const fType = reg(makeEl("select", { id: "f-type", value: "Art Gallery / Retail Shop" }));
  const fQty = reg(makeEl("select", { id: "f-qty", value: "10-25 pcs (Initial Wholesale MOQ)" }));
  const fMount = reg(makeEl("select", { id: "f-mounting", value: "Gallery-Wrapped Stretched Canvas (Standard · Ready to Hang)" }));
  const fSkus = reg(makeEl("input", { id: "f-skus", value: "" }));
  const fMsg = reg(makeEl("textarea", { id: "f-message", value: "" }));
  const formStatus = reg(makeEl("div", { id: "form-status" }));
  const formEl = reg(makeEl("form", { id: "trade-inquiry-form" }));
  reg(makeEl("section", { id: "inquiry" }));

  // Quick Brief controls
  const qbBuyer = makeEl("select", { attrs: { "data-qb-buyer": "" }, value: "Art Gallery / Retail Shop" });
  const qbVol10 = makeEl("button", { attrs: { "data-qb-volume": "10-25 pcs (Initial Wholesale MOQ)" }, classes: ["active"] });
  const qbVol26 = makeEl("button", { attrs: { "data-qb-volume": "26-100 pcs (Multi-Room / Trade Batch)" } });
  const qbMountStd = makeEl("button", { attrs: { "data-qb-mount": "Gallery-Wrapped Stretched Canvas (Standard · Ready to Hang)" }, classes: ["active"] });
  const qbMountRolled = makeEl("button", { attrs: { "data-qb-mount": "Unstretched Rolled Canvas (Protective Tube)" } });
  const qbSizeFeat = makeEl("button", { attrs: { "data-qb-size": 'Feature 24×36"–36×54"' }, classes: ["active"] });
  const qbSizePano = makeEl("button", { attrs: { "data-qb-size": 'Panoramic 48×24"–60×30"' } });
  const qbSummary = makeEl("div", { attrs: { "data-qb-summary": "" } });
  const qbWa = makeEl("a", { attrs: { "data-qb-wa": "" } });
  const qbApply = makeEl("button", { attrs: { "data-qb-apply": "" } });
  const qbRoot = makeEl("section", { attrs: { "data-quick-brief": "", "data-page-label": "Test" } });
  qbRoot.querySelector = (sel) => ({
    "[data-qb-buyer]": qbBuyer,
    "[data-qb-summary]": qbSummary,
    "[data-qb-wa]": qbWa,
    "[data-qb-apply]": qbApply,
  }[sel] || null);
  qbRoot.querySelectorAll = (sel) => ({
    "[data-qb-volume]": [qbVol10, qbVol26],
    "[data-qb-mount]": [qbMountStd, qbMountRolled],
    "[data-qb-size]": [qbSizeFeat, qbSizePano],
  }[sel] || []);

  // Sizing Calculator controls
  const calcSpace = reg(makeEl("select", { id: "calc-space", value: "custom" }));
  const optCustom = makeEl("option", { attrs: { "data-width-in": "96", "data-hang": "Keep 60%-75%." }, value: "custom", textContent: "Custom Width Entry" });
  calcSpace.options = [optCustom];
  calcSpace.selectedIndex = 0;
  const calcWidth = reg(makeEl("input", { id: "calc-width", value: "84" }));
  const calcUnitIn = makeEl("button", { attrs: { "data-calc-unit": "in" }, classes: ["active"] });
  const calcUnitCm = makeEl("button", { attrs: { "data-calc-unit": "cm" } });
  const calcRangeIn = reg(makeEl("strong", { id: "calc-range-in" }));
  const calcRangeCm = reg(makeEl("small", { id: "calc-range-cm" }));
  const calcHang = reg(makeEl("div", { id: "calc-hang-rule" }));
  const calcMatched = reg(makeEl("div", { id: "calc-matched-sizes" }));
  const calcToForm = reg(makeEl("button", { id: "calc-to-form" }));
  const calcToWa = reg(makeEl("a", { id: "calc-to-wa" }));
  const calcRoot = makeEl("section", { attrs: { "data-wall-calc": "" } });
  calcRoot.querySelectorAll = (sel) => (sel === "[data-calc-unit]" ? [calcUnitIn, calcUnitCm] : []);

  // Card spec toggle button (for testing rolled-mount preservation after Quick Brief apply)
  const cardToggleBtn = makeEl("button", { attrs: { "data-toggle-spec": "PA-A01" } });

  // Privacy-enhanced YouTube lite-embed facade button & stage
  const ytStage = makeEl("div", { classes: ["video-stage"] });
  const ytBtn = makeEl("button", {
    attrs: {
      "data-yt-embed": "1T1OOujCn7o",
      "data-yt-title": "Hand-Painted Heavy Impasto Canvas Texture",
      "data-yt-placement": "homepage",
    },
  });
  ytBtn.closest = (sel) => {
    if (sel === "[data-yt-embed]") return ytBtn;
    if (sel === ".video-stage") return ytStage;
    return null;
  };

  const docListeners = new Map();
  const storageMap = new Map();
  const mockStorage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: (k) => storageMap.delete(k),
  };

  const doc = {
    documentElement: { dataset: { ga4Id: "", canonicalPath: "/tools/wall-art-sizing-packing-reference/" } },
    body: { dataset: {}, style: {}, appendChild() {}, removeChild() {} },
    head: { appendChild() {} },
    referrer: "",
    activeElement: null,
    getElementById: (id) => byId.get(id) || null,
    querySelector: (sel) => ({
      "[data-quick-brief]": qbRoot,
      "[data-wall-calc]": calcRoot,
    }[sel] || null),
    querySelectorAll: () => [],
    createElement: (tag) => makeEl(tag),
    createTextNode: (t) => ({ textContent: String(t) }),
    addEventListener(ev, fn) {
      if (!docListeners.has(ev)) docListeners.set(ev, []);
      docListeners.get(ev).push(fn);
    },
    dispatchClick(target) {
      const evt = { type: "click", target, preventDefault() {}, stopPropagation() {} };
      for (const fn of docListeners.get("click") || []) fn(evt);
    },
  };

  const win = {
    document: doc,
    location: { origin: "https://impastocanvas.com", hostname: "impastocanvas.com", pathname: "/tools/wall-art-sizing-packing-reference/", search: "", hash: "" },
    localStorage: mockStorage,
    sessionStorage: mockStorage,
    addEventListener() {},
    setTimeout: () => 0,
    clearTimeout() {},
    URL,
    URLSearchParams,
    navigator: {},
    fetch: () => Promise.resolve({ ok: false, status: 404, json: async () => ({}) }),
  };
  win.window = win;
  win.globalThis = win;

  vm.runInNewContext(appJs, win);

  // Test 1: Quick Brief vs Form priority + rolled mounting preservation on Spec Sheet add
  qbVol26.dispatch("click");
  qbMountRolled.dispatch("click");
  qbApply.dispatch("click");
  assert(fQty.value === "26-100 pcs (Multi-Room / Trade Batch)", `Quick Brief apply did not set #f-qty: ${fQty.value}`);
  assert(fMount.value === "Unstretched Rolled Canvas (Protective Tube)", `Quick Brief apply did not set #f-mounting: ${fMount.value}`);

  // User overrides #f-qty in form, then only changes Quick Brief size and clicks Apply again
  fQty.value = "10-25 pcs (Initial Wholesale MOQ)";
  fQty.dispatch("change");
  qbSizePano.dispatch("click");
  qbApply.dispatch("click");
  assert(fQty.value === "10-25 pcs (Initial Wholesale MOQ)", `Form manual #f-qty edit was overwritten by stale Quick Brief volume: ${fQty.value}`);

  // User adds a default Gallery-Wrap painting card to Spec Sheet; #f-mounting must stay Rolled!
  doc.dispatchClick(cardToggleBtn);
  assert(
    fMount.value === "Unstretched Rolled Canvas (Protective Tube)",
    `Adding default-mount Spec Sheet card overwrote Quick Brief rolled mounting: ${fMount.value}`
  );

  // Test 2: Non-destructive brief upsert — buyer-edited line & 2,400-char overflow protection
  fMsg.value = `[Quick Brief] Target Size Band: Panoramic 48×24"–60×30" — rush 30-day delivery to Miami`;
  qbSizeFeat.dispatch("click");
  qbApply.dispatch("click");
  assert(
    fMsg.value.includes("rush 30-day delivery to Miami"),
    `Re-applying Quick Brief overwrote buyer text appended to managed line: ${fMsg.value}`
  );

  const longBuyerNote = "B".repeat(2450);
  fMsg.value = longBuyerNote;
  formStatus.textContent = "";
  calcToForm.dispatch("click");
  assert(fMsg.value === longBuyerNote, `Sizing calculator truncated buyer note on 2,500-char overflow (len=${fMsg.value.length})`);
  assert(formStatus.textContent.includes("2,500-character limit"), `Missing overflow notice when keeping long buyer note untouched: ${formStatus.textContent}`);

  // Test 3: Calculator covers ALL 14 standard sizes from content/business.json
  const matchedStandardKeys = new Set();
  for (let w = 11; w <= 240; w++) {
    calcWidth.value = String(w);
    calcWidth.dispatch("input");
    for (const s of business.standardSizes) {
      if (calcMatched.textContent.includes(`${s.w}×${s.h}"`)) {
        matchedStandardKeys.add(s.key);
      }
    }
  }
  for (const s of business.standardSizes) {
    assert(matchedStandardKeys.has(s.key), `Wall sizing calculator never matched standard catalog size ${s.key} (${s.w}×${s.h}") across 11–240 in`);
  }

  // Test 4: Calculator cm mode bounds (28 cm and 610 cm must be accepted; 27 cm and 611 cm rejected)
  calcWidth.value = "240";
  calcWidth.dispatch("input");
  calcUnitCm.dispatch("click");
  assert(calcWidth.value === "610" && calcToForm.disabled === false, `240 in -> cm toggle failed: value=${calcWidth.value}, disabled=${calcToForm.disabled}`);

  calcWidth.value = "610";
  calcWidth.dispatch("input");
  assert(calcToForm.disabled === false && calcRangeIn.textContent !== "—", `Direct 610 cm input was wrongly rejected (disabled=${calcToForm.disabled})`);

  calcWidth.value = "611";
  calcWidth.dispatch("input");
  assert(calcToForm.disabled === true && calcRangeIn.textContent === "—", `611 cm input should be rejected`);

  calcWidth.value = "28";
  calcWidth.dispatch("input");
  assert(calcToForm.disabled === false && calcMatched.textContent.includes('8×10"'), `28 cm input should match 8×10" standard size: ${calcMatched.textContent}`);

  calcWidth.value = "27";
  calcWidth.dispatch("input");
  assert(calcToForm.disabled === true, `27 cm input should be rejected`);

  // Test 5: Privacy-enhanced YouTube click-to-play facade stays unloaded before click, mounts youtube-nocookie iframe on click
  assert(
    ytStage.children.length === 0 && !ytStage.classList.contains("is-playing"),
    "YouTube facade must NOT mount any iframe before user click"
  );
  doc.dispatchClick(ytBtn);
  const mountedIframe = ytStage.children.find((c) => c.tagName === "IFRAME");
  assert(
    Boolean(mountedIframe) &&
      mountedIframe.src === "https://www.youtube-nocookie.com/embed/1T1OOujCn7o?autoplay=1&rel=0" &&
      ytStage.classList.contains("is-playing"),
    `YouTube click-to-play facade failed to mount privacy-enhanced iframe: ${JSON.stringify(mountedIframe)}`
  );
}

await runWorkerTests();
runClientBehaviorTests();

if (errors.length) {
  console.error(`FAILED with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}

console.log(
  `PASS: ${expectedPaths.length} canonical pages + 404.html, BFS from "/" reached ${visited.size}/${expectedPaths.length} (maxDepth=${maxDepth}), CC-BY-4.0 datasets, 3-step Quick Brief, self-hosted WOFF2 fonts, 24 thumbnails + 640w hero, OG image dims, JSON-LD @graph, 0 broken links/anchors, 0 forbidden copy patterns, exact 1:1 sitemap/llms.txt, IndexNow key, safe image cache, /api/region, and KV backup/fallback Worker tests all verified.`
);
