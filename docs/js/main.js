import { initCart, renderCart } from "./cart.js";
import { initCatalog, renderCatalog, renderSpecial } from "./catalog.js";
import { initFields } from "./fields.js";
import { initGallery, renderGallery, renderPhotos } from "./gallery.js";
import { hydrateIcons } from "./icons.js";
import { followScroll, watch } from "./motion.js";
import { initNav } from "./nav.js";
import { initOrders } from "./order.js";
import { renderAbout, renderContacts, renderReviews, wireWhatsApp } from "./sections.js";
import { loadSite } from "./store.js";
import { initViewer } from "./viewer.js";
import { initVision } from "./vision.js";

hydrateIcons(document);
initNav();
initFields();
initCatalog();
initOrders();
initCart();
initGallery();
initViewer();
followScroll();
initVision();
watch();

loadSite(() => {
  [renderSpecial, renderCatalog, renderCart, renderGallery, renderPhotos, renderAbout, renderReviews, renderContacts, wireWhatsApp].forEach(f => f());
  watch();
});
