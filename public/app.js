(() => {
  const WHATSAPP_NUMBER = "8613652667352";
  const TURNSTILE_SITEKEY = "0x4AAAAAAGyc4NYDfTjtm958";
  const TURNSTILE_ACTION = "trade_inquiry";
  const SPEC_STORAGE_KEY = "impasto_spec_sheet_v1";
  const CONSENT_STORAGE_KEY = "impasto_consent_v1";
  const UTM_STORAGE_KEY = "impasto_utm_v1";
  const GA4_ID = document.documentElement?.dataset?.ga4Id || "";
  const CANONICAL_PATH = document.documentElement?.dataset?.canonicalPath || "";
  const SKU_MAX_LEN = 300;
  const MESSAGE_MAX_LEN = 2500;
  const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
  let memoryAttribution = null;

  function cleanPagePath() {
    return CANONICAL_PATH || window.location.pathname || "/";
  }

  function cleanPageUrl() {
    return `${window.location.origin}${cleanPagePath()}`;
  }

  function sanitizeUtmToken(val, maxLen = 80) {
    const raw = String(val ?? "").trim();
    if (!raw || raw.includes("@")) return "";
    return raw.replace(/\s+/g, "_").replace(/[^A-Za-z0-9._-]/g, "").slice(0, maxLen);
  }

  function extractExternalReferrerHost() {
    try {
      if (!document.referrer) return "";
      const ru = new URL(document.referrer);
      if (ru.protocol !== "https:" && ru.protocol !== "http:") return "";
      const host = ru.hostname.toLowerCase();
      if (!host || host.includes("@") || host === window.location.hostname.toLowerCase()) return "";
      if (host === "impastocanvas.com" || host === "www.impastocanvas.com") return "";
      return host.slice(0, 120);
    } catch (_) {
      return "";
    }
  }

  function readStoredAttribution() {
    try {
      const raw = window.sessionStorage.getItem(UTM_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch (_) {}
    return memoryAttribution;
  }

  function saveStoredAttribution(attr) {
    memoryAttribution = attr;
    try {
      window.sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(attr));
    } catch (_) {}
  }

  function captureSessionAttribution() {
    const existing = readStoredAttribution();
    const params = new URLSearchParams(window.location.search || "");
    const next = {};
    let hasUtm = false;
    for (const k of UTM_KEYS) {
      const v = sanitizeUtmToken(params.get(k));
      if (v) {
        next[k] = v;
        hasUtm = true;
      }
    }
    const extHost = extractExternalReferrerHost();
    const curPath = cleanPagePath();
    if (hasUtm) {
      if (curPath) next.entry_path = curPath;
      if (extHost) {
        next.referrer_host = extHost;
      } else if (existing?.referrer_host) {
        next.referrer_host = existing.referrer_host;
      }
      saveStoredAttribution(next);
      return next;
    }
    if (!existing && extHost) {
      const refOnly = { referrer_host: extHost, entry_path: curPath };
      saveStoredAttribution(refOnly);
      return refOnly;
    }
    return existing;
  }

  function getAttributionPayload() {
    const attr = captureSessionAttribution();
    if (!attr || typeof attr !== "object") return null;
    const out = {};
    for (const k of UTM_KEYS) {
      const v = sanitizeUtmToken(attr[k]);
      if (v) out[k] = v;
    }
    if (typeof attr.entry_path === "string" && attr.entry_path.startsWith("/") && !attr.entry_path.includes("@")) {
      out.entry_path = attr.entry_path.slice(0, 160);
    }
    if (typeof attr.referrer_host === "string" && attr.referrer_host && !attr.referrer_host.includes("@")) {
      out.referrer_host = attr.referrer_host.slice(0, 120);
    }
    return Object.keys(out).length > 0 ? out : null;
  }

  captureSessionAttribution();

  const SAFE_SAME_ORIGIN_PATH_RE =
    /^\/($|wholesale-faq\/$|tools\/wall-art-sizing-packing-reference\/$|guides\/(impasto-vs-giclee-gel-overprint|stretched-canvas-vs-rolled-tube-shipping|hotel-wall-art-sizing-ffe-guide|wholesale-batch-qc-color-consistency|hand-painted-oil-painting-hs-9701-duty-freight-guide|gallery-opening-assortment-moq-10-guide|custom-color-matching-diptych-recomposition|coastal-hotel-wall-art-humidity-glare-hardware)\/$|collections\/(abstract-textured-paintings|floral-botanical-paintings|landscape-city-paintings)\/$|trade\/(galleries-frame-shops|interior-designers|hospitality-art)\/$|artworks\/pa-[afl]0[1-8]-[a-z-]+\/$)/;

  function cleanReferrerUrl() {
    try {
      if (!document.referrer) return "";
      const ru = new URL(document.referrer);
      if (ru.protocol === "https:" || ru.protocol === "http:") {
        let rp = ru.pathname;
        if (ru.hostname === window.location.hostname && !SAFE_SAME_ORIGIN_PATH_RE.test(rp)) {
          rp = "/";
        }
        return `${ru.origin}${rp}`;
      }
    } catch (_) {}
    return "";
  }

  function trackEvent(eventName, params = {}) {
    if (!GA4_ID || typeof window.gtag !== "function") return;
    const safeParams = {
      page_path: cleanPagePath(),
      page_location: cleanPageUrl(),
      page_referrer: cleanReferrerUrl(),
      ...params,
    };
    window.gtag("event", eventName, safeParams);
  }

  const STANDARD_SIZES = [
    { key: "8x10", w: 8, h: 10 },
    { key: "11x14", w: 11, h: 14 },
    { key: "12x16", w: 12, h: 16 },
    { key: "16x12", w: 16, h: 12 },
    { key: "16x24", w: 16, h: 24 },
    { key: "20x20", w: 20, h: 20 },
    { key: "20x24", w: 20, h: 24 },
    { key: "20x40", w: 20, h: 40 },
    { key: "24x36", w: 24, h: 36 },
    { key: "24x48", w: 24, h: 48 },
    { key: "28x40", w: 28, h: 40 },
    { key: "29x58", w: 29, h: 58 },
    { key: "36x54", w: 36, h: 54 },
    { key: "60x30", w: 60, h: 30 },
  ];

  const PROPORTIONAL_SIZES = {
    portrait: [
      { key: "8x10", w: 8, h: 10 },
      { key: "11x14", w: 11, h: 14 },
      { key: "12x16", w: 12, h: 16 },
      { key: "16x24", w: 16, h: 24 },
      { key: "20x24", w: 20, h: 24 },
      { key: "24x36", w: 24, h: 36 },
      { key: "28x40", w: 28, h: 40 },
      { key: "36x54", w: 36, h: 54 },
    ],
    "slim-vertical": [
      { key: "12x24", w: 12, h: 24 },
      { key: "16x32", w: 16, h: 32 },
      { key: "20x40", w: 20, h: 40 },
      { key: "24x48", w: 24, h: 48 },
      { key: "29x58", w: 29, h: 58 },
    ],
    square: [
      { key: "12x12", w: 12, h: 12 },
      { key: "16x16", w: 16, h: 16 },
      { key: "20x20", w: 20, h: 20 },
      { key: "24x24", w: 24, h: 24 },
      { key: "30x30", w: 30, h: 30 },
      { key: "36x36", w: 36, h: 36 },
      { key: "40x40", w: 40, h: 40 },
      { key: "48x48", w: 48, h: 48 },
    ],
    landscape: [
      { key: "10x8", w: 10, h: 8 },
      { key: "14x11", w: 14, h: 11 },
      { key: "16x12", w: 16, h: 12 },
      { key: "24x20", w: 24, h: 20 },
      { key: "30x24", w: 30, h: 24 },
      { key: "36x28", w: 36, h: 28 },
      { key: "40x32", w: 40, h: 32 },
      { key: "48x36", w: 48, h: 36 },
    ],
    panoramic: [
      { key: "24x12", w: 24, h: 12 },
      { key: "32x16", w: 32, h: 16 },
      { key: "40x20", w: 40, h: 20 },
      { key: "48x24", w: 48, h: 24 },
      { key: "58x29", w: 58, h: 29 },
      { key: "60x30", w: 60, h: 30 },
    ],
  };

  const ROOM_SCENES = {
    living: {
      id: "living",
      label: "Living Room",
      image: "/images/rooms/room-living.webp",
      alt: "Sunlit European living room with 86-inch linen sofa, travertine coffee table, brass floor lamp, and potted olive tree",
      refLabel: 'Sofa Ref: 86" (218 cm)',
      refInches: 86,
      refWidthFrac: 0.58,
      centerX: 0.5,
      ceilingFrac: 0.035,
      furnitureTopFrac: 0.635,
      eyeCenterFrac: 0.34,
      defaultGapIn: 8.5,
      maxBottomFrac: 0.59,
    },
    console: {
      id: "console",
      label: "Console Salon",
      image: "/images/rooms/room-console.webp",
      alt: "Contemporary dining foyer with 72-inch fluted walnut credenza, travertine dome lamp, boucle chair, and potted ficus",
      refLabel: 'Credenza Ref: 72" (183 cm)',
      refInches: 72,
      refWidthFrac: 0.447,
      centerX: 0.5,
      ceilingFrac: 0.04,
      furnitureTopFrac: 0.65,
      eyeCenterFrac: 0.315,
      defaultGapIn: 12.5,
      wideBottomFrac: 0.465,
      narrowBottomFrac: 0.525,
      maxBottomFrac: 0.56,
    },
    suite: {
      id: "suite",
      label: "Hotel Suite",
      image: "/images/rooms/room-suite.webp",
      alt: "Boutique hotel bedroom suite with 78-inch upholstered king headboard, dark walnut nightstands, bedside lamps, and charcoal plaster wall",
      refLabel: 'King Bed Ref: 78" (198 cm)',
      refInches: 78,
      refWidthFrac: 0.368,
      centerX: 0.5,
      ceilingFrac: 0.075,
      furnitureTopFrac: 0.54,
      eyeCenterFrac: 0.305,
      defaultGapIn: 8.5,
      maxBottomFrac: 0.505,
    },
  };

  const MOUNT_LABEL_TO_CODE = {
    "Gallery Wrap (Standard)": "gallery-wrap",
    "Unstretched Rolled Canvas": "rolled",
    "Optional Black Float Frame": "float-black",
    "Optional Champagne Float Frame": "float-champagne",
    "Optional Oak Float Frame": "float-oak",
  };

  const MOUNT_LABEL_TO_FORM_VALUE = {
    "Gallery Wrap (Standard)": "Gallery-Wrapped Stretched Canvas (Standard · Ready to Hang)",
    "Unstretched Rolled Canvas": "Unstretched Rolled Canvas (Protective Tube)",
    "Optional Black Float Frame": "Optional Outer Float Frame (Custom Quote)",
    "Optional Champagne Float Frame": "Optional Outer Float Frame (Custom Quote)",
    "Optional Oak Float Frame": "Optional Outer Float Frame (Custom Quote)",
  };

  let artworks = [];
  let catalogPromise = null;
  let activeFilter = "all";
  let activeQuery = "";
  let activeRatio = "all";
  let currentExhibitSku = null;
  let exhibitMode = "loupe";
  let sizeListMode = "matched";
  let chosenSizeKey = "24x36";
  let chosenMount = "gallery-wrap";
  let chosenMountLabel = "Gallery Wrap (Standard)";
  let chosenRoom = "living";
  let chosenLight = "daylight";
  let lastFocusedEl = null;

  // Artwork detail page local state
  const pageArtworkSku = document.body?.dataset?.artworkPage || "";
  const pageArtworkRatio = document.body?.dataset?.artworkRatio || "portrait";
  let detailSelectedSize = "";
  let detailSelectedMount = "Gallery Wrap (Standard)";
  let detailSelectionDirty = false;
  let skuInputDirty = false;
  let mountingSelectDirty = false;
  let buyerTypeDirty = false;
  let qtySelectDirty = false;
  const qbTouched = { buyer: false, volume: false, mount: false, size: false };
  const lastManagedBriefLines = new Map();

  // Map<sku, { sku, name, image, url, size, mountLabel }>
  const specMap = new Map();

  let turnstileWidgetId = null;
  let turnstileToken = "";

  const headerEl = document.getElementById("site-header");
  const heroBgEl = document.getElementById("hero-parallax");
  const gridEl = document.getElementById("archive-grid");
  const filterBtns = document.querySelectorAll(".tab-btn");
  const archiveSearchInput = document.getElementById("archive-search");
  const archiveRatioSelect = document.getElementById("archive-ratio");
  const archiveCountEl = document.getElementById("archive-count");
  const archiveEmptyEl = document.getElementById("archive-empty");
  const archiveResetBtn = document.getElementById("archive-reset-btn");
  const consentBarEl = document.getElementById("consent-bar");
  const consentAcceptBtn = document.getElementById("consent-accept");
  const consentDeclineBtn = document.getElementById("consent-decline");
  const openConsentPrefsBtn = document.getElementById("open-consent-prefs");

  const mobileMenuBtn = document.getElementById("mobile-menu-btn");
  const mobileNavPanel = document.getElementById("mobile-nav-panel");

  const openDrawerBtn = document.getElementById("open-drawer-btn");
  const headerSpecCount = document.getElementById("header-spec-count");
  const drawerBackdrop = document.getElementById("drawer-backdrop");
  const specDrawer = document.getElementById("spec-drawer");
  const closeDrawerBtn = document.getElementById("close-drawer-btn");
  const drawerBody = document.getElementById("drawer-body");
  const drawerToFormBtn = document.getElementById("drawer-to-form");
  const drawerToWaLink = document.getElementById("drawer-to-wa");

  const exhibitEl = document.getElementById("exhibit-overlay");
  const exhibitSkuEl = document.getElementById("exhibit-sku");
  const exhibitSeriesEl = document.getElementById("exhibit-series");
  const exhibitTitleEl = document.getElementById("exhibit-title");
  const exhibitNoteEl = document.getElementById("exhibit-note");
  const exhibitFramedNoteEl = document.getElementById("exhibit-framed-note");
  const exhibitDetailLink = document.getElementById("exhibit-detail-link");
  const exhibitImgEl = document.getElementById("exhibit-img");
  const roomImgEl = document.getElementById("room-img");
  const modeLoupeBtn = document.getElementById("mode-loupe-btn");
  const modeRoomBtn = document.getElementById("mode-room-btn");
  const loupeWrap = document.getElementById("loupe-wrap");
  const loupeHint = document.getElementById("loupe-hint");
  const loupeLens = document.getElementById("loupe-lens");
  const roomStage = document.getElementById("room-stage");
  if (roomStage) {
    if (roomStage.dataset.roomLiving) ROOM_SCENES.living.image = roomStage.dataset.roomLiving;
    if (roomStage.dataset.roomConsole) ROOM_SCENES.console.image = roomStage.dataset.roomConsole;
    if (roomStage.dataset.roomSuite) ROOM_SCENES.suite.image = roomStage.dataset.roomSuite;
  }
  const roomViewport = document.getElementById("room-viewport");
  const roomSceneFrame = document.getElementById("room-scene-frame");
  const roomBgPhoto = document.getElementById("room-bg-photo");
  const roomAnchor = document.getElementById("room-art-anchor");
  const roomFrame = document.getElementById("room-art-frame");
  const roomDimX = document.getElementById("room-dim-x");
  const roomDimY = document.getElementById("room-dim-y");
  const roomScaleCaption = document.getElementById("room-scale-caption");
  const exhibitSizesEl = document.getElementById("exhibit-sizes");
  const sizePanelLabelEl = document.getElementById("size-panel-label");
  const sizeModeToggleBtn = document.getElementById("size-mode-toggle");
  const sizeScaleHintEl = document.getElementById("size-scale-hint");
  const exhibitAddBtn = document.getElementById("exhibit-add-spec");
  const exhibitWaLink = document.getElementById("exhibit-wa-link");
  const exhibitPrevBtn = document.getElementById("exhibit-prev");
  const exhibitNextBtn = document.getElementById("exhibit-next");
  const exhibitCloseBtn = document.getElementById("exhibit-close");

  const detailAddSpecBtn = document.getElementById("detail-add-spec");
  const detailWaLink = document.getElementById("detail-wa-link");
  const deskWaLink = document.getElementById("desk-wa-link");

  const craftFrame = document.getElementById("craft-canvas-frame");
  const craftImg = document.getElementById("craft-img");
  const craftStageLabel = document.getElementById("craft-stage-label");
  const craftCaption = document.getElementById("craft-caption");
  const rakingSlider = document.getElementById("raking-slider");
  const rakingControl = document.getElementById("raking-control");

  const formEl = document.getElementById("trade-inquiry-form");
  const skuInput = document.getElementById("f-skus");
  const mountingSelect = document.getElementById("f-mounting");
  const skuFieldNote = document.getElementById("sku-field-note");
  const submitBtn = document.getElementById("submit-btn");
  const statusEl = document.getElementById("form-status");

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function buildWhatsAppUrl(text) {
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
  }

  function inchToCm(n) {
    return Math.round(n * 2.54);
  }

  function getArtworkRatioGroup(item) {
    if (!item) return "portrait";
    if (item.ratioGroup) return item.ratioGroup;
    if (!item.width || !item.height) return "portrait";
    const ratio = item.width / item.height;
    if (ratio >= 0.9 && ratio <= 1.12) return "square";
    if (ratio < 0.6) return "slim-vertical";
    if (ratio > 1.55) return "panoramic";
    if (ratio > 1.12) return "landscape";
    return "portrait";
  }

  function getDefaultSizeForGroup(group) {
    if (group === "square") return "30x30";
    if (group === "panoramic") return "48x24";
    if (group === "slim-vertical") return "24x48";
    if (group === "landscape") return "30x24";
    return "24x36";
  }

  function getPreviewSkuForStandardSize(sizeKey) {
    if (sizeKey === "60x30") return "PA-L08";
    if (sizeKey === "20x20") return "PA-A03";
    if (sizeKey === "16x12") return "PA-F06";
    if (sizeKey === "20x40" || sizeKey === "24x48" || sizeKey === "29x58") return "PA-A08";
    return "PA-A04";
  }

  // Fallback metadata from pre-rendered DOM cards when catalog.json is still in-flight or unavailable
  function getFallbackMetaFromDom(sku) {
    const cell = document.querySelector(`.work-cell[data-sku="${sku}"]`);
    if (cell) {
      const nameEl = cell.querySelector(".work-name a") || cell.querySelector(".work-name");
      const imgEl = cell.querySelector(".work-stage img");
      const linkEl = cell.querySelector(".work-name a");
      const noteEl = cell.querySelector(".work-note");
      return {
        code: sku,
        name: nameEl?.textContent?.trim() || sku,
        collectionLabel: cell.dataset.collectionLabel || "",
        note: noteEl?.textContent?.trim() || "",
        image: cell.dataset.fullImage || imgEl?.getAttribute("src") || `/images/${sku}.webp`,
        imageAlt: imgEl?.getAttribute("alt") || `${sku} ${nameEl?.textContent?.trim() || ""}`,
        framedReference: cell.dataset.framedRef === "1",
        url: linkEl?.getAttribute("href") || "/",
        ratioGroup: cell.dataset.ratioGroup || "portrait",
      };
    }
    if (pageArtworkSku === sku) {
      const h1 = document.querySelector(".artwork-h1");
      const img = document.querySelector(".artwork-frame-stage img");
      const lead = document.querySelector(".artwork-lead-note");
      const kickerLink = document.querySelector(".artwork-kicker a");
      return {
        code: sku,
        name: h1?.textContent?.trim() || sku,
        collectionLabel: kickerLink?.textContent?.trim() || "",
        note: lead?.textContent?.trim() || "",
        image: img?.getAttribute("src") || `/images/${sku}.webp`,
        imageAlt: img?.getAttribute("alt") || `${sku} ${h1?.textContent?.trim() || ""}`,
        framedReference: Boolean(document.querySelector(".framed-ref-notice")),
        url: cleanPagePath(),
        ratioGroup: pageArtworkRatio || "portrait",
      };
    }
    return {
      code: sku,
      name: sku,
      collectionLabel: "",
      note: "",
      image: `/images/${sku}.webp`,
      imageAlt: sku,
      framedReference: false,
      url: "/",
      ratioGroup: "portrait",
    };
  }

  function resolveArtworkMeta(sku) {
    return artworks.find((a) => a.code === sku) || getFallbackMetaFromDom(sku);
  }

  // Atomic read-modify-write against localStorage to prevent cross-tab or race-condition clobbering
  function readRawStorage() {
    try {
      const raw = window.localStorage.getItem(SPEC_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((r) => r && typeof r.sku === "string" && r.sku.trim().length > 0)
        : [];
    } catch (_) {
      return Array.from(specMap.values()).map((e) => ({
        sku: e.sku,
        size: e.size,
        mountLabel: e.mountLabel,
        image: e.image,
      }));
    }
  }

  function writeRawStorage(list) {
    try {
      if (list.length === 0) {
        window.localStorage.removeItem(SPEC_STORAGE_KEY);
      } else {
        window.localStorage.setItem(SPEC_STORAGE_KEY, JSON.stringify(list));
      }
    } catch (_) {
      // Safe fallback to in-memory map
    }
  }

  function hydrateFromRawList(rawList) {
    specMap.clear();
    for (const rec of rawList) {
      const catItem = artworks.find((a) => a.code === rec.sku);
      const meta = catItem || getFallbackMetaFromDom(rec.sku);
      const safeRecImg =
        typeof rec.image === "string" && rec.image.startsWith("/images/") ? rec.image : "";
      specMap.set(rec.sku, {
        sku: rec.sku,
        name: meta.name || rec.sku,
        image: catItem?.image || safeRecImg || meta.image || `/images/${rec.sku}.webp`,
        url: meta.url || (meta.slug ? `/artworks/${meta.slug}/` : "/"),
        size:
          typeof rec.size === "string" && rec.size
            ? rec.size
            : getDefaultSizeForGroup(getArtworkRatioGroup(meta)),
        mountLabel:
          typeof rec.mountLabel === "string" && rec.mountLabel
            ? rec.mountLabel
            : "Gallery Wrap (Standard)",
      });
    }
  }

  function refreshFromStorage() {
    hydrateFromRawList(readRawStorage());
  }

  function mutateSpecStorage(mutatorFn) {
    const current = readRawStorage();
    const map = new Map(current.map((r) => [r.sku, r]));
    mutatorFn(map);
    const next = Array.from(map.values());
    writeRawStorage(next);
    hydrateFromRawList(next);
  }

  function buildFullSpecLines(entries) {
    return entries.map((e) => `${e.sku} (${e.name} · ${e.size}" · ${e.mountLabel})`);
  }

  function buildSkuFieldSummary(entries) {
    if (!entries.length) {
      return { value: formEl?.dataset?.pageSku || "", overflowLines: [] };
    }
    const fullLines = buildFullSpecLines(entries);
    const joined = fullLines.join("; ");
    if (joined.length <= SKU_MAX_LEN) {
      return { value: joined, overflowLines: [] };
    }
    const compactCodes = entries.map((e) => `${e.sku} ${e.size}"`).join(", ");
    const suffix = ` (${entries.length} works · full specs in message)`;
    const trimmed =
      compactCodes.length + suffix.length <= SKU_MAX_LEN
        ? `${compactCodes}${suffix}`
        : `${entries.map((e) => e.sku).join(", ").slice(0, SKU_MAX_LEN - suffix.length)}${suffix}`;
    return { value: trimmed.slice(0, SKU_MAX_LEN), overflowLines: fullLines };
  }

  // Mobile Menu Toggle
  function setMobileMenu(open) {
    if (!mobileMenuBtn || !mobileNavPanel) return;
    mobileMenuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    mobileNavPanel.hidden = !open;
  }

  mobileMenuBtn?.addEventListener("click", () => {
    const isOpen = mobileMenuBtn.getAttribute("aria-expanded") === "true";
    setMobileMenu(!isOpen);
  });

  mobileNavPanel?.addEventListener("click", (e) => {
    if (e.target.closest("a")) setMobileMenu(false);
  });

  // Subtle Scroll Parallax + Sticky Header
  let scrollTicking = false;
  window.addEventListener(
    "scroll",
    () => {
      if (!scrollTicking) {
        window.requestAnimationFrame(() => {
          const y = window.scrollY;
          headerEl?.classList.toggle("scrolled", y > 40);
          if (heroBgEl && y < window.innerHeight * 1.2) {
            heroBgEl.style.transform = `translate3d(0, ${y * 0.16}px, 0)`;
          }
          scrollTicking = false;
        });
        scrollTicking = true;
      }
    },
    { passive: true }
  );

  // 3D Tilt + Raking Light on Series Plinths (RAF-throttled)
  document.querySelectorAll(".series-plinth").forEach((plinth) => {
    const canvas3d = plinth.querySelector("[data-tilt]");
    if (!canvas3d) return;
    let rafId = 0;
    let cachedRect = null;

    plinth.addEventListener("mouseenter", () => {
      cachedRect = plinth.getBoundingClientRect();
    });
    plinth.addEventListener("mousemove", (e) => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const rect = cachedRect || plinth.getBoundingClientRect();
        const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
        const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
        const rx = (0.5 - py) * 11;
        const ry = (px - 0.5) * 14;
        canvas3d.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateZ(8px)`;
        canvas3d.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
        canvas3d.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      });
    });
    plinth.addEventListener("mouseleave", () => {
      cachedRect = null;
      canvas3d.style.transform = "rotateX(0deg) rotateY(0deg) translateZ(0)";
    });
  });

  function getActiveSizeOptions(item) {
    if (sizeListMode === "all14") return STANDARD_SIZES;
    const group = getArtworkRatioGroup(item);
    return PROPORTIONAL_SIZES[group] || PROPORTIONAL_SIZES.portrait;
  }

  function findSizeObject(sizeKey, item) {
    const active = getActiveSizeOptions(item);
    return (
      active.find((s) => s.key === sizeKey) ||
      STANDARD_SIZES.find((s) => s.key === sizeKey) ||
      Object.values(PROPORTIONAL_SIZES).flat().find((s) => s.key === sizeKey) ||
      active[Math.min(4, active.length - 1)] ||
      STANDARD_SIZES[8]
    );
  }

  function getOrientedDimensions(sz, item) {
    let dispW = sz.w;
    let dispH = sz.h;
    if (sizeListMode === "all14" && item) {
      const group = getArtworkRatioGroup(item);
      if ((group === "landscape" || group === "panoramic") && dispH > dispW) {
        [dispW, dispH] = [dispH, dispW];
      } else if (
        (group === "portrait" || group === "slim-vertical") &&
        dispW > dispH &&
        sz.key !== "60x30" &&
        sz.key !== "16x12"
      ) {
        [dispW, dispH] = [dispH, dispW];
      }
    }
    return { dispW, dispH };
  }

  function updateExhibitWaLink() {
    if (!currentExhibitSku || !exhibitWaLink) return;
    const item = resolveArtworkMeta(currentExhibitSku);
    if (!item) return;
    const sz = findSizeObject(chosenSizeKey, item);
    const { dispW, dispH } = getOrientedDimensions(sz, item);
    exhibitWaLink.href = buildWhatsAppUrl(
      `Hi Jayce, I visited impastocanvas.com and would like wholesale pricing & paid sample details for ${item.code} (${item.name}) — Size: ${dispW}x${dispH}", Mounting: ${chosenMountLabel}.`
    );
  }

  function renderExhibitSizes() {
    if (!exhibitSizesEl) return;
    const item = currentExhibitSku ? resolveArtworkMeta(currentExhibitSku) : null;
    const list = getActiveSizeOptions(item);

    if (sizePanelLabelEl) {
      sizePanelLabelEl.textContent =
        sizeListMode === "matched" ? "Scale Dimension (Matched Ratio)" : "All 14 Standard Sizes";
    }
    if (sizeModeToggleBtn) {
      sizeModeToggleBtn.textContent =
        sizeListMode === "matched" ? "All 14 Std Sizes" : "Matched Ratio Only";
    }
    if (sizeScaleHintEl) {
      sizeScaleHintEl.textContent =
        sizeListMode === "matched"
          ? "Full artwork scales proportionally without cropping."
          : "Custom ratios are recomposed by hand by our artists without cropping.";
    }

    exhibitSizesEl.innerHTML = list
      .map(
        (s) => `
      <button class="opt-btn ${s.key === chosenSizeKey ? "active" : ""}" type="button" data-size-key="${s.key}">
        ${s.w}&times;${s.h}&Prime;
      </button>
    `
      )
      .join("");
  }

  function updateRoomPreview() {
    if (!roomAnchor || !roomStage || !roomFrame || !roomViewport || !roomSceneFrame) return;
    const item = currentExhibitSku ? resolveArtworkMeta(currentExhibitSku) : null;
    const sz = findSizeObject(chosenSizeKey, item);
    const scene = ROOM_SCENES[chosenRoom] || ROOM_SCENES.living;

    const vpW = Math.max(280, roomViewport.clientWidth - 4);
    const vpH = Math.max(190, roomViewport.clientHeight - 4);
    const fitW = Math.min(vpW, vpH * 1.5);
    const fitH = fitW / 1.5;
    roomSceneFrame.style.width = `${Math.floor(fitW)}px`;
    roomSceneFrame.style.height = `${Math.floor(fitH)}px`;

    // Lazily load fingerprinted room photo ONLY when View in Room is active
    if (roomBgPhoto && roomBgPhoto.dataset.loadedSrc !== scene.image) {
      roomBgPhoto.dataset.loadedSrc = scene.image;
      roomBgPhoto.src = scene.image;
      roomBgPhoto.alt = scene.alt;
    }

    const { dispW, dispH } = getOrientedDimensions(sz, item);

    const pxPerInch = (fitW * scene.refWidthFrac) / scene.refInches;
    let artW = dispW * pxPerInch;
    let artH = dispH * pxPerInch;

    const minTop = Math.max(fitH * scene.ceilingFrac, 28);
    const maxBottom = fitH * scene.maxBottomFrac;
    const maxAvailH = Math.max(60, maxBottom - minTop);

    let clamped = false;
    if (artH > maxAvailH) {
      const k = maxAvailH / artH;
      artW *= k;
      artH *= k;
      clamped = true;
    }

    let idealBottom;
    if (scene.id === "console") {
      idealBottom = fitH * (dispW >= 34 ? scene.wideBottomFrac : scene.narrowBottomFrac);
    } else {
      idealBottom = fitH * scene.furnitureTopFrac - scene.defaultGapIn * pxPerInch;
    }

    const eyeBottom = fitH * scene.eyeCenterFrac + artH / 2;
    let bottomPx = Math.min(idealBottom, eyeBottom);
    let topPx = bottomPx - artH;

    if (topPx < minTop) {
      topPx = minTop;
      bottomPx = topPx + artH;
      if (bottomPx > maxBottom) {
        topPx = Math.max(minTop, maxBottom - artH);
      }
    }

    roomAnchor.style.width = `${Math.round(artW)}px`;
    roomAnchor.style.height = `${Math.round(artH)}px`;
    roomAnchor.style.left = `${(scene.centerX * 100).toFixed(2)}%`;
    roomAnchor.style.top = `${Math.round(topPx)}px`;

    roomDimX.textContent = `${dispW}" / ${inchToCm(dispW)} cm`;
    roomDimY.textContent = `${dispH}" / ${inchToCm(dispH)} cm`;
    roomFrame.dataset.mount = chosenMount;
    roomStage.dataset.room = scene.id;
    roomStage.dataset.light = chosenLight;

    if (roomScaleCaption) {
      const widthPct = Math.round((dispW / scene.refInches) * 100);
      const fitNote = clamped ? " · Visual fit capped to wall height" : "";
      roomScaleCaption.textContent = `Room preview · ${scene.refLabel} · Art: ${dispW}×${dispH}" (${inchToCm(dispW)}×${inchToCm(dispH)} cm · ${widthPct}% ref width)${fitNote}`;
    }

    updateExhibitWaLink();
  }

  let roomsPreloaded = false;
  function preloadRoomScenes() {
    if (roomsPreloaded) return;
    roomsPreloaded = true;
    Object.values(ROOM_SCENES).forEach((s) => {
      const img = new Image();
      img.src = s.image;
    });
  }

  function setExhibitMode(mode) {
    exhibitMode = mode;
    const isRoom = mode === "room";
    modeLoupeBtn?.classList.toggle("active", !isRoom);
    modeLoupeBtn?.setAttribute("aria-selected", !isRoom ? "true" : "false");
    modeRoomBtn?.classList.toggle("active", isRoom);
    modeRoomBtn?.setAttribute("aria-selected", isRoom ? "true" : "false");
    if (loupeWrap) loupeWrap.style.display = isRoom ? "none" : "flex";
    if (loupeHint) loupeHint.style.display = isRoom ? "none" : "block";
    if (loupeLens) loupeLens.style.display = "none";
    roomStage?.classList.toggle("active", isRoom);
    if (isRoom) {
      preloadRoomScenes();
      requestAnimationFrame(updateRoomPreview);
    } else {
      updateExhibitWaLink();
    }
  }

  // 2.6x Impasto Brushstroke Magnifier Loupe (RAF-throttled)
  const LOUPE_ZOOM = 2.6;
  let loupeRaf = 0;
  loupeWrap?.addEventListener("mousemove", (e) => {
    if (exhibitMode !== "loupe" || !exhibitImgEl || !loupeLens) return;
    if (loupeRaf) return;
    const clientX = e.clientX;
    const clientY = e.clientY;
    loupeRaf = window.requestAnimationFrame(() => {
      loupeRaf = 0;
      const rect = exhibitImgEl.getBoundingClientRect();
      if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
        loupeLens.style.display = "none";
        return;
      }
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const lensSize = 210;
      loupeLens.style.display = "block";
      loupeLens.style.left = `${clientX - lensSize / 2}px`;
      loupeLens.style.top = `${clientY - lensSize / 2}px`;
      loupeLens.style.backgroundImage = `url("${exhibitImgEl.src}")`;
      loupeLens.style.backgroundSize = `${rect.width * LOUPE_ZOOM}px ${rect.height * LOUPE_ZOOM}px`;
      loupeLens.style.backgroundPosition = `${-(x * LOUPE_ZOOM - lensSize / 2)}px ${-(y * LOUPE_ZOOM - lensSize / 2)}px`;
    });
  });

  loupeWrap?.addEventListener("mouseleave", () => {
    if (loupeLens) loupeLens.style.display = "none";
  });

  function applyDetailSelectionsToDom() {
    if (!pageArtworkSku) return;
    document.querySelectorAll("[data-detail-size]").forEach((b) => {
      b.classList.toggle("active", b.dataset.detailSize === detailSelectedSize);
    });
    document.querySelectorAll("[data-detail-mount]").forEach((b) => {
      b.classList.toggle("active", b.dataset.detailMount === detailSelectedMount);
    });
  }

  function hydrateDetailFromSpecIfPresent({ force = false } = {}) {
    if (!pageArtworkSku) return;
    if (detailSelectionDirty && !force) return;
    const saved = specMap.get(pageArtworkSku);
    if (saved) {
      detailSelectedSize = saved.size;
      detailSelectedMount = saved.mountLabel;
      applyDetailSelectionsToDom();
    }
  }

  function syncDetailPageControls({ syncFormMounting = false } = {}) {
    if (!pageArtworkSku) return;
    const item = resolveArtworkMeta(pageArtworkSku);
    const activeSizeEl = document.querySelector(".detail-size-chip.active");
    if (!detailSelectedSize && activeSizeEl) {
      detailSelectedSize = activeSizeEl.dataset.detailSize || "";
    }
    if (!detailSelectedSize && item) {
      detailSelectedSize = getDefaultSizeForGroup(getArtworkRatioGroup(item));
    }

    const waMsg = `Hi Jayce, I viewed ${item.code} (${item.name}) at ${cleanPageUrl()} and would like private FOB wholesale pricing and paid sample details for size ${detailSelectedSize}" (${detailSelectedMount}).`;
    const waHref = buildWhatsAppUrl(waMsg);
    if (detailWaLink) detailWaLink.href = waHref;
    if (deskWaLink) deskWaLink.href = waHref;

    if (detailAddSpecBtn) {
      const inSpec = specMap.has(pageArtworkSku);
      detailAddSpecBtn.textContent = inSpec
        ? `✓ Update ${pageArtworkSku} in Spec Sheet`
        : `+ Add ${pageArtworkSku} to Spec Sheet`;
    }

    if (syncFormMounting && mountingSelect && MOUNT_LABEL_TO_FORM_VALUE[detailSelectedMount]) {
      mountingSelect.value = MOUNT_LABEL_TO_FORM_VALUE[detailSelectedMount];
    }

    if (formEl) {
      const updatedDefault = `${item.code} (${item.name} · ${detailSelectedSize}" · ${detailSelectedMount})`;
      formEl.dataset.pageSku = updatedDefault;
      if (specMap.size === 0 && skuInput && !skuInputDirty) {
        skuInput.value = updatedDefault;
      }
    }
  }

  function syncMountingDropdown(force = false) {
    if (!mountingSelect || (mountingSelectDirty && !force)) return;
    const entries = Array.from(specMap.values());
    if (entries.length > 0) {
      const mapped = new Set(entries.map((e) => MOUNT_LABEL_TO_FORM_VALUE[e.mountLabel] || "Mixed / Undecided"));
      mountingSelect.value = mapped.size === 1 ? Array.from(mapped)[0] : "Mixed / Undecided";
    } else if (pageArtworkSku && MOUNT_LABEL_TO_FORM_VALUE[detailSelectedMount]) {
      mountingSelect.value = MOUNT_LABEL_TO_FORM_VALUE[detailSelectedMount];
    }
  }

  function syncSpecUI({ forceUpdateSkuInput = false } = {}) {
    const count = specMap.size;
    if (headerSpecCount) headerSpecCount.textContent = String(count);
    openDrawerBtn?.classList.toggle("has-items", count > 0);

    document.querySelectorAll(".work-cell").forEach((cell) => {
      const code = cell.dataset.sku;
      const inSpec = specMap.has(code);
      cell.classList.toggle("in-spec", inSpec);
      const btn = cell.querySelector("[data-toggle-spec]");
      if (btn) {
        btn.classList.toggle("active-spec", inSpec);
        btn.textContent = inSpec ? "✓ In Spec Sheet" : "+ Spec Sheet";
      }
    });

    if (currentExhibitSku && exhibitAddBtn) {
      const inSpec = specMap.has(currentExhibitSku);
      exhibitAddBtn.textContent = inSpec ? "✓ Update in Spec Sheet" : "+ Add to Spec Sheet";
    }

    const entries = Array.from(specMap.values());
    const skuSummary = buildSkuFieldSummary(entries);
    if (skuInput && (forceUpdateSkuInput || !skuInputDirty)) {
      skuInput.value = skuSummary.value;
      if (forceUpdateSkuInput) skuInputDirty = false;
    }
    if (skuFieldNote) {
      skuFieldNote.textContent =
        !skuInputDirty && skuSummary.overflowLines.length > 0
          ? `All ${entries.length} shortlisted works are saved; full size and mounting specs will attach automatically with your inquiry message.`
          : "Tip: Add paintings across any page to keep them saved in your Spec Sheet automatically.";
    }

    if (drawerBody) {
      if (entries.length === 0) {
        drawerBody.innerHTML = `<div class="drawer-empty">Your Trade Spec Sheet is currently empty.<br /><br />Browse our 24 studio works across any collection or artwork page, choose dimensions and mounting, and save pieces here to request a consolidated FOB wholesale quote.</div>`;
      } else {
        drawerBody.innerHTML = entries
          .map(
            (e) => `
          <div class="spec-item">
            <img src="${escapeHtml(e.image)}" alt="${escapeHtml(e.sku)}" width="64" height="64" loading="lazy" />
            <div>
              <div class="micro" style="color:var(--brass);font-size:9.5px;">${escapeHtml(e.sku)}</div>
              <div class="spec-item-title"><a href="${escapeHtml(e.url || "/")}">${escapeHtml(e.name)}</a></div>
              <div class="spec-item-sub">${escapeHtml(e.size)}&Prime; &middot; ${escapeHtml(e.mountLabel)}</div>
            </div>
            <button class="spec-remove" type="button" data-remove-spec="${escapeHtml(e.sku)}" aria-label="Remove ${escapeHtml(e.sku)}">&times;</button>
          </div>
        `
          )
          .join("");
      }
    }

    if (drawerToWaLink) {
      const summary = entries.length
        ? entries.map((e) => `${e.sku} (${e.name}, ${e.size}", ${e.mountLabel})`).join(" | ")
        : "General Wholesale Catalog";
      drawerToWaLink.href = buildWhatsAppUrl(
        `Hi Jayce, I visited impastocanvas.com and compiled a Trade Spec Sheet for wholesale pricing & paid sample details: ${summary}.`
      );
    }

    syncMountingDropdown(forceUpdateSkuInput);
    syncDetailPageControls();
  }

  function applyArchiveFilter() {
    if (!gridEl) return;
    const cells = gridEl.querySelectorAll(".work-cell");
    const q = activeQuery.trim().toLowerCase();
    let visible = 0;
    cells.forEach((cell) => {
      const col = cell.dataset.collection || "";
      const ratio = cell.dataset.ratioGroup || "";
      const noteText = cell.querySelector(".work-note")?.textContent || "";
      const haystack = `${cell.dataset.search || cell.dataset.sku || ""} ${noteText}`.toLowerCase();
      const matchCol = activeFilter === "all" || col === activeFilter;
      const matchRatio = activeRatio === "all" || ratio === activeRatio;
      const matchQuery = !q || haystack.includes(q);
      const show = matchCol && matchRatio && matchQuery;
      cell.hidden = !show;
      if (show) visible += 1;
    });
    if (archiveCountEl) {
      archiveCountEl.textContent = `${visible} / ${cells.length} works`;
    }
    if (archiveEmptyEl) {
      archiveEmptyEl.hidden = visible > 0;
    }
  }

  function ensureCatalogLoaded() {
    if (artworks.length > 0) return Promise.resolve(artworks);
    if (!catalogPromise) {
      catalogPromise = fetch("/catalog.json")
        .then((r) => {
          if (!r.ok) throw new Error(`catalog_http_${r.status}`);
          return r.json();
        })
        .then((data) => {
          const list = Array.isArray(data.products) ? data.products : [];
          if (!list.length) throw new Error("catalog_empty");
          artworks = list;
          refreshFromStorage();
          hydrateDetailFromSpecIfPresent({ force: false });
          syncSpecUI();
          return artworks;
        })
        .catch(() => {
          catalogPromise = null;
          syncDetailPageControls();
          return artworks;
        });
    }
    return catalogPromise;
  }

  function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard
        .writeText(text)
        .then(() => true)
        .catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy") === true;
    } catch (_) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  function getFocusableElements(container) {
    return Array.from(
      container.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => el.offsetParent !== null);
  }

  async function openExhibit(sku, initialMode = "loupe", presetSize = null, presetMountLabel = null) {
    if (!exhibitEl) return;
    if (artworks.length === 0) {
      await ensureCatalogLoaded();
    }
    const item = artworks.find((a) => a.code === sku) || artworks[0] || resolveArtworkMeta(sku);
    if (!item) return;
    lastFocusedEl = document.activeElement;
    currentExhibitSku = item.code;
    const group = getArtworkRatioGroup(item);
    const matchedList = PROPORTIONAL_SIZES[group] || PROPORTIONAL_SIZES.portrait;
    const saved = specMap.get(item.code);

    const effSize = presetSize || saved?.size || null;
    if (effSize) {
      const inMatched = matchedList.some((s) => s.key === effSize);
      sizeListMode = inMatched ? "matched" : "all14";
      chosenSizeKey = effSize;
    } else {
      sizeListMode = "matched";
      chosenSizeKey = getDefaultSizeForGroup(group);
    }

    const effMountLabel = presetMountLabel || saved?.mountLabel || "Gallery Wrap (Standard)";
    if (MOUNT_LABEL_TO_CODE[effMountLabel]) {
      chosenMountLabel = effMountLabel;
      chosenMount = MOUNT_LABEL_TO_CODE[effMountLabel];
      document.querySelectorAll("#exhibit-mounts .mount-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.mount === chosenMount);
      });
    }

    exhibitSkuEl.textContent = item.code;
    exhibitSeriesEl.textContent = item.collectionLabel;
    exhibitTitleEl.textContent = item.name;
    exhibitNoteEl.textContent = item.note;
    if (exhibitFramedNoteEl) {
      exhibitFramedNoteEl.hidden = !item.framedReference;
    }
    if (exhibitDetailLink) {
      exhibitDetailLink.href = item.url || `/artworks/${item.slug}/`;
    }
    exhibitImgEl.src = item.image;
    exhibitImgEl.alt = item.imageAlt || `${item.code} ${item.name} — ${item.note}`;
    roomImgEl.src = item.image;
    roomImgEl.alt = `${item.code} ${item.name}`;

    renderExhibitSizes();
    if (exhibitAddBtn) {
      exhibitAddBtn.textContent = specMap.has(currentExhibitSku) ? "✓ Update in Spec Sheet" : "+ Add to Spec Sheet";
    }
    exhibitEl.classList.add("open");
    exhibitEl.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    setExhibitMode(initialMode);
    exhibitCloseBtn?.focus();
  }

  function closeExhibit() {
    if (!exhibitEl) return;
    exhibitEl.classList.remove("open");
    exhibitEl.setAttribute("aria-hidden", "true");
    currentExhibitSku = null;
    if (loupeLens) loupeLens.style.display = "none";
    document.body.style.overflow = "";
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
    lastFocusedEl = null;
  }

  function stepExhibit(dir) {
    if (!currentExhibitSku) return;
    const domSkus = Array.from(document.querySelectorAll(".work-cell[data-sku]")).map((el) => el.dataset.sku);
    const pool = artworks.length
      ? artworks.map((a) => a.code)
      : Array.from(new Set([...(pageArtworkSku ? [pageArtworkSku] : []), ...domSkus]));
    if (!pool.length) return;
    const idx = pool.indexOf(currentExhibitSku);
    const nextIdx = ((idx < 0 ? 0 : idx) + dir + pool.length) % pool.length;
    openExhibit(pool[nextIdx], exhibitMode);
  }

  function openDrawer() {
    lastFocusedEl = document.activeElement;
    refreshFromStorage();
    syncSpecUI();
    drawerBackdrop?.classList.add("open");
    specDrawer?.classList.add("open");
    specDrawer?.setAttribute("aria-hidden", "false");
    closeDrawerBtn?.focus();
  }

  function closeDrawer() {
    drawerBackdrop?.classList.remove("open");
    specDrawer?.classList.remove("open");
    specDrawer?.setAttribute("aria-hidden", "true");
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
    lastFocusedEl = null;
  }

  // Track manual SKU & mounting edits so we never silently override user choices
  skuInput?.addEventListener("input", () => {
    skuInputDirty = true;
    if (skuFieldNote) {
      skuFieldNote.textContent = "Custom SKU list entered; your exact text above will be sent with this inquiry.";
    }
  });

  mountingSelect?.addEventListener("change", () => {
    mountingSelectDirty = true;
    qbTouched.mount = false;
  });
  document.getElementById("f-type")?.addEventListener("change", () => {
    buyerTypeDirty = true;
    qbTouched.buyer = false;
  });
  document.getElementById("f-qty")?.addEventListener("change", () => {
    qtySelectDirty = true;
    qbTouched.volume = false;
  });

  // Cross-tab & bfcache synchronization (Spec Sheet + Analytics Consent)
  window.addEventListener("storage", (e) => {
    if (e.key === SPEC_STORAGE_KEY || e.key === null) {
      refreshFromStorage();
      hydrateDetailFromSpecIfPresent({ force: true });
      syncSpecUI();
    }
    if (e.key === CONSENT_STORAGE_KEY || e.key === null) {
      syncConsentFromStorage();
    }
  });

  window.addEventListener("pageshow", () => {
    refreshFromStorage();
    hydrateDetailFromSpecIfPresent({ force: false });
    syncSpecUI();
    syncConsentFromStorage();
  });

  // Global Delegated Clicks
  document.addEventListener("click", (e) => {
    // Click-to-play privacy-enhanced YouTube façade (zero third-party requests until user clicks)
    const ytBtn = e.target.closest("[data-yt-embed]");
    if (ytBtn) {
      const vid = ytBtn.dataset.ytEmbed || ytBtn.getAttribute("data-yt-embed") || "";
      if (/^[A-Za-z0-9_-]{11}$/.test(vid)) {
        const stage = ytBtn.closest(".video-stage");
        const title = ytBtn.dataset.ytTitle || ytBtn.getAttribute("data-yt-title") || "Impasto Canvas studio video";
        const placement = ytBtn.dataset.ytPlacement || ytBtn.getAttribute("data-yt-placement") || "embed";
        if (stage) {
          const iframe = document.createElement("iframe");
          iframe.className = "video-iframe";
          iframe.src = `https://www.youtube-nocookie.com/embed/${vid}?autoplay=1&rel=0`;
          iframe.title = title;
          iframe.setAttribute("frameborder", "0");
          iframe.setAttribute(
            "allow",
            "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          );
          iframe.setAttribute("allowfullscreen", "");
          iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
          stage.innerHTML = "";
          stage.classList.add("is-playing");
          stage.appendChild(iframe);
          trackEvent("video_embed_load", { video_id: vid, placement });
        }
      }
      return;
    }

    // Track outbound WhatsApp & Trade Email clicks (zero PII, accurate SKU attribution)
    const waLink = e.target.closest('a[href*="wa.me"]');
    if (waLink) {
      const placement = waLink.id === "desk-wa-link"
        ? "desk"
        : waLink.id === "detail-wa-link"
          ? "detail"
          : waLink.id === "exhibit-wa-link"
            ? "exhibit"
            : waLink.id === "drawer-to-wa"
              ? "drawer"
              : waLink.hasAttribute("data-qb-wa")
                ? "quick_brief"
                : waLink.id === "calc-to-wa"
                  ? "sizing_calc"
                  : waLink.classList.contains("header-wa-link")
                    ? "header"
                    : "footer";
      const attributedSku =
        placement === "exhibit"
          ? currentExhibitSku || ""
          : placement === "detail" || placement === "desk"
            ? pageArtworkSku || ""
            : "";
      trackEvent("whatsapp_click", {
        placement,
        sku: attributedSku,
      });
    }

    const emailLink = e.target.closest('a[href^="mailto:"]');
    if (emailLink) {
      const placement = emailLink.closest(".site-footer")
        ? "footer"
        : emailLink.closest(".desk-ledger")
          ? "desk"
          : "inline";
      trackEvent("email_click", { placement });
    }

    // One-click Copy SKU (card & artwork detail page — report success only when copy actually succeeds)
    const copySkuBtn = e.target.closest("[data-copy-sku]");
    if (copySkuBtn) {
      e.stopPropagation();
      const sku = copySkuBtn.dataset.copySku || "";
      const source = copySkuBtn.dataset.copySource || "card";
      if (sku) {
        const orig = copySkuBtn.dataset.origLabel || copySkuBtn.textContent;
        copySkuBtn.dataset.origLabel = orig;
        copyTextToClipboard(sku).then((ok) => {
          if (ok) {
            trackEvent("sku_copy", { sku, source });
            copySkuBtn.classList.add("copied");
            copySkuBtn.textContent = "✓ Copied";
          } else {
            copySkuBtn.classList.remove("copied");
            copySkuBtn.textContent = "Copy failed";
          }
          setTimeout(() => {
            copySkuBtn.classList.remove("copied");
            copySkuBtn.textContent = orig;
          }, 1400);
        });
      }
      return;
    }

    // Lazy-trigger Turnstile whenever a visitor jumps to #inquiry
    const inquiryJump = e.target.closest('a[href*="#inquiry"]');
    if (inquiryJump) {
      loadTurnstileScript();
    }

    // Artwork detail "Request Trade Pricing": ensure current SKU + chosen size/mount is included before scrolling to #inquiry
    const inquireCurrent = e.target.closest("[data-inquire-current-sku]");
    if (inquireCurrent) {
      loadTurnstileScript();
      const sku = inquireCurrent.dataset.inquireCurrentSku;
      if (sku) {
        const meta = resolveArtworkMeta(sku);
        const targetSize = detailSelectedSize || getDefaultSizeForGroup(getArtworkRatioGroup(meta));
        const targetMount = detailSelectedMount || "Gallery Wrap (Standard)";
        mutateSpecStorage((map) => {
          map.set(sku, { sku, size: targetSize, mountLabel: targetMount, image: meta.image });
        });
        trackEvent("spec_sheet_add", { sku, size: targetSize, mounting: targetMount, source: "detail_inquire" });
        syncSpecUI();
        syncDetailPageControls({ syncFormMounting: !mountingSelectDirty });
      }
      return;
    }

    // Allow direct navigation links cleanly
    if (e.target.closest("a[href]") && !e.target.closest("[data-filter-jump]")) {
      return;
    }

    const filterJump = e.target.closest("[data-filter-jump]");
    if (filterJump) {
      e.stopPropagation();
      const targetFilter = filterJump.dataset.filterJump;
      activeFilter = targetFilter;
      filterBtns.forEach((b) => {
        const active = b.dataset.filter === targetFilter;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      applyArchiveFilter();
      document.getElementById("archive")?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    const detailSizeBtn = e.target.closest("[data-detail-size]");
    if (detailSizeBtn) {
      detailSelectedSize = detailSizeBtn.dataset.detailSize || "";
      detailSelectionDirty = true;
      trackEvent("size_switch", { sku: pageArtworkSku || "", size: detailSelectedSize, source: "detail" });
      applyDetailSelectionsToDom();
      syncDetailPageControls({ syncFormMounting: true });
      return;
    }

    const detailMountBtn = e.target.closest("[data-detail-mount]");
    if (detailMountBtn) {
      detailSelectedMount = detailMountBtn.dataset.detailMount || "Gallery Wrap (Standard)";
      detailSelectionDirty = true;
      applyDetailSelectionsToDom();
      syncDetailPageControls({ syncFormMounting: true });
      return;
    }

    const detailAddTrigger = e.target.closest("[data-detail-add-sku]");
    if (detailAddTrigger) {
      const sku = detailAddTrigger.dataset.detailAddSku;
      const meta = resolveArtworkMeta(sku);
      const targetSize = detailSelectedSize || getDefaultSizeForGroup(getArtworkRatioGroup(meta));
      const targetMount = detailSelectedMount || "Gallery Wrap (Standard)";
      mutateSpecStorage((map) => {
        map.set(sku, { sku, size: targetSize, mountLabel: targetMount });
      });
      trackEvent("spec_sheet_add", { sku, size: targetSize, mounting: targetMount, source: "detail" });
      syncSpecUI();
      syncDetailPageControls({ syncFormMounting: !mountingSelectDirty });
      detailAddTrigger.textContent = `✓ Saved ${sku} to Spec Sheet`;
      setTimeout(() => syncDetailPageControls(), 1100);
      return;
    }

    const previewSize = e.target.closest("[data-preview-size]");
    if (previewSize) {
      const szKey = previewSize.dataset.previewSize;
      const previewSku = getPreviewSkuForStandardSize(szKey);
      trackEvent("size_switch", { sku: previewSku, size: szKey, source: "matrix" });
      openExhibit(previewSku, "room", szKey);
      return;
    }

    const toggleBtn = e.target.closest("[data-toggle-spec]");
    if (toggleBtn) {
      e.stopPropagation();
      const code = toggleBtn.dataset.toggleSpec;
      const meta = resolveArtworkMeta(code);
      let addedSpec = null;
      mutateSpecStorage((map) => {
        if (map.has(code)) {
          map.delete(code);
        } else {
          addedSpec = {
            sku: code,
            size: getDefaultSizeForGroup(getArtworkRatioGroup(meta)),
            mountLabel: "Gallery Wrap (Standard)",
            image: meta.image,
          };
          map.set(code, addedSpec);
        }
      });
      if (addedSpec) {
        trackEvent("spec_sheet_add", {
          sku: addedSpec.sku,
          size: addedSpec.size,
          mounting: addedSpec.mountLabel,
          source: "card",
        });
      }
      syncSpecUI();
      return;
    }

    const removeBtn = e.target.closest("[data-remove-spec]");
    if (removeBtn) {
      const code = removeBtn.dataset.removeSpec;
      mutateSpecStorage((map) => {
        map.delete(code);
      });
      syncSpecUI();
      return;
    }

    const sizeBtn = e.target.closest("[data-size-key]");
    if (sizeBtn) {
      chosenSizeKey = sizeBtn.dataset.sizeKey;
      trackEvent("size_switch", { sku: currentExhibitSku || "", size: chosenSizeKey, source: "exhibit" });
      renderExhibitSizes();
      if (exhibitMode !== "room") setExhibitMode("room");
      else updateRoomPreview();
      return;
    }

    const mountBtn = e.target.closest("[data-mount]");
    if (mountBtn && mountBtn.closest("#exhibit-mounts")) {
      chosenMount = mountBtn.dataset.mount;
      chosenMountLabel = mountBtn.dataset.mountLabel;
      document.querySelectorAll("#exhibit-mounts .mount-btn").forEach((b) => b.classList.toggle("active", b === mountBtn));
      if (exhibitMode !== "room") setExhibitMode("room");
      else updateRoomPreview();
      return;
    }

    const roomSceneBtn = e.target.closest("[data-room-scene]");
    if (roomSceneBtn) {
      chosenRoom = roomSceneBtn.dataset.roomScene;
      document
        .querySelectorAll("[data-room-scene]")
        .forEach((b) => {
          const active = b.dataset.roomScene === chosenRoom;
          b.classList.toggle("active", active);
          if (b.getAttribute("role") === "tab") b.setAttribute("aria-selected", active ? "true" : "false");
        });
      if (exhibitMode !== "room") setExhibitMode("room");
      else updateRoomPreview();
      return;
    }

    const lightBtn = e.target.closest("[data-room-light]");
    if (lightBtn) {
      chosenLight = lightBtn.dataset.roomLight;
      document
        .querySelectorAll("[data-room-light]")
        .forEach((b) => b.classList.toggle("active", b.dataset.roomLight === chosenLight));
      if (exhibitMode !== "room") setExhibitMode("room");
      else updateRoomPreview();
      return;
    }

    const openRoomTrigger = e.target.closest("[data-open-room-sku]");
    if (openRoomTrigger) {
      const sku = openRoomTrigger.dataset.openRoomSku;
      const useDetailSelection = pageArtworkSku && sku === pageArtworkSku;
      openExhibit(
        sku,
        "room",
        useDetailSelection ? detailSelectedSize : null,
        useDetailSelection ? detailSelectedMount : null
      );
      return;
    }

    const openTrigger = e.target.closest("[data-open-sku]");
    if (openTrigger) {
      const sku = openTrigger.dataset.openSku;
      const useDetailSelection = pageArtworkSku && sku === pageArtworkSku;
      openExhibit(
        sku,
        "loupe",
        useDetailSelection ? detailSelectedSize : null,
        useDetailSelection ? detailSelectedMount : null
      );
    }
  });

  // Keyboard activation + focus trapping for Exhibit Overlay & Spec Drawer
  document.addEventListener("keydown", (e) => {
    const exhibitOpen = exhibitEl?.classList.contains("open");
    const drawerOpen = specDrawer?.classList.contains("open");

    if (e.key === "Tab" && (exhibitOpen || drawerOpen)) {
      const container = drawerOpen ? specDrawer : exhibitEl;
      const focusables = getFocusableElements(container);
      if (focusables.length > 0) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && (document.activeElement === first || !container.contains(document.activeElement))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !container.contains(document.activeElement))) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }

    if (exhibitOpen) {
      if (e.key === "Escape") closeExhibit();
      else if (e.key === "ArrowRight") stepExhibit(1);
      else if (e.key === "ArrowLeft") stepExhibit(-1);
      return;
    }

    if (drawerOpen && e.key === "Escape") {
      closeDrawer();
      return;
    }

    if (mobileNavPanel && !mobileNavPanel.hidden && e.key === "Escape") {
      setMobileMenu(false);
      mobileMenuBtn?.focus();
      return;
    }

    if ((e.key === "Enter" || e.key === " ") && document.activeElement?.matches('[role="button"][data-open-sku]')) {
      e.preventDefault();
      document.activeElement.click();
    }
  });

  modeLoupeBtn?.addEventListener("click", () => setExhibitMode("loupe"));
  modeRoomBtn?.addEventListener("click", () => setExhibitMode("room"));
  sizeModeToggleBtn?.addEventListener("click", () => {
    const item = currentExhibitSku ? resolveArtworkMeta(currentExhibitSku) : null;
    sizeListMode = sizeListMode === "matched" ? "all14" : "matched";
    const activeList = getActiveSizeOptions(item);
    if (!activeList.some((s) => s.key === chosenSizeKey)) {
      chosenSizeKey =
        sizeListMode === "matched"
          ? getDefaultSizeForGroup(getArtworkRatioGroup(item))
          : activeList[8]?.key || activeList[0]?.key;
    }
    renderExhibitSizes();
    if (exhibitMode !== "room") setExhibitMode("room");
    else updateRoomPreview();
  });
  exhibitPrevBtn?.addEventListener("click", () => stepExhibit(-1));
  exhibitNextBtn?.addEventListener("click", () => stepExhibit(1));
  exhibitCloseBtn?.addEventListener("click", closeExhibit);

  exhibitAddBtn?.addEventListener("click", () => {
    if (!currentExhibitSku) return;
    const item = resolveArtworkMeta(currentExhibitSku);
    if (!item) return;
    mutateSpecStorage((map) => {
      map.set(item.code, {
        sku: item.code,
        size: chosenSizeKey,
        mountLabel: chosenMountLabel,
        image: item.image,
      });
    });
    trackEvent("spec_sheet_add", {
      sku: item.code,
      size: chosenSizeKey,
      mounting: chosenMountLabel,
      source: "exhibit",
    });
    if (pageArtworkSku && item.code === pageArtworkSku) {
      detailSelectedSize = chosenSizeKey;
      detailSelectedMount = chosenMountLabel;
      applyDetailSelectionsToDom();
      syncDetailPageControls({ syncFormMounting: true });
    }
    syncSpecUI();
    exhibitAddBtn.textContent = "✓ Saved to Spec Sheet";
    setTimeout(() => {
      if (exhibitAddBtn) exhibitAddBtn.textContent = "✓ Update in Spec Sheet";
    }, 1100);
  });

  window.addEventListener("resize", () => {
    if (exhibitEl?.classList.contains("open") && exhibitMode === "room") {
      updateRoomPreview();
    }
  });

  openDrawerBtn?.addEventListener("click", () => {
    ensureCatalogLoaded();
    openDrawer();
  });
  closeDrawerBtn?.addEventListener("click", closeDrawer);
  drawerBackdrop?.addEventListener("click", closeDrawer);
  drawerToFormBtn?.addEventListener("click", () => {
    closeDrawer();
    loadTurnstileScript();
    syncSpecUI({ forceUpdateSkuInput: true });
    const inq = document.getElementById("inquiry");
    if (inq) {
      inq.scrollIntoView({ behavior: "smooth" });
    } else {
      window.location.href = "/#inquiry";
    }
  });

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      activeFilter = btn.dataset.filter;
      applyArchiveFilter();
    });
  });

  archiveSearchInput?.addEventListener("input", (e) => {
    activeQuery = e.target.value || "";
    applyArchiveFilter();
  });

  archiveRatioSelect?.addEventListener("change", (e) => {
    activeRatio = e.target.value || "all";
    applyArchiveFilter();
  });

  archiveResetBtn?.addEventListener("click", () => {
    activeFilter = "all";
    activeQuery = "";
    activeRatio = "all";
    if (archiveSearchInput) archiveSearchInput.value = "";
    if (archiveRatioSelect) archiveRatioSelect.value = "all";
    filterBtns.forEach((b) => {
      const active = b.dataset.filter === "all";
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });
    applyArchiveFilter();
  });

  // Studio 3-Step Interactive Craft Choreography
  const stageLabels = {
    "1": "Stage 01 · Charcoal Proportion & Study",
    "2": "Stage 02 · Tonal Underpainting Wash",
    "3": "Stage 03 · Heavy Palette-Knife Impasto",
  };

  document.querySelectorAll("[data-craft-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const step = btn.dataset.craftStep;
      document.querySelectorAll("[data-craft-step]").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      if (craftFrame) craftFrame.dataset.stage = step;
      if (craftStageLabel) craftStageLabel.textContent = stageLabels[step] || "";
      if (rakingControl) rakingControl.style.opacity = step === "3" ? "1" : "0.35";
    });
  });

  document.querySelectorAll("[data-craft-src]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-craft-src]").forEach((b) => b.classList.toggle("active", b === btn));
      if (craftImg) craftImg.src = btn.dataset.craftSrc;
      if (craftCaption) craftCaption.textContent = `Specimen: ${btn.dataset.craftName} (Real Studio Capture)`;
    });
  });

  rakingSlider?.addEventListener("input", (e) => {
    craftFrame?.style.setProperty("--rake-angle", `${e.target.value}deg`);
  });

  // Explicit & Lazy Cloudflare Turnstile Lifecycle (recoverable on transient network error)
  let turnstileLoading = false;

  function initTurnstileWidget() {
    const container = document.getElementById("turnstile-widget");
    if (!container || !window.turnstile || turnstileWidgetId !== null) return;
    turnstileWidgetId = window.turnstile.render(container, {
      sitekey: TURNSTILE_SITEKEY,
      action: TURNSTILE_ACTION,
      theme: "light",
      callback: (token) => {
        turnstileToken = token;
      },
      "expired-callback": () => {
        turnstileToken = "";
      },
      "error-callback": () => {
        turnstileToken = "";
      },
    });
  }

  function loadTurnstileScript() {
    if (!document.getElementById("turnstile-widget")) return;
    if (window.turnstile) {
      initTurnstileWidget();
      return;
    }
    if (turnstileLoading) return;
    turnstileLoading = true;
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileLoad";
    s.async = true;
    s.defer = true;
    s.onload = () => {
      turnstileLoading = false;
      initTurnstileWidget();
    };
    s.onerror = () => {
      turnstileLoading = false;
      s.remove();
    };
    document.head.appendChild(s);
  }

  window.onTurnstileLoad = initTurnstileWidget;
  if (window.turnstile) {
    initTurnstileWidget();
  } else if (formEl) {
    const inquirySection = document.getElementById("inquiry") || formEl;
    if (window.location.hash === "#inquiry" || !("IntersectionObserver" in window)) {
      loadTurnstileScript();
    } else {
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            io.disconnect();
            loadTurnstileScript();
          }
        },
        { rootMargin: "700px 0px" }
      );
      io.observe(inquirySection);
    }
    formEl.addEventListener("focusin", loadTurnstileScript);
  }

  function resetTurnstile() {
    turnstileToken = "";
    if (window.turnstile && turnstileWidgetId !== null) {
      window.turnstile.reset(turnstileWidgetId);
    }
  }

  function showStatus(type, msg) {
    if (!statusEl) return;
    statusEl.className = `form-status show ${type}`;
    statusEl.textContent = msg;
  }

  formEl?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (statusEl) statusEl.className = "form-status";

    if (!formEl.reportValidity()) return;

    const tokenInput = formEl.querySelector('input[name="cf-turnstile-response"]');
    const token = turnstileToken || (tokenInput ? tokenInput.value.trim() : "");
    if (!token) {
      if (!window.turnstile) {
        loadTurnstileScript();
        showStatus("error", "Loading Cloudflare verification check above. Please complete the check and submit again.");
      } else {
        initTurnstileWidget();
        showStatus("error", "Please complete the Cloudflare verification check above before submitting.");
      }
      return;
    }

    // Snapshot the exact Spec Sheet state currently shown in this form before submitting
    const submittedEntries = Array.from(specMap.values()).map((entry) => ({
      sku: entry.sku,
      name: entry.name,
      size: entry.size,
      mountLabel: entry.mountLabel,
    }));
    const skuSummary = buildSkuFieldSummary(submittedEntries);
    const userMessage = document.getElementById("f-message").value.trim();
    let finalMessage = userMessage;

    if (!skuInputDirty && skuSummary.overflowLines.length > 0) {
      const specBlock = `\n\n[Shortlisted Spec Sheet (${submittedEntries.length} works)]\n${skuSummary.overflowLines.map((l, i) => `${i + 1}. ${l}`).join("\n")}`;
      if (userMessage.length + specBlock.length > MESSAGE_MAX_LEN) {
        showStatus(
          "error",
          "Your note plus the full shortlisted Spec Sheet exceeds the 2,500-character limit. Please shorten your note slightly or send the Spec Sheet directly on WhatsApp."
        );
        return;
      }
      finalMessage = `${userMessage}${specBlock}`;
    }

    const attribution = getAttributionPayload();
    const payload = {
      name: document.getElementById("f-name").value.trim(),
      email: document.getElementById("f-email").value.trim(),
      company: document.getElementById("f-company").value.trim(),
      buyerType: document.getElementById("f-type").value.trim(),
      country: document.getElementById("f-country").value.trim(),
      quantity: document.getElementById("f-qty").value.trim(),
      mounting: document.getElementById("f-mounting").value.trim(),
      skus: !skuInputDirty ? skuSummary.value : document.getElementById("f-skus").value.trim(),
      message: finalMessage,
      website_hp: document.getElementById("f-hp").value,
      "cf-turnstile-response": token,
      sourceUrl: cleanPageUrl(),
      ...(attribution ? { utm: attribution } : {}),
    };

    submitBtn.disabled = true;
    submitBtn.textContent = "Sending Inquiry...";

    try {
      const resp = await fetch("/api/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        showStatus("error", data.error || "Unable to send inquiry right now. Please retry or message us on WhatsApp.");
      } else {
        const isKvBackupOnly = data.persisted === true && data.emailSent === false;
        showStatus(
          "success",
          isKvBackupOnly && data.message
            ? data.message
            : "Inquiry received. Jayce will reply directly to your work email with our private FOB price sheet and studio schedule."
        );
        trackEvent("generate_lead", {
          buyer_type: payload.buyerType,
          market_country: payload.country,
          volume_tier: payload.quantity,
          mounting: payload.mounting,
          spec_count: submittedEntries.length,
          delivery_mode: isKvBackupOnly ? "kv_backup" : "email",
          ...(attribution?.utm_source ? { utm_source: attribution.utm_source } : {}),
          ...(attribution?.utm_medium ? { utm_medium: attribution.utm_medium } : {}),
          ...(attribution?.utm_campaign ? { utm_campaign: attribution.utm_campaign } : {}),
          ...(attribution?.utm_content ? { utm_content: attribution.utm_content } : {}),
        });
        formEl.reset();
        const defType = formEl.dataset.defaultBuyerType;
        if (defType) {
          const typeEl = document.getElementById("f-type");
          if (typeEl) typeEl.value = defType;
        }
        // Only remove exact submitted {sku, size, mountLabel} records (preserves updates made in another tab)
        if (!skuInputDirty && submittedEntries.length > 0) {
          mutateSpecStorage((map) => {
            for (const sent of submittedEntries) {
              const cur = map.get(sent.sku);
              if (cur && cur.size === sent.size && cur.mountLabel === sent.mountLabel) {
                map.delete(sent.sku);
              }
            }
          });
        }
        skuInputDirty = false;
        mountingSelectDirty = false;
        buyerTypeDirty = false;
        qtySelectDirty = false;
        qbTouched.buyer = false;
        qbTouched.volume = false;
        qbTouched.mount = false;
        qbTouched.size = false;
        lastManagedBriefLines.clear();
        syncSpecUI({ forceUpdateSkuInput: true });
      }
    } catch (_) {
      showStatus(
        "error",
        "Network error while sending inquiry. Please retry or message us on WhatsApp (+86 13652667352)."
      );
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Send Trade Inquiry";
      resetTurnstile();
    }
  });

  // GA4 + Region-Compliant Consent Mode v2 (EEA + UK + CH banner only; synced across tabs & bfcache)
  function updateGtagConsent(state) {
    if (typeof window.gtag === "function") {
      window.gtag("consent", "update", {
        analytics_storage: state,
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      });
    }
  }

  function applyAnalyticsConsent(state) {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, state);
    } catch (_) {}
    updateGtagConsent(state);
    if (consentBarEl) consentBarEl.hidden = true;
  }

  function syncConsentFromStorage() {
    if (!GA4_ID) return;
    let saved = null;
    try {
      saved = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    } catch (_) {}
    if (saved === "granted" || saved === "denied") {
      updateGtagConsent(saved);
      if (consentBarEl) consentBarEl.hidden = true;
    }
  }

  consentAcceptBtn?.addEventListener("click", () => applyAnalyticsConsent("granted"));
  consentDeclineBtn?.addEventListener("click", () => applyAnalyticsConsent("denied"));
  openConsentPrefsBtn?.addEventListener("click", () => {
    if (consentBarEl) consentBarEl.hidden = false;
  });

  function initAnalyticsAndConsent() {
    if (!GA4_ID) return;

    // Load gtag.js cleanly off the critical rendering path
    if (!document.querySelector(`script[src*="googletagmanager.com/gtag/js"]`)) {
      const s = document.createElement("script");
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA4_ID)}`;
      s.async = true;
      document.head.appendChild(s);
    }

    let saved = null;
    try {
      saved = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    } catch (_) {}

    if (saved === "granted" || saved === "denied") {
      updateGtagConsent(saved);
      return;
    }

    // Only query edge region to decide whether to show the EEA/UK/CH consent bar
    fetch("/api/region", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error(`region_http_${r.status}`);
        return r.json();
      })
      .then((info) => {
        if (info && info.eea === true && consentBarEl) {
          consentBarEl.hidden = false;
        }
      })
      .catch(() => {
        try {
          const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
          if (tz.startsWith("Europe/") && consentBarEl) {
            consentBarEl.hidden = false;
          }
        } catch (_) {}
      });
  }

  // Safe single-line managed brief upsert: NEVER silently truncates or overwrites buyer-edited text
  function upsertManagedBriefLine(textarea, prefix, contentLine) {
    if (!textarea || !contentLine) return { ok: false, reason: "invalid" };
    const managedLine = `${prefix}${contentLine}`;
    const raw = textarea.value.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const prevManaged = lastManagedBriefLines.get(prefix);
    const lines = raw ? raw.split("\n") : [];
    const idx = prevManaged ? lines.indexOf(prevManaged) : -1;
    let nextValue;
    if (idx !== -1) {
      lines[idx] = managedLine;
      nextValue = lines.join("\n");
    } else if (!raw.trim()) {
      nextValue = `${managedLine}\n`;
    } else {
      nextValue = `${managedLine}\n\n${raw}`;
    }
    if (nextValue.length > MESSAGE_MAX_LEN) {
      return { ok: false, reason: "overflow", overflowChars: nextValue.length - MESSAGE_MAX_LEN };
    }
    textarea.value = nextValue;
    lastManagedBriefLines.set(prefix, managedLine);
    return { ok: true };
  }

  // Engine C: 3-Step Quick Trade Brief (Homepage + /trade/* pages)
  function initQuickBrief() {
    const root = document.querySelector("[data-quick-brief]");
    if (!root) return;

    const pageLabel = root.getAttribute("data-page-label") || "Impasto Canvas";
    const buyerSelect = root.querySelector("[data-qb-buyer]");
    const volBtns = [...root.querySelectorAll("[data-qb-volume]")];
    const mountBtns = [...root.querySelectorAll("[data-qb-mount]")];
    const sizeBtns = [...root.querySelectorAll("[data-qb-size]")];
    const summaryEl = root.querySelector("[data-qb-summary]");
    const waLinkEl = root.querySelector("[data-qb-wa]");
    const applyBtn = root.querySelector("[data-qb-apply]");

    const state = {
      buyer: buyerSelect ? buyerSelect.value : "Art Gallery / Retail Shop",
      volume: volBtns.find((b) => b.classList.contains("active"))?.getAttribute("data-qb-volume") || "10-25 pcs (Initial Wholesale MOQ)",
      mount: mountBtns.find((b) => b.classList.contains("active"))?.getAttribute("data-qb-mount") || "Gallery-Wrapped Stretched Canvas (Standard · Ready to Hang)",
      size: sizeBtns.find((b) => b.classList.contains("active"))?.getAttribute("data-qb-size") || 'Feature 24×36"–36×54"',
    };
    qbTouched.buyer = false;
    qbTouched.volume = false;
    qbTouched.mount = false;
    qbTouched.size = false;

    function syncBrief() {
      if (summaryEl) {
        summaryEl.innerHTML = "";
        const strong = document.createElement("strong");
        strong.textContent = "Selected Brief: ";
        summaryEl.appendChild(strong);
        summaryEl.appendChild(document.createTextNode(`${state.buyer} · ${state.volume} · ${state.mount} · ${state.size}`));
      }
      if (waLinkEl) {
        const msg = `Hi Jayce, trade brief from ${cleanPageUrl()} (${pageLabel}): Profile: ${state.buyer} | Volume: ${state.volume} | Mounting: ${state.mount} | Sizes: ${state.size}. Please share private FOB pricing and studio schedule.`;
        waLinkEl.href = buildWhatsAppUrl(msg);
      }
    }

    function bindGroup(btns, attr, key) {
      btns.forEach((btn) => {
        btn.addEventListener("click", () => {
          btns.forEach((b) => {
            b.classList.remove("active");
            b.setAttribute("aria-pressed", "false");
          });
          btn.classList.add("active");
          btn.setAttribute("aria-pressed", "true");
          state[key] = btn.getAttribute(attr) || state[key];
          qbTouched[key] = true;
          syncBrief();
        });
      });
    }

    buyerSelect?.addEventListener("change", () => {
      state.buyer = buyerSelect.value;
      qbTouched.buyer = true;
      syncBrief();
    });
    bindGroup(volBtns, "data-qb-volume", "volume");
    bindGroup(mountBtns, "data-qb-mount", "mount");
    bindGroup(sizeBtns, "data-qb-size", "size");

    applyBtn?.addEventListener("click", () => {
      const fType = document.getElementById("f-type");
      const fQty = document.getElementById("f-qty");
      const fMount = document.getElementById("f-mounting");
      const fMsg = document.getElementById("f-message");
      if (fType && (qbTouched.buyer || !buyerTypeDirty)) {
        fType.value = state.buyer;
        if (qbTouched.buyer) buyerTypeDirty = true;
        qbTouched.buyer = false;
      }
      if (fQty && (qbTouched.volume || !qtySelectDirty)) {
        fQty.value = state.volume;
        if (qbTouched.volume) qtySelectDirty = true;
        qbTouched.volume = false;
      }
      if (fMount && (qbTouched.mount || (!mountingSelectDirty && specMap.size === 0))) {
        fMount.value = state.mount;
        if (qbTouched.mount) mountingSelectDirty = true;
        qbTouched.mount = false;
      }
      // Keep mounting strictly in #f-mounting dropdown to prevent conflicting instructions; only sync size band line
      const briefRes = upsertManagedBriefLine(fMsg, "[Quick Brief] ", `Target Size Band: ${state.size}`);
      if (!briefRes.ok && briefRes.reason === "overflow") {
        showStatus(
          "error",
          "Your existing inquiry note is near the 2,500-character limit, so we kept your text untouched. Trim it slightly to auto-insert the Quick Brief size line, or paste it manually."
        );
      }
      trackEvent("quick_brief_apply", {
        buyer_type: fType ? fType.value : state.buyer,
        volume_tier: fQty ? fQty.value : state.volume,
        mounting: fMount ? fMount.value : state.mount,
        size_band: state.size,
      });
      document.getElementById("inquiry")?.scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => document.getElementById("f-name")?.focus(), 450);
    });

    syncBrief();
  }

  // Engine B: 60%-75% Wall & Furniture Sizing Calculator (/tools/wall-art-sizing-packing-reference/)
  function initWallSizingCalculator() {
    const root = document.querySelector("[data-wall-calc]");
    if (!root) return;

    const spaceSelect = document.getElementById("calc-space");
    const widthInput = document.getElementById("calc-width");
    const unitBtns = [...root.querySelectorAll("[data-calc-unit]")];
    const rangeInEl = document.getElementById("calc-range-in");
    const rangeCmEl = document.getElementById("calc-range-cm");
    const hangEl = document.getElementById("calc-hang-rule");
    const matchEl = document.getElementById("calc-matched-sizes");
    const toFormBtn = document.getElementById("calc-to-form");
    const toWaEl = document.getElementById("calc-to-wa");

    const MIN_IN = 11;
    const MAX_IN = 240;
    const MIN_CM = Math.round(MIN_IN * 2.54);
    const MAX_CM = Math.round(MAX_IN * 2.54);
    const FALLBACK_WA_MSG =
      "Hi Jayce, I used the Wall Art Sizing & Packing Reference Tool on impastocanvas.com and would like private FOB pricing and sizing recommendations.";

    // All 14 standard catalog formats plus custom single-piece & multi-panel candidates (exact horizontal widths in inches)
    const SINGLE_FORMATS = [
      { w: 8, label: '8×10" standard portrait', tall: true, standard: true },
      { w: 11, label: '11×14" standard portrait', tall: true, standard: true },
      { w: 12, label: '12×16" standard portrait', tall: true, standard: true },
      { w: 16, label: '16×24" standard portrait', tall: true, standard: true },
      { w: 16, label: '16×12" standard landscape', tall: false, standard: true },
      { w: 20, label: '20×20" standard square', tall: false, standard: true },
      { w: 20, label: '20×24" standard portrait', tall: true, standard: true },
      { w: 20, label: '20×40" standard slim vertical', tall: true, standard: true },
      { w: 24, label: '24×36" standard portrait', tall: true, standard: true },
      { w: 24, label: '24×48" standard slim vertical', tall: true, standard: true },
      { w: 24, label: '24×20" custom landscape', tall: false, standard: false },
      { w: 28, label: '28×40" standard portrait', tall: true, standard: true },
      { w: 29, label: '29×58" standard slim vertical', tall: true, standard: true },
      { w: 30, label: '30×24" custom landscape', tall: false, standard: false },
      { w: 30, label: '30×30" custom square', tall: false, standard: false },
      { w: 36, label: '36×54" standard portrait', tall: true, standard: true },
      { w: 36, label: '36×28" custom landscape', tall: false, standard: false },
      { w: 36, label: '36×36" custom square', tall: false, standard: false },
      { w: 40, label: '40×20" custom panoramic', tall: false, standard: false },
      { w: 40, label: '40×32" custom landscape', tall: false, standard: false },
      { w: 48, label: '48×24" custom panoramic', tall: false, standard: false },
      { w: 48, label: '48×36" custom landscape', tall: false, standard: false },
      { w: 58, label: '58×29" custom panoramic', tall: false, standard: false },
      { w: 60, label: '60×30" standard panoramic', tall: false, standard: true },
    ];
    const MULTI_FORMATS = [
      { w: 34, label: '2× 16×24" pair (34" incl. 2" gap)' },
      { w: 42, label: '2× 20×24" pair (42" incl. 2" gap)' },
      { w: 43, label: '2× 20×40" vertical pair (43" incl. 3" gap)' },
      { w: 50, label: '2× 24×36" diptych (50" incl. 2" gap)' },
      { w: 62, label: '2× 30×30" diptych (62" incl. 2" gap)' },
      { w: 74, label: '2× 36×36" diptych (74" incl. 2" gap)' },
      { w: 76, label: '3× 24×36" triptych (76" incl. 2" gaps)' },
      { w: 94, label: '3× 30×30" triptych (94" incl. 2" gaps)' },
      { w: 112, label: '3× 36×36" triptych (112" incl. 2" gaps)' },
    ];

    let unit = "in";
    let canonicalWidthIn = Number(widthInput?.value) || 84;
    let lastSummary = "";

    function parseInputWidthIn(rawStr, activeUnit) {
      const trimmed = String(rawStr ?? "").trim();
      if (!trimmed) return NaN;
      const num = Number(trimmed);
      if (!Number.isFinite(num)) return NaN;
      if (activeUnit === "cm") {
        if (num < MIN_CM || num > MAX_CM) return NaN;
        return Math.min(MAX_IN, Math.max(MIN_IN, num / 2.54));
      }
      if (num < MIN_IN || num > MAX_IN) return NaN;
      return num;
    }

    function recommendSizes(minIn, maxIn, isCorridor) {
      const pool = isCorridor
        ? SINGLE_FORMATS.filter((f) => f.tall && f.w >= minIn && f.w <= maxIn)
        : SINGLE_FORMATS.filter((f) => f.w >= minIn && f.w <= maxIn);
      const picked = [];
      const seen = new Set();
      // Prefer standard catalog formats first inside [minIn, maxIn], widest fit first
      const ranked = [...pool].sort((a, b) => Number(b.standard) - Number(a.standard) || b.w - a.w);
      for (const f of ranked) {
        if (!seen.has(f.label)) {
          seen.add(f.label);
          picked.push(f.label);
        }
        if (picked.length >= 3) break;
      }
      if (!isCorridor) {
        const multis = MULTI_FORMATS.filter((m) => m.w >= minIn && m.w <= maxIn).sort((a, b) => b.w - a.w);
        if (multis.length > 0) {
          picked.push(multis[0].label);
        }
      }
      if (picked.length === 0) {
        return `Custom hand-composed canvas or multi-panel set (${minIn}–${maxIn}" / ${inchToCm(minIn)}–${inchToCm(maxIn)} cm wide)`;
      }
      return picked.join(" · ");
    }

    function setInvalidState() {
      lastSummary = "";
      if (rangeInEl) rangeInEl.textContent = "—";
      if (rangeCmEl) rangeCmEl.textContent = `Enter ${MIN_IN}–${MAX_IN} in (${MIN_CM}–${MAX_CM} cm)`;
      if (hangEl) hangEl.textContent = "Enter a valid wall or furniture width to calculate 60%–75% proportions.";
      if (matchEl) matchEl.textContent = "Awaiting valid width input";
      if (toFormBtn) toFormBtn.disabled = true;
      if (toWaEl) toWaEl.href = buildWhatsAppUrl(FALLBACK_WA_MSG);
    }

    function renderFromCanonical() {
      if (!Number.isFinite(canonicalWidthIn) || canonicalWidthIn < MIN_IN || canonicalWidthIn > MAX_IN) {
        setInvalidState();
        return;
      }
      const widthIn = canonicalWidthIn;
      const widthInRounded = Math.round(widthIn);
      const widthCm = Math.round(widthIn * 2.54);
      const minIn = Math.round(widthIn * 0.6);
      const maxIn = Math.round(widthIn * 0.75);
      const minCm = Math.round(widthIn * 2.54 * 0.6);
      const maxCm = Math.round(widthIn * 2.54 * 0.75);

      const selectedOpt = spaceSelect?.options[spaceSelect.selectedIndex];
      const hangText =
        selectedOpt?.getAttribute("data-hang") ||
        "Keep total artwork span within 60%–75% of furniture or wall width.";
      const isCorridor = spaceSelect?.value === "corridor54";
      const matched = recommendSizes(minIn, maxIn, isCorridor);

      if (rangeInEl) rangeInEl.textContent = `${minIn} – ${maxIn} in`;
      if (rangeCmEl) rangeCmEl.textContent = `${minCm} – ${maxCm} cm`;
      if (hangEl) hangEl.textContent = hangText;
      if (matchEl) matchEl.textContent = matched;
      if (toFormBtn) toFormBtn.disabled = false;

      const spaceLabel = selectedOpt ? selectedOpt.textContent.trim() : "Custom Wall";
      lastSummary = `Wall/Furniture Width: ${widthInRounded} in (${widthCm} cm) [${spaceLabel}] -> 60%–75% Target Art Width: ${minIn}–${maxIn} in (${minCm}–${maxCm} cm) | Suggested Studio Formats: ${matched}`;

      if (toWaEl) {
        const waMsg = `Hi Jayce, sizing brief from impastocanvas.com Sizing Calculator: ${lastSummary}. Please share private FOB pricing and carton packing options.`;
        toWaEl.href = buildWhatsAppUrl(waMsg);
      }
    }

    function syncUnitInputBounds() {
      if (!widthInput) return;
      widthInput.min = String(unit === "cm" ? MIN_CM : MIN_IN);
      widthInput.max = String(unit === "cm" ? MAX_CM : MAX_IN);
    }

    spaceSelect?.addEventListener("change", () => {
      const opt = spaceSelect.options[spaceSelect.selectedIndex];
      const presetIn = Number(opt?.getAttribute("data-width-in"));
      if (presetIn && widthInput) {
        canonicalWidthIn = presetIn;
        widthInput.value = String(unit === "cm" ? Math.round(presetIn * 2.54) : presetIn);
      }
      renderFromCanonical();
      trackEvent("sizing_calc_preset", { preset: spaceSelect.value, unit });
    });

    widthInput?.addEventListener("input", () => {
      if (spaceSelect) spaceSelect.value = "custom";
      canonicalWidthIn = parseInputWidthIn(widthInput.value, unit);
      renderFromCanonical();
    });

    unitBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextUnit = btn.getAttribute("data-calc-unit");
        if (!nextUnit || nextUnit === unit) return;
        unit = nextUnit;
        syncUnitInputBounds();
        if (widthInput) {
          if (Number.isFinite(canonicalWidthIn)) {
            widthInput.value = String(unit === "cm" ? Math.round(canonicalWidthIn * 2.54) : Math.round(canonicalWidthIn));
          } else {
            canonicalWidthIn = parseInputWidthIn(widthInput.value, unit);
          }
        }
        unitBtns.forEach((b) => {
          const active = b.getAttribute("data-calc-unit") === unit;
          b.classList.toggle("active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        });
        renderFromCanonical();
      });
    });

    toFormBtn?.addEventListener("click", () => {
      if (!lastSummary) return;
      const fMsg = document.getElementById("f-message");
      const calcRes = upsertManagedBriefLine(fMsg, "[Sizing Calculator] ", lastSummary);
      if (!calcRes.ok && calcRes.reason === "overflow") {
        showStatus(
          "error",
          "Your existing inquiry note is near the 2,500-character limit, so we kept your text untouched. Trim it slightly to auto-insert the sizing summary, or paste it manually."
        );
      }
      trackEvent("sizing_calc_apply", { unit });
      document.getElementById("inquiry")?.scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => document.getElementById("f-name")?.focus(), 450);
    });

    syncUnitInputBounds();
    renderFromCanonical();
  }

  // Immediate synchronous hydration from localStorage BEFORE catalog.json finishes (zero race condition)
  refreshFromStorage();
  hydrateDetailFromSpecIfPresent();
  syncSpecUI();
  applyArchiveFilter();
  initQuickBrief();
  initWallSizingCalculator();

  // Schedule non-critical catalog hydration & GA4 cleanly after first paint
  function scheduleIdleWork() {
    initAnalyticsAndConsent();
    ensureCatalogLoaded();
  }

  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(scheduleIdleWork, { timeout: 2500 });
  } else {
    window.addEventListener("load", () => setTimeout(scheduleIdleWork, 300), { once: true });
  }
})();
