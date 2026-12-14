/**
 * «Кодацький Кош» — приймач заявок із сайту.
 * Отримує заявку з форми бронювання і пересилає її:
 *   1) у Telegram (бот пише в особистий чат адміністратора або в групу);
 *   2) на пошту (лист надсилається з Google-акаунта, під яким розгорнуто скрипт).
 *
 * Налаштування — див. tools/ЗАЯВКИ-ІНСТРУКЦІЯ.md
 * Секрети (токен бота) зберігаються в «Властивостях скрипта», а не в коді сайту.
 *   TG_TOKEN   — токен від @BotFather
 *   TG_CHAT    — chat_id (одне або кілька через кому)
 *   MAIL_TO    — пошта для заявок (наприклад kodkosh@gmail.com), можна кілька через кому
 */

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.tryLock(10000);
  try {
    const f = JSON.parse((e && e.postData && e.postData.contents) || "{}");

    // Базовий захист від спаму
    const name = clean(f.name, 80), phone = clean(f.phone, 40);
    if (!name || !/\d{6,}/.test(phone.replace(/\D/g, ""))) return out({ ok: false, error: "bad_input" });
    if (tooMany(phone)) return out({ ok: false, error: "rate_limit" });

    const props = PropertiesService.getScriptProperties();
    const what = clean(f.what, 80) || "будь-який номер";
    const text = clean(f.text, 1500);
    const subject = "Заявка з сайту: " + what + (f.from ? ", " + clean(f.from, 20) : "");
    const tgText = "🔔 <b>Нова заявка з сайту</b>\n\n" + escHtml(text) +
      "\n\n📞 <a href=\"tel:" + phone.replace(/[^\d+]/g, "") + "\">" + escHtml(phone) + "</a>";

    let sent = 0;
    const token = props.getProperty("TG_TOKEN");
    const chats = (props.getProperty("TG_CHAT") || "").split(",").map(s => s.trim()).filter(String);
    chats.forEach(chat => {
      try {
        const r = UrlFetchApp.fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
          method: "post", contentType: "application/json", muteHttpExceptions: true,
          payload: JSON.stringify({ chat_id: chat, text: tgText, parse_mode: "HTML", disable_web_page_preview: true })
        });
        if (r.getResponseCode() === 200) sent++;
      } catch (err) { console.error(err); }
    });

    const mailTo = props.getProperty("MAIL_TO");
    if (mailTo) {
      try {
        MailApp.sendEmail({ to: mailTo, subject: subject, body: "Нова заявка з сайту koshkodak.com\n\n" + text, name: "Сайт Кодацький Кош" });
        sent++;
      } catch (err) { console.error(err); }
    }

    // Журнал заявок у таблиці (необов'язково): властивість SHEET_ID
    const sheetId = props.getProperty("SHEET_ID");
    if (sheetId) {
      try {
        SpreadsheetApp.openById(sheetId).getSheets()[0]
          .appendRow([new Date(), what, clean(f.from, 20), clean(f.to, 20), clean(f.guests, 5), name, phone, clean(f.comment, 500)]);
      } catch (err) { console.error(err); }
    }

    return out({ ok: sent > 0 });
  } catch (err) {
    console.error(err);
    return out({ ok: false, error: "server" });
  } finally {
    lock.releaseLock();
  }
}

// Перевірка в браузері: відкрийте адресу веб-застосунку — має бути {"ok":true,"service":"kosh-booking"}
function doGet() { return out({ ok: true, service: "kosh-booking" }); }

// Запустіть вручну з редактора, щоб перевірити Telegram і пошту
function testSend() {
  const r = doPost({ postData: { contents: JSON.stringify({
    what: "Тест", from: "2027-01-01", name: "Тест", phone: "+380000000000",
    text: "Що: Тест\nЗаїзд: 2027-01-01\nІм'я: Тест\nТелефон: +380000000000\nКоментар: перевірка зв'язку"
  }) } });
  console.log(r.getContent());
}

function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u0008\u000B-\u001F]/g, "").trim().slice(0, max); }
function escHtml(t) { return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
// Не більше 3 заявок з одного номера за 10 хвилин
function tooMany(phone) {
  const c = CacheService.getScriptCache(), k = "p" + phone.replace(/\D/g, "");
  const n = +(c.get(k) || 0);
  c.put(k, String(n + 1), 600);
  return n >= 3;
}
