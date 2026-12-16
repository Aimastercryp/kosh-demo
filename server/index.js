/**
 * Приложение сайта «Кодацький Кош» на Cloudflare (Worker + файлы сайта из папки dist).
 * Файлы сайта отдаются сами, без запуска этой программы. Программа работает только на адресах
 * из run_worker_first в wrangler.toml: /api/*, /r/*, /indexnow-*.
 *   /api/book        — заявка с формы → база, Telegram, почта
 *   /api/baza        — админка (заявки, короткие ссылки)
 *   /api/posetiteli  — счётчик посетителей (после входа в админку)
 *   /api/seen        — отметки счётчика со страниц
 *   /r/<код>         — короткие ссылки со счётчиком
 *   /indexnow-*      — отправка страниц в поиск (+ ежедневный запуск по расписанию)
 * Обработчики написаны в формате Cloudflare Pages Functions (onRequestGet/onRequestPost) — как в присланных программах.
 */
import * as book from "./api/book.js";
import * as baza from "./api/baza.js";
import * as posetiteli from "./api/posetiteli.js";
import * as seen from "./api/seen.js";
import * as korotkie from "./r/[kod].js";
import { indexnowFetch, indexnowScheduled } from "./indexnow.js";

const MARSHRUTY = [
  [/^\/api\/book\/?$/, book],
  [/^\/api\/baza\/?$/, baza],
  [/^\/api\/posetiteli\/?$/, posetiteli],
  [/^\/api\/seen\/?$/, seen],
  [/^\/r\/([^/]+)\/?$/, korotkie, "kod"],
];

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/indexnow-")) return indexnowFetch(request, env);
    for (const [re, mod, imya] of MARSHRUTY) {
      const m = url.pathname.match(re);
      if (!m) continue;
      const params = imya ? { [imya]: decodeURIComponent(m[1]) } : {};
      const metod = request.method === "HEAD" ? "Get" : request.method.charAt(0) + request.method.slice(1).toLowerCase();
      const h = mod["onRequest" + metod] || mod.onRequest;
      if (!h) return new Response("Method Not Allowed", { status: 405 });
      try {
        return await h({ request, env, params, waitUntil: (p) => ctx.waitUntil(p), next: () => env.ASSETS.fetch(request) });
      } catch (e) {
        console.log("ошибка " + url.pathname + ": " + (e && e.stack || e));
        return new Response("Помилка сервера", { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
      }
    }
    return env.ASSETS.fetch(request);
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(indexnowScheduled(env));
  },
};
