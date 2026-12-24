import { esc } from "../utils.js";

function shortenKomisiLabel(full) {
  const s = String(full || "").trim();
  const idx = s.indexOf("(");
  return idx > 0 ? s.slice(0, idx).trim() : s;
}

export function inferScopeFromJenisRapat(jenisRapat, komisiChoices = []) {
  const j = String(jenisRapat || "").trim().toLowerCase();
  if (!j || j.includes("paripurna") || j.includes("gabungan") || j.includes("badan") || j.includes("bapemperda") || j === "lainnya") {
    return { mode: "all", value: "" };
  }
  if (j.includes("pimpinan")) {
    return { mode: "pimpinan", value: "" };
  }
  const cleanJ = j.replace(/^rapat\s+/, "").trim();
  const matched = komisiChoices.find((k) => {
    const kl = k.toLowerCase();
    return kl === cleanJ || kl.startsWith(`${cleanJ} (`) || kl.startsWith(`${cleanJ} -`) || kl.startsWith(`${cleanJ}:`);
  });
  if (matched) {
    return { mode: "komisi", value: matched };
  }
  return { mode: "all", value: "" };
}

export function renderParticipantScopeHtml({ prefix = "rapat", store, initialJenisRapat = "Rapat Paripurna" }) {
  const filterOpts = store.getDewanFilterOptions();
  const komisiChoices = filterOpts.komisi.filter((k) => !/pimpinan/i.test(k));
  const fraksiChoices = filterOpts.fraksi;

  const allCount = store.getMatchingDewanCount({});
  const pimpinanCount = store.getMatchingDewanCount({ pimpinanOnly: true });
  const inferred = inferScopeFromJenisRapat(initialJenisRapat, komisiChoices);
  const initialMode = inferred.mode;
  const initialKomisi = inferred.mode === "komisi" ? inferred.value : (komisiChoices[0] || "");
  const initialFraksi = fraksiChoices[0] || "";

  const cards = [
    {
      mode: "all",
      title: `Semua Anggota Aktif (${allCount} orang)`,
      desc: "Default untuk Rapat Paripurna / gabungan"
    },
    {
      mode: "pimpinan",
      title: `Hanya Pimpinan DPRD (${pimpinanCount} orang)`,
      desc: "Ketua & Wakil Ketua DPRD"
    },
    {
      mode: "komisi",
      title: "Pilih per Komisi",
      desc: "Khusus anggota Komisi I / II / III / IV"
    },
    {
      mode: "fraksi",
      title: "Pilih per Fraksi",
      desc: "Khusus anggota satu Fraksi"
    }
  ];

  const radioName = `${prefix}_scope_mode`;

  return `
    <div id="${esc(prefix)}-scope-box" class="space-y-3 pt-2.5 border-t border-slate-200">
      <div>
        <div class="text-xs font-semibold text-slate-900">Lingkup Peserta Daftar Hadir</div>
        <p class="text-[11px] text-slate-500 mt-0.5">Hanya anggota dalam lingkup terpilih yang dimasukkan agar hitungan kuorum akurat.</p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2" role="radiogroup" aria-label="Lingkup Peserta Daftar Hadir">
        ${cards.map((c) => {
          const checked = initialMode === c.mode;
          return `
            <label
              data-scope-card="${esc(c.mode)}"
              class="flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                checked
                  ? "border-[#0F2942] bg-[#0F2942]/[0.04] ring-1 ring-[#0F2942]/20"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }"
            >
              <input
                type="radio"
                name="${esc(radioName)}"
                value="${esc(c.mode)}"
                ${checked ? "checked" : ""}
                class="mt-0.5 h-4 w-4 border-slate-300 text-[#0F2942] focus:ring-[#0F2942] shrink-0 cursor-pointer"
              />
              <span class="min-w-0">
                <span class="block text-xs font-semibold text-slate-900 leading-snug">${esc(c.title)}</span>
                <span class="block text-[11px] text-slate-500 mt-0.5 leading-snug">${esc(c.desc)}</span>
              </span>
            </label>
          `;
        }).join("")}
      </div>

      <div id="${esc(prefix)}-scope-komisi-wrap" class="${initialMode === "komisi" ? "" : "hidden "}">
        <label for="${esc(prefix)}-scope-komisi" class="field-label">Pilih Komisi</label>
        <select id="${esc(prefix)}-scope-komisi" class="field-input bg-white">
          ${komisiChoices.map((k) => {
            const cnt = store.getMatchingDewanCount({ komisi: k });
            return `<option value="${esc(k)}" ${k === initialKomisi ? "selected" : ""}>${esc(shortenKomisiLabel(k))} (${cnt} orang) — ${esc(k)}</option>`;
          }).join("")}
        </select>
      </div>

      <div id="${esc(prefix)}-scope-fraksi-wrap" class="${initialMode === "fraksi" ? "" : "hidden "}">
        <label for="${esc(prefix)}-scope-fraksi" class="field-label">Pilih Fraksi</label>
        <select id="${esc(prefix)}-scope-fraksi" class="field-input bg-white">
          ${fraksiChoices.map((f) => {
            const cnt = store.getMatchingDewanCount({ fraksi: f });
            return `<option value="${esc(f)}" ${f === initialFraksi ? "selected" : ""}>${esc(f)} (${cnt} orang)</option>`;
          }).join("")}
        </select>
      </div>

      <div id="${esc(prefix)}-scope-summary" class="rounded-md bg-white border border-slate-200 px-3 py-2 text-xs text-slate-700 flex items-center justify-between gap-2">
        <span>Peserta akan dimuat:</span>
        <strong data-scope-count class="text-[#0F2942] tabular-nums">0 anggota aktif</strong>
      </div>
    </div>
  `;
}

export function bindParticipantScopePicker({ rootEl, prefix = "rapat", store, jenisSelectEl = null }) {
  const box = rootEl?.querySelector(`#${prefix}-scope-box`);
  if (!box) {
    return {
      getSelectedScope: () => ({ mode: "all", value: "" })
    };
  }

  const radioName = `${prefix}_scope_mode`;
  const radios = Array.from(box.querySelectorAll(`input[name="${radioName}"]`));
  const komisiWrap = box.querySelector(`#${prefix}-scope-komisi-wrap`);
  const komisiSelect = box.querySelector(`#${prefix}-scope-komisi`);
  const fraksiWrap = box.querySelector(`#${prefix}-scope-fraksi-wrap`);
  const fraksiSelect = box.querySelector(`#${prefix}-scope-fraksi`);
  const countEl = box.querySelector("[data-scope-count]");
  const komisiChoices = Array.from(komisiSelect?.options || []).map((o) => o.value);

  let manualOverride = false;

  const getMode = () => radios.find((r) => r.checked)?.value || "all";

  const getSelectedScope = () => {
    const mode = getMode();
    if (mode === "komisi") return { mode: "komisi", value: komisiSelect?.value || "" };
    if (mode === "fraksi") return { mode: "fraksi", value: fraksiSelect?.value || "" };
    if (mode === "pimpinan") return { mode: "pimpinan", value: "" };
    return { mode: "all", value: "" };
  };

  const syncUi = () => {
    const mode = getMode();
    komisiWrap?.classList.toggle("hidden", mode !== "komisi");
    fraksiWrap?.classList.toggle("hidden", mode !== "fraksi");

    box.querySelectorAll("[data-scope-card]").forEach((card) => {
      const active = card.getAttribute("data-scope-card") === mode;
      card.classList.toggle("border-[#0F2942]", active);
      card.classList.toggle("bg-[#0F2942]/[0.04]", active);
      card.classList.toggle("ring-1", active);
      card.classList.toggle("ring-[#0F2942]/20", active);
      card.classList.toggle("border-slate-200", !active);
      card.classList.toggle("bg-white", !active);
    });

    if (countEl) {
      const scope = getSelectedScope();
      const filter = store.resolveParticipantScopeFilter(scope);
      const count = store.getMatchingDewanCount(filter);
      countEl.textContent = `${count} anggota aktif`;
    }
  };

  radios.forEach((r) => {
    r.addEventListener("change", () => {
      manualOverride = true;
      syncUi();
    });
  });
  komisiSelect?.addEventListener("change", () => {
    manualOverride = true;
    syncUi();
  });
  fraksiSelect?.addEventListener("change", () => {
    manualOverride = true;
    syncUi();
  });

  if (jenisSelectEl) {
    jenisSelectEl.addEventListener("change", () => {
      if (manualOverride) return;
      const inferred = inferScopeFromJenisRapat(jenisSelectEl.value, komisiChoices);
      const targetRadio = radios.find((r) => r.value === inferred.mode);
      if (targetRadio) targetRadio.checked = true;
      if (inferred.mode === "komisi" && inferred.value && komisiSelect) {
        komisiSelect.value = inferred.value;
      }
      syncUi();
    });
  }

  syncUi();

  return { getSelectedScope };
}
