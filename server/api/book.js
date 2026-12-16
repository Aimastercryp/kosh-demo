/**
 * /api/book — приём заявки с формы бронирования на сайте.
 * 1) сохраняет в базу (таблица broni — её видно в админке /api/baza);
 * 2) шлёт в Telegram администратору;
 * 3) шлёт письмо на почту.
 * Ответ {ok:true}, если заявка сохранилась или дошла хоть куда-то. Иначе форма покажет телефон.
 * Защита от спама: только со своих страниц, скрытое поле-ловушка, не больше 3 заявок с одного телефона
 * за 10 минут и 6 заявок с одного интернета за час.
 */
import { gotovoBroni, kievVremya, kodIP } from "./_broni.js";
import { vTelegram, naPochtu, ekran } from "./_soobshchit.js";

const otvet = (o, status = 200) => new Response(JSON.stringify(o), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});
const cut = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, n);
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const ODIN_DEN = ["Лазня", "Стіл у ресторані / банкет"];

export function tekstZayavki(b) {
  const one = ODIN_DEN.includes(b.chto);
  return [
    `Що: ${b.chto || "будь-який номер"}`,
    one ? `Дата: ${b.s}${b.vremya ? ", о " + b.vremya : ""}` : `Заїзд: ${b.s}\nВиїзд: ${b.po || "—"}`,
    ...(b.chto === "Лазня" ? [`Годин у лазні: ${b.chasov || "—"}`] : []),
    `Гостей: ${b.gostey || "—"}`,
    `Ім'я: ${b.imya}`,
    `Телефон: ${b.telefon}`,
    `Коментар: ${b.komment || "—"}`,
    ...(b.istochnik ? [`Звідки прийшов: ${b.istochnik}`] : []),
  ].join("\n");
}

export async function onRequestPost({ request, env }) {
  const h = request.headers;
  const sfs = h.get("Sec-Fetch-Site");
  if (sfs && sfs !== "same-origin") return otvet({ ok: false, error: "origin" }, 403);
  const origin = h.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return otvet({ ok: false, error: "origin" }, 403);

  let f;
  try { f = JSON.parse((await request.text()).slice(0, 8000)); } catch (e) { return otvet({ ok: false, error: "json" }, 400); }
  if (!f || typeof f !== "object") return otvet({ ok: false, error: "json" }, 400);
  if (f.website) return otvet({ ok: true });   // ловушка: это поле видят только роботы

  const b = {
    chto: cut(f.what, 80), s: cut(f.from, 10), po: cut(f.to, 10), vremya: cut(f.time, 5), chasov: cut(f.hours, 4),
    gostey: cut(f.guests, 4), imya: cut(f.name, 80), telefon: cut(f.phone, 40), komment: cut(f.comment, 1000),
    istochnik: cut(f.src, 60).toLowerCase(),
  };
  const cifr = b.telefon.replace(/\D/g, "").length;
  if (!b.imya || cifr < 9 || cifr > 15) return otvet({ ok: false, error: "phone" }, 400);
  if (!DATA.test(b.s) || (b.po && !DATA.test(b.po))) return otvet({ ok: false, error: "date" }, 400);
  if (b.vremya && !/^\d{2}:\d{2}$/.test(b.vremya)) b.vremya = "";

  const kto = await kodIP(request);
  let id = null;
  if (env.DB) {
    try {
      await gotovoBroni(env);
      const t = await env.DB.prepare("SELECT COUNT(*) AS n FROM broni WHERE telefon = ?1 AND sozdana >= ?2")
        .bind(b.telefon, kievVremya(-10)).first();
      const i = await env.DB.prepare("SELECT COUNT(*) AS n FROM broni WHERE kto = ?1 AND sozdana >= ?2")
        .bind(kto, kievVremya(-60)).first();
      if ((t && t.n >= 3) || (i && i.n >= 6)) return otvet({ ok: false, error: "rate_limit" }, 429);
      const r = await env.DB.prepare("INSERT INTO broni (sozdana, chto, s, po, vremya, chasov, gostey, imya, telefon, komment, istochnik, kto) " +
        "VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12)")
        .bind(kievVremya(), b.chto, b.s, b.po, b.vremya, b.chasov, b.gostey, b.imya, b.telefon, b.komment, b.istochnik, kto).run();
      id = r.meta && r.meta.last_row_id;
    } catch (e) { console.log("база: " + (e && e.message)); }
  }

  const tekst = tekstZayavki(b);
  const nomer = id ? ` №${id}` : "";
  const adm = new URL("/api/baza", request.url).toString();
  const tg = await vTelegram(env, `🔔 <b>Нова заявка${nomer} з сайту</b>\n\n${ekran(tekst)}\n\n` +
    `📞 <a href="tel:${b.telefon.replace(/[^\d+]/g, "")}">${ekran(b.telefon)}</a>\n<a href="${adm}">Відкрити всі заявки</a>`);
  const mail = await naPochtu(env, `Заявка${nomer} з сайту: ${b.chto || "номер"}, ${b.s}`,
    `Нова заявка з сайту koshkodak.com\n\n${tekst}\n\nУсі заявки: ${adm}\n`);
  if (id && env.DB) {
    try { await env.DB.prepare("UPDATE broni SET tg = ?1, pochta = ?2 WHERE id = ?3").bind(tg, mail, id).run(); } catch (e) { /* не страшно */ }
  }
  if (!id && !tg && !mail) return otvet({ ok: false, error: "server" }, 503);
  return otvet({ ok: true, id });
}
