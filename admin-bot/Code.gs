// Code.gs — Admin Telegram bots for the 10 betting sites (ONE script, TEN bots)
// + the original Live Games bot behaviour, kept intact.
//
// WHAT THIS IS
// Each of the 10 betting sites has its OWN Telegram bot (own name/username/
// token from BotFather). All 10 bots are served by THIS single Apps Script:
// the Vercel relay forwards each bot's Telegram updates with a ?bot=<key>
// query, and this script picks the right token for that bot. Deposit
// requests from the sites arrive here the same way (the site POSTs them to
// the relay); the script stores them in a Google Sheet and sends the admin
// an Approve/Reject message on THAT site's bot. Win notifications from the
// sites (action "win") are forwarded to the admin on that site's bot — the
// winnings are already credited to the player's website balance by the site
// itself; the message just tells the admin to pay the player out. The
// admin taps Approve, types the amount by hand, and the sheet records the
// approval. The player's site polls the status endpoint (Vercel
// api/deposit-status, which reads this script's doGet) and credits the balance.
// Withdrawal requests (action "withdraw") work the same way in reverse: the
// player asks for winnings to be paid out to their UPI ID, the admin approves
// (typing the amount by hand), and the player's site deducts the approved
// amount from the balance only after approval. Withdrawals are stored in the
// same sheet with type "withdraw" so the status endpoint answers them too.
//
// TOKENS: never hardcode a token in this file. Put each bot token in
// Script Properties (Project Settings > Script Properties):
//   BOT_ROYAL_GOLD, BOT_NEON_NIGHTS, BOT_EMERALD_CLUB, BOT_CRIMSON_BET,
//   BOT_OCEAN_BLUE, BOT_SUNSET_ORANGE, BOT_MIDNIGHT_VIOLET,
//   BOT_CLASSIC_GREEN, BOT_SILVER_SCREEN, BOT_TURBO_RED
// plus the legacy BOT_TOKEN for the Live Games bot, and ADMIN_CHAT_ID
// (numeric Telegram user id of the admin who operates the bots).
// The Sheet is created automatically on first use; its ID is stored in
// the Script Property SHEET_ID (open it from the log line the first run
// prints, or from Drive: "Betting Sites — Deposit Requests").
//
// DEPLOY: script.google.com → paste this file → set the Script Properties
// → Deploy → Web app → Execute as: Me, Who has access: Anyone → make a NEW
// VERSION of the SAME deployment when updating (the /exec URL must not
// change). Then run setWebhooks() once in the editor.
// The Vercel relay URL used by the bots' webhooks is:
//   https://live-games-cloudbet.vercel.app/api/telegram-webhook?bot=<key>

// ---------- config (no secrets in code) ----------
var RELAY_URL = "https://live-games-cloudbet.vercel.app/api/telegram-webhook";
var LEGACY_ADMIN_URL = "https://live-games-cloudbet.vercel.app/admin.html";

function prop(name, def) {
  var v = PropertiesService.getScriptProperties().getProperty(name);
  return (v === null || v === undefined || v === "") ? def : v;
}

// key -> { site (display name, must match SITE.name on the website), tokenProp }
var SITE_BOTS = {
  "royal-gold":     { site: "Royal Gold",     tokenProp: "BOT_ROYAL_GOLD" },
  "neon-nights":    { site: "Neon Nights",    tokenProp: "BOT_NEON_NIGHTS" },
  "emerald-club":   { site: "Emerald Club",   tokenProp: "BOT_EMERALD_CLUB" },
  "crimson-bet":    { site: "Crimson Bet",    tokenProp: "BOT_CRIMSON_BET" },
  "ocean-blue":     { site: "Ocean Blue",     tokenProp: "BOT_OCEAN_BLUE" },
  "sunset-orange":  { site: "Sunset Orange",  tokenProp: "BOT_SUNSET_ORANGE" },
  "midnight-violet":{ site: "Midnight Violet",tokenProp: "BOT_MIDNIGHT_VIOLET" },
  "classic-green":  { site: "Classic Green",  tokenProp: "BOT_CLASSIC_GREEN" },
  "silver-screen":  { site: "Silver Screen",  tokenProp: "BOT_SILVER_SCREEN" },
  "turbo-red":      { site: "Turbo Red",      tokenProp: "BOT_TURBO_RED" }
};
var SITE_KEY_BY_NAME = {};
Object.keys(SITE_BOTS).forEach(function (k) { SITE_KEY_BY_NAME[SITE_BOTS[k].site] = k; });

// Admin chat: the Telegram account that operates the 10 betting bots.
// Default is Prakash (@Danielhaikya, 8125352319). Change it in Script
// Properties (ADMIN_CHAT_ID) if a different account should approve.
// NOTE: this is separate from the legacy Live Games alert chat below.
var ADMIN_CHAT_ID = prop("ADMIN_CHAT_ID", "8125352319");
var LEGACY_CHAT_ID = prop("LEGACY_CHAT_ID", "8520717316"); // Hezwa — Live Games alerts

function tokenFor(key) {
  if (key && SITE_BOTS[key]) return prop(SITE_BOTS[key].tokenProp, "");
  return "";
}
function legacyToken() { return prop("BOT_TOKEN", ""); }

// ---------- Telegram API ----------
function tg(token, method, payload) {
  try {
    var res = UrlFetchApp.fetch("https://api.telegram.org/bot" + token + "/" + method, {
      method: "post", contentType: "application/json",
      payload: JSON.stringify(payload), muteHttpExceptions: true
    });
    return JSON.parse(res.getContentText());
  } catch (e) { Logger.log("tg " + method + " failed: " + e); return null; }
}
function sendMsg(token, chatId, text, keyboard) {
  var p = { chat_id: chatId, text: text };
  if (keyboard) p.reply_markup = keyboard;
  return tg(token, "sendMessage", p);
}
function editMsg(token, chatId, messageId, text, keyboard) {
  var p = { chat_id: chatId, message_id: messageId, text: text };
  if (keyboard) p.reply_markup = keyboard;
  return tg(token, "editMessageText", p);
}
function answerCb(token, cbId, text) {
  return tg(token, "answerCallbackQuery", { callback_query_id: cbId, text: text || "" });
}

// ---------- Sheet (the shared store) ----------
// Columns: code | site | siteKey | amountRequested | txnId | time | status |
//          creditAmount | adminChat | messageId | updatedAt | amountPaid | payerUpi | type
// (amountPaid / payerUpi / type are appended at the end so the status/credit/
// message column indexes used by setStatus() do not move. type is "deposit"
// or "withdraw".)
var HEADERS = ["code", "site", "siteKey", "amountRequested", "txnId", "time",
               "status", "creditAmount", "adminChat", "messageId", "updatedAt",
               "amountPaid", "payerUpi", "type"];
function getSheet() {
  var id = prop("SHEET_ID", "");
  var ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create("Betting Sites — Deposit Requests");
    PropertiesService.getScriptProperties().setProperty("SHEET_ID", ss.getId());
    Logger.log("Created sheet: " + ss.getUrl());
  }
  var sheet = ss.getSheets()[0];
  if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
  return sheet;
}
function findRow(sheet, code) {
  var last = sheet.getLastRow();
  if (last < 2) return -1;
  var vals = sheet.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < vals.length; i++) {
    if (String(vals[i][0]) === String(code)) return i + 2;
  }
  return -1;
}
function rowToObj(sheet, r) {
  var v = sheet.getRange(r, 1, 1, HEADERS.length).getValues()[0];
  var o = {};
  for (var i = 0; i < HEADERS.length; i++) o[HEADERS[i]] = v[i];
  return o;
}
function storeRequest(d) {
  var sheet = getSheet();
  var row = findRow(sheet, d.Code);
  var now = new Date().toISOString();
  if (row > 0) return rowToObj(sheet, row); // already stored (retry) — keep the first
  sheet.appendRow([d.Code, d.Site, SITE_KEY_BY_NAME[d.Site] || "", d.Amount || "",
    d["Transaction ID"] || "", d.Time || now, "pending", "", "", "", now,
    d["Amount Paid"] || "", d["Player UPI ID"] || "", "deposit"]);
  return { code: d.Code, status: "pending" };
}
function storeWithdraw(d) {
  var sheet = getSheet();
  var row = findRow(sheet, d.Code);
  var now = new Date().toISOString();
  if (row > 0) return rowToObj(sheet, row); // already stored (retry) — keep the first
  sheet.appendRow([d.Code, d.Site, SITE_KEY_BY_NAME[d.Site] || "", d.Amount || "",
    "", d.Time || now, "pending", "", "", "", now,
    "", d["Player UPI ID"] || "", "withdraw"]);
  return { code: d.Code, status: "pending" };
}
function setStatus(code, status, creditAmount, messageId) {
  var sheet = getSheet();
  var row = findRow(sheet, code);
  if (row < 0) return null;
  var now = new Date().toISOString();
  sheet.getRange(row, 7).setValue(status);            // status
  if (creditAmount !== undefined && creditAmount !== null) sheet.getRange(row, 8).setValue(creditAmount);
  if (messageId) sheet.getRange(row, 10).setValue(messageId);
  sheet.getRange(row, 11).setValue(now);              // updatedAt
  return rowToObj(sheet, row);
}
function getStatus(code) {
  var sheet = getSheet();
  var row = findRow(sheet, code);
  if (row < 0) return { code: code, status: "not_found", amount: 0 };
  var o = rowToObj(sheet, row);
  return {
    code: o.code,
    status: o.status,
    amount: o.status === "approved" ? (parseInt(o.creditAmount, 10) || 0) : 0,
    amountRequested: o.amountRequested,
    type: o.type || "deposit"
  };
}

// ---------- betting-bot update handling ----------
function handleBettingCallback(token, cb, key) {
  var chatId = String(cb.message.chat.id);
  var data = String(cb.data || "");
  var parts = data.split(":");
  var action = parts[0], code = parts[1] || "";
  if (chatId !== String(ADMIN_CHAT_ID)) {
    answerCb(token, cb.id, "Only admin can approve.");
    return;
  }
  var cur = getStatus(code);
  if (cur.status === "approved" || cur.status === "rejected") {
    answerCb(token, cb.id, "Already " + cur.status + ".");
    return;
  }
  if (action === "reject") {
    setStatus(code, "rejected", null, cb.message.message_id);
    var rejText = cur.type === "withdraw"
      ? "❌ Rejected — " + code + " (" + (cur.amountRequested || "") + "). Payout nahi hoga."
      : "❌ Rejected — " + code + " (" + (cur.amountRequested || "") + "). Coins nahi diye.";
    editMsg(token, chatId, cb.message.message_id, rejText);
    answerCb(token, cb.id, "Rejected.");
    return;
  }
  if (action === "approve") {
    // Remember which request this admin is approving; the next text message
    // they send must be the amount (typed by hand).
    PropertiesService.getScriptProperties()
      .setProperty("AWAITING_" + chatId, code + "|" + cb.message.message_id);
    answerCb(token, cb.id, "Amount type karo.");
    var askText = cur.type === "withdraw"
      ? "⏳ " + code + " — kitna payout karna hai?\nAmount type karo (sirf number, jaise 500)."
      : "⏳ " + code + " — kitne coins add karne hain?\nAmount type karo (sirf number, jaise 500).";
    editMsg(token, chatId, cb.message.message_id, askText);
    return;
  }
  answerCb(token, cb.id, "");
}

function handleBettingMessage(token, msg, key) {
  var chatId = String(msg.chat.id);
  var text = (msg.text || "").trim();
  var siteName = SITE_BOTS[key] ? SITE_BOTS[key].site : key;
  if (chatId !== String(ADMIN_CHAT_ID)) {
    sendMsg(token, chatId, "Ye admin bot hai (" + siteName + ").\n\nDeposit ke liye website pe Add Balance use karo — admin yahan se approve karega.");
    return;
  }
  if (text.indexOf("/start") === 0) {
    sendMsg(token, chatId,
      siteName + " — Admin Bot ✅\n\nIs site ki Add Balance requests yahan aayengi (amount + Transaction ID + Request Code).\n\nApprove karne ke liye request pe ✅ Approve dabao, phir amount type karo (jaise 500). Coins player ke website balance me add ho jayenge.\n\n❌ Reject se request cancel ho jayegi.");
    return;
  }
  var awaiting = PropertiesService.getScriptProperties().getProperty("AWAITING_" + chatId);
  if (awaiting) {
    var parts = awaiting.split("|");
    var code = parts[0], messageId = parseInt(parts[1], 10) || 0;
    var amt = parseInt(text.replace(/[^0-9]/g, ""), 10);
    if (!amt || amt <= 0) {
      sendMsg(token, chatId, "Sirf number bhejo — kitne coins add karne hain? (jaise 500)");
      return;
    }
    var done = setStatus(code, "approved", amt, messageId);
    PropertiesService.getScriptProperties().deleteProperty("AWAITING_" + chatId);
    if (done) {
      if (done.type === "withdraw") {
        editMsg(token, chatId, messageId,
          "✅ Withdrawal approved — " + code + ": ₹" + amt + ".\nPlayer ko UPI pe ₹" + amt + " bhej do — site pe balance kat jayega.");
        sendMsg(token, chatId, "✅ ₹" + amt + " withdrawal approved for " + code + " — UPI pe bhej do.");
      } else {
        editMsg(token, chatId, messageId,
          "✅ Approved — " + code + ": " + amt + " coins.\nPlayer ke site pe balance update ho jayega.");
        sendMsg(token, chatId, "✅ " + amt + " coins approved for " + code + ".");
      }
    } else {
      sendMsg(token, chatId, "Request " + code + " nahi mili — dobara try karo.");
    }
    return;
  }
  sendMsg(token, chatId,
    siteName + " — Admin Bot\n\nRequests yahan aayengi. Approve karne ke liye request ke ✅ Approve button pe click karo, phir amount type karo.");
}

function handleBettingUpdate(key, data) {
  var token = tokenFor(key);
  if (!token) { Logger.log("no token configured for bot key: " + key); return; }
  if (data.callback_query) handleBettingCallback(token, data.callback_query, key);
  else if (data.message) handleBettingMessage(token, data.message, key);
}

// ---------- main entry points ----------
function doPost(e) {
  var data;
  try { data = JSON.parse(e.postData.contents); } catch (err) { data = {}; }

  // 1) Telegram update for one of the 10 betting bots (relay injects _bot).
  if (data._bot) { handleBettingUpdate(String(data._bot), data); return jsonOut({ ok: true }); }

  // 2b) Win notification from a betting site (action "win") — the player's
  // winnings were already credited to their website balance by the site
  // itself; this just tells the admin on THAT site's bot so they can pay
  // the player out on the UPI ID shown. No sheet row, no buttons.
  if (data.action === "win" && data.Site) {
    var wkey = SITE_KEY_BY_NAME[data.Site] || "";
    var wtoken = wkey ? tokenFor(wkey) : "";
    var wmsg = "🏆 WIN — " + data.Site + "\n" +
      "Game: " + (data.Game || "") + "\n" +
      "Bet Amount: " + (data["Bet Amount"] || "") + "\n" +
      "Win Amount: " + (data["Win Amount"] || "") + "\n" +
      "Player UPI ID: " + (data["Player UPI ID"] || "") + "\n" +
      "Time: " + (data.Time || "") + "\n\n" +
      "Winnings player ke website balance me add ho gaye hain — payout karna ho to upar wali UPI ID pe bhejo.";
    if (wtoken) sendMsg(wtoken, ADMIN_CHAT_ID, wmsg);
    else tg(legacyToken(), "sendMessage", { chat_id: LEGACY_CHAT_ID, text: wmsg + "\n\n(Bot token not set for this site.)" });
    return jsonOut({ ok: true });
  }

  // 2c) Withdrawal request from a betting site (action "withdraw") — the
  // player wants winnings paid out to their UPI ID. Stored in the same
  // sheet with type "withdraw"; the admin approves (typing the amount by
  // hand) and the player's site deducts the approved amount from the
  // balance only after approval. The status endpoint (doGet) answers
  // withdrawal codes too, since it looks rows up by code.
  if (data.action === "withdraw" && data.Code && data.Site) {
    var wdKey = SITE_KEY_BY_NAME[data.Site] || "";
    storeWithdraw(data);
    var wdToken = wdKey ? tokenFor(wdKey) : "";
    var wdKb = { inline_keyboard: [[
      { text: "✅ Approve", callback_data: "approve:" + data.Code },
      { text: "❌ Reject", callback_data: "reject:" + data.Code }
    ]] };
    var wdMsgText = "💸 WITHDRAWAL — " + data.Site + "\n" +
      "Request Code: " + data.Code + "\n" +
      "Amount: " + (data.Amount || "") + "\n" +
      "Player UPI ID: " + (data["Player UPI ID"] || "") + "\n" +
      "Time: " + (data.Time || "") + "\n\n" +
      "Approve dabao, phir amount type karo — player ko UPI pe payout karna hai. Balance site pe tabhi katega jab approve hoga.";
    if (wdToken) {
      var wdSent = sendMsg(wdToken, ADMIN_CHAT_ID, wdMsgText, wdKb);
      if (wdSent && wdSent.result && wdSent.result.message_id) {
        setStatus(data.Code, "pending", null, wdSent.result.message_id);
      }
    } else {
      // Site unknown or bot token not set yet — do not lose the request:
      // fall back to the legacy bot's admin chat as a plain alert.
      tg(legacyToken(), "sendMessage", { chat_id: LEGACY_CHAT_ID, text: wdMsgText + "\n\n(Bot token not set for this site — approve manually.)" });
    }
    return jsonOut({ ok: true, code: data.Code });
  }

  // 2) Telegram update for the legacy Live Games bot (no _bot) — unchanged.
  if (data.message && data.message.chat) {
    var chatId = data.message.chat.id;
    var text = data.message.text || "";
    var reply;
    if (text.indexOf("/start") === 0) {
      reply = "Live Games Alerts bot — deposit alerts yahi aayenge.\n\nJab koi user Add Money karega, uska request (amount, Transaction ID) yahan message aayega. Admin panel se Approve karo: " + LEGACY_ADMIN_URL;
    } else {
      reply = "Ye bot sirf deposit alerts bhejta hai.\n\nDeposit requests yahan aayengi. Approve karne ke liye admin panel kholo: " + LEGACY_ADMIN_URL;
    }
    tg(legacyToken(), "sendMessage", { chat_id: chatId, text: reply });
    return jsonOut({ ok: true });
  }

  // 3) Deposit request from a betting site (has Code + Site).
  if (data.Code && data.Site) {
    var key = SITE_KEY_BY_NAME[data.Site] || "";
    var stored = storeRequest(data);
    var token = key ? tokenFor(key) : "";
    var kb = { inline_keyboard: [[
      { text: "✅ Approve", callback_data: "approve:" + data.Code },
      { text: "❌ Reject", callback_data: "reject:" + data.Code }
    ]] };
    var msgText = "💰 New Add Balance request — " + data.Site + "\n" +
      "Request Code: " + data.Code + "\n" +
      "Amount: " + (data.Amount || "") + "\n" +
      "Amount Paid: " + (data["Amount Paid"] || "") + "\n" +
      "Transaction ID: " + (data["Transaction ID"] || "") + "\n" +
      "Player UPI ID: " + (data["Player UPI ID"] || "") + "\n" +
      "UPI ID: " + (data["UPI ID"] || "") + "\n" +
      "Time: " + (data.Time || "") + "\n\n" +
      "Approve dabao, phir amount type karo — coins player ke balance me add ho jayenge.";
    if (token) {
      var sent = sendMsg(token, ADMIN_CHAT_ID, msgText, kb);
      if (sent && sent.result && sent.result.message_id) {
        setStatus(data.Code, "pending", null, sent.result.message_id);
      }
    } else {
      // Site unknown or bot token not set yet — do not lose the request:
      // fall back to the legacy bot's admin chat as a plain alert.
      tg(legacyToken(), "sendMessage", { chat_id: LEGACY_CHAT_ID, text: msgText + "\n\n(Bot token not set for this site — approve manually.)" });
    }
    return jsonOut({ ok: true, code: data.Code });
  }

  // 4) Legacy deposit alert from the Live Games website — unchanged.
  var text2 = "New deposit request — Live Games\n" +
    Object.keys(data).map(function (k) { return k + ": " + data[k]; }).join("\n") +
    "\n\nAdmin panel: " + LEGACY_ADMIN_URL;
  tg(legacyToken(), "sendMessage", { chat_id: LEGACY_CHAT_ID, text: text2 });
  return jsonOut({ ok: true });
}

function doGet(e) {
  var code = (e.parameter && e.parameter.code) || "";
  if (!code) return jsonOut({ ok: false, error: "code required" });
  var st = getStatus(code);
  return jsonOut({ ok: true, code: st.code, status: st.status, amount: st.amount });
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- setup helpers (run once in the editor) ----------
function setWebhooks() {
  // Each betting bot's webhook points at the Vercel relay with its own key.
  Object.keys(SITE_BOTS).forEach(function (key) {
    var token = tokenFor(key);
    if (!token) { Logger.log("SKIP " + key + " — token not set (" + SITE_BOTS[key].tokenProp + ")"); return; }
    var url = RELAY_URL + "?bot=" + key;
    var res = UrlFetchApp.fetch("https://api.telegram.org/bot" + token + "/setWebhook?url=" + encodeURIComponent(url), { muteHttpExceptions: true });
    Logger.log("webhook " + key + ": " + res.getContentText());
  });
  // Legacy Live Games bot (no ?bot= param — relay forwards it unchanged).
  var lt = legacyToken();
  if (lt) {
    var r = UrlFetchApp.fetch("https://api.telegram.org/bot" + lt + "/setWebhook?url=" + encodeURIComponent(RELAY_URL), { muteHttpExceptions: true });
    Logger.log("webhook live-games: " + r.getContentText());
  }
}

function checkSetup() {
  // Logs SET/MISSING for every token — never logs the token values.
  Object.keys(SITE_BOTS).forEach(function (key) {
    Logger.log(key + " (" + SITE_BOTS[key].site + "): " + (tokenFor(key) ? "SET" : "MISSING " + SITE_BOTS[key].tokenProp));
  });
  Logger.log("BOT_TOKEN (live-games): " + (legacyToken() ? "SET" : "MISSING"));
  Logger.log("ADMIN_CHAT_ID: " + ADMIN_CHAT_ID);
  Logger.log("SHEET_ID: " + (prop("SHEET_ID", "") || "not created yet — created on first request"));
}
