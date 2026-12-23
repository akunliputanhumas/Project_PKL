import { CONSTANTS } from "../store.js";
import { buildPublicArticleUrl } from "../utils.js";
import { getGowaConfig, isGowaReady, sendGowaImage, buildPublishedNewsWhatsApp } from "../gowa.js";
import { createRichEditor, sanitizeRichHtml, htmlToPlainText, plainTextToHtml } from "../editor.js";
import {
  bindLiveErrorClear,
  clearFormErrors,
  applyValidationErrors,
  sanitizePlainInput,
  validateMeaningfulText,
  validateOptionalText,
  validateDateISO,
  validateTime24h,
  validatePhotoFileDeep,
  validateOnlineForAction
} from "../validation.js";
import { buildComposerHtml } from "./template.js";
import { renderArticlePreview } from "./preview.js";
import { createComposerAutosave } from "./autosave.js";

const DEFAULT_PUBLISHER = "Humas Sekretariat DPRD Kabupaten Brebes";

let activeComposerBridge = null;

export function getActiveComposerContext() {
  if (!activeComposerBridge || !activeComposerBridge.isConnected()) {
    activeComposerBridge = null;
    return { isOpen: false };
  }
  return activeComposerBridge;
}

function safeHttpsUrl(url) {
  const s = String(url || "").trim();
  if (!s) return "";
  try {
    const u = new URL(s);
    if (u.protocol === "https:") return u.href;
  } catch {}
  return "";
}

function buildAutoLead(html, fallback) {
  const plain = htmlToPlainText(html) || String(fallback || "").trim();
  if (!plain) return "";
  return plain.length <= 240 ? plain : `${plain.slice(0, 237).trim()}...`;
}

export function renderNewsComposerPage({
  container,
  item = null,
  store,
  onBack,
  onDirtyChange,
  onPublished,
  onDraftSaved,
  onOpenChatbot = null,
  startInPreview = false
}) {
  if (!container) return;

  const isEdit = Boolean(item?.id);
  const todayIso = CONSTANTS.toISODate(new Date());
  const peliputNames = store.getPeliput().map((p) => p.nama).filter(Boolean);
  const categories = store.getCategorySuggestions();

  const initialHtml = item?.isiBeritaHtml
    ? sanitizeRichHtml(item.isiBeritaHtml)
    : plainTextToHtml(item?.catatan || "");

  const initialThumbUrl = safeHttpsUrl(item?.thumbnailUrl || "");
  let uploadedThumbUrl = initialThumbUrl;
  let isUploadingPhoto = false;
  let isSaving = false;
  let dirtyNotified = false;
  let currentMode = "edit";

  const markDirty = () => {
    if (!dirtyNotified) {
      dirtyNotified = true;
      onDirtyChange?.(true);
    }
  };

  const cleanupOrphanThumb = () => {
    if (uploadedThumbUrl && uploadedThumbUrl !== initialThumbUrl) {
      store.removePhotoByUrl(uploadedThumbUrl).catch(() => {});
      uploadedThumbUrl = initialThumbUrl;
    }
  };

  const draftState = {
    judul: item?.judul || "",
    subJudul: item?.subJudul || "",
    kategori: item?.kategori || "Paripurna",
    tanggal: item?.tanggal || todayIso,
    waktu: item?.waktu || "09:00",
    lokasi: item?.lokasi || "Gedung DPRD Kabupaten Brebes",
    dresscode: item?.dresscode || "",
    penulis: item?.penulis || item?.pic || peliputNames[0] || "",
    editor: item?.editor || peliputNames[0] || "",
    publisher: item?.publisher || DEFAULT_PUBLISHER,
    thumbnailCaption: item?.thumbnailCaption || "",
    ringkasan: item?.ringkasan || "",
    isiBeritaHtml: initialHtml
  };

  container.innerHTML = buildComposerHtml({
    isEdit,
    item,
    draftState,
    uploadedThumbUrl,
    categories,
    peliputNames
  });

  const formEl = container.querySelector("#news-composer-form");
  const previewPane = container.querySelector("#news-preview-pane");
  const previewArticleEl = container.querySelector("#nc-preview-article");
  const tabEditBtn = container.querySelector("#nc-tab-edit");
  const tabPreviewBtn = container.querySelector("#nc-tab-preview");
  const topDraftBtn = container.querySelector("#nc-top-draft-btn");
  const topPrimaryBtn = container.querySelector("#nc-top-primary-btn");
  const readinessPill = container.querySelector("#nc-readiness-pill");
  const checkRatioEl = container.querySelector("#nc-check-ratio");
  const judulInput = container.querySelector("#nc-judul");
  const judulCountEl = container.querySelector("#nc-judul-count");
  const ringkasanInput = container.querySelector("#nc-ringkasan");
  const ringkasanCountEl = container.querySelector("#nc-ringkasan-count");
  const bodyErrorEl = container.querySelector("#nc-body-error");
  const inlineStatusEl = container.querySelector("#nc-inline-status");
  const autosavePillEl = container.querySelector("#nc-autosave-pill");
  const editorMount = container.querySelector("#nc-editor-mount");
  const lbEl = container.querySelector("#nc-photo-lightbox");
  const lbImg = container.querySelector("#nc-lb-img");
  const lbCaption = container.querySelector("#nc-lb-caption");
  const lbDownload = container.querySelector("#nc-lb-download");
  const lbStage = container.querySelector("#nc-lb-stage");
  const lbCloseBtn = container.querySelector("#nc-lb-close");

  const closePhotoLightbox = () => {
    if (!lbEl || lbEl.classList.contains("hidden")) return;
    lbEl.classList.add("hidden");
    document.documentElement.classList.remove("scroll-locked");
    document.body.classList.remove("scroll-locked");
  };

  const openPhotoLightbox = (src, captionText = "") => {
    const clean = safeHttpsUrl(src);
    if (!clean || !lbEl || !lbImg) return;
    lbImg.src = clean;
    if (lbCaption) lbCaption.textContent = captionText || "Dokumentasi Humas Sekretariat DPRD Kabupaten Brebes";
    if (lbDownload) lbDownload.href = clean;
    lbEl.classList.remove("hidden");
    document.documentElement.classList.add("scroll-locked");
    document.body.classList.add("scroll-locked");
  };

  lbCloseBtn?.addEventListener("click", closePhotoLightbox);
  lbStage?.addEventListener("click", (e) => {
    if (e.target === lbStage) closePhotoLightbox();
  });
  lbEl?.addEventListener("click", (e) => {
    if (e.target === lbEl) closePhotoLightbox();
  });
  const onLbEsc = (e) => {
    if (!lbEl?.isConnected) {
      document.removeEventListener("keydown", onLbEsc);
      return;
    }
    if (e.key === "Escape" && !lbEl.classList.contains("hidden")) closePhotoLightbox();
  };
  document.addEventListener("keydown", onLbEsc);

  let inlineStatusTimer = null;
  const setComposerNotice = (msg, tone = "info", { persist = false } = {}) => {
    if (!inlineStatusEl) return;
    clearTimeout(inlineStatusTimer);
    if (!msg) {
      inlineStatusEl.classList.add("hidden");
      inlineStatusEl.textContent = "";
      return;
    }
    const toneCls = tone === "error"
      ? "bg-red-50 border-red-300 text-red-900 dark:bg-red-950/70 dark:border-red-500/45 dark:text-red-100"
      : tone === "warning"
        ? "bg-amber-50 border-amber-300 text-amber-950 dark:bg-amber-950/70 dark:border-amber-500/45 dark:text-amber-100"
        : tone === "success"
          ? "bg-emerald-50 border-emerald-300 text-emerald-950 dark:bg-emerald-950/70 dark:border-emerald-500/45 dark:text-emerald-100"
          : "bg-[#EEF4FC] border-[#C5D6EC] text-[#0F2942] dark:bg-[#14233C] dark:border-[#2B436B] dark:text-sky-100";
    inlineStatusEl.className = `rounded-lg border px-4 py-3 text-xs font-semibold inline-bar-enter ${toneCls}`;
    inlineStatusEl.textContent = msg;
    if (!persist) {
      inlineStatusTimer = setTimeout(() => inlineStatusEl.classList.add("hidden"), 4200);
    }
  };

  const autoResizeJudul = () => {
    if (!judulInput) return;
    judulInput.style.height = "auto";
    judulInput.style.height = `${Math.max(70, judulInput.scrollHeight)}px`;
    if (judulCountEl) judulCountEl.textContent = `${judulInput.value.length}/300`;
  };

  const updateRingkasanCount = () => {
    if (ringkasanCountEl && ringkasanInput) {
      ringkasanCountEl.textContent = `${ringkasanInput.value.length}/1200`;
    }
  };

  let richEditor = null;
  const autosave = createComposerAutosave(item?.id, {
    getPayload: () => ({
      judul: sanitizePlainInput(judulInput?.value),
      subJudul: sanitizePlainInput(container.querySelector("#nc-subjudul")?.value),
      ringkasan: sanitizePlainInput(ringkasanInput?.value),
      isiBeritaHtml: richEditor?.getHtml() || ""
    }),
    onSaved: (timeStr) => {
      if (autosavePillEl) {
        autosavePillEl.textContent = `Tersimpan otomatis ${timeStr} WIB`;
        autosavePillEl.className = "text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums";
      }
    },
    onRestore: (parsed) => {
      if (parsed.judul && judulInput) { judulInput.value = parsed.judul; autoResizeJudul(); }
      const subEl = container.querySelector("#nc-subjudul");
      if (parsed.subJudul && subEl) subEl.value = parsed.subJudul;
      if (parsed.ringkasan && ringkasanInput) { ringkasanInput.value = parsed.ringkasan; updateRingkasanCount(); }
      if (parsed.isiBeritaHtml) richEditor.setHtml(parsed.isiBeritaHtml);
      markDirty();
      updateReadiness();
      setComposerNotice("Draf lokal dipulihkan.", "success");
    }
  });

  richEditor = createRichEditor(editorMount, {
    initialHtml: draftState.isiBeritaHtml,
    placeholder: "Tulis isi berita di sini...",
    dewanList: store.getDewan(),
    onUploadInlineImage: async (file) => {
      const offlineErr = validateOnlineForAction("mengunggah foto");
      if (offlineErr) throw new Error(offlineErr);
      const err = await validatePhotoFileDeep(file);
      if (err) throw new Error(err);
      const baseTitle = sanitizePlainInput(judulInput?.value) || "dokumentasi-berita";
      return store.uploadBeritaThumbnail(file, `${baseTitle}-isi`);
    },
    onChange: () => {
      bodyErrorEl?.classList.add("hidden");
      editorMount?.classList.remove("ring-2", "ring-red-500/75");
      markDirty();
      updateReadiness();
      autosave.schedule();
    }
  });

  autosave.mountRecoveryIfAvailable(inlineStatusEl, richEditor.getPlainText());

  container.querySelector("#nc-open-chatbot")?.addEventListener("click", () => {
    if (typeof onOpenChatbot === "function") onOpenChatbot();
    else document.getElementById("topbar-chatbot-btn")?.click();
  });

  bindLiveErrorClear(formEl);

  const thumbFileInput = container.querySelector("#nc-thumb-file");
  const thumbUploadBtn = container.querySelector("#nc-thumb-upload-btn");
  const thumbZoomBtn = container.querySelector("#nc-thumb-zoom-btn");
  const thumbClearBtn = container.querySelector("#nc-thumb-clear-btn");
  const thumbDropzone = container.querySelector("#nc-dropzone");
  const thumbPreviewWrap = container.querySelector("#nc-thumb-preview-wrap");
  const thumbPreviewBtn = container.querySelector("#nc-thumb-preview-btn");
  const thumbPreviewImg = container.querySelector("#nc-thumb-preview-img");
  const thumbErrorEl = container.querySelector("#nc-thumb-error");

  const clearThumbError = () => {
    if (thumbErrorEl) { thumbErrorEl.textContent = ""; thumbErrorEl.classList.add("hidden"); }
    thumbDropzone?.classList.remove("border-red-500", "bg-red-50/40");
    thumbDropzone?.classList.add("border-slate-300", "bg-slate-50");
  };

  const showThumbError = (msg) => {
    if (thumbErrorEl) { thumbErrorEl.textContent = msg; thumbErrorEl.classList.remove("hidden"); }
    thumbDropzone?.classList.remove("border-slate-300", "bg-slate-50");
    thumbDropzone?.classList.add("border-red-500", "bg-red-50/40");
  };

  const setCheckItem = (key, ok) => {
    const dot = container.querySelector(`#nc-chk-${key}-dot`);
    const txt = container.querySelector(`#nc-chk-${key}-text`);
    if (dot) dot.className = ok ? "w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" : "w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0";
    if (txt) txt.className = ok ? "text-emerald-700 dark:text-emerald-400 font-semibold" : "text-slate-700 dark:text-slate-300";
  };

  const updateReadiness = () => {
    const judulOk = sanitizePlainInput(judulInput?.value).length >= 8;
    const fotoOk = Boolean(safeHttpsUrl(uploadedThumbUrl));
    const penulisOk = sanitizePlainInput(container.querySelector("#nc-penulis")?.value).length >= 2;
    const editorOk = sanitizePlainInput(container.querySelector("#nc-editor")?.value).length >= 2;
    const pubOk = sanitizePlainInput(container.querySelector("#nc-publisher")?.value).length >= 3;
    const redaksiOk = penulisOk && editorOk && pubOk;
    const isiOk = richEditor.getPlainText().length >= 20;

    setCheckItem("judul", judulOk);
    setCheckItem("foto", fotoOk);
    setCheckItem("redaksi", redaksiOk);
    setCheckItem("isi", isiOk);

    const passed = [judulOk, fotoOk, redaksiOk, isiOk].filter(Boolean).length;
    if (checkRatioEl) checkRatioEl.textContent = `${passed}/4`;
    if (readinessPill) {
      readinessPill.className = passed === 4
        ? "hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border border-emerald-300 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-500/40 tabular-nums"
        : "hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-500/40 tabular-nums";
      readinessPill.textContent = passed === 4 ? "Siap Publikasi (4/4)" : `Kelengkapan ${passed}/4`;
    }
  };

  const refreshThumbPreview = () => {
    if (uploadedThumbUrl && thumbPreviewImg && thumbPreviewWrap) {
      clearThumbError();
      thumbPreviewImg.src = uploadedThumbUrl;
      thumbPreviewWrap.classList.remove("hidden");
      thumbDropzone?.classList.add("hidden");
      thumbClearBtn?.classList.remove("hidden");
      thumbZoomBtn?.classList.remove("hidden");
      if (thumbUploadBtn) thumbUploadBtn.querySelector("span").textContent = "Ganti Foto";
    } else {
      thumbPreviewWrap?.classList.add("hidden");
      thumbDropzone?.classList.remove("hidden");
      thumbClearBtn?.classList.add("hidden");
      thumbZoomBtn?.classList.add("hidden");
      if (thumbUploadBtn) thumbUploadBtn.querySelector("span").textContent = "Unggah Foto";
    }
    updateReadiness();
  };

  thumbPreviewBtn?.addEventListener("click", () => {
    if (uploadedThumbUrl) {
      openPhotoLightbox(uploadedThumbUrl, container.querySelector("#nc-thumb-caption")?.value || judulInput?.value || "");
    }
  });
  thumbZoomBtn?.addEventListener("click", () => {
    if (uploadedThumbUrl) {
      openPhotoLightbox(uploadedThumbUrl, container.querySelector("#nc-thumb-caption")?.value || judulInput?.value || "");
    }
  });

  autoResizeJudul();
  updateRingkasanCount();
  updateReadiness();

  judulInput?.addEventListener("input", () => { autoResizeJudul(); markDirty(); updateReadiness(); autosave.schedule(); });
  ringkasanInput?.addEventListener("input", () => { updateRingkasanCount(); markDirty(); autosave.schedule(); });
  formEl?.addEventListener("input", () => { markDirty(); updateReadiness(); });
  formEl?.addEventListener("change", () => { markDirty(); updateReadiness(); });

  container.querySelectorAll("[data-check-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const t = btn.getAttribute("data-check-jump");
      if (t === "judul") { judulInput?.scrollIntoView({ behavior: "smooth", block: "center" }); judulInput?.focus(); }
      else if (t === "foto") { (uploadedThumbUrl ? thumbPreviewWrap : thumbDropzone)?.scrollIntoView({ behavior: "smooth", block: "center" }); thumbUploadBtn?.focus(); }
      else if (t === "redaksi") {
        const list = ["#nc-penulis", "#nc-editor", "#nc-publisher"].map((s) => container.querySelector(s));
        const target = list.find((el) => el && sanitizePlainInput(el.value).length < 2) || list[0];
        target?.scrollIntoView({ behavior: "smooth", block: "center" });
        target?.focus();
      } else if (t === "isi") {
        editorMount?.scrollIntoView({ behavior: "smooth", block: "center" });
        richEditor.focus();
      }
    });
  });

  const handlePhotoFile = async (file) => {
    if (!file || isUploadingPhoto) return;
    const offlineErr = validateOnlineForAction("mengunggah foto");
    if (offlineErr) { if (thumbFileInput) thumbFileInput.value = ""; showThumbError(offlineErr); return; }
    const err = await validatePhotoFileDeep(file);
    if (err) { if (thumbFileInput) thumbFileInput.value = ""; showThumbError(err); return; }
    clearThumbError();
    isUploadingPhoto = true;
    thumbUploadBtn.disabled = true;
    thumbUploadBtn.querySelector("span").textContent = "Mengonversi & mengunggah...";
    try {
      const judul = judulInput?.value.trim() || "berita-dprd";
      const prevReplaceable = uploadedThumbUrl && uploadedThumbUrl !== initialThumbUrl ? uploadedThumbUrl : "";
      const uploaded = await store.uploadBeritaThumbnail(file, judul, prevReplaceable);
      uploadedThumbUrl = uploaded.fotoUrl;
      markDirty();
      refreshThumbPreview();
      setComposerNotice("Foto utama berhasil diunggah.", "success");
    } catch (uploadErr) {
      showThumbError(uploadErr?.message || "Gagal mengunggah foto.");
    } finally {
      isUploadingPhoto = false;
      thumbUploadBtn.disabled = false;
      refreshThumbPreview();
      if (thumbFileInput) thumbFileInput.value = "";
    }
  };

  thumbUploadBtn?.addEventListener("click", () => thumbFileInput?.click());
  thumbDropzone?.addEventListener("click", () => thumbFileInput?.click());
  thumbDropzone?.addEventListener("dragover", (e) => { e.preventDefault(); thumbDropzone.classList.add("border-zinc-900", "bg-zinc-100"); });
  thumbDropzone?.addEventListener("dragleave", () => { thumbDropzone.classList.remove("border-zinc-900", "bg-zinc-100"); });
  thumbDropzone?.addEventListener("drop", (e) => {
    e.preventDefault();
    thumbDropzone.classList.remove("border-zinc-900", "bg-zinc-100");
    const file = e.dataTransfer?.files?.[0];
    if (file) handlePhotoFile(file);
  });
  thumbClearBtn?.addEventListener("click", () => {
    if (uploadedThumbUrl && uploadedThumbUrl !== initialThumbUrl) store.removePhotoByUrl(uploadedThumbUrl).catch(() => {});
    uploadedThumbUrl = "";
    markDirty();
    if (thumbFileInput) thumbFileInput.value = "";
    refreshThumbPreview();
  });
  thumbFileInput?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) handlePhotoFile(file);
  });

  const collectFormData = () => {
    const fd = new FormData(formEl);
    const isiBeritaHtml = richEditor.getHtml();
    const plainBody = htmlToPlainText(isiBeritaHtml);
    const ringkasanInputVal = sanitizePlainInput(fd.get("ringkasan"));
    const ringkasan = ringkasanInputVal || buildAutoLead(isiBeritaHtml, plainBody);
    const penulis = sanitizePlainInput(fd.get("penulis"));
    return {
      judul: sanitizePlainInput(fd.get("judul")),
      subJudul: sanitizePlainInput(fd.get("subJudul")),
      kategori: sanitizePlainInput(fd.get("kategori")),
      tanggal: sanitizePlainInput(fd.get("tanggal")),
      waktu: sanitizePlainInput(fd.get("waktu")),
      lokasi: sanitizePlainInput(fd.get("lokasi")),
      dresscode: sanitizePlainInput(fd.get("dresscode")),
      driveLink: "",
      penulis,
      editor: sanitizePlainInput(fd.get("editor")),
      publisher: sanitizePlainInput(fd.get("publisher")),
      thumbnailUrl: uploadedThumbUrl,
      thumbnailCaption: sanitizePlainInput(fd.get("thumbnailCaption")),
      ringkasan,
      _ringkasanInput: ringkasanInputVal,
      isiBeritaHtml,
      catatan: isEdit && item?.catatan ? item.catatan : plainBody.slice(0, 4800),
      pic: isEdit && item?.pic ? item.pic : penulis,
      _penulisCheck: penulis
    };
  };

  activeComposerBridge = {
    isOpen: true,
    isConnected: () => Boolean(formEl && formEl.isConnected),
    getDraft: () => collectFormData(),
    insertHtml: (html) => {
      richEditor.insertHtml(html);
      markDirty();
      updateReadiness();
      autosave.schedule();
    },
    setTitle: (title) => {
      if (!judulInput) return;
      judulInput.value = String(title || "").slice(0, 300);
      autoResizeJudul();
      markDirty();
      updateReadiness();
      autosave.schedule();
    },
    setSummary: (sum) => {
      if (!ringkasanInput) return;
      ringkasanInput.value = String(sum || "").slice(0, 1200);
      updateRingkasanCount();
      markDirty();
      autosave.schedule();
    }
  };

  const validateComposer = (forPublish) => {
    clearFormErrors(formEl);
    clearThumbError();
    bodyErrorEl?.classList.add("hidden");
    editorMount?.classList.remove("ring-2", "ring-red-500/75");
    setComposerNotice("");
    const data = collectFormData();

    const duplicateNews = store.getItems().find(
      (it) =>
        it.id !== item?.id &&
        String(it.judul || "").trim().toLowerCase() === data.judul.toLowerCase() &&
        it.tanggal === data.tanggal
    );

    const fieldLabelMap = {
      "#nc-judul": "Judul berita",
      "#nc-subjudul": "Subjudul",
      "#nc-kategori": "Rubrik",
      "#nc-tanggal": "Tanggal",
      "#nc-waktu": "Jam",
      "#nc-dresscode": "Dresscode",
      "#nc-lokasi": "Lokasi",
      "#nc-thumb-caption": "Keterangan foto",
      "#nc-ringkasan": "Ringkasan",
      "#nc-penulis": "Penulis",
      "#nc-editor": "Editor",
      "#nc-publisher": "Publisher"
    };

    const errors = {
      "#nc-judul": validateMeaningfulText(data.judul, "Judul berita", { min: 8, max: 300 })
        || (duplicateNews ? "Berita dengan judul dan tanggal yang sama sudah ada." : ""),
      "#nc-subjudul": validateOptionalText(data.subJudul, "Subjudul", { min: 2, max: 300 }),
      "#nc-kategori": validateMeaningfulText(data.kategori, "Rubrik", { min: 2, max: 120 }),
      "#nc-tanggal": validateDateISO(data.tanggal, "Tanggal"),
      "#nc-waktu": validateTime24h(data.waktu, "Jam"),
      "#nc-dresscode": validateOptionalText(data.dresscode, "Dresscode", { min: 2, max: 200 }),
      "#nc-lokasi": validateMeaningfulText(data.lokasi, "Lokasi", { min: 3, max: 300 }),
      "#nc-thumb-caption": validateOptionalText(data.thumbnailCaption, "Keterangan foto", { min: 2, max: 300 }),
      "#nc-ringkasan": validateOptionalText(data._ringkasanInput, "Ringkasan", { min: 5, max: 1200 })
    };

    if (forPublish) {
      errors["#nc-penulis"] = validateMeaningfulText(data._penulisCheck, "Penulis", { min: 2, max: 150 });
      errors["#nc-editor"] = validateMeaningfulText(data.editor, "Editor", { min: 2, max: 150 });
      errors["#nc-publisher"] = validateMeaningfulText(data.publisher, "Publisher", { min: 3, max: 150 });
    } else {
      errors["#nc-penulis"] = validateOptionalText(data._penulisCheck, "Penulis", { min: 2, max: 150, requireLetter: true });
      errors["#nc-editor"] = validateOptionalText(data.editor, "Editor", { min: 2, max: 150, requireLetter: true });
      errors["#nc-publisher"] = validateOptionalText(data.publisher, "Publisher", { min: 3, max: 150, requireLetter: true });
    }

    let ok = applyValidationErrors(formEl, errors);
    const problemLabels = Object.keys(errors)
      .filter((sel) => Boolean(errors[sel]))
      .map((sel) => fieldLabelMap[sel] || sel);

    if (forPublish && !safeHttpsUrl(data.thumbnailUrl)) {
      showThumbError("Unggah foto utama berita sebelum melakukan pratinjau atau publikasi.");
      problemLabels.push("Foto utama");
      if (ok) { thumbDropzone?.scrollIntoView({ behavior: "smooth", block: "center" }); thumbUploadBtn?.focus(); }
      ok = false;
    }

    const bodyText = htmlToPlainText(data.isiBeritaHtml);
    if (data.isiBeritaHtml.length > 38000) {
      bodyErrorEl.textContent = "Naskah melebihi batas ukuran (38.000 karakter HTML). Ringkas sebagian teks atau format.";
      bodyErrorEl.classList.remove("hidden");
      editorMount?.classList.add("ring-2", "ring-red-500/75");
      problemLabels.push("Isi naskah");
      if (ok) richEditor.focus();
      ok = false;
    } else if (forPublish && bodyText.length < 20) {
      bodyErrorEl.textContent = "Isi naskah berita minimal 20 karakter.";
      bodyErrorEl.classList.remove("hidden");
      editorMount?.classList.add("ring-2", "ring-red-500/75");
      problemLabels.push("Isi naskah");
      if (ok) richEditor.focus();
      ok = false;
    }

    if (!ok && problemLabels.length > 0) {
      setComposerNotice(
        `Periksa kembali bagian yang ditandai merah: ${problemLabels.join(", ")}.`,
        "error",
        { persist: true }
      );
    }

    return { ok, data };
  };

  const setMode = (mode) => {
    currentMode = mode;
    const isPrev = mode === "preview";
    richEditor.exitFocusMode?.();
    formEl.classList.toggle("hidden", isPrev);
    previewPane.classList.toggle("hidden", !isPrev);

    const activeTabCls = "px-3 py-1 rounded-md text-xs font-semibold bg-[#0F2942] text-white dark:bg-[#E5BE67] dark:text-[#0B1120] shadow-control";
    const idleTabCls = "px-3 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white";
    tabEditBtn.className = isPrev ? idleTabCls : activeTabCls;
    tabPreviewBtn.className = isPrev ? activeTabCls : idleTabCls;
    tabEditBtn.setAttribute("aria-selected", String(!isPrev));
    tabPreviewBtn.setAttribute("aria-selected", String(isPrev));

    if (topPrimaryBtn) {
      if (isPrev) {
        topPrimaryBtn.className = "inline-flex items-center justify-center px-3.5 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors";
        topPrimaryBtn.textContent = "Publikasikan Berita";
      } else {
        topPrimaryBtn.className = "btn-primary text-xs py-1.5 px-3.5 min-h-[34px]";
        topPrimaryBtn.textContent = "Pratinjau →";
      }
    }
  };

  const saveButtons = [
    topDraftBtn,
    topPrimaryBtn,
    container.querySelector("#nc-save-draft-btn"),
    container.querySelector("#nc-preview-draft-btn"),
    container.querySelector("#nc-confirm-publish-btn"),
    container.querySelector("#nc-confirm-publish-top")
  ].filter(Boolean);

  const saveArticle = async (targetStatus) => {
    if (isSaving) return;
    if (isUploadingPhoto) { setComposerNotice("Tunggu proses unggah foto selesai.", "warning"); return; }
    const offlineErr = validateOnlineForAction("menyimpan berita");
    if (offlineErr) { setComposerNotice(offlineErr, "warning"); return; }

    const isPub = targetStatus === "Publikasi";
    const { ok, data } = validateComposer(isPub);
    if (!ok) { setMode("edit"); return; }

    const { _penulisCheck, _ringkasanInput, ...cleanData } = data;
    const payload = { ...cleanData, status: targetStatus };

    isSaving = true;
    saveButtons.forEach((b) => { b.disabled = true; });
    try {
      const saved = isEdit ? store.updateItem(item.id, payload) : store.addItem(payload);
      if (!saved) return;

      const syncRes = await store.waitForLastSync();
      if (!syncRes.ok) return;

      if (initialThumbUrl && initialThumbUrl !== uploadedThumbUrl) {
        store.removePhotoByUrl(initialThumbUrl).catch(() => {});
      }

      richEditor.exitFocusMode?.();
      autosave.clear();
      dirtyNotified = false;
      onDirtyChange?.(false);

      if (isPub && saved) {
        const gowaCfg = getGowaConfig();
        if (isGowaReady(gowaCfg) && gowaCfg.autoBroadcastOnPublish && gowaCfg.defaultGroupJid) {
          const publicUrl = buildPublicArticleUrl(saved.id, store.getBranding()?.publicPortalUrl || "");
          const caption = buildPublishedNewsWhatsApp(saved, publicUrl);
          store.getOperatorAuthToken()
            .then((authToken) => sendGowaImage({
              target: gowaCfg.defaultGroupJid,
              imageUrl: saved.thumbnailUrl,
              caption,
              authToken,
              cfgInput: gowaCfg
            }))
            .catch(() => {});
        }
        onPublished?.(saved, isEdit);
      } else if (saved) {
        onDraftSaved?.(saved, isEdit);
      }
      onBack?.(true);
    } finally {
      isSaving = false;
      saveButtons.forEach((b) => { b.disabled = false; });
    }
  };

  const openPreview = () => {
    if (isUploadingPhoto) { setComposerNotice("Tunggu proses unggah foto selesai.", "warning"); return; }
    const { ok, data } = validateComposer(true);
    if (!ok) return;
    renderArticlePreview(previewArticleEl, data, { onOpenPhoto: openPhotoLightbox });
    setMode("preview");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  formEl.addEventListener("submit", (e) => { e.preventDefault(); openPreview(); });

  const handleLeave = () => {
    closePhotoLightbox();
    richEditor.exitFocusMode?.();
    if (!dirtyNotified) cleanupOrphanThumb();
    onBack?.();
  };

  container.querySelector("#nc-back-list")?.addEventListener("click", handleLeave);
  container.querySelector("#nc-cancel-btn")?.addEventListener("click", handleLeave);
  tabEditBtn?.addEventListener("click", () => setMode("edit"));
  tabPreviewBtn?.addEventListener("click", openPreview);
  topDraftBtn?.addEventListener("click", () => saveArticle("Terjadwal"));
  topPrimaryBtn?.addEventListener("click", () => {
    if (currentMode === "preview") saveArticle("Publikasi");
    else openPreview();
  });
  container.querySelector("#nc-save-draft-btn")?.addEventListener("click", () => saveArticle("Terjadwal"));
  container.querySelector("#nc-back-to-edit-btn")?.addEventListener("click", () => setMode("edit"));
  container.querySelector("#nc-back-to-edit-top")?.addEventListener("click", () => setMode("edit"));
  container.querySelector("#nc-preview-draft-btn")?.addEventListener("click", () => saveArticle("Terjadwal"));
  container.querySelector("#nc-confirm-publish-btn")?.addEventListener("click", () => saveArticle("Publikasi"));
  container.querySelector("#nc-confirm-publish-top")?.addEventListener("click", () => saveArticle("Publikasi"));

  if (startInPreview) {
    const { ok, data } = validateComposer(true);
    if (ok) { renderArticlePreview(previewArticleEl, data, { onOpenPhoto: openPhotoLightbox }); setMode("preview"); }
    else setComposerNotice("Lengkapi foto utama, tim redaksi, dan isi naskah terlebih dahulu.", "warning");
  }
}
