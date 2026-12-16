/**
 * Куда уходит заявка: Telegram (бот пишет администратору) и почта (Cloudflare Email Routing).
 * Секреты — только в Cloudflare, не в коде: TG_TOKEN, TG_CHAT (один или несколько chat_id через запятую).
 * Почта: привязка MAIL (send_email) в wrangler.toml + переменные MAIL_FROM, MAIL_TO.
 */
import { EmailMessage } from "cloudflare:email";
import { ekran } from "./_html.js";

export async function vTelegram(env, html) {
  if (!env.TG_TOKEN || !env.TG_CHAT) return 0;
  let n = 0;
  for (const chat of String(env.TG_CHAT).split(",").map((s) => s.trim()).filter(Boolean)) {
    try {
      const r = await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/sendMessage`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chat, text: html, parse_mode: "HTML", disable_web_page_preview: true }),
      });
      if (r.ok) n++;
    } catch (e) { /* не дошло в этот чат — пробуем следующий */ }
  }
  return n;
}

const b64 = (s) => {
  const b = new TextEncoder().encode(s);
  let t = ""; for (let i = 0; i < b.length; i += 0x8000) t += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(t);
};
const zag = (s) => `=?UTF-8?B?${b64(s)}?=`;

/** Простое текстовое письмо (как советует документ: без картинок и вёрстки — меньше попадает в спам). */
export async function naPochtu(env, tema, tekst) {
  if (!env.MAIL || !env.MAIL_FROM || !env.MAIL_TO) return 0;
  const from = env.MAIL_FROM, to = env.MAIL_TO;
  const raw = [
    `From: ${zag("Сайт Кодацький Кош")} <${from}>`,
    `To: <${to}>`,
    `Subject: ${zag(tema)}`,
    `Message-ID: <${crypto.randomUUID()}@${from.split("@")[1]}>`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    b64(tekst).replace(/.{76}/g, "$&\r\n"),
  ].join("\r\n");
  try { await env.MAIL.send(new EmailMessage(from, to, raw)); return 1; }
  catch (e) { console.log("почта не ушла: " + (e && e.message)); return 0; }
}

export { ekran };
