import { initializeApp, getApps } from "firebase/app";
import { getFirestore, collection, doc, query, where, onSnapshot } from "firebase/firestore";
import { APP_CONFIG } from "./config.js";

let dbInstance = null;

function getDb() {
  if (dbInstance) return dbInstance;
  const cfg = APP_CONFIG.FIREBASE;
  const appName = "dprd-publik";
  const existing = getApps().find((a) => a.name === appName);
  const app = existing || initializeApp({
    apiKey: cfg.apiKey,
    authDomain: cfg.authDomain,
    projectId: cfg.projectId,
    storageBucket: cfg.storageBucket,
    messagingSenderId: cfg.messagingSenderId,
    appId: cfg.appId,
    measurementId: cfg.measurementId
  }, appName);

  dbInstance = cfg.databaseId && cfg.databaseId !== "(default)"
    ? getFirestore(app, cfg.databaseId)
    : getFirestore(app);
  return dbInstance;
}

export function subscribePublicData({ onJadwal, onDewan, onKehadiran, onBranding, onReferensi, onStatus }) {
  let db;
  try {
    db = getDb();
  } catch (err) {
    onStatus?.("error", err?.message || "Konfigurasi Firebase tidak valid.");
    return () => {};
  }

  const ready = { jadwal: false, dewan: false, kehadiran: false };
  const markReady = (key) => {
    ready[key] = true;
    if (ready.jadwal && ready.dewan && ready.kehadiran) {
      onStatus?.("synced", "");
    }
  };

  onStatus?.("syncing", "");

  const handleErr = () => () => {
    onStatus?.("error", "Data sedang dimuat atau sementara tidak tersedia. Silakan muat ulang beberapa saat lagi.");
  };

  const publicJadwalQuery = query(
    collection(db, "jadwal_liputan"),
    where("status", "in", ["Publikasi", "Terjadwal"])
  );

  const unsubJadwal = onSnapshot(
    publicJadwalQuery,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const data = d.data() || {};
        const status = String(data.status || "").trim();
        const isPub = status === "Publikasi";
        return {
          id: d.id,
          judul: String(data.judul || "").trim(),
          subJudul: isPub ? String(data.subJudul || "").trim() : "",
          kategori: String(data.kategori || "").trim(),
          tanggal: String(data.tanggal || "").trim(),
          waktu: String(data.waktu || "").trim(),
          lokasi: String(data.lokasi || "").trim(),
          penulis: isPub ? String(data.penulis || "").trim() : "",
          editor: isPub ? String(data.editor || "").trim() : "",
          publisher: isPub ? String(data.publisher || "").trim() : "",
          ringkasan: isPub ? String(data.ringkasan || "").trim() : "",
          isiBeritaHtml: isPub ? String(data.isiBeritaHtml || "").trim() : "",
          thumbnailUrl: isPub ? String(data.thumbnailUrl || "").trim() : "",
          thumbnailCaption: isPub ? String(data.thumbnailCaption || "").trim() : "",
          tampilPublik: data.tampilPublik !== false,
          status,
          publishedAt: isPub ? (data.publishedAt || null) : null,
          viewCount: isPub ? (Number(data.viewCount) || 0) : 0,
          updatedAt: String(data.updatedAt || "").trim()
        };
      });
      onJadwal?.(rows);
      markReady("jadwal");
    },
    handleErr()
  );

  const unsubDewan = onSnapshot(
    collection(db, "anggota_dewan"),
    (snap) => {
      const rows = snap.docs.map((d) => {
        const data = d.data() || {};
        return {
          id: d.id,
          nama: String(data.nama || "").trim(),
          komisi: String(data.komisi || "").trim(),
          fraksi: String(data.fraksi || "").trim(),
          dapil: String(data.dapil || "").trim(),
          jabatan: String(data.jabatan || "").trim(),
          fotoUrl: String(data.fotoUrl || "").trim(),
          aktif: data.aktif !== false
        };
      });
      onDewan?.(rows);
      markReady("dewan");
    },
    handleErr()
  );

  const unsubKehadiran = onSnapshot(
    collection(db, "kehadiran_dewan"),
    (snap) => {
      const rows = snap.docs.map((d) => {
        const data = d.data() || {};
        const rawPeserta = data.peserta && typeof data.peserta === "object" ? data.peserta : {};
        const peserta = {};
        Object.keys(rawPeserta).forEach((pid) => {
          const rec = rawPeserta[pid];
          if (!rec || typeof rec !== "object") return;
          peserta[pid] = {
            dewanId: String(rec.dewanId || pid).trim(),
            nama: String(rec.nama || "").trim(),
            komisi: String(rec.komisi || "").trim(),
            fraksi: String(rec.fraksi || "").trim(),
            dapil: String(rec.dapil || "").trim(),
            jabatan: String(rec.jabatan || "").trim(),
            fotoUrl: String(rec.fotoUrl || "").trim(),
            status: String(rec.status || "Belum Hadir").trim(),
            checkedInAt: String(rec.checkedInAt || "").trim()
          };
        });
        return {
          id: String(data.jadwalId || d.id).trim(),
          judulRapat: String(data.judulRapat || d.id).trim(),
          jenisRapat: String(data.jenisRapat || "Rapat Dewan").trim(),
          tanggal: String(data.tanggal || "").trim(),
          waktu: String(data.waktu || "").trim(),
          lokasi: String(data.lokasi || "").trim(),
          ringkasan: data.ringkasan && typeof data.ringkasan === "object" ? data.ringkasan : null,
          peserta,
          updatedAt: String(data.updatedAt || "").trim()
        };
      });
      onKehadiran?.(rows);
      markReady("kehadiran");
    },
    handleErr()
  );

  const unsubBranding = typeof onBranding === "function"
    ? onSnapshot(
      doc(db, "pengaturan_instansi", "utama"),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() || {};
        onBranding({
          orgName: String(data.orgName || "").trim(),
          subtitle: String(data.subtitle || "").trim(),
          logoUrl: String(data.logoUrl || "").trim(),
          tampilAgendaPublik: data.tampilAgendaPublik !== false
        });
      },
      () => {}
    )
    : null;

  const refUnsubs = [];
  if (typeof onReferensi === "function") {
    const publicRefTypes = ["kategori", "komisi", "fraksi", "dapil"];
    publicRefTypes.forEach((tipe) => {
      const unsub = onSnapshot(
        doc(db, "referensi_dewan", tipe),
        (snap) => {
          if (!snap.exists()) return;
          const data = snap.data() || {};
          if (Array.isArray(data.daftar)) {
            onReferensi(tipe, data.daftar.map((x) => String(x?.nama || x || "").trim()).filter(Boolean));
          }
        },
        () => {}
      );
      refUnsubs.push(unsub);
    });
  }

  return () => {
    try { unsubJadwal(); } catch {}
    try { unsubDewan(); } catch {}
    try { unsubKehadiran(); } catch {}
    try { if (unsubBranding) unsubBranding(); } catch {}
    refUnsubs.forEach((u) => { try { u(); } catch {} });
  };
}
