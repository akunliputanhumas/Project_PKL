import { renderDewanAvatar } from "./dewan/helpers.js";
import { createDewanAbsensiModule } from "./dewan/absensi.js";
import { createDewanMasterModule } from "./dewan/master.js";
import { DEWAN_REF_CONFIG, createDewanReferensiModule } from "./dewan/referensi.js";

export { DEWAN_REF_CONFIG };

export function createDewanViews(ctx) {
  const { store, state, dom } = ctx;
  const closeSearchSuggestions = (...a) => ctx.closeSearchSuggestions(...a);

  let absensiMod;
  let masterMod;
  let referensiMod;

  function renderDewanView() {
    const dewanList = store.getDewan();
    const rapatCount = store.getRapat().length;
    const activeTab = ["absensi", "master", "referensi"].includes(state.dewan.tab)
      ? state.dewan.tab
      : "absensi";
    state.dewan.tab = activeTab;

    const totalRef =
      store.getDewanMeta("komisi").length +
      store.getDewanMeta("fraksi").length +
      store.getDewanMeta("dapil").length +
      store.getDewanMeta("jabatan").length;

    dom.main.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div>
            <h1 class="text-xl font-semibold tracking-tight text-slate-900">Kehadiran Dewan</h1>
            <p class="mt-0.5 text-xs text-slate-500">Kelola agenda rapat mandiri dan pencatatan daftar hadir anggota DPRD.</p>
          </div>
          <div class="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 border border-slate-300 self-start xl:self-auto" role="tablist" aria-label="Submenu Kehadiran Dewan">
            <button
              type="button"
              role="tab"
              aria-selected="${activeTab === "absensi" ? "true" : "false"}"
              data-dewan-tab="absensi"
              class="px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${activeTab === "absensi" ? "bg-white text-parliament-900 shadow-sm" : "text-slate-600 hover:text-parliament-900"}"
            >
              Agenda &amp; Absensi Rapat (${rapatCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected="${activeTab === "master" ? "true" : "false"}"
              data-dewan-tab="master"
              class="px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${activeTab === "master" ? "bg-white text-parliament-900 shadow-sm" : "text-slate-600 hover:text-parliament-900"}"
            >
              Master Anggota Dewan (${dewanList.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected="${activeTab === "referensi" ? "true" : "false"}"
              data-dewan-tab="referensi"
              class="px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${activeTab === "referensi" ? "bg-white text-parliament-900 shadow-sm" : "text-slate-600 hover:text-parliament-900"}"
            >
              Komisi, Fraksi, Dapil &amp; Jabatan (${totalRef})
            </button>
          </div>
        </div>

        <div id="dewan-tab-content"></div>
      </div>
    `;

    dom.main.querySelectorAll("[data-dewan-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextTab = btn.getAttribute("data-dewan-tab");
        if (nextTab === state.dewan.tab) return;
        state.dewan.tab = nextTab;
        state.dewan.confirmDeleteId = null;
        state.dewan.confirmDeleteRapat = false;
        state.dewan.confirmClearMeeting = false;
        state.dewan.refEditing = null;
        state.dewan.refConfirmDelete = null;
        closeSearchSuggestions();
        renderDewanView();
      });
    });

    if (activeTab === "absensi") {
      absensiMod.renderDewanAbsensiTab();
    } else if (activeTab === "master") {
      masterMod.renderDewanMasterTab();
    } else {
      referensiMod.renderDewanReferensiTab();
    }
  }

  masterMod = createDewanMasterModule(ctx, {
    renderDewanView: (...a) => renderDewanView(...a)
  });

  absensiMod = createDewanAbsensiModule(ctx, {
    renderDewanView: (...a) => renderDewanView(...a),
    openDewanDetailPage: (...a) => masterMod.openDewanDetailPage(...a)
  });

  referensiMod = createDewanReferensiModule(ctx, {
    renderDewanView: (...a) => renderDewanView(...a)
  });

  return {
    renderDewanView,
    renderDewanAvatar,
    openRapatFormPage: absensiMod.openRapatFormPage,
    renderRapatFormPageView: absensiMod.renderRapatFormPageView,
    renderDewanAbsensiTab: absensiMod.renderDewanAbsensiTab,
    syncDewanAbsensiLive: absensiMod.syncDewanAbsensiLive,
    renderDewanMasterTab: masterMod.renderDewanMasterTab,
    renderDewanMasterListOnly: masterMod.renderDewanMasterListOnly,
    renderDewanReferensiTab: referensiMod.renderDewanReferensiTab,
    renderDewanReferensiCardsOnly: referensiMod.renderDewanReferensiCardsOnly,
    openDewanDetailPage: masterMod.openDewanDetailPage,
    renderDewanDetailPageView: masterMod.renderDewanDetailPageView
  };
}
