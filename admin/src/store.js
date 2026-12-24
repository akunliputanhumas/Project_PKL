import { APP_CONFIG } from "./config.js";
import {
  firebaseClient,
  supabaseClient,
  slugifyId as cloudSlugifyId,
  buildDewanPhotoPath,
  compressPhotoFile
} from "./firebase.js";
import {
  applyRemoteGowaConfig,
  resetRemoteGowaConfig,
  refreshServerFonnteStatus,
  saveGowaConfig
} from "./gowa.js";
import { clearLegacyChatbotStorage } from "./chatbot/config.js";

const global = window;
const DPRDCloud = {
  slugifyId: cloudSlugifyId,
  buildDewanPhotoPath,
  compressPhotoFile,
  firebase: firebaseClient,
  supabase: supabaseClient
};

  const SCHEMA_VERSION = 5;

  const STORAGE_KEYS = {
    ITEMS: "dprd_prod_items_v1",
    PELIPUT: "dprd_prod_peliput_v1",
    DRESSCODES: "dprd_prod_dresscodes_v1",
    DEWAN: "dprd_prod_dewan_v1",
    DEWAN_META: "dprd_prod_dewan_meta_v1",
    RAPAT: "dprd_prod_rapat_v1",
    ABSENSI: "dprd_prod_absensi_v1",
    BRANDING: "dprd_prod_branding_v1"
  };

  const DEFAULT_BRANDING = {
    orgName: String(APP_CONFIG.APP?.orgName || "DPRD Kabupaten Brebes").trim(),
    subtitle: "Divisi Humas",
    roleLabel: String(APP_CONFIG.APP?.roleLabel || "Divisi Humas").trim(),
    logoDataUrl: "",
    logoUrl: "",
    logoPath: "",
    publicPortalUrl: String(APP_CONFIG.APP?.publicPortalUrl || "").trim(),
    tampilAgendaPublik: true
  };

  const JENIS_RAPAT_PRESETS = [
    "Rapat Paripurna",
    "Pimpinan DPRD",
    "Komisi I",
    "Komisi II",
    "Komisi III",
    "Komisi IV",
    "Badan Musyawarah (Bamus)",
    "Badan Anggaran (Banggar)",
    "Bapemperda",
    "Badan Kehormatan",
    "Rapat Gabungan Komisi",
    "Lainnya"
  ];

  const STAGES = ["Terjadwal", "Publikasi"];

  const DEWAN_KOMISI = [
    "Pimpinan DPRD",
    "Komisi I (Bidang Hukum & Pemerintahan)",
    "Komisi II (Bidang Ekonomi & Keuangan)",
    "Komisi III (Bidang Pembangunan)",
    "Komisi IV (Bidang Kesejahteraan Rakyat)"
  ];

  const DEWAN_FRAKSI = [
    "Fraksi PDI Perjuangan",
    "Fraksi PKB",
    "Fraksi Gerindra",
    "Fraksi Golkar",
    "Fraksi PKS",
    "Fraksi PAN-Demokrat",
    "Fraksi PPP dan NasDem"
  ];

  const DEWAN_DAPIL = [
    "Dapil I (Brebes, Jatibarang, Songgom)",
    "Dapil II (Bumiayu, Paguyangan, Sirampog, Tonjong)",
    "Dapil III (Bantarkawung, Larangan, Salem)",
    "Dapil IV (Banjarharjo, Ketanggungan)",
    "Dapil V (Kersana, Losari, Tanjung)",
    "Dapil VI (Bulakamba, Wanasari)"
  ];

  const DEWAN_JABATAN = [
    "Ketua DPRD",
    "Wakil Ketua I",
    "Wakil Ketua II",
    "Wakil Ketua III",
    "Ketua Komisi I",
    "Wakil Ketua Komisi I",
    "Sekretaris Komisi I",
    "Ketua Komisi II",
    "Wakil Ketua Komisi II",
    "Sekretaris Komisi II",
    "Ketua Komisi III",
    "Wakil Ketua Komisi III",
    "Sekretaris Komisi III",
    "Ketua Komisi IV",
    "Wakil Ketua Komisi IV",
    "Sekretaris Komisi IV",
    "Ketua Fraksi",
    "Wakil Ketua Fraksi",
    "Sekretaris Fraksi",
    "Bendahara Fraksi",
    "Anggota"
  ];

  const DEWAN_META_TYPES = ["komisi", "fraksi", "dapil", "jabatan"];

  function getDewanJabatanRank(member) {
    const j = String(member?.jabatan || "").trim().toLowerCase();
    const k = String(member?.komisi || "").trim().toLowerCase();
    if (/^ketua\s+dprd\b/.test(j) || (j === "ketua" && k.includes("pimpinan"))) return 1;
    if (/wakil\s+ketua\s+(i|1)(\s+dprd)?\b/.test(j)) return 2;
    if (/wakil\s+ketua\s+(ii|2)(\s+dprd)?\b/.test(j)) return 3;
    if (/wakil\s+ketua\s+(iii|3)(\s+dprd)?\b/.test(j)) return 4;
    if (/wakil\s+ketua(\s+dprd)?$/.test(j) && k.includes("pimpinan")) return 5;
    const komMatch = j.match(/^(ketua|wakil\s+ketua|sekretaris)\s+komisi\s+(iv|iii|ii|i|4|3|2|1)\b/);
    if (komMatch) {
      const roleOff = komMatch[1] === "ketua" ? 0 : komMatch[1].startsWith("wakil") ? 1 : 2;
      const komMap = { i: 0, "1": 0, ii: 3, "2": 3, iii: 6, "3": 6, iv: 9, "4": 9 };
      return 10 + (komMap[komMatch[2]] ?? 12) + roleOff;
    }
    if (/^ketua\s+komisi\b/.test(j)) return 22;
    if (/^wakil\s+ketua\s+komisi\b/.test(j)) return 23;
    if (/^sekretaris\s+komisi\b/.test(j)) return 24;
    if (/^ketua\s+fraksi\b/.test(j)) return 30;
    if (/^wakil\s+ketua\s+fraksi\b/.test(j)) return 31;
    if (/^sekretaris\s+fraksi\b/.test(j)) return 32;
    if (/^bendahara\s+fraksi\b/.test(j)) return 33;
    if (j === "anggota" || j === "anggota dprd") return 40;
    return 50;
  }

  function isDewanPimpinan(member) {
    if (!member) return false;
    const k = String(member.komisi || "").trim().toLowerCase();
    const j = String(member.jabatan || "").trim().toLowerCase();
    if (k.includes("pimpinan")) return true;
    if (/^ketua\s+dprd\b/.test(j)) return true;
    if (/^wakil\s+ketua(\s+(i|ii|iii|1|2|3|dprd))?(\s+dprd)?$/.test(j)) return true;
    return false;
  }

  function matchesKomisiFilter(memberKomisi, targetKomisi) {
    const mk = String(memberKomisi || "").trim().toLowerCase();
    const tk = String(targetKomisi || "").trim().toLowerCase();
    if (!tk || tk === "semua") return true;
    if (mk === tk) return true;
    return mk.startsWith(`${tk} (`) || mk.startsWith(`${tk} -`) || mk.startsWith(`${tk}:`);
  }

  function compareDewanByJabatan(a, b) {
    const ra = getDewanJabatanRank(a);
    const rb = getDewanJabatanRank(b);
    if (ra !== rb) return ra - rb;
    return String(a?.nama || "").localeCompare(String(b?.nama || ""), "id");
  }

  const ABSENSI_STATUS = ["Belum Hadir", "Hadir", "Izin", "Sakit"];

  const DEFAULT_CATEGORY_SUGGESTIONS = [
    "Paripurna",
    "Komisi I",
    "Komisi II",
    "Komisi III",
    "Komisi IV",
    "Bamus",
    "Banggar",
    "Bapemperda",
    "Badan Kehormatan",
    "Kunjungan Kerja",
    "Reses",
    "Audiensi",
    "Umum"
  ];

  const DEFAULT_DRESSCODE_SUGGESTIONS = [
    "PSL (Jas Lengkap)",
    "PSR (Sipil Resmi)",
    "Batik Lengan Panjang",
    "PDH Humas / Khaki",
    "Kemeja Putih & Gelap",
    "Pakaian Lapangan / Bebas Rapi"
  ];

  function toISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getMondayOfWeek(referenceDate) {
    const d = new Date(referenceDate);
    d.setHours(0, 0, 0, 0);
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return d;
  }

  function addDays(date, days) {
    const copy = new Date(date);
    copy.setDate(copy.getDate() + days);
    return copy;
  }

  function slugifyId(text, maxLen = 64) {
    if (DPRDCloud && typeof DPRDCloud.slugifyId === "function") {
      return DPRDCloud.slugifyId(text, maxLen);
    }
    const clean = String(text || "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .replace(/-{2,}/g, "-");
    return (clean || "data").slice(0, maxLen).replace(/-+$/g, "") || "data";
  }

  function uniqueSlugId(baseSlug, existingIds) {
    const cleanBase = slugifyId(baseSlug, 72);
    const taken = existingIds instanceof Set ? existingIds : new Set(existingIds || []);
    if (!taken.has(cleanBase)) return cleanBase;
    let seq = 2;
    while (taken.has(`${cleanBase}-${seq}`)) seq += 1;
    return `${cleanBase}-${seq}`;
  }

  function buildJadwalSlug(tanggal, judul) {
    const datePart = String(tanggal || toISODate(new Date())).trim().replace(/[^0-9-]/g, "") || toISODate(new Date());
    const titlePart = slugifyId(judul || "agenda", 36);
    return `${datePart}-${titlePart}`;
  }

  function createDefaultDresscodes() {
    return DEFAULT_DRESSCODE_SUGGESTIONS.map((nama) => ({
      id: slugifyId(nama, 48),
      nama
    }));
  }

  function createDefaultNewsCategories() {
    return DEFAULT_CATEGORY_SUGGESTIONS.map((nama) => ({
      id: slugifyId(nama, 48),
      nama
    }));
  }

  function createDefaultDewanMeta() {
    const toEntries = (list) =>
      list.map((nama) => ({ id: slugifyId(nama, 48), nama }));
    return {
      komisi: toEntries(DEWAN_KOMISI),
      fraksi: toEntries(DEWAN_FRAKSI),
      dapil: toEntries(DEWAN_DAPIL),
      jabatan: toEntries(DEWAN_JABATAN)
    };
  }

  class LocalStorageAdapter {
    constructor(keys) {
      this.keys = keys;
      this.lastError = null;
    }

    _readJson(key) {
      try {
        const raw = global.localStorage.getItem(key);
        if (!raw) return null;
        return JSON.parse(raw);
      } catch (err) {
        this.lastError = "Gagal membaca penyimpanan lokal browser.";
        console.warn(`[DPRDStore] Gagal membaca ${key}:`, err);
        return null;
      }
    }

    _writeJson(key, value) {
      try {
        global.localStorage.setItem(key, JSON.stringify(value));
        this.lastError = null;
        return { ok: true };
      } catch (err) {
        const isQuota = err && (err.name === "QuotaExceededError" || err.code === 22);
        this.lastError = isQuota
          ? "Penyimpanan browser penuh. Unduh cadangan data terlebih dahulu atau hapus data lama."
          : "Gagal menyimpan perubahan ke browser.";
        console.warn(`[DPRDStore] Gagal menyimpan ${key}:`, err);
        return { ok: false, error: this.lastError };
      }
    }

    purgeSensitiveStorage() {
      const sensitiveKeys = [
        this.keys.ITEMS,
        this.keys.PELIPUT,
        this.keys.DRESSCODES,
        this.keys.DEWAN,
        this.keys.DEWAN_META,
        this.keys.RAPAT,
        this.keys.ABSENSI
      ];
      sensitiveKeys.forEach((key) => {
        try { global.localStorage.removeItem(key); } catch {}
        try { global.sessionStorage.removeItem(key); } catch {}
      });
    }

    loadItems() {
      return null;
    }

    saveItems() {
      return { ok: true };
    }

    loadPeliput() {
      return null;
    }

    savePeliput() {
      return { ok: true };
    }

    loadDresscodes() {
      return null;
    }

    saveDresscodes() {
      return { ok: true };
    }

    loadDewan() {
      return null;
    }

    saveDewan() {
      return { ok: true };
    }

    loadDewanMeta() {
      return null;
    }

    saveDewanMeta() {
      return { ok: true };
    }

    loadRapat() {
      return null;
    }

    saveRapat() {
      return { ok: true };
    }

    loadAbsensi() {
      return null;
    }

    saveAbsensi() {
      return { ok: true };
    }

    loadBranding() {
      const parsed = this._readJson(this.keys.BRANDING);
      return parsed && typeof parsed === "object" ? parsed : null;
    }

    saveBranding(branding) {
      return this._writeJson(this.keys.BRANDING, branding);
    }
  }

  class DPRDStore {
    constructor(adapter) {
      this.adapter = adapter;
      this.listeners = new Set();
      this.connectionListeners = new Set();
      this.errorListeners = new Set();
      this.items = [];
      this.peliput = [];
      this.dresscodes = createDefaultDresscodes();
      this.dewan = [];
      this.dewanMeta = createDefaultDewanMeta();
      this.rapat = [];
      this.absensi = [];
      const savedBranding = this.adapter.loadBranding() || {};
      if (savedBranding.subtitle === "Content Planner") {
        savedBranding.subtitle = DEFAULT_BRANDING.subtitle;
      }
      this.branding = { ...DEFAULT_BRANDING, ...savedBranding };
      this.brandingListeners = new Set();
      this._fbRealtimeReady = false;
      this._lastWritePromise = Promise.resolve({ ok: true });
      this._fbHasRemote = {
        items: false,
        peliput: false,
        dewan: false,
        dewanMeta: false,
        dresscodes: false,
        rapat: false,
        absensi: false
      };

      const defaultFb = APP_CONFIG.FIREBASE || {};
      const defaultSb = APP_CONFIG.SUPABASE || {};
      this.cloudConfig = {
        firebase: DPRDCloud?.firebase?.normalizeConfig(defaultFb) || {
          apiKey: "",
          authDomain: "",
          projectId: "",
          appId: "",
          databaseId: "(default)"
        },
        supabase: DPRDCloud?.supabase?.normalizeConfig(defaultSb) || {
          url: "",
          anonKey: "",
          bucket: "foto-dewan"
        }
      };

      const fbConfigured = Boolean(DPRDCloud?.firebase?.isConfigured(this.cloudConfig.firebase));
      const sbConfigured = Boolean(DPRDCloud?.supabase?.isConfigured(this.cloudConfig.supabase));

      this.cloudStatus = {
        firebaseEnabled: fbConfigured,
        firebaseState: fbConfigured ? "connecting" : "error",
        firebaseRealtime: false,
        authState: fbConfigured ? "checking" : "unauthenticated",
        supabaseEnabled: sbConfigured,
        supabaseState: sbConfigured ? "ready" : "local",
        operatorEmail: "",
        lastSyncedAt: null,
        lastError: fbConfigured ? null : "Konfigurasi layanan belum lengkap."
      };

      this._init();
    }

    _resetSensitiveState({ notify = true } = {}) {
      this.adapter.purgeSensitiveStorage();
      this.items = [];
      this.peliput = [];
      this.dresscodes = createDefaultDresscodes();
      this.newsCategories = createDefaultNewsCategories();
      this.dewan = [];
      this.dewanMeta = createDefaultDewanMeta();
      this.rapat = [];
      this.absensi = [];
      this.activityLogs = [];
      this._fbHasRemote = {
        items: false,
        peliput: false,
        dewan: false,
        dewanMeta: false,
        dresscodes: false,
        newsCategories: false,
        rapat: false,
        absensi: false
      };
      if (notify) this._notify();
    }

    _init() {
      this._resetSensitiveState({ notify: false });
      if (this.isFirebaseLive()) {
        this.startFirebaseRealtime().catch(() => {});
      }
    }

    _normalizeItem(raw) {
      const status = raw.status === "Publikasi" ? "Publikasi" : "Terjadwal";
      const kategori = String(raw.kategori || "").trim() || "Umum";
      const now = new Date().toISOString();
      const tanggal = raw.tanggal || toISODate(new Date());
      const judul = String(raw.judul || "").trim();
      const thumbRaw = String(raw.thumbnailUrl || "").trim();
      const thumbnailUrl = thumbRaw.startsWith("https://") ? thumbRaw.slice(0, 1000) : "";
      return {
        id: String(raw.id || buildJadwalSlug(tanggal, judul)).trim(),
        judul,
        subJudul: String(raw.subJudul || "").trim().slice(0, 300),
        kategori,
        tanggal,
        waktu: raw.waktu || "09:00",
        lokasi: String(raw.lokasi || "").trim(),
        pic: String(raw.pic || "").trim().slice(0, 150),
        penulis: String(raw.penulis || "").trim().slice(0, 150),
        dresscode: String(raw.dresscode || "").trim().slice(0, 200),
        driveLink: "",
        catatan: String(raw.catatan || "").trim(),
        ringkasan: String(raw.ringkasan || "").trim().slice(0, 1200),
        isiBeritaHtml: String(raw.isiBeritaHtml || "").trim().slice(0, 40000),
        editor: String(raw.editor || "").trim().slice(0, 150),
        publisher: String(raw.publisher || "").trim().slice(0, 150),
        thumbnailUrl,
        thumbnailCaption: String(raw.thumbnailCaption || "").trim().slice(0, 300),
        peliputStatus: ["SIAP", "OTW", "SELESAI", "KENDALA"].includes(String(raw.peliputStatus || "").trim().toUpperCase())
          ? String(raw.peliputStatus || "").trim().toUpperCase()
          : "",
        peliputStatusAt: String(raw.peliputStatusAt || "").trim().slice(0, 35),
        peliputStatusNote: String(raw.peliputStatusNote || "").trim().slice(0, 300),
        reminderSentAt: String(raw.reminderSentAt || "").trim().slice(0, 35),
        viewCount: Number.isFinite(Number(raw.viewCount)) && Number(raw.viewCount) >= 0 ? Math.floor(Number(raw.viewCount)) : 0,
        tampilPublik: raw.tampilPublik !== false,
        status,
        publishedAt: status === "Publikasi" ? raw.publishedAt || now : null,
        createdAt: raw.createdAt || now,
        updatedAt: raw.updatedAt || now
      };
    }

    _normalizePeliput(raw) {
      const nama = String(raw.nama || "").trim();
      return {
        id: String(raw.id || slugifyId(nama || "peliput", 48)).trim(),
        nama,
        peran: String(raw.peran || "").trim() || "Tim Peliput Humas",
        noWa: String(raw.noWa || "").trim()
      };
    }

    _generateSlugId(baseText, existingList) {
      const taken = new Set((existingList || []).map((x) => x.id));
      return uniqueSlugId(baseText, taken);
    }

    _reportError(msg) {
      if (!msg) return;
      this.errorListeners.forEach((fn) => {
        try { fn(msg); } catch (_) { /* ignore */ }
      });
    }

    _reportIfFailed(result) {
      if (result && result.ok === false && result.error) {
        this._reportError(result.error);
      }
    }

    _persistItems() {
      this._reportIfFailed(this.adapter.saveItems(this.items));
      this._notify();
    }

    _persistPeliput() {
      this._reportIfFailed(this.adapter.savePeliput(this.peliput));
      this._notify();
    }

    _notify() {
      const snap = this.getSnapshot();
      this.listeners.forEach((fn) => {
        try { fn(snap); } catch (err) { console.error("[DPRDStore] Listener error:", err); }
      });
    }

    _notifyConnection() {
      const status = this.getConnectionStatus();
      this.connectionListeners.forEach((fn) => {
        try { fn(status); } catch (err) { console.error("[DPRDStore] Connection listener error:", err); }
      });
    }

    subscribe(listener) {
      this.listeners.add(listener);
      return () => this.listeners.delete(listener);
    }

    subscribeConnection(listener) {
      this.connectionListeners.add(listener);
      return () => this.connectionListeners.delete(listener);
    }

    onError(listener) {
      this.errorListeners.add(listener);
      return () => this.errorListeners.delete(listener);
    }

    getConnectionStatus() {
      return {
        cloud: this.getCloudStatus()
      };
    }

    isFirebaseLive() {
      return Boolean(DPRDCloud?.firebase?.isConfigured(this.cloudConfig?.firebase));
    }

    isSupabaseLive() {
      return Boolean(DPRDCloud?.supabase?.isConfigured(this.cloudConfig?.supabase));
    }

    getCloudStatus() {
      return {
        ...this.cloudStatus,
        operatorEmail: DPRDCloud?.firebase?.getCurrentOperatorEmail?.() || this.cloudStatus.operatorEmail || ""
      };
    }

    _setCloudStatus(partial) {
      this.cloudStatus = { ...this.cloudStatus, ...partial };
      this._notifyConnection();
    }

    stopFirebaseRealtime() {
      this._fbRealtimeReady = false;
      DPRDCloud?.firebase?.stopRealtime?.();
    }

    async startFirebaseRealtime() {
      if (!this.isFirebaseLive() || !DPRDCloud?.firebase?.subscribeRealtime) {
        return { ok: false, error: "Konfigurasi layanan belum lengkap." };
      }
      this._setCloudStatus({ firebaseEnabled: true, firebaseState: "connecting", lastError: null });

      const attachListeners = async () => {
        if (!this.isFirebaseLive()) return;
        await DPRDCloud.firebase.subscribeRealtime(this.cloudConfig.firebase, {
          onItems: (rawList, meta) => {
            if (!meta.empty) this._fbHasRemote.items = true;
            this.items = rawList.map((it) => this._normalizeItem(it)).filter((it) => it.judul);
            this._markRealtimeSynced();
            this._notify();
          },
          onPeliput: (rawList, meta) => {
            if (!meta.empty) this._fbHasRemote.peliput = true;
            this.peliput = rawList
              .map((p) => this._normalizePeliput(p))
              .filter((p) => p.nama)
              .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
            this._markRealtimeSynced();
            this._notify();
          },
          onDewan: (rawList, meta) => {
            if (!meta.empty) this._fbHasRemote.dewan = true;
            const localFotoFallback = new Map(
              this.dewan
                .filter((d) => typeof d.fotoUrl === "string" && d.fotoUrl.startsWith("data:"))
                .map((d) => [d.id, { fotoUrl: d.fotoUrl, fotoPath: d.fotoPath }])
            );
            this.dewan = rawList
              .map((d) => {
                const norm = this._normalizeDewan(d);
                if (!norm.fotoUrl && localFotoFallback.has(norm.id)) {
                  const fb = localFotoFallback.get(norm.id);
                  norm.fotoUrl = fb.fotoUrl;
                  norm.fotoPath = norm.fotoPath || fb.fotoPath;
                }
                return norm;
              })
              .filter((d) => d.nama);
            this._markRealtimeSynced();
            this._notify();
          },
          onReferensi: (refs) => {
            let changed = false;
            const metaKeys = DEWAN_META_TYPES.filter((k) => Array.isArray(refs[k]));
            if (metaKeys.length > 0) {
              this._fbHasRemote.dewanMeta = true;
              this.dewanMeta = this._normalizeDewanMeta({ ...this.dewanMeta, ...refs });
              changed = true;
            }
            if (Array.isArray(refs.dresscode)) {
              this._fbHasRemote.dresscodes = true;
              this.dresscodes = this._normalizeDresscodes(refs.dresscode);
              changed = true;
            }
            if (Array.isArray(refs.kategori)) {
              this._fbHasRemote.newsCategories = true;
              this.newsCategories = this._normalizeDresscodes(refs.kategori);
              changed = true;
            }
            this._markRealtimeSynced();
            if (changed) this._notify();
          },
          onKehadiran: (payload, meta) => {
            const rawRapat = Array.isArray(payload?.rapat) ? payload.rapat : [];
            const rawAbsensi = Array.isArray(payload?.absensi) ? payload.absensi : [];
            if (!meta.empty) {
              this._fbHasRemote.rapat = true;
              this._fbHasRemote.absensi = true;
            }
            this.rapat = rawRapat.map((r) => this._normalizeRapat(r)).filter((r) => r.id && r.judul);
            this.absensi = rawAbsensi.map((a) => this._normalizeAbsensi(a)).filter((a) => a.jadwalId && a.dewanId);
            this._markRealtimeSynced();
            this._notify();
          },
          onActivityLogs: (rows) => {
            this.activityLogs = (Array.isArray(rows) ? rows : [])
              .filter((r) => r && r.id && r.createdAt)
              .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
              .slice(0, 200);
            this._notify();
          },
          onBranding: (remoteBranding) => {
            if (!remoteBranding || typeof remoteBranding !== "object") return;
            const nextLogoUrl = String(remoteBranding.logoUrl || "").trim();
            const merged = {
              ...this.branding,
              orgName: String(remoteBranding.orgName || this.branding.orgName || DEFAULT_BRANDING.orgName).trim(),
              subtitle: String(remoteBranding.subtitle !== undefined ? remoteBranding.subtitle : this.branding.subtitle).trim(),
              roleLabel: String(remoteBranding.roleLabel || this.branding.roleLabel || DEFAULT_BRANDING.roleLabel).trim(),
              publicPortalUrl: String(remoteBranding.publicPortalUrl || "").trim().replace(/\/+$/g, ""),
              logoUrl: nextLogoUrl,
              logoPath: String(remoteBranding.logoPath || "").trim(),
              logoDataUrl: nextLogoUrl || this.branding.logoDataUrl || "",
              tampilAgendaPublik: remoteBranding.tampilAgendaPublik !== false
            };
            this.branding = merged;
            this.adapter.saveBranding(this.branding);
            this._notifyBranding();
          },
          onWhatsAppConfig: (remoteWa) => {
            applyRemoteGowaConfig(remoteWa);
            this._notify();
          },
          onError: (_col, err) => {
            const code = String(err?.code || "");
            const isPerm = code.includes("permission-denied") || /insufficient permissions/i.test(err?.message || "");
            const friendly = isPerm
              ? "Sesi admin tidak memiliki izin akses data."
              : (err?.message || "Koneksi data terganggu.");
            this._fbRealtimeReady = false;
            this._setCloudStatus({
              firebaseEnabled: true,
              firebaseState: isPerm ? "auth_required" : "error",
              firebaseRealtime: false,
              lastError: friendly
            });
          }
        });
      };

      // Gerbang Autentikasi Admin Firebase: listener Firestore hanya aktif setelah admin login
      if (DPRDCloud?.firebase?.watchAuthState) {
        await DPRDCloud.firebase.watchAuthState(this.cloudConfig.firebase, (user) => {
          const email = user?.email || "";
          if (!email) {
            this.stopFirebaseRealtime();
            resetRemoteGowaConfig();
            clearLegacyChatbotStorage();
            this._resetSensitiveState();
            this._setCloudStatus({
              authState: "unauthenticated",
              operatorEmail: "",
              firebaseState: "auth_required",
              firebaseRealtime: false,
              lastError: null
            });
            return;
          }

          this._setCloudStatus({
            authState: "authenticated",
            operatorEmail: email,
            firebaseState: "connecting",
            lastError: null
          });

          clearLegacyChatbotStorage();
          this.getOperatorAuthToken()
            .then((tok) => refreshServerFonnteStatus(tok))
            .then(() => this._notify())
            .catch(() => {});

          attachListeners().catch((err) => {
            this._setCloudStatus({
              firebaseState: "error",
              firebaseRealtime: false,
              lastError: err?.message || "Gagal menghubungkan sinkronisasi data."
            });
          });
        });
      }

      return { ok: true };
    }

    _markRealtimeSynced() {
      this._fbRealtimeReady = true;
      this._setCloudStatus({
        firebaseEnabled: true,
        firebaseState: "synced",
        firebaseRealtime: true,
        lastSyncedAt: new Date().toISOString(),
        lastError: null
      });
    }

    async signInFirebaseOperator(email, password) {
      if (!this.isFirebaseLive()) {
        return { ok: false, error: "Konfigurasi layanan belum lengkap." };
      }
      try {
        const res = await DPRDCloud.firebase.signInOperator(this.cloudConfig.firebase, email, password);
        this._setCloudStatus({
          authState: "authenticated",
          operatorEmail: res.email,
          lastError: null
        });
        return res;
      } catch (err) {
        const msg = err.message || "Email atau kata sandi salah.";
        return { ok: false, error: msg };
      }
    }

    async signOutFirebaseOperator() {
      try {
        this.stopFirebaseRealtime();
        await DPRDCloud.firebase.signOutOperator(this.cloudConfig.firebase);
        resetRemoteGowaConfig();
        clearLegacyChatbotStorage();
        this._resetSensitiveState();
        this._setCloudStatus({
          authState: "unauthenticated",
          operatorEmail: "",
          firebaseRealtime: false,
          firebaseState: "auth_required",
          lastError: null
        });
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err.message || "Gagal keluar dari sesi admin." };
      }
    }

    async uploadDewanPhoto(file, meta, oldFotoPath = "") {
      const compressed = await DPRDCloud.compressPhotoFile(file, { maxSide: 600, quality: 0.84 });
      const cleanPath = DPRDCloud.buildDewanPhotoPath({
        komisi: meta?.komisi,
        fraksi: meta?.fraksi,
        nama: meta?.nama,
        ext: compressed.ext
      });

      if (this.isSupabaseLive()) {
        const authToken = await DPRDCloud.firebase.getCurrentIdToken().catch(() => "");
        const uploaded = await DPRDCloud.supabase.uploadDewanPhoto(
          this.cloudConfig.supabase,
          compressed.blob,
          { ...meta, ext: compressed.ext },
          { authToken }
        );
        if (oldFotoPath && oldFotoPath !== uploaded.fotoPath) {
          DPRDCloud.supabase.deletePhoto(this.cloudConfig.supabase, oldFotoPath, { authToken }).catch(() => {});
        }
        this._setCloudStatus({ supabaseState: "synced", lastError: null });
        return {
          fotoUrl: uploaded.fotoUrl,
          fotoPath: uploaded.fotoPath,
          storage: "supabase"
        };
      }

      return {
        fotoUrl: compressed.dataUrl,
        fotoPath: cleanPath,
        storage: "local"
      };
    }

    async getOperatorAuthToken(forceRefresh = false) {
      if (!DPRDCloud?.firebase?.getCurrentIdToken) return "";
      return DPRDCloud.firebase.getCurrentIdToken(Boolean(forceRefresh)).catch(() => "");
    }

    async removeDewanPhoto(fotoPath) {
      if (!fotoPath || !this.isSupabaseLive()) return false;
      const authToken = await DPRDCloud.firebase.getCurrentIdToken().catch(() => "");
      return DPRDCloud.supabase.deletePhoto(this.cloudConfig.supabase, fotoPath, { authToken });
    }

    async removePhotoByUrl(publicUrl) {
      if (!publicUrl || !this.isSupabaseLive()) return false;
      const objPath = DPRDCloud.supabase.extractObjectPathFromPublicUrl(this.cloudConfig.supabase, publicUrl);
      if (!objPath) return false;
      const authToken = await DPRDCloud.firebase.getCurrentIdToken().catch(() => "");
      return DPRDCloud.supabase.deletePhoto(this.cloudConfig.supabase, objPath, { authToken });
    }

    async uploadBrandingLogo(file) {
      const compressed = await DPRDCloud.compressPhotoFile(file, { maxSide: 320, quality: 0.9 });
      if (this.isSupabaseLive()) {
        try {
          const authToken = await DPRDCloud.firebase.getCurrentIdToken().catch(() => "");
          const uploaded = await DPRDCloud.supabase.uploadDewanPhoto(
            this.cloudConfig.supabase,
            compressed.blob,
            {
              komisi: "instansi",
              fraksi: "branding",
              nama: "logo",
              ext: compressed.ext
            },
            { authToken }
          );
          return {
            logoUrl: uploaded.fotoUrl,
            logoPath: uploaded.fotoPath,
            logoDataUrl: uploaded.fotoUrl
          };
        } catch {
          return {
            logoUrl: "",
            logoPath: "",
            logoDataUrl: compressed.dataUrl
          };
        }
      }
      return {
        logoUrl: "",
        logoPath: "",
        logoDataUrl: compressed.dataUrl
      };
    }

    async uploadBeritaThumbnail(file, judul = "", oldThumbnailUrl = "") {
      if (!this.isSupabaseLive()) {
        throw new Error("Layanan penyimpanan foto belum aktif.");
      }
      const compressed = await DPRDCloud.compressPhotoFile(file, { maxSide: 1280, quality: 0.85 });
      const authToken = await DPRDCloud.firebase.getCurrentIdToken().catch(() => "");
      const uploaded = await DPRDCloud.supabase.uploadDewanPhoto(
        this.cloudConfig.supabase,
        compressed.blob,
        {
          komisi: "berita",
          fraksi: toISODate(new Date()),
          nama: judul || "berita-dprd",
          ext: compressed.ext
        },
        { authToken }
      );
      if (oldThumbnailUrl) {
        const oldPath = DPRDCloud.supabase.extractObjectPathFromPublicUrl(this.cloudConfig.supabase, oldThumbnailUrl);
        if (oldPath && oldPath !== uploaded.fotoPath) {
          DPRDCloud.supabase.deletePhoto(this.cloudConfig.supabase, oldPath, { authToken }).catch(() => {});
        }
      }
      this._setCloudStatus({ supabaseState: "synced", lastError: null });
      return uploaded;
    }

    _buildKehadiranMeetingDoc(jadwalId) {
      const meeting = this.getRapatById(jadwalId);
      const rows = this.getAbsensiByJadwal(jadwalId);
      const summary = this.getAttendanceSummary(jadwalId);
      const peserta = {};
      rows.forEach((r) => {
        peserta[r.dewanId] = {
          dewanId: r.dewanId,
          nama: r.nama,
          komisi: r.komisi,
          fraksi: r.fraksi,
          dapil: r.dapil,
          jabatan: r.jabatan,
          fotoUrl: (typeof r.fotoUrl === "string" && !r.fotoUrl.startsWith("data:")) ? r.fotoUrl : "",
          status: r.status,
          checkedInAt: r.checkedInAt || "",
          verifiedBy: r.verifiedBy || "",
          catatan: r.catatan || ""
        };
      });
      const doc = {
        jadwalId,
        judulRapat: meeting?.judul || jadwalId,
        jenisRapat: meeting?.jenisRapat || "Rapat Paripurna",
        tanggal: meeting?.tanggal || "",
        waktu: meeting?.waktu || "",
        lokasi: meeting?.lokasi || "",
        ringkasan: summary,
        peserta
      };
      if (meeting?.createdAt) {
        doc.createdAt = meeting.createdAt;
      }
      return doc;
    }

    waitForLastSync() {
      return this._lastWritePromise || Promise.resolve({ ok: true });
    }

    _trackWrite(promise, failPrefix) {
      const wrapped = promise
        .then(() => {
          this._setCloudStatus({
            firebaseState: "synced",
            lastSyncedAt: new Date().toISOString(),
            lastError: null
          });
          return { ok: true };
        })
        .catch((err) => {
          const msg = err?.message || failPrefix;
          this._setCloudStatus({ firebaseState: "error", lastError: msg });
          this._reportError(`${failPrefix}: ${msg}`);
          this.syncFromFirebase().catch(() => {});
          return { ok: false, error: msg };
        });
      this._lastWritePromise = wrapped;
      return wrapped;
    }

    _fbSaveDoc(collectionName, docId, payload) {
      if (!this.isFirebaseLive()) return Promise.resolve({ ok: true });
      this._setCloudStatus({ firebaseState: "syncing", lastError: null });
      return this._trackWrite(
        DPRDCloud.firebase.saveDocument(this.cloudConfig.firebase, collectionName, docId, payload),
        "Gagal menyimpan ke server"
      );
    }

    _fbUpdateDoc(collectionName, docId, payload) {
      if (!this.isFirebaseLive()) return Promise.resolve({ ok: true });
      this._setCloudStatus({ firebaseState: "syncing", lastError: null });
      return this._trackWrite(
        DPRDCloud.firebase.updateDocument(this.cloudConfig.firebase, collectionName, docId, payload),
        "Gagal memperbarui data di server"
      );
    }

    _fbUpdateRapatMeta(jadwalId, meta) {
      if (!this.isFirebaseLive() || !jadwalId) return Promise.resolve({ ok: true });
      this._setCloudStatus({ firebaseState: "syncing", lastError: null });
      return this._trackWrite(
        DPRDCloud.firebase.updateKehadiranMeta(this.cloudConfig.firebase, jadwalId, meta).catch(() => {
          const docData = this._buildKehadiranMeetingDoc(jadwalId);
          return DPRDCloud.firebase.saveKehadiranRapat(this.cloudConfig.firebase, docData);
        }),
        "Gagal memperbarui agenda rapat di server"
      );
    }

    _fbDeleteDoc(collectionName, docId) {
      if (!this.isFirebaseLive()) return Promise.resolve({ ok: true });
      this._setCloudStatus({ firebaseState: "syncing", lastError: null });
      return this._trackWrite(
        DPRDCloud.firebase.deleteDocument(this.cloudConfig.firebase, collectionName, docId),
        "Gagal menghapus data di server"
      );
    }

    _fbSaveReferensi(tipe, customDaftar = null) {
      if (!this.isFirebaseLive()) return Promise.resolve({ ok: true });
      this._setCloudStatus({ firebaseState: "syncing", lastError: null });
      const daftar = Array.isArray(customDaftar) ? customDaftar : (this.dewanMeta[tipe] || []);
      return this._trackWrite(
        DPRDCloud.firebase.saveReferensi(this.cloudConfig.firebase, tipe, daftar),
        "Gagal menyinkronkan referensi"
      );
    }

    _fbSaveKehadiran(jadwalId) {
      if (!this.isFirebaseLive() || !jadwalId) return Promise.resolve({ ok: true });
      this._setCloudStatus({ firebaseState: "syncing", lastError: null });
      const docData = this._buildKehadiranMeetingDoc(jadwalId);
      return this._trackWrite(
        DPRDCloud.firebase.saveKehadiranRapat(this.cloudConfig.firebase, docData),
        "Gagal menyinkronkan kehadiran rapat"
      );
    }

    async syncFromFirebase() {
      if (!this.isFirebaseLive()) {
        return { ok: false, error: "Konfigurasi layanan belum lengkap." };
      }
      this._setCloudStatus({ firebaseState: "syncing", lastError: null });
      try {
        const remote = await DPRDCloud.firebase.fetchAll(this.cloudConfig.firebase);
        if (remote.items.length > 0) {
          this.items = remote.items.map((it) => this._normalizeItem(it)).filter((it) => it.judul);
          this.adapter.saveItems(this.items);
        }
        if (remote.peliput.length > 0) {
          this.peliput = remote.peliput.map((p) => this._normalizePeliput(p)).filter((p) => p.nama);
          this.adapter.savePeliput(this.peliput);
        }
        if (remote.dewan.length > 0) {
          const localFotoFallback = new Map(
            this.dewan
              .filter((d) => typeof d.fotoUrl === "string" && d.fotoUrl.startsWith("data:"))
              .map((d) => [d.id, { fotoUrl: d.fotoUrl, fotoPath: d.fotoPath }])
          );
          this.dewan = remote.dewan.map((d) => {
            const norm = this._normalizeDewan(d);
            if (!norm.fotoUrl && localFotoFallback.has(norm.id)) {
              const fb = localFotoFallback.get(norm.id);
              norm.fotoUrl = fb.fotoUrl;
              norm.fotoPath = norm.fotoPath || fb.fotoPath;
            }
            return norm;
          }).filter((d) => d.nama);
          this.adapter.saveDewan(this.dewan);
        }
        if (remote.dewanMeta) {
          this.dewanMeta = this._normalizeDewanMeta(remote.dewanMeta);
          this.adapter.saveDewanMeta(this.dewanMeta);
        }
        if (Array.isArray(remote.dresscodes)) {
          this.dresscodes = this._normalizeDresscodes(remote.dresscodes);
          this.adapter.saveDresscodes(this.dresscodes);
        }
        if (Array.isArray(remote.newsCategories)) {
          this.newsCategories = this._normalizeDresscodes(remote.newsCategories);
        }
        if (Array.isArray(remote.rapat)) {
          this.rapat = remote.rapat.map((r) => this._normalizeRapat(r)).filter((r) => r.id && r.judul);
          this.adapter.saveRapat(this.rapat);
        }
        if (Array.isArray(remote.absensi)) {
          this.absensi = remote.absensi.map((a) => this._normalizeAbsensi(a)).filter((a) => a.jadwalId && a.dewanId);
          this.adapter.saveAbsensi(this.absensi);
        }

        this._setCloudStatus({
          firebaseEnabled: true,
          firebaseState: "synced",
          lastSyncedAt: new Date().toISOString(),
          lastError: null
        });
        this._notify();
        return {
          ok: true,
          itemsCount: remote.items.length,
          dewanCount: remote.dewan.length,
          peliputCount: remote.peliput.length,
          absensiCount: remote.absensi.length
        };
      } catch (err) {
        const msg = err.message || "Gagal memuat data dari server.";
        this._setCloudStatus({ firebaseState: "error", lastError: msg });
        return { ok: false, error: msg };
      }
    }

    getActivityLogs() {
      return (this.activityLogs || []).map((l) => ({ ...l }));
    }

    logActivity({ aksi = "update", modul = "Sistem", targetId = "", targetLabel = "", detail = "" } = {}) {
      const allowedAksi = new Set([
        "create", "update", "publish", "unpublish", "delete",
        "qr_checkin", "gowa_send", "restore_backup", "sync_ref", "ai_draft", "peliput_status"
      ]);
      const safeAksi = allowedAksi.has(aksi) ? aksi : "update";
      const now = new Date().toISOString();
      const stamp = now.slice(0, 19).replace(/[^0-9]/g, "");
      const targetPart = slugifyId(targetId || targetLabel || modul || "sistem", 40);
      const id = this._generateSlugId(`${stamp}-${safeAksi}-${targetPart}`, this.activityLogs || []);
      const entry = {
        id,
        aksi: safeAksi,
        modul: String(modul || "Sistem").trim().slice(0, 60),
        targetId: String(targetId || "").trim().slice(0, 128),
        targetLabel: String(targetLabel || "").trim().slice(0, 300),
        operatorEmail: String(this.cloudStatus.operatorEmail || "operator@dprd-brebes").trim().slice(0, 160),
        detail: String(detail || "").trim().slice(0, 500),
        createdAt: now
      };
      this.activityLogs = [entry, ...(this.activityLogs || [])].slice(0, 200);
      if (this.isFirebaseLive() && this.cloudStatus.authState === "authenticated") {
        DPRDCloud.firebase.saveActivityLog(this.cloudConfig.firebase, entry).catch(() => {});
      }
      return entry;
    }

    setPeliputStatus(id, nextStatus, note = "") {
      const idx = this.items.findIndex((it) => it.id === id);
      if (idx === -1) return null;
      const cleanStatus = ["SIAP", "OTW", "SELESAI", "KENDALA"].includes(String(nextStatus || "").trim().toUpperCase())
        ? String(nextStatus || "").trim().toUpperCase()
        : "";
      const now = new Date().toISOString();
      const updated = this._normalizeItem({
        ...this.items[idx],
        peliputStatus: cleanStatus,
        peliputStatusAt: cleanStatus ? now : "",
        peliputStatusNote: cleanStatus ? String(note || "").trim().slice(0, 300) : "",
        updatedAt: now
      });
      this.items[idx] = updated;
      this._persistItems();
      this._fbUpdateDoc("jadwal_liputan", updated.id, {
        peliputStatus: updated.peliputStatus,
        peliputStatusAt: updated.peliputStatusAt,
        peliputStatusNote: updated.peliputStatusNote,
        updatedAt: updated.updatedAt
      });
      this.logActivity({
        aksi: "peliput_status",
        modul: "Konfirmasi Peliput",
        targetId: updated.id,
        targetLabel: updated.judul,
        detail: cleanStatus ? `Status peliput ${updated.pic || "-"} -> ${cleanStatus}` : "Status peliput direset ke Menunggu"
      });
      return { ...updated };
    }

    markReminderSent(id) {
      const idx = this.items.findIndex((it) => it.id === id);
      if (idx === -1) return null;
      const now = new Date().toISOString();
      const updated = this._normalizeItem({
        ...this.items[idx],
        reminderSentAt: now,
        updatedAt: now
      });
      this.items[idx] = updated;
      this._persistItems();
      this._fbUpdateDoc("jadwal_liputan", updated.id, {
        reminderSentAt: updated.reminderSentAt,
        updatedAt: updated.updatedAt
      });
      return { ...updated };
    }

    getAnalyticsSummary() {
      const items = this.items || [];
      const published = items.filter((it) => it.status === "Publikasi");
      const scheduled = items.filter((it) => it.status !== "Publikasi");
      const totalViews = published.reduce((acc, it) => acc + (Number(it.viewCount) || 0), 0);
      const topArticles = [...published]
        .sort((a, b) => (Number(b.viewCount) || 0) - (Number(a.viewCount) || 0) || String(b.publishedAt || "").localeCompare(String(a.publishedAt || "")))
        .slice(0, 5);

      const slaHoursList = [];
      published.forEach((it) => {
        if (!it.publishedAt || !it.tanggal) return;
        const mDate = String(it.tanggal).match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!mDate) return;
        const mTime = String(it.waktu || "09:00").match(/^(\d{1,2}):(\d{2})/);
        const startDt = new Date(Number(mDate[1]), Number(mDate[2]) - 1, Number(mDate[3]), Number(mTime ? mTime[1] : 9), Number(mTime ? mTime[2] : 0));
        const pubDt = new Date(it.publishedAt);
        if (Number.isNaN(startDt.getTime()) || Number.isNaN(pubDt.getTime())) return;
        const diffHours = (pubDt.getTime() - startDt.getTime()) / 3600000;
        if (diffHours >= 0 && diffHours <= 720) slaHoursList.push(diffHours);
      });
      const avgSlaHours = slaHoursList.length
        ? Math.round((slaHoursList.reduce((a, b) => a + b, 0) / slaHoursList.length) * 10) / 10
        : null;

      const monthMap = new Map();
      items.forEach((it) => {
        const ref = it.status === "Publikasi" ? (it.publishedAt || it.tanggal) : it.tanggal;
        const m = String(ref || "").slice(0, 7);
        if (!/^\d{4}-\d{2}$/.test(m)) return;
        if (!monthMap.has(m)) monthMap.set(m, { key: m, total: 0, published: 0 });
        const row = monthMap.get(m);
        row.total += 1;
        if (it.status === "Publikasi") row.published += 1;
      });
      const monthlyTrend = Array.from(monthMap.values())
        .sort((a, b) => a.key.localeCompare(b.key))
        .slice(-6);

      const peliputConfirm = { siap: 0, otw: 0, selesai: 0, kendala: 0, menunggu: 0 };
      scheduled.forEach((it) => {
        const st = String(it.peliputStatus || "").toUpperCase();
        if (st === "SIAP") peliputConfirm.siap += 1;
        else if (st === "OTW") peliputConfirm.otw += 1;
        else if (st === "SELESAI") peliputConfirm.selesai += 1;
        else if (st === "KENDALA") peliputConfirm.kendala += 1;
        else peliputConfirm.menunggu += 1;
      });

      return {
        totalItems: items.length,
        publishedCount: published.length,
        scheduledCount: scheduled.length,
        publishRatePct: items.length > 0 ? Math.round((published.length / items.length) * 100) : 0,
        totalViews,
        avgSlaHours,
        topArticles,
        monthlyTrend,
        peliputConfirm
      };
    }

    getSnapshot() {
      return {
        items: this.getItems(),
        peliput: this.getPeliput(),
        categories: this.getCategories(),
        stats: this.getStats(),
        connection: this.getConnectionStatus()
      };
    }

    /* ----- Jadwal & Konten ----- */
    getItems() {
      return this.items.map((item) => ({ ...item }));
    }

    getById(id) {
      const found = this.items.find((item) => item.id === id);
      return found ? { ...found } : null;
    }

    getCategories() {
      const seen = new Map();
      for (const item of this.items) {
        const name = String(item.kategori || "").trim();
        if (!name) continue;
        const key = name.toLowerCase();
        if (!seen.has(key)) seen.set(key, name);
      }
      return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, "id"));
    }

    getCategorySuggestions() {
      const seen = new Map();
      [
        ...(this.newsCategories || []).map((c) => c.nama),
        ...this.getCategories()
      ].forEach((cat) => {
        const clean = String(cat || "").trim();
        if (!clean) return;
        const key = clean.toLowerCase();
        if (!seen.has(key)) seen.set(key, clean);
      });
      return Array.from(seen.values());
    }

    getNewsCategories() {
      const counts = new Map();
      this.items.forEach((it) => {
        const key = String(it.kategori || "").trim().toLowerCase();
        if (key) counts.set(key, (counts.get(key) || 0) + 1);
      });
      return (this.newsCategories || []).map((entry) => ({
        ...entry,
        count: counts.get(entry.nama.toLowerCase()) || 0
      }));
    }

    addNewsCategory(nama) {
      const clean = String(nama || "").trim().slice(0, 120);
      if (!clean || clean === "-") {
        return { ok: false, error: "Nama kategori berita tidak boleh kosong." };
      }
      if ((this.newsCategories || []).some((c) => c.nama.toLowerCase() === clean.toLowerCase())) {
        return { ok: false, error: `Kategori "${clean}" sudah terdaftar.` };
      }
      if ((this.newsCategories || []).length >= 100) {
        return { ok: false, error: "Maksimal 100 kategori berita tersimpan." };
      }
      const usedIds = new Set((this.newsCategories || []).map((c) => c.id));
      const entry = { id: uniqueSlugId(clean, usedIds), nama: clean };
      this.newsCategories = [...(this.newsCategories || []), entry];
      this._notify();
      this._fbSaveReferensi("kategori", this.newsCategories);
      return { ok: true, entry: { ...entry } };
    }

    updateNewsCategory(id, nextNama) {
      const clean = String(nextNama || "").trim().slice(0, 120);
      if (!clean || clean === "-") {
        return { ok: false, error: "Nama kategori berita tidak boleh kosong." };
      }
      const list = this.newsCategories || [];
      const idx = list.findIndex((c) => c.id === id);
      if (idx === -1) return { ok: false, error: "Kategori tidak ditemukan." };
      const duplicate = list.some((c, i) => i !== idx && c.nama.toLowerCase() === clean.toLowerCase());
      if (duplicate) return { ok: false, error: `Kategori "${clean}" sudah terdaftar.` };
      const prevNama = list[idx].nama;
      list[idx] = { ...list[idx], nama: clean };
      this.newsCategories = [...list];
      if (prevNama && prevNama !== clean) {
        this.items = this.items.map((item) => {
          if (String(item.kategori || "").trim().toLowerCase() === prevNama.toLowerCase()) {
            const nextItem = { ...item, kategori: clean, updatedAt: new Date().toISOString() };
            this._fbSaveDoc("jadwal_liputan", nextItem.id, nextItem);
            return nextItem;
          }
          return item;
        });
        this._reportIfFailed(this.adapter.saveItems(this.items));
      }
      this._notify();
      this._fbSaveReferensi("kategori", this.newsCategories);
      return { ok: true, entry: { ...list[idx] } };
    }

    deleteNewsCategory(id) {
      const list = this.newsCategories || [];
      if (list.length <= 1) {
        return { ok: false, error: "Minimal harus tersisa 1 kategori berita." };
      }
      const next = list.filter((c) => c.id !== id);
      if (next.length === list.length) return { ok: false, error: "Kategori tidak ditemukan." };
      this.newsCategories = next;
      this._notify();
      this._fbSaveReferensi("kategori", this.newsCategories);
      return { ok: true };
    }

    async syncOfficialBrebesReferences() {
      const official = createDefaultDewanMeta();
      const mergeKeepingInUse = (type, officialList) => {
        const usedNames = new Set(
          this.dewan.map((d) => String(d[type] || "").trim()).filter((v) => v && v !== "-")
        );
        const result = [...officialList];
        const seenLower = new Set(result.map((e) => e.nama.toLowerCase()));
        const usedIds = new Set(result.map((e) => e.id));
        usedNames.forEach((name) => {
          if (!seenLower.has(name.toLowerCase())) {
            seenLower.add(name.toLowerCase());
            const id = uniqueSlugId(name, usedIds);
            usedIds.add(id);
            result.push({ id, nama: name });
          }
        });
        return result.slice(0, 100);
      };

      this.dewanMeta = {
        komisi: mergeKeepingInUse("komisi", official.komisi),
        fraksi: mergeKeepingInUse("fraksi", official.fraksi),
        dapil: mergeKeepingInUse("dapil", official.dapil),
        jabatan: mergeKeepingInUse("jabatan", official.jabatan)
      };
      this._persistDewanMeta();
      const results = await Promise.allSettled(
        DEWAN_META_TYPES.map((tipe) => this._fbSaveReferensi(tipe, this.dewanMeta[tipe]))
      );
      const failed = results.filter((r) => r.status === "rejected" || (r.value && r.value.ok === false)).length;
      this._notify();
      return {
        ok: failed === 0,
        failed,
        counts: {
          komisi: this.dewanMeta.komisi.length,
          fraksi: this.dewanMeta.fraksi.length,
          dapil: this.dewanMeta.dapil.length,
          jabatan: this.dewanMeta.jabatan.length
        }
      };
    }

    _normalizeDresscodes(rawList) {
      const list = Array.isArray(rawList) ? rawList : [];
      const seen = new Set();
      const usedIds = new Set();
      const normalized = [];
      list.forEach((entry) => {
        const nama = String(typeof entry === "string" ? entry : (entry && entry.nama) || "").trim().slice(0, 120);
        const key = nama.toLowerCase();
        if (!nama || nama === "-" || seen.has(key)) return;
        seen.add(key);
        const id = uniqueSlugId((entry && entry.id) || nama, usedIds);
        usedIds.add(id);
        normalized.push({ id, nama });
      });
      return normalized.slice(0, 100);
    }

    _persistDresscodes() {
      this._reportIfFailed(this.adapter.saveDresscodes(this.dresscodes));
      this._notify();
    }

    getDresscodes() {
      return this.dresscodes.map((entry) => ({ ...entry }));
    }

    addDresscode(nama) {
      const clean = String(nama || "").trim().slice(0, 120);
      if (!clean || clean === "-") {
        return { ok: false, error: "Nama dresscode tidak boleh kosong." };
      }
      const existing = this.dresscodes.find((d) => d.nama.toLowerCase() === clean.toLowerCase());
      if (existing) {
        return { ok: true, entry: { ...existing }, alreadyExists: true };
      }
      if (this.dresscodes.length >= 100) {
        return { ok: false, error: "Maksimal 100 preset dresscode tersimpan." };
      }
      const usedIds = new Set(this.dresscodes.map((d) => d.id));
      const entry = { id: uniqueSlugId(clean, usedIds), nama: clean };
      this.dresscodes.push(entry);
      this._persistDresscodes();
      this._fbSaveReferensi("dresscode", this.dresscodes);
      return { ok: true, entry: { ...entry }, alreadyExists: false };
    }

    removeDresscode(idOrNama) {
      const target = String(idOrNama || "").trim().toLowerCase();
      if (!target) return false;
      const prevLen = this.dresscodes.length;
      this.dresscodes = this.dresscodes.filter(
        (d) => d.id.toLowerCase() !== target && d.nama.toLowerCase() !== target
      );
      if (this.dresscodes.length !== prevLen) {
        this._persistDresscodes();
        this._fbSaveReferensi("dresscode", this.dresscodes);
        return true;
      }
      return false;
    }

    getDresscodeSuggestions() {
      const seen = new Map();
      [
        ...this.dresscodes.map((d) => d.nama),
        ...this.items.map((item) => item.dresscode)
      ].forEach((dc) => {
        const clean = String(dc || "").trim();
        if (!clean) return;
        const key = clean.toLowerCase();
        if (!seen.has(key)) seen.set(key, clean);
      });
      return Array.from(seen.values());
    }

    getPublishedItems() {
      return this.items
        .filter((item) => item.status === "Publikasi")
        .sort((a, b) => {
          const timeA = new Date(a.publishedAt || a.tanggal).getTime();
          const timeB = new Date(b.publishedAt || b.tanggal).getTime();
          return timeB - timeA;
        })
        .map((item) => ({ ...item }));
    }

    getStats(sourceItems = null) {
      const list = Array.isArray(sourceItems) ? sourceItems : this.items;
      let terjadwal = 0;
      let publikasi = 0;

      for (const item of list) {
        if (item.status === "Publikasi") publikasi += 1;
        else terjadwal += 1;
      }

      return {
        total: list.length,
        terjadwal,
        publikasi,
        liputanAktif: terjadwal,
        totalArsip: publikasi
      };
    }

    getCategoryBreakdown(publishedOnly = true, monthKey = "Semua") {
      const matchesMonth = (item) => {
        if (!monthKey || monthKey === "Semua") return true;
        const ref = item.status === "Publikasi" ? (item.publishedAt || item.tanggal) : item.tanggal;
        const d = new Date(ref);
        if (Number.isNaN(d.getTime())) return false;
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        return key === monthKey;
      };

      const scopedAll = this.items.filter(matchesMonth);
      const seen = new Map();
      for (const item of scopedAll) {
        const key = item.kategori.toLowerCase();
        if (!seen.has(key)) seen.set(key, item.kategori);
      }
      const categories = Array.from(seen.values());
      const source = publishedOnly
        ? scopedAll.filter((i) => i.status === "Publikasi")
        : scopedAll;

      const total = source.length;
      return categories
        .map((kategori) => {
          const key = kategori.toLowerCase();
          const count = source.filter((i) => i.kategori.toLowerCase() === key).length;
          const totalAll = scopedAll.filter((i) => i.kategori.toLowerCase() === key).length;
          return {
            kategori,
            count,
            totalAll,
            percentage: total > 0 ? Math.round((count / total) * 100) : 0
          };
        })
        .sort((a, b) => b.totalAll - a.totalAll || a.kategori.localeCompare(b.kategori, "id"));
    }

    _hasValidPhotoUrl(url) {
      const s = String(url || "").trim();
      if (!s || s.length > 500) return false;
      try {
        return new URL(s).protocol === "https:";
      } catch {
        return false;
      }
    }

    addItem(payload) {
      const now = new Date().toISOString();
      const status = STAGES.includes(payload.status) ? payload.status : "Terjadwal";
      if (status === "Publikasi" && !this._hasValidPhotoUrl(payload.thumbnailUrl)) {
        this._reportError("Berita tidak dapat dipublikasikan tanpa foto utama.");
        return null;
      }
      const tanggal = payload.tanggal || toISODate(new Date());
      const localId = this._generateSlugId(buildJadwalSlug(tanggal, payload.judul), this.items);
      const item = this._normalizeItem({
        ...payload,
        id: localId,
        tanggal,
        status,
        publishedAt: status === "Publikasi" ? now : null,
        createdAt: now,
        updatedAt: now
      });
      this.items.unshift(item);
      this._persistItems();
      this._fbSaveDoc("jadwal_liputan", item.id, item);
      this.logActivity({
        aksi: "create",
        modul: "Jadwal Liputan",
        targetId: item.id,
        targetLabel: item.judul,
        detail: `${item.kategori} · ${item.tanggal} ${item.waktu} WIB`
      });
      return { ...item };
    }

    updateItem(id, updates) {
      const idx = this.items.findIndex((item) => item.id === id);
      if (idx === -1) return null;

      const current = this.items[idx];
      const nextStatus = updates.status && STAGES.includes(updates.status)
        ? updates.status
        : current.status;
      const nextThumb = updates.thumbnailUrl !== undefined ? updates.thumbnailUrl : current.thumbnailUrl;
      const isPublishingOrEditingThumb =
        updates.status === "Publikasi" ||
        current.status !== "Publikasi" ||
        updates.thumbnailUrl !== undefined;
      if (nextStatus === "Publikasi" && isPublishingOrEditingThumb && !this._hasValidPhotoUrl(nextThumb)) {
        this._reportError("Berita tidak dapat dipublikasikan tanpa foto utama.");
        return null;
      }
      const now = new Date().toISOString();

      let publishedAt = current.publishedAt;
      if (nextStatus === "Publikasi" && current.status !== "Publikasi") {
        publishedAt = now;
      } else if (nextStatus !== "Publikasi") {
        publishedAt = null;
      }

      const updated = this._normalizeItem({
        ...current,
        ...updates,
        id: current.id,
        status: nextStatus,
        publishedAt,
        createdAt: current.createdAt,
        updatedAt: now
      });

      const prevThumb = current.thumbnailUrl;
      this.items[idx] = updated;
      this._persistItems();
      const { id: _id, createdAt: _createdAt, viewCount: _viewCount, ...mutableFields } = updated;
      this._fbUpdateDoc("jadwal_liputan", updated.id, mutableFields);
      if (updates.thumbnailUrl !== undefined && prevThumb && prevThumb !== updated.thumbnailUrl) {
        this.removePhotoByUrl(prevThumb).catch(() => {});
      }
      this.logActivity({
        aksi: "update",
        modul: "Jadwal Liputan",
        targetId: updated.id,
        targetLabel: updated.judul,
        detail: "Pembaruan jadwal liputan"
      });
      return { ...updated };
    }

    moveStage(id, targetStage) {
      if (!STAGES.includes(targetStage)) return null;
      const idx = this.items.findIndex((item) => item.id === id);
      if (idx === -1) return null;

      const current = this.items[idx];
      if (targetStage === "Publikasi" && String(current.judul || "").trim().length < 3) {
        return null;
      }
      if (targetStage === "Publikasi" && !this._hasValidPhotoUrl(current.thumbnailUrl)) {
        this._reportError("Berita tidak dapat dipublikasikan tanpa foto utama.");
        return null;
      }
      const newlyPublished = targetStage === "Publikasi" && current.status !== "Publikasi";
      const now = new Date().toISOString();

      const updated = this._normalizeItem({
        ...current,
        status: targetStage,
        publishedAt: targetStage === "Publikasi" ? (current.publishedAt || now) : null,
        updatedAt: now
      });

      this.items[idx] = updated;
      this._persistItems();
      this._fbUpdateDoc("jadwal_liputan", updated.id, {
        status: updated.status,
        publishedAt: updated.publishedAt,
        updatedAt: updated.updatedAt
      });
      this.logActivity({
        aksi: targetStage === "Publikasi" ? "publish" : "unpublish",
        modul: "Produksi Konten",
        targetId: updated.id,
        targetLabel: updated.judul,
        detail: `Status diubah ke ${targetStage}`
      });
      return { item: { ...updated }, newlyPublished };
    }

    deleteItem(id) {
      const target = this.items.find((item) => item.id === id);
      const prevLength = this.items.length;
      this.items = this.items.filter((item) => item.id !== id);
      if (this.items.length !== prevLength) {
        this._persistItems();
        this._fbDeleteDoc("jadwal_liputan", id);
        if (target?.thumbnailUrl) {
          this.removePhotoByUrl(target.thumbnailUrl).catch(() => {});
        }
        this.logActivity({
          aksi: "delete",
          modul: "Jadwal Liputan",
          targetId: id,
          targetLabel: target?.judul || id,
          detail: "Menghapus jadwal liputan"
        });
        return true;
      }
      return false;
    }

    getPeliput() {
      return this.peliput.map((p) => ({ ...p }));
    }

    getPeliputById(id) {
      const found = this.peliput.find((p) => p.id === id);
      return found ? { ...found } : null;
    }

    findPeliputByName(name) {
      const target = String(name || "").trim().toLowerCase();
      if (!target) return null;
      const found = this.peliput.find((p) => p.nama.toLowerCase() === target);
      return found ? { ...found } : null;
    }

    addPeliput(payload) {
      const nama = String(payload?.nama || "").trim();
      if (!nama) return null;
      const clean = this._normalizePeliput({
        ...payload,
        nama,
        id: this._generateSlugId(nama, this.peliput)
      });
      this.peliput.push(clean);
      this.peliput.sort((a, b) => a.nama.localeCompare(b.nama, "id"));
      this._persistPeliput();
      this._fbSaveDoc("tim_peliput", clean.id, clean);
      return { ...clean };
    }

    updatePeliput(id, updates) {
      const idx = this.peliput.findIndex((p) => p.id === id);
      if (idx === -1) return null;
      const prevNama = this.peliput[idx].nama;
      const updated = this._normalizePeliput({
        ...this.peliput[idx],
        ...updates,
        id
      });
      if (!updated.nama) return null;
      this.peliput[idx] = updated;
      this.peliput.sort((a, b) => a.nama.localeCompare(b.nama, "id"));

      if (prevNama && updated.nama !== prevNama) {
        let itemsChanged = false;
        this.items = this.items.map((item) => {
          if (item.pic === prevNama || item.penulis === prevNama) {
            itemsChanged = true;
            const nextItem = {
              ...item,
              pic: item.pic === prevNama ? updated.nama : item.pic,
              penulis: item.penulis === prevNama ? updated.nama : item.penulis
            };
            this._fbUpdateDoc("jadwal_liputan", nextItem.id, {
              pic: nextItem.pic,
              penulis: nextItem.penulis
            });
            return nextItem;
          }
          return item;
        });
        if (itemsChanged) {
          this._reportIfFailed(this.adapter.saveItems(this.items));
        }
      }

      this._persistPeliput();
      this._fbUpdateDoc("tim_peliput", updated.id, {
        nama: updated.nama,
        peran: updated.peran,
        noWa: updated.noWa
      });
      return { ...updated };
    }

    deletePeliput(id) {
      const prevLen = this.peliput.length;
      this.peliput = this.peliput.filter((p) => p.id !== id);
      if (this.peliput.length !== prevLen) {
        this._persistPeliput();
        this._fbDeleteDoc("tim_peliput", id);
        return true;
      }
      return false;
    }

    /* ----- Data Anggota Dewan & Kehadiran Rapat (Admin-Only) ----- */
    _normalizeDewan(raw) {
      const nama = String(raw.nama || "").trim();
      return {
        id: String(raw.id || slugifyId(nama || "anggota-dewan", 56)).trim(),
        nama,
        komisi: String(raw.komisi || "Komisi I").trim(),
        fraksi: String(raw.fraksi || "Fraksi PDI Perjuangan").trim(),
        dapil: String(raw.dapil || "Dapil 1").trim(),
        jabatan: String(raw.jabatan || "Anggota").trim(),
        fotoUrl: String(raw.fotoUrl || "").trim(),
        fotoPath: String(raw.fotoPath || "").trim(),
        aktif: raw.aktif !== false
      };
    }

    _normalizeRapat(raw) {
      const now = new Date().toISOString();
      const tanggal = /^\d{4}-\d{2}-\d{2}$/.test(String(raw?.tanggal || "").trim())
        ? String(raw.tanggal).trim()
        : toISODate(new Date());
      const waktuMatch = String(raw?.waktu || "09:00").trim().match(/^(\d{1,2})[:.](\d{2})/);
      const waktu = waktuMatch
        ? `${String(Math.min(23, Math.max(0, Number(waktuMatch[1])))).padStart(2, "0")}:${String(Math.min(59, Math.max(0, Number(waktuMatch[2])))).padStart(2, "0")}`
        : "09:00";
      const judul = String(raw?.judul || raw?.judulRapat || "").trim().slice(0, 300);
      const jenisRapat = String(raw?.jenisRapat || "Rapat Paripurna").trim().slice(0, 120) || "Rapat Paripurna";
      return {
        id: String(raw?.id || raw?.jadwalId || buildJadwalSlug(tanggal, judul || "rapat")).trim(),
        judul,
        jenisRapat,
        tanggal,
        waktu,
        lokasi: String(raw?.lokasi || "").trim().slice(0, 300),
        createdAt: String(raw?.createdAt || "").trim(),
        updatedAt: String(raw?.updatedAt || now).trim()
      };
    }

    _persistRapat() {
      this._reportIfFailed(this.adapter.saveRapat(this.rapat));
      this._notify();
    }

    getJenisRapatOptions() {
      const komisiNames = (this.dewanMeta?.komisi || []).map((k) => k.nama).filter(Boolean);
      const seen = new Set();
      const out = [];
      [...JENIS_RAPAT_PRESETS, ...komisiNames].forEach((label) => {
        const clean = String(label || "").trim();
        const key = clean.toLowerCase();
        if (clean && !seen.has(key)) {
          seen.add(key);
          out.push(clean);
        }
      });
      return out;
    }

    getRapat() {
      return this.rapat
        .map((r) => ({ ...r }))
        .sort((a, b) => {
          const dCmp = (b.tanggal || "").localeCompare(a.tanggal || "");
          if (dCmp !== 0) return dCmp;
          return (b.waktu || "").localeCompare(a.waktu || "");
        });
    }

    getRapatById(id) {
      if (!id) return null;
      const found = this.rapat.find((r) => r.id === id);
      return found ? { ...found } : null;
    }

    findLinkedRapatForItem(item) {
      if (!item) return null;
      const byId = this.getRapatById(item.id);
      if (byId) return byId;
      const normTitle = String(item.judul || "").trim().toLowerCase();
      const normDate = String(item.tanggal || "").trim();
      if (!normTitle) return null;
      const matched = this.rapat.find(
        (r) =>
          String(r.judul || "").trim().toLowerCase() === normTitle &&
          (!normDate || String(r.tanggal || "").trim() === normDate)
      );
      return matched ? { ...matched } : null;
    }

    addRapat(payload = {}) {
      const judul = String(payload.judul || "").trim();
      if (!judul) return null;
      const tanggal = String(payload.tanggal || toISODate(new Date())).trim();
      const requestedId = String(payload.id || "").trim();
      if (requestedId) {
        const existing = this.getRapatById(requestedId);
        if (existing) return existing;
      }
      const baseSlug = requestedId || buildJadwalSlug(tanggal, judul);
      const id = requestedId && !this.rapat.some((r) => r.id === requestedId)
        ? requestedId
        : this._generateSlugId(baseSlug, this.rapat);
      const now = new Date().toISOString();
      const created = this._normalizeRapat({
        ...payload,
        id,
        judul,
        tanggal,
        createdAt: now,
        updatedAt: now
      });

      this.rapat.push(created);
      this._reportIfFailed(this.adapter.saveRapat(this.rapat));

      let populatedCount = 0;
      if (payload.autoPopulate !== false && this.dewan.length > 0) {
        let scopeFilter = {};
        if (payload.participantScope && typeof payload.participantScope === "object") {
          scopeFilter = this.resolveParticipantScopeFilter(payload.participantScope);
        } else {
          const jenisLower = created.jenisRapat.toLowerCase();
          if (jenisLower.includes("pimpinan")) {
            scopeFilter = { pimpinanOnly: true };
          } else {
            const komisiList = (this.dewanMeta?.komisi || []).map((k) => k.nama);
            const matchedKomisi = komisiList.find((k) => {
              const kl = k.toLowerCase();
              return jenisLower === kl || jenisLower === `rapat ${kl}` || matchesKomisiFilter(k, jenisLower.replace(/^rapat\s+/, ""));
            });
            if (matchedKomisi) scopeFilter = { komisi: matchedKomisi };
          }
        }
        const popRes = this.bulkPopulateDewanToMeeting(
          created.id,
          scopeFilter,
          { skipSync: true }
        );
        populatedCount = popRes.added;
      }

      this._notify();
      this._fbSaveKehadiran(created.id);
      return { ...created, populatedCount };
    }

    updateRapat(id, partial = {}) {
      const idx = this.rapat.findIndex((r) => r.id === id);
      if (idx === -1) return null;
      const prev = this.rapat[idx];
      const updated = this._normalizeRapat({
        ...prev,
        ...partial,
        id: prev.id,
        createdAt: prev.createdAt,
        updatedAt: new Date().toISOString()
      });
      if (!updated.judul) return null;
      this.rapat[idx] = updated;
      this._persistRapat();
      this._fbUpdateRapatMeta(updated.id, {
        judulRapat: updated.judul,
        jenisRapat: updated.jenisRapat,
        tanggal: updated.tanggal,
        waktu: updated.waktu,
        lokasi: updated.lokasi
      });
      return { ...updated };
    }

    deleteRapat(id) {
      if (!id) return false;
      const prevLen = this.rapat.length;
      this.rapat = this.rapat.filter((r) => r.id !== id);
      const prevAbs = this.absensi.length;
      this.absensi = this.absensi.filter((a) => a.jadwalId !== id);
      if (this.rapat.length === prevLen && this.absensi.length === prevAbs) return false;

      this._reportIfFailed(this.adapter.saveRapat(this.rapat));
      if (this.absensi.length !== prevAbs) {
        this._reportIfFailed(this.adapter.saveAbsensi(this.absensi));
      }
      this._fbDeleteDoc("kehadiran_dewan", id);
      this._notify();
      return true;
    }

    _normalizeAbsensi(raw) {
      const status = ABSENSI_STATUS.includes(raw.status) ? raw.status : "Belum Hadir";
      const jadwalId = String(raw.jadwalId || "").trim();
      const dewanId = String(raw.dewanId || "").trim();
      return {
        id: String(raw.id || `${jadwalId}__${dewanId}`),
        jadwalId,
        dewanId,
        status,
        checkedInAt: status === "Belum Hadir" ? "" : String(raw.checkedInAt || "").trim(),
        verifiedBy: status === "Belum Hadir" ? "" : String(raw.verifiedBy || "").trim(),
        catatan: String(raw.catatan || "").trim()
      };
    }

    _persistDewan() {
      this._reportIfFailed(this.adapter.saveDewan(this.dewan));
      this._notify();
    }

    _persistDewanMeta() {
      this._reportIfFailed(this.adapter.saveDewanMeta(this.dewanMeta));
      this._notify();
    }

    _persistAbsensi() {
      this._reportIfFailed(this.adapter.saveAbsensi(this.absensi));
      this._notify();
    }

    _normalizeDewanMeta(raw, syncFromDewan = null) {
      const defaults = createDefaultDewanMeta();
      const result = {};
      DEWAN_META_TYPES.forEach((type) => {
        const list = Array.isArray(raw && raw[type]) ? raw[type] : defaults[type];
        const seen = new Set();
        const usedIds = new Set();
        const normalized = [];
        list.forEach((entry) => {
          const nama = String(typeof entry === "string" ? entry : (entry && entry.nama) || "").trim();
          const key = nama.toLowerCase();
          if (!nama || nama === "-" || seen.has(key)) return;
          seen.add(key);
          const id = uniqueSlugId((entry && entry.id) || nama, usedIds);
          usedIds.add(id);
          normalized.push({ id, nama });
        });
        if (Array.isArray(syncFromDewan)) {
          syncFromDewan.forEach((d) => {
            const val = String(d && d[type] || "").trim();
            const key = val.toLowerCase();
            if (val && val !== "-" && !seen.has(key)) {
              seen.add(key);
              const id = uniqueSlugId(val, usedIds);
              usedIds.add(id);
              normalized.push({ id, nama: val });
            }
          });
        }
        result[type] = normalized;
      });
      return result;
    }

    getDewanMeta(type) {
      if (!DEWAN_META_TYPES.includes(type)) return [];
      const list = Array.isArray(this.dewanMeta[type]) ? this.dewanMeta[type] : [];
      return list.map((entry) => ({
        ...entry,
        count: this.dewan.filter((d) => d[type] === entry.nama).length
      }));
    }

    addDewanMeta(type, nama) {
      if (!DEWAN_META_TYPES.includes(type)) {
        return { ok: false, error: "Kategori referensi tidak valid." };
      }
      const clean = String(nama || "").trim();
      if (!clean || clean === "-") {
        return { ok: false, error: "Nama referensi tidak boleh kosong." };
      }
      const list = this.dewanMeta[type] || [];
      if (list.length >= 100) {
        return { ok: false, error: "Maksimal 100 item referensi per kategori." };
      }
      if (list.some((item) => item.nama.toLowerCase() === clean.toLowerCase())) {
        return { ok: false, error: `"${clean}" sudah terdaftar.` };
      }
      const item = {
        id: this._generateSlugId(clean, list),
        nama: clean
      };
      this.dewanMeta[type] = [...list, item];
      this._persistDewanMeta();
      this._fbSaveReferensi(type);
      return { ok: true, item: { ...item, count: 0 } };
    }

    updateDewanMeta(type, id, nextNama) {
      if (!DEWAN_META_TYPES.includes(type)) {
        return { ok: false, error: "Kategori referensi tidak valid." };
      }
      const clean = String(nextNama || "").trim();
      if (!clean || clean === "-") {
        return { ok: false, error: "Nama referensi tidak boleh kosong." };
      }
      const list = this.dewanMeta[type] || [];
      const idx = list.findIndex((item) => item.id === id);
      if (idx === -1) {
        return { ok: false, error: "Data referensi tidak ditemukan." };
      }
      if (list.some((item, i) => i !== idx && item.nama.toLowerCase() === clean.toLowerCase())) {
        return { ok: false, error: `"${clean}" sudah terdaftar.` };
      }
      const prevNama = list[idx].nama;
      const otherIds = new Set(list.filter((_, i) => i !== idx).map((x) => x.id));
      const updated = { id: uniqueSlugId(clean, otherIds), nama: clean };
      this.dewanMeta[type] = list.map((item, i) => (i === idx ? updated : item));

      let updatedMembers = 0;
      const updatedMemberIds = new Set();
      if (prevNama !== clean) {
        this.dewan = this.dewan.map((d) => {
          if (d[type] === prevNama) {
            updatedMembers += 1;
            updatedMemberIds.add(d.id);
            const nextMember = { ...d, [type]: clean };
            this._fbSaveDoc("anggota_dewan", nextMember.id, nextMember);
            return nextMember;
          }
          return d;
        });
        if (updatedMembers > 0) {
          this._reportIfFailed(this.adapter.saveDewan(this.dewan));
          const affectedMeetings = Array.from(
            new Set(this.absensi.filter((a) => updatedMemberIds.has(a.dewanId)).map((a) => a.jadwalId))
          );
          affectedMeetings.forEach((jid) => this._fbSaveKehadiran(jid));
        }
      }

      this._persistDewanMeta();
      this._fbSaveReferensi(type);
      return { ok: true, item: { ...updated }, updatedMembers };
    }

    deleteDewanMeta(type, id) {
      if (!DEWAN_META_TYPES.includes(type)) {
        return { ok: false, error: "Kategori referensi tidak valid." };
      }
      const list = this.dewanMeta[type] || [];
      const target = list.find((item) => item.id === id);
      if (!target) {
        return { ok: false, error: "Data referensi tidak ditemukan." };
      }
      this.dewanMeta[type] = list.filter((item) => item.id !== id);

      let affectedMembers = 0;
      const affectedMemberIds = new Set();
      this.dewan = this.dewan.map((d) => {
        if (d[type] === target.nama) {
          affectedMembers += 1;
          affectedMemberIds.add(d.id);
          const nextMember = { ...d, [type]: "-" };
          this._fbUpdateDoc("anggota_dewan", nextMember.id, { [type]: "-" });
          return nextMember;
        }
        return d;
      });
      if (affectedMembers > 0) {
        this._reportIfFailed(this.adapter.saveDewan(this.dewan));
        const affectedMeetings = Array.from(
          new Set(this.absensi.filter((a) => affectedMemberIds.has(a.dewanId)).map((a) => a.jadwalId))
        );
        affectedMeetings.forEach((jid) => this._fbSaveKehadiran(jid));
      }

      this._persistDewanMeta();
      this._fbSaveReferensi(type);
      return { ok: true, removed: { ...target }, affectedMembers };
    }

    getDewan() {
      return this.dewan
        .map((d) => ({ ...d }))
        .sort(compareDewanByJabatan);
    }

    getDewanFilterOptions() {
      return {
        komisi: (this.dewanMeta.komisi || []).map((x) => x.nama),
        fraksi: (this.dewanMeta.fraksi || []).map((x) => x.nama),
        dapil: (this.dewanMeta.dapil || []).map((x) => x.nama),
        jabatan: (this.dewanMeta.jabatan || []).map((x) => x.nama)
      };
    }

    addDewan(payload) {
      const nama = String(payload?.nama || "").trim();
      if (!nama) return null;
      const item = this._normalizeDewan({
        ...payload,
        nama,
        id: this._generateSlugId(nama, this.dewan)
      });
      this.dewan.push(item);
      this._persistDewan();
      this._fbSaveDoc("anggota_dewan", item.id, item);
      return { ...item };
    }

    updateDewan(id, partial) {
      const idx = this.dewan.findIndex((d) => d.id === id);
      if (idx === -1) return null;
      const prev = this.dewan[idx];
      const updated = this._normalizeDewan({
        ...prev,
        ...partial,
        id
      });
      if (!updated.nama) return null;
      this.dewan[idx] = updated;
      this._persistDewan();
      const { id: _id, ...mutableDewan } = updated;
      this._fbUpdateDoc("anggota_dewan", updated.id, mutableDewan);
      if (prev.fotoPath && prev.fotoPath !== updated.fotoPath) {
        this.removeDewanPhoto(prev.fotoPath).catch(() => {});
      } else if (prev.fotoUrl && prev.fotoUrl !== updated.fotoUrl && !updated.fotoPath) {
        this.removePhotoByUrl(prev.fotoUrl).catch(() => {});
      }
      const affectedJadwalIds = Array.from(
        new Set(this.absensi.filter((a) => a.dewanId === id).map((a) => a.jadwalId))
      );
      affectedJadwalIds.forEach((jid) => this._fbSaveKehadiran(jid));
      return { ...updated };
    }

    deleteDewan(id) {
      const target = this.dewan.find((d) => d.id === id);
      const prevLen = this.dewan.length;
      this.dewan = this.dewan.filter((d) => d.id !== id);
      if (this.dewan.length !== prevLen) {
        const affectedJadwalIds = Array.from(
          new Set(this.absensi.filter((a) => a.dewanId === id).map((a) => a.jadwalId))
        );
        const prevAbs = this.absensi.length;
        this.absensi = this.absensi.filter((a) => a.dewanId !== id);
        this._reportIfFailed(this.adapter.saveDewan(this.dewan));
        if (this.absensi.length !== prevAbs) {
          this._reportIfFailed(this.adapter.saveAbsensi(this.absensi));
        }
        this._fbDeleteDoc("anggota_dewan", id);
        if (target?.fotoPath) {
          this.removeDewanPhoto(target.fotoPath).catch(() => {});
        } else if (target?.fotoUrl) {
          this.removePhotoByUrl(target.fotoUrl).catch(() => {});
        }
        affectedJadwalIds.forEach((jid) => this._fbSaveKehadiran(jid));
        this._notify();
        return true;
      }
      return false;
    }

    getAbsensiByJadwal(jadwalId) {
      if (!jadwalId) return [];
      const dewanMap = new Map(this.dewan.map((d) => [d.id, d]));
      return this.absensi
        .filter((a) => a.jadwalId === jadwalId && dewanMap.has(a.dewanId))
        .map((a) => {
          const member = dewanMap.get(a.dewanId);
          return {
            ...a,
            nama: member.nama,
            komisi: member.komisi,
            fraksi: member.fraksi,
            dapil: member.dapil,
            jabatan: member.jabatan,
            fotoUrl: member.fotoUrl || "",
            fotoPath: member.fotoPath || ""
          };
        })
        .sort(compareDewanByJabatan);
    }

    resolveParticipantScopeFilter(scope = {}) {
      if (!scope || typeof scope !== "object") return {};
      const mode = String(scope.mode || "all").trim().toLowerCase();
      const value = String(scope.value || "").trim();
      if (mode === "pimpinan") return { pimpinanOnly: true };
      if (mode === "komisi" && value && value !== "Semua") return { komisi: value };
      if (mode === "fraksi" && value && value !== "Semua") return { fraksi: value };
      return {};
    }

    getMatchingDewanCount(filter = {}) {
      const komisi = filter.komisi && filter.komisi !== "Semua" ? filter.komisi : "";
      const fraksi = filter.fraksi && filter.fraksi !== "Semua" ? filter.fraksi : "";
      const dapil = filter.dapil && filter.dapil !== "Semua" ? filter.dapil : "";
      const pimpinanOnly = Boolean(filter.pimpinanOnly);
      return this.dewan.filter((d) => {
        if (d.aktif === false) return false;
        if (pimpinanOnly && !isDewanPimpinan(d)) return false;
        if (komisi && !matchesKomisiFilter(d.komisi, komisi)) return false;
        if (fraksi && d.fraksi !== fraksi) return false;
        if (dapil && d.dapil !== dapil) return false;
        return true;
      }).length;
    }

    bulkPopulateDewanToMeeting(jadwalId, filter = {}, options = {}) {
      if (!jadwalId) return { added: 0, total: 0, matchedCount: 0 };
      const komisi = filter.komisi && filter.komisi !== "Semua" ? filter.komisi : "";
      const fraksi = filter.fraksi && filter.fraksi !== "Semua" ? filter.fraksi : "";
      const dapil = filter.dapil && filter.dapil !== "Semua" ? filter.dapil : "";
      const pimpinanOnly = Boolean(filter.pimpinanOnly);

      const existingIds = new Set(
        this.absensi.filter((a) => a.jadwalId === jadwalId).map((a) => a.dewanId)
      );

      const matched = this.dewan.filter((d) => {
        if (d.aktif === false) return false;
        if (pimpinanOnly && !isDewanPimpinan(d)) return false;
        if (komisi && !matchesKomisiFilter(d.komisi, komisi)) return false;
        if (fraksi && d.fraksi !== fraksi) return false;
        if (dapil && d.dapil !== dapil) return false;
        return true;
      });

      let added = 0;
      let capReached = false;
      const MAX_PESERTA = 500;
      let currentCount = existingIds.size;
      matched.forEach((d) => {
        if (!existingIds.has(d.id)) {
          if (currentCount >= MAX_PESERTA) {
            capReached = true;
            return;
          }
          this.absensi.push(
            this._normalizeAbsensi({
              id: `${jadwalId}__${d.id}`,
              jadwalId,
              dewanId: d.id,
              status: "Belum Hadir",
              checkedInAt: "",
              verifiedBy: "",
              catatan: ""
            })
          );
          added += 1;
          currentCount += 1;
        }
      });

      if (added > 0) {
        if (options.skipSync) {
          this._reportIfFailed(this.adapter.saveAbsensi(this.absensi));
        } else {
          this._persistAbsensi();
          this._fbSaveKehadiran(jadwalId);
        }
      }
      const total = this.absensi.filter((a) => a.jadwalId === jadwalId).length;
      return { added, total, matchedCount: matched.length, capReached };
    }

    setDewanAttendance(jadwalId, dewanId, status, options = {}) {
      if (!jadwalId || !dewanId) return null;
      const safeStatus = ABSENSI_STATUS.includes(status) ? status : "Belum Hadir";
      const idx = this.absensi.findIndex((a) => a.jadwalId === jadwalId && a.dewanId === dewanId);
      if (idx === -1) {
        const count = this.absensi.filter((a) => a.jadwalId === jadwalId).length;
        if (count >= 500) {
          this._reportError("Daftar hadir rapat sudah mencapai batas maksimal 500 peserta.");
          return null;
        }
      }
      const prev = idx >= 0 ? this.absensi[idx] : null;
      const keepTimestamp = prev && prev.status === safeStatus && prev.checkedInAt;
      const nowIso = safeStatus === "Belum Hadir"
        ? ""
        : (keepTimestamp ? prev.checkedInAt : new Date().toISOString());
      const verifier = safeStatus === "Belum Hadir"
        ? ""
        : String(options.verifiedBy || prev?.verifiedBy || this.branding.roleLabel || "Admin Sekretariat").trim();

      const nextRecord = this._normalizeAbsensi({
        id: `${jadwalId}__${dewanId}`,
        jadwalId,
        dewanId,
        status: safeStatus,
        checkedInAt: nowIso,
        verifiedBy: verifier,
        catatan: options.catatan !== undefined
          ? String(options.catatan || "").trim().slice(0, 200)
          : (safeStatus === "Hadir" || safeStatus === "Belum Hadir" ? "" : (prev?.catatan || ""))
      });

      if (idx >= 0) {
        this.absensi[idx] = nextRecord;
      } else {
        this.absensi.push(nextRecord);
      }

      this._persistAbsensi();
      this._fbSaveKehadiran(jadwalId);
      return { ...nextRecord };
    }

    bulkSetMeetingAttendance(jadwalId, dewanIds, status = "Hadir", options = {}) {
      if (!jadwalId || !Array.isArray(dewanIds) || dewanIds.length === 0) return 0;
      const safeStatus = ABSENSI_STATUS.includes(status) ? status : "Hadir";
      const nowIso = safeStatus === "Belum Hadir" ? "" : new Date().toISOString();
      const verifier = safeStatus === "Belum Hadir"
        ? ""
        : String(options.verifiedBy || this.branding.roleLabel || "Admin Sekretariat").trim();
      const targetSet = new Set(dewanIds);
      let updatedCount = 0;

      this.absensi = this.absensi.map((row) => {
        if (row.jadwalId !== jadwalId || !targetSet.has(row.dewanId)) return row;
        if (row.status === safeStatus) return row;
        updatedCount += 1;
        return this._normalizeAbsensi({
          ...row,
          status: safeStatus,
          checkedInAt: nowIso,
          verifiedBy: verifier,
          catatan: safeStatus === "Hadir" || safeStatus === "Belum Hadir" ? "" : row.catatan
        });
      });

      if (updatedCount > 0) {
        this._persistAbsensi();
        this._fbSaveKehadiran(jadwalId);
      }
      return updatedCount;
    }

    removeDewanFromMeeting(jadwalId, dewanId) {
      if (!jadwalId || !dewanId) return false;
      const prevLen = this.absensi.length;
      this.absensi = this.absensi.filter((a) => !(a.jadwalId === jadwalId && a.dewanId === dewanId));
      if (this.absensi.length !== prevLen) {
        this._persistAbsensi();
        this._fbSaveKehadiran(jadwalId);
        return true;
      }
      return false;
    }

    clearMeetingAttendance(jadwalId) {
      if (!jadwalId) return false;
      const prevLen = this.absensi.length;
      this.absensi = this.absensi.filter((a) => a.jadwalId !== jadwalId);
      if (this.absensi.length !== prevLen) {
        this._persistAbsensi();
        this._fbSaveKehadiran(jadwalId);
        return true;
      }
      return false;
    }

    getAttendanceSummary(jadwalId) {
      const rows = this.getAbsensiByJadwal(jadwalId);
      const total = rows.length;
      const hadir = rows.filter((r) => r.status === "Hadir").length;
      const izin = rows.filter((r) => r.status === "Izin").length;
      const sakit = rows.filter((r) => r.status === "Sakit").length;
      const belumHadir = rows.filter((r) => r.status === "Belum Hadir").length;
      const quorumPct = total > 0 ? Math.round((hadir / total) * 100) : 0;
      return { total, hadir, izin, sakit, belumHadir, quorumPct };
    }

    exportBackupPayload() {
      return {
        app: "dprd-brebes-humas",
        schemaVersion: SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        peliput: this.getPeliput(),
        dresscodes: this.getDresscodes(),
        dewan: this.getDewan(),
        dewanMeta: this._normalizeDewanMeta(this.dewanMeta),
        rapat: this.getRapat(),
        absensi: this.absensi.map((a) => ({ ...a })),
        items: this.getItems()
      };
    }

    parseBackupPayload(rawText) {
      if (typeof rawText !== "string" || !rawText.trim()) {
        return { ok: false, error: "Berkas cadangan kosong." };
      }
      if (rawText.length > 10 * 1024 * 1024) {
        return { ok: false, error: "Ukuran berkas cadangan melebihi batas 10 MB." };
      }
      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return { ok: false, error: "Format berkas cadangan tidak valid atau rusak." };
      }
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return { ok: false, error: "Struktur berkas cadangan tidak dikenali." };
      }
      const hasKnownKeys = ["items", "peliput", "dewan", "rapat", "absensi", "dresscodes", "dewanMeta"]
        .some((k) => parsed[k] !== undefined);
      if (!hasKnownKeys) {
        return { ok: false, error: "Berkas ini bukan cadangan resmi Sistem Humas DPRD Brebes." };
      }

      const rawItems = Array.isArray(parsed.items) ? parsed.items.slice(0, 1000) : [];
      const rawPeliput = Array.isArray(parsed.peliput) ? parsed.peliput.slice(0, 200) : [];
      const rawDewan = Array.isArray(parsed.dewan) ? parsed.dewan.slice(0, 500) : [];
      const rawRapat = Array.isArray(parsed.rapat) ? parsed.rapat.slice(0, 500) : [];
      const rawAbsensi = Array.isArray(parsed.absensi) ? parsed.absensi.slice(0, 5000) : [];
      const rawDresscodes = Array.isArray(parsed.dresscodes) ? parsed.dresscodes.slice(0, 100) : null;
      const rawDewanMeta = parsed.dewanMeta && typeof parsed.dewanMeta === "object" ? parsed.dewanMeta : null;

      const items = rawItems
        .map((it) => this._normalizeItem(it))
        .filter((it) => it.id && it.judul)
        .map((it) => {
          if (it.status === "Publikasi" && !this._hasValidPhotoUrl(it.thumbnailUrl)) {
            return { ...it, status: "Terjadwal", publishedAt: null };
          }
          return it;
        });
      const peliput = rawPeliput.map((p) => this._normalizePeliput(p)).filter((p) => p.id && p.nama);
      const dewan = rawDewan.map((d) => this._normalizeDewan(d)).filter((d) => d.id && d.nama);
      const rapat = rawRapat.map((r) => this._normalizeRapat(r)).filter((r) => r.id && r.judul);
      const absensi = rawAbsensi.map((a) => this._normalizeAbsensi(a)).filter((a) => a.jadwalId && a.dewanId);
      const dresscodes = rawDresscodes ? this._normalizeDresscodes(rawDresscodes) : null;
      const dewanMeta = rawDewanMeta ? this._normalizeDewanMeta(rawDewanMeta) : null;

      const totalRecords = items.length + peliput.length + dewan.length + rapat.length;
      if (totalRecords === 0) {
        return { ok: false, error: "Tidak ada data valid yang dapat dipulihkan dari berkas ini." };
      }

      return {
        ok: true,
        exportedAt: typeof parsed.exportedAt === "string" ? parsed.exportedAt : "",
        data: { items, peliput, dewan, rapat, absensi, dresscodes, dewanMeta },
        counts: {
          items: items.length,
          peliput: peliput.length,
          dewan: dewan.length,
          rapat: rapat.length,
          absensi: absensi.length
        }
      };
    }

    async restoreBackupPayload(backupData) {
      if (!backupData || typeof backupData !== "object") {
        return { ok: false, error: "Data pemulihan tidak valid." };
      }
      const mergeById = (existing, incoming) => {
        const map = new Map(existing.map((r) => [r.id, r]));
        incoming.forEach((r) => {
          if (r && r.id) map.set(r.id, r);
        });
        return Array.from(map.values());
      };

      const tasks = [];
      if (Array.isArray(backupData.peliput) && backupData.peliput.length > 0) {
        this.peliput = mergeById(this.peliput, backupData.peliput)
          .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
        this._persistPeliput();
        backupData.peliput.forEach((p) => tasks.push(this._fbSaveDoc("tim_peliput", p.id, p)));
      }
      if (Array.isArray(backupData.dresscodes) && backupData.dresscodes.length > 0) {
        this.dresscodes = this._normalizeDresscodes([...this.dresscodes, ...backupData.dresscodes]);
        this._persistDresscodes();
        tasks.push(this._fbSaveReferensi("dresscode", this.dresscodes));
      }
      if (backupData.dewanMeta) {
        this.dewanMeta = this._normalizeDewanMeta(backupData.dewanMeta);
        this._persistDewanMeta();
        DEWAN_META_TYPES.forEach((tipe) => tasks.push(this._fbSaveReferensi(tipe, this.dewanMeta[tipe])));
      }
      if (Array.isArray(backupData.dewan) && backupData.dewan.length > 0) {
        this.dewan = mergeById(this.dewan, backupData.dewan)
          .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
        this._persistDewan();
        backupData.dewan.forEach((d) => tasks.push(this._fbSaveDoc("anggota_dewan", d.id, d)));
      }
      if (Array.isArray(backupData.rapat) && backupData.rapat.length > 0) {
        this.rapat = mergeById(this.rapat, backupData.rapat);
        this._persistRapat();
      }
      if (Array.isArray(backupData.absensi) && backupData.absensi.length > 0) {
        const absMap = new Map(this.absensi.map((a) => [`${a.jadwalId}__${a.dewanId}`, a]));
        backupData.absensi.forEach((a) => absMap.set(`${a.jadwalId}__${a.dewanId}`, a));
        this.absensi = Array.from(absMap.values());
        this._persistAbsensi();
      }
      const touchedRapatIds = new Set([
        ...(backupData.rapat || []).map((r) => r.id),
        ...(backupData.absensi || []).map((a) => a.jadwalId)
      ]);
      touchedRapatIds.forEach((rid) => {
        if (this.getRapatById(rid)) tasks.push(this._fbSaveKehadiran(rid));
      });
      if (Array.isArray(backupData.items) && backupData.items.length > 0) {
        this.items = mergeById(this.items, backupData.items);
        this._persistItems();
        backupData.items.forEach((it) => tasks.push(this._fbSaveDoc("jadwal_liputan", it.id, it)));
      }

      const results = await Promise.allSettled(tasks);
      const failed = results.filter((r) => r.status === "rejected" || (r.value && r.value.ok === false)).length;
      this._notify();
      return {
        ok: failed === 0,
        failed,
        restored: {
          items: (backupData.items || []).length,
          peliput: (backupData.peliput || []).length,
          dewan: (backupData.dewan || []).length,
          rapat: (backupData.rapat || []).length
        }
      };
    }

    subscribeBranding(listener) {
      this.brandingListeners.add(listener);
      return () => this.brandingListeners.delete(listener);
    }

    _notifyBranding() {
      const b = this.getBranding();
      this.brandingListeners.forEach((fn) => {
        try { fn(b); } catch (_) { /* ignore */ }
      });
    }

    async saveWhatsAppConfig(cfg) {
      const saved = saveGowaConfig(cfg);
      if (!this.isFirebaseLive() || !DPRDCloud?.firebase?.saveWhatsAppConfig) {
        this._notify();
        return { ok: true, synced: false, data: saved };
      }
      try {
        const res = await DPRDCloud.firebase.saveWhatsAppConfig(this.cloudConfig.firebase, saved);
        this._notify();
        return { ...res, data: saved };
      } catch (err) {
        this._notify();
        return { ok: false, synced: false, error: err?.message || "Gagal menyinkronkan pengaturan.", data: saved };
      }
    }

    getBranding() {
      return { ...this.branding };
    }

    updateBranding(partial) {
      const nextPortal = partial.publicPortalUrl !== undefined
        ? String(partial.publicPortalUrl || "").trim().replace(/\/+$/g, "")
        : String(this.branding.publicPortalUrl || "").trim().replace(/\/+$/g, "");
      const nextLogoUrl = partial.logoUrl !== undefined
        ? String(partial.logoUrl || "").trim()
        : String(this.branding.logoUrl || "").trim();
      const nextLogoPath = partial.logoPath !== undefined
        ? String(partial.logoPath || "").trim()
        : String(this.branding.logoPath || "").trim();
      this.branding = {
        ...this.branding,
        ...partial,
        orgName: String((partial.orgName !== undefined ? partial.orgName : this.branding.orgName) || "").trim() || DEFAULT_BRANDING.orgName,
        subtitle: String((partial.subtitle !== undefined ? partial.subtitle : this.branding.subtitle) || "").trim() || DEFAULT_BRANDING.subtitle,
        roleLabel: String((partial.roleLabel !== undefined ? partial.roleLabel : this.branding.roleLabel) || "").trim() || DEFAULT_BRANDING.roleLabel,
        logoUrl: nextLogoUrl,
        logoPath: nextLogoPath,
        publicPortalUrl: nextPortal,
        tampilAgendaPublik: partial.tampilAgendaPublik !== undefined
          ? Boolean(partial.tampilAgendaPublik)
          : this.branding.tampilAgendaPublik !== false
      };
      this._reportIfFailed(this.adapter.saveBranding(this.branding));
      this._notifyBranding();
      if (this.isFirebaseLive() && this.cloudStatus.authState === "authenticated") {
        DPRDCloud.firebase.saveBranding(this.cloudConfig.firebase, this.branding).catch(() => {});
      }
      return this.getBranding();
    }

    resetBranding() {
      this.branding = { ...DEFAULT_BRANDING };
      this._reportIfFailed(this.adapter.saveBranding(this.branding));
      this._notifyBranding();
      if (this.isFirebaseLive() && this.cloudStatus.authState === "authenticated") {
        DPRDCloud.firebase.saveBranding(this.cloudConfig.firebase, this.branding).catch(() => {});
      }
      return this.getBranding();
    }
  }

  const adapter = new LocalStorageAdapter(STORAGE_KEYS);
  const store = new DPRDStore(adapter);

  export { store };
export const CONSTANTS = {
    STAGES,
    DEWAN_KOMISI,
    DEWAN_FRAKSI,
    DEWAN_DAPIL,
    DEWAN_JABATAN,
    DEWAN_META_TYPES,
    JENIS_RAPAT_PRESETS,
    ABSENSI_STATUS,
    DEFAULT_CATEGORY_SUGGESTIONS,
    DEFAULT_DRESSCODE_SUGGESTIONS,
    slugifyId,
    toISODate,
    getMondayOfWeek,
    addDays
  };
