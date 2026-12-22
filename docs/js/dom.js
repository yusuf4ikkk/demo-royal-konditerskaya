export const $ = (s, root = document) => root.querySelector(s);
export const $$ = (s, root = document) => [...root.querySelectorAll(s)];

const calm = matchMedia("(prefers-reduced-motion: reduce)");
export const isCalm = () => calm.matches;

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
