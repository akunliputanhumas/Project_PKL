/**
 * backend/GoogleServices.gs
 * Layer integrasi Google Sheets (CRUD), Google Drive (auto-folder),
 * Google Calendar (auto-event), serta orkestrasi perintah bot & Dual-Channel Broadcast.
 */

var JADWAL_HEADERS = [
  "id",
  "judul",
  "kategori",
  "tanggal",
  "waktu",
  "lokasi",
  "pic",
  "driveLink",
  "catatan",
  "status",
  "publishedAt",
  "calendarEventId",
  "remindedAt",
  "createdAt",
  "updatedAt",
  "dresscode"
];

var PELIPUT_HEADERS = [
  "id",
  "nama",
  "peran",
  "noWa"
];

/* =========================================================================
 * GOOGLE SHEETS — INISIALISASI & UTILITAS
 * ========================================================================= */

var _CACHED_SPREADSHEET_ = null;
var _CACHED_SHEETS_ = {};
var _CACHED_CALENDAR_ = null;

function getSpreadsheet_() {
  if (_CACHED_SPREADSHEET_) return _CACHED_SPREADSHEET_;
  var cfg = getConfig();
  if (!isConfiguredValue_(cfg.SPREADSHEET_ID)) {
    throw new Error("SPREADSHEET_ID belum dikonfigurasi pada Config.gs atau Script Properties.");
  }
  _CACHED_SPREADSHEET_ = SpreadsheetApp.openById(cfg.SPREADSHEET_ID);
  return _CACHED_SPREADSHEET_;
}

function ensureSheetWithHeaders_(ss, sheetName, headers) {
  if (_CACHED_SHEETS_[sheetName]) return _CACHED_SHEETS_[sheetName];
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length)
      .setFontWeight("bold")
      .setBackground("#1E3A8A")
      .setFontColor("#FFFFFF");
  } else if (sheet.getLastColumn() < headers.length) {
    var existingCols = sheet.getLastColumn();
    var missing = headers.slice(existingCols);
    sheet.getRange(1, existingCols + 1, 1, missing.length)
      .setValues([missing])
      .setFontWeight("bold")
      .setBackground("#1E3A8A")
      .setFontColor("#FFFFFF");
  }
  _CACHED_SHEETS_[sheetName] = sheet;
  return sheet;
}

/**
 * Jalankan fungsi ini sekali dari GAS Editor untuk menyiapkan sheet & header otomatis.
 */
function inisialisasiSpreadsheet() {
  var cfg = getConfig();
  var ss = getSpreadsheet_();
  ensureSheetWithHeaders_(ss, cfg.SHEET_NAME_JADWAL, JADWAL_HEADERS);
  ensureSheetWithHeaders_(ss, cfg.SHEET_NAME_PELIPUT, PELIPUT_HEADERS);
  Logger.log("Sheet '%s' dan '%s' siap digunakan.", cfg.SHEET_NAME_JADWAL, cfg.SHEET_NAME_PELIPUT);
}

function formatDateYMD_(dateObj, tz) {
  return Utilities.formatDate(dateObj, tz || getConfig().TIMEZONE, "yyyy-MM-dd");
}

function formatTimeHM_(dateObj, tz) {
  return Utilities.formatDate(dateObj, tz || getConfig().TIMEZONE, "HH:mm");
}

function normalizeSheetDate_(val, tz) {
  if (!val) return "";
  if (Object.prototype.toString.call(val) === "[object Date]" && !isNaN(val.getTime())) {
    return formatDateYMD_(val, tz);
  }
  var s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  return s;
}

function normalizeSheetTime_(val, tz) {
  if (!val) return "09:00";
  if (Object.prototype.toString.call(val) === "[object Date]" && !isNaN(val.getTime())) {
    return formatTimeHM_(val, tz);
  }
  var s = String(val).trim();
  var m = s.match(/(\d{1,2})[:.](\d{2})/);
  if (m) {
    return ("0" + m[1]).slice(-2) + ":" + m[2];
  }
  return s || "09:00";
}

function normalizeStage_(rawStage) {
  var lower = String(rawStage || "").trim().toLowerCase();
  for (var i = 0; i < ALLOWED_STAGES.length; i += 1) {
    if (ALLOWED_STAGES[i].toLowerCase() === lower) {
      return ALLOWED_STAGES[i];
    }
  }
  return null;
}

function generateShortJadwalId_(tanggal) {
  var datePart = String(tanggal || formatDateYMD_(new Date())).replace(/-/g, "").slice(4, 8);
  var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  var suffix = "";
  for (var i = 0; i < 4; i += 1) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return "DPRD-" + datePart + "-" + suffix;
}

function rowToJadwalObject_(row, tz) {
  return {
    id: String(row[0] || "").trim(),
    judul: String(row[1] || "").trim(),
    kategori: String(row[2] || "").trim() || getConfig().DEFAULT_CATEGORY,
    tanggal: normalizeSheetDate_(row[3], tz),
    waktu: normalizeSheetTime_(row[4], tz),
    lokasi: String(row[5] || "").trim(),
    pic: String(row[6] || "").trim(),
    driveLink: String(row[7] || "").trim(),
    catatan: String(row[8] || "").trim(),
    status: normalizeStage_(row[9]) || "Terjadwal",
    publishedAt: row[10] ? String(row[10]).trim() : null,
    calendarEventId: String(row[11] || "").trim(),
    remindedAt: row[12] ? String(row[12]).trim() : null,
    createdAt: row[13] ? String(row[13]).trim() : "",
    updatedAt: row[14] ? String(row[14]).trim() : "",
    dresscode: row[15] ? String(row[15]).trim() : ""
  };
}

function jadwalObjectToRow_(item) {
  return [
    item.id || "",
    item.judul || "",
    item.kategori || getConfig().DEFAULT_CATEGORY,
    item.tanggal || "",
    item.waktu || "09:00",
    item.lokasi || "",
    item.pic || "",
    item.driveLink || "",
    item.catatan || "",
    item.status || "Terjadwal",
    item.publishedAt || "",
    item.calendarEventId || "",
    item.remindedAt || "",
    item.createdAt || "",
    item.updatedAt || "",
    item.dresscode || ""
  ];
}

/* =========================================================================
 * GOOGLE DRIVE — PEMBUATAN FOLDER OTOMATIS
 * ========================================================================= */

function sanitizeFolderName_(name) {
  return String(name || "Agenda")
    .replace(/[\\\/:*?"<>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

/**
 * Membuat folder dokumentasi otomatis di Google Drive dengan format: YYYY-MM-DD_Judul
 * @param {string} tanggal YYYY-MM-DD
 * @param {string} judul
 * @return {Object} { folderId, folderUrl, folderName }
 */
function createDriveFolderForJadwal_(tanggal, judul) {
  var cfg = getConfig();
  var folderName = (tanggal || formatDateYMD_(new Date())) + "_" + sanitizeFolderName_(judul);
  var parentFolder;

  try {
    if (isConfiguredValue_(cfg.DRIVE_ROOT_FOLDER_ID)) {
      parentFolder = DriveApp.getFolderById(cfg.DRIVE_ROOT_FOLDER_ID);
    } else {
      parentFolder = DriveApp.getRootFolder();
    }

    var folder = parentFolder.createFolder(folderName);
    try {
      folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (shareErr) {
      Logger.log("[Drive] Sharing publik dibatasi kebijakan domain: " + shareErr.message);
    }

    return {
      folderId: folder.getId(),
      folderUrl: folder.getUrl(),
      folderName: folderName
    };
  } catch (err) {
    Logger.log("[Drive] Gagal membuat folder otomatis: " + err.message);
    return { folderId: "", folderUrl: "", folderName: folderName, error: err.message };
  }
}

/* =========================================================================
 * GOOGLE CALENDAR — SINKRONISASI ACARA OTOMATIS
 * ========================================================================= */

function parseLocalDateTime_(tanggal, waktu) {
  var parts = String(tanggal || "").split("-");
  var timeParts = String(waktu || "09:00").split(":");
  if (parts.length !== 3) return null;

  var year = Number(parts[0]);
  var month = Number(parts[1]) - 1;
  var day = Number(parts[2]);
  var hour = Number(timeParts[0]) || 9;
  var minute = Number(timeParts[1]) || 0;

  // Konstruksi tanggal dalam zona waktu script (Asia/Jakarta diset pada appsscript.json / Project Settings)
  var dt = new Date(year, month, day, hour, minute, 0, 0);
  return isNaN(dt.getTime()) ? null : dt;
}

function getTargetCalendar_() {
  if (_CACHED_CALENDAR_) return _CACHED_CALENDAR_;
  var cfg = getConfig();
  if (!cfg.CALENDAR_ID || cfg.CALENDAR_ID === "primary") {
    _CACHED_CALENDAR_ = CalendarApp.getDefaultCalendar();
    return _CACHED_CALENDAR_;
  }
  _CACHED_CALENDAR_ = CalendarApp.getCalendarById(cfg.CALENDAR_ID) || CalendarApp.getDefaultCalendar();
  return _CACHED_CALENDAR_;
}

function createCalendarEventForJadwal_(item) {
  var cfg = getConfig();
  try {
    var start = parseLocalDateTime_(item.tanggal, item.waktu);
    if (!start) return "";
    var end = new Date(start.getTime() + (cfg.DEFAULT_EVENT_DURATION_MINUTES || 120) * 60000);
    var cal = getTargetCalendar_();

    var desc = [
      "ID Jadwal: " + item.id,
      "Kategori: " + item.kategori,
      "Tim Peliput (PIC): " + item.pic,
      "Dresscode: " + (item.dresscode || "-"),
      "Folder Google Drive: " + (item.driveLink || "-"),
      "Catatan: " + (item.catatan || "-")
    ].join("\n");

    var event = cal.createEvent("[Liputan DPRD] " + item.judul, start, end, {
      location: item.lokasi || "",
      description: desc
    });
    return event.getId();
  } catch (err) {
    Logger.log("[Calendar] Gagal membuat acara kalender: " + err.message);
    return "";
  }
}

function updateCalendarEventForJadwal_(item) {
  if (!item.calendarEventId) return;
  var cfg = getConfig();
  try {
    var cal = getTargetCalendar_();
    var event = cal.getEventById(item.calendarEventId);
    if (!event) return;

    var start = parseLocalDateTime_(item.tanggal, item.waktu);
    if (start) {
      var end = new Date(start.getTime() + (cfg.DEFAULT_EVENT_DURATION_MINUTES || 120) * 60000);
      event.setTime(start, end);
    }
    event.setTitle("[Liputan DPRD] " + item.judul);
    event.setLocation(item.lokasi || "");
    event.setDescription([
      "ID Jadwal: " + item.id,
      "Kategori: " + item.kategori,
      "Status: " + item.status,
      "Tim Peliput (PIC): " + item.pic,
      "Dresscode: " + (item.dresscode || "-"),
      "Folder Google Drive: " + (item.driveLink || "-"),
      "Catatan: " + (item.catatan || "-")
    ].join("\n"));
  } catch (err) {
    Logger.log("[Calendar] Gagal memperbarui acara kalender: " + err.message);
  }
}

function deleteCalendarEventById_(eventId) {
  if (!eventId) return;
  try {
    var cal = getTargetCalendar_();
    var event = cal.getEventById(eventId);
    if (event) event.deleteEvent();
  } catch (err) {
    Logger.log("[Calendar] Gagal menghapus acara kalender: " + err.message);
  }
}

/* =========================================================================
 * CRUD JADWAL LIPUTAN (GOOGLE SHEETS)
 * ========================================================================= */

function getAllJadwal() {
  var cfg = getConfig();
  var ss = getSpreadsheet_();
  var sheet = ensureSheetWithHeaders_(ss, cfg.SHEET_NAME_JADWAL, JADWAL_HEADERS);
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  var values = sheet.getRange(2, 1, lastRow - 1, JADWAL_HEADERS.length).getValues();
  var list = [];
  for (var i = 0; i < values.length; i += 1) {
    var item = rowToJadwalObject_(values[i], cfg.TIMEZONE);
    if (item.id && item.judul) list.push(item);
  }
  return list;
}

function getJadwalById(id) {
  var target = String(id || "").trim().toLowerCase();
  if (!target) return null;
  var all = getAllJadwal();
  for (var i = 0; i < all.length; i += 1) {
    if (all[i].id.toLowerCase() === target) return all[i];
  }
  return null;
}

function getJadwalHariIni() {
  var cfg = getConfig();
  var todayStr = formatDateYMD_(new Date(), cfg.TIMEZONE);
  var all = getAllJadwal();
  var todayItems = [];
  for (var i = 0; i < all.length; i += 1) {
    if (all[i].tanggal === todayStr) {
      todayItems.push(all[i]);
    }
  }
  todayItems.sort(function (a, b) {
    return (a.waktu || "").localeCompare(b.waktu || "");
  });
  return todayItems;
}

/**
 * Menambahkan jadwal baru ke Google Sheets, otomatis membuat folder Drive (jika link kosong)
 * dan menambahkan event ke Google Calendar.
 * @param {Object} payload
 * @param {Object} options { autoDrive: boolean, autoCalendar: boolean }
 * @return {Object} item tersimpan
 */
function createJadwal(payload, options) {
  var opts = options || {};
  var autoDrive = opts.autoDrive !== false;
  var autoCalendar = opts.autoCalendar !== false;
  var cfg = getConfig();

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = getSpreadsheet_();
    var sheet = ensureSheetWithHeaders_(ss, cfg.SHEET_NAME_JADWAL, JADWAL_HEADERS);
    var nowIso = new Date().toISOString();

    var tanggal = normalizeSheetDate_(payload.tanggal || formatDateYMD_(new Date(), cfg.TIMEZONE), cfg.TIMEZONE);
    var waktu = normalizeSheetTime_(payload.waktu || "09:00", cfg.TIMEZONE);
    var status = normalizeStage_(payload.status) || "Terjadwal";
    var judul = String(payload.judul || "").trim();
    var kategori = String(payload.kategori || "").trim() || inferCategoryFromTitle_(judul) || cfg.DEFAULT_CATEGORY;
    var lokasi = String(payload.lokasi || "").trim();
    var pic = String(payload.pic || "").trim();
    var dresscode = String(payload.dresscode || "").trim().slice(0, 200);
    var catatan = String(payload.catatan || "").trim();
    var driveLink = String(payload.driveLink || "").trim();

    if (!judul) {
      throw new Error("Judul kegiatan wajib diisi.");
    }

    var id = String(payload.id || "").trim() || generateShortJadwalId_(tanggal);

    if (!driveLink && autoDrive) {
      var driveRes = createDriveFolderForJadwal_(tanggal, judul);
      if (driveRes.folderUrl) driveLink = driveRes.folderUrl;
    }

    var newItem = {
      id: id,
      judul: judul,
      kategori: kategori,
      tanggal: tanggal,
      waktu: waktu,
      lokasi: lokasi,
      pic: pic,
      dresscode: dresscode,
      driveLink: driveLink,
      catatan: catatan,
      status: status,
      publishedAt: status === "Publikasi" ? (payload.publishedAt || nowIso) : null,
      calendarEventId: "",
      remindedAt: null,
      createdAt: payload.createdAt || nowIso,
      updatedAt: nowIso
    };

    if (autoCalendar) {
      newItem.calendarEventId = createCalendarEventForJadwal_(newItem);
    }

    sheet.appendRow(jadwalObjectToRow_(newItem));
    return newItem;
  } finally {
    lock.releaseLock();
  }
}

function updateJadwal(id, updates) {
  var cfg = getConfig();
  var targetId = String(id || "").trim().toLowerCase();
  if (!targetId) return null;

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = getSpreadsheet_();
    var sheet = ensureSheetWithHeaders_(ss, cfg.SHEET_NAME_JADWAL, JADWAL_HEADERS);
    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) return null;

    var values = sheet.getRange(2, 1, lastRow - 1, JADWAL_HEADERS.length).getValues();
    for (var i = 0; i < values.length; i += 1) {
      var current = rowToJadwalObject_(values[i], cfg.TIMEZONE);
      if (current.id.toLowerCase() !== targetId) continue;

      var nowIso = new Date().toISOString();
      var nextStatus = updates.status ? (normalizeStage_(updates.status) || current.status) : current.status;
      var publishedAt = current.publishedAt;
      if (nextStatus === "Publikasi" && current.status !== "Publikasi") {
        publishedAt = nowIso;
      } else if (nextStatus !== "Publikasi") {
        publishedAt = null;
      }

      var updated = {
        id: current.id,
        judul: updates.judul !== undefined ? String(updates.judul).trim() : current.judul,
        kategori: updates.kategori !== undefined ? (String(updates.kategori).trim() || cfg.DEFAULT_CATEGORY) : current.kategori,
        tanggal: updates.tanggal !== undefined ? normalizeSheetDate_(updates.tanggal, cfg.TIMEZONE) : current.tanggal,
        waktu: updates.waktu !== undefined ? normalizeSheetTime_(updates.waktu, cfg.TIMEZONE) : current.waktu,
        lokasi: updates.lokasi !== undefined ? String(updates.lokasi).trim() : current.lokasi,
        pic: updates.pic !== undefined ? String(updates.pic).trim() : current.pic,
        dresscode: updates.dresscode !== undefined ? String(updates.dresscode).trim().slice(0, 200) : (current.dresscode || ""),
        driveLink: updates.driveLink !== undefined ? String(updates.driveLink).trim() : current.driveLink,
        catatan: updates.catatan !== undefined ? String(updates.catatan).trim() : current.catatan,
        status: nextStatus,
        publishedAt: publishedAt,
        calendarEventId: current.calendarEventId,
        remindedAt: updates.remindedAt !== undefined ? updates.remindedAt : current.remindedAt,
        createdAt: current.createdAt || nowIso,
        updatedAt: nowIso
      };

      sheet.getRange(i + 2, 1, 1, JADWAL_HEADERS.length).setValues([jadwalObjectToRow_(updated)]);
      updateCalendarEventForJadwal_(updated);
      return updated;
    }
    return null;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Membuat acara Google Calendar untuk jadwal yang sudah tersimpan lalu menyimpan eventId ke kolom 12.
 * Dipakai agar balasan Telegram bisa dikirim lebih dulu sebelum operasi Calendar yang lebih lambat.
 */
function attachCalendarEventToJadwal_(item) {
  if (!item || !item.id || item.calendarEventId) return "";
  var eventId = createCalendarEventForJadwal_(item);
  if (!eventId) return "";
  item.calendarEventId = eventId;

  try {
    var cfg = getConfig();
    var ss = getSpreadsheet_();
    var sheet = ensureSheetWithHeaders_(ss, cfg.SHEET_NAME_JADWAL, JADWAL_HEADERS);
    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) return eventId;

    var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    var target = String(item.id).trim().toLowerCase();
    for (var i = ids.length - 1; i >= 0; i -= 1) {
      if (String(ids[i][0] || "").trim().toLowerCase() === target) {
        sheet.getRange(i + 2, 12).setValue(eventId);
        break;
      }
    }
  } catch (err) {
    Logger.log("[Calendar] Event dibuat, tetapi gagal simpan calendarEventId ke Sheets: " + err.message);
  }
  return eventId;
}

/**
 * Memperbarui status jadwal dalam 1 kali baca & 1 kali tulis (tanpa double-read).
 * Opsi { skipCalendar: true } menunda pembaruan Google Calendar agar respons bot lebih cepat.
 */
function updateJadwalStatus(id, rawStage, options) {
  var nextStage = normalizeStage_(rawStage);
  if (!nextStage) {
    return {
      ok: false,
      error: "Status tidak valid. Pilihan: Terjadwal, Liputan, Editing, atau Publikasi."
    };
  }

  var cfg = getConfig();
  var targetId = String(id || "").trim().toLowerCase();
  if (!targetId) {
    return { ok: false, error: "ID jadwal wajib diisi." };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  var updated = null;
  var prevStatus = "";
  try {
    var ss = getSpreadsheet_();
    var sheet = ensureSheetWithHeaders_(ss, cfg.SHEET_NAME_JADWAL, JADWAL_HEADERS);
    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) {
      return { ok: false, error: "Jadwal dengan ID " + id + " tidak ditemukan." };
    }

    var values = sheet.getRange(2, 1, lastRow - 1, JADWAL_HEADERS.length).getValues();
    for (var i = 0; i < values.length; i += 1) {
      var current = rowToJadwalObject_(values[i], cfg.TIMEZONE);
      if (current.id.toLowerCase() !== targetId) continue;

      prevStatus = current.status;
      var nowIso = new Date().toISOString();
      var publishedAt = current.publishedAt;
      if (nextStage === "Publikasi" && prevStatus !== "Publikasi") {
        publishedAt = nowIso;
      } else if (nextStage !== "Publikasi") {
        publishedAt = null;
      }

      updated = {
        id: current.id,
        judul: current.judul,
        kategori: current.kategori,
        tanggal: current.tanggal,
        waktu: current.waktu,
        lokasi: current.lokasi,
        pic: current.pic,
        dresscode: current.dresscode || "",
        driveLink: current.driveLink,
        catatan: current.catatan,
        status: nextStage,
        publishedAt: publishedAt,
        calendarEventId: current.calendarEventId,
        remindedAt: current.remindedAt,
        createdAt: current.createdAt || nowIso,
        updatedAt: nowIso
      };

      sheet.getRange(i + 2, 1, 1, JADWAL_HEADERS.length).setValues([jadwalObjectToRow_(updated)]);
      break;
    }
  } finally {
    lock.releaseLock();
  }

  if (!updated) {
    return { ok: false, error: "Jadwal dengan ID " + id + " tidak ditemukan." };
  }

  if (!(options && options.skipCalendar)) {
    updateCalendarEventForJadwal_(updated);
  }

  return {
    ok: true,
    item: updated,
    previousStatus: prevStatus,
    newlyPublished: nextStage === "Publikasi" && prevStatus !== "Publikasi"
  };
}

function deleteJadwal(id) {
  var cfg = getConfig();
  var targetId = String(id || "").trim().toLowerCase();
  if (!targetId) return false;

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = getSpreadsheet_();
    var sheet = ensureSheetWithHeaders_(ss, cfg.SHEET_NAME_JADWAL, JADWAL_HEADERS);
    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) return false;

    var values = sheet.getRange(2, 1, lastRow - 1, JADWAL_HEADERS.length).getValues();
    for (var i = 0; i < values.length; i += 1) {
      if (String(values[i][0] || "").trim().toLowerCase() === targetId) {
        var eventId = String(values[i][11] || "").trim();
        sheet.deleteRow(i + 2);
        deleteCalendarEventById_(eventId);
        return true;
      }
    }
    return false;
  } finally {
    lock.releaseLock();
  }
}

function markJadwalReminded(id) {
  return updateJadwal(id, { remindedAt: new Date().toISOString() });
}

/* =========================================================================
 * CRUD TIM PELIPUT (GOOGLE SHEETS)
 * ========================================================================= */

function getAllPeliput() {
  var cfg = getConfig();
  var ss = getSpreadsheet_();
  var sheet = ensureSheetWithHeaders_(ss, cfg.SHEET_NAME_PELIPUT, PELIPUT_HEADERS);
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  var values = sheet.getRange(2, 1, lastRow - 1, PELIPUT_HEADERS.length).getValues();
  var list = [];
  for (var i = 0; i < values.length; i += 1) {
    var nama = String(values[i][1] || "").trim();
    if (!nama) continue;
    list.push({
      id: String(values[i][0] || "").trim() || ("pel-" + (i + 1)),
      nama: nama,
      peran: String(values[i][2] || "").trim() || "Tim Peliput Humas",
      noWa: String(values[i][3] || "").trim()
    });
  }
  return list;
}

function createPeliput(payload) {
  var cfg = getConfig();
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = getSpreadsheet_();
    var sheet = ensureSheetWithHeaders_(ss, cfg.SHEET_NAME_PELIPUT, PELIPUT_HEADERS);
    var nama = String(payload.nama || "").trim();
    if (!nama) throw new Error("Nama peliput wajib diisi.");

    var item = {
      id: String(payload.id || "").trim() || ("pel-" + new Date().getTime().toString(36)),
      nama: nama,
      peran: String(payload.peran || "").trim() || "Tim Peliput Humas",
      noWa: String(payload.noWa || "").trim()
    };
    sheet.appendRow([item.id, item.nama, item.peran, item.noWa]);
    return item;
  } finally {
    lock.releaseLock();
  }
}

function updatePeliput(id, updates) {
  var cfg = getConfig();
  var targetId = String(id || "").trim().toLowerCase();
  if (!targetId) return null;

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = getSpreadsheet_();
    var sheet = ensureSheetWithHeaders_(ss, cfg.SHEET_NAME_PELIPUT, PELIPUT_HEADERS);
    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) return null;

    var values = sheet.getRange(2, 1, lastRow - 1, PELIPUT_HEADERS.length).getValues();
    for (var i = 0; i < values.length; i += 1) {
      if (String(values[i][0] || "").trim().toLowerCase() !== targetId) continue;
      var updated = {
        id: String(values[i][0]).trim(),
        nama: updates.nama !== undefined ? String(updates.nama).trim() : String(values[i][1]).trim(),
        peran: updates.peran !== undefined ? (String(updates.peran).trim() || "Tim Peliput Humas") : String(values[i][2]).trim(),
        noWa: updates.noWa !== undefined ? String(updates.noWa).trim() : String(values[i][3]).trim()
      };
      sheet.getRange(i + 2, 1, 1, PELIPUT_HEADERS.length).setValues([[updated.id, updated.nama, updated.peran, updated.noWa]]);
      return updated;
    }
    return null;
  } finally {
    lock.releaseLock();
  }
}

function deletePeliput(id) {
  var cfg = getConfig();
  var targetId = String(id || "").trim().toLowerCase();
  if (!targetId) return false;

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = getSpreadsheet_();
    var sheet = ensureSheetWithHeaders_(ss, cfg.SHEET_NAME_PELIPUT, PELIPUT_HEADERS);
    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) return false;

    var values = sheet.getRange(2, 1, lastRow - 1, PELIPUT_HEADERS.length).getValues();
    for (var i = 0; i < values.length; i += 1) {
      if (String(values[i][0] || "").trim().toLowerCase() === targetId) {
        sheet.deleteRow(i + 2);
        return true;
      }
    }
    return false;
  } finally {
    lock.releaseLock();
  }
}

/* =========================================================================
 * SHARED BOT COMMAND PROCESSOR & DUAL-CHANNEL BROADCAST
 * ========================================================================= */

function inferCategoryFromTitle_(judul) {
  var lower = String(judul || "").toLowerCase();
  if (lower.indexOf("paripurna") !== -1) return "Rapat Paripurna";
  if (lower.indexOf("kunjungan") !== -1 || lower.indexOf("kunker") !== -1) return "Kunjungan Kerja";
  if (lower.indexOf("podcast") !== -1) return "Podcast Dewan";
  if (lower.indexOf("rdp") !== -1 || lower.indexOf("dengar pendapat") !== -1) return "Rapat Dengar Pendapat";
  if (lower.indexOf("sosialisasi") !== -1) return "Sosialisasi Perda";
  return getConfig().DEFAULT_CATEGORY;
}

function isKnownCategoryName_(text) {
  var lower = String(text || "").trim().toLowerCase();
  var known = [
    "rapat paripurna",
    "kunjungan kerja",
    "podcast dewan",
    "rapat dengar pendapat",
    "sosialisasi perda",
    "umum"
  ];
  return known.indexOf(lower) !== -1;
}

/**
 * Memisahkan segmen opsional /jadwal (indeks 4..6) menjadi { dresscode, kategori, catatan }.
 * Mendukung posisi standar `| Dresscode [| Kategori] [| Catatan]`, prefix `dc:`/`dresscode:`,
 * serta format lama bila segmen ke-5 adalah nama kategori standar.
 */
function parseOptionalJadwalSegments_(judul, extraSegments) {
  var dresscode = "";
  var kategori = "";
  var catatanParts = [];

  for (var i = 0; i < extraSegments.length; i += 1) {
    var seg = String(extraSegments[i] || "").trim();
    if (!seg) continue;

    var dcMatch = seg.match(/^(?:dc|dresscode|pakaian)\s*:\s*(.+)$/i);
    if (dcMatch) {
      dresscode = dcMatch[1].trim().slice(0, 200);
      continue;
    }

    if (!kategori && isKnownCategoryName_(seg)) {
      kategori = seg;
      continue;
    }

    if (!dresscode) {
      dresscode = seg.slice(0, 200);
    } else {
      catatanParts.push(seg);
    }
  }

  return {
    dresscode: dresscode,
    kategori: kategori || inferCategoryFromTitle_(judul),
    catatan: catatanParts.join(" | ")
  };
}

/**
 * Format kartu teks bersih (tanpa simbol bintang) agar rapi di Telegram maupun WhatsApp.
 */
function formatJadwalCardText(item, heading) {
  var lines = [
    heading || "JADWAL LIPUTAN BARU - HUMAS DPRD",
    "",
    "ID Jadwal    : " + item.id,
    "Kegiatan     : " + item.judul,
    "Kategori     : " + item.kategori,
    "Tanggal/Jam  : " + item.tanggal + " pukul " + item.waktu + " WIB",
    "Lokasi       : " + (item.lokasi || "-"),
    "Tim Peliput  : " + (item.pic || "-")
  ];
  if (item.dresscode) {
    lines.push("Dresscode    : " + item.dresscode);
  }
  lines.push(
    "Status       : " + item.status,
    "Folder Drive : " + (item.driveLink || "(Belum tersedia)")
  );
  if (item.catatan) {
    lines.push("Catatan      : " + item.catatan);
  }
  lines.push(
    "",
    "Update status cepat via perintah: /status " + item.id + " Liputan"
  );
  return lines.join("\n");
}

function formatHariIniText_(items) {
  var today = formatDateYMD_(new Date(), getConfig().TIMEZONE);
  if (!items || items.length === 0) {
    return "JADWAL LIPUTAN HARI INI (" + today + ")\n\nBelum ada jadwal liputan tercatat untuk hari ini.";
  }

  var lines = [
    "JADWAL LIPUTAN HARI INI (" + today + ")",
    "Total: " + items.length + " kegiatan",
    ""
  ];
  for (var i = 0; i < items.length; i += 1) {
    var it = items[i];
    var dcLine = it.dresscode ? ("\n   Dresscode: " + it.dresscode) : "";
    lines.push(
      (i + 1) + ". [" + it.waktu + " WIB] " + it.judul + "\n" +
      "   ID: " + it.id + " | Status: " + it.status + "\n" +
      "   Lokasi: " + (it.lokasi || "-") + " | PIC: " + (it.pic || "-") + dcLine + "\n" +
      "   Drive: " + (it.driveLink || "-")
    );
  }
  return lines.join("\n");
}

function formatStatusUpdateText_(item, actorLabel) {
  var lines = [
    "PEMBARUAN STATUS PRODUKSI - HUMAS DPRD",
    "",
    "ID Jadwal   : " + item.id,
    "Kegiatan    : " + item.judul,
    "Status Baru : " + item.status,
    "Tim Peliput : " + (item.pic || "-"),
    "Folder Drive: " + (item.driveLink || "-")
  ];
  if (item.status === "Publikasi") {
    lines.push("Arsip Media : Tercatat otomatis di Arsip & Laporan.");
  }
  if (actorLabel) {
    lines.push("Diperbarui  : " + actorLabel);
  }
  return lines.join("\n");
}

/**
 * Dual-Channel Broadcast ke Grup Telegram (dengan Inline Keyboard) + Grup WhatsApp sekaligus.
 */
function broadcastJadwalWhatsApp(item, heading) {
  var cfg = getConfig();
  var text = formatJadwalCardText(item, heading || "JADWAL LIPUTAN BARU - HUMAS DPRD");

  if (isConfiguredValue_(cfg.WA_GROUP_TARGET_ID)) {
    try {
      sendWhatsAppMessage(cfg.WA_GROUP_TARGET_ID, text);
    } catch (waErr) {
      Logger.log("[Broadcast][WhatsApp] Error: " + waErr.message);
    }
  }
}

/**
 * Broadcast pembaruan status ke Grup WhatsApp.
 */
function broadcastStatusUpdateWhatsApp(item, actorLabel) {
  var cfg = getConfig();
  var text = formatStatusUpdateText_(item, actorLabel);

  if (isConfiguredValue_(cfg.WA_GROUP_TARGET_ID)) {
    try {
      sendWhatsAppMessage(cfg.WA_GROUP_TARGET_ID, text);
    } catch (waErr) {
      Logger.log("[StatusBroadcast][WhatsApp] Error: " + waErr.message);
    }
  }
}

/**
 * Parser perintah untuk WhatsApp Gateway:
 * - /jadwal Judul | YYYY-MM-DD HH:mm | Lokasi | PIC [| Dresscode] [| Kategori] [| Catatan]
 * - /hariini
 * - /status [ID] [Terjadwal/Liputan/Editing/Publikasi]
 * - /bantuan atau /help
 */
function processBotCommand(rawText, context) {
  var text = String(rawText || "").trim();
  if (!text) return { handled: false };

  // Hilangkan @NamaBot pada perintah grup Telegram (mis. /hariini@HumasBot)
  var firstSpace = text.indexOf(" ");
  var rawCmd = firstSpace === -1 ? text : text.slice(0, firstSpace);
  var cmd = rawCmd.split("@")[0].toLowerCase();
  var argsText = firstSpace === -1 ? "" : text.slice(firstSpace + 1).trim();

  if (cmd === "/start" || cmd === "/help" || cmd === "/bantuan") {
    return {
      handled: true,
      replyText: [
        "BOT HUMAS DPRD — DAFTAR PERINTAH",
        "",
        "1. Tambah jadwal + folder Drive + Calendar + broadcast:",
        "   /jadwal Judul | YYYY-MM-DD HH:mm | Lokasi | PIC | Dresscode",
        "   Contoh: /jadwal Rapat Paripurna APBD | 2026-12-07 09:30 | Ruang Paripurna | Raka Pratama | Batik Lengan Panjang",
        "",
        "2. Cek agenda liputan hari ini:",
        "   /hariini",
        "",
        "3. Perbarui tahap produksi:",
        "   /status [ID] [Terjadwal/Liputan/Editing/Publikasi]",
        "   Contoh: /status DPRD-1205-AB12 Liputan"
      ].join("\n")
    };
  }

  if (cmd === "/hariini") {
    var todayItems = getJadwalHariIni();
    return {
      handled: true,
      replyText: formatHariIniText_(todayItems)
    };
  }

  if (cmd === "/jadwal") {
    var segments = argsText.split("|").map(function (s) { return s.trim(); });
    if (segments.length < 4 || !segments[0] || !segments[1]) {
      return {
        handled: true,
        replyText: [
          "Format perintah /jadwal belum lengkap.",
          "Gunakan format:",
          "/jadwal Judul | YYYY-MM-DD HH:mm | Lokasi | PIC",
          "Contoh:",
          "/jadwal Rapat Paripurna APBD | 2026-12-05 09:30 | Ruang Paripurna Lt. 2 | Raka Pratama"
        ].join("\n")
      };
    }

    var dateTimeMatch = segments[1].match(/^(\d{4}-\d{2}-\d{2})(?:[\sT]+(\d{1,2}[:.]\d{2}))?$/);
    if (!dateTimeMatch) {
      return {
        handled: true,
        replyText: "Format tanggal/jam tidak valid. Gunakan YYYY-MM-DD HH:mm (contoh: 2026-12-05 09:30)."
      };
    }

    var optMeta = parseOptionalJadwalSegments_(segments[0], segments.slice(4));
    var created = createJadwal({
      judul: segments[0],
      tanggal: dateTimeMatch[1],
      waktu: (dateTimeMatch[2] || "09:00").replace(".", ":"),
      lokasi: segments[2] || "-",
      pic: segments[3] || "-",
      dresscode: optMeta.dresscode,
      kategori: optMeta.kategori,
      catatan: optMeta.catatan
    }, { autoDrive: true, autoCalendar: true });

    // Broadcast ke Grup WhatsApp
    broadcastJadwalWhatsApp(created, "JADWAL LIPUTAN BARU - HUMAS DPRD");

    return {
      handled: true,
      item: created,
      broadcasted: true,
      replyText: formatJadwalCardText(created, "JADWAL BERHASIL DICATAT & DIBROADCAST")
    };
  }

  if (cmd === "/status") {
    var tokens = argsText.split(/\s+/).filter(Boolean);
    if (tokens.length < 2) {
      return {
        handled: true,
        replyText: "Format: /status [ID] [Terjadwal/Liputan/Editing/Publikasi]\nContoh: /status DPRD-1205-AB12 Editing"
      };
    }
    var targetId = tokens[0];
    var targetStage = tokens.slice(1).join(" ");
    var res = updateJadwalStatus(targetId, targetStage);
    if (!res.ok) {
      return { handled: true, replyText: res.error };
    }

    var actor = (context && context.actor) ? context.actor : "Bot Humas";
    broadcastStatusUpdateWhatsApp(res.item, actor);

    return {
      handled: true,
      item: res.item,
      replyText: formatStatusUpdateText_(res.item, actor)
    };
  }

  return { handled: false };
}
