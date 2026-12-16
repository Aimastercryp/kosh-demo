/**
 * Короткие ссылки со счётчиком: /r/<код> → нужная страница с меткой utm (по образцу сайта Дарьи, 15.12.2026).
 *
 * Зачем: Instagram, Viber, Telegram часто срезают «откуда пришёл» — переход выглядит прямым заходом.
 * Короткая ссылка сама считает клик в базе ДО перехода, поэтому цифра не зависит от Google Analytics.
 * Ставить в: профиль Google (кнопки «Сайт» и «Забронировать»), Instagram, Booking/hutshub (поле «сайт»),
 * QR-коды в домиках и на столах, сообщения гостям, письма.
 *
 * Таблицы (база D1, привязка DB) создаются сами:
 *   ssylki(kod, adres, istochnik, kanal, opisanie)   — ссылки заводит Claude в админке или одной командой SQL;
 *   kliki(kod, kogda, strana)                        — каждый переход человека (роботы не пишутся).
 * POST /r/<код> — «тихий» клик: ссылка на странице осталась прямой, а нажатие засчитали (navigator.sendBeacon).
 * Нужен файл functions/api/_robot.js из папки «2 Счётчик посетителей».
 */
import { eto_robot, eto_robot_signal } from "../api/_robot.js";

// Куда ещё, кроме своего сайта, разрешено вести (защита от подмены адреса в базе)
const CHUZHIE = ["www.instagram.com", "www.booking.com", "maps.app.goo.gl", "g.page", "t.me", "wa.me"];

async function gotovo(env) {
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS ssylki (kod TEXT PRIMARY KEY, adres TEXT NOT NULL, istochnik TEXT, kanal TEXT, opisanie TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS kliki (id INTEGER PRIMARY KEY AUTOINCREMENT, kod TEXT, kogda TEXT, strana TEXT)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS kliki_kod ON kliki (kod, kogda)"),
  ]);
}

async function ssylka(env, kod) {
  if (!kod || !env.DB) return null;
  try { await gotovo(env); return await env.DB.prepare("SELECT * FROM ssylki WHERE kod = ?1").bind(kod).first(); }
  catch (e) { return null; }
}

async function zapisat(env, kod, request) {
  try {
    await env.DB.prepare("INSERT INTO kliki (kod, kogda, strana) VALUES (?1, datetime('now'), ?2)")
      .bind(kod, request.headers.get("CF-IPCountry") || "").run();
  } catch (e) { /* клик не записался — переход всё равно работает */ }
}

export async function onRequestGet({ request, env, params }) {
  const kod = String(params.kod || "").toLowerCase().slice(0, 40);
  const svoy = new URL(request.url).origin;
  const domoy = new URL("/", request.url);
  const s = await ssylka(env, kod);
  if (!s) return Response.redirect(domoy.toString(), 302);
  if (!eto_robot(request)) await zapisat(env, kod, request);
  let kuda;
  try { kuda = new URL(s.adres, request.url); } catch (e) { kuda = domoy; }
  const mozhno = kuda.origin === svoy || (kuda.protocol === "https:" && CHUZHIE.includes(kuda.hostname));
  if (!mozhno) kuda = domoy;
  if (kuda.origin === svoy) {
    // метки — только на свои страницы: по ним сайт и Google Analytics видят источник
    kuda.searchParams.set("utm_source", s.istochnik || "link");
    kuda.searchParams.set("utm_medium", s.kanal || "short");
    kuda.searchParams.set("utm_campaign", kod);
  }
  return Response.redirect(kuda.toString(), 302);
}

export async function onRequestPost({ request, env, params }) {
  const kod = String(params.kod || "").toLowerCase().slice(0, 40);
  if (!eto_robot_signal(request) && (await ssylka(env, kod))) await zapisat(env, kod, request);
  return new Response(null, { status: 204 });
}
