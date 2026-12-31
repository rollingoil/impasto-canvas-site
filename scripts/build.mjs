#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONTENT_DIR = path.join(ROOT, "content");
const PUBLIC_DIR = path.join(ROOT, "public");
const SRC_DIR = path.join(ROOT, "src");

const business = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, "business.json"), "utf8"));
const artworks = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, "artworks.json"), "utf8"));
const pages = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, "pages.json"), "utf8"));
const guidesData = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, "guides.json"), "utf8"));
const guides = guidesData.guides;
const refTool = guidesData.referenceTool;
const guideById = new Map(guides.map((g) => [g.id, g]));
const studioVideos = business.studioVideos || [];
const videoById = new Map(studioVideos.map((v) => [v.id, v]));

const SITE_URL = business.siteUrl.replace(/\/$/, "");
const INDEXNOW_KEY = String(business.indexNowKey || "").trim();
const GA4_ID = String(business.analytics?.ga4MeasurementId || "").trim();
const BLANK_IMG = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

function shortHash(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash("sha256").update(buf).digest("hex").slice(0, 8);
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

// Lossless, string-safe CSS minifier (preserves quoted data URIs and calc() spaces)
function minifyCss(css) {
  const strings = [];
  const placeholder = (i) => `__CSS_STR_${i}__`;
  let out = css.replace(/(["'])(?:\\.|(?!\1)[^\\\r\n])*\1/g, (m) => {
    const idx = strings.length;
    strings.push(m);
    return placeholder(idx);
  });
  out = out
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{}:;,>~])\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim();
  return out.replace(/__CSS_STR_(\d+)__/g, (_, i) => strings[Number(i)]);
}

// Compile src/styles.css -> minified public/styles.css
const srcCssPath = path.join(SRC_DIR, "styles.css");
if (fs.existsSync(srcCssPath)) {
  const rawCss = fs.readFileSync(srcCssPath, "utf8");
  fs.writeFileSync(path.join(PUBLIC_DIR, "styles.css"), `${minifyCss(rawCss)}\n`, "utf8");
}

const CSS_VER = shortHash(path.join(PUBLIC_DIR, "styles.css"));
const JS_VER = shortHash(path.join(PUBLIC_DIR, "app.js"));

// Pre-compute content hashes for all images so HTML/JS references bust browser caches immediately on image update
const imageHashCache = new Map();
function imgUrl(relPath) {
  if (!relPath || !relPath.startsWith("/")) return relPath;
  const clean = relPath.split("?")[0];
  if (!imageHashCache.has(clean)) {
    const disk = path.join(PUBLIC_DIR, clean.replace(/^\//, ""));
    imageHashCache.set(clean, fs.existsSync(disk) ? shortHash(disk) : "");
  }
  const h = imageHashCache.get(clean);
  return h ? `${clean}?v=${h}` : clean;
}

const thumbMetaCache = new Map();
function getThumbMeta(art) {
  if (thumbMetaCache.has(art.code)) return thumbMetaCache.get(art.code);
  const relThumb = `/images/thumbs/${art.code}.webp`;
  const diskThumb = path.join(PUBLIC_DIR, relThumb.replace(/^\//, ""));
  let meta = { src: imgUrl(art.image), width: art.width, height: art.height };
  if (fs.existsSync(diskThumb)) {
    const sz = webpSize(fs.readFileSync(diskThumb));
    if (sz) {
      meta = { src: imgUrl(relThumb), width: sz.w, height: sz.h };
    }
  }
  thumbMetaCache.set(art.code, meta);
  return meta;
}

const INLINE_FONT_CSS = [
  "@font-face{font-family:'Cormorant Garamond';font-style:normal;font-weight:400 500;font-display:swap;src:url(/fonts/cormorant-garamond-normal-400-500-latin.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}",
  "@font-face{font-family:'Cormorant Garamond';font-style:italic;font-weight:400;font-display:swap;src:url(/fonts/cormorant-garamond-italic-400-latin.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}",
  "@font-face{font-family:'Plus Jakarta Sans';font-style:normal;font-weight:400 700;font-display:swap;src:url(/fonts/plus-jakarta-sans-normal-400-700-latin.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}",
].join("");

const artworkBySku = new Map(artworks.map((a) => [a.code, a]));
const artworkByImage = new Map(artworks.map((a) => [a.image, a]));
const artworksByCollection = new Map();
for (const col of business.collectionsMeta) {
  artworksByCollection.set(
    col.id,
    artworks.filter((a) => a.collection === col.id)
  );
}

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function inchToCm(n) {
  return Math.round(n * 2.54);
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function waUrl(text) {
  return `https://wa.me/${business.contact.whatsappNumber}?text=${encodeURIComponent(text)}`;
}

const DEFAULT_WA_TEXT =
  "Hi Jayce, I found Impasto Canvas via impastocanvas.com and would like to request your private FOB wholesale price sheet and paid sample details.";

function artworkUrl(art) {
  return `/artworks/${art.slug}/`;
}

function absUrl(relPath) {
  if (!relPath || relPath === "/") return `${SITE_URL}/`;
  return `${SITE_URL}${relPath.startsWith("/") ? relPath : `/${relPath}`}`;
}

function jsonLdScript(graphNodes) {
  const payload = {
    "@context": "https://schema.org",
    "@graph": graphNodes,
  };
  const safeJson = JSON.stringify(payload).replace(/<\//g, "<\\/");
  return `<script type="application/ld+json">${safeJson}</script>`;
}

function orgNode() {
  return {
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: business.siteName,
    url: `${SITE_URL}/`,
    email: business.contact.publicEmail,
    telephone: business.contact.whatsappDisplay,
    description: `${business.studio.identity} ${business.studio.materials}`,
    address: {
      "@type": "PostalAddress",
      streetAddress: "Shilong Town",
      addressLocality: "Dongguan",
      addressRegion: "Guangdong",
      addressCountry: "CN",
    },
    areaServed: business.studio.markets,
    ...(Array.isArray(business.sameAs) && business.sameAs.length > 0 ? { sameAs: business.sameAs } : {}),
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "sales",
      email: business.contact.publicEmail,
      telephone: business.contact.whatsappDisplay,
      availableLanguage: ["English"],
    },
  };
}

function websiteNode() {
  return {
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    url: `${SITE_URL}/`,
    name: business.siteName,
    inLanguage: "en",
    publisher: { "@id": `${SITE_URL}/#organization` },
  };
}

function breadcrumbNode(pageCanonical, items) {
  return {
    "@type": "BreadcrumbList",
    "@id": `${pageCanonical}#breadcrumb`,
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

function faqNode(pageCanonical, faqItems) {
  return {
    "@type": "FAQPage",
    "@id": `${pageCanonical}#faq`,
    mainEntity: faqItems.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: f.a,
      },
    })),
  };
}

function videoObjectNode(pageCanonical, v) {
  return {
    "@type": "VideoObject",
    "@id": `${pageCanonical}#video-${v.id}`,
    name: v.title,
    description: v.description,
    url: `https://www.youtube.com/watch?v=${v.id}`,
    thumbnailUrl: [absUrl(v.poster), `https://i.ytimg.com/vi/${v.id}/maxresdefault.jpg`],
    uploadDate: v.uploadDate,
    duration: v.duration,
    embedUrl: `https://www.youtube-nocookie.com/embed/${v.id}`,
    inLanguage: "en",
    isFamilyFriendly: true,
    publisher: { "@id": `${SITE_URL}/#organization` },
  };
}

function renderVideoCard(v, placement) {
  const watchUrl = `https://www.youtube.com/watch?v=${v.id}`;
  const chaptersHtml = (v.chapters || [])
    .map((ch) => `                <li>${esc(ch)}</li>`)
    .join("\n");
  return `            <article class="video-card" data-video-id="${esc(v.id)}">
              <div class="video-stage">
                <button class="video-poster-btn" type="button" data-yt-embed="${esc(v.id)}" data-yt-title="${esc(v.title)}" data-yt-placement="${esc(placement)}" aria-label="Play studio video: ${esc(v.title)}">
                  <img src="${esc(imgUrl(v.poster))}" alt="${esc(v.posterAlt)}" width="${v.posterWidth}" height="${v.posterHeight}" loading="lazy" decoding="async" />
                  <span class="video-play-badge" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>
                    <span>Play Film</span>
                  </span>
                  <span class="video-duration-pill">${esc(v.durationDisplay)}</span>
                </button>
              </div>
              <div class="video-meta">
                <div class="video-eyebrow">${esc(v.eyebrow)}</div>
                <h3 class="video-title">${esc(v.shortTitle)}</h3>
                <p class="video-desc">${esc(v.description)}</p>
                <ul class="video-chapters">
${chaptersHtml}
                </ul>
                <div class="video-foot">
                  <a class="link-rule" href="${esc(watchUrl)}" target="_blank" rel="noopener noreferrer">Watch on YouTube (${esc(v.durationDisplay)}) &rarr;</a>
                  <span class="video-privacy-note">Loads only on click · Privacy-enhanced</span>
                </div>
              </div>
            </article>`;
}

function renderVideoShowcaseSection({
  videos,
  chapterTag,
  headingHtml,
  introCopy,
  placement,
  sectionId = "studio-film",
}) {
  const validVideos = (videos || []).filter(Boolean);
  if (validVideos.length === 0) return "";
  const gridCls = validVideos.length > 1 ? "video-grid-2" : "video-grid-1";
  return `    <section class="chapter video-showcase-band grain-surface theme-dark" id="${esc(sectionId)}">
      <div class="container">
        <div class="chapter-header">
          <div>
            <div class="chapter-tag">${esc(chapterTag)}</div>
            <h2 class="chapter-title">${headingHtml}</h2>
          </div>
          <p class="chapter-note">${esc(introCopy)}</p>
        </div>
        <div class="${gridCls}">
${validVideos.map((v) => renderVideoCard(v, placement)).join("\n")}
        </div>
      </div>
    </section>`;
}

function renderAnalyticsBootstrap(canonicalPath, disableAnalytics = false) {
  if (!GA4_ID || disableAnalytics) return "";
  const safeId = GA4_ID.replace(/[^A-Za-z0-9_-]/g, "");
  const safePath = JSON.stringify(canonicalPath || "/");
  const safePathReSrc = JSON.stringify(
    "^/($|wholesale-faq/$|tools/wall-art-sizing-packing-reference/$|guides/(impasto-vs-giclee-gel-overprint|stretched-canvas-vs-rolled-tube-shipping|hotel-wall-art-sizing-ffe-guide|wholesale-batch-qc-color-consistency|hand-painted-oil-painting-hs-9701-duty-freight-guide|gallery-opening-assortment-moq-10-guide|custom-color-matching-diptych-recomposition|coastal-hotel-wall-art-humidity-glare-hardware)/$|collections/(abstract-textured-paintings|floral-botanical-paintings|landscape-city-paintings)/$|trade/(galleries-frame-shops|interior-designers|hospitality-art)/$|artworks/pa-[afl]0[1-8]-[a-z-]+/$)"
  );
  return `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',region:['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IS','IE','IT','LV','LI','LT','LU','MT','NL','NO','PL','PT','RO','SK','SI','ES','SE','GB','CH'],wait_for_update:500});gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});try{var c=localStorage.getItem('impasto_consent_v1');if(c==='granted'||c==='denied'){gtag('consent','update',{analytics_storage:c,ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});}}catch(e){}var cp=${safePath};var cr='';try{if(document.referrer){var ru=new URL(document.referrer);if(ru.protocol==='https:'||ru.protocol==='http:'){var rp=ru.pathname;if(ru.hostname===location.hostname&&!new RegExp(${safePathReSrc}).test(rp)){rp='/';}cr=ru.origin+rp;}}}catch(e){}gtag('js',new Date());gtag('config','${safeId}',{anonymize_ip:true,page_location:location.origin+cp,page_path:cp,page_referrer:cr});</script>`;
}

function renderHead({
  title,
  description,
  canonicalPath,
  ogImage,
  ogImageAlt,
  ogWidth = 1000,
  ogHeight = 930,
  ogType = "website",
  preloadImage,
  preloadImageSrcset,
  preloadImageSizes,
  jsonLdGraph,
  noindex = false,
  disableAnalytics = false,
}) {
  const canonical = absUrl(canonicalPath);
  const fullOgImage = absUrl(ogImage || "/images/PA-A03.webp");
  const enableAnalytics = Boolean(GA4_ID && !disableAnalytics && !noindex);
  let preloadTag = "";
  if (preloadImageSrcset) {
    preloadTag = `<link rel="preload" as="image" href="${esc(imgUrl(preloadImage))}" imagesrcset="${esc(preloadImageSrcset)}" imagesizes="${esc(preloadImageSizes || "100vw")}" fetchpriority="high" />`;
  } else if (preloadImage) {
    preloadTag = `<link rel="preload" as="image" href="${esc(imgUrl(preloadImage))}" fetchpriority="high" />`;
  }

  return `<!DOCTYPE html>
<html lang="en"${enableAnalytics ? ` data-ga4-id="${esc(GA4_ID)}" data-canonical-path="${esc(canonicalPath)}"` : ""}>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />${business.pinterestDomainVerify ? `\n  <meta name="p:domain_verify" content="${esc(business.pinterestDomainVerify)}" />` : ""}
  ${noindex ? '<meta name="robots" content="noindex, follow" />' : `<link rel="canonical" href="${esc(canonical)}" />`}
  <link rel="icon" href="/favicon.ico" sizes="32x32" />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />

  <meta property="og:type" content="${esc(ogType)}" />
  <meta property="og:site_name" content="${esc(business.siteName)}" />
  <meta property="og:url" content="${esc(canonical)}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:image" content="${esc(fullOgImage)}" />
  <meta property="og:image:width" content="${ogWidth}" />
  <meta property="og:image:height" content="${ogHeight}" />
  <meta property="og:image:alt" content="${esc(ogImageAlt || title)}" />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${esc(fullOgImage)}" />
  <meta name="twitter:image:alt" content="${esc(ogImageAlt || title)}" />

  ${preloadTag}
  <link rel="preload" as="font" type="font/woff2" href="/fonts/cormorant-garamond-normal-400-500-latin.woff2" crossorigin />
  <link rel="preload" as="font" type="font/woff2" href="/fonts/plus-jakarta-sans-normal-400-700-latin.woff2" crossorigin />
  <style>${INLINE_FONT_CSS}</style>
  <link rel="stylesheet" href="/styles.css?v=${CSS_VER}" />
  ${renderAnalyticsBootstrap(canonicalPath, !enableAnalytics)}
  ${jsonLdGraph ? jsonLdScript(jsonLdGraph) : ""}
</head>`;
}

function renderHeader(activePath = "/") {
  const colLinks = business.collectionsMeta
    .map((c) => {
      const count = (artworksByCollection.get(c.id) || []).length;
      const activeCls = activePath === c.url ? ' class="is-active"' : "";
      return `<a href="${esc(c.url)}"${activeCls}><span>${esc(c.label)}</span><small>${pad2(count)}</small></a>`;
    })
    .join("\n            ");

  const tradeLinks = business.tradePages
    .map((t) => {
      const activeCls = activePath === t.url ? ' class="is-active"' : "";
      return `<a href="${esc(t.url)}"${activeCls}>${esc(t.label)}</a>`;
    })
    .join("\n            ");

  const mobileColLinks = business.collectionsMeta
    .map((c) => {
      const count = (artworksByCollection.get(c.id) || []).length;
      return `<a href="${esc(c.url)}">${esc(c.label)} (${count})</a>`;
    })
    .join("\n          ");

  const mobileTradeLinks = business.tradePages
    .map((t) => `<a href="${esc(t.url)}">${esc(t.label)}</a>`)
    .join("\n          ");

  const guideLinks = guides
    .map((g) => {
      const activeCls = activePath === g.url ? ' class="is-active"' : "";
      const shortLabel = g.navLabel || g.h1;
      return `<a href="${esc(g.url)}"${activeCls}>${esc(shortLabel)}</a>`;
    })
    .join("\n            ");

  const mobileGuideLinks = guides
    .map((g) => {
      const shortLabel = g.navLabel || g.h1;
      return `<a href="${esc(g.url)}">${esc(shortLabel)}</a>`;
    })
    .join("\n          ");

  const isHome = activePath === "/";
  const is404 = activePath === "/404";
  const isGuideSection =
    activePath === "/wholesale-faq/" ||
    activePath === refTool.url ||
    activePath.startsWith("/guides/");
  const studioHref = isHome ? "#studio" : "/#studio";
  const inquiryHref = is404 ? "/#inquiry" : "#inquiry";

  return `  <header class="site-header" id="site-header">
    <div class="container header-inner">
      <a href="/" class="brand" aria-label="Impasto Canvas Home">
        <span class="brand-wordmark">${esc(business.siteName)}</span>
        <span class="brand-divider" aria-hidden="true"></span>
        <span class="brand-meta">${esc(business.tagline)}</span>
      </a>
      <nav class="main-nav" aria-label="Primary Navigation">
        <div class="nav-group">
          <a href="${isHome ? "#series" : "/collections/abstract-textured-paintings/"}" class="nav-trigger">Collections <span class="nav-caret" aria-hidden="true">&#9662;</span></a>
          <div class="nav-dropdown">
            ${colLinks}
            <a href="/#archive" class="nav-drop-all"><span>All Studio Works</span><small>${artworks.length}</small></a>
          </div>
        </div>
        <div class="nav-group">
          <a href="/trade/galleries-frame-shops/" class="nav-trigger">For Trade <span class="nav-caret" aria-hidden="true">&#9662;</span></a>
          <div class="nav-dropdown">
            ${tradeLinks}
          </div>
        </div>
        <a href="${studioHref}">The Studio</a>
        <div class="nav-group">
          <a href="/wholesale-faq/" class="nav-trigger${isGuideSection ? " is-active" : ""}">Guides &amp; FAQ <span class="nav-caret" aria-hidden="true">&#9662;</span></a>
          <div class="nav-dropdown nav-dropdown-wide">
            <a href="${esc(refTool.url)}"${activePath === refTool.url ? ' class="is-active"' : ""}><span>Sizing &amp; Packing Tool</span><small>Tool</small></a>
            ${guideLinks}
            <a href="/wholesale-faq/" class="nav-drop-all${activePath === "/wholesale-faq/" ? " is-active" : ""}"><span>Wholesale FAQ</span><small>20 Q&amp;As</small></a>
          </div>
        </div>
        <a href="${inquiryHref}">Trade Desk</a>
      </nav>
      <div class="header-right">
        <a
          class="header-wa-link"
          href="${esc(waUrl(DEFAULT_WA_TEXT))}"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Direct WhatsApp Trade Desk"
        >
          <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16.01 3.2c-7.07 0-12.8 5.73-12.8 12.8 0 2.26.59 4.46 1.71 6.4L3.1 29l6.77-1.78a12.74 12.74 0 0 0 6.14 1.57h.01c7.06 0 12.8-5.73 12.8-12.8 0-3.42-1.33-6.64-3.75-9.06A12.73 12.73 0 0 0 16.01 3.2zm0 23.43h-.01a10.6 10.6 0 0 1-5.41-1.48l-.39-.23-4.02 1.05 1.07-3.92-.25-.4a10.56 10.56 0 0 1-1.63-5.65c0-5.86 4.77-10.63 10.64-10.63 2.84 0 5.51 1.11 7.51 3.12a10.56 10.56 0 0 1 3.11 7.52c0 5.86-4.77 10.62-10.62 10.62zm5.83-7.96c-.32-.16-1.89-.93-2.18-1.04-.29-.11-.5-.16-.72.16-.21.32-.82 1.04-1.01 1.25-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.59-1.9-1.78-2.22-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.72-1.73-.98-2.37-.26-.62-.52-.54-.72-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.11 1.09-1.11 2.65s1.14 3.08 1.3 3.29c.16.21 2.24 3.42 5.43 4.8.76.33 1.35.52 1.81.67.76.24 1.45.21 2 .13.61-.09 1.89-.77 2.15-1.52.27-.75.27-1.39.19-1.52-.08-.13-.29-.21-.61-.37z"/></svg>
          <span>WhatsApp</span>
        </a>
        <button class="header-spec-btn" id="open-drawer-btn" type="button" aria-label="Open Trade Spec Sheet">
          <span class="spec-label-full">Spec Sheet</span>
          <span class="spec-label-short" aria-hidden="true">Spec</span>
          <span class="spec-count" id="header-spec-count">0</span>
        </button>
        <button class="mobile-menu-btn" id="mobile-menu-btn" type="button" aria-expanded="false" aria-controls="mobile-nav-panel" aria-label="Toggle site navigation">
          <span>Menu</span>
        </button>
      </div>
    </div>
    <nav class="mobile-nav-panel" id="mobile-nav-panel" aria-label="Mobile Navigation" hidden>
      <div class="container mobile-nav-inner">
        <div class="mobile-nav-col">
          <div class="mobile-nav-label">Collections</div>
          ${mobileColLinks}
          <a href="/#archive">Full Archive (${artworks.length} Works)</a>
        </div>
        <div class="mobile-nav-col">
          <div class="mobile-nav-label">For Trade Buyers</div>
          ${mobileTradeLinks}
          <a href="${esc(refTool.url)}">Sizing &amp; Packing Tool</a>
        </div>
        <div class="mobile-nav-col">
          <div class="mobile-nav-label">Guides &amp; Ordering</div>
          ${mobileGuideLinks}
          <a href="/wholesale-faq/">Wholesale FAQ &amp; Sizes</a>
          <a href="${studioHref}">The Studio Craft</a>
          <a href="${inquiryHref}">Trade Desk Inquiry</a>
        </div>
      </div>
    </nav>
  </header>`;
}

function renderArtworkCard(item) {
  const url = artworkUrl(item);
  const thumb = getThumbMeta(item);
  const searchTokens = [
    item.code,
    item.name,
    item.collectionLabel,
    item.ratioGroup.replace("-", " "),
    ...(item.palette || []),
  ]
    .join(" ")
    .toLowerCase();
  return `          <article class="work-cell" data-sku="${esc(item.code)}" data-collection="${esc(item.collection)}" data-collection-label="${esc(item.collectionLabel)}" data-ratio-group="${esc(item.ratioGroup)}" data-full-image="${esc(imgUrl(item.image))}" data-framed-ref="${item.framedReference ? "1" : "0"}" data-search="${esc(searchTokens)}">
            <div class="work-stage" data-open-sku="${esc(item.code)}" role="button" tabindex="0" aria-label="Inspect ${esc(item.code)} ${esc(item.name)} brushwork and room scale">
              <img src="${esc(thumb.src)}" alt="${esc(item.imageAlt)}" width="${thumb.width}" height="${thumb.height}" loading="lazy" decoding="async" />
              <span class="work-hover-tag">Loupe &amp; Room Scale</span>
            </div>
            <div class="work-info">
              <div class="work-meta-row">
                <span class="work-sku-group">
                  <span class="work-sku">${esc(item.code)}</span>
                  <button class="sku-copy-btn" type="button" data-copy-sku="${esc(item.code)}" data-copy-source="card" aria-label="Copy SKU ${esc(item.code)}">Copy</button>
                </span>
                <span>${esc(item.collectionLabel)}</span>
              </div>
              <h3 class="work-name"><a href="${esc(url)}">${esc(item.name)}</a></h3>
              <p class="work-note">${esc(item.note)}</p>
              <a class="work-detail-link" href="${esc(url)}" aria-label="Specifications and sizes for ${esc(item.code)} ${esc(item.name)}">Specifications &amp; Sizes &rarr;</a>
            </div>
            <div class="work-foot">
              <button class="work-action" type="button" data-open-room-sku="${esc(item.code)}">View in Room</button>
              <button class="work-action" type="button" data-toggle-spec="${esc(item.code)}">+ Spec Sheet</button>
            </div>
          </article>`;
}

function renderArchiveTools(totalCount) {
  return `          <div class="archive-tools">
            <input id="archive-search" class="archive-search-input" type="search" placeholder="Filter by SKU, title, or palette..." aria-label="Filter studio works by SKU, title, or palette" autocomplete="off" />
            <select id="archive-ratio" class="archive-ratio-select" aria-label="Filter works by canvas ratio">
              <option value="all">All Ratios</option>
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
              <option value="square">Square</option>
              <option value="slim-vertical">Slim Vertical</option>
              <option value="panoramic">Panoramic</option>
            </select>
            <span class="archive-count" id="archive-count">${totalCount} / ${totalCount} works</span>
          </div>`;
}

function renderArchiveEmpty() {
  return `        <div class="archive-empty" id="archive-empty" hidden>
          <p>No studio works match your current SKU, keyword, or ratio filter.</p>
          <button class="btn btn-ghost-light btn-sm" id="archive-reset-btn" type="button">Reset Filters</button>
        </div>`;
}

function renderSizeMatrixHtml() {
  return business.standardSizes
    .map(
      (s) => `              <button class="size-cell" type="button" data-preview-size="${esc(s.key)}">
                <span class="sz-in">${s.w} &times; ${s.h}&Prime;</span>
                <span class="sz-cm">${inchToCm(s.w)} &times; ${inchToCm(s.h)} cm &rarr;</span>
              </button>`
    )
    .join("\n");
}

function renderInquirySection({
  chapterTag = "Direct Trade Desk",
  headingHtml = 'Request Your <em>Trade Price Sheet.</em>',
  introCopy = "Send your gallery, studio, or project brief below. Every inquiry goes directly to Jayce with your work email preserved for one-click reply.",
  railCopy = "Request 1 to 2 paid evaluation samples, an assorted 10-piece gallery order, or a multi-room custom specification. We reply with confidential FOB pricing across our 14 standard sizes and real studio painter availability.",
  defaultBuyerType = "",
  prefillSku = "",
  waText = DEFAULT_WA_TEXT,
}) {
  const buyerOptions = [
    "Art Gallery / Retail Shop",
    "Interior Designer / Home Staging",
    "Frame Shop / Art Wholesaler",
    "Hospitality / Contract Project",
    "Online Wall Art Brand / Dropship",
    "Other Trade Buyer",
  ]
    .map(
      (opt) =>
        `                    <option value="${esc(opt)}"${opt === defaultBuyerType ? " selected" : ""}>${esc(opt)}</option>`
    )
    .join("\n");

  return `    <section class="chapter grain-surface theme-dark" id="inquiry">
      <div class="container">
        <div class="chapter-header">
          <div>
            <div class="chapter-tag">${esc(chapterTag)}</div>
            <h2 class="chapter-title">${headingHtml}</h2>
          </div>
          <p class="chapter-note">${esc(introCopy)}</p>
        </div>

        <div class="inquiry-layout">
          <aside class="desk-rail">
            <p>${esc(railCopy)}</p>
            <div class="desk-ledger">
              <div class="desk-row">
                <div class="desk-row-k">Trade Email</div>
                <div class="desk-row-v"><a href="mailto:${esc(business.contact.publicEmail)}">${esc(business.contact.publicEmail)}</a></div>
              </div>
              <div class="desk-row">
                <div class="desk-row-k">WhatsApp Direct</div>
                <div class="desk-row-v">
                  <a id="desk-wa-link" href="${esc(waUrl(waText))}" target="_blank" rel="noopener noreferrer">${esc(business.contact.whatsappDisplay)} &rarr;</a>
                </div>
              </div>
              <div class="desk-row">
                <div class="desk-row-k">Studio Location</div>
                <div class="desk-row-v">${esc(business.contact.locationFull)}</div>
              </div>
              <div class="desk-row">
                <div class="desk-row-k">What We Send Back</div>
                <div class="desk-row-v desk-row-sub">Private FOB Shenzhen / Shanghai price tiers (14 standard sizes), paid sample + air freight estimate, and confirmed studio production window.</div>
              </div>
            </div>
          </aside>

          <div class="inquiry-sheet">
            <div class="inquiry-sheet-head">
              <h3>Trade Inquiry Brief</h3>
              <span class="micro" style="color:var(--ink-muted);">Direct to ${esc(business.contact.contactPerson)}</span>
            </div>

            <form id="trade-inquiry-form" method="post" action="/api/inquiry" data-default-buyer-type="${esc(defaultBuyerType)}" data-page-sku="${esc(prefillSku)}" novalidate>
              <noscript>
                <p class="form-status show error" style="margin:0 0 18px;">JavaScript is required for Cloudflare Turnstile verification on this form. Please email <a href="mailto:${esc(business.contact.publicEmail)}" style="text-decoration:underline;">${esc(business.contact.publicEmail)}</a> or message <a href="${esc(waUrl(waText))}" style="text-decoration:underline;">WhatsApp ${esc(business.contact.whatsappDisplay)}</a> directly.</p>
              </noscript>
              <div class="form-grid">
                <div class="field">
                  <label for="f-name">Full Name <span class="req">*</span></label>
                  <input id="f-name" name="name" type="text" required autocomplete="name" placeholder="e.g. Claire Bennett" maxlength="100" />
                </div>

                <div class="field">
                  <label for="f-email">Work Email <span class="req">*</span></label>
                  <input id="f-email" name="email" type="email" required autocomplete="email" placeholder="claire@studio-gallery.com" maxlength="160" />
                </div>

                <div class="field">
                  <label for="f-company">Gallery / Studio / Company <span class="req">*</span></label>
                  <input id="f-company" name="company" type="text" required autocomplete="organization" placeholder="e.g. Mercer Interior Studio" maxlength="140" />
                </div>

                <div class="field">
                  <label for="f-type">Business Profile <span class="req">*</span></label>
                  <select id="f-type" name="buyerType" required>
                    <option value="">Select business type</option>
${buyerOptions}
                  </select>
                </div>

                <div class="field">
                  <label for="f-country">Destination Market <span class="req">*</span></label>
                  <select id="f-country" name="country" required>
                    <option value="">Select country</option>
                    <option value="United States (US)">United States (US)</option>
                    <option value="Canada (CA)">Canada (CA)</option>
                    <option value="United Kingdom (GB)">United Kingdom (GB)</option>
                    <option value="Australia (AU)">Australia (AU)</option>
                    <option value="Germany (DE)">Germany (DE)</option>
                    <option value="France (FR)">France (FR)</option>
                    <option value="Netherlands (NL)">Netherlands (NL)</option>
                    <option value="Other Europe / International">Other Europe / International</option>
                  </select>
                </div>

                <div class="field">
                  <label for="f-qty">Estimated Volume <span class="req">*</span></label>
                  <select id="f-qty" name="quantity" required>
                    <option value="">Select estimated volume</option>
                    <option value="1-2 pcs (Paid Sample Evaluation)">1–2 pcs (Paid Sample Evaluation)</option>
                    <option value="10-25 pcs (Initial Wholesale MOQ)">10–25 pcs (Initial Wholesale MOQ)</option>
                    <option value="26-100 pcs (Bulk / Multi-Room Order)">26–100 pcs (Bulk / Multi-Room Order)</option>
                    <option value="100+ pcs (Confirm Studio Schedule)">100+ pcs (Confirm Studio Schedule)</option>
                  </select>
                </div>

                <div class="field field-full">
                  <label for="f-mounting">Preferred Mounting / Delivery</label>
                  <select id="f-mounting" name="mounting">
                    <option value="Gallery-Wrapped Stretched Canvas (Standard · Ready to Hang)">Gallery-Wrapped Stretched Canvas (Standard · Ready to Hang)</option>
                    <option value="Unstretched Rolled Canvas (Protective Tube)">Unstretched Rolled Canvas (Protective Tube)</option>
                    <option value="Optional Outer Float Frame (Custom Quote)">Optional Outer Float Frame (Custom Quote)</option>
                    <option value="Mixed / Undecided">Mixed / Undecided</option>
                  </select>
                </div>

                <div class="field field-full">
                  <label for="f-skus">Shortlisted Works / Spec Sheet (Optional)</label>
                  <input id="f-skus" name="skus" type="text" value="${esc(prefillSku)}" placeholder="Auto-filled from your Spec Sheet, or enter SKUs (e.g. PA-A06 24x36, PA-F06 30x24)" maxlength="300" />
                  <span class="field-note" id="sku-field-note">Tip: Add paintings across any page to keep them saved in your Spec Sheet automatically.</span>
                </div>

                <div class="field field-full">
                  <label for="f-message">Sizes, Project Schedule &amp; Notes <span class="req">*</span></label>
                  <textarea id="f-message" name="message" required maxlength="2500" placeholder="Share preferred canvas dimensions, quantity per style, target ship date, or custom colour and framing questions..."></textarea>
                </div>

                <div class="hp-field" aria-hidden="true">
                  <label for="f-hp">Leave empty</label>
                  <input id="f-hp" name="website_hp" type="text" tabindex="-1" autocomplete="off" />
                </div>

                <div class="field field-full">
                  <div class="turnstile-wrap">
                    <div id="turnstile-widget"></div>
                  </div>
                </div>

                <div class="field field-full">
                  <div class="form-foot">
                    <button id="submit-btn" class="btn btn-sienna" type="submit">Send Trade Inquiry</button>
                    <span class="field-note">Protected by Cloudflare Turnstile · Direct Reply-To</span>
                  </div>
                  <div id="form-status" class="form-status" role="status" aria-live="polite"></div>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>`;
}

function renderQuickBriefWidget({
  defaultBuyerType = "Art Gallery / Retail Shop",
  defaultVolume = "10-25 pcs (Initial Wholesale MOQ)",
  defaultMounting = "Gallery-Wrapped Stretched Canvas (Standard · Ready to Hang)",
  defaultSizeBand = 'Feature 24×36"–36×54"',
  pageLabel = "Studio Homepage",
  chapterTag = "3-Step Quick Trade Brief",
  headingHtml = "Configure a <em>10-Second Trade Brief.</em>",
  introCopy = "Pick your order tier, mounting format, and target size band to pre-fill the inquiry form below or message Jayce on WhatsApp with exact project context.",
}) {
  const buyerOptions = [
    "Art Gallery / Retail Shop",
    "Interior Designer / Home Staging",
    "Frame Shop / Art Wholesaler",
    "Hospitality / Contract Project",
    "Online Wall Art Brand / Dropship",
    "Other Trade Buyer",
  ];
  const volumeOptions = [
    { label: "1–2 Paid Samples", value: "1-2 pcs (Paid Sample Evaluation)" },
    { label: "10–25 Assorted MOQ", value: "10-25 pcs (Initial Wholesale MOQ)" },
    { label: "26–100 Bulk / Rooms", value: "26-100 pcs (Bulk / Multi-Room Order)" },
    { label: "100+ Project Schedule", value: "100+ pcs (Confirm Studio Schedule)" },
  ];
  const mountOptions = [
    { label: "Gallery Wrap (Standard)", value: "Gallery-Wrapped Stretched Canvas (Standard · Ready to Hang)" },
    { label: "Rolled Canvas (Tube)", value: "Unstretched Rolled Canvas (Protective Tube)" },
    { label: "Optional Float Frame", value: "Optional Outer Float Frame (Custom Quote)" },
  ];
  const sizeOptions = [
    'Accent 8×10"–16×24"',
    'Feature 24×36"–36×54"',
    'Panoramic 48×24"–60×30"',
    "Custom / Multi-Room",
  ];

  const initialWa = waUrl(
    `Hi Jayce, I visited impastocanvas.com (${pageLabel}) and would like private FOB wholesale pricing, mounting options, and studio schedule details.`
  );

  return `    <section class="quick-brief-band grain-surface theme-linen" id="quick-brief" data-quick-brief data-page-label="${esc(pageLabel)}">
      <div class="container">
        <div class="qb-shell">
          <div class="qb-head">
            <div>
              <div class="chapter-tag">${esc(chapterTag)}</div>
              <h2 class="qb-title">${headingHtml}</h2>
            </div>
            <p class="qb-intro">${esc(introCopy)}</p>
          </div>

          <div class="qb-steps">
            <div class="qb-step">
              <div class="qb-step-label">01 · Profile &amp; Volume</div>
              <label class="sr-only" for="qb-buyer-select">Business Profile</label>
              <select class="qb-select" id="qb-buyer-select" data-qb-buyer>
${buyerOptions
  .map((opt) => `                <option value="${esc(opt)}"${opt === defaultBuyerType ? " selected" : ""}>${esc(opt)}</option>`)
  .join("\n")}
              </select>
              <div class="qb-chips" role="group" aria-label="Select estimated order volume">
${volumeOptions
  .map(
    (v) =>
      `                <button class="qb-chip${v.value === defaultVolume ? " active" : ""}" type="button" data-qb-volume="${esc(v.value)}" aria-pressed="${v.value === defaultVolume ? "true" : "false"}">${esc(v.label)}</button>`
  )
  .join("\n")}
              </div>
            </div>

            <div class="qb-step">
              <div class="qb-step-label">02 · Mounting Format</div>
              <div class="qb-chips qb-chips-stack" role="group" aria-label="Select preferred mounting format">
${mountOptions
  .map(
    (m) =>
      `                <button class="qb-chip${m.value === defaultMounting ? " active" : ""}" type="button" data-qb-mount="${esc(m.value)}" aria-pressed="${m.value === defaultMounting ? "true" : "false"}">${esc(m.label)}</button>`
  )
  .join("\n")}
              </div>
            </div>

            <div class="qb-step">
              <div class="qb-step-label">03 · Target Size Band</div>
              <div class="qb-chips" role="group" aria-label="Select target canvas size band">
${sizeOptions
  .map(
    (s) =>
      `                <button class="qb-chip${s === defaultSizeBand ? " active" : ""}" type="button" data-qb-size="${esc(s)}" aria-pressed="${s === defaultSizeBand ? "true" : "false"}">${esc(s)}</button>`
  )
  .join("\n")}
              </div>
              <a class="qb-tool-link" href="${esc(refTool.url)}">Need exact wall math? Open 60%–75% Sizing Tool &rarr;</a>
            </div>
          </div>

          <div class="qb-foot">
            <p class="qb-summary" data-qb-summary><strong>Selected Brief:</strong> ${esc(defaultBuyerType)} · ${esc(defaultVolume)} · ${esc(defaultMounting)} · ${esc(defaultSizeBand)}</p>
            <div class="qb-actions">
              <button class="btn btn-sienna" type="button" data-qb-apply>Pre-Fill Inquiry Form &darr;</button>
              <a class="btn btn-ghost-light" data-qb-wa href="${esc(initialWa)}" target="_blank" rel="noopener noreferrer">Send Brief on WhatsApp &rarr;</a>
            </div>
          </div>
          <noscript>
            <p class="field-note" style="margin:12px 0 0;">JavaScript is required for interactive brief pre-fill. Use the WhatsApp link above or email <a href="mailto:${esc(business.contact.publicEmail)}" class="inline-text-link">${esc(business.contact.publicEmail)}</a> with your specs.</p>
          </noscript>
        </div>
      </div>
    </section>`;
}

function renderFooter({ includeConsentLink = true } = {}) {
  const colLinks = business.collectionsMeta
    .map((c) => `          <a href="${esc(c.url)}">${esc(c.label)}</a>`)
    .join("\n");
  const tradeLinks = business.tradePages
    .map((t) => `          <a href="${esc(t.url)}">${esc(t.label)}</a>`)
    .join("\n");

  return `  <footer class="site-footer">
    <div class="container">
      <div class="footer-monument" aria-hidden="true">IMPASTO CANVAS</div>
      <div class="footer-cols">
        <div class="footer-col">
          <h4>${esc(business.siteName)}</h4>
          <p>${esc(business.studio.identity)}</p>
          <p class="footer-markets">${esc(business.studio.marketCodes)} · FOB Shenzhen / Shanghai</p>
        </div>
        <div class="footer-col">
          <h4>Collections</h4>
${colLinks}
          <a href="/#archive">All ${artworks.length} Studio Works</a>
        </div>
        <div class="footer-col">
          <h4>Trade Buyers &amp; Guides</h4>
${tradeLinks}
          <a href="${esc(refTool.url)}">Sizing &amp; Packing Tool</a>
          <a href="/guides/impasto-vs-giclee-gel-overprint/">Procurement Guides</a>
          <a href="/wholesale-faq/">Wholesale FAQ &amp; Sizes</a>
        </div>
        <div class="footer-col">
          <h4>Direct Desk</h4>
          <a href="mailto:${esc(business.contact.publicEmail)}">${esc(business.contact.publicEmail)}</a>
          <a href="${esc(waUrl(DEFAULT_WA_TEXT))}" target="_blank" rel="noopener noreferrer">WhatsApp: ${esc(business.contact.whatsappDisplay)}</a>
          <p>${esc(business.contact.locationFull)}</p>
          <a href="/llms.txt">AI Index (llms.txt)</a>${GA4_ID && includeConsentLink ? '\n          <button class="footer-consent-btn" id="open-consent-prefs" type="button">Privacy &amp; Analytics</button>' : ""}
        </div>
      </div>
      <div class="footer-bottom">
        <span>&copy; 2026 ${esc(business.siteName)} · Family-Run Hand-Painting Studio</span>
        <span>100% Human Artists · Gallery-Wrapped Stretched Canvas · Trade Terms Verified ${esc(business.updatedAt)}</span>
      </div>
    </div>
  </footer>`;
}

function renderInteractiveOverlays() {
  return `  <!-- FULL-SCREEN EXHIBITION & ROOM-SCALE OVERLAY -->
  <div class="exhibit-overlay" id="exhibit-overlay" role="dialog" aria-modal="true" aria-hidden="true" aria-labelledby="exhibit-title">
    <div class="exhibit-bar">
      <div class="exhibit-bar-left">
        <span style="color:var(--brass);" id="exhibit-sku">PA-A06</span>
        <span style="opacity:0.35;">/</span>
        <span id="exhibit-series">Abstract &amp; Textured</span>
      </div>

      <div class="exhibit-mode-tabs" role="tablist" aria-label="Inspection mode">
        <button class="exhibit-mode-btn active" id="mode-loupe-btn" type="button" role="tab" aria-selected="true">01 · Texture Loupe</button>
        <button class="exhibit-mode-btn" id="mode-room-btn" type="button" role="tab" aria-selected="false">02 · View in Room</button>
      </div>

      <div class="exhibit-bar-right">
        <button class="exhibit-icon-btn" id="exhibit-prev" type="button" aria-label="Previous artwork">&larr; Prev</button>
        <button class="exhibit-icon-btn" id="exhibit-next" type="button" aria-label="Next artwork">Next &rarr;</button>
        <button class="exhibit-icon-btn" id="exhibit-close" type="button" aria-label="Close overlay">&times; Close</button>
      </div>
    </div>

    <div class="exhibit-body">
      <div class="exhibit-stage">
        <div class="loupe-wrap" id="loupe-wrap">
          <img id="exhibit-img" src="${BLANK_IMG}" alt="Artwork brushwork inspection preview" />
        </div>
        <div class="stage-hint" id="loupe-hint">Hover over canvas for 2.6&times; impasto brushstroke loupe</div>

        <div class="room-stage" id="room-stage" data-room="living" data-light="daylight" data-room-living="${esc(imgUrl("/images/rooms/room-living.webp"))}" data-room-console="${esc(imgUrl("/images/rooms/room-console.webp"))}" data-room-suite="${esc(imgUrl("/images/rooms/room-suite.webp"))}">
          <div class="room-viewport" id="room-viewport">
            <div class="room-scene-frame" id="room-scene-frame">
              <img class="room-bg-photo" id="room-bg-photo" src="${BLANK_IMG}" data-default-src="${esc(imgUrl("/images/rooms/room-living.webp"))}" alt="Sunlit European living room with 86-inch linen sofa" width="1248" height="832" decoding="async" />
              <div class="room-spotlight-overlay" aria-hidden="true"></div>
              <div class="room-art-anchor" id="room-art-anchor">
                <div class="room-dim-x" id="room-dim-x">24 in / 61 cm</div>
                <div class="room-dim-y" id="room-dim-y">36 in / 91 cm</div>
                <div class="room-art-frame" id="room-art-frame" data-mount="gallery-wrap">
                  <img id="room-img" src="${BLANK_IMG}" alt="Scaled artwork in room preview" />
                </div>
              </div>
            </div>
          </div>

          <div class="room-hud-bar">
            <div class="room-quick-tabs" role="tablist" aria-label="Switch interior room">
              <button class="room-quick-btn active" type="button" role="tab" aria-selected="true" data-room-scene="living">01 · Living Room</button>
              <button class="room-quick-btn" type="button" role="tab" aria-selected="false" data-room-scene="console">02 · Console Salon</button>
              <button class="room-quick-btn" type="button" role="tab" aria-selected="false" data-room-scene="suite">03 · Hotel Suite</button>
            </div>
            <div class="room-scale-caption" id="room-scale-caption">Room preview reference · Sofa 86&Prime; (218 cm)</div>
          </div>
        </div>
      </div>

      <aside class="exhibit-panel">
        <div>
          <div class="micro" style="color:var(--dark-muted);">Hand-Painted Oil &amp; Acrylic Impasto</div>
          <h3 class="exhibit-title" id="exhibit-title">Neutral Study</h3>
          <p class="exhibit-note" id="exhibit-note"></p>
          <p class="exhibit-framed-note" id="exhibit-framed-note" hidden>Display frame shown in photo. Standard FOB delivery is unframed gallery-wrapped canvas on solid wood bars; optional outer float frames are quoted separately.</p>
          <a class="link-rule exhibit-detail-link" id="exhibit-detail-link" href="/artworks/pa-a06-neutral-study/">Open Full Artwork Page &rarr;</a>
        </div>

        <div class="panel-block">
          <div class="panel-label-row">
            <div class="panel-label" id="size-panel-label">Scale Dimension (Matched Ratio)</div>
            <button class="size-mode-toggle" id="size-mode-toggle" type="button">All 14 Std Sizes</button>
          </div>
          <div class="chip-grid" id="exhibit-sizes"></div>
          <p class="size-scale-hint" id="size-scale-hint">Full artwork scales proportionally without cropping.</p>
        </div>

        <div class="panel-block">
          <div class="panel-label">Mounting &amp; Optional Framing</div>
          <div class="mount-stack" id="exhibit-mounts">
            <button class="mount-btn active" type="button" data-mount="gallery-wrap" data-mount-label="Gallery Wrap (Standard)">
              <span>Gallery-Wrapped Stretched</span>
              <small>Standard</small>
            </button>
            <button class="mount-btn" type="button" data-mount="rolled" data-mount-label="Unstretched Rolled Canvas">
              <span>Unstretched Rolled Canvas</span>
              <small>Tube Ship</small>
            </button>
            <button class="mount-btn" type="button" data-mount="float-black" data-mount-label="Optional Black Float Frame">
              <span>Matte Black Float Frame</span>
              <small>Custom Quote</small>
            </button>
            <button class="mount-btn" type="button" data-mount="float-champagne" data-mount-label="Optional Champagne Float Frame">
              <span>Champagne Float Frame</span>
              <small>Custom Quote</small>
            </button>
            <button class="mount-btn" type="button" data-mount="float-oak" data-mount-label="Optional Oak Float Frame">
              <span>Natural Oak Float Frame</span>
              <small>Custom Quote</small>
            </button>
          </div>
        </div>

        <div class="panel-block" id="room-scene-block">
          <div class="panel-label">Interior Room Setting</div>
          <div class="room-scene-grid">
            <button class="room-opt-btn active" type="button" data-room-scene="living">
              <span>Living Room</span>
              <small>86&Prime; Sofa</small>
            </button>
            <button class="room-opt-btn" type="button" data-room-scene="console">
              <span>Console Salon</span>
              <small>72&Prime; Credenza</small>
            </button>
            <button class="room-opt-btn" type="button" data-room-scene="suite">
              <span>Hotel Suite</span>
              <small>78&Prime; King Bed</small>
            </button>
          </div>
          <div class="lighting-row">
            <span class="micro" style="color:var(--dark-muted);font-size:9.5px;">Lighting</span>
            <div class="lighting-btns">
              <button class="opt-btn active" type="button" data-room-light="daylight">Daylight</button>
              <button class="opt-btn" type="button" data-room-light="spotlight">Gallery Spot</button>
            </div>
          </div>
        </div>

        <div class="exhibit-cta-stack">
          <button class="btn btn-sienna" id="exhibit-add-spec" type="button">+ Add to Spec Sheet</button>
          <a class="btn btn-ghost-dark" id="exhibit-wa-link" href="${esc(waUrl(DEFAULT_WA_TEXT))}" target="_blank" rel="noopener noreferrer">Inquire via WhatsApp</a>
        </div>
      </aside>
    </div>
  </div>

  <div class="loupe-lens" id="loupe-lens" aria-hidden="true"></div>

  <div class="drawer-backdrop" id="drawer-backdrop"></div>
  <aside class="spec-drawer" id="spec-drawer" aria-hidden="true" aria-label="Trade Spec Sheet">
    <div class="drawer-head">
      <div>
        <div class="micro" style="color:var(--brass);">Shortlisted Artworks</div>
        <h3>Trade Spec Sheet</h3>
      </div>
      <button class="exhibit-icon-btn" id="close-drawer-btn" type="button">&times; Close</button>
    </div>
    <div class="drawer-body" id="drawer-body"></div>
    <div class="drawer-foot">
      <button class="btn btn-sienna" id="drawer-to-form" type="button">Attach to Inquiry Form</button>
      <a class="btn btn-ghost-dark" id="drawer-to-wa" href="${esc(waUrl(DEFAULT_WA_TEXT))}" target="_blank" rel="noopener noreferrer">Send Spec Sheet on WhatsApp</a>
    </div>
  </aside>`;
}

function renderConsentBar() {
  if (!GA4_ID) return "";
  return `  <div class="consent-bar" id="consent-bar" role="dialog" aria-label="Analytics privacy preference" hidden>
    <div class="container consent-inner">
      <p class="consent-copy">We use privacy-focused analytics to understand which collections and sizing guides help European trade buyers most. No advertising or retargeting cookies are used.</p>
      <div class="consent-actions">
        <button class="btn btn-sienna btn-sm" id="consent-accept" type="button">Accept Analytics</button>
        <button class="btn btn-ghost-dark btn-sm" id="consent-decline" type="button">Decline</button>
      </div>
    </div>
  </div>`;
}

function renderScripts({ includeConsentBar = true } = {}) {
  return `${includeConsentBar ? renderConsentBar() : ""}
  <script src="/app.js?v=${JS_VER}" defer></script>
</body>
</html>`;
}

// ============================================================
// 1. BUILD HOMEPAGE (/)
// ============================================================
function buildHomePage() {
  const title = "Wholesale Hand-Painted Oil Paintings | Impasto Canvas Studio";
  const description =
    "Family-run studio in Guangdong, China supplying hand-painted heavy-impasto oil and acrylic canvases on gallery-wrapped solid wood bars. MOQ 10 assorted, 1–2 paid samples, FOB Shenzhen/Shanghai.";
  const canonical = `${SITE_URL}/`;

  const homeVideos = [videoById.get("1T1OOujCn7o"), videoById.get("iK8MzyYe9Ho")].filter(Boolean);
  const graph = [
    orgNode(),
    websiteNode(),
    {
      "@type": "CollectionPage",
      "@id": `${canonical}#webpage`,
      url: canonical,
      name: title,
      description,
      inLanguage: "en",
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#organization` },
      hasPart: business.collectionsMeta.map((c) => ({
        "@type": "CollectionPage",
        name: c.label,
        url: absUrl(c.url),
      })),
    },
    ...homeVideos.map((v) => videoObjectNode(canonical, v)),
  ];

  const plinthSkuLabels = {
    abstract: "PA-A01–A04, A06–A07",
    floral: "PA-F01–F08, PA-A08",
    landscape: "PA-L01–L08, PA-A05",
  };

  const plinthHtml = business.collectionsMeta
    .map((c) => {
      const list = artworksByCollection.get(c.id) || [];
      const cover = artworkBySku.get(c.coverSku) || list[0];
      const coverThumb = getThumbMeta(cover);
      const skuRange = plinthSkuLabels[c.id] || `${list.length} Works`;
      return `          <article class="series-plinth" data-series-card="${esc(c.id)}">
            <div class="plinth-frame-wrap" data-open-sku="${esc(cover.code)}" role="button" tabindex="0" aria-label="Preview ${esc(cover.code)} ${esc(cover.name)}">
              <div class="canvas-3d" data-tilt>
                <img src="${esc(coverThumb.src)}" alt="${esc(cover.imageAlt)}" width="${coverThumb.width}" height="${coverThumb.height}" loading="lazy" decoding="async" />
                <div class="raking-sheen"></div>
              </div>
            </div>
            <div class="plinth-meta">
              <div class="plinth-top">
                <span>No. ${esc(c.index)} · ${pad2(list.length)} Works</span>
                <span>${esc(skuRange)}</span>
              </div>
              <h3 class="plinth-name"><a href="${esc(c.url)}">${esc(c.label)}</a></h3>
              <p class="plinth-desc">${esc(c.homeSummary)}</p>
              <div class="plinth-actions">
                <a class="link-rule plinth-cta" href="${esc(c.url)}">Explore ${esc(c.label.split(" ")[0])} &rarr;</a>
                <button class="plinth-filter-btn" type="button" data-filter-jump="${esc(c.id)}">Filter Below</button>
              </div>
            </div>
          </article>`;
    })
    .join("\n\n");

  const filterBtnsHtml = [
    `<button class="tab-btn active" type="button" role="tab" aria-selected="true" data-filter="all">All Works · ${artworks.length}</button>`,
    ...business.collectionsMeta.map((c) => {
      const count = (artworksByCollection.get(c.id) || []).length;
      return `<button class="tab-btn" type="button" role="tab" aria-selected="false" data-filter="${esc(c.id)}">${esc(c.label)} · ${pad2(count)}</button>`;
    }),
  ].join("\n            ");

  const tradeCardsHtml = pages.trade
    .map(
      (t, idx) => `          <article class="trade-pathway-card">
            <div class="trade-pathway-num">0${idx + 1}</div>
            <h3><a href="${esc(t.url)}">${esc(t.eyebrow.replace(/^For /, ""))}</a></h3>
            <p>${esc(t.metaDescription)}</p>
            <a class="link-rule" href="${esc(t.url)}">Read Trade Guide &rarr;</a>
          </article>`
    )
    .join("\n");

  const hero640 = imgUrl("/images/PA-A03-640.webp");
  const hero1000 = imgUrl("/images/PA-A03.webp");
  const heroSrcset = `${hero640} 640w, ${hero1000} 1000w`;

  const html = `${renderHead({
    title,
    description,
    canonicalPath: "/",
    ogImage: "/images/PA-A03.webp",
    ogImageAlt: artworkBySku.get("PA-A03").imageAlt,
    ogWidth: 1000,
    ogHeight: 930,
    preloadImage: "/images/PA-A03.webp",
    preloadImageSrcset: heroSrcset,
    preloadImageSizes: "100vw",
    jsonLdGraph: graph,
  })}
<body>
${renderHeader("/")}

  <main id="top">
    <!-- CHAPTER 00 · FULL-BLEED DARK EDITORIAL HERO -->
    <section class="hero grain-surface theme-dark">
      <div class="hero-bg" id="hero-parallax">
        <img class="hero-bg-img" src="${esc(hero1000)}" srcset="${esc(heroSrcset)}" sizes="100vw" alt="Close-up palette-knife impasto paint texture on PA-A03 Gilded Mosaic canvas" width="1000" height="930" fetchpriority="high" />
        <div class="hero-bg-scrim"></div>
      </div>

      <div class="container hero-content">
        <div>
          <div class="chapter-tag">Family-Run Painting Studio · B2B Trade Only</div>
          <h1 class="hero-title">
            PAINTED BY HAND.<br />
            <em>Sculpted in relief.</em>
          </h1>
          <p class="hero-copy">
            Our family-run studio in Dongguan, China supplies hand-painted heavy-impasto oil and acrylic canvases directly to art galleries, custom frame shops, interior designers, and hotel buyers across North America, Europe, and Australia. Every standard canvas arrives stretched on kiln-dried solid wood bars and ready to hang.
          </p>
          <div class="hero-actions">
            <a class="btn btn-sienna" href="#archive">Explore ${artworks.length} Works</a>
            <a class="link-rule" href="#inquiry">Request Private Price Sheet &rarr;</a>
          </div>
        </div>

        <aside class="hero-plate" aria-label="Featured studio work">
          <div class="hero-plate-head">
            <span>Featured Impasto</span>
            <span>PA-A03</span>
          </div>
          <div class="hero-plate-title"><a href="/artworks/pa-a03-gilded-mosaic/">Gilded Mosaic</a></div>
          <p class="hero-plate-sub">Heavy palette-knife squares · Bronze, raw umber &amp; gold-toned metallic accents</p>
          <div class="hero-plate-actions">
            <button class="link-rule" type="button" data-open-sku="PA-A03">Inspect Brushwork &rarr;</button>
          </div>
        </aside>
      </div>

      <div class="hero-ledger">
        <div class="container hero-ledger-grid">
          <div class="ledger-cell">
            <div class="ledger-k">100% Human Artists</div>
            <div class="ledger-v">Oil &amp; acrylic impasto · ~4–5 pcs / painter / day</div>
          </div>
          <div class="ledger-cell">
            <div class="ledger-k">Gallery Wrap Standard</div>
            <div class="ledger-v">Solid wood stretcher bars · Ready to hang</div>
          </div>
          <div class="ledger-cell">
            <div class="ledger-k">MOQ 10 Assorted</div>
            <div class="ledger-v">1–2 paid evaluation samples · Freight quoted separately</div>
          </div>
          <div class="ledger-cell">
            <div class="ledger-k">15–25 Days Production</div>
            <div class="ledger-v">FOB Shenzhen / Shanghai · Confirmed before deposit</div>
          </div>
        </div>
      </div>
    </section>

${renderQuickBriefWidget({
  defaultBuyerType: "Art Gallery / Retail Shop",
  defaultVolume: "10-25 pcs (Initial Wholesale MOQ)",
  defaultMounting: "Gallery-Wrapped Stretched Canvas (Standard · Ready to Hang)",
  defaultSizeBand: 'Feature 24×36"–36×54"',
  pageLabel: "Studio Homepage",
})}

    <!-- CHAPTER 01 · THREE SERIES IN TEXTURE -->
    <section class="chapter grain-surface theme-linen" id="series">
      <div class="container">
        <div class="chapter-header">
          <div>
            <div class="chapter-tag">01 / Curated Collections</div>
            <h2 class="chapter-title">Three Series in <em>Texture.</em></h2>
          </div>
          <p class="chapter-note">
            Move across any canvas to catch raking light along the gallery-wrapped edge, open a full collection page, or click a painting for 2.6&times; brushwork loupe and room-scale preview.
          </p>
        </div>

        <div class="series-stage">
${plinthHtml}
        </div>
      </div>
    </section>

    <!-- CHAPTER 02 · FULL ARCHIVE (STATICALLY PRE-RENDERED FOR SEARCH & AI CRAWLERS) -->
    <section class="chapter archive-section grain-surface theme-linen" id="archive">
      <div class="container">
        <div class="chapter-header">
          <div>
            <div class="chapter-tag">02 / Studio Archive</div>
            <h2 class="chapter-title">Twenty-Four <em>Ready References.</em></h2>
          </div>
          <p class="chapter-note">
            Every work below is painted by hand to order in your chosen dimension. Open any painting page for full proportions and procurement notes, or inspect brushwork at 2.6&times; across three furnished interior rooms.
          </p>
        </div>

        <div class="archive-bar">
          <div class="tab-nav" role="tablist" aria-label="Filter archive by collection">
            ${filterBtnsHtml}
          </div>
${renderArchiveTools(artworks.length)}
        </div>

        <div class="archive-grid" id="archive-grid" aria-live="polite">
${artworks.map(renderArtworkCard).join("\n")}
        </div>
${renderArchiveEmpty()}
      </div>
    </section>

    <!-- CHAPTER 02B · BUYER PATHWAYS (DEDICATED TRADE LANDING PAGES) -->
    <section class="chapter trade-pathways-section grain-surface theme-linen">
      <div class="container">
        <div class="chapter-header">
          <div>
            <div class="chapter-tag">Trade Programs</div>
            <h2 class="chapter-title">Direct Supply by <em>Buyer Profile.</em></h2>
          </div>
          <p class="chapter-note">
            Galleries, framers, designers, and hotel procurement teams buy under different schedules and mounting rules. Read the dedicated ordering guide matched to your business.
          </p>
        </div>

        <div class="trade-pathway-grid">
${tradeCardsHtml}
        </div>

        <div class="guides-strip-block">
          <div class="guides-strip-head">
            <div>
              <div class="chapter-tag">Trade Guides &amp; Reference Tool</div>
              <h3 class="guides-strip-title">Verify Craft, Sizing &amp; <em>Export Specs.</em></h3>
            </div>
            <a class="link-rule" href="${esc(refTool.url)}">Open Wall Sizing &amp; Packing Tool &rarr;</a>
          </div>
          <div class="guides-strip-grid">
            <article class="guide-mini-card guide-mini-featured">
              <div class="trade-pathway-num">Tool</div>
              <h4><a href="${esc(refTool.url)}">60%–75% Wall Sizing Calculator &amp; Mounting Matrix</a></h4>
              <p>Convert inches to centimetres, match 14 standard sizes to sofas, king beds, and corridors, and download CC-BY-4.0 CSV/JSON tables.</p>
              <a class="link-rule" href="${esc(refTool.url)}">Launch Tool &rarr;</a>
            </article>
${guides
  .map(
    (g, idx) => `            <article class="guide-mini-card">
              <div class="trade-pathway-num">0${idx + 1}</div>
              <h4><a href="${esc(g.url)}">${esc(g.h1)}</a></h4>
              <p>${esc(g.summary)}</p>
              <a class="link-rule" href="${esc(g.url)}" aria-label="Read guide: ${esc(g.h1)}">Read Guide &rarr;</a>
            </article>`
  )
  .join("\n")}
          </div>
        </div>
      </div>
    </section>

    <!-- CHAPTER 03 · THE STUDIO (INTERACTIVE 3-STAGE HAND-PAINTING CHOREOGRAPHY) -->
    <section class="chapter grain-surface theme-dark" id="studio">
      <div class="container">
        <div class="chapter-header">
          <div>
            <div class="chapter-tag">03 / The Studio</div>
            <h2 class="chapter-title">Made Slowly. <em>Built by Hand.</em></h2>
          </div>
          <p class="chapter-note">
            Every painting starts from raw primed canvas without digital giclée base layers. Step through how our studio builds genuine raised impasto texture through to export carton packing.
          </p>
        </div>

        <div class="craft-layout">
          <div class="craft-stage-box">
            <div class="craft-stage-top">
              <span class="micro" id="craft-stage-label" style="color:var(--brass);">Stage 03 · Palette-Knife Impasto</span>
              <div class="craft-switcher" aria-label="Choose studio canvas specimen">
                <button class="craft-work-btn active" type="button" data-craft-src="${esc(imgUrl("/images/PA-A04.webp"))}" data-craft-name="PA-A04 · Textured Bloom">PA-A04</button>
                <button class="craft-work-btn" type="button" data-craft-src="${esc(imgUrl("/images/PA-A06.webp"))}" data-craft-name="PA-A06 · Neutral Study">PA-A06</button>
                <button class="craft-work-btn" type="button" data-craft-src="${esc(imgUrl("/images/PA-F06.webp"))}" data-craft-name="PA-F06 · Golden Branch">PA-F06</button>
              </div>
            </div>

            <div class="craft-canvas-viewport">
              <div class="craft-canvas-frame" id="craft-canvas-frame" data-stage="3">
                <img id="craft-img" src="${esc(imgUrl("/images/PA-A04.webp"))}" alt="Studio craft specimen PA-A04 Textured Bloom showing heavy white palette-knife impasto" width="665" height="1000" loading="lazy" decoding="async" />
                <svg class="craft-grid-svg" viewBox="0 0 400 460" preserveAspectRatio="none" aria-hidden="true">
                  <line x1="133" y1="0" x2="133" y2="460" stroke="#1C1917" stroke-width="0.7" stroke-dasharray="4 6"/>
                  <line x1="266" y1="0" x2="266" y2="460" stroke="#1C1917" stroke-width="0.7" stroke-dasharray="4 6"/>
                  <line x1="0" y1="153" x2="400" y2="153" stroke="#1C1917" stroke-width="0.7" stroke-dasharray="4 6"/>
                  <line x1="0" y1="306" x2="400" y2="306" stroke="#1C1917" stroke-width="0.7" stroke-dasharray="4 6"/>
                  <line x1="0" y1="0" x2="400" y2="460" stroke="#8E6E3B" stroke-width="0.5" stroke-dasharray="3 9"/>
                  <rect x="18" y="18" width="364" height="424" fill="none" stroke="#1C1917" stroke-width="0.8"/>
                </svg>
                <div class="craft-raking-overlay" id="craft-raking-overlay"></div>
              </div>
            </div>

            <div class="craft-stage-bottom">
              <span id="craft-caption">Specimen: PA-A04 · Textured Bloom (Real Studio Capture)</span>
              <label class="raking-control" id="raking-control">
                <span class="micro" style="font-size:9.5px;">Raking Light</span>
                <input id="raking-slider" type="range" min="35" max="165" value="118" aria-label="Adjust raking light angle" />
              </label>
            </div>
          </div>

          <div class="craft-steps">
            <div class="craft-step-list" role="tablist" aria-label="Hand-painting stages">
              <button class="craft-step-item" type="button" role="tab" aria-selected="false" data-craft-step="1">
                <span class="craft-step-num">01</span>
                <div>
                  <div class="craft-step-title">Proportion &amp; Study</div>
                  <p class="craft-step-desc">Artists map composition directly onto primed canvas in charcoal and graphite, balancing focal rhythm to match your ordered aspect ratio and custom dimensions.</p>
                </div>
              </button>

              <button class="craft-step-item" type="button" role="tab" aria-selected="false" data-craft-step="2">
                <span class="craft-step-num">02</span>
                <div>
                  <div class="craft-step-title">Tonal Underpainting</div>
                  <p class="craft-step-desc">Broad bristle-brush washes establish warmth, depth, and colour harmony across the weave, building chromatic layering under the raised brushwork.</p>
                </div>
              </button>

              <button class="craft-step-item active" type="button" role="tab" aria-selected="true" data-craft-step="3">
                <span class="craft-step-num">03</span>
                <div>
                  <div class="craft-step-title">Palette-Knife Impasto &amp; Stretching</div>
                  <p class="craft-step-desc">Heavy-body oil and acrylic ridges are sculpted with steel palette knives, cured, and hand-stretched tight over kiln-dried solid wood stretcher bars with painted edges and hanging hooks installed.</p>
                </div>
              </button>
            </div>

            <div class="studio-facts-note">
              <strong>Real Studio Capacity &amp; Scheduling:</strong> ${esc(business.studio.identity)} ${esc(business.studio.outputCapacity)}
            </div>
          </div>
        </div>

        <div class="studio-films-block" id="studio-films">
          <div class="studio-films-head">
            <div>
              <div class="chapter-tag">Studio Films · YouTube @ImpastoCanvas</div>
              <h3 class="studio-films-title">Watch Impasto Relief &amp; <em>Interior Scale.</em></h3>
            </div>
            <p class="studio-films-note">Click either preview frame to load the privacy-enhanced 16:9 YouTube film directly, or watch full screen on our channel.</p>
          </div>
          <div class="video-grid-2">
${homeVideos.map((v) => renderVideoCard(v, "homepage")).join("\n")}
          </div>
        </div>
      </div>
    </section>

    <!-- CHAPTER 04 · SIZING, MOUNTING & TRADE TERMS -->
    <section class="chapter grain-surface theme-linen" id="specs">
      <div class="container">
        <div class="chapter-header">
          <div>
            <div class="chapter-tag">04 / Specifications &amp; Terms</div>
            <h2 class="chapter-title">Built for <em>Trade Margins.</em></h2>
          </div>
          <p class="chapter-note">
            Confidential wholesale pricing is never published online. Click any of the 14 standard trade sizes below to preview scale in furnished interior rooms, or read our full <a href="/wholesale-faq/" class="inline-text-link">Wholesale FAQ</a>.
          </p>
        </div>

        <div class="specs-split">
          <div>
            <div class="size-ledger-head">
              <h3>14 Standard Trade Sizes</h3>
              <span class="micro" style="color:var(--ink-muted);">Click Any Size to Preview Scale</span>
            </div>
            <div class="size-matrix" id="size-matrix">
${renderSizeMatrixHtml()}
            </div>
            <p class="size-custom-note">
              <strong>Custom dimensions &amp; proportional scales:</strong> Square formats (such as 30&times;30&Prime; or 40&times;40&Prime;), landscape ratios (30&times;24&Prime;, 48&times;24&Prime;), diptychs, triptychs, and hotel corridor dimensions are painted to order and quoted by size.
            </p>

            <div class="mounting-list">
${business.mountingOptions
  .map(
    (m) => `              <div class="mounting-row">
                <span class="mounting-idx">${esc(m.index)}</span>
                <div>
                  <h4>${esc(m.name)} · ${esc(m.badge)}</h4>
                  <p>${esc(m.summary)}</p>
                </div>
              </div>`
  )
  .join("\n")}
            </div>
          </div>

          <div class="terms-ledger">
            <h3>Trade Terms Ledger</h3>
            <dl class="terms-dl">
              <div class="term-row">
                <dt class="term-k">Studio Identity</dt>
                <dd class="term-v">${esc(business.studio.identity)}</dd>
              </div>
              <div class="term-row">
                <dt class="term-k">Materials</dt>
                <dd class="term-v">${esc(business.studio.materials)}</dd>
              </div>
              <div class="term-row">
                <dt class="term-k">Output &amp; Team</dt>
                <dd class="term-v">${esc(business.studio.outputCapacity)}</dd>
              </div>
              <div class="term-row">
                <dt class="term-k">Minimum Order</dt>
                <dd class="term-v">${esc(business.studio.moq)}</dd>
              </div>
              <div class="term-row">
                <dt class="term-k">Paid Samples</dt>
                <dd class="term-v">${esc(business.studio.samples)}</dd>
              </div>
              <div class="term-row">
                <dt class="term-k">Production Time</dt>
                <dd class="term-v">${esc(business.studio.leadTime)}</dd>
              </div>
              <div class="term-row">
                <dt class="term-k">Shipping Terms</dt>
                <dd class="term-v">${esc(business.studio.shipping)}</dd>
              </div>
              <div class="term-row">
                <dt class="term-k">Target Markets</dt>
                <dd class="term-v">${esc(business.studio.markets.join(" · "))}.</dd>
              </div>
              <div class="term-row">
                <dt class="term-k">Quality Control</dt>
                <dd class="term-v">${esc(business.studio.qualityControl)}</dd>
              </div>
            </dl>
            <div class="terms-faq-cta">
              <a class="link-rule" href="/wholesale-faq/">Read All 20 Wholesale FAQs &rarr;</a>
            </div>
          </div>
        </div>
      </div>
    </section>

${renderInquirySection({
  chapterTag: "05 / Direct Trade Desk",
  headingHtml: "Request Your <em>Trade Price Sheet.</em>",
})}
  </main>

${renderFooter()}
${renderInteractiveOverlays()}
${renderScripts({ includeTurnstile: true })}`;

  writeOut("index.html", html);
}

// ============================================================
// 2. BUILD 3 COLLECTION PAGES
// ============================================================
function buildCollectionPages() {
  for (const col of pages.collections) {
    const items = artworksByCollection.get(col.id) || [];
    const canonical = absUrl(col.url);
    const otherCols = pages.collections.filter((c) => c.id !== col.id);

    const graph = [
      orgNode(),
      websiteNode(),
      {
        "@type": "CollectionPage",
        "@id": `${canonical}#webpage`,
        url: canonical,
        name: col.h1,
        description: col.metaDescription,
        inLanguage: "en",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        mainEntity: { "@id": `${canonical}#itemlist` },
      },
      {
        "@type": "ItemList",
        "@id": `${canonical}#itemlist`,
        name: col.h1,
        numberOfItems: items.length,
        itemListElement: items.map((art, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          url: absUrl(artworkUrl(art)),
          name: `${art.code} ${art.name}`,
        })),
      },
      breadcrumbNode(canonical, [
        { name: "Home", url: `${SITE_URL}/` },
        { name: col.h1, url: canonical },
      ]),
      faqNode(canonical, col.faqs),
    ];

    const heroArt = artworkByImage.get(col.heroImage) || items[0];
    const html = `${renderHead({
      title: col.seoTitle,
      description: col.metaDescription,
      canonicalPath: col.url,
      ogImage: col.heroImage,
      ogImageAlt: heroArt?.imageAlt || col.h1,
      ogWidth: heroArt?.width || 1000,
      ogHeight: heroArt?.height || 844,
      jsonLdGraph: graph,
    })}
<body>
${renderHeader(col.url)}

  <main id="top">
    <section class="sub-hero grain-surface theme-dark">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">${esc(col.h1)}</span>
        </nav>
        <div class="sub-hero-grid">
          <div>
            <div class="chapter-tag">${esc(col.eyebrow)}</div>
            <h1 class="sub-hero-title">${esc(col.h1)}</h1>
            <p class="sub-hero-lead">${esc(col.lead)}</p>
            <div class="hero-actions">
              <a class="btn btn-sienna" href="#inquiry">${esc(col.ctaLabel)}</a>
              <a class="link-rule" href="#collection-works">Browse ${items.length} Works &darr;</a>
            </div>
          </div>
          <div class="sub-hero-summary">
            <dl class="quick-fact-list">
              <div><dt>Works in Series</dt><dd>${items.length} hand-painted designs</dd></div>
              <div><dt>Wholesale MOQ</dt><dd>10 pieces assorted across all series</dd></div>
              <div><dt>Standard Mount</dt><dd>Gallery-wrapped solid wood bars, ready to hang</dd></div>
              <div><dt>Paid Samples</dt><dd>1–2 pieces plus air courier freight</dd></div>
              <div><dt>Production</dt><dd>Typically 15–25 days · FOB Shenzhen / Shanghai</dd></div>
            </dl>
          </div>
        </div>
      </div>
    </section>

    <section class="chapter grain-surface theme-linen" id="collection-works">
      <div class="container">
        <div class="chapter-header">
          <div>
            <div class="chapter-tag">${pad2(items.length)} Studio Works</div>
            <h2 class="chapter-title">Inspect Texture &amp; <em>Proportions.</em></h2>
          </div>
          <p class="chapter-note">
            Click any painting to zoom in 2.6&times; or preview calibrated room scale. Open any title for full dimensions, palette notes, and custom framing guidance.
          </p>
        </div>

        <div class="archive-bar">
          <div class="archive-hint">Click artwork for 2.6&times; Loupe &amp; Room Scale · Copy SKU for project schedules</div>
${renderArchiveTools(items.length)}
        </div>

        <div class="archive-grid" id="archive-grid" aria-live="polite">
${items.map(renderArtworkCard).join("\n")}
        </div>
${renderArchiveEmpty()}
      </div>
    </section>

    <section class="chapter editorial-band grain-surface theme-linen">
      <div class="container">
        <div class="chapter-header">
          <div>
            <div class="chapter-tag">Buyer Curation Guide</div>
            <h2 class="chapter-title">${esc(col.curationTitle)}</h2>
          </div>
          <p class="chapter-note">Practical mixing notes drawn from our studio's trade specifications across galleries, framers, and hospitality rooms.</p>
        </div>

        <div class="curation-grid">
${col.curationBlocks
  .map(
    (b, idx) => `          <article class="curation-card">
            <div class="trade-pathway-num">0${idx + 1}</div>
            <h3>${esc(b.title)}</h3>
            <p>${esc(b.body)}</p>
          </article>`
  )
  .join("\n")}
        </div>

        <div class="sub-faq-block">
          <h3>Common Questions on This Collection</h3>
          <div class="faq-list">
${col.faqs
  .map(
    (f) => `            <article class="faq-item">
              <h4>${esc(f.q)}</h4>
              <p>${esc(f.a)}</p>
            </article>`
  )
  .join("\n")}
          </div>
        </div>

        <div class="cross-links-bar">
          <div>
            <span class="micro" style="color:var(--ink-muted);">Other Collections:</span>
            ${otherCols.map((o) => `<a class="cross-pill" href="${esc(o.url)}">${esc(o.h1.replace(/^Wholesale /, ""))}</a>`).join("\n            ")}
          </div>
          <div>
            <span class="micro" style="color:var(--ink-muted);">Ordering Guides:</span>
            <a class="cross-pill" href="/trade/galleries-frame-shops/">Galleries &amp; Frame Shops</a>
            <a class="cross-pill" href="/trade/interior-designers/">Interior Designers</a>
            <a class="cross-pill" href="/wholesale-faq/">Full Wholesale FAQ</a>
          </div>
        </div>
      </div>
    </section>

${renderInquirySection({
  chapterTag: "Collection Trade Desk",
  headingHtml: `Request Pricing for <em>${esc(col.h1.replace(/^Wholesale /, ""))}</em>.`,
  defaultBuyerType: col.defaultBuyerType,
  waText: `Hi Jayce, I viewed the ${col.h1} collection on impastocanvas.com and would like your private FOB wholesale price sheet and sample details.`,
})}
  </main>

${renderFooter()}
${renderInteractiveOverlays()}
${renderScripts({ includeTurnstile: true })}`;

    writeOut(path.join("collections", col.slug, "index.html"), html);
  }
}

// ============================================================
// 3. BUILD 3 TRADE SCENARIO PAGES
// ============================================================
function buildTradePages() {
  for (const tp of pages.trade) {
    const canonical = absUrl(tp.url);
    const recWorks = tp.recommendedSkus.map((sku) => artworkBySku.get(sku)).filter(Boolean);
    const otherTrade = pages.trade.filter((x) => x.id !== tp.id);

    const tpVideo = tp.id === "hospitality" ? videoById.get("iK8MzyYe9Ho") : null;
    const graph = [
      orgNode(),
      websiteNode(),
      {
        "@type": "WebPage",
        "@id": `${canonical}#webpage`,
        url: canonical,
        name: tp.h1,
        description: tp.metaDescription,
        inLanguage: "en",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        mainEntity: { "@id": `${canonical}#service` },
      },
      {
        "@type": "Service",
        "@id": `${canonical}#service`,
        name: tp.h1,
        serviceType: "B2B Wholesale Hand-Painted Canvas Art Supply",
        description: tp.lead,
        provider: { "@id": `${SITE_URL}/#organization` },
        areaServed: business.studio.markets,
      },
      breadcrumbNode(canonical, [
        { name: "Home", url: `${SITE_URL}/` },
        { name: tp.eyebrow.replace(/^For /, ""), url: canonical },
      ]),
      faqNode(canonical, tp.faqs),
      ...(tpVideo ? [videoObjectNode(canonical, tpVideo)] : []),
    ];

    const scheduleHtml = tp.sampleSchedule
      ? `        <div class="schedule-block">
          <h3>Sample Project Artwork Schedule (Illustrative Reference)</h3>
          <p class="schedule-note">Below is an illustrative specification format showing how hotel FF&amp;E teams share room schedules with our studio for accurate FOB and painter-slot quotes.</p>
          <div class="table-scroll">
            <table class="trade-table">
              <thead>
                <tr>
                  <th>Space / Room Type</th>
                  <th>Reference SKU</th>
                  <th>Target Dimension</th>
                  <th>Mounting / Framing</th>
                  <th>Sample Qty</th>
                </tr>
              </thead>
              <tbody>
${tp.sampleSchedule
  .map(
    (r) => `                <tr>
                  <td>${esc(r.area)}</td>
                  <td>${esc(r.sku)}</td>
                  <td>${esc(r.size)}</td>
                  <td>${esc(r.mounting)}</td>
                  <td>${esc(r.qty)}</td>
                </tr>`
  )
  .join("\n")}
              </tbody>
            </table>
          </div>
        </div>`
      : "";

    const tpQuickDefaults =
      tp.id === "hospitality"
        ? {
            defaultVolume: "26-100 pcs (Bulk / Multi-Room Order)",
            defaultMounting: "Gallery-Wrapped Stretched Canvas (Standard · Ready to Hang)",
            defaultSizeBand: 'Panoramic 48×24"–60×30"',
          }
        : tp.id === "designers"
          ? {
              defaultVolume: "1-2 pcs (Paid Sample Evaluation)",
              defaultMounting: "Optional Outer Float Frame (Custom Quote)",
              defaultSizeBand: 'Feature 24×36"–36×54"',
            }
          : {
              defaultVolume: "10-25 pcs (Initial Wholesale MOQ)",
              defaultMounting: "Gallery-Wrapped Stretched Canvas (Standard · Ready to Hang)",
              defaultSizeBand: 'Feature 24×36"–36×54"',
            };

    const tpHeroArt = artworkByImage.get(tp.heroImage);
    const html = `${renderHead({
      title: tp.seoTitle,
      description: tp.metaDescription,
      canonicalPath: tp.url,
      ogImage: tp.heroImage,
      ogImageAlt: tpHeroArt?.imageAlt || tp.h1,
      ogWidth: tpHeroArt?.width || 1000,
      ogHeight: tpHeroArt?.height || 930,
      jsonLdGraph: graph,
    })}
<body>
${renderHeader(tp.url)}

  <main id="top">
    <section class="sub-hero grain-surface theme-dark">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">${esc(tp.eyebrow.replace(/^For /, ""))}</span>
        </nav>
        <div class="sub-hero-grid">
          <div>
            <div class="chapter-tag">${esc(tp.eyebrow)}</div>
            <h1 class="sub-hero-title">${esc(tp.h1)}</h1>
            <p class="sub-hero-lead">${esc(tp.lead)}</p>
            <div class="hero-actions">
              <a class="btn btn-sienna" href="#inquiry">${esc(tp.ctaHeading)}</a>
              <a class="link-rule" href="${esc(refTool.url)}">Sizing &amp; Packing Tool &rarr;</a>
            </div>
          </div>
          <div class="sub-hero-summary">
            <dl class="quick-fact-list">
${tp.factsSummary.map((f) => `              <div><dt>${esc(f.k)}</dt><dd>${esc(f.v)}</dd></div>`).join("\n")}
            </dl>
          </div>
        </div>
      </div>
    </section>

${renderQuickBriefWidget({
  defaultBuyerType: tp.defaultBuyerType,
  defaultVolume: tpQuickDefaults.defaultVolume,
  defaultMounting: tpQuickDefaults.defaultMounting,
  defaultSizeBand: tpQuickDefaults.defaultSizeBand,
  pageLabel: tp.eyebrow.replace(/^For /, ""),
  chapterTag: "Fast Project Qualification",
  headingHtml: "3-Step <em>Trade Brief</em> for Your Team.",
})}

    <section class="chapter grain-surface theme-linen">
      <div class="container">
        <div class="trade-sections-grid">
${tp.sections
  .map(
    (s, idx) => `          <article class="trade-article-card">
            <div class="trade-pathway-num">0${idx + 1}</div>
            <h2>${esc(s.title)}</h2>
            <p>${esc(s.body)}</p>
          </article>`
  )
  .join("\n")}
        </div>

${scheduleHtml}
      </div>
    </section>

${tpVideo ? renderVideoShowcaseSection({
  videos: [tpVideo],
  chapterTag: "Hospitality Styling Film",
  headingHtml: "See Impasto Scale in <em>Suites &amp; Lounges.</em>",
  introCopy: "Preview how raised palette-knife brushwork and optional champagne float frames carry warm hotel lighting without glass reflection.",
  placement: "trade_hospitality",
  sectionId: "hospitality-film",
}) : ""}

    <section class="chapter archive-section grain-surface theme-linen">
      <div class="container">
        <div class="chapter-header">
          <div>
            <div class="chapter-tag">Recommended Studio Works</div>
            <h2 class="chapter-title">Selected Works for <em>This Program.</em></h2>
          </div>
          <p class="chapter-note">Add any piece below to your Trade Spec Sheet, inspect brushstroke relief at 2.6&times;, or open its full page for matching proportions.</p>
        </div>

        <div class="archive-grid">
${recWorks.map(renderArtworkCard).join("\n")}
        </div>

        <div class="sub-faq-block">
          <h3>Procurement Questions</h3>
          <div class="faq-list">
${tp.faqs
  .map(
    (f) => `            <article class="faq-item">
              <h4>${esc(f.q)}</h4>
              <p>${esc(f.a)}</p>
            </article>`
  )
  .join("\n")}
          </div>
        </div>

        <div class="cross-links-bar">
          <div>
            <span class="micro" style="color:var(--ink-muted);">Other Trade Programs:</span>
            ${otherTrade.map((o) => `<a class="cross-pill" href="${esc(o.url)}">${esc(o.eyebrow.replace(/^For /, ""))}</a>`).join("\n            ")}
          </div>
          <div>
            <span class="micro" style="color:var(--ink-muted);">Browse Collections:</span>
            ${business.collectionsMeta.map((c) => `<a class="cross-pill" href="${esc(c.url)}">${esc(c.label)}</a>`).join("\n            ")}
            <a class="cross-pill" href="/wholesale-faq/">Wholesale FAQ</a>
          </div>
        </div>
      </div>
    </section>

${renderInquirySection({
  chapterTag: tp.eyebrow,
  headingHtml: `${esc(tp.ctaHeading)}.`,
  defaultBuyerType: tp.defaultBuyerType,
  waText: `Hi Jayce, I read the ${tp.eyebrow.replace(/^For /, "")} guide on impastocanvas.com and would like to request your private FOB price sheet and schedule details.`,
})}
  </main>

${renderFooter()}
${renderInteractiveOverlays()}
${renderScripts({ includeTurnstile: true })}`;

    writeOut(path.join("trade", tp.slug, "index.html"), html);
  }
}

// ============================================================
// 4. BUILD WHOLESALE FAQ & SPECIFICATIONS PILLAR PAGE
// ============================================================
function buildFaqPage() {
  const fp = pages.faqPage;
  const canonical = absUrl(fp.url);
  const allFaqItems = fp.groups.flatMap((g) => g.items);

  const graph = [
    orgNode(),
    websiteNode(),
    {
      "@type": "WebPage",
      "@id": `${canonical}#webpage`,
      url: canonical,
      name: fp.h1,
      description: fp.metaDescription,
      inLanguage: "en",
      dateModified: business.updatedAt,
      isPartOf: { "@id": `${SITE_URL}/#website` },
    },
    breadcrumbNode(canonical, [
      { name: "Home", url: `${SITE_URL}/` },
      { name: "Wholesale FAQ & Specifications", url: canonical },
    ]),
    faqNode(canonical, allFaqItems),
  ];

  const sizeRowsHtml = business.standardSizes
    .map((s) => {
      const ratio = s.w === s.h ? "Square (1:1)" : s.w > s.h ? (s.w / s.h >= 1.8 ? "Panoramic (2:1)" : "Landscape") : s.h / s.w >= 1.8 ? "Slim Vertical (1:2)" : "Portrait";
      return `                <tr>
                  <td><strong>${s.w} &times; ${s.h} in</strong></td>
                  <td>${inchToCm(s.w)} &times; ${inchToCm(s.h)} cm</td>
                  <td>${ratio}</td>
                  <td>Standard FOB Tier</td>
                </tr>`;
    })
    .join("\n");

  const faqGroupsHtml = fp.groups
    .map(
      (g, idx) => `        <div class="faq-group">
          <div class="faq-group-head">
            <span class="trade-pathway-num">0${idx + 1}</span>
            <h2>${esc(g.title)}</h2>
          </div>
          <div class="faq-list">
${g.items
  .map(
    (item) => `            <article class="faq-item">
              <h3>${esc(item.q)}</h3>
              <p>${esc(item.a)}</p>
            </article>`
  )
  .join("\n")}
          </div>
        </div>`
    )
    .join("\n\n");

  const html = `${renderHead({
    title: fp.seoTitle,
    description: fp.metaDescription,
    canonicalPath: fp.url,
    ogImage: fp.heroImage,
    ogImageAlt: "Impasto Canvas wholesale studio specifications and procurement FAQ",
    ogWidth: 665,
    ogHeight: 1000,
    jsonLdGraph: graph,
  })}
<body>
${renderHeader(fp.url)}

  <main id="top">
    <section class="sub-hero grain-surface theme-dark">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Wholesale FAQ</span>
        </nav>
        <div class="sub-hero-grid">
          <div>
            <div class="chapter-tag">${esc(fp.eyebrow)}</div>
            <h1 class="sub-hero-title">${esc(fp.h1)}</h1>
            <p class="sub-hero-lead">${esc(fp.lead)}</p>
            <div class="hero-actions">
              <a class="btn btn-sienna" href="#inquiry">Request Private Price Sheet</a>
              <a class="link-rule" href="#size-reference">14 Standard Sizes &darr;</a>
            </div>
          </div>
          <div class="sub-hero-summary">
            <dl class="quick-fact-list">
              <div><dt>Studio Base</dt><dd>${esc(business.contact.locationFull)}</dd></div>
              <div><dt>Wholesale MOQ</dt><dd>10 paintings (mixed SKUs &amp; sizes)</dd></div>
              <div><dt>Paid Samples</dt><dd>1–2 pieces + air courier freight (no free samples)</dd></div>
              <div><dt>Production</dt><dd>15–25 days typical · Confirmed before deposit</dd></div>
              <div><dt>Export Ports</dt><dd>FOB Shenzhen or Shanghai</dd></div>
              <div><dt>Terms Verified</dt><dd>${esc(business.updatedAt)}</dd></div>
            </dl>
          </div>
        </div>
      </div>
    </section>

    <section class="chapter grain-surface theme-linen" id="size-reference">
      <div class="container">
        <div class="chapter-header">
          <div>
            <div class="chapter-tag">Specifications Reference</div>
            <h2 class="chapter-title">14 Standard Sizes &amp; <em>Mounting Formats.</em></h2>
          </div>
          <p class="chapter-note">Inches and centimetres side by side for North American, UK, European, and Australian trade orders. Non-standard proportional dimensions are painted to order by quote.</p>
        </div>

        <div class="faq-tables-grid">
          <div>
            <h3 class="sub-section-title">14 Standard Trade Canvas Sizes</h3>
            <div class="table-scroll">
              <table class="trade-table">
                <thead>
                  <tr>
                    <th>Inches (W &times; H)</th>
                    <th>Centimetres</th>
                    <th>Orientation</th>
                    <th>Pricing Sheet</th>
                  </tr>
                </thead>
                <tbody>
${sizeRowsHtml}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 class="sub-section-title">Mounting &amp; Delivery Options</h3>
            <div class="mounting-list" style="margin-top:0;">
${business.mountingOptions
  .map(
    (m) => `              <div class="mounting-row">
                <span class="mounting-idx">${esc(m.index)}</span>
                <div>
                  <h4>${esc(m.name)} · ${esc(m.badge)}</h4>
                  <p>${esc(m.summary)}</p>
                </div>
              </div>`
  )
  .join("\n")}
            </div>
            <div class="craft-compare-box">
              <h4>Hand-Painted Impasto vs. Printed Wall Art</h4>
              <p>Every canvas from our studio is built by human painters from raw primed linen/cotton canvas through charcoal mapping, bristle underpainting, and sculpted palette-knife oil and acrylic relief. We never print giclée images onto canvas or apply machine gel overprints.</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="chapter archive-section grain-surface theme-linen" id="questions">
      <div class="container">
        <div class="chapter-header">
          <div>
            <div class="chapter-tag">20 Procurement Answers</div>
            <h2 class="chapter-title">Ordering, Samples &amp; <em>Export FAQ.</em></h2>
          </div>
          <p class="chapter-note">Direct answers with real scope limits. For project-specific FOB tiers or painter availability on large orders, send your brief below.</p>
        </div>

${faqGroupsHtml}

        <div class="cross-links-bar">
          <div>
            <span class="micro" style="color:var(--ink-muted);">Trade Buyer Programs:</span>
            ${business.tradePages.map((t) => `<a class="cross-pill" href="${esc(t.url)}">${esc(t.label)}</a>`).join("\n            ")}
          </div>
          <div>
            <span class="micro" style="color:var(--ink-muted);">Collections:</span>
            ${business.collectionsMeta.map((c) => `<a class="cross-pill" href="${esc(c.url)}">${esc(c.label)}</a>`).join("\n            ")}
          </div>
        </div>
      </div>
    </section>

${renderInquirySection({
  chapterTag: "Direct Trade Desk",
  headingHtml: "Ask About Pricing, Samples, or <em>Custom Sizes.</em>",
  defaultBuyerType: fp.defaultBuyerType,
  waText: "Hi Jayce, I read the Wholesale FAQ on impastocanvas.com and have a trade inquiry regarding FOB pricing and paid samples.",
})}
  </main>

${renderFooter()}
${renderInteractiveOverlays()}
${renderScripts({ includeTurnstile: true })}`;

  writeOut(path.join("wholesale-faq", "index.html"), html);
}

// ============================================================
// 5. BUILD 24 INDIVIDUAL ARTWORK DETAIL PAGES
// ============================================================
function buildArtworkPages() {
  const collectionMap = new Map(business.collectionsMeta.map((c) => [c.id, c]));

  for (const art of artworks) {
    const urlPath = artworkUrl(art);
    const canonical = absUrl(urlPath);
    const colMeta = collectionMap.get(art.collection);
    const propSizes = business.proportionalSizes[art.ratioGroup] || business.proportionalSizes.portrait;
    const defaultSize =
      art.ratioGroup === "square"
        ? "30x30"
        : art.ratioGroup === "panoramic"
          ? "48x24"
          : art.ratioGroup === "slim-vertical"
            ? "24x48"
            : art.ratioGroup === "landscape"
              ? "30x24"
              : "24x36";

    const related = art.relatedSkus.map((sku) => artworkBySku.get(sku)).filter(Boolean);

    const graph = [
      orgNode(),
      websiteNode(),
      {
        "@type": "WebPage",
        "@id": `${canonical}#webpage`,
        url: canonical,
        name: `${art.name} (${art.code})`,
        description: art.metaDescription,
        inLanguage: "en",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        mainEntity: { "@id": `${canonical}#artwork` },
      },
      {
        "@type": "VisualArtwork",
        "@id": `${canonical}#artwork`,
        name: art.name,
        identifier: art.code,
        artform: "Painting",
        artMedium: "Hand-painted heavy-body oil and acrylic impasto on canvas",
        artworkSurface: "Gallery-wrapped canvas on solid wood stretcher bars",
        creator: { "@id": `${SITE_URL}/#organization` },
        description: `${art.visualDescription} ${art.procurementNote}`,
        url: canonical,
        isPartOf: {
          "@type": "CollectionPage",
          name: colMeta.label,
          url: absUrl(colMeta.url),
        },
        image: {
          "@type": "ImageObject",
          url: absUrl(art.image),
          width: art.width,
          height: art.height,
          caption: art.imageAlt,
        },
      },
      breadcrumbNode(canonical, [
        { name: "Home", url: `${SITE_URL}/` },
        { name: colMeta.label, url: absUrl(colMeta.url) },
        { name: `${art.code} ${art.name}`, url: canonical },
      ]),
      faqNode(canonical, art.artworkFaq),
    ];

    const sizeRowsHtml = propSizes
      .map((s) => {
        const isDef = s.key === defaultSize;
        return `              <button class="detail-size-chip${isDef ? " active" : ""}" type="button" data-detail-size="${esc(s.key)}">
                <span class="dsc-in">${s.w}&times;${s.h}&Prime;</span>
                <span class="dsc-cm">${inchToCm(s.w)}&times;${inchToCm(s.h)} cm</span>
                <span class="dsc-tag">${s.standard ? "Std Trade" : "Custom Scale"}</span>
              </button>`;
      })
      .join("\n");

    const framedNoticeHtml = art.framedReference
      ? `<p class="framed-ref-notice"><strong>Display Frame Note:</strong> The reference image above shows an optional outer float frame for styling context. Standard FOB delivery is unframed gallery-wrapped canvas stretched on kiln-dried solid wood bars, ready to hang; matte black, champagne, or natural oak outer float frames are quoted separately.</p>`
      : "";

    const prefillSkuText = `${art.code} (${art.name} · ${defaultSize}" · Gallery Wrap (Standard))`;
    const artWaText = `Hi Jayce, I viewed ${art.code} (${art.name}) at ${canonical} and would like private FOB wholesale pricing and paid sample details for size ${defaultSize}" (Gallery Wrap).`;

    const html = `${renderHead({
      title: `${art.seoTitle} | Impasto Canvas`,
      description: art.metaDescription,
      canonicalPath: urlPath,
      ogImage: art.image,
      ogImageAlt: art.imageAlt,
      ogWidth: art.width,
      ogHeight: art.height,
      preloadImage: art.image,
      jsonLdGraph: graph,
    })}
<body data-artwork-page="${esc(art.code)}" data-artwork-ratio="${esc(art.ratioGroup)}">
${renderHeader(urlPath)}

  <main id="top">
    <section class="artwork-hero grain-surface theme-dark">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span aria-hidden="true">/</span>
          <a href="${esc(colMeta.url)}">${esc(colMeta.label)}</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">${esc(art.code)} · ${esc(art.name)}</span>
        </nav>

        <div class="artwork-detail-grid">
          <div class="artwork-visual-col">
            <div class="artwork-frame-stage" data-open-sku="${esc(art.code)}" role="button" tabindex="0" aria-label="Open 2.6x impasto brushstroke loupe for ${esc(art.code)} ${esc(art.name)}">
              <img src="${esc(imgUrl(art.image))}" alt="${esc(art.imageAlt)}" width="${art.width}" height="${art.height}" fetchpriority="high" />
              <span class="artwork-stage-hint">Click to Inspect 2.6&times; Brushwork Loupe</span>
            </div>
            <div class="artwork-visual-bar">
              <button class="btn btn-ghost-dark btn-sm" type="button" data-open-sku="${esc(art.code)}">01 · 2.6&times; Texture Loupe</button>
              <button class="btn btn-ghost-dark btn-sm" type="button" data-open-room-sku="${esc(art.code)}">02 · Preview in 3 Furnished Rooms</button>
            </div>
            ${framedNoticeHtml}
          </div>

          <div class="artwork-spec-col">
            <div class="artwork-kicker">
              <span class="artwork-sku-badge">${esc(art.code)}</span>
              <button class="sku-copy-btn sku-copy-btn-dark" type="button" data-copy-sku="${esc(art.code)}" data-copy-source="detail" aria-label="Copy SKU ${esc(art.code)}">Copy SKU</button>
              <a href="${esc(colMeta.url)}">${esc(colMeta.label)}</a>
            </div>
            <h1 class="artwork-h1">${esc(art.name)}</h1>
            <p class="artwork-lead-note">${esc(art.note)}</p>

            <div class="palette-chips" aria-label="Observed colour palette">
              ${art.palette.map((c) => `<span class="palette-chip">${esc(c)}</span>`).join("\n              ")}
            </div>

            <div class="detail-config-block">
              <div class="panel-label">Matched Proportions (Full Composition · Never Cropped)</div>
              <div class="detail-size-grid" id="detail-size-grid" data-detail-sku="${esc(art.code)}">
${sizeRowsHtml}
              </div>
              <p class="detail-size-note">Std Trade sizes appear on our 14-size FOB price sheet; Custom Scale sizes are painted proportionally to order.</p>
            </div>

            <div class="detail-config-block">
              <div class="panel-label">Mounting &amp; Optional Framing</div>
              <div class="detail-mount-grid" id="detail-mount-grid">
                <button class="detail-mount-btn active" type="button" data-detail-mount="Gallery Wrap (Standard)">Gallery Wrap (Standard)</button>
                <button class="detail-mount-btn" type="button" data-detail-mount="Unstretched Rolled Canvas">Rolled Canvas (Tube)</button>
                <button class="detail-mount-btn" type="button" data-detail-mount="Optional Black Float Frame">Black Float Frame</button>
                <button class="detail-mount-btn" type="button" data-detail-mount="Optional Champagne Float Frame">Champagne Float Frame</button>
                <button class="detail-mount-btn" type="button" data-detail-mount="Optional Oak Float Frame">Natural Oak Float Frame</button>
              </div>
            </div>

            <div class="detail-cta-row">
              <button class="btn btn-sienna" id="detail-add-spec" type="button" data-detail-add-sku="${esc(art.code)}">+ Add ${esc(art.code)} to Spec Sheet</button>
              <a class="btn btn-ghost-dark" id="detail-inquire-btn" href="#inquiry" data-inquire-current-sku="${esc(art.code)}">Request Trade Pricing</a>
              <a class="link-rule" id="detail-wa-link" href="${esc(waUrl(artWaText))}" target="_blank" rel="noopener noreferrer">WhatsApp About ${esc(art.code)} &rarr;</a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="chapter grain-surface theme-linen">
      <div class="container">
        <div class="artwork-body-grid">
          <div class="artwork-editorial">
            <div class="chapter-tag">Visual &amp; Surface Notes</div>
            <h2>Composition, Relief &amp; <em>Trade Placement.</em></h2>
            <p>${esc(art.visualDescription)}</p>
            <p>${esc(art.procurementNote)}</p>

            <h3>Recommended Trade Applications</h3>
            <ul class="space-list">
              ${art.recommendedSpaces.map((sp) => `<li>${esc(sp)}</li>`).join("\n              ")}
            </ul>

            <div class="sub-faq-block" style="margin-top:40px;">
              <h3>Questions Specific to ${esc(art.code)}</h3>
              <div class="faq-list">
${art.artworkFaq
  .map(
    (f) => `                <article class="faq-item">
                  <h4>${esc(f.q)}</h4>
                  <p>${esc(f.a)}</p>
                </article>`
  )
  .join("\n")}
              </div>
            </div>
          </div>

          <aside class="artwork-ledger-card">
            <h3>Trade Specifications · ${esc(art.code)}</h3>
            <dl class="terms-dl">
              <div class="term-row"><dt class="term-k">Studio SKU</dt><dd class="term-v">${esc(art.code)}</dd></div>
              <div class="term-row"><dt class="term-k">Collection</dt><dd class="term-v"><a href="${esc(colMeta.url)}" class="inline-text-link">${esc(colMeta.label)}</a></dd></div>
              <div class="term-row"><dt class="term-k">Technique</dt><dd class="term-v">${esc(art.technique)}</dd></div>
              <div class="term-row"><dt class="term-k">Medium</dt><dd class="term-v">Hand-painted heavy-body oil and acrylic impasto on primed canvas</dd></div>
              <div class="term-row"><dt class="term-k">Natural Ratio</dt><dd class="term-v">${esc(art.ratioGroup.replace("-", " "))}</dd></div>
              <div class="term-row"><dt class="term-k">Standard Mount</dt><dd class="term-v">Gallery-wrapped over kiln-dried solid wood bars, painted sides, ready to hang (outer frame quoted separately)</dd></div>
              <div class="term-row"><dt class="term-k">Wholesale MOQ</dt><dd class="term-v">10 pieces assorted across designs &amp; sizes</dd></div>
              <div class="term-row"><dt class="term-k">Paid Samples</dt><dd class="term-v">1–2 paid evaluation pieces + air courier freight</dd></div>
              <div class="term-row"><dt class="term-k">Production</dt><dd class="term-v">Typically 15–25 days · FOB Shenzhen / Shanghai</dd></div>
            </dl>
            <div class="terms-faq-cta">
              <a class="link-rule" href="/wholesale-faq/">Full Wholesale Terms &amp; Sizes &rarr;</a>
            </div>
          </aside>
        </div>
      </div>
    </section>

    <section class="chapter archive-section grain-surface theme-linen">
      <div class="container">
        <div class="chapter-header">
          <div>
            <div class="chapter-tag">Coordinated Selection</div>
            <h2 class="chapter-title">Compare Related <em>Studio Works.</em></h2>
          </div>
          <p class="chapter-note">Works selected to pair with ${esc(art.code)} ${esc(art.name)} by palette, surface texture, or wall proportion.</p>
        </div>

        <div class="archive-grid related-grid">
${related.map(renderArtworkCard).join("\n")}
        </div>

        <div class="cross-links-bar">
          <div>
            <span class="micro" style="color:var(--ink-muted);">Back to Collection:</span>
            <a class="cross-pill" href="${esc(colMeta.url)}">All ${esc(colMeta.label)} Works</a>
            <a class="cross-pill" href="/#archive">All ${artworks.length} Studio Works</a>
          </div>
          <div>
            <span class="micro" style="color:var(--ink-muted);">Buyer Guides:</span>
            <a class="cross-pill" href="/trade/galleries-frame-shops/">Galleries &amp; Frame Shops</a>
            <a class="cross-pill" href="/trade/interior-designers/">Interior Designers</a>
            <a class="cross-pill" href="/trade/hospitality-art/">Hospitality Projects</a>
          </div>
        </div>
      </div>
    </section>

${renderInquirySection({
  chapterTag: `Inquire About ${art.code}`,
  headingHtml: `Request Trade Pricing for <em>${esc(art.name)}.</em>`,
  introCopy: `Send your target size, quantity, and destination for ${art.code} (${art.name}) or combine it with additional SKUs in your Spec Sheet.`,
  prefillSku: prefillSkuText,
  waText: artWaText,
})}
  </main>

${renderFooter()}
${renderInteractiveOverlays()}
${renderScripts({ includeTurnstile: true })}`;

    writeOut(path.join("artworks", art.slug, "index.html"), html);
  }
}

// ============================================================
// 5B. BUILD 4 PROCUREMENT DECISION GUIDES (/guides/.../)
// ============================================================
function buildGuidePages() {
  for (const g of guides) {
    const canonical = absUrl(g.url);
    const heroArt = artworkByImage.get(g.heroImage) || artworks[0];
    const recWorks = (g.recommendedSkus || []).map((sku) => artworkBySku.get(sku)).filter(Boolean);
    const relatedGuides = (g.relatedGuides || []).map((id) => guideById.get(id)).filter(Boolean);

    const guideVideo = g.id === "impasto-vs-giclee" ? videoById.get("1T1OOujCn7o") : null;
    const graph = [
      orgNode(),
      websiteNode(),
      {
        "@type": "Article",
        "@id": `${canonical}#article`,
        mainEntityOfPage: { "@type": "WebPage", "@id": `${canonical}#webpage`, url: canonical },
        headline: g.h1,
        description: g.metaDescription,
        inLanguage: "en",
        datePublished: g.datePublished || business.updatedAt,
        dateModified: business.updatedAt,
        author: { "@id": `${SITE_URL}/#organization` },
        publisher: { "@id": `${SITE_URL}/#organization` },
        image: {
          "@type": "ImageObject",
          url: absUrl(g.heroImage),
          width: heroArt?.width || 1000,
          height: heroArt?.height || 930,
        },
      },
      breadcrumbNode(canonical, [
        { name: "Home", url: `${SITE_URL}/` },
        { name: "Wholesale FAQ & Guides", url: `${SITE_URL}/wholesale-faq/` },
        { name: g.h1, url: canonical },
      ]),
      faqNode(canonical, g.faqs),
      ...(guideVideo ? [videoObjectNode(canonical, guideVideo)] : []),
    ];

    const tableHtml = g.comparisonTable
      ? `        <div class="schedule-block">
          <h2>${esc(g.comparisonTable.caption)}</h2>
          <div class="table-scroll">
            <table class="trade-table">
              <thead>
                <tr>
${g.comparisonTable.headers.map((h) => `                  <th>${esc(h)}</th>`).join("\n")}
                </tr>
              </thead>
              <tbody>
${g.comparisonTable.rows
  .map(
    (row) => `                <tr>
${row.map((cell, ci) => `                  <td>${ci === 0 ? `<strong>${esc(cell)}</strong>` : esc(cell)}</td>`).join("\n")}
                </tr>`
  )
  .join("\n")}
              </tbody>
            </table>
          </div>
        </div>`
      : "";

    const html = `${renderHead({
      title: g.seoTitle,
      description: g.metaDescription,
      canonicalPath: g.url,
      ogImage: g.heroImage,
      ogImageAlt: heroArt?.imageAlt || g.h1,
      ogWidth: heroArt?.width || 1000,
      ogHeight: heroArt?.height || 930,
      ogType: "article",
      jsonLdGraph: graph,
    })}
<body>
${renderHeader(g.url)}

  <main id="top">
    <section class="sub-hero grain-surface theme-dark">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span aria-hidden="true">/</span>
          <a href="/wholesale-faq/">Guides &amp; FAQ</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">${esc(g.eyebrow)}</span>
        </nav>
        <div class="sub-hero-grid">
          <div>
            <div class="chapter-tag">${esc(g.eyebrow)}</div>
            <h1 class="sub-hero-title">${esc(g.h1)}</h1>
            <p class="sub-hero-lead">${esc(g.summary)}</p>
            <div class="hero-actions">
              <a class="btn btn-sienna" href="#inquiry">Request Private Trade Quote</a>
              <a class="link-rule" href="${esc(refTool.url)}">Open 60%–75% Sizing Tool &rarr;</a>
            </div>
          </div>
          <div class="sub-hero-summary">
            <dl class="quick-fact-list">
${g.keyTakeaways.map((f) => `              <div><dt>${esc(f.k)}</dt><dd>${esc(f.v)}</dd></div>`).join("\n")}
              <div><dt>Verified Date</dt><dd>${esc(business.updatedAt)}</dd></div>
            </dl>
          </div>
        </div>
      </div>
    </section>

    <section class="chapter grain-surface theme-linen">
      <div class="container">
${tableHtml}

        <div class="guide-sections-stack">
${g.sections
  .map(
    (s, idx) => `          <article class="trade-article-card">
            <div class="trade-pathway-num">0${idx + 1}</div>
            <h2>${esc(s.title)}</h2>
            <p>${esc(s.body)}</p>
          </article>`
  )
  .join("\n")}
        </div>
      </div>
    </section>

${guideVideo ? renderVideoShowcaseSection({
  videos: [guideVideo],
  chapterTag: "Surface Relief Film Proof",
  headingHtml: "Inspect Real Palette-Knife <em>Texture in Motion.</em>",
  introCopy: "Watch angled raking light move across sculpted oil and acrylic impasto ridges on PA-F06, PA-A03, and PA-F04 before ordering paid samples.",
  placement: "guide_impasto_vs_giclee",
  sectionId: "texture-proof-film",
}) : ""}

    <section class="chapter archive-section grain-surface theme-linen">
      <div class="container">
        <div class="chapter-header">
          <div>
            <div class="chapter-tag">Reference Studio Works</div>
            <h2 class="chapter-title">Inspect Works Cited in <em>This Guide.</em></h2>
          </div>
          <p class="chapter-note">Open any canvas for 2.6&times; brushwork inspection, calibrated room previews, and matched trade proportions.</p>
        </div>

        <div class="archive-grid related-grid">
${recWorks.map(renderArtworkCard).join("\n")}
        </div>

        <div class="sub-faq-block">
          <h3>Guide Procurement FAQ</h3>
          <div class="faq-list">
${g.faqs
  .map(
    (f) => `            <article class="faq-item">
              <h4>${esc(f.q)}</h4>
              <p>${esc(f.a)}</p>
            </article>`
  )
  .join("\n")}
          </div>
        </div>

        <div class="cross-links-bar">
          <div>
            <span class="micro" style="color:var(--ink-muted);">Related Guides &amp; Tool:</span>
            <a class="cross-pill" href="${esc(refTool.url)}">Sizing &amp; Packing Tool</a>
            ${relatedGuides.map((rg) => `<a class="cross-pill" href="${esc(rg.url)}">${esc(rg.h1)}</a>`).join("\n            ")}
          </div>
          <div>
            <span class="micro" style="color:var(--ink-muted);">Trade Programs:</span>
            ${business.tradePages.map((t) => `<a class="cross-pill" href="${esc(t.url)}">${esc(t.label)}</a>`).join("\n            ")}
            <a class="cross-pill" href="/wholesale-faq/">Full Wholesale FAQ</a>
          </div>
        </div>
      </div>
    </section>

${renderInquirySection({
  chapterTag: g.eyebrow,
  headingHtml: "Discuss Your <em>Project Specification.</em>",
  defaultBuyerType: g.defaultBuyerType,
  waText: `Hi Jayce, I read "${g.h1}" on impastocanvas.com and would like private FOB wholesale pricing and sample details.`,
})}
  </main>

${renderFooter()}
${renderInteractiveOverlays()}
${renderScripts({ includeTurnstile: true })}`;

    writeOut(path.join("guides", g.slug, "index.html"), html);
  }
}

// ============================================================
// 5C. BUILD REFERENCE TOOL PAGE + CC-BY-4.0 DATASET DOWNLOADS
// ============================================================
function classifySizeOrientation(w, h) {
  if (w === h) return { ratioGroup: "square", label: "Square (1:1)" };
  if (w > h) return w / h >= 1.8 ? { ratioGroup: "panoramic", label: "Panoramic (2:1)" } : { ratioGroup: "landscape", label: "Landscape" };
  return h / w >= 1.8 ? { ratioGroup: "slim-vertical", label: "Slim Vertical (1:2)" } : { ratioGroup: "portrait", label: "Portrait" };
}

function buildStandardSizeReferenceRows() {
  return business.standardSizes.map((s) => {
    const orient = classifySizeOrientation(s.w, s.h);
    const wCm = inchToCm(s.w);
    const hCm = inchToCm(s.h);
    const minFurnIn = Math.round(s.w / 0.75);
    const maxFurnIn = Math.round(s.w / 0.6);
    const matchingSkus = artworks
      .filter((a) => a.ratioGroup === orient.ratioGroup)
      .map((a) => a.code);
    const rolledPolicy =
      orient.ratioGroup === "slim-vertical"
        ? "Stretched carton recommended for deep 3D reliefs (PA-A08); confirm rolled-tube eligibility by SKU"
        : orient.ratioGroup === "portrait"
          ? "Gallery-wrapped stretched standard; rolled tubes available except deep 3D relief PA-F04"
          : orient.ratioGroup === "landscape"
            ? "Gallery-wrapped stretched carton recommended for deep-relief PA-F06 (Golden Branch); confirm rolled-tube eligibility before ordering"
            : orient.ratioGroup === "square"
              ? "Gallery-wrapped stretched standard; confirm rolled-tube eligibility on heavy knife-ridge pieces such as PA-A01 before ordering"
              : "Gallery-wrapped stretched standard; unstretched rolled tube available for frame shops and urgent air";
    return {
      size_key: s.key,
      width_in: s.w,
      height_in: s.h,
      width_cm: wCm,
      height_cm: hCm,
      aspect_ratio_decimal: Number((s.w / s.h).toFixed(2)),
      orientation: orient.label,
      ratio_group: orient.ratioGroup,
      ideal_furniture_or_wall_width_in: `${minFurnIn}-${maxFurnIn}`,
      ideal_furniture_or_wall_width_cm: `${inchToCm(minFurnIn)}-${inchToCm(maxFurnIn)}`,
      matching_catalog_skus: matchingSkus.join("; "),
      recommended_export_mode: rolledPolicy,
      stretcher_bar_depth_industry_ref_in: "1.25-1.50 (industry ref; exact studio bar confirmed on PI)",
      carton_cbm_and_gross_weight: "quoted_per_order_schedule",
    };
  });
}

function csvEscape(val) {
  const str = String(val ?? "");
  return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function buildDatasetDownloads() {
  const rows = buildStandardSizeReferenceRows();
  const cols = Object.keys(rows[0]);
  const csvLines = [
    cols.join(","),
    ...rows.map((r) => cols.map((c) => csvEscape(r[c])).join(",")),
  ];
  writeOut("downloads/impasto-trade-wall-art-sizing-reference.csv", `${csvLines.join("\n")}\n`);

  const jsonPayload = {
    title: "Impasto Canvas B2B Wall Art Sizing, 60%-75% Proportion & Export Mounting Reference",
    publisher: business.siteName,
    sourceUrl: absUrl(refTool.url),
    license: refTool.datasetLicense,
    updatedAt: business.updatedAt,
    notes: {
      proportionRule: "Interior design 60% to 75% furniture/wall width guideline; eye-level center 57 to 60 inches (145-152 cm) for standalone walls and corridors.",
      stretcherBarReference: refTool.stretcherReferenceNote,
      deepReliefException: "Deep 3D sculptural works PA-F04 (Porcelain Garden) and PA-A08 (Botanical Relief) should ship stretched in corner-protected cartons, not rolled in tubes.",
      pricingPolicy: "Strictly B2B private FOB Shenzhen / Shanghai price sheets; no public retail prices.",
    },
    standardTradeSizes: rows,
    furnitureProportionGuide: refTool.furnitureRules,
    environmentMountingMatrix: refTool.environmentMatrix,
  };
  writeOut("downloads/impasto-trade-wall-art-sizing-reference.json", `${JSON.stringify(jsonPayload, null, 2)}\n`);
}

function buildReferenceToolPage() {
  const canonical = absUrl(refTool.url);
  const heroArt = artworkByImage.get(refTool.heroImage) || artworks[0];
  const sizeRefRows = buildStandardSizeReferenceRows();

  const graph = [
    orgNode(),
    websiteNode(),
    {
      "@type": "WebPage",
      "@id": `${canonical}#webpage`,
      url: canonical,
      name: refTool.h1,
      description: refTool.metaDescription,
      inLanguage: "en",
      dateModified: business.updatedAt,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      mainEntity: { "@id": `${canonical}#dataset` },
    },
    {
      "@type": "Dataset",
      "@id": `${canonical}#dataset`,
      name: "Impasto Canvas B2B Wall Art Sizing, 60%–75% Proportion & Mounting Reference Dataset",
      description:
        "Machine-readable B2B wall-art sizing reference covering 14 standard wholesale canvas dimensions in inches and centimetres, 60%–75% furniture proportion ranges, matched impasto catalog SKUs, and gallery-wrap vs. rolled-tube export suitability.",
      url: canonical,
      license: refTool.datasetLicense,
      dateModified: business.updatedAt,
      inLanguage: "en",
      creator: { "@id": `${SITE_URL}/#organization` },
      keywords: [
        "wholesale canvas sizes inches to cm",
        "60 to 75 percent wall art sizing rule",
        "hotel FF&E artwork dimensions",
        "gallery wrap vs rolled canvas shipping",
        "hand-painted impasto oil painting specifications",
      ],
      variableMeasured: [
        "Canvas width and height (inches and centimetres)",
        "Natural aspect ratio and orientation group",
        "Recommended 60%–75% furniture or wall span",
        "Export mounting and rolled-tube suitability",
      ],
      distribution: [
        {
          "@type": "DataDownload",
          encodingFormat: "text/csv",
          contentUrl: absUrl(refTool.datasetCsvPath),
        },
        {
          "@type": "DataDownload",
          encodingFormat: "application/json",
          contentUrl: absUrl(refTool.datasetJsonPath),
        },
      ],
    },
    breadcrumbNode(canonical, [
      { name: "Home", url: `${SITE_URL}/` },
      { name: "Sizing & Packing Reference Tool", url: canonical },
    ]),
    faqNode(canonical, refTool.faqs),
  ];

  const html = `${renderHead({
    title: refTool.seoTitle,
    description: refTool.metaDescription,
    canonicalPath: refTool.url,
    ogImage: refTool.heroImage,
    ogImageAlt: heroArt?.imageAlt || refTool.h1,
    ogWidth: heroArt?.width || 1000,
    ogHeight: heroArt?.height || 930,
    jsonLdGraph: graph,
  })}
<body>
${renderHeader(refTool.url)}

  <main id="top">
    <section class="sub-hero grain-surface theme-dark">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Sizing &amp; Packing Tool</span>
        </nav>
        <div class="sub-hero-grid">
          <div>
            <div class="chapter-tag">${esc(refTool.eyebrow)}</div>
            <h1 class="sub-hero-title">${esc(refTool.h1)}</h1>
            <p class="sub-hero-lead">${esc(refTool.lead)}</p>
            <div class="hero-actions">
              <a class="btn btn-sienna" href="#wall-calc-root">Use Wall Sizing Calculator &darr;</a>
              <a class="link-rule" href="#open-dataset">Download CSV / JSON (CC BY 4.0) &rarr;</a>
            </div>
          </div>
          <div class="sub-hero-summary">
            <dl class="quick-fact-list">
              <div><dt>Proportion Formula</dt><dd>60% to 75% of sofa, headboard, credenza, or blank wall width</dd></div>
              <div><dt>Eye-Level Standard</dt><dd>57–60 in (145–152 cm) floor-to-center on standalone corridor walls</dd></div>
              <div><dt>Standard Trade Sizes</dt><dd>14 FOB price-sheet dimensions + custom widths &amp; diptychs</dd></div>
              <div><dt>Open License</dt><dd>CC BY 4.0 CSV &amp; JSON tables · Updated ${esc(business.updatedAt)}</dd></div>
            </dl>
          </div>
        </div>
      </div>
    </section>

    <section class="chapter grain-surface theme-linen" id="wall-calc-root">
      <div class="container">
        <div class="chapter-header">
          <div>
            <div class="chapter-tag">Interactive Calculator</div>
            <h2 class="chapter-title">60%–75% Wall &amp; Furniture <em>Sizing Calculator.</em></h2>
          </div>
          <p class="chapter-note">Works for residential sofas, hotel king/queen headboards, dining credenzas, and blank corridor walls in inches or centimetres.</p>
        </div>

        <div class="calc-card" data-wall-calc>
          <div class="calc-controls">
            <div class="calc-field">
              <label for="calc-space">Space Preset</label>
              <select id="calc-space" class="qb-select">
                <option value="sofa84" data-width-in="84" data-hang="Bottom edge 6–10 in (15–25 cm) above sofa backrest." selected>Standard 3-Seater Sofa (84 in / 213 cm)</option>
                <option value="king78" data-width-in="78" data-hang="Bottom edge 8–10 in (20–25 cm) above king headboard.">Hotel King Headboard (78 in / 198 cm)</option>
                <option value="queen60" data-width-in="60" data-hang="Bottom edge 8–10 in (20–25 cm) above queen headboard.">Queen Bed Headboard (60 in / 152 cm)</option>
                <option value="console72" data-width-in="72" data-hang="Bottom edge 6–8 in (15–20 cm) above console surface.">Dining Credenza / Console (72 in / 183 cm)</option>
                <option value="corridor54" data-width-in="54" data-hang="Center artwork at universal eye level: 57–60 in (145–152 cm) from floor.">Hotel Corridor End-Wall (54 in / 137 cm)</option>
                <option value="custom" data-width-in="96" data-hang="Keep total artwork width (including 2–3 in diptych gaps) within 60%–75% of wall or furniture span.">Custom Width Entry</option>
              </select>
            </div>

            <div class="calc-field">
              <label for="calc-width">Furniture or Wall Width</label>
              <div class="calc-input-row">
                <input id="calc-width" class="calc-number-input" type="number" min="11" max="240" step="1" value="84" />
                <div class="calc-unit-group" role="group" aria-label="Choose measurement unit">
                  <button class="qb-chip active" type="button" data-calc-unit="in" aria-pressed="true">Inches</button>
                  <button class="qb-chip" type="button" data-calc-unit="cm" aria-pressed="false">cm</button>
                </div>
              </div>
            </div>
          </div>

          <div class="calc-output" id="calc-output" aria-live="polite">
            <div class="calc-result-grid">
              <div class="calc-stat">
                <span class="micro" style="color:var(--ink-muted);">60%–75% Ideal Art Width</span>
                <strong id="calc-range-in">50 – 63 in</strong>
                <small id="calc-range-cm">127 – 160 cm</small>
              </div>
              <div class="calc-stat">
                <span class="micro" style="color:var(--ink-muted);">Vertical Hanging Rule</span>
                <strong id="calc-hang-rule" style="font-size:16px;font-family:var(--font-sans);font-weight:600;">Bottom edge 6–10 in (15–25 cm) above sofa backrest.</strong>
              </div>
              <div class="calc-stat">
                <span class="micro" style="color:var(--ink-muted);">Matched Studio Formats</span>
                <strong id="calc-matched-sizes" style="font-size:16px;font-family:var(--font-sans);font-weight:600;">60×30" standard panoramic · 58×29" custom panoramic · or 2× 24×36" diptych (50" incl. 2" gap)</strong>
              </div>
            </div>
            <div class="calc-cta-row">
              <button class="btn btn-sienna" type="button" id="calc-to-form">Pre-Fill This Size in Inquiry Form &darr;</button>
              <a class="btn btn-ghost-light" id="calc-to-wa" href="${esc(waUrl("Hi Jayce, I used the Wall Art Sizing & Packing Reference Tool on impastocanvas.com and would like private FOB pricing and sizing recommendations."))}" target="_blank" rel="noopener noreferrer">Send Sizing Result on WhatsApp &rarr;</a>
            </div>
            <noscript>
              <p class="field-note" style="margin:12px 0 0;">JavaScript is required for live custom width calculations. Use the static 60%–75% reference tables below or email <a href="mailto:${esc(business.contact.publicEmail)}" class="inline-text-link">${esc(business.contact.publicEmail)}</a>.</p>
            </noscript>
          </div>
        </div>

        <div class="dataset-bar" id="open-dataset">
          <div>
            <div class="micro" style="color:var(--brass-dark);">Open Structured Reference · CC BY 4.0</div>
            <p>Download the clean machine-readable sizing, aspect ratio, and mounting suitability dataset for your FF&amp;E templates or procurement spreadsheets.</p>
          </div>
          <div class="dataset-actions">
            <a class="btn btn-sienna btn-sm" href="${esc(refTool.datasetCsvPath)}" download>Download CSV</a>
            <a class="btn btn-ghost-light btn-sm" href="${esc(refTool.datasetJsonPath)}" download>Download JSON</a>
          </div>
        </div>
      </div>
    </section>

    <section class="chapter archive-section grain-surface theme-linen" id="reference-tables">
      <div class="container">
        <div class="schedule-block" style="margin-top:0;">
          <h2>01 · Furniture &amp; Wall Span 60%–75% Proportion Table</h2>
          <p class="schedule-note">Standard interior-design proportions for residential rooms, hotel suites, and commercial corridors.</p>
          <div class="table-scroll">
            <table class="trade-table">
              <thead>
                <tr>
                  <th>Space / Furniture Anchor</th>
                  <th>Anchor Width</th>
                  <th>60%–75% Target Width</th>
                  <th>Hanging Placement</th>
                  <th>Recommended Studio Sizes</th>
                  <th>Example SKUs</th>
                </tr>
              </thead>
              <tbody>
${refTool.furnitureRules
  .map(
    (r) => `                <tr>
                  <td><strong>${esc(r.space)}</strong></td>
                  <td>${esc(r.anchorIn)} (${esc(r.anchorCm)})</td>
                  <td>${esc(r.targetIn)} (${esc(r.targetCm)})</td>
                  <td>${esc(r.hangRule)}</td>
                  <td>${esc(r.recommendedSizes)}</td>
                  <td>${r.exampleSkus.map((sku) => {
                    const a = artworkBySku.get(sku);
                    return a ? `<a class="inline-text-link" href="${esc(artworkUrl(a))}">${esc(sku)}</a>` : esc(sku);
                  }).join(", ")}</td>
                </tr>`
  )
  .join("\n")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="schedule-block">
          <h2>02 · 14 Standard Trade Canvas Sizes &amp; Export Mounting Matrix</h2>
          <p class="schedule-note">${esc(refTool.stretcherReferenceNote)}</p>
          <div class="table-scroll">
            <table class="trade-table">
              <thead>
                <tr>
                  <th>Inches (W &times; H)</th>
                  <th>Centimetres</th>
                  <th>Orientation</th>
                  <th>Ideal Furniture / Wall Span</th>
                  <th>Matched Studio SKUs</th>
                  <th>Export Packing Guidance</th>
                </tr>
              </thead>
              <tbody>
${sizeRefRows
  .map(
    (r) => `                <tr>
                  <td><strong>${r.width_in} &times; ${r.height_in}&Prime;</strong></td>
                  <td>${r.width_cm} &times; ${r.height_cm} cm</td>
                  <td>${esc(r.orientation)}</td>
                  <td>${esc(r.ideal_furniture_or_wall_width_in)} in (${esc(r.ideal_furniture_or_wall_width_cm)} cm)</td>
                  <td>${esc(r.matching_catalog_skus)}</td>
                  <td>${esc(r.recommended_export_mode)}</td>
                </tr>`
  )
  .join("\n")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="schedule-block">
          <h2>03 · Environment &amp; Buyer Profile &times; Mounting Suitability Matrix</h2>
          <div class="table-scroll">
            <table class="trade-table">
              <thead>
                <tr>
                  <th>Project / Buyer Scenario</th>
                  <th>Recommended Mounting</th>
                  <th>Freight Mode</th>
                  <th>Heavy 3D Relief Safety</th>
                  <th>Specification Note</th>
                </tr>
              </thead>
              <tbody>
${refTool.environmentMatrix
  .map(
    (m) => `                <tr>
                  <td><strong>${esc(m.scenario)}</strong></td>
                  <td>${esc(m.recommendedMount)}</td>
                  <td>${esc(m.freightMode)}</td>
                  <td>${esc(m.deepReliefSafe)}</td>
                  <td>${esc(m.specNote)}</td>
                </tr>`
  )
  .join("\n")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="sub-faq-block">
          <h3>Sizing &amp; Packing Reference FAQ</h3>
          <div class="faq-list">
${refTool.faqs
  .map(
    (f) => `            <article class="faq-item">
              <h4>${esc(f.q)}</h4>
              <p>${esc(f.a)}</p>
            </article>`
  )
  .join("\n")}
          </div>
        </div>

        <div class="cross-links-bar">
          <div>
            <span class="micro" style="color:var(--ink-muted);">Procurement Decision Guides:</span>
            ${guides.map((g) => `<a class="cross-pill" href="${esc(g.url)}">${esc(g.h1)}</a>`).join("\n            ")}
          </div>
          <div>
            <span class="micro" style="color:var(--ink-muted);">Trade Buyer Programs:</span>
            ${business.tradePages.map((t) => `<a class="cross-pill" href="${esc(t.url)}">${esc(t.label)}</a>`).join("\n            ")}
          </div>
        </div>
      </div>
    </section>

${renderInquirySection({
  chapterTag: "Sizing & Quote Desk",
  headingHtml: "Send Your Wall Dimensions for <em>FOB &amp; Packing Quotes.</em>",
  defaultBuyerType: refTool.defaultBuyerType,
  waText: "Hi Jayce, I used the Wall Art Sizing & Packing Reference Tool on impastocanvas.com and would like private FOB pricing and carton packing details for my size schedule.",
})}
  </main>

${renderFooter()}
${renderInteractiveOverlays()}
${renderScripts({ includeTurnstile: true })}`;

  writeOut(path.join("tools", "wall-art-sizing-packing-reference", "index.html"), html);
}

// ============================================================
// 6. BUILD 404 PAGE
// ============================================================
function build404Page() {
  const html = `${renderHead({
    title: "Page Not Found | Impasto Canvas",
    description: "The requested page could not be found on Impasto Canvas.",
    canonicalPath: "/404.html",
    ogImage: "/images/PA-A03.webp",
    noindex: true,
    disableAnalytics: true,
  })}
<body>
${renderHeader("/404")}
  <main id="top">
    <section class="sub-hero grain-surface theme-dark" style="min-height:70vh;display:flex;align-items:center;">
      <div class="container">
        <div class="chapter-tag">404 · Page Not Found</div>
        <h1 class="sub-hero-title">This page is not in our studio archive.</h1>
        <p class="sub-hero-lead">Use the links below to browse our 24 hand-painted canvas designs, read trade ordering guides, or contact Jayce directly.</p>
        <div class="hero-actions" style="margin-top:28px;">
          <a class="btn btn-sienna" href="/">Return to Homepage</a>
          <a class="btn btn-ghost-dark" href="/collections/abstract-textured-paintings/">Abstract Collection</a>
          <a class="btn btn-ghost-dark" href="/wholesale-faq/">Wholesale FAQ</a>
        </div>
      </div>
    </section>
  </main>
${renderFooter({ includeConsentLink: false })}
${renderInteractiveOverlays()}
${renderScripts({ includeConsentBar: false })}`;

  writeOut("404.html", html);
}

// ============================================================
// 7. BUILD SYNCED public/catalog.json
// ============================================================
function buildCatalogJson() {
  const collectionsObj = {};
  for (const c of business.collectionsMeta) {
    collectionsObj[c.id] = c.label;
  }
  const synced = {
    collections: collectionsObj,
    products: artworks.map((a) => ({
      code: a.code,
      name: a.name,
      slug: a.slug,
      url: artworkUrl(a),
      collection: a.collection,
      collectionLabel: a.collectionLabel,
      aspect: a.aspect,
      ratioGroup: a.ratioGroup,
      width: a.width,
      height: a.height,
      framedReference: a.framedReference,
      note: a.note,
      imageAlt: a.imageAlt,
      image: imgUrl(a.image),
    })),
  };
  writeOut("catalog.json", `${JSON.stringify(synced, null, 2)}\n`);
}

// ============================================================
// 8. BUILD sitemap.xml (ALL CANONICAL URLS + IMAGE EXTENSIONS)
// ============================================================
function buildSitemap() {
  const staticUrls = [
    { loc: absUrl("/"), lastmod: business.updatedAt },
    ...pages.collections.map((c) => ({ loc: absUrl(c.url), lastmod: business.updatedAt })),
    ...pages.trade.map((t) => ({ loc: absUrl(t.url), lastmod: business.updatedAt })),
    { loc: absUrl(pages.faqPage.url), lastmod: business.updatedAt },
    ...guides.map((g) => ({ loc: absUrl(g.url), lastmod: business.updatedAt })),
    { loc: absUrl(refTool.url), lastmod: business.updatedAt },
  ];

  const staticEntries = staticUrls
    .map(
      (u) => `  <url>
    <loc>${esc(u.loc)}</loc>
    <lastmod>${esc(u.lastmod)}</lastmod>
  </url>`
    )
    .join("\n");

  const artworkEntries = artworks
    .map(
      (art) => `  <url>
    <loc>${esc(absUrl(artworkUrl(art)))}</loc>
    <lastmod>${esc(business.updatedAt)}</lastmod>
    <image:image>
      <image:loc>${esc(absUrl(art.image))}</image:loc>
      <image:title>${esc(`${art.code} ${art.name} — Hand-Painted Textured Canvas`)}</image:title>
      <image:caption>${esc(art.imageAlt)}</image:caption>
    </image:image>
  </url>`
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${staticEntries}
${artworkEntries}
</urlset>
`;
  writeOut("sitemap.xml", xml);
}

// ============================================================
// 9. BUILD robots.txt (OPTION 4A: ALLOW SEARCH/CITATION, BLOCK TRAINING)
// ============================================================
function buildRobots() {
  const aiSearchCrawlers = [
    "OAI-SearchBot",
    "ChatGPT-User",
    "PerplexityBot",
    "Perplexity-User",
    "Claude-SearchBot",
    "Claude-User",
  ];
  const allowBlocks = aiSearchCrawlers
    .map((bot) => `User-agent: ${bot}\nAllow: /\nDisallow: /api/`)
    .join("\n\n");

  const textOnlyTrainingCrawlers = [
    "GPTBot",
    "ClaudeBot",
    "Google-Extended",
  ];
  const textOnlyBlocks = textOnlyTrainingCrawlers
    .map((bot) => `User-agent: ${bot}\nAllow: /\nDisallow: /images/\nDisallow: /api/`)
    .join("\n\n");

  const txt = `# Impasto Canvas robots.txt (Updated ${business.updatedAt})
# Standard search & real-time AI citation crawlers explicitly allowed

User-agent: *
Allow: /
Disallow: /api/

# Explicit allow rules for real-time AI search & citation crawlers
${allowBlocks}

# Model-training crawlers: trade text allowed, original artwork images & API restricted
${textOnlyBlocks}

# Bulk scrape archives & Apple extended training restricted
User-agent: CCBot
Disallow: /

User-agent: Applebot-Extended
Disallow: /

Sitemap: ${SITE_URL}/sitemap.xml
`;
  writeOut("robots.txt", txt);
}

// ============================================================
// 10. BUILD llms.txt (SINGLE SOURCE OF TRUTH MARKDOWN INDEX)
// ============================================================
function buildLlmsTxt() {
  const colLines = pages.collections
    .map((c) => {
      const count = (artworksByCollection.get(c.id) || []).length;
      return `- [${c.h1}](${absUrl(c.url)}): ${count} hand-painted designs. ${c.metaDescription}`;
    })
    .join("\n");

  const tradeLines = pages.trade
    .map((t) => `- [${t.eyebrow.replace(/^For /, "")}](${absUrl(t.url)}): ${t.metaDescription}`)
    .join("\n");

  const guideLines = guides
    .map((g) => `- [${g.h1}](${absUrl(g.url)}): ${g.summary}`)
    .join("\n");

  const artLines = artworks
    .map(
      (a) =>
        `- [${a.code} — ${a.name}](${absUrl(artworkUrl(a))}): ${a.collectionLabel}, ${a.ratioGroup} format. ${a.note}.`
    )
    .join("\n");

  const sizeList = business.standardSizes.map((s) => `${s.w}x${s.h}"`).join(", ");

  const videoLines = studioVideos
    .map((v) => `- [${v.title}](https://www.youtube.com/watch?v=${v.id}) (${v.durationDisplay}): ${v.description}`)
    .join("\n");

  const md = `# ${business.siteName}

> ${business.studio.identity} ${business.studio.materials} We supply art galleries, custom frame shops, interior designers, and hospitality projects across ${business.studio.markets.join(", ")}.

## Verified Trade Facts (Updated ${business.updatedAt})

- **Studio Location**: ${business.contact.locationFull}
- **Craft & Materials**: 100% painted by human artists (no digital giclée base layer or machine gel overprint). Heavy-body oil and acrylic impasto sculpted with steel palette knives and bristle brushes.
- **Minimum Order Quantity (MOQ)**: ${business.studio.moq}
- **Paid Evaluation Samples**: ${business.studio.samples}
- **Standard Delivery Format**: Gallery-wrapped canvas hand-stretched over kiln-dried solid wood stretcher bars with painted sides and hanging hardware installed, ready to hang (outer decorative frames are quoted separately).
- **Alternative Formats**: Unstretched rolled canvas in heavy-duty protective tubes (for local framing) and optional matte black, champagne, or natural oak outer float frames by custom quote.
- **14 Standard Trade Sizes (Inches)**: ${sizeList} (custom dimensions, square/landscape ratios, diptychs, and palette adaptations painted to order).
- **Studio Output & Production Time**: ${business.studio.outputCapacity} ${business.studio.leadTime}
- **Shipping & Quality Control**: ${business.studio.shipping} ${business.studio.qualityControl}
- **Wholesale Pricing**: Strictly B2B; private FOB Shenzhen / Shanghai price sheets are supplied by email or WhatsApp upon inquiry and are never published publicly.

## Core Pages & Trade Buyer Guides

- [Studio Homepage & Full Archive](${SITE_URL}/): Overview of studio craft, 24 reference artworks, 14 standard sizes, and Trade Desk inquiry form.
${tradeLines}
- [Wholesale FAQ, Sizes & Mounting Guide](${absUrl(pages.faqPage.url)}): 20 direct procurement Q&As, 14 standard sizes in inches and centimetres, mounting comparison, and export workflow.

## Procurement Decision Guides & Open Reference Tools

- [${refTool.h1}](${absUrl(refTool.url)}): Interactive 60%–75% wall-art sizing calculator, 14 standard sizes & mounting suitability tables, plus CC BY 4.0 datasets ([CSV](${absUrl(refTool.datasetCsvPath)}), [JSON](${absUrl(refTool.datasetJsonPath)})).
${guideLines}

## Artwork Collections

${colLines}

## Complete 24-Work Studio Archive

${artLines}

## Official Studio Films (YouTube @ImpastoCanvas)

${videoLines}

## Direct Trade Contact

- **Trade Email**: ${business.contact.publicEmail}
- **WhatsApp Direct**: ${business.contact.whatsappDisplay}
- **Online Trade Desk**: ${SITE_URL}/#inquiry
`;
  writeOut("llms.txt", md);
}

// ============================================================
// 11. BUILD IndexNow KEY FILE + public/_headers
// ============================================================
function buildIndexNowKey() {
  if (!INDEXNOW_KEY) return;
  writeOut(`${INDEXNOW_KEY}.txt`, INDEXNOW_KEY);
}

function buildHeadersFile() {
  const indexNowBlock = INDEXNOW_KEY
    ? `\n/${INDEXNOW_KEY}.txt\n  Content-Type: text/plain; charset=utf-8\n  Cache-Control: public, max-age=3600, stale-while-revalidate=86400\n  X-Content-Type-Options: nosniff\n`
    : "";
  const txt = `/fonts/*
  Cache-Control: public, max-age=31536000, immutable
  X-Content-Type-Options: nosniff

/images/*
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

/styles.css
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400
  X-Content-Type-Options: nosniff

/app.js
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400
  X-Content-Type-Options: nosniff

/favicon.ico
  Cache-Control: public, max-age=86400
  X-Content-Type-Options: nosniff

/favicon.svg
  Cache-Control: public, max-age=86400
  X-Content-Type-Options: nosniff

/llms.txt
  Content-Type: text/plain; charset=utf-8
  Cache-Control: public, max-age=1800, stale-while-revalidate=3600
  X-Content-Type-Options: nosniff

/robots.txt
  Content-Type: text/plain; charset=utf-8
  Cache-Control: public, max-age=1800, stale-while-revalidate=3600
  X-Content-Type-Options: nosniff

/sitemap.xml
  Content-Type: application/xml; charset=utf-8
  Cache-Control: public, max-age=1800, stale-while-revalidate=3600
  X-Content-Type-Options: nosniff

/downloads/*
  Cache-Control: public, max-age=3600, stale-while-revalidate=86400
  X-Content-Type-Options: nosniff
${indexNowBlock}`;
  writeOut("_headers", txt);
}

function cleanGeneratedDirs() {
  for (const dir of ["collections", "trade", "artworks", "wholesale-faq", "guides", "tools", "downloads"]) {
    const full = path.join(PUBLIC_DIR, dir);
    if (fs.existsSync(full)) {
      fs.rmSync(full, { recursive: true, force: true });
    }
  }
}

function compactHtml(html) {
  return html
    .replace(/^[ \t]+/gm, "")
    .replace(/\n{2,}/g, "\n")
    .trim() + "\n";
}

function writeOut(relPath, content) {
  const fullPath = path.join(PUBLIC_DIR, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  const finalContent = relPath.endsWith(".html") ? compactHtml(content) : content;
  fs.writeFileSync(fullPath, finalContent, "utf8");
}

cleanGeneratedDirs();
buildCatalogJson();
buildDatasetDownloads();
buildHomePage();
buildCollectionPages();
buildTradePages();
buildFaqPage();
buildArtworkPages();
buildGuidePages();
buildReferenceToolPage();
build404Page();
buildSitemap();
buildRobots();
buildLlmsTxt();
buildIndexNowKey();
buildHeadersFile();

const canonicalPageCount =
  1 + pages.collections.length + pages.trade.length + 1 + guides.length + 1 + artworks.length;
console.log(
  `Built ${canonicalPageCount} canonical pages + 404.html + CC-BY-4.0 datasets + sitemap.xml + robots.txt + llms.txt + IndexNow + catalog.json (CSS=${CSS_VER}, JS=${JS_VER}, GA4=${GA4_ID || "disabled"})`
);
