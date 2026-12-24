export const $ = (s, root = document) => root.querySelector(s);
export const $$ = (s, root = document) => [...root.querySelectorAll(s)];

const calm = matchMedia("(prefers-reduced-motion: reduce)");
/** Без движения: так настроен телефон или включена версия для слабовидящих. */
export const isCalm = () => calm.matches || "vision" in document.documentElement.dataset;

/** Меняет DOM с плавным переходом, а где браузер так не умеет, просто меняет. */
export async function transition(change, name) {
  if (!document.startViewTransition || isCalm()) return change();
  const root = document.documentElement;
  root.dataset.vt = name;
  const vt = document.startViewTransition(change);
  vt.ready.catch(() => {}); // переход прерван следующим: DOM уже обновлён, это не ошибка
  await vt.finished.catch(() => {});
  if (root.dataset.vt === name) delete root.dataset.vt;
}

/** Память браузера. В приватном режиме её может не быть, сайт работает и без неё. */
export const remember = (key, value) => { try { localStorage.setItem(`pir:${key}`, JSON.stringify(value)); } catch { /* нет доступа */ } };
export const recall = (key, fallback) => { try { return JSON.parse(localStorage.getItem(`pir:${key}`)) ?? fallback; } catch { return fallback; } };
