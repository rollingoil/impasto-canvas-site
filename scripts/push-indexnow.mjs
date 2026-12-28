#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const business = JSON.parse(fs.readFileSync(path.join(ROOT, "content", "business.json"), "utf8"));
const siteUrl = business.siteUrl.replace(/\/$/, "");
const host = new URL(siteUrl).hostname;
const key = String(business.indexNowKey || "").trim();

if (!key || !/^[a-f0-9]{16,128}$/i.test(key)) {
  console.error("Invalid or missing indexNowKey in content/business.json");
  process.exit(1);
}

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const customUrls = args.filter((a) => !a.startsWith("--"));

let urlList;
if (customUrls.length > 0) {
  urlList = customUrls.map((u) => (u.startsWith("http") ? u : `${siteUrl}${u.startsWith("/") ? u : `/${u}`}`));
} else {
  const sitemapXml = fs.readFileSync(path.join(ROOT, "public", "sitemap.xml"), "utf8");
  urlList = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}

if (urlList.length === 0) {
  console.error("No URLs found to submit to IndexNow.");
  process.exit(1);
}

const keyLocation = `${siteUrl}/${key}.txt`;
const payload = {
  host,
  key,
  keyLocation,
  urlList,
};

const endpoints = [
  "https://api.indexnow.org/indexnow",
  "https://www.bing.com/indexnow",
];

if (dryRun) {
  console.log(JSON.stringify({ dryRun: true, endpoints, count: urlList.length, keyLocation, sample: urlList.slice(0, 5) }, null, 2));
  process.exit(0);
}

let allOk = true;
for (const endpoint of endpoints) {
  const resp = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify(payload),
  });
  const bodyText = await resp.text().catch(() => "");
  if (resp.status === 200 || resp.status === 202) {
    console.log(`IndexNow PASS [${endpoint}]: HTTP ${resp.status} submitted ${urlList.length} URLs for ${host}`);
  } else {
    console.error(`IndexNow FAILED [${endpoint}]: HTTP ${resp.status} ${bodyText}`);
    allOk = false;
  }
}
process.exit(allOk ? 0 : 1);
