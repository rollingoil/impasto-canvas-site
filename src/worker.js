const EXPECTED_ACTION = "trade_inquiry";
const EXPECTED_HOSTNAMES = new Set(["impastocanvas.com", "www.impastocanvas.com"]);
const FROM_EMAIL = "inquiry@forms.impastocanvas.com";
const FROM_NAME = "Impasto Canvas Website";
const TO_EMAIL = "jayce@impastocanvas.com";
const TO_NAME = "Jayce Liang";
const FIXED_SUBJECT_PREFIX = "[Impasto Canvas Web Inquiry]";
const IMAGE_ORIGIN_BASE = "https://raw.githubusercontent.com/rollingoil/impasto-canvas-site/main/public/images/";

function jsonResp(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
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

async function handleImageProxy(request, url, ctx) {
  const filename = url.pathname.slice("/images/".length);
  if (!/^[A-Za-z0-9_-]+\.(webp|jpg|jpeg|png)$/.test(filename)) {
    return new Response("Not Found", { status: 404 });
  }

  const cache = caches.default;
  const cacheKey = new Request(url.toString(), { method: "GET" });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const upstream = await fetch(`${IMAGE_ORIGIN_BASE}${filename}`, {
    cf: { cacheEverything: true, cacheTtl: 31536000 },
  });
  if (!upstream.ok) {
    return new Response("Not Found", { status: 404 });
  }

  const contentType = filename.endsWith(".webp")
    ? "image/webp"
    : filename.endsWith(".png")
      ? "image/png"
      : "image/jpeg";

  const resp = new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });

  ctx.waitUntil(cache.put(cacheKey, resp.clone()));
  return resp;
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

  // Honeypot silent drop check
  if (typeof body.website_hp === "string" && body.website_hp.trim().length > 0) {
    return jsonResp({ ok: false, error: "Forbidden" }, 403);
  }

  const name = sanitizeLine(body.name, 100);
  const email = sanitizeLine(body.email, 160).toLowerCase();
  const company = sanitizeLine(body.company, 140);
  const buyerType = sanitizeLine(body.buyerType, 100);
  const country = sanitizeLine(body.country, 80);
  const quantity = sanitizeLine(body.quantity, 80);
  const skus = sanitizeLine(body.skus, 300) || "General Catalog / Not Specified";
  const message = sanitizeMultiline(body.message, 2500);
  const sourceUrl = sanitizeLine(body.sourceUrl || "https://impastocanvas.com/", 240);
  const token = body["cf-turnstile-response"];

  if (!name || !isValidEmail(email) || !company || !buyerType || !country || !quantity || !message) {
    return jsonResp({ ok: false, error: "Please fill in all required fields with a valid work email address." }, 400);
  }

  // Canonical server-side Turnstile siteverify (fail closed)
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
    `Source Channel: website_form`,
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
    `Selected Artworks / SKUs: ${skus}`,
    "",
    "Inquiry Message:",
    "------------------------------------------",
    message,
    "------------------------------------------",
    "",
    "Note: Replying directly to this email will send to the buyer's Reply-To address.",
  ].join("\n");

  const htmlBody = `
<!doctype html>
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
        <tr><td style="padding:7px 0;color:#57534E;">Selected SKUs</td><td style="padding:7px 0;">${escapeHtml(skus)}</td></tr>
      </table>
      <div style="margin-top:18px;padding:16px;background:#FAF8F4;border:1px solid #E5DED2;border-radius:6px;white-space:pre-wrap;font-size:14px;line-height:1.6;">${escapeHtml(message)}</div>
      <p style="margin:18px 0 0;font-size:12px;color:#78716C;">
        Source: ${escapeHtml(sourceUrl)} · UTC: ${escapeHtml(submittedAt)} · CF-Country: ${escapeHtml(cfCountry)}
      </p>
    </div>
  </div>
</body>
</html>`.trim();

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

    // Redirect www -> apex for canonical SEO (keep POST /api/inquiry working on both)
    if (url.hostname === "www.impastocanvas.com" && request.method === "GET") {
      url.hostname = "impastocanvas.com";
      return Response.redirect(url.toString(), 301);
    }

    if (url.pathname === "/api/health") {
      return jsonResp({ ok: true, service: "impasto-canvas" });
    }

    if (url.pathname === "/api/inquiry") {
      return handleInquiry(request, env);
    }

    if (url.pathname.startsWith("/images/") && (request.method === "GET" || request.method === "HEAD")) {
      return handleImageProxy(request, url, ctx);
    }

    return env.ASSETS.fetch(request);
  },
};
