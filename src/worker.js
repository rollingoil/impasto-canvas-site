const EXPECTED_ACTION = "trade_inquiry";
const EXPECTED_HOSTNAMES = new Set(["impastocanvas.com", "www.impastocanvas.com"]);
const FROM_EMAIL = "inquiry@forms.impastocanvas.com";
const FROM_NAME = "Impasto Canvas Website";
const TO_EMAIL = "jayce@impastocanvas.com";
const TO_NAME = "Jayce Liang";
const FIXED_SUBJECT_PREFIX = "[Impasto Canvas Web Inquiry]";
const MAX_INQUIRY_BYTES = 32_768;
const KV_BACKUP_TTL_SECONDS = 90 * 24 * 60 * 60; // 90 days (7,776,000s)
const DEFAULT_EMAIL_TIMEOUT_MS = 12_000;
const INDEXNOW_KEY = "b430cb7ac183ca955030bb9affb19def";

// EEA (27 EU + IS, LI, NO) + UK (GB) + Switzerland (CH)
const EEA_UK_CH_COUNTRIES = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR",
  "DE", "GR", "HU", "IS", "IE", "IT", "LV", "LI", "LT", "LU",
  "MT", "NL", "NO", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
  "GB", "CH",
]);

// Allowlists for zero-PII observability logs
const ALLOWED_BUYER_TYPES = new Set([
  "Art Gallery / Retail Shop",
  "Interior Designer / Home Staging",
  "Frame Shop / Art Wholesaler",
  "Hospitality / Contract Project",
  "Online Wall Art Brand / Dropship",
  "Other Trade Buyer",
]);

const ALLOWED_MARKETS = new Set([
  "United States (US)",
  "Canada (CA)",
  "United Kingdom (GB)",
  "Australia (AU)",
  "Germany (DE)",
  "France (FR)",
  "Netherlands (NL)",
  "Other Europe / International",
]);

const KNOWN_CANONICAL_PATHS = new Set([
  "/",
  "/collections/abstract-textured-paintings/",
  "/collections/floral-botanical-paintings/",
  "/collections/landscape-city-paintings/",
  "/trade/galleries-frame-shops/",
  "/trade/interior-designers/",
  "/trade/hospitality-art/",
  "/wholesale-faq/",
  "/guides/impasto-vs-giclee-gel-overprint/",
  "/guides/stretched-canvas-vs-rolled-tube-shipping/",
  "/guides/hotel-wall-art-sizing-ffe-guide/",
  "/guides/wholesale-batch-qc-color-consistency/",
  "/guides/hand-painted-oil-painting-hs-9701-duty-freight-guide/",
  "/guides/gallery-opening-assortment-moq-10-guide/",
  "/guides/custom-color-matching-diptych-recomposition/",
  "/guides/coastal-hotel-wall-art-humidity-glare-hardware/",
  "/tools/wall-art-sizing-packing-reference/",
  "/artworks/pa-a01-spectrum-mosaic/",
  "/artworks/pa-a02-blue-current/",
  "/artworks/pa-a03-gilded-mosaic/",
  "/artworks/pa-a04-textured-bloom/",
  "/artworks/pa-a06-neutral-study/",
  "/artworks/pa-a07-carnival/",
  "/artworks/pa-a08-botanical-relief/",
  "/artworks/pa-f01-blossom-mosaic/",
  "/artworks/pa-f02-white-stems/",
  "/artworks/pa-f03-gilded-peony/",
  "/artworks/pa-f04-porcelain-garden/",
  "/artworks/pa-f05-magnolia/",
  "/artworks/pa-f06-golden-branch/",
  "/artworks/pa-f07-wisteria-cascade/",
  "/artworks/pa-f08-lotus-garden/",
  "/artworks/pa-a05-birch-forest-path/",
  "/artworks/pa-l01-rainy-boulevard/",
  "/artworks/pa-l02-autumn-lake/",
  "/artworks/pa-l03-forest-canopy/",
  "/artworks/pa-l04-canopy-of-colour/",
  "/artworks/pa-l05-blossom-tree/",
  "/artworks/pa-l06-city-lights/",
  "/artworks/pa-l07-night-street/",
  "/artworks/pa-l08-sunset-wave/",
]);

const EXACT_CONTENT_TYPES = {
  "/llms.txt": "text/plain; charset=utf-8",
  "/robots.txt": "text/plain; charset=utf-8",
  "/sitemap.xml": "application/xml; charset=utf-8",
  "/catalog.json": "application/json; charset=utf-8",
  "/favicon.ico": "image/x-icon",
  "/favicon.svg": "image/svg+xml; charset=utf-8",
  "/downloads/impasto-trade-wall-art-sizing-reference.csv": "text/csv; charset=utf-8",
  "/downloads/impasto-trade-wall-art-sizing-reference.json": "application/json; charset=utf-8",
  [`/${INDEXNOW_KEY}.txt`]: "text/plain; charset=utf-8",
};

// Structural & observed 2019–2020 WordPress legacy URLs -> single-hop 301 to current canonical targets
// Scanner probes (/wp-login.php, /*.php, /*/feed/, /.env, /wp-includes/*) intentionally remain hard 404.
const LEGACY_REDIRECTS = {
  "/all-paintings": "/",
  "/all-paintings/": "/",
  "/home": "/",
  "/home/": "/",
  "/about": "/",
  "/about/": "/",
  "/about-us": "/#studio",
  "/about-us/": "/#studio",
  "/get-in-touch": "/#inquiry",
  "/get-in-touch/": "/#inquiry",
  "/contact": "/#inquiry",
  "/contact/": "/#inquiry",
  "/contact-us": "/#inquiry",
  "/contact-us/": "/#inquiry",
  "/shop": "/#archive",
  "/shop/": "/#archive",
  "/paintings": "/#archive",
  "/paintings/": "/#archive",
  "/gallery": "/#archive",
  "/gallery/": "/#archive",
  "/collections": "/#series",
  "/collections/": "/#series",
  "/faq": "/wholesale-faq/",
  "/faq/": "/wholesale-faq/",
  "/category/paintings": "/#archive",
  "/category/paintings/": "/#archive",
  "/cityscape": "/collections/landscape-city-paintings/",
  "/cityscape/": "/collections/landscape-city-paintings/",
  "/cityscape-2": "/collections/landscape-city-paintings/",
  "/cityscape-2/": "/collections/landscape-city-paintings/",
  "/sunny-day": "/collections/landscape-city-paintings/",
  "/sunny-day/": "/collections/landscape-city-paintings/",
  "/coming-back-home": "/collections/landscape-city-paintings/",
  "/coming-back-home/": "/collections/landscape-city-paintings/",
  "/boat": "/collections/landscape-city-paintings/",
  "/boat/": "/collections/landscape-city-paintings/",
  "/greenery": "/collections/floral-botanical-paintings/",
  "/greenery/": "/collections/floral-botanical-paintings/",
};

function resolveLegacyRedirect(pathname) {
  const lower = pathname.toLowerCase();
  if (LEGACY_REDIRECTS[lower]) return LEGACY_REDIRECTS[lower];
  if (/^\/category\/paintings\/page\/\d+\/?$/.test(lower)) return "/#archive";
  return null;
}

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

function redactEmails(str) {
  return String(str ?? "").replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[redacted-email]");
}

function classifyEmailError(err) {
  const msg = String(err?.message || "").toLowerCase();
  if (err?.code === "EMAIL_TIMEOUT" || msg.includes("timeout")) return "email_timeout";
  if (msg.includes("binding unavailable")) return "email_binding_unavailable";
  return "email_send_failed";
}

function safeLogSourcePath(sourceUrl) {
  try {
    const u = new URL(sourceUrl);
    if (!EXPECTED_HOSTNAMES.has(u.hostname)) return "/external";
    return KNOWN_CANONICAL_PATHS.has(u.pathname) ? u.pathname : "/other";
  } catch (_) {
    return "/other";
  }
}

function sanitizeSourceUrl(raw) {
  const cleaned = sanitizeLine(raw, 512);
  if (!cleaned) return "https://impastocanvas.com/";
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      const host = EXPECTED_HOSTNAMES.has(parsed.hostname) ? "impastocanvas.com" : parsed.hostname;
      return `https://${host}${parsed.pathname}`.slice(0, 240);
    }
  } catch (_) {
    // Fall back to sanitized path
  }
  return cleaned.split("?")[0].split("#")[0].slice(0, 240) || "https://impastocanvas.com/";
}

function sanitizeUtmToken(val, maxLen = 80) {
  const raw = String(val ?? "").trim();
  if (!raw || raw.includes("@")) return "";
  return raw.replace(/\s+/g, "_").replace(/[^A-Za-z0-9._-]/g, "").slice(0, maxLen);
}

function sanitizeReferrerHost(val) {
  const raw = String(val ?? "").trim().toLowerCase();
  if (!raw) return "";
  let host = raw;
  if (raw.includes("://")) {
    try {
      const u = new URL(raw);
      if ((u.protocol !== "https:" && u.protocol !== "http:") || u.username || u.password) return "";
      host = u.hostname.toLowerCase();
    } catch (_) {
      return "";
    }
  }
  host = host.replace(/\.$/, "");
  if (!host || host.includes("@") || host.length > 120 || EXPECTED_HOSTNAMES.has(host)) return "";
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(host)) {
    return "";
  }
  return host;
}

function sanitizeAttribution(rawUtm) {
  if (!rawUtm || typeof rawUtm !== "object" || Array.isArray(rawUtm)) return null;
  const out = {};
  for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
    const v = sanitizeUtmToken(rawUtm[k]);
    if (v) out[k] = v;
  }
  const rawEntry = sanitizeLine(rawUtm.entry_path, 180).split("?")[0].split("#")[0];
  if (rawEntry && !rawEntry.includes("@")) {
    const normalizedEntry = rawEntry === "/index.html" ? "/" : rawEntry;
    if (KNOWN_CANONICAL_PATHS.has(normalizedEntry)) {
      out.entry_path = normalizedEntry;
    } else if (KNOWN_CANONICAL_PATHS.has(`${normalizedEntry}/`)) {
      out.entry_path = `${normalizedEntry}/`;
    }
  }
  const refHost = sanitizeReferrerHost(rawUtm.referrer_host);
  if (refHost) out.referrer_host = refHost;
  return Object.keys(out).length > 0 ? out : null;
}

function formatAttributionTextLines(attribution) {
  if (!attribution) return [];
  const lines = [];
  if (attribution.utm_source) lines.push(`UTM Source: ${attribution.utm_source}`);
  if (attribution.utm_medium) lines.push(`UTM Medium: ${attribution.utm_medium}`);
  if (attribution.utm_campaign) lines.push(`UTM Campaign: ${attribution.utm_campaign}`);
  if (attribution.utm_content) lines.push(`UTM Content: ${attribution.utm_content}`);
  if (attribution.utm_term) lines.push(`UTM Term: ${attribution.utm_term}`);
  if (attribution.entry_path) lines.push(`Entry Landing Path: ${attribution.entry_path}`);
  if (attribution.referrer_host) lines.push(`External Referrer: ${attribution.referrer_host}`);
  return lines;
}

function formatAttributionHtmlRow(attribution) {
  if (!attribution) return "";
  const parts = [];
  if (attribution.utm_source) parts.push(`source=${attribution.utm_source}`);
  if (attribution.utm_medium) parts.push(`medium=${attribution.utm_medium}`);
  if (attribution.utm_campaign) parts.push(`campaign=${attribution.utm_campaign}`);
  if (attribution.utm_content) parts.push(`content=${attribution.utm_content}`);
  if (attribution.utm_term) parts.push(`term=${attribution.utm_term}`);
  if (attribution.entry_path) parts.push(`entry=${attribution.entry_path}`);
  if (attribution.referrer_host) parts.push(`ref=${attribution.referrer_host}`);
  if (parts.length === 0) return "";
  return `        <tr><td style="padding:7px 0;color:#57534E;">Traffic Attribution</td><td style="padding:7px 0;font-family:monospace;font-size:12.5px;">${escapeHtml(parts.join(" · "))}</td></tr>`;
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
  return (
    /^[^\s@<>(),;:"[\]\\]+@[^\s@<>(),;:"[\]\\]+\.[^\s@<>(),;:"[\]\\]{2,}$/.test(email) &&
    email.length <= 160
  );
}

function hasFileExtension(pathname) {
  const lastSeg = pathname.split("/").pop() || "";
  return /\.[A-Za-z0-9]{1,8}$/.test(lastSeg);
}

async function sendEmailWithTimeout(emailBinding, messageObj, timeoutMs) {
  if (!emailBinding || typeof emailBinding.send !== "function") {
    throw new Error("EMAIL binding unavailable");
  }
  let timerId = null;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      const err = new Error("Email send timeout");
      err.code = "EMAIL_TIMEOUT";
      reject(err);
    }, timeoutMs);
  });
  try {
    return await Promise.race([Promise.resolve().then(() => emailBinding.send(messageObj)), timeoutPromise]);
  } finally {
    if (timerId !== null) clearTimeout(timerId);
  }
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

async function readLimitedText(request, maxBytes) {
  const cl = request.headers.get("content-length");
  if (cl !== null && Number(cl) > maxBytes) {
    return { tooLarge: true, text: "" };
  }
  if (!request.body) {
    return { tooLarge: false, text: "" };
  }
  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        try {
          await reader.cancel();
        } catch (_) {}
        return { tooLarge: true, text: "" };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { tooLarge: false, text: new TextDecoder("utf-8").decode(merged) };
}

async function handleInquiry(request, env) {
  if (request.method !== "POST") {
    return jsonResp({ ok: false, error: "Method not allowed" }, 405);
  }

  const contentType = (request.headers.get("content-type") || "").toLowerCase();
  if (contentType.includes("application/x-www-form-urlencoded") || contentType.includes("multipart/form-data")) {
    return new Response(
      "JavaScript is required for Cloudflare Turnstile verification. Please email trade@impastocanvas.com or message WhatsApp +86 13652667352.",
      { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } }
    );
  }

  let body;
  try {
    const readRes = await readLimitedText(request, MAX_INQUIRY_BYTES);
    if (readRes.tooLarge) {
      return jsonResp({ ok: false, error: "Request payload too large" }, 413);
    }
    body = JSON.parse(readRes.text);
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
  const sourceUrl = sanitizeSourceUrl(body.sourceUrl);
  const attribution = sanitizeAttribution(body.utm);
  const token = body["cf-turnstile-response"];

  if (!name || !isValidEmail(email) || !company || !buyerType || !country || !quantity || !message) {
    return jsonResp(
      { ok: false, error: "Please fill in all required fields with a valid work email address." },
      400
    );
  }

  const clientIp = request.headers.get("CF-Connecting-IP") || "";
  const cfCountry = /^[A-Z]{2}$/.test(String(request.cf?.country || "")) ? request.cf.country : "unknown";
  const check = await verifyTurnstile(token, clientIp, env.TURNSTILE_SECRET);
  if (!check.ok) {
    console.log(JSON.stringify({ event: "inquiry_turnstile_rejected", reason: check.reason, cfCountry }));
    return jsonResp(
      { ok: false, error: "Bot verification failed. Please refresh the check and try again." },
      403
    );
  }

  const submissionId = crypto.randomUUID();
  const submittedAt = new Date().toISOString();
  const dayKey = submittedAt.slice(0, 10);
  const inquiryKvKey = `inquiry:${dayKey}:${submissionId}`;
  const statusKvKey = `status:${dayKey}:${submissionId}`;
  const skuShort = skus.length > 60 ? `${skus.slice(0, 57)}...` : skus;
  const subject = `${FIXED_SUBJECT_PREFIX} ${company} (${country}) — ${skuShort}`;

  const logMeta = {
    submissionId,
    cfCountry,
    market: ALLOWED_MARKETS.has(country) ? country : "other",
    buyerType: ALLOWED_BUYER_TYPES.has(buyerType) ? buyerType : "other",
    sourcePath: safeLogSourcePath(sourceUrl),
    hasAttribution: Boolean(attribution),
  };

  const baseBackupRecord = {
    submissionId,
    submittedAt,
    sourceChannel: "website_form",
    sourceUrl,
    ...(attribution ? { attribution } : {}),
    cfCountry,
    buyer: {
      name,
      email,
      company,
      buyerType,
      country,
      quantity,
      mounting,
      skus,
    },
    message,
  };

  // Step 1: Write-ahead KV backup BEFORE sending email (written ONCE to inquiryKvKey; avoids 1-write/sec/key contention)
  let persisted = false;
  let kvWriteFailed = false;
  const hasKv = Boolean(env.INQUIRY_BACKUPS && typeof env.INQUIRY_BACKUPS.put === "function");

  if (hasKv) {
    try {
      await env.INQUIRY_BACKUPS.put(
        inquiryKvKey,
        JSON.stringify({
          ...baseBackupRecord,
          status: "received",
        }),
        { expirationTtl: KV_BACKUP_TTL_SECONDS }
      );
      persisted = true;
    } catch (_) {
      kvWriteFailed = true;
    }
  }

  const attributionTextLines = formatAttributionTextLines(attribution);
  const attributionHtmlRow = formatAttributionHtmlRow(attribution);

  const textBody = [
    "NEW WEBSITE TRADE INQUIRY — IMPASTO CANVAS",
    "==========================================",
    `Submission ID: ${submissionId}`,
    "Source Channel: website_form",
    `Source URL: ${sourceUrl}`,
    `Submitted At (UTC): ${submittedAt}`,
    `Visitor CF Country: ${cfCountry}`,
    ...attributionTextLines,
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
        <tr><td style="padding:7px 0;color:#57534E;width:185px;">Submission ID</td><td style="padding:7px 0;font-family:monospace;font-size:12.5px;">${escapeHtml(submissionId)}</td></tr>
        <tr><td style="padding:7px 0;color:#57534E;">Buyer Name</td><td style="padding:7px 0;font-weight:600;">${escapeHtml(name)}</td></tr>
        <tr><td style="padding:7px 0;color:#57534E;">Work Email (Reply-To)</td><td style="padding:7px 0;font-weight:600;"><a href="mailto:${escapeHtml(email)}" style="color:#9C7444;">${escapeHtml(email)}</a></td></tr>
        <tr><td style="padding:7px 0;color:#57534E;">Company / Gallery</td><td style="padding:7px 0;">${escapeHtml(company)}</td></tr>
        <tr><td style="padding:7px 0;color:#57534E;">Business Type</td><td style="padding:7px 0;">${escapeHtml(buyerType)}</td></tr>
        <tr><td style="padding:7px 0;color:#57534E;">Destination Market</td><td style="padding:7px 0;">${escapeHtml(country)}</td></tr>
        <tr><td style="padding:7px 0;color:#57534E;">Estimated Volume</td><td style="padding:7px 0;">${escapeHtml(quantity)}</td></tr>
        <tr><td style="padding:7px 0;color:#57534E;">Preferred Mounting</td><td style="padding:7px 0;">${escapeHtml(mounting)}</td></tr>
        <tr><td style="padding:7px 0;color:#57534E;">Selected SKUs</td><td style="padding:7px 0;">${escapeHtml(skus)}</td></tr>${attributionHtmlRow ? `\n${attributionHtmlRow}` : ""}
      </table>
      <div style="margin-top:18px;padding:16px;background:#FAF8F4;border:1px solid #E5DED2;border-radius:6px;white-space:pre-wrap;font-size:14px;line-height:1.6;">${escapeHtml(message)}</div>
      <p style="margin:18px 0 0;font-size:12px;color:#78716C;">
        Source: ${escapeHtml(sourceUrl)} · UTC: ${escapeHtml(submittedAt)} · CF-Country: ${escapeHtml(cfCountry)}
      </p>
    </div>
  </div>
</body>
</html>`;

  // Step 2: Bounded-timeout email send (prevents indefinite hang)
  const emailTimeoutMs =
    Number.isFinite(Number(env.EMAIL_TIMEOUT_MS)) && Number(env.EMAIL_TIMEOUT_MS) > 0
      ? Number(env.EMAIL_TIMEOUT_MS)
      : DEFAULT_EMAIL_TIMEOUT_MS;

  let emailSent = false;
  let messageId = null;
  let emailErrorCode = null;
  let emailErrorSafe = null;

  try {
    const sendResult = await sendEmailWithTimeout(
      env.EMAIL,
      {
        from: { email: FROM_EMAIL, name: FROM_NAME },
        to: { email: TO_EMAIL, name: TO_NAME },
        replyTo: { email, name },
        subject,
        text: textBody,
        html: htmlBody,
      },
      emailTimeoutMs
    );
    emailSent = true;
    messageId = sendResult?.messageId || null;
  } catch (err) {
    emailErrorCode = classifyEmailError(err);
    emailErrorSafe = sanitizeLine(redactEmails(err?.message || emailErrorCode), 160);
  }

  // Step 3: Record final delivery status to a SEPARATE statusKvKey (respects Workers KV 1-write/sec/key limit)
  if (hasKv) {
    try {
      await env.INQUIRY_BACKUPS.put(
        statusKvKey,
        JSON.stringify({
          submissionId,
          submittedAt,
          inquiryKey: inquiryKvKey,
          status: emailSent ? "delivered" : "email_failed",
          email_sent: emailSent,
          email_error: emailErrorSafe,
          email_error_code: emailErrorCode,
          messageId,
        }),
        { expirationTtl: KV_BACKUP_TTL_SECONDS }
      );
    } catch (_) {
      kvWriteFailed = true;
    }
  }

  if (emailSent) {
    console.log(
      JSON.stringify({
        event: "inquiry_sent",
        ...logMeta,
        persisted,
        kvErrorCode: kvWriteFailed ? "kv_put_failed" : null,
      })
    );
    return jsonResp({ ok: true, submissionId, messageId, persisted }, 200);
  }

  if (persisted) {
    console.log(
      JSON.stringify({
        event: "inquiry_persisted_email_failed",
        ...logMeta,
        emailErrorCode,
      })
    );
    const shortRef = submissionId.slice(0, 8).toUpperCase();
    return jsonResp(
      {
        ok: true,
        persisted: true,
        emailSent: false,
        submissionId,
        message: `Your inquiry is saved in our studio backup log (Ref: ${shortRef}), though instant email alert is temporarily unavailable. No need to resubmit—please share Ref ${shortRef} with Jayce on WhatsApp (+86 13652667352) for faster same-day follow-up.`,
      },
      202
    );
  }

  console.log(
    JSON.stringify({
      event: "inquiry_send_failed",
      ...logMeta,
      emailErrorCode,
      kvErrorCode: kvWriteFailed ? "kv_put_failed" : "kv_unavailable",
    })
  );
  return jsonResp(
    {
      ok: false,
      persisted: false,
      submissionId,
      error: "Inquiry delivery temporarily unavailable. Please message us on WhatsApp (+86 13652667352) or email trade@impastocanvas.com.",
    },
    502
  );
}

async function render404(env, request, url) {
  const headers = new Headers({
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "SAMEORIGIN",
  });

  if (env.ASSETS) {
    const res404 = await env.ASSETS.fetch(new Request(new URL("/404.html", url.origin), { method: "GET" }));
    if (res404.ok) {
      return request.method === "HEAD"
        ? new Response(null, { status: 404, headers })
        : new Response(res404.body, { status: 404, headers });
    }
  }
  return new Response(request.method === "HEAD" ? null : "Not Found", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function decorateAssetResponse(assetResp, pathname, method) {
  const headers = new Headers(assetResp.headers);
  if (EXACT_CONTENT_TYPES[pathname]) {
    headers.set("Content-Type", EXACT_CONTENT_TYPES[pathname]);
  }
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");

  const ct = headers.get("Content-Type") || "";
  if (ct.startsWith("text/html")) {
    headers.set("Content-Type", "text/html; charset=utf-8");
    headers.set("X-Frame-Options", "SAMEORIGIN");
    headers.set("Cache-Control", "public, max-age=0, must-revalidate");
  } else if (pathname.startsWith("/fonts/")) {
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
  } else if (pathname.startsWith("/images/")) {
    headers.set("Cache-Control", "public, max-age=604800, stale-while-revalidate=86400");
  } else if (pathname === "/styles.css" || pathname === "/app.js") {
    headers.set("Cache-Control", "public, max-age=604800, stale-while-revalidate=86400");
  } else if (pathname === "/llms.txt" || pathname === "/robots.txt" || pathname === "/sitemap.xml") {
    headers.set("Cache-Control", "public, max-age=1800, stale-while-revalidate=3600");
  } else if (pathname === `/${INDEXNOW_KEY}.txt` || pathname.startsWith("/downloads/")) {
    headers.set("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");
  } else if (!headers.has("Cache-Control")) {
    headers.set("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");
  }

  return new Response(method === "HEAD" ? null : assetResp.body, {
    status: assetResp.status,
    headers,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. API endpoints (never cached or redirected)
    if (url.pathname === "/api/health") {
      return jsonResp({ ok: true, service: "impasto-canvas" });
    }
    if (url.pathname === "/api/region") {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return jsonResp({ ok: false, error: "Method not allowed" }, 405);
      }
      const country = String(request.cf?.country || "").toUpperCase();
      const resp = jsonResp({ country: country || "UNKNOWN", eea: EEA_UK_CH_COUNTRIES.has(country) }, 200);
      return request.method === "HEAD" ? new Response(null, { status: 200, headers: resp.headers }) : resp;
    }
    if (url.pathname === "/api/inquiry") {
      return handleInquiry(request, env);
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    // 2. Single-hop canonical normalization for legacy URLs, http, www, /index.html, .../index.html, and missing trailing slashes
    let canonicalHost = url.hostname;
    let canonicalPath = url.pathname;
    let needsRedirect = false;

    if (canonicalPath === "/index.html") {
      canonicalPath = "/";
      needsRedirect = true;
    } else if (canonicalPath.endsWith("/index.html")) {
      canonicalPath = canonicalPath.slice(0, -"/index.html".length) + "/";
      needsRedirect = true;
    }

    const legacyTarget = resolveLegacyRedirect(canonicalPath);
    if (legacyTarget) {
      const [targetPath, targetHash] = legacyTarget.split("#");
      const hashPart = targetHash ? `#${targetHash}` : "";
      const targetOrigin = EXPECTED_HOSTNAMES.has(url.hostname) ? "https://impastocanvas.com" : url.origin;
      return Response.redirect(`${targetOrigin}${targetPath}${url.search}${hashPart}`, 301);
    }

    if (url.protocol === "http:" && EXPECTED_HOSTNAMES.has(url.hostname)) {
      needsRedirect = true;
    }

    if (canonicalHost === "www.impastocanvas.com") {
      canonicalHost = "impastocanvas.com";
      needsRedirect = true;
    }

    if (!needsRedirect && !canonicalPath.endsWith("/") && !hasFileExtension(canonicalPath) && env.ASSETS) {
      const probeUrl = new URL(`${canonicalPath}/index.html`, url.origin);
      const probe = await env.ASSETS.fetch(new Request(probeUrl, { method: "HEAD" }));
      if (probe.ok) {
        canonicalPath = `${canonicalPath}/`;
        needsRedirect = true;
      }
    } else if (needsRedirect && !canonicalPath.endsWith("/") && !hasFileExtension(canonicalPath) && env.ASSETS) {
      const probeUrl = new URL(`${canonicalPath}/index.html`, url.origin);
      const probe = await env.ASSETS.fetch(new Request(probeUrl, { method: "HEAD" }));
      if (probe.ok) {
        canonicalPath = `${canonicalPath}/`;
      }
    }

    if (needsRedirect) {
      const dest = `https://${canonicalHost}${canonicalPath}${url.search}`;
      return Response.redirect(dest, 301);
    }

    if (!env.ASSETS) {
      return new Response("Static assets binding unavailable", { status: 503 });
    }

    // Block direct /404.html, /_headers, /.assetsignore, and hidden dotfiles (e.g. /.DS_Store) with true 404
    if (
      url.pathname === "/404.html" ||
      url.pathname === "/_headers" ||
      (/(^|\/)\.[^/]+/.test(url.pathname) && !url.pathname.startsWith("/.well-known/"))
    ) {
      return render404(env, request, url);
    }

    // 3. Extensionless path that did not match a directory page above -> true 404
    if (!url.pathname.endsWith("/") && !hasFileExtension(url.pathname)) {
      return render404(env, request, url);
    }

    // 4. Serve directory pages via their exact index.html asset (avoids internal redirect hops)
    if (url.pathname.endsWith("/")) {
      const assetPath = url.pathname === "/" ? "/index.html" : `${url.pathname}index.html`;
      const assetResp = await env.ASSETS.fetch(new Request(new URL(assetPath, url.origin), { method: "GET" }));
      if (assetResp.ok) {
        return decorateAssetResponse(assetResp, assetPath, request.method);
      }
      return render404(env, request, url);
    }

    // 5. Serve exact static files (/llms.txt, /robots.txt, /sitemap.xml, /<indexnow>.txt, /catalog.json, /styles.css, /app.js, /fonts/*, /images/*)
    const cleanAssetUrl = new URL(url.pathname, url.origin);
    const assetResp = await env.ASSETS.fetch(new Request(cleanAssetUrl, { method: "GET" }));
    if (assetResp.ok) {
      return decorateAssetResponse(assetResp, url.pathname, request.method);
    }

    return render404(env, request, url);
  },
};
