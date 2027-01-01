// Sol menü: ikon şeridi olarak durur, üzerine gelince açılır; raptiyeyle sabitlenir, sabitken kenarından genişletilir.
import { h, ikon } from "./arac.js";

const EN = { az: 180, cok: 360, ilk: 224 };
const dar = matchMedia("(max-width: 760px)"); // telefonda menü alttadır, açılmaz
let sabit = false, en = EN.ilk, uzerinde = false, sayac;

const sinirla = (n) => Math.min(EN.cok, Math.max(EN.az, Math.round(n) || EN.ilk));
// Çekmece açıkken fare menünün dışındadır ama menü açık kalmalıdır.
let ac = () => {};
export const menuyuTut = (acik) => ac(acik, acik ? 0 : 220);
const kaydet = () => chrome.storage.local.set({ yanMenu: { sabit, en } });

export async function yanMenuKur() {
  const yan = document.getElementById("yan"), govde = document.body;
  const raptiye = h("button", { id: "raptiye", type: "button", onclick: () => { sabit = !sabit; kaydet(); uygula(); } }, ikon("igne"));
  const tutamac = h("div", { id: "tutamac", role: "separator", tabindex: "0", "aria-orientation": "vertical", "aria-label": "Menü genişliği", title: "Sürükleyerek genişliği ayarla" });
  yan.prepend(raptiye);
  govde.append(tutamac);
  function uygula() {
    govde.classList.toggle("sabit", sabit && !dar.matches);
    govde.classList.toggle("dar", dar.matches || (!sabit && !uzerinde));
    govde.style.setProperty("--yanEn", `${en}px`);
    raptiye.setAttribute("aria-pressed", String(sabit));
    raptiye.title = sabit ? "Menüyü serbest bırak" : "Menüyü açık sabitle";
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
  uygula();
  const { yanMenu } = await chrome.storage.local.get("yanMenu");
  sabit = !!yanMenu?.sabit;
  en = sinirla(yanMenu?.en);
  uygula();
}
