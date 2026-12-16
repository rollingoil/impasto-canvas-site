const EXPECTED_ACTION = "trade_inquiry";
const EXPECTED_HOSTNAMES = new Set(["impastocanvas.com", "www.impastocanvas.com"]);
const FROM_EMAIL = "inquiry@forms.impastocanvas.com";
const FROM_NAME = "Impasto Canvas Website";
const TO_EMAIL = "jayce@impastocanvas.com";
const TO_NAME = "Jayce Liang";
const FIXED_SUBJECT_PREFIX = "[Impasto Canvas Web Inquiry]";
const ORIGIN_PUBLIC_BASE = "https://raw.githubusercontent.com/rollingoil/impasto-canvas-site/main/public";
const CACHE_VERSION = "v5";

const STATIC_ROUTES = {
  "/": { file: "/index.html", contentType: "text/html; charset=utf-8", ttl: 300 },
  "/index.html": { file: "/index.html", contentType: "text/html; charset=utf-8", ttl: 300 },
  "/styles.css": { file: "/styles.css", contentType: "text/css; charset=utf-8", ttl: 300 },
  "/app.js": { file: "/app.js", contentType: "application/javascript; charset=utf-8", ttl: 300 },
  "/catalog.json": { file: "/catalog.json", contentType: "application/json; charset=utf-8", ttl: 300 },
  "/favicon.svg": { file: "/favicon.svg", contentType: "image/svg+xml; charset=utf-8", ttl: 86400 },
  "/robots.txt": { file: "/robots.txt", contentType: "text/plain; charset=utf-8", ttl: 3600 },
  "/sitemap.xml": { file: "/sitemap.xml", contentType: "application/xml; charset=utf-8", ttl: 3600 },
};

function jsonResp(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function sanitizeLine(val, maxLen = 160) {
  return String(val ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, maxLen);
}

function sanitizeMultiline(val, maxLen = 2500) {
  return String(val ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .trim()
    .slice(0, maxLen);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isValidEmail(email) {
  return /^[^\s@<>(),;:"[\]\\]+@[^\s@<>(),;:"[\]\\]+\.[^\s@<>(),;:"[\]\\]{2,}$/.test(email) && email.length <= 160;
}

async function serveFromOrigin(request, originPath, contentType, ttl, immutable, ctx) {
  const cache = caches.default;
  const cacheUrl = new URL(request.url);
  cacheUrl.search = immutable ? "" : `?_cv=${CACHE_VERSION}`;
  const cacheKey = new Request(cacheUrl.toString(), { method: "GET" });

  const cached = await cache.match(cacheKey);
  if (cached) {
    return request.method === "HEAD" ? new Response(null, { status: cached.status, headers: cached.headers }) : cached;
  }

  const upstreamUrl = immutable
    ? `${ORIGIN_PUBLIC_BASE}${originPath}`
    : `${ORIGIN_PUBLIC_BASE}${originPath}?_cv=${CACHE_VERSION}`;
  const upstream = await fetch(upstreamUrl, {
    cf: { cacheEverything: true, cacheTtl: ttl },
  });
  if (!upstream.ok) {
    return new Response("Not Found", { status: 404 });
  }

  const isHtml = contentType.startsWith("text/html");
  const headers = new Headers({
    "Content-Type": contentType,
    "Cache-Control": immutable
      ? `public, max-age=${ttl}, immutable`
      : isHtml
        ? "public, max-age=0, must-revalidate"
        : `public, max-age=${ttl}, stale-while-revalidate=600`,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
  });

  if (contentType.startsWith("text/html")) {
    headers.set("X-Frame-Options", "SAMEORIGIN");
  }

  const bodyBuf = await upstream.arrayBuffer();
  const resp = new Response(bodyBuf, { status: 200, headers });
  ctx.waitUntil(cache.put(cacheKey, resp.clone()));

  return request.method === "HEAD" ? new Response(null, { status: 200, headers }) : resp;
}

async function verifyTurnstile(token, clientIp, secret) {
  if (typeof token !== "string" || token.length === 0 || token.length > 2048 || !secret) {
    return { ok: false, reason: "missing_or_invalid_token" };
  }

  let result;
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({
        secret,
        response: token,
        remoteip: clientIp || "",
      }),
    });
    if (!r.ok) {
      return { ok: false, reason: `siteverify_http_${r.status}` };
    }
    result = await r.json();
  } catch (_) {
    return { ok: false, reason: "siteverify_network_error" };
  }

  if (
    !result ||
    result.success !== true ||
    result.action !== EXPECTED_ACTION ||
    !EXPECTED_HOSTNAMES.has(result.hostname)
  ) {
    return { ok: false, reason: "siteverify_rejected" };
  }

  return { ok: true };
}

async function handleInquiry(request, env) {
  if (request.method !== "POST") {
    return jsonResp({ ok: false, error: "Method not allowed" }, 405);
  }

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResp({ ok: false, error: "Invalid request payload" }, 400);
  }

  if (typeof body.website_hp === "string" && body.website_hp.trim().length > 0) {
    return jsonResp({ ok: false, error: "Forbidden" }, 403);
  }

  const name = sanitizeLine(body.name, 100);
  const email = sanitizeLine(body.email, 160).toLowerCase();
  const company = sanitizeLine(body.company, 140);
  const buyerType = sanitizeLine(body.buyerType, 100);
  const country = sanitizeLine(body.country, 80);
  const quantity = sanitizeLine(body.quantity, 80);
  const mounting = sanitizeLine(body.mounting, 120) || "Gallery-Wrapped Stretched Canvas (Standard)";
  const skus = sanitizeLine(body.skus, 300) || "General Catalog / Not Specified";
  const message = sanitizeMultiline(body.message, 2500);
  const sourceUrl = sanitizeLine(body.sourceUrl || "https://impastocanvas.com/", 240);
  const token = body["cf-turnstile-response"];

  if (!name || !isValidEmail(email) || !company || !buyerType || !country || !quantity || !message) {
    return jsonResp({ ok: false, error: "Please fill in all required fields with a valid work email address." }, 400);
  }

  const clientIp = request.headers.get("CF-Connecting-IP") || "";
  const cfCountry = request.cf?.country || "unknown";
  const check = await verifyTurnstile(token, clientIp, env.TURNSTILE_SECRET);
  if (!check.ok) {
    return jsonResp({ ok: false, error: "Bot verification failed. Please refresh the check and try again." }, 403);
  }

  const submittedAt = new Date().toISOString();
  const skuShort = skus.length > 60 ? `${skus.slice(0, 57)}...` : skus;
  const subject = `${FIXED_SUBJECT_PREFIX} ${company} (${country}) — ${skuShort}`;

  const textBody = [
    "NEW WEBSITE TRADE INQUIRY — IMPASTO CANVAS",
    "==========================================",
    "Source Channel: website_form",
    `Source URL: ${sourceUrl}`,
    `Submitted At (UTC): ${submittedAt}`,
    `Visitor CF Country: ${cfCountry}`,
    "",
    `Buyer Name: ${name}`,
    `Buyer Email (Reply-To): ${email}`,
    `Company / Gallery / Studio: ${company}`,
    `Business Type: ${buyerType}`,
    `Destination Market: ${country}`,
    `Estimated Order Volume: ${quantity}`,
    `Preferred Mounting: ${mounting}`,
    `Selected Artworks / SKUs: ${skus}`,
    "",
    "Inquiry Message:",
    "------------------------------------------",
    message,
    "------------------------------------------",
    "",
    "Note: Replying directly to this email will send to the buyer's Reply-To address.",
  ].join("\n");

  const htmlBody = `<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#FAF8F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1C1917;">
  <div style="max-width:640px;margin:0 auto;background:#FFFFFF;border:1px solid #E5DED2;border-radius:10px;overflow:hidden;">
    <div style="background:#1C1917;color:#FAF8F4;padding:20px 24px;">
      <div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#D8B57C;">Impasto Canvas · Website Inquiry</div>
      <h2 style="margin:6px 0 0;font-size:20px;font-weight:600;">${escapeHtml(company)} — ${escapeHtml(country)}</h2>
    </div>
    <div style="padding:22px 24px;">
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <tr><td style="padding:7px 0;color:#57534E;width:185px;">Buyer Name</td><td style="padding:7px 0;font-weight:600;">${escapeHtml(name)}</td></tr>
        <tr><td style="padding:7px 0;color:#57534E;">Work Email (Reply-To)</td><td style="padding:7px 0;font-weight:600;"><a href="mailto:${escapeHtml(email)}" style="color:#9C7444;">${escapeHtml(email)}</a></td></tr>
        <tr><td style="padding:7px 0;color:#57534E;">Company / Gallery</td><td style="padding:7px 0;">${escapeHtml(company)}</td></tr>
        <tr><td style="padding:7px 0;color:#57534E;">Business Type</td><td style="padding:7px 0;">${escapeHtml(buyerType)}</td></tr>
        <tr><td style="padding:7px 0;color:#57534E;">Destination Market</td><td style="padding:7px 0;">${escapeHtml(country)}</td></tr>
        <tr><td style="padding:7px 0;color:#57534E;">Estimated Volume</td><td style="padding:7px 0;">${escapeHtml(quantity)}</td></tr>
        <tr><td style="padding:7px 0;color:#57534E;">Preferred Mounting</td><td style="padding:7px 0;">${escapeHtml(mounting)}</td></tr>
        <tr><td style="padding:7px 0;color:#57534E;">Selected SKUs</td><td style="padding:7px 0;">${escapeHtml(skus)}</td></tr>
      </table>
      <div style="margin-top:18px;padding:16px;background:#FAF8F4;border:1px solid #E5DED2;border-radius:6px;white-space:pre-wrap;font-size:14px;line-height:1.6;">${escapeHtml(message)}</div>
      <p style="margin:18px 0 0;font-size:12px;color:#78716C;">
        Source: ${escapeHtml(sourceUrl)} · UTC: ${escapeHtml(submittedAt)} · CF-Country: ${escapeHtml(cfCountry)}
      </p>
    </div>
  </div>
</body>
</html>`;

  try {
    const sendResult = await env.EMAIL.send({
      from: { email: FROM_EMAIL, name: FROM_NAME },
      to: { email: TO_EMAIL, name: TO_NAME },
      replyTo: { email, name },
      subject,
      text: textBody,
      html: htmlBody,
    });
    return jsonResp({ ok: true, messageId: sendResult?.messageId || null }, 200);
  } catch (err) {
    return jsonResp(
      { ok: false, error: "Inquiry delivery temporarily unavailable. Please message us on WhatsApp (+86 13652667352)." },
      502
    );
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.hostname === "www.impastocanvas.com" && (request.method === "GET" || request.method === "HEAD")) {
      url.hostname = "impastocanvas.com";
      return Response.redirect(url.toString(), 301);
    }

    if (url.pathname === "/api/health") {
      return jsonResp({ ok: true, service: "impasto-canvas" });
    }

    if (url.pathname === "/api/inquiry") {
      return handleInquiry(request, env);
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    const staticHit = STATIC_ROUTES[url.pathname];
    if (staticHit) {
      return serveFromOrigin(request, staticHit.file, staticHit.contentType, staticHit.ttl, false, ctx);
    }

    if (url.pathname.startsWith("/images/")) {
      const filename = url.pathname.slice("/images/".length);
      if (!/^(rooms\/)?[A-Za-z0-9_-]+\.(webp|jpg|jpeg|png)$/.test(filename)) {
        return new Response("Not Found", { status: 404 });
      }
      const ct = filename.endsWith(".webp")
        ? "image/webp"
        : filename.endsWith(".png")
          ? "image/png"
          : "image/jpeg";
      return serveFromOrigin(request, `/images/${filename}`, ct, 31536000, true, ctx);
    }

    return new Response("Not Found", { status: 404 });
  },
};
