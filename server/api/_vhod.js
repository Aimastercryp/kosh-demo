/**
 * Вход в админку (упрощённо для сайта Миши). Своя страница входа ставит cookie adm = значение секрета ADMIN_TOKEN
 * (HttpOnly, Secure, SameSite=Strict, 30 дней) — см. раздел «Админка» документа. Секрет вводит Миша:
 *   npx wrangler pages secret put ADMIN_TOKEN
 */
export async function ktoVoshel(request, env) {
  const c = request.headers.get("Cookie") || "";
  const m = c.match(/(?:^|;\s*)adm=([^;]+)/);
  if (!m || !env.ADMIN_TOKEN) return false;
  const a = new TextEncoder().encode(m[1]), b = new TextEncoder().encode(env.ADMIN_TOKEN);
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a[i] ^ b[i];   // сравнение без утечки по времени
  return r === 0;
}
