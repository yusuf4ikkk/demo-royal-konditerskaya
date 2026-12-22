import { waLink } from "./core.js";

/** null: сервер не подключён; "": сайт отдаёт сам Django; иначе адрес сервера. */
export const API = window.ROYAL_API ?? null;

/** Содержимое сайта, общее для всех разделов. */
export const store = { data: null };
export const wa = text => waLink(store.data?.contacts.whatsapp, text);

const load = async url => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
};

/** Сначала быстрая сохранённая копия, затем свежие данные с сервера, если они отличаются. */
export async function loadSite(render) {
  let shown = "";
  const show = data => {
    const text = JSON.stringify(data);
    if (text === shown) return;
    shown = text;
    store.data = data;
    render();
  };
  const live = API === null ? null : load(`${API}/api/site`);
  live?.catch(() => {});
  if (API !== "") {
    try { show(await load("data.json")); } catch (e) { console.warn("Нет сохранённой копии", e); }
  }
  if (live) {
    try { show(await live); } catch (e) {
      console.warn("Сервер не ответил, показываем сохранённую копию", e);
      if (!shown) show(await load("data.json"));
    }
  }
}
