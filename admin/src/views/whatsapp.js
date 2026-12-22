import {
  icon, esc, formatDateFull, normalizeIndoPhone,
  buildWhatsAppMessage, copyTextToClipboard
} from "../utils.js";
import {
  bindLiveErrorClear, clearFieldError, setFieldError, applyValidationErrors,
  sanitizePlainInput, validateMeaningfulText, validateOptionalIndoPhone
} from "../validation.js";
import {
  getGowaConfig, isGowaReady, getWaProviderLabel,
  normalizeGowaTarget, sendGowaText
} from "../gowa.js";

export function createWhatsAppView(ctx) {
  const { store, state, dom, DEFAULT_CREST_SVG } = ctx;
  const navigate = (...a) => ctx.navigate(...a);
  const preserveScroll = (...a) => (ctx.preserveScroll ? ctx.preserveScroll(...a) : a[0]?.());
  const requestLeaveForm = (...a) => ctx.requestLeaveForm(...a);
  const setInlineNotice = (...a) => ctx.setInlineNotice(...a);
  const flashButtonLabel = (...a) => ctx.flashButtonLabel(...a);
  const openNewsComposer = (...a) => ctx.openNewsComposer(...a);
  const handleMoveItemStage = (...a) => ctx.handleMoveItemStage(...a);
  const copyPublicArticleLink = (...a) => ctx.copyPublicArticleLink(...a);
  const openOrgSettingsPage = (...a) => ctx.openOrgSettingsPage(...a);

  function openWhatsAppPage(id) {
    const item = store.getById(id);
    if (!item || item.status !== "Terjadwal") return;
    state.wa = {
      itemId: id,
      returnView: state.view && state.view !== "wa" ? state.view : "jadwal"
    };
    navigate("wa");
  }

  function renderWhatsAppPageView() {
    const item = state.wa.itemId ? store.getById(state.wa.itemId) : null;
    if (!item || item.status !== "Terjadwal") {
      navigate(state.wa.returnView || "jadwal");
      return;
    }

    const generatedText = buildWhatsAppMessage(item);
    const matchedPeliput = store.findPeliputByName(item.pic);
    const prefillPhone = matchedPeliput?.noWa || "";
    const gowaCfg = getGowaConfig();
    const gowaReady = isGowaReady(gowaCfg);
    const providerName = getWaProviderLabel(gowaCfg);
    const canSendBoth = Boolean(gowaReady && prefillPhone && gowaCfg.defaultGroupJid);

    dom.main.innerHTML = `
      <div class="max-w-2xl mx-auto space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <button type="button" id="wa-page-back" class="btn-secondary text-xs py-1.5 px-3 min-h-[36px] shrink-0">
              ${icon("arrowLeft", "w-4 h-4")}
              <span>Kembali</span>
            </button>
            <div class="min-w-0">
              <h1 class="text-xl font-semibold tracking-tight text-slate-900 truncate">Info Penugasan WhatsApp</h1>
            </div>
          </div>
          <span data-tip="${gowaReady ? `Pesan dikirim otomatis melalui ${providerName} ke chat pribadi peliput dan/atau grup WA.` : "Otomatisasi WA belum aktif. Anda bisa mengaktifkan Fonnte (tanpa server) di Pengaturan atau kirim manual lewat wa.me."}" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold border ${gowaReady ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-slate-100 border-slate-300 text-slate-600"}">
            <span class="w-1.5 h-1.5 rounded-full ${gowaReady ? "bg-emerald-600" : "bg-slate-400"}"></span>
            ${gowaReady ? `${esc(providerName)} Otomatis Aktif` : "Mode Manual (wa.me)"}
          </span>
        </div>

        <form id="wa-dispatch-form" novalidate class="bg-white border border-slate-300 rounded-lg shadow-panel overflow-hidden">
          <div class="px-5 sm:px-6 py-4 bg-slate-50 border-b border-slate-200">
            <div class="text-sm font-bold text-slate-900">${esc(item.judul)}</div>
            <div class="text-xs text-slate-600 mt-0.5 tabular-nums">${esc(formatDateFull(item.tanggal))} · ${esc(item.waktu)} WIB · ${esc(item.lokasi)}</div>
          </div>

          <div class="p-5 sm:p-6 space-y-4">
            <div id="wa-gowa-status" class="hidden rounded-md border px-3.5 py-2.5 text-xs font-medium" role="status"></div>

            ${prefillPhone || gowaCfg.defaultGroupJid ? `
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[11px] font-semibold text-slate-500">Tujuan cepat:</span>
                ${prefillPhone ? `<button type="button" data-wa-quick-target="${esc(prefillPhone)}" class="pill-chip text-xs">Pribadi: ${esc(item.pic)}</button>` : ""}
                ${gowaCfg.defaultGroupJid ? `<button type="button" data-wa-quick-target="${esc(gowaCfg.defaultGroupJid)}" class="pill-chip text-xs">Grup WA: ${esc(gowaCfg.defaultGroupName || gowaCfg.defaultGroupJid)}</button>` : ""}
              </div>
            ` : ""}

            <div data-field-group>
              <label for="wa-phone-input" class="field-label">Nomor WhatsApp Peliput atau ID Grup Tujuan</label>
              <input
                id="wa-phone-input"
                type="text"
                maxlength="80"
                value="${esc(prefillPhone || gowaCfg.defaultGroupJid || "")}"
                class="field-input tabular-nums"
                placeholder="081234567890 atau 120363...@g.us"
              />
            </div>

            <div data-field-group>
              <label for="wa-message-textarea" class="field-label">Pesan Penugasan <span class="text-red-600">*</span></label>
              <textarea id="wa-message-textarea" rows="12" maxlength="4000" class="field-input font-mono text-xs leading-relaxed bg-slate-50">${esc(generatedText)}</textarea>
            </div>
          </div>

          <div class="px-5 sm:px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2.5">
            <div class="flex items-center gap-2">
              <button type="button" id="wa-page-cancel" class="btn-secondary text-xs">Kembali</button>
              ${!gowaReady ? `<button type="button" id="wa-open-gowa-cfg" class="btn-ghost text-xs text-parliament-900">Atur Fonnte / WA Otomatis &rarr;</button>` : ""}
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" id="wa-copy-btn" class="btn-secondary text-xs">
                ${icon("copy", "w-4 h-4")}
                <span>Salin Teks</span>
              </button>
              <a id="wa-open-link" href="#" target="_blank" rel="noopener noreferrer" class="btn-secondary text-xs text-emerald-800 border-emerald-300 hover:bg-emerald-50">
                ${icon("externalLink", "w-3.5 h-3.5")}
                <span>Buka WA Manual</span>
              </a>
              ${gowaReady ? `
                <button type="button" id="wa-gowa-send-btn" class="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[38px] rounded-md text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors shadow-control">
                  ${icon("send", "w-4 h-4")}
                  <span>Kirim (${esc(providerName)})</span>
                </button>
              ` : ""}
              ${canSendBoth ? `
                <button type="button" id="wa-send-both-btn" class="inline-flex items-center justify-center gap-2 px-3.5 py-2 min-h-[38px] rounded-md text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 transition-colors shadow-control">
                  ${icon("send", "w-4 h-4")}
                  <span>Kirim Pribadi + Grup</span>
                </button>
              ` : ""}
            </div>
          </div>
        </form>
      </div>
    `;

    const goBack = () => navigate(state.wa.returnView || "jadwal");
    dom.main.querySelector("#wa-page-back")?.addEventListener("click", goBack);
    dom.main.querySelector("#wa-page-cancel")?.addEventListener("click", goBack);
    dom.main.querySelector("#wa-open-gowa-cfg")?.addEventListener("click", () => openOrgSettingsPage());

    const waForm = dom.main.querySelector("#wa-dispatch-form");
    const phoneInput = dom.main.querySelector("#wa-phone-input");
    const msgTextarea = dom.main.querySelector("#wa-message-textarea");
    const openLink = dom.main.querySelector("#wa-open-link");
    const copyBtn = dom.main.querySelector("#wa-copy-btn");
    const gowaSendBtn = dom.main.querySelector("#wa-gowa-send-btn");
    const gowaStatusEl = dom.main.querySelector("#wa-gowa-status");
    bindLiveErrorClear(waForm);

    const setWaStatus = (msg, tone = "info") => {
      if (!gowaStatusEl) return;
      if (!msg) {
        gowaStatusEl.classList.add("hidden");
        gowaStatusEl.textContent = "";
        return;
      }
      const cls = tone === "error"
        ? "bg-red-50 border-red-300 text-red-900"
        : tone === "success"
          ? "bg-emerald-50 border-emerald-200 text-emerald-900"
          : "bg-amber-50 border-amber-300 text-amber-900";
      gowaStatusEl.className = `rounded-md border px-3.5 py-2.5 text-xs font-medium ${cls}`;
      gowaStatusEl.textContent = msg;
    };

    dom.main.querySelectorAll("[data-wa-quick-target]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (phoneInput) {
          phoneInput.value = btn.getAttribute("data-wa-quick-target") || "";
          clearFieldError(phoneInput);
          syncWaHref();
        }
      });
    });

    const syncWaHref = () => {
      const raw = String(phoneInput.value || "").trim();
      const isGroup = /@g\.us$/i.test(raw);
      const phone = isGroup ? "" : normalizeIndoPhone(raw);
      const text = encodeURIComponent(msgTextarea.value);
      openLink.href = phone
        ? `https://wa.me/${phone}?text=${text}`
        : `https://wa.me/?text=${text}`;
    };

    const validateWaInputs = ({ forGowa = false } = {}) => {
      const phoneVal = sanitizePlainInput(phoneInput.value);
      const msgVal = sanitizePlainInput(msgTextarea.value);
      const isJid = /@(g\.us|s\.whatsapp\.net)$/i.test(phoneVal);
      let phoneErr = "";
      if (forGowa) {
        if (!phoneVal) phoneErr = "Masukkan nomor WhatsApp atau JID grup (@g.us) tujuan.";
        else if (!normalizeGowaTarget(phoneVal)) phoneErr = "Format nomor WhatsApp atau JID grup tidak valid.";
      } else if (!isJid) {
        phoneErr = validateOptionalIndoPhone(phoneVal, "Nomor WhatsApp tujuan");
      }
      return applyValidationErrors(waForm, {
        "#wa-phone-input": phoneErr,
        "#wa-message-textarea": validateMeaningfulText(msgVal, "Pesan penugasan", { min: 10, max: 4000 })
      });
    };

    syncWaHref();
    phoneInput?.addEventListener("input", syncWaHref);
    msgTextarea?.addEventListener("input", syncWaHref);

    openLink?.addEventListener("click", (e) => {
      if (!validateWaInputs({ forGowa: false })) {
        e.preventDefault();
        return;
      }
      syncWaHref();
    });

    gowaSendBtn?.addEventListener("click", async () => {
      setWaStatus("");
      if (!validateWaInputs({ forGowa: true })) return;
      gowaSendBtn.disabled = true;
      const origHtml = gowaSendBtn.innerHTML;
      gowaSendBtn.textContent = `Mengirim via ${providerName}...`;
      try {
        const authToken = await store.getOperatorAuthToken();
        await sendGowaText({
          target: sanitizePlainInput(phoneInput.value),
          message: msgTextarea.value,
          authToken,
          cfgInput: gowaCfg
        });
        store.logActivity({
          aksi: "gowa_send",
          modul: "Otomatisasi WA",
          targetId: item.id,
          targetLabel: item.judul,
          detail: `Pesan penugasan dikirim via ${providerName} ke ${sanitizePlainInput(phoneInput.value)}`
        });
        setWaStatus(`Pesan penugasan berhasil dikirim otomatis via ${providerName}.`, "success");
      } catch (err) {
        setWaStatus(err?.message || `Gagal mengirim pesan melalui ${providerName}.`, "error");
      } finally {
        gowaSendBtn.disabled = false;
        gowaSendBtn.innerHTML = origHtml;
      }
    });

    const sendBothBtn = dom.main.querySelector("#wa-send-both-btn");
    sendBothBtn?.addEventListener("click", async () => {
      setWaStatus("");
      const msgVal = sanitizePlainInput(msgTextarea.value);
      const msgErr = validateMeaningfulText(msgVal, "Pesan penugasan", { min: 10, max: 4000 });
      if (msgErr) {
        setFieldError(msgTextarea, msgErr);
        msgTextarea.focus();
        return;
      }
      sendBothBtn.disabled = true;
      const origHtml = sendBothBtn.innerHTML;
      sendBothBtn.textContent = `Mengirim ke 2 tujuan...`;
      try {
        const authToken = await store.getOperatorAuthToken();
        const targets = [
          { target: prefillPhone, label: `Pribadi (${item.pic})` },
          { target: gowaCfg.defaultGroupJid, label: `Grup (${gowaCfg.defaultGroupName || "Tim"})` }
        ];
        const results = await Promise.allSettled(
          targets.map((t) => sendGowaText({ target: t.target, message: msgTextarea.value, authToken, cfgInput: gowaCfg }))
        );
        const okLabels = targets.filter((_, idx) => results[idx]?.status === "fulfilled").map((t) => t.label);
        if (okLabels.length > 0) {
          store.logActivity({
            aksi: "gowa_send",
            modul: "Otomatisasi WA",
            targetId: item.id,
            targetLabel: item.judul,
            detail: `Pesan penugasan dikirim via ${providerName} ke ${okLabels.join(" & ")}`
          });
          setWaStatus(
            okLabels.length === targets.length
              ? `Berhasil dikirim otomatis via ${providerName} ke ${okLabels.join(" & ")}.`
              : `Terkirim sebagian ke ${okLabels.join(" & ")}. Periksa tujuan lainnya.`,
            okLabels.length === targets.length ? "success" : "info"
          );
        } else {
          const firstErr = results.find((r) => r.status === "rejected")?.reason?.message;
          setWaStatus(firstErr || `Gagal mengirim pesan melalui ${providerName}.`, "error");
        }
      } finally {
        sendBothBtn.disabled = false;
        sendBothBtn.innerHTML = origHtml;
      }
    });

    copyBtn?.addEventListener("click", async () => {
      const msgVal = sanitizePlainInput(msgTextarea.value);
      const msgErr = validateMeaningfulText(msgVal, "Pesan penugasan", { min: 10, max: 4000 });
      if (msgErr) {
        setFieldError(msgTextarea, msgErr);
        msgTextarea.focus();
        return;
      }
      clearFieldError(msgTextarea);
      const text = msgTextarea.value;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          msgTextarea.select();
          document.execCommand("copy");
        }
        copyBtn.innerHTML = `${icon("check", "w-4 h-4 text-emerald-700")}<span>Tersalin</span>`;
        copyBtn.classList.add("btn-success-flash");
        setInlineNotice("Pesan penugasan WhatsApp berhasil disalin ke papan klip.", { tone: "success", autoHideMs: 2800 });
        setTimeout(() => {
          if (copyBtn.isConnected) {
            copyBtn.innerHTML = `${icon("copy", "w-4 h-4")}<span>Salin Teks</span>`;
            copyBtn.classList.remove("btn-success-flash");
          }
        }, 1800);
      } catch {
        setInlineNotice("Salin teks secara manual dengan memblok isi pesan lalu tekan Ctrl+C.", { tone: "info", autoHideMs: 4500 });
      }
    });
  }


  return { openWhatsAppPage, renderWhatsAppPageView };
}
