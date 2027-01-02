// Sol menünün kişisel düzeni: sürükleyerek sıralama, sağ tıkla gizleme. Gizlenenler altta, kapalı gelen bir çekmecede durur.
// Kayıt (depoda "menuDuzen"): { sira: [bölüm], gizli: [bölüm] }. Sonradan eklenen bölümler kendi yerinde görünür.
import { cv } from "./dil.js";
import { h, ikon, tost } from "./arac.js";
import { menuAc } from "./sagtik.js";
import { menuyuTut } from "./yanmenu.js";

const ESIK = 6; // piksel; daha az oynayan basış tıklamadır
const dar = matchMedia("(max-width: 760px)");
let duzen = {}, tum = [], gizliAcik = false, yenidenCiz = () => {};

export function menuBol(bolumler, kayit) {
  const kimlik = bolumler.map(([id]) => id), sira = (kayit?.sira ?? []).filter((x) => kimlik.includes(x));
  // Kayıtta olmayan bölüm, varsayılan sırada kendinden önce gelenin ardına girer.
  kimlik.forEach((id, i) => { if (!sira.includes(id)) sira.splice(i ? sira.indexOf(kimlik[i - 1]) + 1 : 0, 0, id); });
  const gizli = (kayit?.gizli ?? []).filter((x) => kimlik.includes(x)), al = (id) => bolumler.find((b) => b[0] === id);
  return { acik: sira.filter((x) => !gizli.includes(x)).map(al), gizli: sira.filter((x) => gizli.includes(x)).map(al) };
}
const kimlikler = (l) => l.map(([id]) => id);
function kaydet(yeni, odak) {
  duzen = yeni;
  chrome.storage.local.set({ menuDuzen: duzen });
  yenidenCiz(duzen);
  if (odak) document.querySelector(`#menu a[href="#${odak}"]`)?.focus({ preventScroll: true });
}
const ozelMi = () => (duzen.sira?.length ?? 0) + (duzen.gizli?.length ?? 0) > 0;
export const menuSifirla = () => kaydet({});
function sirala(acik, odak) { const { gizli } = menuBol(tum, duzen); kaydet({ sira: [...acik, ...kimlikler(gizli)], gizli: kimlikler(gizli) }, odak); }
function tasi(id, yon) {
  const l = kimlikler(menuBol(tum, duzen).acik), i = l.indexOf(id), j = i + yon;
  if (i < 0 || j < 0 || j >= l.length) return;
  [l[i], l[j]] = [l[j], l[i]];
  sirala(l, id);
}
function gizle(id, evet) {
  const eski = duzen, b = menuBol(tum, duzen), gizli = kimlikler(b.gizli).filter((x) => x !== id);
  kaydet({ sira: kimlikler([...b.acik, ...b.gizli]), gizli: evet ? [...gizli, id] : gizli });
  if (!evet) return;
  tost(cv`${tum.find((x) => x[0] === id)[1]} gizlendi. Menünün altındaki Gizlenenler'de.`);
  document.getElementById("tost").append(h("button", { type: "button", onclick: () => { kaydet(eski); document.getElementById("tost").className = ""; } }, cv("Geri al")));
}

// bag: bir bölümün bağlantısını çizen işlev.
export function menuIcerigi(bolumler, kayit, bag, simdiki) {
  tum = bolumler; duzen = kayit ?? {};
  const { acik, gizli } = menuBol(bolumler, duzen), isaretli = (b, s) => { const a = bag(b); a.draggable = false; a.classList.add(s); return a; };
  if (!gizli.length) gizliAcik = false;
  return [...acik.map((b) => isaretli(b, "sirali")), ...(gizli.length ? [
    h(`button.gizliDugme${gizli.some(([id]) => id === simdiki) ? ".icinde" : ""}`, { type: "button", "aria-expanded": String(gizliAcik), title: cv("Gizlenenler"), onclick: () => { gizliAcik = !gizliAcik; yenidenCiz(duzen); document.querySelector("#menu .gizliDugme")?.focus({ preventScroll: true }); } },
      ikon("asagi"), h("span", cv("Gizlenenler")), h("em", String(gizli.length))),
    ...(gizliAcik ? gizli.map((b) => isaretli(b, "gizliOge")) : [])] : [])];
}

export function menuDuzenKur(ciz) {
  yenidenCiz = ciz;
  const menu = document.getElementById("menu"), azHareket = matchMedia("(prefers-reduced-motion: reduce)");
  let a = null, y0 = 0, ust = 0, suren = false, yut = false;
  const sirali = (e) => (e?.classList.contains("sirali") ? e : null);
  const yerDegis = (diger, once) => {
    const eski = diger.offsetTop;
    if (once) menu.insertBefore(a, diger); else menu.insertBefore(diger, a);
    if (!azHareket.matches) diger.animate([{ transform: `translateY(${eski - diger.offsetTop}px)` }, { transform: "none" }], { duration: 140, easing: "ease-out" });
  };
  const oynat = (e) => {
    if (!a) return;
    if (!suren) {
      if (Math.abs(e.clientY - y0) < ESIK) return;
      suren = true; a.setPointerCapture(e.pointerId); a.classList.add("suruklenen"); document.body.classList.add("menuSurukle"); menuyuTut(true);
    }
    const orta = () => ust + e.clientY - y0 + a.offsetHeight / 2;
    for (let n; (n = sirali(a.nextElementSibling)) && orta() > n.offsetTop + n.offsetHeight / 2;) yerDegis(n, false);
    for (let n; (n = sirali(a.previousElementSibling)) && orta() < n.offsetTop + n.offsetHeight / 2;) yerDegis(n, true);
    a.style.transform = `translateY(${ust + e.clientY - y0 - a.offsetTop}px)`;
  };
  const birak = (e) => {
    if (!a) return;
    const el = a, bitti = suren;
    a = null; suren = false;
    if (!bitti) return;
    el.classList.remove("suruklenen"); el.style.transform = ""; document.body.classList.remove("menuSurukle");
    yut = true; setTimeout(() => (yut = false)); // bırakınca gelen tıklama sayfa açmasın
    if (!document.getElementById("yan").matches(":hover")) menuyuTut(false);
    if (e.type === "pointerup") sirala([...menu.querySelectorAll(".sirali")].map((x) => x.getAttribute("href").slice(1))); else yenidenCiz(duzen);
  };
  // Telefon düzeninde menü alttadır ve parmakla kayar; orada sıralama basılı tutunca açılan menüden yapılır.
  menu.addEventListener("pointerdown", (e) => { const x = sirali(e.target.closest("a")); if (x && e.button === 0 && e.pointerType !== "touch" && !dar.matches) { a = x; y0 = e.clientY; ust = x.offsetTop; } });
  addEventListener("pointermove", oynat); addEventListener("pointerup", birak); addEventListener("pointercancel", birak);
  menu.addEventListener("click", (e) => { if (yut) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  menu.addEventListener("contextmenu", (e) => {
    const x = e.target.closest("a");
    if (!x) return;
    e.preventDefault(); e.stopPropagation();
    const id = x.getAttribute("href").slice(1), l = kimlikler(menuBol(tum, duzen).acik), i = l.indexOf(id), k = x.getBoundingClientRect();
    menuAc(e.clientX || k.left + 40, e.clientY || k.top + 20, [
      ...(i < 0 ? [{ ad: cv("Menüde göster"), simge: "arti", is: () => gizle(id, false) }] : [
        i > 0 && { ad: cv("Öne taşı"), simge: "yukari", is: () => tasi(id, -1) }, i < l.length - 1 && { ad: cv("Geriye taşı"), simge: "asagi", is: () => tasi(id, 1) },
        l.length > 1 && { ad: cv("Menüden gizle"), simge: "kapat", is: () => gizle(id, true) }]),
      ...(ozelMi() ? ["-", { ad: cv("Varsayılan sıraya dön"), simge: "yenile", is: menuSifirla }] : [])], x);
  });
  menu.addEventListener("keydown", (e) => { const yon = e.altKey && { ArrowUp: -1, ArrowDown: 1 }[e.key], x = yon && sirali(e.target.closest("a")); if (x) { e.preventDefault(); e.stopPropagation(); tasi(x.getAttribute("href").slice(1), yon); } });
}
