import {
  icon, esc, safeUrl, copyTextToClipboard, renderInfoHint
} from "../utils.js";
import {
  bindLiveErrorClear, clearFormErrors, applyValidationErrors,
  sanitizePlainInput, validateMeaningfulText, validateOptionalUrl,
  validateOnlineForAction
} from "../validation.js";
import { CONSTANTS } from "../store.js";
import {
  getGowaConfig, getServerFonnteMeta, getWaProviderLabel,
  normalizeGowaTarget, testGowaConnection, fetchGowaGroups
} from "../gowa.js";

const { toISODate } = CONSTANTS;

export function createSettingsView(ctx) {
  const { store, state, dom, DEFAULT_CREST_SVG } = ctx;
  const navigate = (...a) => ctx.navigate(...a);
  const preserveScroll = (...a) => (ctx.preserveScroll ? ctx.preserveScroll(...a) : a[0]?.());
  const requestLeaveForm = (...a) => ctx.requestLeaveForm(...a);
  const setInlineNotice = (...a) => ctx.setInlineNotice(...a);
  const flashButtonLabel = (...a) => ctx.flashButtonLabel(...a);
  const openNewsComposer = (...a) => ctx.openNewsComposer(...a);
  const handleMoveItemStage = (...a) => ctx.handleMoveItemStage(...a);
  const copyPublicArticleLink = (...a) => ctx.copyPublicArticleLink(...a);

  function openOrgSettingsPage() {
    state.pengaturan = {
      returnView: state.view && state.view !== "pengaturan" ? state.view : (state.pengaturan.returnView || "dashboard")
    };
    navigate("pengaturan");
  }

  function renderOrgSettingsPageView() {
    const branding = store.getBranding();
    const cloud = store.getCloudStatus();
    const stats = store.getStats();
    const peliputCount = store.getPeliput().length;
    const dewanCount = store.getDewan().length;
    const rapatCount = store.getRapat().length;
    const gowaCfg = getGowaConfig();

    dom.main.innerHTML = `
      <div class="max-w-3xl mx-auto space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <button type="button" id="org-settings-back" class="btn-secondary text-xs py-1.5 px-3 min-h-[36px] shrink-0">
              ${icon("arrowLeft", "w-4 h-4")}
              <span>Kembali</span>
            </button>
            <div class="min-w-0">
              <h1 class="text-xl font-semibold tracking-tight text-slate-900 truncate">Pengaturan Instansi &amp; Cadangan Data</h1>
              <p class="mt-0.5 text-xs text-slate-500">Atur identitas DPRD, tautan Portal Publik, cadangan data JSON, dan otomatisasi WhatsApp (Fonnte tanpa server / GOWA).</p>
            </div>
          </div>
        </div>

        <form id="org-branding-form" novalidate class="bg-white border border-slate-300 rounded-lg shadow-panel p-5 sm:p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div class="flex items-center gap-3">
              <div class="w-11 h-11 rounded-lg bg-[#F4F7FC] flex items-center justify-center overflow-hidden border border-[#D4DFEE] shrink-0 p-1">
                ${branding.logoDataUrl
                  ? `<img src="${esc(branding.logoDataUrl)}" alt="Logo ${esc(branding.orgName)}" class="w-full h-full object-contain" />`
                  : DEFAULT_CREST_SVG}
              </div>
              <div class="flex items-center gap-1.5">
                <h2 class="text-sm font-bold text-slate-900">Identitas &amp; Logo DPRD</h2>
                ${renderInfoHint("Nama instansi, logo, dan domain Portal Publik dipakai pada header aplikasi, laporan PDF, serta tombol Salin Link berita.", "Penjelasan Identitas Instansi")}
              </div>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" id="btn-upload-logo" class="btn-secondary text-xs py-1.5 px-3 min-h-[34px]">
                ${icon("upload", "w-3.5 h-3.5")}
                <span>Unggah Logo</span>
              </button>
              ${branding.logoDataUrl ? `<button type="button" id="btn-remove-logo" class="btn-ghost text-xs text-red-700 hover:bg-red-50">Hapus</button>` : ""}
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div data-field-group>
              <label for="org-name-input" class="field-label">Nama Instansi / Unit</label>
              <input id="org-name-input" name="orgName" class="field-input" value="${esc(branding.orgName)}" placeholder="Humas DPRD" />
            </div>
            <div data-field-group>
              <label for="org-role-input" class="field-label">Divisi / Keterangan</label>
              <input id="org-role-input" name="roleLabel" class="field-input" value="${esc(branding.roleLabel)}" placeholder="Admin Sekretariat" />
            </div>
            <div data-field-group class="sm:col-span-2">
              <label for="org-portal-url-input" class="field-label">URL Portal Publik</label>
              <input id="org-portal-url-input" name="publicPortalUrl" type="url" class="field-input" value="${esc(branding.publicPortalUrl || "")}" placeholder="https://berita.dprd-brebes.pages.dev" />
              <p class="mt-1 text-[11.5px] ${branding.publicPortalUrl ? "text-emerald-700" : "text-amber-700"}">
                ${branding.publicPortalUrl
                  ? `Tautan publik aktif mengarah ke <strong>${esc(branding.publicPortalUrl)}</strong>.`
                  : "Belum diisi domain produksi — tombol Salin Link sementara memakai alamat pratinjau lokal."}
              </p>
            </div>
            <div class="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 flex items-start justify-between gap-3">
              <label for="org-show-agenda-publik" class="flex-1 cursor-pointer">
                <span class="block text-xs font-semibold text-slate-900">Tampilkan Agenda Mendatang di Portal Publik</span>
                <span class="block mt-0.5 text-[11.5px] text-slate-500">
                  Jika dimatikan, menu <strong>Agenda</strong>, daftar Agenda Mendatang di beranda, dan widget Agenda di Layar TV akan disembunyikan dari publik. Anda juga dapat mengatur visibilitas per jadwal di menu <strong>Jadwal Liputan</strong>.
                </span>
              </label>
              <input
                id="org-show-agenda-publik"
                name="tampilAgendaPublik"
                type="checkbox"
                ${branding.tampilAgendaPublik !== false ? "checked" : ""}
                class="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0F2942] focus:ring-[#0F2942] shrink-0 cursor-pointer"
              />
            </div>
          </div>

          <div class="flex justify-end pt-1">
            <button type="submit" class="btn-primary text-xs py-2 px-4 min-h-[36px]">
              ${icon("check", "w-3.5 h-3.5")}
              <span>Simpan Perubahan</span>
            </button>
          </div>
        </form>

        <section class="bg-white border border-slate-300 rounded-lg shadow-panel p-5 sm:p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div class="flex items-center gap-1.5">
              <h2 class="text-sm font-bold text-slate-900">Cadangan &amp; Pemulihan Data (JSON)</h2>
              ${renderInfoHint("Unduh salinan lengkap seluruh jadwal, berita, dewan, dan rapat ke berkas .json untuk arsip keamanan, atau pulihkan kembali secara aman.", "Penjelasan Cadangan Data JSON")}
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <input id="page-import-json-file" type="file" accept="application/json,.json" class="hidden" />
              <button type="button" id="page-import-json" data-tip="Impor berkas .json cadangan untuk memulihkan data tanpa menghapus data yang sudah ada." class="btn-secondary text-xs py-2 px-3 min-h-[36px]">
                ${icon("upload", "w-4 h-4")}
                <span>Pulihkan JSON</span>
              </button>
              <button type="button" id="page-export-json" data-tip="Unduh salinan cadangan seluruh database dalam format JSON." class="btn-primary text-xs py-2 px-3.5 min-h-[36px]">
                ${icon("download", "w-4 h-4")}
                <span>Unduh JSON</span>
              </button>
            </div>
          </div>

          <div id="backup-inline-status" class="hidden rounded-md border px-3.5 py-2.5 text-xs font-medium" role="status"></div>
          <div id="backup-import-preview" class="hidden rounded-md border border-parliament-200 bg-parliament-50/70 p-4 space-y-3"></div>

          <dl data-motion-stagger class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div class="rounded-md border border-slate-200 bg-slate-50 p-3">
              <dt class="text-xs text-slate-500">Jadwal &amp; Berita</dt>
              <dd data-motion-count="${stats.total}" class="mt-1 text-lg font-bold text-slate-900 tabular-nums">${stats.total}</dd>
            </div>
            <div class="rounded-md border border-slate-200 bg-slate-50 p-3">
              <dt class="text-xs text-slate-500">Tim Peliput</dt>
              <dd data-motion-count="${peliputCount}" class="mt-1 text-lg font-bold text-slate-900 tabular-nums">${peliputCount}</dd>
            </div>
            <div class="rounded-md border border-slate-200 bg-slate-50 p-3">
              <dt class="text-xs text-slate-500">Anggota Dewan</dt>
              <dd data-motion-count="${dewanCount}" class="mt-1 text-lg font-bold text-slate-900 tabular-nums">${dewanCount}</dd>
            </div>
            <div class="rounded-md border border-slate-200 bg-slate-50 p-3">
              <dt class="text-xs text-slate-500">Agenda Rapat</dt>
              <dd data-motion-count="${rapatCount}" class="mt-1 text-lg font-bold text-slate-900 tabular-nums">${rapatCount}</dd>
            </div>
          </dl>
        </section>

        <form id="gowa-settings-form" novalidate class="bg-white border border-slate-300 rounded-lg shadow-panel p-5 sm:p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <div class="flex items-center gap-1.5">
                <h2 class="text-sm font-bold text-slate-900">Otomatisasi WhatsApp (Tanpa Server / Mandiri)</h2>
                ${renderInfoHint("Kirim jadwal liputan otomatis ke WA pribadi peliput & Grup WA. Pilih Fonnte agar langsung jalan tanpa menyewa server/Docker.", "Otomatisasi WhatsApp")}
              </div>
              <p class="text-xs text-slate-500 mt-0.5">Gunakan <strong>Fonnte</strong> (tanpa server, cukup tempel token perangkat) atau server mandiri <strong>GOWA</strong>.</p>
            </div>
            <label class="inline-flex items-center gap-2 text-xs font-semibold text-parliament-900 cursor-pointer">
              <input id="gowa-enabled" name="enabled" type="checkbox" ${gowaCfg.enabled ? "checked" : ""} class="rounded border-slate-300 text-parliament-900 focus:ring-parliament-900" />
              <span>Aktifkan Otomatisasi WA</span>
            </label>
          </div>

          <div id="gowa-settings-status" class="hidden rounded-md border px-3.5 py-2.5 text-xs font-medium" role="status"></div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div data-field-group class="sm:col-span-2">
              <label for="wa-provider-select" class="field-label">Layanan Pengirim WhatsApp</label>
              <select id="wa-provider-select" name="provider" class="field-input font-medium">
                <option value="fonnte" ${gowaCfg.provider !== "gowa" ? "selected" : ""}>Fonnte — Tanpa Server / Cloud (Disarankan, dukung Chat Pribadi + Grup WA)</option>
                <option value="gowa" ${gowaCfg.provider === "gowa" ? "selected" : ""}>GOWA — Server Mandiri (Docker / VPS Sendiri)</option>
              </select>
            </div>

            <div data-field-group id="fonnte-token-wrap" class="sm:col-span-2 ${gowaCfg.provider === "gowa" ? "hidden" : ""}">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label for="fonnte-token-input" class="field-label mb-0">
                  Token Perangkat Fonnte ${gowaCfg.serverConfigured ? '<span class="text-emerald-700 font-normal">(Server Aktif · Opsional)</span>' : '<span class="text-red-600">*</span>'}
                </label>
                <a href="https://md.fonnte.com/new/device.php" target="_blank" rel="noopener noreferrer" class="text-xs font-semibold text-parliament-900 hover:underline">Buka Dashboard Fonnte &rarr;</a>
              </div>
              ${gowaCfg.serverConfigured ? `
                <div class="mb-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11.5px] text-emerald-900">
                  <strong>Token Server Aktif:</strong> Pengiriman Fonnte sudah aktif terpusat di server (bukan lokal browser). Kolom token di bawah boleh dikosongkan kecuali ingin memakai perangkat lain.
                </div>
              ` : ""}
              <input id="fonnte-token-input" name="fonnteToken" type="password" autocomplete="off" maxlength="200" value="${esc(gowaCfg.fonnteToken || "")}" placeholder="${gowaCfg.serverConfigured ? "Opsional: kosongkan untuk memakai Token Server" : "Tempel Device Token dari menu Device di dashboard Fonnte"}" class="field-input font-mono text-xs" />
              <p class="mt-1 text-[11.5px] text-slate-500">Pengaturan WhatsApp disinkronkan ke cloud admin (Firestore + server secret <code class="font-mono">FONNTE_TOKEN</code>), tidak hanya tersimpan lokal di satu browser.</p>
            </div>

            <div data-field-group id="gowa-mode-wrap" class="${gowaCfg.provider !== "gowa" ? "hidden" : ""}">
              <label for="gowa-mode" class="field-label">Mode Koneksi GOWA</label>
              <select id="gowa-mode" name="mode" class="field-input">
                <option value="direct" ${gowaCfg.mode === "direct" ? "selected" : ""}>Server GOWA Langsung (Lokal / VPS)</option>
                <option value="proxy" ${gowaCfg.mode === "proxy" ? "selected" : ""}>Proxy Cloudflare Pages (/api/gowa)</option>
              </select>
            </div>
            <div data-field-group id="gowa-device-wrap" class="${gowaCfg.provider !== "gowa" ? "hidden" : ""}">
              <label for="gowa-device-id" class="field-label">Device ID (Opsional, Multi-Device)</label>
              <input id="gowa-device-id" name="deviceId" type="text" maxlength="100" value="${esc(gowaCfg.deviceId)}" placeholder="Kosongkan jika 1 perangkat" class="field-input" />
            </div>
            <div data-field-group id="gowa-direct-url-wrap" class="${gowaCfg.provider !== "gowa" || gowaCfg.mode === "proxy" ? "hidden" : ""}">
              <label for="gowa-base-url" class="field-label">URL Server GOWA</label>
              <input id="gowa-base-url" name="baseUrl" type="url" maxlength="300" value="${esc(gowaCfg.baseUrl)}" placeholder="http://localhost:3000" class="field-input font-mono text-xs" />
            </div>
            <div data-field-group id="gowa-direct-auth-wrap" class="${gowaCfg.provider !== "gowa" || gowaCfg.mode === "proxy" ? "hidden" : ""}">
              <label for="gowa-basic-auth" class="field-label">Basic Auth (username:password)</label>
              <input id="gowa-basic-auth" name="basicAuth" type="password" autocomplete="off" maxlength="160" value="${esc(gowaCfg.basicAuth)}" placeholder="humas:sandi (opsional)" class="field-input font-mono text-xs" />
            </div>

            <div data-field-group class="sm:col-span-2">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label for="gowa-group-jid" class="field-label mb-0">Grup WA Default Tim Humas (ID @g.us — Opsional)</label>
                <button type="button" id="gowa-fetch-groups-btn" class="text-xs font-semibold text-parliament-900 hover:underline">Muat Daftar Grup WA</button>
              </div>
              <input id="gowa-group-jid" name="defaultGroupJid" type="text" maxlength="120" value="${esc(gowaCfg.defaultGroupJid)}" placeholder="120363040656010581@g.us" class="field-input font-mono text-xs" />
              <select id="gowa-groups-select" class="hidden mt-2 field-input text-xs"></select>
              <input id="gowa-group-name" name="defaultGroupName" type="hidden" value="${esc(gowaCfg.defaultGroupName)}" />
            </div>
          </div>

          <div class="space-y-2 pt-1">
            <label class="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input id="gowa-auto-schedule" name="autoSendOnSchedule" type="checkbox" ${gowaCfg.autoSendOnSchedule ? "checked" : ""} class="mt-0.5 rounded border-slate-300 text-parliament-900" />
              <span>Aktifkan pengiriman WA otomatis saat membuat <strong>Jadwal Liputan baru</strong></span>
            </label>
            <div class="pl-6 space-y-1.5">
              <label class="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
                <input id="wa-auto-personal" name="autoSendPersonal" type="checkbox" ${gowaCfg.autoSendPersonal !== false ? "checked" : ""} class="mt-0.5 rounded border-slate-300 text-parliament-900" />
                <span>Kirim ke <strong>Chat Pribadi Peliput</strong> yang ditugaskan (nomor diambil dari Tim Peliput)</span>
              </label>
              <label class="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
                <input id="wa-auto-group" name="autoSendGroup" type="checkbox" ${gowaCfg.autoSendGroup !== false ? "checked" : ""} class="mt-0.5 rounded border-slate-300 text-parliament-900" />
                <span>Kirim juga ke <strong>Grup WA Default</strong> jika terisi</span>
              </label>
            </div>
            <label class="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input id="gowa-auto-publish" name="autoBroadcastOnPublish" type="checkbox" ${gowaCfg.autoBroadcastOnPublish ? "checked" : ""} class="mt-0.5 rounded border-slate-300 text-parliament-900" />
              <span>Siarkan otomatis <strong>foto + judul + tautan Portal Publik</strong> ke Grup WA saat berita dipublikasikan</span>
            </label>
          </div>

          <div id="gowa-webhook-box" class="${gowaCfg.provider !== "gowa" ? "hidden " : ""}rounded-md border border-slate-200 bg-zinc-50 p-3.5 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-1.5">
                <div class="text-xs font-bold text-zinc-950">Bot WhatsApp 2-Arah (GOWA)</div>
                ${renderInfoHint("URL Webhook menerima balasan peliput dari WA (SIAP/OTW/SELESAI/KENDALA) untuk langsung mengupdate status liputan di dashboard.", "Cara kerja Bot WA 2-Arah")}
              </div>
              <button type="button" id="gowa-copy-webhook-btn" data-tip="Salin alamat endpoint webhook untuk ditempel di pengaturan server GOWA." class="text-xs font-semibold text-zinc-950 hover:underline">Salin URL Webhook</button>
            </div>
            <div class="font-mono text-[11.5px] bg-white border border-slate-200 rounded px-2.5 py-1.5 text-slate-700 break-all" id="gowa-webhook-url-text">${esc(`${window.location.origin}/api/gowa-webhook`)}</div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
            <button type="button" id="gowa-test-btn" class="btn-secondary text-xs py-2 px-3 min-h-[36px]">
              ${icon("activity", "w-3.5 h-3.5")}
              <span id="gowa-test-btn-label">Uji Koneksi ${esc(getWaProviderLabel(gowaCfg))}</span>
            </button>
            <button type="submit" class="btn-primary text-xs py-2 px-4 min-h-[36px]">
              ${icon("check", "w-3.5 h-3.5")}
              <span>Simpan Konfigurasi WA</span>
            </button>
          </div>
        </form>

        <section class="bg-white border border-slate-300 rounded-lg shadow-panel p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="min-w-0">
            <h2 class="text-sm font-bold text-slate-900">Sesi Akun Admin</h2>
            <p class="text-xs text-slate-600 mt-0.5 truncate">
              Masuk sebagai: <strong class="text-slate-900">${esc(cloud.operatorEmail || "-")}</strong>
            </p>
          </div>
          <button type="button" id="btn-page-logout" class="btn-secondary text-xs text-red-700 border-red-300 hover:bg-red-50 shrink-0">
            ${icon("logOut", "w-3.5 h-3.5")}
            <span>Keluar Sesi</span>
          </button>
        </section>
      </div>
    `;

    dom.main.querySelector("#org-settings-back")?.addEventListener("click", () => {
      requestLeaveForm(() => navigate(state.pengaturan.returnView || "dashboard"));
    });

    dom.main.querySelector("#btn-upload-logo")?.addEventListener("click", () => {
      dom.logoFileInput.value = "";
      dom.logoFileInput.click();
    });

    dom.main.querySelector("#btn-remove-logo")?.addEventListener("click", () => {
      const prevPath = store.getBranding().logoPath;
      if (prevPath) store.removeDewanPhoto(prevPath).catch(() => {});
      store.updateBranding({ logoDataUrl: "", logoUrl: "", logoPath: "" });
      setInlineNotice("Logo khusus dihapus, kembali menggunakan lambang bawaan DPRD.", { tone: "info", autoHideMs: 3000 });
      renderOrgSettingsPageView();
    });

    const orgForm = dom.main.querySelector("#org-branding-form");
    bindLiveErrorClear(orgForm);
    orgForm?.addEventListener("input", () => { state.dirtyForm = true; });
    orgForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      const offlineErr = validateOnlineForAction("menyimpan pengaturan instansi");
      if (offlineErr) {
        setInlineNotice(offlineErr, { tone: "warning", autoHideMs: 4500 });
        return;
      }
      const fd = new FormData(e.currentTarget);
      const orgName = sanitizePlainInput(fd.get("orgName"));
      const roleLabel = sanitizePlainInput(fd.get("roleLabel"));
      const publicPortalUrl = sanitizePlainInput(fd.get("publicPortalUrl"));
      const tampilAgendaPublik = Boolean(orgForm.querySelector("#org-show-agenda-publik")?.checked);
      const ok = applyValidationErrors(orgForm, {
        "#org-name-input": validateMeaningfulText(orgName, "Nama instansi", { min: 2, max: 120 }),
        "#org-role-input": validateMeaningfulText(roleLabel, "Divisi / keterangan", { min: 2, max: 120 }),
        "#org-portal-url-input": validateOptionalUrl(publicPortalUrl, "URL Portal Publik", { max: 500 })
      });
      if (!ok) return;
      state.dirtyForm = false;
      store.updateBranding({ orgName, roleLabel, publicPortalUrl, tampilAgendaPublik });
      flashButtonLabel(orgForm.querySelector('button[type="submit"]'), "Tersimpan");
      setInlineNotice(
        tampilAgendaPublik
          ? "Pengaturan instansi tersimpan — Agenda Mendatang ditampilkan di Portal Publik."
          : "Pengaturan instansi tersimpan — Agenda Mendatang disembunyikan dari Portal Publik.",
        { tone: "success", autoHideMs: 3400 }
      );
    });

    dom.main.querySelector("#page-export-json")?.addEventListener("click", (e) => {
      const payload = store.exportBackupPayload();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const filename = `cadangan-humas-dprd-${toISODate(new Date())}.json`;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      flashButtonLabel(e.currentTarget, "Terunduh");
      setInlineNotice(`Cadangan data berhasil diunduh (${filename}).`, { tone: "success", autoHideMs: 3200 });
    });

    const importFileInput = dom.main.querySelector("#page-import-json-file");
    const importPreviewEl = dom.main.querySelector("#backup-import-preview");
    const backupStatusEl = dom.main.querySelector("#backup-inline-status");
    let pendingBackup = null;

    const showBackupStatus = (msg, tone = "info") => {
      if (!backupStatusEl) return;
      if (!msg) {
        backupStatusEl.classList.add("hidden");
        backupStatusEl.textContent = "";
        return;
      }
      const cls = tone === "error"
        ? "bg-red-50 border-red-300 text-red-900"
        : tone === "success"
          ? "bg-emerald-50 border-emerald-300 text-emerald-900"
          : "bg-amber-50 border-amber-300 text-amber-900";
      backupStatusEl.className = `rounded-md border px-3.5 py-2.5 text-xs font-medium ${cls}`;
      backupStatusEl.textContent = msg;
    };

    dom.main.querySelector("#page-import-json")?.addEventListener("click", () => {
      const offlineErr = validateOnlineForAction("memulihkan cadangan data ke server");
      if (offlineErr) {
        showBackupStatus(offlineErr, "warning");
        return;
      }
      if (importFileInput) {
        importFileInput.value = "";
        importFileInput.click();
      }
    });

    importFileInput?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      showBackupStatus("");
      if (!/\.json$/i.test(file.name) && file.type && !file.type.includes("json")) {
        showBackupStatus("Berkas harus berformat .json hasil ekspor cadangan.", "error");
        return;
      }
      try {
        const text = await file.text();
        const parsed = store.parseBackupPayload(text);
        if (!parsed.ok) {
          pendingBackup = null;
          importPreviewEl?.classList.add("hidden");
          showBackupStatus(parsed.error, "error");
          return;
        }
        pendingBackup = parsed;
        if (importPreviewEl) {
          importPreviewEl.innerHTML = `
            <div class="text-xs text-parliament-900 space-y-1">
              <div class="font-bold">Konfirmasi Pemulihan Cadangan: ${esc(file.name)}</div>
              <p class="text-slate-700">
                Terbaca <strong>${parsed.counts.items}</strong> jadwal/berita, <strong>${parsed.counts.peliput}</strong> peliput, <strong>${parsed.counts.dewan}</strong> anggota dewan, dan <strong>${parsed.counts.rapat}</strong> agenda rapat. Data akan digabung aman berdasarkan ID (data lain yang sudah ada tidak terhapus).
              </p>
            </div>
            <div class="flex flex-wrap items-center justify-end gap-2">
              <button type="button" id="backup-import-cancel" class="btn-secondary text-xs py-1.5 px-3 min-h-[32px]">Batal</button>
              <button type="button" id="backup-import-apply" class="btn-primary text-xs py-1.5 px-3.5 min-h-[32px]">Terapkan Pemulihan</button>
            </div>
          `;
          importPreviewEl.classList.remove("hidden");
          importPreviewEl.querySelector("#backup-import-cancel")?.addEventListener("click", () => {
            pendingBackup = null;
            importPreviewEl.classList.add("hidden");
          });
          importPreviewEl.querySelector("#backup-import-apply")?.addEventListener("click", async (ev) => {
            if (!pendingBackup) return;
            const applyBtn = ev.currentTarget;
            applyBtn.disabled = true;
            applyBtn.textContent = "Memulihkan...";
            const res = await store.restoreBackupPayload(pendingBackup.data);
            pendingBackup = null;
            importPreviewEl.classList.add("hidden");
            if (res.ok) {
              store.logActivity({
                aksi: "restore_backup",
                modul: "Cadangan Data",
                targetLabel: file.name,
                detail: `Pemulihan ${res.restored.items} berita/jadwal, ${res.restored.dewan} dewan, ${res.restored.rapat} rapat`
              });
              showBackupStatus(
                `Pemulihan selesai (${res.restored.items} berita/jadwal, ${res.restored.peliput} peliput, ${res.restored.dewan} dewan, ${res.restored.rapat} rapat).`,
                "success"
              );
            } else {
              showBackupStatus(
                `Pemulihan selesai sebagian (${res.failed} dokumen gagal sinkron ke server). Periksa koneksi lalu coba lagi.`,
                "warning"
              );
            }
          });
        }
      } catch {
        showBackupStatus("Gagal membaca berkas cadangan JSON.", "error");
      }
    });

    const gowaForm = dom.main.querySelector("#gowa-settings-form");
    const waProviderSel = dom.main.querySelector("#wa-provider-select");
    const fonnteTokenWrap = dom.main.querySelector("#fonnte-token-wrap");
    const gowaModeWrap = dom.main.querySelector("#gowa-mode-wrap");
    const gowaDeviceWrap = dom.main.querySelector("#gowa-device-wrap");
    const gowaModeSel = dom.main.querySelector("#gowa-mode");
    const gowaDirectUrlWrap = dom.main.querySelector("#gowa-direct-url-wrap");
    const gowaDirectAuthWrap = dom.main.querySelector("#gowa-direct-auth-wrap");
    const gowaWebhookBox = dom.main.querySelector("#gowa-webhook-box");
    const gowaTestBtnLabel = dom.main.querySelector("#gowa-test-btn-label");
    const gowaStatusEl = dom.main.querySelector("#gowa-settings-status");
    const gowaGroupsSel = dom.main.querySelector("#gowa-groups-select");
    const gowaGroupJidInput = dom.main.querySelector("#gowa-group-jid");
    const gowaGroupNameInput = dom.main.querySelector("#gowa-group-name");

    const showGowaSettingsStatus = (msg, tone = "info") => {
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

    const readGowaFormValues = () => ({
      enabled: Boolean(gowaForm?.querySelector("#gowa-enabled")?.checked),
      provider: waProviderSel?.value === "gowa" ? "gowa" : "fonnte",
      fonnteToken: String(gowaForm?.querySelector("#fonnte-token-input")?.value || "").trim(),
      mode: gowaModeSel?.value === "proxy" ? "proxy" : "direct",
      proxyUrl: "/api/gowa",
      baseUrl: sanitizePlainInput(gowaForm?.querySelector("#gowa-base-url")?.value).replace(/\/+$/g, ""),
      basicAuth: String(gowaForm?.querySelector("#gowa-basic-auth")?.value || "").trim(),
      deviceId: sanitizePlainInput(gowaForm?.querySelector("#gowa-device-id")?.value),
      defaultGroupJid: sanitizePlainInput(gowaGroupJidInput?.value),
      defaultGroupName: sanitizePlainInput(gowaGroupNameInput?.value),
      autoSendOnSchedule: Boolean(gowaForm?.querySelector("#gowa-auto-schedule")?.checked),
      autoSendPersonal: Boolean(gowaForm?.querySelector("#wa-auto-personal")?.checked),
      autoSendGroup: Boolean(gowaForm?.querySelector("#wa-auto-group")?.checked),
      autoBroadcastOnPublish: Boolean(gowaForm?.querySelector("#gowa-auto-publish")?.checked)
    });

    const syncWaProviderFields = () => {
      const isGowa = waProviderSel?.value === "gowa";
      const isProxy = gowaModeSel?.value === "proxy";
      fonnteTokenWrap?.classList.toggle("hidden", isGowa);
      gowaModeWrap?.classList.toggle("hidden", !isGowa);
      gowaDeviceWrap?.classList.toggle("hidden", !isGowa);
      gowaDirectUrlWrap?.classList.toggle("hidden", !isGowa || isProxy);
      gowaDirectAuthWrap?.classList.toggle("hidden", !isGowa || isProxy);
      gowaWebhookBox?.classList.toggle("hidden", !isGowa);
      if (gowaTestBtnLabel) {
        gowaTestBtnLabel.textContent = `Uji Koneksi ${isGowa ? "GOWA" : "Fonnte"}`;
      }
    };

    waProviderSel?.addEventListener("change", syncWaProviderFields);
    gowaModeSel?.addEventListener("change", syncWaProviderFields);

    gowaGroupsSel?.addEventListener("change", () => {
      const opt = gowaGroupsSel.selectedOptions?.[0];
      if (!opt || !opt.value) return;
      if (gowaGroupJidInput) gowaGroupJidInput.value = opt.value;
      if (gowaGroupNameInput) gowaGroupNameInput.value = opt.getAttribute("data-group-name") || "";
    });

    dom.main.querySelector("#gowa-copy-webhook-btn")?.addEventListener("click", async (ev) => {
      const url = `${window.location.origin}/api/gowa-webhook`;
      if (await copyTextToClipboard(url)) {
        flashButtonLabel(ev.currentTarget, "Tersalin");
        setInlineNotice("URL Webhook GOWA berhasil disalin ke papan klip.", { tone: "success", autoHideMs: 2800 });
      }
    });

    dom.main.querySelector("#gowa-test-btn")?.addEventListener("click", async (ev) => {
      const btn = ev.currentTarget;
      const cfgNow = readGowaFormValues();
      const prov = getWaProviderLabel(cfgNow);
      btn.disabled = true;
      showGowaSettingsStatus(`Menguji koneksi ${prov}...`, "info");
      try {
        const authToken = await store.getOperatorAuthToken();
        const res = await testGowaConnection(cfgNow, authToken);
        const count = res.devices.length;
        const first = res.devices[0] || res.deviceInfo;
        const firstName = first?.name || first?.device || first?.jid || "";
        const deviceNum = first?.device && first?.name && first.device !== first.name ? ` · ${first.device}` : "";
        const pkgInfo = first?.package ? ` · Paket ${first.package}` : "";
        const quotaInfo = first?.quota !== undefined && first?.quota !== "" ? ` · Sisa kuota: ${first.quota}` : "";
        showGowaSettingsStatus(
          count > 0
            ? `Terhubung ke ${prov} (${firstName || `${count} perangkat aktif`}${deviceNum}${pkgInfo}${quotaInfo}).`
            : `${prov} merespons (${firstName || "perangkat"}${deviceNum}${quotaInfo}), tetapi status WhatsApp sedang terputus (disconnect). Buka md.fonnte.com → menu Device → klik Connect lalu scan ulang QR WhatsApp.`,
          count > 0 ? "success" : "info"
        );
      } catch (err) {
        showGowaSettingsStatus(err?.message || `Gagal terhubung ke ${prov}.`, "error");
      } finally {
        btn.disabled = false;
      }
    });

    dom.main.querySelector("#gowa-fetch-groups-btn")?.addEventListener("click", async (ev) => {
      const btn = ev.currentTarget;
      const cfgNow = readGowaFormValues();
      const prov = getWaProviderLabel(cfgNow);
      btn.disabled = true;
      showGowaSettingsStatus(`Mengambil daftar grup WhatsApp dari ${prov}...`, "info");
      try {
        const authToken = await store.getOperatorAuthToken();
        const groups = await fetchGowaGroups(cfgNow, authToken);
        if (!groups.length) {
          showGowaSettingsStatus(`Tidak ditemukan grup WhatsApp pada perangkat ${prov} yang terhubung.`, "info");
          return;
        }
        if (gowaGroupsSel) {
          gowaGroupsSel.innerHTML = [
            `<option value="">Pilih Grup WA Tim Humas (${groups.length} grup ditemukan)...</option>`,
            ...groups.map((g) => `<option value="${esc(g.jid)}" data-group-name="${esc(g.name)}">${esc(g.name)}${g.participantCount ? ` (${g.participantCount} anggota)` : ""} — ${esc(g.jid)}</option>`)
          ].join("");
          gowaGroupsSel.classList.remove("hidden");
        }
        showGowaSettingsStatus(`Berhasil memuat ${groups.length} grup WhatsApp. Pilih grup pada dropdown di bawah.`, "success");
      } catch (err) {
        showGowaSettingsStatus(err?.message || `Gagal memuat grup WhatsApp dari ${prov}.`, "error");
      } finally {
        btn.disabled = false;
      }
    });

    gowaForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const cfgNow = readGowaFormValues();
      const prov = getWaProviderLabel(cfgNow);
      const serverMeta = getServerFonnteMeta();
      if (cfgNow.enabled && cfgNow.provider === "fonnte" && cfgNow.fonnteToken.length < 8 && !serverMeta.serverConfigured) {
        showGowaSettingsStatus("Masukkan Token Perangkat Fonnte terlebih dahulu sebelum mengaktifkan otomatisasi WA.", "error");
        return;
      }
      if (cfgNow.enabled && cfgNow.provider === "gowa" && cfgNow.mode === "direct" && !/^https?:\/\/[^\s]+$/i.test(cfgNow.baseUrl)) {
        showGowaSettingsStatus("Masukkan URL server GOWA yang valid (diawali http:// atau https://).", "error");
        return;
      }
      if (cfgNow.defaultGroupJid && !normalizeGowaTarget(cfgNow.defaultGroupJid)) {
        showGowaSettingsStatus("Format ID grup default tidak valid (contoh: 120363040656010581@g.us).", "error");
        return;
      }
      const submitBtn = gowaForm.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;
      try {
        const res = await store.saveWhatsAppConfig(cfgNow);
        if (res?.synced) {
          showGowaSettingsStatus(`Konfigurasi WhatsApp (${prov}) tersinkron ke Cloud Firestore untuk semua perangkat admin.`, "success");
          setInlineNotice(`Konfigurasi WhatsApp (${prov}) tersinkron ke cloud.`, { tone: "success", autoHideMs: 3200 });
        } else if (serverMeta.serverConfigured) {
          showGowaSettingsStatus(
            `Konfigurasi WhatsApp (${prov}) tersimpan & Token Server aktif terpusat. Deploy firestore.rules terbaru agar perubahan opsi/grup juga sinkron antar perangkat.`,
            "success"
          );
          setInlineNotice(`Konfigurasi WhatsApp (${prov}) tersimpan.`, { tone: "success", autoHideMs: 3500 });
        } else {
          showGowaSettingsStatus(
            `Konfigurasi tersimpan sementara. Deploy firestore.rules terbaru (koleksi pengaturan_operasional) agar tersinkron ke semua perangkat admin.`,
            "info"
          );
          setInlineNotice(`Konfigurasi WhatsApp (${prov}) tersimpan.`, { tone: "info", autoHideMs: 3500 });
        }
        flashButtonLabel(submitBtn, "Tersimpan");
      } catch (err) {
        showGowaSettingsStatus(err?.message || "Gagal menyimpan konfigurasi WhatsApp.", "error");
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });

    dom.main.querySelector("#btn-page-logout")?.addEventListener("click", async () => {
      await store.signOutFirebaseOperator();
    });
  }


  return { openOrgSettingsPage, renderOrgSettingsPageView };
}
