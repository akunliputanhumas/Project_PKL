import { NEWS_TEMPLATES, SPECIAL_SYMBOLS } from "./constants.js";
import { safeHref, safeHttpsImageSrc, htmlToPlainText } from "./sanitize.js";

function escHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function bindEditorResourcePanels({
  mountEl,
  canvas,
  dewanList = [],
  onUploadInlineImage = null,
  exec,
  emitChange,
  captureSelection,
  restoreSelection,
  getActiveElementAtCursor,
  closeColorMenus,
  formatReadoutEl
}) {
  const linkBar = mountEl.querySelector('[data-role="link-bar"]');
  const linkInput = mountEl.querySelector('[data-role="link-input"]');
  const linkError = mountEl.querySelector('[data-role="link-error"]');
  const unlinkBtn = mountEl.querySelector('[data-action="unlink"]');

  const closeResourceBars = () => {
    mountEl.querySelectorAll("[data-resource-bar]").forEach((bar) => bar.classList.add("hidden"));
    mountEl.querySelectorAll("[data-panel-toggle]").forEach((btn) => btn.classList.remove("is-active"));
  };

  const openResourceBar = (roleName) => {
    closeColorMenus();
    captureSelection();
    const target = mountEl.querySelector(`[data-role="${roleName}"]`);
    if (!target) return;
    const willOpen = target.classList.contains("hidden");
    closeResourceBars();
    if (willOpen) {
      target.classList.remove("hidden");
      mountEl.querySelector(`[data-panel-toggle="${roleName}"]`)?.classList.add("is-active");
      const firstInput = target.querySelector("input:not([type='file']):not([type='checkbox'])");
      if (firstInput) firstInput.focus();
      if (roleName === "dewan-bar") renderDewanPickerResults("");
    }
  };

  mountEl.querySelectorAll("[data-panel-toggle]").forEach((btn) => {
    btn.addEventListener("mousedown", (e) => {
      e.preventDefault();
      captureSelection();
    });
    btn.addEventListener("click", () => openResourceBar(btn.getAttribute("data-panel-toggle")));
  });

  mountEl.querySelectorAll("[data-close-bars]").forEach((btn) => {
    btn.addEventListener("click", () => {
      closeResourceBars();
      restoreSelection();
    });
  });

  // Inline image upload & insert
  const inlineImgFile = mountEl.querySelector('[data-role="inline-img-file"]');
  const inlineImgUrl = mountEl.querySelector('[data-role="inline-img-url"]');
  const inlineImgCap = mountEl.querySelector('[data-role="inline-img-caption"]');
  const inlineImgSize = mountEl.querySelector('[data-role="inline-img-size"]');
  const inlineImgAlign = mountEl.querySelector('[data-role="inline-img-align"]');
  const inlineImgStatus = mountEl.querySelector('[data-role="inline-img-status"]');
  const inlineImgUploadBtn = mountEl.querySelector('[data-action="upload-inline-img"]');

  const insertInlineFigure = (src, captionText) => {
    const safeSrc = safeHttpsImageSrc(src);
    if (!safeSrc) {
      if (inlineImgStatus) {
        inlineImgStatus.textContent = "Masukkan tautan foto https:// yang valid atau unggah file foto.";
        inlineImgStatus.className = "text-xs text-red-600 font-medium";
      }
      return false;
    }
    const cleanCap = String(captionText || "").trim() || "Dokumentasi Humas Sekretariat DPRD Kabupaten Brebes";
    const size = inlineImgSize?.value || "full";
    const align = inlineImgAlign?.value || "center";
    const html = `<figure data-size="${escHtml(size)}" data-align="${escHtml(align)}"><img src="${escHtml(safeSrc)}" alt="${escHtml(cleanCap)}" loading="lazy" /><figcaption>Foto: ${escHtml(cleanCap)}</figcaption></figure><p><br></p>`;
    exec("insertHTML", html, { restore: true });
    if (inlineImgUrl) inlineImgUrl.value = "";
    if (inlineImgCap) inlineImgCap.value = "";
    closeResourceBars();
    return true;
  };

  inlineImgUploadBtn?.addEventListener("click", () => {
    if (typeof onUploadInlineImage !== "function") {
      if (inlineImgStatus) {
        inlineImgStatus.textContent = "Unggah langsung tidak aktif. Tempel URL HTTPS foto di kolom di atas.";
        inlineImgStatus.className = "text-xs text-amber-700";
      }
      return;
    }
    if (inlineImgFile) {
      inlineImgFile.value = "";
      inlineImgFile.click();
    }
  });

  inlineImgFile?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file || typeof onUploadInlineImage !== "function") return;
    inlineImgUploadBtn.disabled = true;
    inlineImgUploadBtn.textContent = "Mengunggah...";
    if (inlineImgStatus) {
      inlineImgStatus.textContent = "Mengonversi ke WebP & mengunggah...";
      inlineImgStatus.className = "text-xs text-zinc-700 font-medium";
    }
    try {
      const res = await onUploadInlineImage(file);
      const url = res?.fotoUrl || (typeof res === "string" ? res : "");
      if (url) {
        if (inlineImgUrl) inlineImgUrl.value = url;
        insertInlineFigure(url, inlineImgCap?.value || "");
      }
    } catch (err) {
      if (inlineImgStatus) {
        inlineImgStatus.textContent = err?.message || "Gagal mengunggah foto.";
        inlineImgStatus.className = "text-xs text-red-600 font-medium";
      }
    } finally {
      inlineImgUploadBtn.disabled = false;
      inlineImgUploadBtn.textContent = "Unggah Foto";
      if (inlineImgFile) inlineImgFile.value = "";
    }
  });

  mountEl.querySelector('[data-action="insert-inline-img"]')?.addEventListener("click", () => {
    insertInlineFigure(inlineImgUrl?.value || "", inlineImgCap?.value || "");
  });

  // Table creation + live row/col operations
  mountEl.querySelector('[data-action="insert-table"]')?.addEventListener("click", () => {
    const rows = Math.min(15, Math.max(2, Number(mountEl.querySelector('[data-role="tbl-rows"]')?.value || 3)));
    const cols = Math.min(8, Math.max(2, Number(mountEl.querySelector('[data-role="tbl-cols"]')?.value || 3)));
    const withHead = Boolean(mountEl.querySelector('[data-role="tbl-header"]')?.checked);
    let html = "<table>";
    if (withHead) {
      html += "<thead><tr>" + Array.from({ length: cols }, (_, c) => `<th>Kolom ${c + 1}</th>`).join("") + "</tr></thead>";
    }
    const bodyRows = withHead ? Math.max(1, rows - 1) : rows;
    html += "<tbody>";
    for (let r = 0; r < bodyRows; r += 1) {
      html += "<tr>" + Array.from({ length: cols }, () => "<td>Data</td>").join("") + "</tr>";
    }
    html += "</tbody></table><p><br></p>";
    exec("insertHTML", html, { restore: true });
    closeResourceBars();
  });

  mountEl.querySelectorAll("[data-tbl-op]").forEach((btn) => {
    btn.addEventListener("click", () => {
      restoreSelection();
      const op = btn.getAttribute("data-tbl-op");
      const active = getActiveElementAtCursor();
      const cell = active?.closest?.("td, th");
      const table = active?.closest?.("table");
      if (!table || !canvas.contains(table)) return;
      if (op === "del-table") {
        table.remove();
        emitChange();
        return;
      }
      const row = cell?.closest("tr") || table.querySelector("tbody tr:last-child, tr:last-child");
      if (!row) return;
      if (op === "add-row") {
        const colCount = row.children.length || 2;
        const newRow = document.createElement("tr");
        for (let i = 0; i < colCount; i += 1) {
          const td = document.createElement("td");
          td.textContent = "Data";
          newRow.appendChild(td);
        }
        const tbody = table.querySelector("tbody") || table;
        if (row.parentElement === tbody) row.after(newRow);
        else tbody.appendChild(newRow);
        emitChange();
      } else if (op === "del-row") {
        const totalRows = table.querySelectorAll("tr").length;
        if (totalRows <= 1) table.remove();
        else row.remove();
        emitChange();
      } else if (op === "add-col") {
        table.querySelectorAll("tr").forEach((tr) => {
          const isHead = Boolean(tr.closest("thead"));
          const c = document.createElement(isHead ? "th" : "td");
          c.textContent = isHead ? "Kolom" : "Data";
          tr.appendChild(c);
        });
        emitChange();
      } else if (op === "del-col") {
        const idx = cell ? Array.from(row.children).indexOf(cell) : row.children.length - 1;
        if (row.children.length <= 1) {
          table.remove();
        } else {
          table.querySelectorAll("tr").forEach((tr) => {
            if (tr.children[idx]) tr.children[idx].remove();
          });
        }
        emitChange();
      }
    });
  });

  // Callout boxes
  mountEl.querySelectorAll("[data-insert-callout]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const kind = btn.getAttribute("data-insert-callout") || "info";
      const titles = {
        info: "Informasi Penting",
        fact: "Fakta & Angka",
        quote: "Sorotan Pernyataan",
        note: "Catatan Redaksi"
      };
      const html = `<aside data-callout="${kind}"><p><strong>${titles[kind] || "Informasi"}:</strong> Tulis poin utama di sini.</p></aside><p><br></p>`;
      exec("insertHTML", html, { restore: true });
      closeResourceBars();
    });
  });

  // Official DPRD Member Picker
  const dewanSearchInput = mountEl.querySelector('[data-role="dewan-search"]');
  const dewanWithRoleChk = mountEl.querySelector('[data-role="dewan-with-role"]');
  const dewanResultsEl = mountEl.querySelector('[data-role="dewan-results"]');

  const renderDewanPickerResults = (query) => {
    if (!dewanResultsEl) return;
    const list = Array.isArray(dewanList) ? dewanList.filter((d) => d && d.aktif !== false) : [];
    const q = String(query || "").trim().toLowerCase();
    const matched = q
      ? list.filter((d) => `${d.nama} ${d.jabatan} ${d.komisi} ${d.fraksi}`.toLowerCase().includes(q)).slice(0, 12)
      : list.slice(0, 10);
    if (!matched.length) {
      dewanResultsEl.innerHTML = `<span class="text-xs text-zinc-500">Nama anggota dewan tidak ditemukan.</span>`;
      return;
    }
    dewanResultsEl.innerHTML = matched.map((d, idx) => `
      <button type="button" data-pick-dewan-idx="${idx}" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-zinc-200 bg-white hover:border-zinc-900 hover:bg-zinc-50 text-xs text-zinc-800 transition-colors">
        <span class="font-medium text-zinc-950">${escHtml(d.nama)}</span>
        <span class="text-[10.5px] text-zinc-500">${escHtml(d.jabatan || "Anggota")}</span>
      </button>
    `).join("");
    dewanResultsEl.querySelectorAll("[data-pick-dewan-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const picked = matched[Number(btn.getAttribute("data-pick-dewan-idx"))];
        if (!picked) return;
        const includeRole = Boolean(dewanWithRoleChk?.checked);
        const jab = String(picked.jabatan || "").trim();
        const komisiShort = picked.komisi ? picked.komisi.split("(")[0].trim() : "";
        const rolePart = jab && jab !== "Anggota"
          ? (/dprd/i.test(jab) ? `${jab} Kabupaten Brebes` : `${jab} DPRD Kabupaten Brebes`)
          : `Anggota ${komisiShort ? `${komisiShort} DPRD` : "DPRD"} Kabupaten Brebes`;
        const text = includeRole ? `${picked.nama} (${rolePart})` : picked.nama;
        exec("insertText", text, { restore: true });
        closeResourceBars();
      });
    });
  };
  dewanSearchInput?.addEventListener("input", () => renderDewanPickerResults(dewanSearchInput.value));

  // Templates & Symbols
  mountEl.querySelectorAll("[data-insert-tpl]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tpl = NEWS_TEMPLATES.find((t) => t.id === btn.getAttribute("data-insert-tpl"));
      if (!tpl) return;
      exec("insertHTML", tpl.html, { restore: true });
      closeResourceBars();
    });
  });

  mountEl.querySelectorAll("[data-insert-sym]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sym = SPECIAL_SYMBOLS[Number(btn.getAttribute("data-insert-sym"))];
      if (!sym) return;
      exec("insertText", sym.insert, { restore: true });
    });
  });

  // Find & Replace
  const findInput = mountEl.querySelector('[data-role="find-query"]');
  const replaceInput = mountEl.querySelector('[data-role="replace-query"]');
  const findStatus = mountEl.querySelector('[data-role="find-status"]');

  const runFindReplace = (replaceAll = false) => {
    const query = String(findInput?.value || "");
    const replacement = String(replaceInput?.value || "");
    if (!query) {
      if (findStatus) findStatus.textContent = "Masukkan kata yang dicari.";
      findInput?.focus();
      return;
    }
    const walker = document.createTreeWalker(canvas, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    let n = walker.nextNode();
    while (n) {
      textNodes.push(n);
      n = walker.nextNode();
    }
    const escapedRe = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(escapedRe, replaceAll ? "gi" : "i");
    let count = 0;
    for (const tn of textNodes) {
      const val = tn.nodeValue || "";
      if (re.test(val)) {
        re.lastIndex = 0;
        const matches = val.match(new RegExp(escapedRe, "gi")) || [];
        if (replaceAll) {
          tn.nodeValue = val.replace(re, replacement);
          count += matches.length;
        } else {
          tn.nodeValue = val.replace(re, replacement);
          count = 1;
          break;
        }
      }
    }
    if (count > 0) {
      emitChange();
      if (findStatus) findStatus.textContent = `${count} teks diganti.`;
    } else if (findStatus) {
      findStatus.textContent = `"${query}" tidak ditemukan.`;
    }
  };
  mountEl.querySelector('[data-action="replace-one"]')?.addEventListener("click", () => runFindReplace(false));
  mountEl.querySelector('[data-action="replace-all"]')?.addEventListener("click", () => runFindReplace(true));

  // Copy plain text
  const copyPlainBtn = mountEl.querySelector('[data-action="copy-plain"]');
  copyPlainBtn?.addEventListener("mousedown", (e) => e.preventDefault());
  copyPlainBtn?.addEventListener("click", async () => {
    const plain = htmlToPlainText(canvas.innerHTML);
    if (!plain) return;
    try {
      await navigator.clipboard?.writeText(plain);
      if (formatReadoutEl) {
        const prev = formatReadoutEl.textContent;
        formatReadoutEl.textContent = "Naskah polos disalin";
        setTimeout(() => { if (formatReadoutEl.isConnected) formatReadoutEl.textContent = prev; }, 2000);
      }
    } catch {}
  });

  // Link bar
  const getClosestAnchor = () => getActiveElementAtCursor()?.closest?.("a") || null;

  mountEl.querySelector('[data-action="toggle-link"]')?.addEventListener("mousedown", (e) => e.preventDefault());
  mountEl.querySelector('[data-action="toggle-link"]')?.addEventListener("click", () => {
    closeColorMenus();
    captureSelection();
    const existingAnchor = getClosestAnchor();
    const willOpen = linkBar.classList.contains("hidden");
    closeResourceBars();
    if (willOpen) {
      linkBar.classList.remove("hidden");
      linkError.classList.add("hidden");
      linkInput.value = existingAnchor?.getAttribute("href") || "";
      unlinkBtn?.classList.toggle("hidden", !existingAnchor);
      linkInput.focus();
      linkInput.select();
    }
  });

  const applyLink = () => {
    const url = safeHref(linkInput.value);
    if (!url) {
      linkError.textContent = "Gunakan tautan lengkap diawali https:// atau http://.";
      linkError.classList.remove("hidden");
      linkInput.focus();
      return;
    }
    linkError.classList.add("hidden");
    restoreSelection();
    const existingAnchor = getClosestAnchor();
    if (existingAnchor) {
      existingAnchor.setAttribute("href", url);
      existingAnchor.setAttribute("target", "_blank");
      existingAnchor.setAttribute("rel", "noopener noreferrer");
      emitChange();
    } else {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) {
        const safeLabel = escHtml(url);
        exec("insertHTML", `<a href="${safeLabel}" target="_blank" rel="noopener noreferrer">${safeLabel}</a>`);
      } else {
        exec("createLink", url);
      }
    }
    linkBar.classList.add("hidden");
  };

  mountEl.querySelector('[data-action="apply-link"]')?.addEventListener("click", applyLink);
  unlinkBtn?.addEventListener("click", () => {
    restoreSelection();
    exec("unlink", null, { restore: true });
    linkBar.classList.add("hidden");
  });
  mountEl.querySelector('[data-action="cancel-link"]')?.addEventListener("click", () => {
    linkBar.classList.add("hidden");
    restoreSelection();
  });
  linkInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      applyLink();
    }
  });

  return { openResourceBar, closeResourceBars };
}
