// Safari'de eklentiye bildirim ve offscreen yok, Kepler'in çerezi de eklentinin isteğine eklenmiyor.
import { cv, dilde } from "./dil.js";
export const SAFARI = location.protocol === "safari-web-extension:";
export const FIREFOX = location.protocol === "moz-extension:";
// Safari'de Kepler açık bir Kepler sekmesinden okunur: giriş yapılmış olsa da sekme kapalıysa okunamaz.
export let KEPLER_GIRIS;
dilde(() => { KEPLER_GIRIS = SAFARI ? cv("Kepler'i aç") : cv("Kepler'e giriş yap"); });

// Safari eklenti sayfasındaki target="_blank" bağlantıyı panelin yerine açıyor; yeni sekmeyi orada panel kendisi açar.
export const sekmeAc = (url) => (SAFARI ? chrome.tabs.create({ url, active: true }) : window.open(url, "_blank", "noreferrer"));
export function baglantilariTut(belge) {
  if (!SAFARI) return;
  belge.addEventListener("click", (e) => {
    const a = e.target.closest?.('a[target="_blank"], a[href^="http"]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || !/^https?:/.test(a.href)) return;
    e.preventDefault();
    sekmeAc(a.href);
  });
}
