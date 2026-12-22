// Подтверждение удаления, предпросмотр и уменьшение фото прямо в телефоне
document.addEventListener("submit", e => {
  const q = e.target.dataset.confirm;
  if (q && !confirm(q)) return e.preventDefault();
  const b = e.target.querySelector(".save .btn");
  if (b) setTimeout(() => { b.disabled = true; b.textContent = "Сохраняю…"; });
});
addEventListener("pageshow", e => { if (e.persisted) location.reload(); });

async function shrink(file, side = 1600) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    const k = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(im.naturalWidth * k);
    c.height = Math.round(im.naturalHeight * k);
    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, "image/jpeg", .88));
    return new File([blob], "photo.jpg", { type: "image/jpeg" });
  } finally { URL.revokeObjectURL(url); }
}
document.querySelectorAll(".pic input").forEach(input => {
  const box = input.closest(".pic"), label = box.querySelector("span");
  let busy = false;
  input.addEventListener("change", async () => {
    const file = input.files[0];
    if (!file || busy) return;
    busy = true; label.textContent = "Готовлю фото…";
    try {
      const small = await shrink(file), dt = new DataTransfer();
      dt.items.add(small); input.files = dt.files;
      box.querySelector("img").src = URL.createObjectURL(small);
      label.textContent = "Выбрать другое";
    } catch { label.textContent = "Фото выбрано, нажмите «Сохранить»"; }
    busy = false;
  });
});
