// Bölümlerin alt ekranları. Fareyle sol menüdeki bölümün üstüne gelince yana çekmece açılır;
// dokunmatik ve dar ekranda üzerine gelmek olmadığından aynı liste sayfanın üstünde sekme olarak durur.
import { cv, dilde, dilDegisince } from "./dil.js";
import { h, ikon } from "./arac.js";
import { menuyuTut } from "./yanmenu.js";

export let ALT;
// Dönem bitince haftalık program gösterilmez: ilk ekran sınavların takvimi olur, ayrı "Finaller" sekmesine gerek kalmaz.
let bitti = false;
const takvimKur = () => { ALT.takvim = [...(bitti ? [["", cv("Sınavlar"), "mezun"]] : [["", cv("Ders programı"), "takvim"], ["finaller", cv("Finaller"), "odev"]]), ["taslak", cv("Program taslağı"), "yaz"], ["akademik", cv("Akademik takvim"), "saat"]]; };
export const donemSekmesi = (b) => { if (b !== bitti) { bitti = b; takvimKur(); } };
dilde(() => { ALT = {
  dersler: [["", cv("Derslerin"), "ders"], ["mesajlar", cv("Mesaj panoları"), "mesaj"]],
  mezuniyet: [["", cv("Kalan dersler"), "mezun"], ["alinan", cv("Aldığın dersler"), "liste"], ["durum", cv("Akademik durum"), "not"], ["staj", cv("Staj"), "canta"]],
}; takvimKur(); });
const adres = (bolum, yol) => `#${bolum}${yol && `/${yol}`}`;
export const altEkran = (bolum, yol) => ALT[bolum]?.find(([y]) => y === yol) ?? ALT[bolum]?.[0];
export const altSekmeler = (bolum, yol) => h("nav.sekmeler.altSekmeler", { "aria-label": cv("Alt ekranlar") },
  ALT[bolum].map((e) => h("a", { href: adres(bolum, e[0]), "aria-current": e === altEkran(bolum, yol) ? "page" : null }, e[1])));

const fareli = matchMedia("(hover: hover) and (min-width: 761px)");

export function cekmeceKur() {
  const yan = document.getElementById("yan"), menu = document.getElementById("menu");
  const ic = h("div.cekmeceIc"), kutu = h("nav.cekmece", { id: "cekmece", hidden: true, "aria-label": cv("Alt ekranlar") }, ic);
  dilDegisince(() => kutu.setAttribute("aria-label", cv("Alt ekranlar")));
  document.body.append(kutu);
  let acik = "", sayac;
  const bag = (bolum) => menu.querySelector(`a[href="#${bolum}"]`);
  const yerlestir = () => {
    const a = acik && bag(acik);
    if (!a) return;
    kutu.style.left = `${yan.getBoundingClientRect().right}px`;
    kutu.style.top = `${Math.max(8, Math.min(a.getBoundingClientRect().top - 8, innerHeight - kutu.offsetHeight - 8))}px`;
  };
  const kapat = () => {
    clearTimeout(sayac);
    if (!acik) return;
    bag(acik)?.setAttribute("aria-expanded", "false");
    acik = ""; kutu.hidden = true;
  };
  const doldur = (bolum) => {
    const [simdiBolum, simdiYol = ""] = location.hash.slice(1).split("/"), secili = simdiBolum === bolum ? altEkran(bolum, simdiYol) : null;
    ic.replaceChildren(h("b", bag(bolum)?.querySelector("span")?.textContent ?? ""),
      ...ALT[bolum].map((e) => h("a", { href: adres(bolum, e[0]), "aria-current": e === secili ? "page" : null }, ikon(e[2]), h("span", e[1]))));
    bag(bolum)?.setAttribute("aria-expanded", "true");
  };
  const ac = (bolum) => {
    clearTimeout(sayac);
    if (acik === bolum) return;
    kapat();
    if (!ALT[bolum] || !fareli.matches) return;
    acik = bolum;
    doldur(bolum);
    kutu.hidden = false;
    yerlestir();
  };
  const sonra = (is, ms) => { clearTimeout(sayac); sayac = setTimeout(is, ms); };
  const bolumu = (e) => e.target.closest?.("#menu a")?.getAttribute("href").slice(1);

  // Çekmeceye çapraz giderken altındaki bölüme değmek onu hemen değiştirmesin diye açıkken biraz beklenir.
  menu.addEventListener("pointerover", (e) => { const b = bolumu(e); if (b && e.pointerType !== "touch") sonra(() => ac(b), acik ? 180 : 110); });
  yan.addEventListener("pointerover", (e) => { if (!e.target.closest("#menu")) sonra(kapat, 220); });
  yan.addEventListener("pointerleave", () => sonra(kapat, 220));
  kutu.addEventListener("pointerenter", () => { clearTimeout(sayac); menuyuTut(true); });
  kutu.addEventListener("pointerleave", () => { sonra(kapat, 220); menuyuTut(false); });
  kutu.addEventListener("click", (e) => { if (e.target.closest("a")) { kapat(); menuyuTut(false); } });
  // İçinde olunan bölüme yeniden basınca sıradaki alt ekran açılır; sondan sonra başa döner.
  let odakla = "";
  menu.addEventListener("click", (e) => {
    const bolum = bolumu(e), [simdiBolum, simdiYol = ""] = location.hash.slice(1).split("/");
    if (!ALT[bolum] || simdiBolum !== bolum || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const l = ALT[bolum], sira = l.indexOf(altEkran(bolum, simdiYol));
    if (e.detail === 0) odakla = bolum; // klavyeyle basıldı: menü yeniden çizilince odak kaybolmasın
    location.hash = adres(bolum, l[(sira + 1) % l.length][0]);
  });
  addEventListener("hashchange", () => {
    if (odakla) { bag(odakla)?.focus({ focusVisible: true }); odakla = ""; }
    if (acik) doldur(acik);
  });
  // Klavye: bölüme gelince açılır, sağ ok çekmeceye geçer, sol ok ve Esc geri döner.
  const disari = (e) => { if (!yan.contains(e.relatedTarget) && !kutu.contains(e.relatedTarget) && !yan.matches(":hover") && !kutu.matches(":hover")) { kapat(); menuyuTut(false); } };
  menu.addEventListener("focusin", (e) => e.target.matches(":focus-visible") && ac(bolumu(e)));
  yan.addEventListener("focusout", disari);
  kutu.addEventListener("focusin", () => menuyuTut(true));
  kutu.addEventListener("focusout", disari);
  const tus = (e) => {
    const baglar = [...ic.querySelectorAll("a")], i = baglar.indexOf(document.activeElement);
    if (e.key === "Escape" && acik) { const b = bag(acik); if (i >= 0) b?.focus(); kapat(); }
    else if (e.key === "ArrowRight" && i < 0 && acik && bolumu(e) === acik) { e.preventDefault(); baglar[0]?.focus(); }
    else if (e.key === "ArrowLeft" && i >= 0) { e.preventDefault(); bag(acik)?.focus(); }
    else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && i >= 0) { e.preventDefault(); baglar[(i + (e.key === "ArrowDown" ? 1 : -1) + baglar.length) % baglar.length].focus(); }
  };
  yan.addEventListener("keydown", tus); kutu.addEventListener("keydown", tus);
  new ResizeObserver(yerlestir).observe(yan); // menü genişleyince çekmece kenarına taşınır
  fareli.addEventListener("change", kapat);
}
