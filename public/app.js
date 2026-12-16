(() => {
  const WHATSAPP_NUMBER = "8613652667352";
  const TURNSTILE_SITEKEY = "0x4AAAAAAGyc4NYDfTjtm958";
  const TURNSTILE_ACTION = "trade_inquiry";

  let artworks = [];
  let activeFilter = "all";
  let activeModalSku = null;
  const selectedSkus = new Set();

  let turnstileWidgetId = null;
  let turnstileToken = "";

  const gridEl = document.getElementById("catalog-grid");
  const filterBtns = document.querySelectorAll(".filter-pill");
  const skuInput = document.getElementById("f-skus");
  const trayEl = document.getElementById("selection-tray");
  const traySummaryEl = document.getElementById("tray-summary");
  const trayInquireBtn = document.getElementById("tray-inquire");
  const trayWaBtn = document.getElementById("tray-wa");
  const trayClearBtn = document.getElementById("tray-clear");

  const modalEl = document.getElementById("artwork-modal");
  const modalCloseBtn = document.getElementById("modal-close");
  const modalImg = document.getElementById("modal-img");
  const modalSeries = document.getElementById("modal-series");
  const modalTitle = document.getElementById("modal-title");
  const modalNote = document.getElementById("modal-note");
  const modalSku = document.getElementById("modal-sku");
  const modalSelectBtn = document.getElementById("modal-select-btn");
  const modalWaBtn = document.getElementById("modal-wa-btn");
  const modalGotoFormBtn = document.getElementById("modal-goto-form");

  const formEl = document.getElementById("trade-inquiry-form");
  const submitBtn = document.getElementById("submit-btn");
  const statusEl = document.getElementById("form-status");

  function buildWhatsAppUrl(text) {
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
  }

  function syncSelectedUI() {
    const list = Array.from(selectedSkus);
    if (skuInput) {
      skuInput.value = list
        .map((code) => {
          const item = artworks.find((a) => a.code === code);
          return item ? `${item.code} (${item.name})` : code;
        })
        .join(", ");
    }

    document.querySelectorAll(".art-card").forEach((card) => {
      const code = card.dataset.sku;
      const isSel = selectedSkus.has(code);
      card.classList.toggle("selected", isSel);
      const btn = card.querySelector(".btn-select");
      if (btn) {
        btn.classList.toggle("is-selected", isSel);
        btn.textContent = isSel ? "✓ Selected" : "+ Add to Quote";
      }
    });

    if (activeModalSku && modalSelectBtn) {
      const isSel = selectedSkus.has(activeModalSku);
      modalSelectBtn.textContent = isSel ? "✓ Added to Trade Inquiry" : "+ Add to Trade Inquiry";
      modalSelectBtn.classList.toggle("btn-accent", isSel);
      modalSelectBtn.classList.toggle("btn-primary", !isSel);
    }

    if (trayEl) {
      trayEl.classList.toggle("visible", list.length > 0);
      if (list.length > 0) {
        const preview = list.slice(0, 3).join(", ") + (list.length > 3 ? ` +${list.length - 3} more` : "");
        traySummaryEl.innerHTML = `<strong>${list.length}</strong> selected · ${escapeHtml(preview)}`;
        trayWaBtn.href = buildWhatsAppUrl(
          `Hi Jayce, I visited impastocanvas.com and would like wholesale pricing & sample details for these artworks: ${list.join(", ")}.`
        );
      }
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function toggleSku(code) {
    if (selectedSkus.has(code)) {
      selectedSkus.delete(code);
    } else {
      selectedSkus.add(code);
    }
    syncSelectedUI();
  }

  function renderCatalog() {
    if (!gridEl) return;
    const filtered = activeFilter === "all"
      ? artworks
      : artworks.filter((a) => a.collection === activeFilter);

    gridEl.innerHTML = filtered
      .map((item) => {
        const isSel = selectedSkus.has(item.code);
        return `
          <article class="art-card ${isSel ? "selected" : ""}" data-sku="${escapeHtml(item.code)}">
            <div class="art-mat" data-open-sku="${escapeHtml(item.code)}" role="button" tabindex="0" aria-label="Inspect ${escapeHtml(item.code)} ${escapeHtml(item.name)}">
              <span class="sku-tag">${escapeHtml(item.code)}</span>
              <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.code)} ${escapeHtml(item.name)} — ${escapeHtml(item.note)}" width="${item.width}" height="${item.height}" loading="lazy" decoding="async" />
              <span class="zoom-hint">Inspect Texture</span>
            </div>
            <div class="art-body">
              <div class="art-meta-top">
                <span>${escapeHtml(item.collectionLabel)}</span>
                <span>Framed · Ready to Hang</span>
              </div>
              <h3 class="art-title">${escapeHtml(item.name)}</h3>
              <p class="art-note">${escapeHtml(item.note)}</p>
              <div class="art-actions">
                <button class="btn btn-outline btn-sm" type="button" data-open-sku="${escapeHtml(item.code)}">View Details</button>
                <button class="btn btn-outline btn-sm btn-select ${isSel ? "is-selected" : ""}" type="button" data-select-sku="${escapeHtml(item.code)}">${isSel ? "✓ Selected" : "+ Add to Quote"}</button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function openModal(code) {
    const item = artworks.find((a) => a.code === code);
    if (!item || !modalEl) return;
    activeModalSku = item.code;
    modalImg.src = item.image;
    modalImg.alt = `${item.code} ${item.name} — ${item.note}`;
    modalSeries.textContent = item.collectionLabel;
    modalTitle.textContent = item.name;
    modalNote.textContent = item.note;
    modalSku.textContent = item.code;
    modalWaBtn.href = buildWhatsAppUrl(
      `Hi Jayce, I found Impasto Canvas via impastocanvas.com and would like wholesale pricing & sample info for ${item.code} (${item.name}).`
    );
    syncSelectedUI();
    modalEl.classList.add("open");
    modalEl.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeModal() {
    if (!modalEl) return;
    modalEl.classList.remove("open");
    modalEl.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    activeModalSku = null;
  }

  // Event delegation for gallery & hero cards
  document.addEventListener("click", (e) => {
    const selBtn = e.target.closest("[data-select-sku]");
    if (selBtn) {
      e.stopPropagation();
      toggleSku(selBtn.dataset.selectSku);
      return;
    }
    const openTrigger = e.target.closest("[data-open-sku]");
    if (openTrigger) {
      openModal(openTrigger.dataset.openSku);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalEl?.classList.contains("open")) {
      closeModal();
    }
    if ((e.key === "Enter" || e.key === " ") && document.activeElement?.dataset?.openSku) {
      e.preventDefault();
      openModal(document.activeElement.dataset.openSku);
    }
  });

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeFilter = btn.dataset.filter;
      renderCatalog();
    });
  });

  modalCloseBtn?.addEventListener("click", closeModal);
  modalEl?.addEventListener("click", (e) => {
    if (e.target === modalEl) closeModal();
  });

  modalSelectBtn?.addEventListener("click", () => {
    if (activeModalSku) toggleSku(activeModalSku);
  });

  modalGotoFormBtn?.addEventListener("click", () => {
    if (activeModalSku && !selectedSkus.has(activeModalSku)) {
      selectedSkus.add(activeModalSku);
      syncSelectedUI();
    }
    closeModal();
    document.getElementById("inquiry")?.scrollIntoView({ behavior: "smooth" });
  });

  trayInquireBtn?.addEventListener("click", () => {
    document.getElementById("inquiry")?.scrollIntoView({ behavior: "smooth" });
  });

  trayClearBtn?.addEventListener("click", () => {
    selectedSkus.clear();
    syncSelectedUI();
  });

  // Explicit Cloudflare Turnstile lifecycle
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

    if (!formEl.reportValidity()) {
      return;
    }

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
        showStatus("error", data.error || "Unable to send inquiry right now. Please try again or reach us directly on WhatsApp.");
      } else {
        showStatus("success", "Thank you — your trade inquiry has been received. Jayce will reply to your work email within 1 business day with our confidential FOB price sheet.");
        formEl.reset();
        selectedSkus.clear();
        syncSelectedUI();
      }
    } catch (_) {
      showStatus("error", "Network error while sending your inquiry. Please retry or message us directly on WhatsApp (+86 13652667352).");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Send Trade Inquiry";
      resetTurnstile();
    }
  });

  // Load 24 curated artworks
  fetch("/catalog.json")
    .then((r) => r.json())
    .then((data) => {
      artworks = Array.isArray(data.products) ? data.products : [];
      renderCatalog();
    })
    .catch(() => {
      if (gridEl) {
        gridEl.innerHTML = `<p style="color:var(--ink-soft);">Catalog preview is temporarily unavailable. Please request our PDF lookbook via the form below or WhatsApp.</p>`;
      }
    });
})();
