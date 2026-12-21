/**
 * backend/WhatsAppHandler.gs
 * Handler webhook dan pengiriman pesan WhatsApp.
 * Default menggunakan Fonnte Gateway, dengan abstraksi provider modular agar mudah
 * diganti ke Meta WhatsApp Cloud API cukup melalui konfigurasi WA_PROVIDER di Config.gs.
 */

/**
 * Deteksi apakah payload webhook berasal dari WhatsApp Gateway (Fonnte atau Meta Cloud API).
 * @param {Object} payload
 * @return {boolean}
 */
function isWhatsAppPayload(payload) {
  if (!payload || typeof payload !== "object") return false;

  // Format Meta WhatsApp Cloud API
  if (payload.object === "whatsapp_business_account" && Array.isArray(payload.entry)) {
    return true;
  }

  // Format Fonnte (pengirim/sender + pesan/message berupa string; bukan objek Telegram message)
  var hasSender = Boolean(payload.sender || payload.pengirim || payload.device);
  var hasText = typeof payload.message === "string" || typeof payload.pesan === "string";
  var isTelegramObj = payload.update_id !== undefined || (payload.message && typeof payload.message === "object");

  return !isTelegramObj && hasSender && hasText;
}

/**
 * Normalisasi payload webhook WhatsApp dari berbagai provider menjadi bentuk seragam:
 * { provider, sender, replyTarget, senderName, text, isGroup }
 * @param {Object} payload
 * @return {Object|null}
 */
function parseWhatsAppWebhook(payload) {
  // 1. Meta Cloud API
  if (payload.object === "whatsapp_business_account" && Array.isArray(payload.entry)) {
    try {
      var change = payload.entry[0].changes[0].value;
      if (!change || !Array.isArray(change.messages) || change.messages.length === 0) return null;
      var msg = change.messages[0];
      var contact = (change.contacts && change.contacts[0]) || {};
      var textBody = msg.text && msg.text.body ? msg.text.body : "";
      if (!textBody) return null;

      return {
        provider: "meta_cloud_api",
        sender: String(msg.from || ""),
        replyTarget: String(msg.from || ""),
        senderName: (contact.profile && contact.profile.name) || String(msg.from || "Tim WA"),
        text: String(textBody).trim(),
        isGroup: false
      };
    } catch (err) {
      Logger.log("[WhatsApp][Meta] Gagal parse webhook: " + err.message);
      return null;
    }
  }

  // 2. Fonnte Webhook Format
  // Field umum Fonnte: device, sender, message, name, member (jika di grup), pesan, pengirim
  var rawSender = String(payload.sender || payload.pengirim || "").trim();
  var rawText = String(payload.message !== undefined ? payload.message : (payload.pesan || "")).trim();
  if (!rawSender || !rawText) return null;

  var isGroup = rawSender.indexOf("@g.us") !== -1 || Boolean(payload.member);
  var senderName = String(payload.name || payload.member || rawSender).trim();

  return {
    provider: "fonnte",
    sender: rawSender,
    replyTarget: rawSender,
    senderName: senderName,
    text: rawText,
    isGroup: isGroup
  };
}

/**
 * Adapter pengiriman pesan via Fonnte API (https://api.fonnte.com/send).
 */
function sendViaFonnte_(target, message) {
  var cfg = getConfig();
  if (!isConfiguredValue_(cfg.FONNTE_API_TOKEN)) {
    Logger.log("[WhatsApp][Fonnte] FONNTE_API_TOKEN belum dikonfigurasi. Pesan dilewati.");
    return { ok: false, skipped: true };
  }

  var options = {
    method: "post",
    headers: {
      Authorization: cfg.FONNTE_API_TOKEN
    },
    payload: {
      target: String(target),
      message: String(message || ""),
      countryCode: "62"
    },
    muteHttpExceptions: true
  };

  var res = UrlFetchApp.fetch("https://api.fonnte.com/send", options);
  var body = res.getContentText();
  try {
    return JSON.parse(body);
  } catch (err) {
    Logger.log("[WhatsApp][Fonnte] Respons non-JSON: " + body);
    return { ok: false, raw: body };
  }
}

/**
 * Adapter pengiriman pesan via Meta WhatsApp Cloud API.
 * Aktifkan dengan mengubah WA_PROVIDER = "meta_cloud_api" di Config.gs.
 */
function sendViaMetaCloudApi_(target, message) {
  var cfg = getConfig();
  if (!isConfiguredValue_(cfg.META_WA_PHONE_NUMBER_ID) || !isConfiguredValue_(cfg.META_WA_ACCESS_TOKEN)) {
    Logger.log("[WhatsApp][Meta] META_WA_PHONE_NUMBER_ID atau META_WA_ACCESS_TOKEN belum diisi.");
    return { ok: false, skipped: true };
  }

  var version = cfg.META_WA_API_VERSION || "v20.0";
  var url = "https://graph.facebook.com/" + version + "/" + cfg.META_WA_PHONE_NUMBER_ID + "/messages";
  var cleanPhone = String(target).replace(/\D/g, "");
  if (cleanPhone.indexOf("0") === 0) cleanPhone = "62" + cleanPhone.slice(1);

  var options = {
    method: "post",
    contentType: "application/json",
    headers: {
      Authorization: "Bearer " + cfg.META_WA_ACCESS_TOKEN
    },
    payload: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: cleanPhone,
      type: "text",
      text: {
        preview_url: false,
        body: String(message || "")
      }
    }),
    muteHttpExceptions: true
  };

  var res = UrlFetchApp.fetch(url, options);
  var body = res.getContentText();
  try {
    return JSON.parse(body);
  } catch (err) {
    Logger.log("[WhatsApp][Meta] Respons non-JSON: " + body);
    return { ok: false, raw: body };
  }
}

/**
 * Antarmuka tunggal pengiriman pesan WhatsApp (otomatis memilih Fonnte atau Meta Cloud API).
 * @param {string} target Nomor WA (08.../62...) atau Group JID (... @g.us)
 * @param {string} message Teks pesan
 * @return {Object}
 */
function sendWhatsAppMessage(target, message) {
  if (!target || !message) return { ok: false, error: "Target atau pesan kosong." };
  var cfg = getConfig();
  if (String(cfg.WA_PROVIDER || "fonnte").toLowerCase() === "meta_cloud_api") {
    return sendViaMetaCloudApi_(target, message);
  }
  return sendViaFonnte_(target, message);
}

/**
 * Entry point webhook masuk dari WhatsApp Gateway.
 * @param {Object} payload
 * @return {Object}
 */
function handleWhatsAppWebhook(payload) {
  var cfg = getConfig();
  var parsed = parseWhatsAppWebhook(payload);
  if (!parsed || !parsed.text) {
    return { ok: true, ignored: true };
  }

  var result = processBotCommand(parsed.text, {
    channel: "whatsapp",
    sender: parsed.sender,
    actor: parsed.senderName + " (WhatsApp)"
  });

  if (!result.handled) {
    return { ok: true, ignored: true };
  }

  // Hindari pesan duplikat jika perintah /jadwal dikirim di Grup WA yang sama dengan target broadcast
  var isSameAsBroadcastGroup =
    isConfiguredValue_(cfg.WA_GROUP_TARGET_ID) &&
    String(cfg.WA_GROUP_TARGET_ID) === String(parsed.replyTarget);

  if (result.broadcasted && isSameAsBroadcastGroup) {
    return { ok: true, action: "wa_command_broadcasted", item: result.item };
  }

  sendWhatsAppMessage(parsed.replyTarget, result.replyText);
  return { ok: true, action: "wa_command_replied" };
}
