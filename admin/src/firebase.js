import { initializeApp, getApps, deleteApp } from "firebase/app";
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot
} from "firebase/firestore";
import {
  getAuth,
  setPersistence,
  browserSessionPersistence,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "firebase/auth";

const DEFAULT_SUPABASE_BUCKET = "foto-dewan";
const TAB_SESSION_KEY = "dprd_admin_tab_session_v1";

function formatVersionStamp() {
  return new Date().toISOString().slice(0, 19).replace(/[^0-9]/g, "");
}

export function slugifyId(text, maxLen = 64) {
  const clean = String(text || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
  return (clean || "data").slice(0, maxLen).replace(/-+$/g, "") || "data";
}

export function buildDewanPhotoPath({ komisi, fraksi, nama, ext = "webp" }) {
  const komSlug = slugifyId(komisi || "umum", 32);
  const frkSlug = slugifyId(fraksi || "umum", 40);
  const nameSlug = slugifyId(nama || "anggota", 56);
  const cleanExt = String(ext || "webp").toLowerCase().replace(/[^a-z0-9]/g, "") || "webp";
  return `dewan/${komSlug}/${frkSlug}/${nameSlug}.${cleanExt}`;
}

const CONVERTIBLE_PHOTO_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence"
]);
const HEIC_EXT_PATTERN = /\.(heic|heif)$/i;
const HEIC_FTYP_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs", "mif1", "msf1"]);

async function isHeicBlob(file) {
  const mime = String(file?.type || "").toLowerCase();
  if (mime.includes("heic") || mime.includes("heif")) return true;
  if (file?.name && HEIC_EXT_PATTERN.test(file.name)) return true;
  try {
    const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    if (bytes.length >= 12 && String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]) === "ftyp") {
      const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
      return HEIC_FTYP_BRANDS.has(brand);
    }
  } catch {}
  return false;
}

function loadBlobAsImage(blob) {
  return new Promise((resolve, reject) => {
    const objUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      reject(new Error("Berkas gambar rusak atau tidak dapat diproses."));
    };
    img.src = objUrl;
  });
}

export async function compressPhotoFile(file, { maxSide = 600, quality = 0.84 } = {}) {
  const mime = String(file?.type || "").toLowerCase();
  const hasHeicExt = Boolean(file?.name && HEIC_EXT_PATTERN.test(file.name));
  const mimeAllowed = CONVERTIBLE_PHOTO_TYPES.has(mime) || (hasHeicExt && (!mime || mime === "application/octet-stream"));
  if (!file || !mimeAllowed) {
    throw new Error("Format foto harus JPG, PNG, WebP, atau HEIC.");
  }
  if (typeof file.size !== "number" || file.size < 100) {
    throw new Error("Berkas foto kosong atau rusak.");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Ukuran foto maksimal 10 MB.");
  }

  let sourceBlob = file;
  if (await isHeicBlob(file)) {
    try {
      const mod = await import("heic2any");
      const heic2any = mod?.default || mod;
      const converted = await heic2any({ blob: file, toType: "image/png", quality: 0.92 });
      sourceBlob = Array.isArray(converted) ? converted[0] : converted;
      if (!sourceBlob || sourceBlob.size === 0) {
        throw new Error("Gagal mengonversi gambar HEIC.");
      }
    } catch (err) {
      throw new Error(err?.message || "Gagal mengonversi berkas HEIC/HEIF ke WebP.");
    }
  }

  const img = await loadBlobAsImage(sourceBlob);
  if (!img.width || !img.height || img.width < 16 || img.height < 16) {
    throw new Error("Resolusi gambar terlalu kecil (minimal 16×16 piksel).");
  }
  if (img.width * img.height > 40000000) {
    throw new Error("Resolusi gambar terlalu besar (maksimal 40 megapiksel).");
  }

  const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Browser tidak dapat memproses gambar.");
  }
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  const dataUrl = canvas.toDataURL("image/webp", quality);
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (!b || b.size === 0 || b.type !== "image/webp") {
          reject(new Error("Gagal mengonversi gambar ke format WebP."));
          return;
        }
        resolve(b);
      },
      "image/webp",
      quality
    );
  });

  return { blob, dataUrl, width: w, height: h, ext: "webp", contentType: "image/webp" };
}

class SupabaseStorageClient {
  normalizeConfig(raw) {
    const cfg = raw && typeof raw === "object" ? raw : {};
    const cleanUrl = String(cfg.url || "")
      .trim()
      .replace(/\/(rest|storage)\/v1\/?$/i, "")
      .replace(/\/+$/g, "");
    return {
      url: cleanUrl,
      anonKey: String(cfg.anonKey || "").trim(),
      bucket: slugifyId(cfg.bucket || DEFAULT_SUPABASE_BUCKET, 48) || DEFAULT_SUPABASE_BUCKET,
      storageProxyUrl: String(cfg.storageProxyUrl || "").trim().replace(/\/+$/g, "")
    };
  }

  isConfigured(raw) {
    const cfg = this.normalizeConfig(raw);
    return Boolean(cfg.url && cfg.bucket && (cfg.storageProxyUrl || cfg.anonKey));
  }

  buildPublicUrl(rawCfg, objectPath) {
    const cfg = this.normalizeConfig(rawCfg);
    const cleanPath = String(objectPath || "").replace(/^\/+/g, "");
    if (!cfg.url || !cfg.bucket || !cleanPath) return "";
    const encoded = cleanPath.split("/").map(encodeURIComponent).join("/");
    return `${cfg.url}/storage/v1/object/public/${encodeURIComponent(cfg.bucket)}/${encoded}`;
  }

  extractObjectPathFromPublicUrl(rawCfg, publicUrl) {
    const cfg = this.normalizeConfig(rawCfg);
    const raw = String(publicUrl || "").trim();
    if (!cfg.url || !cfg.bucket || !raw) return "";
    const prefix = `${cfg.url}/storage/v1/object/public/${encodeURIComponent(cfg.bucket)}/`;
    if (!raw.startsWith(prefix)) return "";
    const withoutQuery = raw.slice(prefix.length).split(/[?#]/)[0];
    if (!withoutQuery) return "";
    try {
      return withoutQuery.split("/").map(decodeURIComponent).join("/");
    } catch {
      return withoutQuery;
    }
  }

  async _fetchWithTimeout(url, options = {}, timeoutMs = 25000) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      throw new Error("Koneksi internet terputus. Periksa jaringan lalu coba lagi.");
    }
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      return await fetch(url, controller ? { ...options, signal: controller.signal } : options);
    } catch (err) {
      if (err && err.name === "AbortError") {
        throw new Error("Unggahan foto melebihi batas waktu (25 detik). Periksa koneksi lalu coba lagi.");
      }
      throw new Error("Gagal terhubung ke server penyimpanan foto. Periksa koneksi internet.");
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async uploadDewanPhoto(rawCfg, blob, meta, { authToken = "" } = {}) {
    const cfg = this.normalizeConfig(rawCfg);
    if (!this.isConfigured(cfg)) {
      throw new Error("Konfigurasi penyimpanan foto belum lengkap.");
    }
    if (!blob || blob.size === 0) {
      throw new Error("Data foto kosong atau gagal diproses.");
    }
    const objectPath = buildDewanPhotoPath(meta);

    if (cfg.storageProxyUrl) {
      if (!authToken) {
        throw new Error("Sesi autentikasi admin diperlukan untuk mengunggah foto.");
      }
      const proxyEndpoint = `${cfg.storageProxyUrl}?path=${encodeURIComponent(objectPath)}`;
      const res = await this._fetchWithTimeout(proxyEndpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${authToken}`,
          "Content-Type": blob.type || "image/webp"
        },
        body: blob
      });
      if (!res.ok) {
        let detail = `HTTP ${res.status}`;
        try {
          const body = await res.json();
          detail = body.error || body.message || detail;
        } catch {}
        throw new Error(`Gagal mengunggah foto (${detail}).`);
      }
      const data = await res.json().catch(() => ({}));
      return {
        fotoPath: data.fotoPath || objectPath,
        fotoUrl: data.fotoUrl || `${this.buildPublicUrl(cfg, objectPath)}?v=${formatVersionStamp()}`
      };
    }

    const encodedPath = objectPath.split("/").map(encodeURIComponent).join("/");
    const endpoint = `${cfg.url}/storage/v1/object/${encodeURIComponent(cfg.bucket)}/${encodedPath}`;

    const res = await this._fetchWithTimeout(endpoint, {
      method: "POST",
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
        "Content-Type": blob.type || "image/webp",
        "x-upsert": "true",
        "cache-control": "3600"
      },
      body: blob
    });

    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const body = await res.json();
        detail = body.message || body.error || detail;
      } catch {}
      throw new Error(`Gagal mengunggah foto (${detail}).`);
    }

    return {
      fotoPath: objectPath,
      fotoUrl: `${this.buildPublicUrl(cfg, objectPath)}?v=${formatVersionStamp()}`
    };
  }

  async deletePhoto(rawCfg, objectPath, { authToken = "" } = {}) {
    const cfg = this.normalizeConfig(rawCfg);
    const cleanPath = String(objectPath || "").replace(/^\/+/g, "");
    if (!this.isConfigured(cfg) || !cleanPath) return false;

    if (cfg.storageProxyUrl) {
      if (!authToken) return false;
      try {
        const res = await fetch(`${cfg.storageProxyUrl}?path=${encodeURIComponent(cleanPath)}`, {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${authToken}`
          }
        });
        return res.ok;
      } catch {
        return false;
      }
    }

    const encodedPath = cleanPath.split("/").map(encodeURIComponent).join("/");
    const endpoint = `${cfg.url}/storage/v1/object/${encodeURIComponent(cfg.bucket)}/${encodedPath}`;
    try {
      const res = await fetch(endpoint, {
        method: "DELETE",
        headers: {
          apikey: cfg.anonKey,
          Authorization: `Bearer ${cfg.anonKey}`
        }
      });
      return res.ok;
    } catch {
      return false;
    }
  }
}

class FirebaseFirestoreClient {
  constructor() {
    this._app = null;
    this._db = null;
    this._auth = null;
    this._activeSignature = "";
    this._realtimeUnsubs = [];
    this._authUnsub = null;
  }

  normalizeConfig(raw) {
    const cfg = raw && typeof raw === "object" ? raw : {};
    const projectId = String(cfg.projectId || "").trim();
    return {
      apiKey: String(cfg.apiKey || "").trim(),
      authDomain: String(cfg.authDomain || (projectId ? `${projectId}.firebaseapp.com` : "")).trim(),
      projectId,
      storageBucket: String(cfg.storageBucket || "").trim(),
      messagingSenderId: String(cfg.messagingSenderId || "").trim(),
      appId: String(cfg.appId || "").trim(),
      measurementId: String(cfg.measurementId || "").trim(),
      databaseId: String(cfg.databaseId || "(default)").trim() || "(default)"
    };
  }

  isConfigured(raw) {
    const cfg = this.normalizeConfig(raw);
    return Boolean(cfg.apiKey && cfg.projectId);
  }

  stopRealtime() {
    while (this._realtimeUnsubs.length > 0) {
      const unsub = this._realtimeUnsubs.pop();
      try { if (typeof unsub === "function") unsub(); } catch {}
    }
  }

  _stopAuthListener() {
    if (typeof this._authUnsub === "function") {
      try { this._authUnsub(); } catch {}
    }
    this._authUnsub = null;
  }

  async _ensureDb(rawCfg) {
    const cfg = this.normalizeConfig(rawCfg);
    if (!this.isConfigured(cfg)) {
      throw new Error("Konfigurasi layanan belum lengkap.");
    }
    const sig = `${cfg.projectId}::${cfg.apiKey}::${cfg.databaseId}`;
    if (!this._db || this._activeSignature !== sig) {
      this.stopRealtime();
      this._stopAuthListener();
      const appName = `dprd-admin-${slugifyId(cfg.projectId, 24)}`;
      const existing = getApps().find((a) => a.name === appName);
      if (existing) {
        await deleteApp(existing).catch(() => {});
      }
      const appOptions = {
        apiKey: cfg.apiKey,
        authDomain: cfg.authDomain || `${cfg.projectId}.firebaseapp.com`,
        projectId: cfg.projectId
      };
      if (cfg.storageBucket) appOptions.storageBucket = cfg.storageBucket;
      if (cfg.messagingSenderId) appOptions.messagingSenderId = cfg.messagingSenderId;
      if (cfg.appId) appOptions.appId = cfg.appId;
      if (cfg.measurementId) appOptions.measurementId = cfg.measurementId;

      this._app = initializeApp(appOptions, appName);
      this._db = cfg.databaseId && cfg.databaseId !== "(default)"
        ? getFirestore(this._app, cfg.databaseId)
        : getFirestore(this._app);
      this._auth = getAuth(this._app);
      // Session-only persistence: otomatis logout begitu tab/browser ditutup
      await setPersistence(this._auth, browserSessionPersistence).catch(() => {});
      this._activeSignature = sig;
    }
    return { db: this._db, auth: this._auth };
  }

  async watchAuthState(rawCfg, onChange) {
    const { auth } = await this._ensureDb(rawCfg);
    this._stopAuthListener();
    this._authUnsub = onAuthStateChanged(auth, async (user) => {
      const hasTabSession = window.sessionStorage.getItem(TAB_SESSION_KEY) === "1";
      if (user && (!hasTabSession || user.isAnonymous)) {
        await signOut(auth).catch(() => {});
        if (typeof onChange === "function") onChange(null);
        return;
      }
      if (typeof onChange === "function") {
        onChange(user ? { email: user.email || "", uid: user.uid || "" } : null);
      }
    });
    return () => this._stopAuthListener();
  }

  async subscribeRealtime(rawCfg, handlers = {}) {
    const { db } = await this._ensureDb(rawCfg);
    this.stopRealtime();

    const bindCollection = (colName, transform, onData) => {
      const unsub = onSnapshot(
        collection(db, colName),
        (snap) => {
          const hasRemoved = snap.docChanges().some((ch) => ch.type === "removed");
          if (typeof onData === "function") {
            onData(transform(snap), { empty: snap.empty, hasRemoved, fromCache: snap.metadata?.fromCache });
          }
        },
        (err) => {
          if (typeof handlers.onError === "function") handlers.onError(colName, err);
        }
      );
      this._realtimeUnsubs.push(unsub);
    };

    bindCollection("jadwal_liputan", (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id })), handlers.onItems);
    bindCollection("tim_peliput", (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id })), handlers.onPeliput);
    bindCollection("anggota_dewan", (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id })), handlers.onDewan);
    bindCollection(
      "referensi_dewan",
      (snap) => {
        const refs = {};
        snap.docs.forEach((d) => {
          const data = d.data() || {};
          if (Array.isArray(data.daftar)) refs[d.id] = data.daftar;
        });
        return refs;
      },
      handlers.onReferensi
    );
    bindCollection(
      "kehadiran_dewan",
      (snap) => {
        const rapat = [];
        const absensi = [];
        snap.docs.forEach((d) => {
          const data = d.data() || {};
          const jadwalId = String(data.jadwalId || d.id).trim();
          if (!jadwalId) return;
          rapat.push({
            id: jadwalId,
            judul: String(data.judulRapat || jadwalId).trim(),
            jenisRapat: String(data.jenisRapat || "Rapat Paripurna").trim(),
            tanggal: String(data.tanggal || "").trim(),
            waktu: String(data.waktu || "09:00").trim(),
            lokasi: String(data.lokasi || "").trim(),
            createdAt: String(data.createdAt || "").trim(),
            updatedAt: String(data.updatedAt || "").trim()
          });
          const pesertaMap = data.peserta && typeof data.peserta === "object" ? data.peserta : {};
          Object.keys(pesertaMap).forEach((dewanId) => {
            const entry = pesertaMap[dewanId];
            if (entry && typeof entry === "object") {
              absensi.push({ ...entry, id: `${jadwalId}__${dewanId}`, jadwalId, dewanId });
            }
          });
        });
        return { rapat, absensi };
      },
      handlers.onKehadiran
    );

    if (typeof handlers.onActivityLogs === "function") {
      const unsubLogs = onSnapshot(
        collection(db, "activity_log"),
        (snap) => {
          const rows = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
          handlers.onActivityLogs(rows);
        },
        () => {}
      );
      this._realtimeUnsubs.push(unsubLogs);
    }

    if (typeof handlers.onBranding === "function") {
      const unsubBranding = onSnapshot(
        doc(db, "pengaturan_instansi", "utama"),
        (snap) => {
          if (snap.exists()) {
            handlers.onBranding(snap.data() || {});
          }
        },
        () => {}
      );
      this._realtimeUnsubs.push(unsubBranding);
    }

    if (typeof handlers.onWhatsAppConfig === "function") {
      const unsubWa = onSnapshot(
        doc(db, "pengaturan_operasional", "whatsapp"),
        (snap) => {
          if (snap.exists()) {
            handlers.onWhatsAppConfig(snap.data() || {});
          }
        },
        () => {}
      );
      this._realtimeUnsubs.push(unsubWa);
    }

    if (typeof handlers.onChatbotConfig === "function") {
      const unsubCb = onSnapshot(
        doc(db, "pengaturan_operasional", "chatbot"),
        (snap) => {
          if (snap.exists()) {
            handlers.onChatbotConfig(snap.data() || {});
          }
        },
        () => {}
      );
      this._realtimeUnsubs.push(unsubCb);
    }

    return () => this.stopRealtime();
  }

  async signInOperator(rawCfg, email, password) {
    const { auth } = await this._ensureDb(rawCfg);
    try {
      await setPersistence(auth, browserSessionPersistence);
      window.sessionStorage.setItem(TAB_SESSION_KEY, "1");
      const cred = await signInWithEmailAndPassword(auth, String(email || "").trim(), String(password || ""));
      if (cred.user?.isAnonymous) {
        window.sessionStorage.removeItem(TAB_SESSION_KEY);
        await signOut(auth);
        throw new Error("Akses anonim tidak diizinkan.");
      }
      return { ok: true, email: cred.user?.email || email };
    } catch (err) {
      window.sessionStorage.removeItem(TAB_SESSION_KEY);
      const code = String(err?.code || "");
      if (
        code === "auth/invalid-credential" ||
        code === "auth/wrong-password" ||
        code === "auth/user-not-found" ||
        code === "auth/invalid-email"
      ) {
        throw new Error("Email atau kata sandi salah. Periksa kembali akun yang terdaftar.");
      }
      if (code === "auth/user-disabled") {
        throw new Error("Akun admin ini telah dinonaktifkan.");
      }
      if (code === "auth/too-many-requests") {
        throw new Error("Terlalu banyak percobaan login gagal. Coba lagi beberapa menit lagi.");
      }
      if (code === "auth/configuration-not-found" || code === "auth/operation-not-allowed") {
        throw new Error("Metode masuk akun belum tersedia.");
      }
      if (code === "auth/network-request-failed") {
        throw new Error("Gagal terhubung ke server autentikasi. Periksa koneksi internet.");
      }
      throw new Error(err?.message || "Gagal masuk ke akun admin.");
    }
  }

  async signOutOperator() {
    window.sessionStorage.removeItem(TAB_SESSION_KEY);
    if (!this._auth) return true;
    await signOut(this._auth);
    return true;
  }

  getCurrentOperatorEmail() {
    return this._auth?.currentUser?.email || "";
  }

  async getCurrentIdToken() {
    const user = this._auth?.currentUser;
    if (!user || typeof user.getIdToken !== "function") return "";
    return user.getIdToken();
  }

  async fetchAll(rawCfg) {
    const { db } = await this._ensureDb(rawCfg);
    const [jadwalSnap, peliputSnap, dewanSnap, refSnap, hadirSnap] = await Promise.all([
      getDocs(collection(db, "jadwal_liputan")),
      getDocs(collection(db, "tim_peliput")),
      getDocs(collection(db, "anggota_dewan")),
      getDocs(collection(db, "referensi_dewan")),
      getDocs(collection(db, "kehadiran_dewan"))
    ]);

    const items = jadwalSnap.docs.map((d) => ({ ...d.data(), id: d.id }));
    const peliput = peliputSnap.docs.map((d) => ({ ...d.data(), id: d.id }));
    const dewan = dewanSnap.docs.map((d) => ({ ...d.data(), id: d.id }));

    const dewanMeta = {};
    let dresscodes = null;
    let newsCategories = null;
    refSnap.docs.forEach((d) => {
      const data = d.data() || {};
      if (Array.isArray(data.daftar)) {
        if (d.id === "dresscode") dresscodes = data.daftar;
        else if (d.id === "kategori") newsCategories = data.daftar;
        else dewanMeta[d.id] = data.daftar;
      }
    });

    const rapat = [];
    const absensi = [];
    hadirSnap.docs.forEach((d) => {
      const data = d.data() || {};
      const jadwalId = String(data.jadwalId || d.id).trim();
      if (!jadwalId) return;
      rapat.push({
        id: jadwalId,
        judul: String(data.judulRapat || jadwalId).trim(),
        jenisRapat: String(data.jenisRapat || "Rapat Paripurna").trim(),
        tanggal: String(data.tanggal || "").trim(),
        waktu: String(data.waktu || "09:00").trim(),
        lokasi: String(data.lokasi || "").trim(),
        createdAt: String(data.createdAt || "").trim(),
        updatedAt: String(data.updatedAt || "").trim()
      });
      const pesertaMap = data.peserta && typeof data.peserta === "object" ? data.peserta : {};
      Object.keys(pesertaMap).forEach((dewanId) => {
        const entry = pesertaMap[dewanId];
        if (entry && typeof entry === "object") {
          absensi.push({ ...entry, id: `${jadwalId}__${dewanId}`, jadwalId, dewanId });
        }
      });
    });

    return {
      items,
      peliput,
      dewan,
      dewanMeta: Object.keys(dewanMeta).length > 0 ? dewanMeta : null,
      dresscodes,
      newsCategories,
      rapat,
      absensi
    };
  }

  async saveDocument(rawCfg, collectionName, docId, payload) {
    const { db } = await this._ensureDb(rawCfg);
    const cleanId = slugifyId(docId, 96);
    const cleanPayload = { ...payload, updatedAt: new Date().toISOString() };
    if (typeof cleanPayload.fotoUrl === "string" && cleanPayload.fotoUrl.startsWith("data:")) {
      cleanPayload.fotoUrl = "";
    }
    try {
      await setDoc(doc(db, collectionName, cleanId), cleanPayload, { merge: true });
      return cleanId;
    } catch (err) {
      const code = String(err?.code || "");
      const isPerm = code.includes("permission-denied") || /insufficient permissions/i.test(err?.message || "");
      if (isPerm && collectionName === "jadwal_liputan") {
        const {
          penulis,
          peliputStatus,
          peliputStatusAt,
          peliputStatusNote,
          reminderSentAt,
          viewCount,
          tampilPublik,
          ...compatPayload
        } = cleanPayload;
        if (!compatPayload.pic && penulis) {
          compatPayload.pic = String(penulis).trim().slice(0, 150);
        }
        await setDoc(doc(db, collectionName, cleanId), compatPayload, { merge: true });
        return cleanId;
      }
      throw err;
    }
  }

  async updateDocument(rawCfg, collectionName, docId, payload) {
    const { db } = await this._ensureDb(rawCfg);
    const exactId = String(docId || "").trim();
    if (!exactId) throw new Error("ID dokumen tidak valid untuk pembaruan.");
    const patch = { ...payload, updatedAt: new Date().toISOString() };
    delete patch.id;
    delete patch.createdAt;
    if (collectionName === "jadwal_liputan" && patch.viewCount === undefined) {
      delete patch.viewCount;
    }
    if (typeof patch.fotoUrl === "string" && patch.fotoUrl.startsWith("data:")) {
      patch.fotoUrl = "";
    }
    const ref = doc(db, collectionName, exactId);
    try {
      await updateDoc(ref, patch);
      return exactId;
    } catch (err) {
      const code = String(err?.code || "");
      if (code.includes("not-found") || /no document to update/i.test(err?.message || "")) {
        const fullPayload = { ...payload, id: exactId, updatedAt: patch.updatedAt };
        if (typeof fullPayload.fotoUrl === "string" && fullPayload.fotoUrl.startsWith("data:")) {
          fullPayload.fotoUrl = "";
        }
        await setDoc(ref, fullPayload, { merge: true });
        return exactId;
      }
      const isPerm = code.includes("permission-denied") || /insufficient permissions/i.test(err?.message || "");
      if (isPerm && collectionName === "jadwal_liputan") {
        const {
          penulis,
          peliputStatus,
          peliputStatusAt,
          peliputStatusNote,
          reminderSentAt,
          viewCount,
          tampilPublik,
          ...compatPatch
        } = patch;
        if (!compatPatch.pic && penulis) {
          compatPatch.pic = String(penulis).trim().slice(0, 150);
        }
        await updateDoc(ref, compatPatch);
        return exactId;
      }
      throw err;
    }
  }

  async updateKehadiranMeta(rawCfg, jadwalId, meta) {
    const { db } = await this._ensureDb(rawCfg);
    const exactId = String(jadwalId || "").trim();
    if (!exactId) return false;
    const ref = doc(db, "kehadiran_dewan", exactId);
    const patch = {
      judulRapat: String(meta?.judulRapat || meta?.judul || exactId).trim().slice(0, 300),
      jenisRapat: String(meta?.jenisRapat || "Rapat Paripurna").trim().slice(0, 120),
      tanggal: String(meta?.tanggal || "").trim(),
      waktu: String(meta?.waktu || "").trim(),
      lokasi: String(meta?.lokasi || "").trim().slice(0, 300),
      updatedAt: new Date().toISOString()
    };
    await updateDoc(ref, patch);
    return true;
  }

  async saveActivityLog(rawCfg, logEntry) {
    try {
      const { db } = await this._ensureDb(rawCfg);
      const cleanId = slugifyId(logEntry?.id || `log-${formatVersionStamp()}`, 96);
      await setDoc(doc(db, "activity_log", cleanId), { ...logEntry, id: cleanId }, { merge: false });
      return true;
    } catch {
      return false;
    }
  }

  async saveBranding(rawCfg, branding) {
    const { db } = await this._ensureDb(rawCfg);
    const logoUrl = typeof branding?.logoUrl === "string" && branding.logoUrl.startsWith("https://")
      ? branding.logoUrl.slice(0, 1000)
      : "";
    const logoPath = typeof branding?.logoPath === "string" ? branding.logoPath.slice(0, 240) : "";
    const publicPortalUrl = typeof branding?.publicPortalUrl === "string"
      ? branding.publicPortalUrl.trim().replace(/\/+$/g, "").slice(0, 500)
      : "";
    const docPayload = {
      orgName: String(branding?.orgName || "DPRD Kab. Brebes").trim().slice(0, 120),
      subtitle: String(branding?.subtitle || "").trim().slice(0, 120),
      roleLabel: String(branding?.roleLabel || "").trim().slice(0, 120),
      publicPortalUrl,
      logoUrl,
      logoPath,
      tampilAgendaPublik: branding?.tampilAgendaPublik !== false,
      updatedAt: new Date().toISOString()
    };
    try {
      await setDoc(doc(db, "pengaturan_instansi", "utama"), docPayload, { merge: false });
      return { ok: true, synced: true };
    } catch (err) {
      const code = String(err?.code || "");
      if (code.includes("permission-denied") || /insufficient permissions/i.test(err?.message || "")) {
        try {
          const { tampilAgendaPublik, ...compatBranding } = docPayload;
          await setDoc(doc(db, "pengaturan_instansi", "utama"), compatBranding, { merge: false });
          return { ok: true, synced: false, fallbackLegacyRules: true };
        } catch {
          return { ok: true, synced: false, fallbackLocal: true };
        }
      }
      throw err;
    }
  }

  async saveWhatsAppConfig(rawCfg, cfg) {
    const { db } = await this._ensureDb(rawCfg);
    const cleanToken = String(cfg?.fonnteToken || "").trim().replace(/\s+/g, "").slice(0, 200);
    const rawBase = String(cfg?.baseUrl || "").trim().replace(/\/+$/g, "").slice(0, 300);
    const safeBase = /^https?:\/\/[^\s@]+$/i.test(rawBase) ? rawBase : "";
    const docPayload = {
      enabled: Boolean(cfg?.enabled),
      provider: cfg?.provider === "gowa" ? "gowa" : "fonnte",
      fonnteToken: cleanToken,
      mode: cfg?.mode === "proxy" ? "proxy" : "direct",
      baseUrl: safeBase,
      deviceId: String(cfg?.deviceId || "").trim().slice(0, 100),
      defaultGroupJid: String(cfg?.defaultGroupJid || "").trim().slice(0, 120),
      defaultGroupName: String(cfg?.defaultGroupName || "").trim().slice(0, 160),
      autoSendOnSchedule: cfg?.autoSendOnSchedule !== false,
      autoSendPersonal: cfg?.autoSendPersonal !== false,
      autoSendGroup: cfg?.autoSendGroup !== false,
      autoBroadcastOnPublish: Boolean(cfg?.autoBroadcastOnPublish),
      updatedAt: new Date().toISOString()
    };
    try {
      await setDoc(doc(db, "pengaturan_operasional", "whatsapp"), docPayload, { merge: false });
      return { ok: true, synced: true };
    } catch (err) {
      const code = String(err?.code || "");
      if (code.includes("permission-denied") || /insufficient permissions/i.test(err?.message || "")) {
        return { ok: true, synced: false, permissionDenied: true };
      }
      throw err;
    }
  }

  async saveChatbotConfig(rawCfg, cfg) {
    const { db } = await this._ensureDb(rawCfg);
    const provider = ["gemini", "openai", "builtin"].includes(cfg?.provider) ? cfg.provider : "gemini";
    const cleanKey = String(cfg?.apiKey || "").trim().replace(/\s+/g, "").slice(0, 300);
    const cleanModel = String(cfg?.model || "").trim().replace(/\s+/g, "").slice(0, 120);
    const rawEndpoint = String(cfg?.endpoint || "").trim().replace(/\/+$/g, "").slice(0, 300);
    const safeEndpoint = /^https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(:[0-9]{1,5})?([/?#][^\s]*)?$/i.test(rawEndpoint)
      ? rawEndpoint
      : "";
    const docPayload = {
      provider,
      apiKey: cleanKey,
      model: cleanModel,
      endpoint: safeEndpoint,
      updatedAt: new Date().toISOString()
    };
    try {
      await setDoc(doc(db, "pengaturan_operasional", "chatbot"), docPayload, { merge: false });
      return { ok: true, synced: true };
    } catch (err) {
      const code = String(err?.code || "");
      if (code.includes("permission-denied") || /insufficient permissions/i.test(err?.message || "")) {
        return { ok: true, synced: false, permissionDenied: true };
      }
      throw err;
    }
  }

  async deleteDocument(rawCfg, collectionName, docId) {
    const { db } = await this._ensureDb(rawCfg);
    await deleteDoc(doc(db, collectionName, String(docId)));
    return true;
  }

  async saveReferensi(rawCfg, tipe, daftar) {
    const { db } = await this._ensureDb(rawCfg);
    try {
      await setDoc(
        doc(db, "referensi_dewan", tipe),
        {
          tipe,
          daftar: daftar.map((x) => ({ id: x.id, nama: x.nama })),
          updatedAt: new Date().toISOString()
        },
        { merge: false }
      );
      return true;
    } catch (err) {
      const code = String(err?.code || "");
      const isPerm = code.includes("permission-denied") || /insufficient permissions/i.test(err?.message || "");
      if (isPerm && tipe === "kategori") {
        return true;
      }
      throw err;
    }
  }

  async saveKehadiranRapat(rawCfg, meetingDoc) {
    const { db } = await this._ensureDb(rawCfg);
    const jadwalId = String(meetingDoc.jadwalId || "").trim();
    if (!jadwalId) return false;
    await setDoc(
      doc(db, "kehadiran_dewan", jadwalId),
      { ...meetingDoc, updatedAt: new Date().toISOString() },
      { merge: false }
    );
    return true;
  }
}

export const supabaseClient = new SupabaseStorageClient();
export const firebaseClient = new FirebaseFirestoreClient();
