/**
 * backend/Code.gs
 * Entry point utama Google Apps Script Web App:
 * - doGet(e)  : REST API JSON untuk Web Dashboard (membaca data Google Sheets) & verifikasi Meta Webhook
 * - doPost(e) : Webhook Router otomatis (Web Dashboard dan WhatsApp Gateway)
 * - cekPengingatJadwal() : Fungsi Time-Driven Trigger untuk Auto-Reminder H-1 jam ke WhatsApp
 */

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Membaca payload masuk baik dari JSON (application/json / text/plain)
 * maupun form-urlencoded (sebagian webhook Fonnte).
 */
function parseIncomingPayload_(e) {
  if (!e) return {};

  if (e.postData && e.postData.contents) {
    var raw = String(e.postData.contents).trim();
    if (raw) {
      try {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      } catch (_) {
        // Fallback jika konten bukan JSON (mis. application/x-www-form-urlencoded)
      }
    }
  }

  if (e.parameter && Object.keys(e.parameter).length > 0) {
    return e.parameter;
  }

  return {};
}

/* =========================================================================
 * GET API — BACA DATA UNTUK WEB DASHBOARD & VERIFIKASI WEBHOOK
 * ========================================================================= */

function doGet(e) {
  try {
    var params = (e && e.parameter) || {};

    // Dukungan opsional verifikasi challenge Meta WhatsApp Cloud API
    if (params["hub.mode"] === "subscribe" && params["hub.challenge"]) {
      return ContentService
        .createTextOutput(String(params["hub.challenge"]))
        .setMimeType(ContentService.MimeType.TEXT);
    }

    var action = String(params.action || "list").toLowerCase();

    if (action === "ping") {
      return jsonResponse_({
        ok: true,
        service: "Sistem Jadwal Liputan & Content Planner DPRD API",
        timezone: getConfig().TIMEZONE,
        timestamp: new Date().toISOString()
      });
    }

    if (action === "hariini") {
      return jsonResponse_({
        ok: true,
        items: getJadwalHariIni(),
        syncedAt: new Date().toISOString()
      });
    }

    if (action === "peliput") {
      return jsonResponse_({
        ok: true,
        peliput: getAllPeliput(),
        syncedAt: new Date().toISOString()
      });
    }

    // Default: action=list (kembalikan seluruh jadwal + daftar peliput)
    return jsonResponse_({
      ok: true,
      items: getAllJadwal(),
      peliput: getAllPeliput(),
      syncedAt: new Date().toISOString()
    });
  } catch (err) {
    Logger.log("[doGet] Error: " + err.message);
    return jsonResponse_({
      ok: false,
      error: err.message || "Terjadi kesalahan saat membaca data Google Sheets."
    });
  }
}

/* =========================================================================
 * POST WEBHOOK ROUTER — WEB DASHBOARD & WHATSAPP GATEWAY
 * ========================================================================= */

function doPost(e) {
  try {
    var payload = parseIncomingPayload_(e);

    // 1. Request dari Web Dashboard (source === "web")
    if (payload && payload.source === "web") {
      return jsonResponse_(handleWebDashboardRequest_(payload));
    }

    // 2. Webhook dari WhatsApp Gateway (Fonnte / Meta Cloud API)
    if (isWhatsAppPayload(payload)) {
      var waResult = handleWhatsAppWebhook(payload);
      return jsonResponse_(waResult);
    }

    return jsonResponse_({
      ok: false,
      error: "Sumber payload webhook tidak dikenali."
    });
  } catch (err) {
    Logger.log("[doPost] Error: " + err.message + "\n" + (err.stack || ""));
    return jsonResponse_({
      ok: false,
      error: err.message || "Kesalahan internal server."
    });
  }
}

/**
 * Handler aksi CRUD dari Frontend Web Dashboard.
 * Mendukung: createJadwal, updateJadwal, moveStage, deleteJadwal,
 *            createPeliput, updatePeliput, deletePeliput, ping.
 */
function handleWebDashboardRequest_(payload) {
  var cfg = getConfig();
  if (isConfiguredValue_(cfg.WEB_API_KEY) && payload.apiKey !== cfg.WEB_API_KEY) {
    return { ok: false, error: "API key tidak valid." };
  }

  var action = String(payload.action || "").trim();
  var data = payload.data || {};
  var notify = payload.notify !== false;

  switch (action) {
    case "ping":
      return { ok: true, timestamp: new Date().toISOString() };

    case "createJadwal": {
      var created = createJadwal(data, {
        autoDrive: !data.driveLink,
        autoCalendar: true
      });
      if (notify) {
        broadcastJadwalWhatsApp(created, "JADWAL LIPUTAN BARU - HUMAS DPRD");
      }
      return { ok: true, item: created };
    }

    case "updateJadwal": {
      var updated = updateJadwal(data.id, data);
      if (!updated) return { ok: false, error: "Jadwal tidak ditemukan di Google Sheets." };
      return { ok: true, item: updated };
    }

    case "moveStage": {
      var stageRes = updateJadwalStatus(data.id, data.status);
      if (!stageRes.ok) return stageRes;
      if (notify) {
        broadcastStatusUpdateWhatsApp(stageRes.item, "Web Dashboard Humas DPRD");
      }
      return {
        ok: true,
        item: stageRes.item,
        newlyPublished: stageRes.newlyPublished
      };
    }

    case "deleteJadwal": {
      var deleted = deleteJadwal(data.id);
      return { ok: deleted, id: data.id };
    }

    case "createPeliput": {
      var pel = createPeliput(data);
      return { ok: true, peliput: pel };
    }

    case "updatePeliput": {
      var updPel = updatePeliput(data.id, data);
      if (!updPel) return { ok: false, error: "Data peliput tidak ditemukan." };
      return { ok: true, peliput: updPel };
    }

    case "deletePeliput": {
      var delPel = deletePeliput(data.id);
      return { ok: delPel, id: data.id };
    }

    default:
      return { ok: false, error: "Aksi web tidak dikenali: " + action };
  }
}

/* =========================================================================
 * AUTO-REMINDER H-1 JAM (TIME-DRIVEN TRIGGER — TIAP 15 / 30 MENIT)
 * ========================================================================= */

/**
 * Mengecek jadwal berstatus Terjadwal / Liputan yang akan dimulai dalam <= 60 menit ke depan
 * dan belum pernah diingatkan (remindedAt kosong), lalu mengirim pengingat ke WhatsApp.
 */
function cekPengingatJadwal() {
  var cfg = getConfig();
  var windowMinutes = Number(cfg.REMINDER_WINDOW_MINUTES) || 60;
  var now = new Date();
  var items = getAllJadwal();
  var sentCount = 0;

  for (var i = 0; i < items.length; i += 1) {
    var item = items[i];
    if (item.remindedAt) continue;
    if (item.status !== "Terjadwal" && item.status !== "Liputan") continue;

    var startDt = parseLocalDateTime_(item.tanggal, item.waktu);
    if (!startDt) continue;

    var diffMinutes = (startDt.getTime() - now.getTime()) / 60000;
    if (diffMinutes > 0 && diffMinutes <= windowMinutes) {
      var menitLagi = Math.max(1, Math.round(diffMinutes));
      var heading = "PENGINGAT LIPUTAN (" + menitLagi + " MENIT LAGI) - HUMAS DPRD";
      broadcastJadwalWhatsApp(item, heading);
      markJadwalReminded(item.id);
      sentCount += 1;
    }
  }

  Logger.log("[AutoReminder] Selesai memeriksa %s agenda. Pengingat terkirim: %s", items.length, sentCount);
  return { checked: items.length, reminded: sentCount };
}

/**
 * Utilitas GAS Editor: Pasang Time-Driven Trigger otomatis setiap 15 menit untuk cekPengingatJadwal.
 * Menghapus trigger lama dengan nama yang sama agar tidak terjadi duplikasi.
 */
function pasangTriggerPengingat() {
  var existing = ScriptApp.getProjectTriggers();
  for (var i = 0; i < existing.length; i += 1) {
    if (existing[i].getHandlerFunction() === "cekPengingatJadwal") {
      ScriptApp.deleteTrigger(existing[i]);
    }
  }

  ScriptApp.newTrigger("cekPengingatJadwal")
    .timeBased()
    .everyMinutes(15)
    .create();

  Logger.log("[Trigger] Time-driven trigger untuk cekPengingatJadwal aktif setiap 15 menit.");
}
