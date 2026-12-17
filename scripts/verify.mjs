#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import workerModule from "../src/worker.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONTENT_DIR = path.join(ROOT, "content");
const PUBLIC_DIR = path.join(ROOT, "public");

const business = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, "business.json"), "utf8"));
const artworks = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, "artworks.json"), "utf8"));
const pages = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, "pages.json"), "utf8"));

const SITE_URL = business.siteUrl.replace(/\/$/, "");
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

// 1. Expected 32 canonical pages
const expectedPaths = [
  "/",
  ...pages.collections.map((c) => c.url),
  ...pages.trade.map((t) => t.url),
  pages.faqPage.url,
  ...artworks.map((a) => `/artworks/${a.slug}/`),
];

assert(expectedPaths.length === 32, `Expected 32 canonical pages, got ${expectedPaths.length}`);

// Check unique SKUs, slugs, and actual image pixel dimensions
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
}

// 2. Check generated HTML pages, SEO tags, OG dimensions, JSON-LD, links, same-page anchors, copy red lines
const titles = new Map();
const descriptions = new Map();
const inboundLinks = new Map(expectedPaths.map((p) => [p, 0]));

const FORBIDDEN_PATTERNS = [
  { re: /jayce@impastocanvas\.com/i, label: "internal inbox email leaked" },
  { re: /inquiry@forms\.impastocanvas\.com/i, label: "internal form sender leaked" },
  { re: /500\s*\/\s*mo|500\s+pcs|500\s+framed/i, label: "unapproved 500/month capacity claim" },
  { re: /100%\s+credited|credited\s+(in\s+full|against|on)/i, label: "unapproved sample credit claim" },
  { re: /no freebies/i, label: "informal phrasing 'no freebies'" },
  { re: /\bWhether you(?:'re| are| need)\b/i, label: "AI-tell opener 'Whether you...'" },
  { re: /\b(?:delve|tapestry|game-changer|best-in-class|world-class|seamless|seamlessly|elevate|unlock|streamline|unleash)\b/i, label: "AI-tell buzzword" },
  { re: /\b(?:it'?s not|this isn'?t)\s+[^.]{1,40},\s*it'?s\b/i, label: "AI-tell contrast reveal" },
  { re: /"@type"\s*:\s*"Product"/i, label: "bare retail Product schema without price" },
  { re: /"price"\s*:\s*(?:0|"0"|"Contact)/i, label: "fake schema price" },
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
    } catch (err) {
      assert(false, `Invalid JSON-LD on ${urlPath}: ${err.message}`);
    }
  }

  // Internal links, images, and same-page anchors
  checkSamePageAnchors(html, urlPath);
  for (const m of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
    const target = m[1];
    if (target.startsWith("/api/")) continue;
    const disk = resolvePublicTarget(target);
    assert(fs.existsSync(disk), `Broken internal reference "${target}" on ${urlPath}`);
    const norm = target.split("#")[0].split("?")[0];
    if (inboundLinks.has(norm) && norm !== urlPath) {
      inboundLinks.set(norm, inboundLinks.get(norm) + 1);
    }
  }

  for (const pat of FORBIDDEN_PATTERNS) {
    if (pat.re.test(html)) {
      assert(false, `Forbidden pattern (${pat.label}) found on ${urlPath}`);
    }
  }
}

// Verify 404.html links & same-page anchors too
const html404 = fs.readFileSync(path.join(PUBLIC_DIR, "404.html"), "utf8");
checkSamePageAnchors(html404, "/404.html");
for (const m of html404.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
  const target = m[1];
  if (target.startsWith("/api/")) continue;
  assert(fs.existsSync(resolvePublicTarget(target)), `Broken internal reference "${target}" on /404.html`);
}

// Check orphan pages
for (const [p, count] of inboundLinks.entries()) {
  if (p !== "/") {
    assert(count >= 1, `Orphan page with 0 inbound links: ${p}`);
  }
}

// 3. Homepage static crawlability check
const homeHtml = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf8");
for (const a of artworks) {
  assert(homeHtml.includes(`href="/artworks/${a.slug}/"`), `Homepage raw HTML missing artwork link for ${a.code}`);
}
for (const s of business.standardSizes) {
  assert(homeHtml.includes(`data-preview-size="${s.key}"`), `Homepage raw HTML missing standard size ${s.key}`);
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
assert(robotsTxt.includes("Disallow: /api/"), "robots.txt must disallow /api/");
for (const bot of ["GPTBot", "ClaudeBot", "CCBot", "Applebot-Extended", "Google-Extended"]) {
  assert(robotsTxt.includes(`User-agent: ${bot}\nDisallow: /`), `robots.txt missing Disallow for ${bot}`);
}
assert(robotsTxt.includes(`Sitemap: ${SITE_URL}/sitemap.xml`), "robots.txt missing sitemap declaration");

// 6. Verify llms.txt exact Markdown link URL set covers all 32 canonical pages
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

// 7. Unit-test Worker routing, canonical 301s, HEAD, 404, streaming byte limit, and /api/inquiry guards
const mockEnv = {
  ASSETS: {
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
          ? "text/html; charset=utf-8"
          : ext === ".xml"
            ? "application/xml"
            : ext === ".json"
              ? "application/json"
              : ext === ".txt"
                ? "text/plain"
                : "application/octet-stream";
      return new Response(req.method === "HEAD" ? null : buf, {
        status: 200,
        headers: { "Content-Type": ct },
      });
    },
  },
};

async function runWorkerTests() {
  const rHealth = await workerModule.fetch(new Request("https://impastocanvas.com/api/health"), mockEnv);
  assert(rHealth.status === 200, `/api/health expected 200, got ${rHealth.status}`);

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

  const r404 = await workerModule.fetch(new Request("https://impastocanvas.com/does-not-exist"), mockEnv);
  assert(r404.status === 404, `Nonexistent path expected direct 404, got ${r404.status}`);

  const r404Direct = await workerModule.fetch(new Request("https://impastocanvas.com/404.html"), mockEnv);
  assert(r404Direct.status === 404, `/404.html direct expected 404, got ${r404Direct.status}`);
  const rHeadersDirect = await workerModule.fetch(new Request("https://impastocanvas.com/_headers"), mockEnv);
  assert(rHeadersDirect.status === 404, `/_headers direct expected 404, got ${rHeadersDirect.status}`);

  for (const p of ["/", "/wholesale-faq/", "/artworks/pa-l01-rainy-boulevard/", "/llms.txt", "/robots.txt", "/sitemap.xml"]) {
    const rGet = await workerModule.fetch(new Request(`https://impastocanvas.com${p}`), mockEnv);
    const rHead = await workerModule.fetch(new Request(`https://impastocanvas.com${p}`, { method: "HEAD" }), mockEnv);
    assert(rGet.status === 200 && rHead.status === 200, `GET/HEAD failed for ${p}: ${rGet.status}/${rHead.status}`);
    assert(rGet.headers.get("content-type") === rHead.headers.get("content-type"), `Content-Type mismatch on HEAD for ${p}`);
  }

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

  // Honeypot & incomplete JSON guard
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
}

await runWorkerTests();

if (errors.length) {
  console.error(`FAILED with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}

console.log(
  `PASS: 32 canonical pages + 404.html, OG image dimensions, JSON-LD @graph, 0 broken links/anchors, 0 orphan pages, 0 forbidden copy patterns, exact 1:1 sitemap/llms.txt, and Worker routing/byte-limit/API tests all verified.`
);
