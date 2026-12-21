/**
 * backend/Config.gs
 * Konfigurasi terpusat untuk Otomatisasi Humas DPRD (Google Apps Script).
 *
 * REKOMENDASI KEAMANAN INSTANSI:
 * Simpan token sensitif melalui menu Project Settings -> Script Properties di Google Apps Script.
 * Fungsi getConfig() otomatis membaca Script Properties terlebih dahulu, lalu menggunakan
 * nilai bawaan pada objek DEFAULT_CONFIG di bawah jika property belum diset.
 */

var DEFAULT_CONFIG = {
  // WhatsApp Gateway (default: Fonnte, modular untuk diganti ke "meta_cloud_api")
  WA_PROVIDER: "fonnte", // "fonnte" | "meta_cloud_api"
  FONNTE_API_TOKEN: "eUiS8kFWUEhAqZkapc3s",
  WA_GROUP_TARGET_ID: "120363415024914488@g.us",

  // Opsional jika WA_PROVIDER diganti ke "meta_cloud_api"
  META_WA_PHONE_NUMBER_ID: "",
  META_WA_ACCESS_TOKEN: "",
  META_WA_API_VERSION: "v20.0",

  // Google Workspace Services
  SPREADSHEET_ID: "13Tdg5DSGwklovRWeG9ZRYeJkvsO818xq0Milor7S3_c",
  SHEET_NAME_JADWAL: "JadwalLiputan",
  SHEET_NAME_PELIPUT: "TimPeliput",
  DRIVE_ROOT_FOLDER_ID: "1HbLaTMy2Wvc4gxRz_uWl2zeVnQ9TWjsD",
  CALENDAR_ID: "primary", // Ganti dengan Calendar ID bersama DPRD bila ada

  // Pengaturan Operasional
  TIMEZONE: "Asia/Jakarta",
  REMINDER_WINDOW_MINUTES: 60, // Pengingat otomatis H-1 jam sebelum agenda
  DEFAULT_EVENT_DURATION_MINUTES: 120,
  DEFAULT_CATEGORY: "Umum",

  // Opsional: isi string rahasia jika ingin membatasi request POST dari Web Dashboard
  WEB_API_KEY: ""
};

var ALLOWED_STAGES = ["Terjadwal", "Liputan", "Editing", "Publikasi"];

var _CACHED_CONFIG_ = null;

/**
 * Mengambil konfigurasi aktif dengan prioritas Script Properties > DEFAULT_CONFIG.
 * Hasil di-cache dalam memori per-eksekusi agar tidak memanggil PropertiesService berulang kali.
 * @return {Object}
 */
function getConfig() {
  if (_CACHED_CONFIG_) return _CACHED_CONFIG_;

  var props = {};
  try {
    props = PropertiesService.getScriptProperties().getProperties() || {};
  } catch (err) {
    Logger.log("[Config] Tidak dapat membaca Script Properties: " + err.message);
  }

  var merged = {};
  var keys = Object.keys(DEFAULT_CONFIG);
  for (var i = 0; i < keys.length; i += 1) {
    var key = keys[i];
    var propVal = props[key];
    if (propVal !== undefined && propVal !== null && String(propVal).trim() !== "") {
      merged[key] = typeof DEFAULT_CONFIG[key] === "number" ? Number(propVal) : String(propVal).trim();
    } else {
      merged[key] = DEFAULT_CONFIG[key];
    }
  }
  _CACHED_CONFIG_ = merged;
  return merged;
}

/**
 * Helper: cek apakah sebuah nilai konfigurasi sudah diisi (bukan placeholder).
 * @param {string} val
 * @return {boolean}
 */
function isConfiguredValue_(val) {
  if (!val) return false;
  var str = String(val).trim();
  if (!str) return false;
  return str.indexOf("ISI_") !== 0;
}

/**
 * Utilitas opsional: jalankan sekali dari GAS Editor setelah mengisi DEFAULT_CONFIG
 * untuk menyalin nilai ke Script Properties secara aman.
 */
function simpanConfigKeScriptProperties() {
  var scriptProps = PropertiesService.getScriptProperties();
  var payload = {};
  var keys = Object.keys(DEFAULT_CONFIG);
  for (var i = 0; i < keys.length; i += 1) {
    var k = keys[i];
    payload[k] = String(DEFAULT_CONFIG[k]);
  }
  scriptProps.setProperties(payload, false);
  _CACHED_CONFIG_ = null;
  Logger.log("Konfigurasi berhasil disalin ke Script Properties.");
}
