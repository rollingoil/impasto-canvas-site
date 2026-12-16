(() => {
  const WHATSAPP_NUMBER = "8613652667352";
  const TURNSTILE_SITEKEY = "0x4AAAAAAGyc4NYDfTjtm958";
  const TURNSTILE_ACTION = "trade_inquiry";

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

  // Proportional scale ladders per artwork shape so switching sizes scales cleanly with zero crop/distortion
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

  function getArtworkRatioGroup(item) {
    if (!item || !item.width || !item.height) return "portrait";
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

  const ROOM_SCENES = {
    living: {
      id: "living",
      label: "Living Room",
      image: "/images/rooms/room-living.webp",
      alt: "Sunlit European living room with 86-inch linen sofa, travertine coffee table, brass floor lamp, and potted olive tree",
      refLabel: 'Sofa Ref: 86" (218 cm)',
      refInches: 86,
      refWidthFrac: 0.58,
      centerX: 0.50,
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
      centerX: 0.50,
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
      centerX: 0.50,
      ceilingFrac: 0.075,
      furnitureTopFrac: 0.54,
      eyeCenterFrac: 0.305,
      defaultGapIn: 8.5,
      maxBottomFrac: 0.505,
    },
  };

  let artworks = [];
  let activeFilter = "all";
  let currentExhibitSku = null;
  let exhibitMode = "loupe"; // "loupe" | "room"
  let sizeListMode = "matched"; // "matched" | "all14"
  let chosenSizeKey = "24x36";
  let chosenMount = "gallery-wrap";
  let chosenMountLabel = "Gallery Wrap (Standard)";
  let chosenRoom = "living";
  let chosenLight = "daylight";

  // Map<sku, { sku, name, image, size, mountLabel }>
  const specMap = new Map();

  let turnstileWidgetId = null;
  let turnstileToken = "";

  const headerEl = document.getElementById("site-header");
  const heroBgEl = document.getElementById("hero-parallax");
  const gridEl = document.getElementById("archive-grid");
  const sizeMatrixEl = document.getElementById("size-matrix");
  const filterBtns = document.querySelectorAll(".tab-btn");

  // Header & Drawer
  const openDrawerBtn = document.getElementById("open-drawer-btn");
  const headerSpecCount = document.getElementById("header-spec-count");
  const drawerBackdrop = document.getElementById("drawer-backdrop");
  const specDrawer = document.getElementById("spec-drawer");
  const closeDrawerBtn = document.getElementById("close-drawer-btn");
  const drawerBody = document.getElementById("drawer-body");
  const drawerToFormBtn = document.getElementById("drawer-to-form");
  const drawerToWaLink = document.getElementById("drawer-to-wa");

  // Exhibit Overlay
  const exhibitEl = document.getElementById("exhibit-overlay");
  const exhibitSkuEl = document.getElementById("exhibit-sku");
  const exhibitSeriesEl = document.getElementById("exhibit-series");
  const exhibitTitleEl = document.getElementById("exhibit-title");
  const exhibitNoteEl = document.getElementById("exhibit-note");
  const exhibitImgEl = document.getElementById("exhibit-img");
  const roomImgEl = document.getElementById("room-img");
  const modeLoupeBtn = document.getElementById("mode-loupe-btn");
  const modeRoomBtn = document.getElementById("mode-room-btn");
  const loupeWrap = document.getElementById("loupe-wrap");
  const loupeHint = document.getElementById("loupe-hint");
  const loupeLens = document.getElementById("loupe-lens");
  const roomStage = document.getElementById("room-stage");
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

  // Craft Stage
  const craftFrame = document.getElementById("craft-canvas-frame");
  const craftImg = document.getElementById("craft-img");
  const craftStageLabel = document.getElementById("craft-stage-label");
  const craftCaption = document.getElementById("craft-caption");
  const rakingSlider = document.getElementById("raking-slider");
  const rakingControl = document.getElementById("raking-control");

  // Inquiry Form
  const formEl = document.getElementById("trade-inquiry-form");
  const skuInput = document.getElementById("f-skus");
  const submitBtn = document.getElementById("submit-btn");
  const statusEl = document.getElementById("form-status");

  function escapeHtml(str) {
    return String(str)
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

  // Subtle Scroll Parallax + Sticky Header
  let scrollTicking = false;
  window.addEventListener("scroll", () => {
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
  }, { passive: true });

  // Scroll Reveal Observer (generous margin + instant catchup on jumps)
  function revealVisibleNow() {
    const vh = window.innerHeight || 900;
    document.querySelectorAll(".reveal:not(.in-view)").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < vh + 140) {
        el.classList.add("in-view");
      }
    });
  }

  const revealObs = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("in-view");
        revealObs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.01, rootMargin: "140px 0px 140px 0px" });

  document.querySelectorAll(".reveal").forEach((el) => revealObs.observe(el));
  window.addEventListener("scroll", revealVisibleNow, { passive: true });
  window.addEventListener("hashchange", revealVisibleNow);
  revealVisibleNow();

  // 3D Tilt + Raking Light on Series Plinths
  document.querySelectorAll(".series-plinth").forEach((plinth) => {
    const canvas3d = plinth.querySelector("[data-tilt]");
    if (!canvas3d) return;
    plinth.addEventListener("mousemove", (e) => {
      const rect = plinth.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const rx = (0.5 - py) * 11;
      const ry = (px - 0.5) * 14;
      canvas3d.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateZ(8px)`;
      canvas3d.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      canvas3d.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    });
    plinth.addEventListener("mouseleave", () => {
      canvas3d.style.transform = "rotateX(0deg) rotateY(0deg) translateZ(0)";
    });
  });

  // Render 14-Size Ledger
  function renderSizeMatrix() {
    if (!sizeMatrixEl) return;
    sizeMatrixEl.innerHTML = STANDARD_SIZES.map((s) => `
      <button class="size-cell" type="button" data-preview-size="${s.key}">
        <span class="sz-in">${s.w} &times; ${s.h}&Prime;</span>
        <span class="sz-cm">${inchToCm(s.w)} &times; ${inchToCm(s.h)} cm &rarr;</span>
      </button>
    `).join("");
  }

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

  // Render Exhibit Size Chips (Proportional True-Scale by default, toggleable to All 14 Std Sizes)
  function renderExhibitSizes() {
    if (!exhibitSizesEl) return;
    const item = artworks.find((a) => a.code === currentExhibitSku);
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
          ? "Full artwork scales proportionally — never cropped."
          : "Custom ratios are recomposed by hand by our artists (never cropped).";
    }

    exhibitSizesEl.innerHTML = list.map((s) => `
      <button class="opt-btn ${s.key === chosenSizeKey ? "active" : ""}" type="button" data-size-key="${s.key}">
        ${s.w}&times;${s.h}&Prime;
      </button>
    `).join("");
  }

  // Compute Exact Mathematical Scale Calibrated to Each Real 3:2 Interior Photo
  function updateRoomPreview() {
    if (!roomAnchor || !roomStage || !roomFrame || !roomViewport || !roomSceneFrame) return;
    const item = artworks.find((a) => a.code === currentExhibitSku);
    const sz = findSizeObject(chosenSizeKey, item);
    const scene = ROOM_SCENES[chosenRoom] || ROOM_SCENES.living;

    // Fit exact 3:2 photo frame inside viewport without distortion or cropping
    const vpW = Math.max(280, roomViewport.clientWidth - 4);
    const vpH = Math.max(190, roomViewport.clientHeight - 4);
    const fitW = Math.min(vpW, vpH * 1.5);
    const fitH = fitW / 1.5;
    roomSceneFrame.style.width = `${Math.floor(fitW)}px`;
    roomSceneFrame.style.height = `${Math.floor(fitH)}px`;

    // Update room photograph if switched
    if (roomBgPhoto && !roomBgPhoto.getAttribute("src")?.endsWith(scene.image)) {
      roomBgPhoto.src = scene.image;
      roomBgPhoto.alt = scene.alt;
    }

    // In matched mode, PROPORTIONAL_SIZES already carry the exact true orientation & ratio.
    // In all14 mode, orient rectangular sizes cleanly toward the artwork's aspect (except explicit 60x30 / 16x12).
    let dispW = sz.w;
    let dispH = sz.h;
    if (sizeListMode === "all14" && item) {
      const group = getArtworkRatioGroup(item);
      if ((group === "landscape" || group === "panoramic") && dispH > dispW) {
        [dispW, dispH] = [dispH, dispW];
      } else if ((group === "portrait" || group === "slim-vertical") && dispW > dispH && sz.key !== "60x30" && sz.key !== "16x12") {
        [dispW, dispH] = [dispH, dispW];
      }
    }

    const pxPerInch = (fitW * scene.refWidthFrac) / scene.refInches;
    let artW = dispW * pxPerInch;
    let artH = dispH * pxPerInch;

    // Wall hanging boundaries (leaves space at top for dimension pill & clears ceiling line)
    const minTop = Math.max(fitH * scene.ceilingFrac, 28);
    const maxBottom = fitH * scene.maxBottomFrac;
    const maxAvailH = Math.max(60, maxBottom - minTop);

    if (artH > maxAvailH) {
      const k = maxAvailH / artH;
      artW *= k;
      artH *= k;
    }

    // Place at gallery eye-level while staying cleanly above furniture / console props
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
      roomScaleCaption.textContent = `${scene.refLabel} · Art: ${dispW}×${dispH}" (${inchToCm(dispW)}×${inchToCm(dispH)} cm · ${widthPct}% ref width)`;
    }

    if (item && exhibitWaLink) {
      exhibitWaLink.href = buildWhatsAppUrl(
        `Hi Jayce, I visited impastocanvas.com and would like wholesale pricing & paid sample details for ${item.code} (${item.name}) — Size: ${dispW}x${dispH}", Mounting: ${chosenMountLabel}.`
      );
    }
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
    modeRoomBtn?.classList.toggle("active", isRoom);
    if (loupeWrap) loupeWrap.style.display = isRoom ? "none" : "flex";
    if (loupeHint) loupeHint.style.display = isRoom ? "none" : "block";
    if (loupeLens) loupeLens.style.display = "none";
    roomStage?.classList.toggle("active", isRoom);
    if (isRoom) {
      preloadRoomScenes();
      requestAnimationFrame(updateRoomPreview);
    }
  }

  // 2.6x Impasto Brushstroke Magnifier Loupe
  const LOUPE_ZOOM = 2.6;
  loupeWrap?.addEventListener("mousemove", (e) => {
    if (exhibitMode !== "loupe" || !exhibitImgEl || !loupeLens) return;
    const rect = exhibitImgEl.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
      loupeLens.style.display = "none";
      return;
    }
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const lensSize = 210;
    loupeLens.style.display = "block";
    loupeLens.style.left = `${e.clientX - lensSize / 2}px`;
    loupeLens.style.top = `${e.clientY - lensSize / 2}px`;
    loupeLens.style.backgroundImage = `url("${exhibitImgEl.src}")`;
    loupeLens.style.backgroundSize = `${rect.width * LOUPE_ZOOM}px ${rect.height * LOUPE_ZOOM}px`;
    loupeLens.style.backgroundPosition = `${-(x * LOUPE_ZOOM - lensSize / 2)}px ${-(y * LOUPE_ZOOM - lensSize / 2)}px`;
  });

  loupeWrap?.addEventListener("mouseleave", () => {
    if (loupeLens) loupeLens.style.display = "none";
  });

  function syncSpecUI() {
    const count = specMap.size;
    if (headerSpecCount) headerSpecCount.textContent = String(count);
    openDrawerBtn?.classList.toggle("has-items", count > 0);

    // Sync archive buttons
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

    // Sync exhibit add button
    if (currentExhibitSku && exhibitAddBtn) {
      const inSpec = specMap.has(currentExhibitSku);
      exhibitAddBtn.textContent = inSpec ? "✓ Update in Spec Sheet" : "+ Add to Spec Sheet";
    }

    // Sync form SKU field
    const entries = Array.from(specMap.values());
    if (skuInput) {
      skuInput.value = entries
        .map((e) => `${e.sku} (${e.name} · ${e.size}" · ${e.mountLabel})`)
        .join("; ");
    }

    // Render Drawer Body
    if (drawerBody) {
      if (entries.length === 0) {
        drawerBody.innerHTML = `<div class="drawer-empty">Your Trade Spec Sheet is currently empty.<br /><br />Browse the 24 studio works, preview sizes &amp; mounting, and add pieces here to request a consolidated FOB wholesale quote.</div>`;
      } else {
        drawerBody.innerHTML = entries.map((e) => `
          <div class="spec-item">
            <img src="${escapeHtml(e.image)}" alt="${escapeHtml(e.sku)}" />
            <div>
              <div class="micro" style="color:var(--brass);font-size:9.5px;">${escapeHtml(e.sku)}</div>
              <div class="spec-item-title">${escapeHtml(e.name)}</div>
              <div class="spec-item-sub">${escapeHtml(e.size)}&Prime; &middot; ${escapeHtml(e.mountLabel)}</div>
            </div>
            <button class="spec-remove" type="button" data-remove-spec="${escapeHtml(e.sku)}" aria-label="Remove ${escapeHtml(e.sku)}">&times;</button>
          </div>
        `).join("");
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
  }

  function renderArchive() {
    if (!gridEl) return;
    const filtered = activeFilter === "all"
      ? artworks
      : artworks.filter((a) => a.collection === activeFilter);

    gridEl.innerHTML = filtered.map((item) => {
      const inSpec = specMap.has(item.code);
      return `
        <article class="work-cell ${inSpec ? "in-spec" : ""}" data-sku="${escapeHtml(item.code)}">
          <div class="work-stage" data-open-sku="${escapeHtml(item.code)}" role="button" tabindex="0" aria-label="Inspect ${escapeHtml(item.code)} ${escapeHtml(item.name)}">
            <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.code)} ${escapeHtml(item.name)} — ${escapeHtml(item.note)}" width="${item.width}" height="${item.height}" loading="lazy" decoding="async" />
            <span class="work-hover-tag">Loupe &amp; Room Scale</span>
          </div>
          <div class="work-info">
            <div class="work-meta-row">
              <span class="work-sku">${escapeHtml(item.code)}</span>
              <span>${escapeHtml(item.collectionLabel)}</span>
            </div>
            <h3 class="work-name">${escapeHtml(item.name)}</h3>
            <p class="work-note">${escapeHtml(item.note)}</p>
          </div>
          <div class="work-foot">
            <button class="work-action" type="button" data-open-room-sku="${escapeHtml(item.code)}">View in Room</button>
            <button class="work-action ${inSpec ? "active-spec" : ""}" type="button" data-toggle-spec="${escapeHtml(item.code)}">${inSpec ? "✓ In Spec Sheet" : "+ Spec Sheet"}</button>
          </div>
        </article>
      `;
    }).join("");
  }

  function openExhibit(sku, initialMode = "loupe", presetSize = null) {
    const item = artworks.find((a) => a.code === sku) || artworks[0];
    if (!item || !exhibitEl) return;
    currentExhibitSku = item.code;
    const group = getArtworkRatioGroup(item);
    const matchedList = PROPORTIONAL_SIZES[group] || PROPORTIONAL_SIZES.portrait;

    if (presetSize) {
      const inMatched = matchedList.some((s) => s.key === presetSize);
      sizeListMode = inMatched ? "matched" : "all14";
      chosenSizeKey = presetSize;
    } else {
      sizeListMode = "matched";
      chosenSizeKey = getDefaultSizeForGroup(group);
    }

    exhibitSkuEl.textContent = item.code;
    exhibitSeriesEl.textContent = item.collectionLabel;
    exhibitTitleEl.textContent = item.name;
    exhibitNoteEl.textContent = item.note;
    exhibitImgEl.src = item.image;
    exhibitImgEl.alt = `${item.code} ${item.name} — ${item.note}`;
    roomImgEl.src = item.image;
    roomImgEl.alt = `${item.code} ${item.name}`;

    renderExhibitSizes();
    syncSpecUI();
    exhibitEl.classList.add("open");
    exhibitEl.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    setExhibitMode(initialMode);
    updateRoomPreview();
  }

  function closeExhibit() {
    if (!exhibitEl) return;
    exhibitEl.classList.remove("open");
    exhibitEl.setAttribute("aria-hidden", "true");
    if (loupeLens) loupeLens.style.display = "none";
    document.body.style.overflow = "";
  }

  function stepExhibit(dir) {
    if (!artworks.length || !currentExhibitSku) return;
    const idx = artworks.findIndex((a) => a.code === currentExhibitSku);
    const nextIdx = (idx + dir + artworks.length) % artworks.length;
    openExhibit(artworks[nextIdx].code, exhibitMode);
  }

  function openDrawer() {
    drawerBackdrop?.classList.add("open");
    specDrawer?.classList.add("open");
    specDrawer?.setAttribute("aria-hidden", "false");
  }

  function closeDrawer() {
    drawerBackdrop?.classList.remove("open");
    specDrawer?.classList.remove("open");
    specDrawer?.setAttribute("aria-hidden", "true");
  }

  // Global Delegated Clicks
  document.addEventListener("click", (e) => {
    const filterJump = e.target.closest("[data-filter-jump]");
    if (filterJump) {
      e.stopPropagation();
      const targetFilter = filterJump.dataset.filterJump;
      activeFilter = targetFilter;
      filterBtns.forEach((b) => b.classList.toggle("active", b.dataset.filter === targetFilter));
      renderArchive();
      document.getElementById("archive")?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    const previewSize = e.target.closest("[data-preview-size]");
    if (previewSize) {
      const szKey = previewSize.dataset.previewSize;
      openExhibit(getPreviewSkuForStandardSize(szKey), "room", szKey);
      return;
    }

    const toggleBtn = e.target.closest("[data-toggle-spec]");
    if (toggleBtn) {
      e.stopPropagation();
      const code = toggleBtn.dataset.toggleSpec;
      if (specMap.has(code)) {
        specMap.delete(code);
      } else {
        const item = artworks.find((a) => a.code === code);
        if (item) {
          specMap.set(code, {
            sku: item.code,
            name: item.name,
            image: item.image,
            size: getDefaultSizeForGroup(getArtworkRatioGroup(item)),
            mountLabel: "Gallery Wrap (Standard)",
          });
        }
      }
      syncSpecUI();
      return;
    }

    const removeBtn = e.target.closest("[data-remove-spec]");
    if (removeBtn) {
      specMap.delete(removeBtn.dataset.removeSpec);
      syncSpecUI();
      return;
    }

    const sizeBtn = e.target.closest("[data-size-key]");
    if (sizeBtn) {
      chosenSizeKey = sizeBtn.dataset.sizeKey;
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
      document.querySelectorAll("[data-room-scene]").forEach((b) =>
        b.classList.toggle("active", b.dataset.roomScene === chosenRoom)
      );
      if (exhibitMode !== "room") setExhibitMode("room");
      else updateRoomPreview();
      return;
    }

    const lightBtn = e.target.closest("[data-room-light]");
    if (lightBtn) {
      chosenLight = lightBtn.dataset.roomLight;
      document.querySelectorAll("[data-room-light]").forEach((b) =>
        b.classList.toggle("active", b.dataset.roomLight === chosenLight)
      );
      if (exhibitMode !== "room") setExhibitMode("room");
      else updateRoomPreview();
      return;
    }

    const openRoomTrigger = e.target.closest("[data-open-room-sku]");
    if (openRoomTrigger) {
      openExhibit(openRoomTrigger.dataset.openRoomSku, "room");
      return;
    }

    const openTrigger = e.target.closest("[data-open-sku]");
    if (openTrigger) {
      openExhibit(openTrigger.dataset.openSku, "loupe");
    }
  });

  // Exhibit controls
  modeLoupeBtn?.addEventListener("click", () => setExhibitMode("loupe"));
  modeRoomBtn?.addEventListener("click", () => setExhibitMode("room"));
  sizeModeToggleBtn?.addEventListener("click", () => {
    const item = artworks.find((a) => a.code === currentExhibitSku);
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
    const item = artworks.find((a) => a.code === currentExhibitSku);
    if (!item) return;
    specMap.set(item.code, {
      sku: item.code,
      name: item.name,
      image: item.image,
      size: chosenSizeKey,
      mountLabel: chosenMountLabel,
    });
    syncSpecUI();
    exhibitAddBtn.textContent = "✓ Saved to Spec Sheet";
    setTimeout(() => {
      if (exhibitAddBtn) exhibitAddBtn.textContent = "✓ Update in Spec Sheet";
    }, 1100);
  });

  // Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if (exhibitEl?.classList.contains("open")) {
      if (e.key === "Escape") closeExhibit();
      else if (e.key === "ArrowRight") stepExhibit(1);
      else if (e.key === "ArrowLeft") stepExhibit(-1);
    } else if (specDrawer?.classList.contains("open") && e.key === "Escape") {
      closeDrawer();
    }
  });

  window.addEventListener("resize", () => {
    if (exhibitEl?.classList.contains("open") && exhibitMode === "room") {
      updateRoomPreview();
    }
  });

  // Drawer controls
  openDrawerBtn?.addEventListener("click", openDrawer);
  closeDrawerBtn?.addEventListener("click", closeDrawer);
  drawerBackdrop?.addEventListener("click", closeDrawer);
  drawerToFormBtn?.addEventListener("click", () => {
    closeDrawer();
    document.getElementById("inquiry")?.scrollIntoView({ behavior: "smooth" });
  });

  // Archive filter tabs
  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeFilter = btn.dataset.filter;
      renderArchive();
    });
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
      document.querySelectorAll("[data-craft-step]").forEach((b) => b.classList.toggle("active", b === btn));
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

  // Explicit Cloudflare Turnstile Lifecycle
  window.onTurnstileLoad = function onTurnstileLoad() {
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
  };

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
    statusEl.className = "form-status";

    if (!formEl.reportValidity()) return;

    const tokenInput = formEl.querySelector('input[name="cf-turnstile-response"]');
    const token = turnstileToken || (tokenInput ? tokenInput.value.trim() : "");
    if (!token) {
      showStatus("error", "Please complete the Cloudflare verification check above before submitting.");
      return;
    }

    const payload = {
      name: document.getElementById("f-name").value.trim(),
      email: document.getElementById("f-email").value.trim(),
      company: document.getElementById("f-company").value.trim(),
      buyerType: document.getElementById("f-type").value.trim(),
      country: document.getElementById("f-country").value.trim(),
      quantity: document.getElementById("f-qty").value.trim(),
      mounting: document.getElementById("f-mounting").value.trim(),
      skus: document.getElementById("f-skus").value.trim(),
      message: document.getElementById("f-message").value.trim(),
      website_hp: document.getElementById("f-hp").value,
      "cf-turnstile-response": token,
      sourceUrl: window.location.href,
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
        showStatus("success", "Inquiry received. Jayce will reply directly to your work email with our private FOB price sheet and studio schedule.");
        formEl.reset();
        specMap.clear();
        syncSpecUI();
      }
    } catch (_) {
      showStatus("error", "Network error while sending inquiry. Please retry or message us on WhatsApp (+86 13652667352).");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Send Trade Inquiry";
      resetTurnstile();
    }
  });

  // Boot
  renderSizeMatrix();
  syncSpecUI();

  fetch("/catalog.json?v=2")
    .then((r) => r.json())
    .then((data) => {
      artworks = Array.isArray(data.products) ? data.products : [];
      renderArchive();
      syncSpecUI();
    })
    .catch(() => {
      if (gridEl) {
        gridEl.innerHTML = `<p style="padding:28px;color:var(--ink-soft);">Catalog preview temporarily unavailable. Please use the Trade Desk form below or WhatsApp to request the full lookbook.</p>`;
      }
    });
})();
