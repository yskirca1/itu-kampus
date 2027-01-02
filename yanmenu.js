// Sol menü: ikon şeridi olarak durur, üzerine gelince açılır; raptiyeyle sabitlenir, sabitken kenarından genişletilir.
import { cv, dilDegisince } from "./dil.js";
import { h, ikon } from "./arac.js";

const EN = { az: 180, cok: 360, ilk: 224 };
const dar = matchMedia("(max-width: 760px)"); // telefonda menü alttadır, açılmaz
let sabit = false, en = EN.ilk, uzerinde = false, sayac;

const sinirla = (n) => Math.min(EN.cok, Math.max(EN.az, Math.round(n) || EN.ilk));
// Çekmece açıkken fare menünün dışındadır ama menü açık kalmalıdır.
let ac = () => {};
export const menuyuTut = (acik) => ac(acik, acik ? 0 : 220);
// Kepler okunamayınca: menü açılır, alttaki Kepler bağlantısı birkaç saniye yanıp söner.
let gosterme;
export function kepleriGoster() {
  const yan = document.getElementById("yan");
  document.body.classList.remove("keplerGoster");
  void yan.offsetWidth; // art arda basılınca yanıp sönme baştan başlasın
  document.body.classList.add("keplerGoster");
  ac(true, 0);
  clearTimeout(gosterme);
  gosterme = setTimeout(() => { document.body.classList.remove("keplerGoster"); if (!yan.matches(":hover")) ac(false, 0); }, 6000);
}
// Giriş yapılıp panele dönülünce kendiliğinden yeniden denenir.
export function keplerUyarisi(yazi, tekrar) {
  const kutu = h("div.keplerUyari", { role: "status" }, h("p", yazi), h("div.dugmeler",
    h("button.ikincil", { type: "button", onclick: () => { kepleriGoster(); addEventListener("focus", () => kutu.isConnected && tekrar(), { once: true }); } }, ikon("kilit"), cv("Kepler'e bağlı olduğundan emin ol")),
    h("button.ikincil", { type: "button", onclick: tekrar }, cv("Tekrar dene"))));
  return kutu;
}
const kaydet = () => chrome.storage.local.set({ yanMenu: { sabit, en } });

export async function yanMenuKur() {
  const yan = document.getElementById("yan"), govde = document.body;
  const raptiye = h("button", { id: "raptiye", type: "button", onclick: () => { sabit = !sabit; kaydet(); uygula(); } }, ikon("igne"));
  const tutamac = h("div", { id: "tutamac", role: "separator", tabindex: "0", "aria-orientation": "vertical", "aria-valuemin": String(EN.az) });
  yan.prepend(raptiye);
  govde.append(tutamac);
  function uygula() {
    for (const [a, y] of [["aria-label", cv("Menü genişliği")], ["title", cv("Sürükleyerek genişliği ayarla")]]) tutamac.setAttribute(a, y);
    govde.classList.toggle("sabit", sabit && !dar.matches);
    govde.classList.toggle("dar", dar.matches || (!sabit && !uzerinde));
    govde.style.setProperty("--yanEn", `${en}px`);
    raptiye.setAttribute("aria-pressed", String(sabit));
    raptiye.title = sabit ? cv("Menüyü serbest bırak") : cv("Menüyü açık sabitle");
    raptiye.setAttribute("aria-label", raptiye.title);
    tutamac.setAttribute("aria-valuenow", String(en));
  }
  ac = (acik, gecikme) => { clearTimeout(sayac); sayac = setTimeout(() => { uzerinde = acik; uygula(); }, gecikme); };
  yan.addEventListener("pointerenter", (e) => e.pointerType !== "touch" && ac(true, 90));
  yan.addEventListener("pointerleave", () => ac(false, 220));
  yan.addEventListener("focusin", (e) => e.target.matches(":focus-visible") && ac(true, 0));
  yan.addEventListener("focusout", (e) => !yan.contains(e.relatedTarget) && !yan.matches(":hover") && ac(false, 0));
  const genislet = (n) => { en = sinirla(n); uygula(); };
  tutamac.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    tutamac.setPointerCapture(e.pointerId);
    const surukle = (h_) => genislet(h_.clientX);
    const birak = () => { tutamac.removeEventListener("pointermove", surukle); kaydet(); };
    tutamac.addEventListener("pointermove", surukle);
    tutamac.addEventListener("lostpointercapture", birak, { once: true });
  });
  tutamac.addEventListener("dblclick", () => { genislet(EN.ilk); kaydet(); });
  tutamac.addEventListener("keydown", (e) => { const yon = { ArrowLeft: -16, ArrowRight: 16 }[e.key]; if (yon) { e.preventDefault(); genislet(en + yon); kaydet(); } });
  dar.addEventListener("change", uygula);
  dilDegisince(uygula);
  uygula();
  const { yanMenu } = await chrome.storage.local.get("yanMenu");
  sabit = !!yanMenu?.sabit;
  en = sinirla(yanMenu?.en);
  uygula();
}
