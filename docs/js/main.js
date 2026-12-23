import { initBuilder, renderBuilder, startFrom } from "./builder.js";
import { initCart, renderCart, toast } from "./cart.js";
import { initCatalog, renderCatalog, renderSpecial } from "./catalog.js";
import { initFields } from "./fields.js";
import { initGallery, renderGallery } from "./gallery.js";
import { hydrateIcons } from "./icons.js";
import { followScroll, watch } from "./motion.js";
import { initNav } from "./nav.js";
import { initOrders } from "./order.js";
import { renderAbout, renderContacts, renderReviews, wireWhatsApp } from "./sections.js";
import { loadSite } from "./store.js";

hydrateIcons(document);
initNav();
initFields();
initCatalog(startFrom);
initBuilder(toast);
initOrders();
initCart();
initGallery();
followScroll();
watch();

loadSite(() => {
  [renderSpecial, renderCatalog, renderBuilder, renderCart, renderGallery, renderAbout, renderReviews, renderContacts, wireWhatsApp].forEach(f => f());
  watch();
});
