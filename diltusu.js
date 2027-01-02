// Sağ üstteki TR / EN tuşu: cam topuz kayar, üstündeki yazı dönerek diğerine dönüşür; aynı anda bütün panel
// yerinde yeni dile geçer, eski ve yeni yazılar yumuşakça birbirine karışır. Sayfa yeniden yüklenmez.
import { h } from "./arac.js";
import { EN, dilSec, dilUygula } from "./dil.js";

export function dilTusuKur(tus, ciz) {
  const yaz = () => {
    tus.classList.toggle("en", EN);
    tus.setAttribute("aria-checked", String(EN));
    // Tuş, geçilecek dilde konuşur ki o dili bilen anlasın.
    for (const a of ["title", "aria-label"]) tus.setAttribute(a, EN ? "Türkçeye geç" : "Switch to English");
  };
  tus.append(h("span", { "aria-hidden": "true" }, "TR"), h("span", { "aria-hidden": "true" }, "EN"), h("i", { "aria-hidden": "true" }, h("b", "TR"), h("b", "EN")));
  yaz();
  const gec = async (d) => {
    const yer = document.getElementById("ana").scrollTop;
    const iskelet = () => document.querySelectorAll("#icerik .iskelet").length, once = iskelet();
    dilUygula(d); yaz();
    await ciz();
    // Kepler sayfaları önce boş kutular çizer; yeni görüntü dolmuş hâliyle alınsın.
    for (const son = Date.now() + 700; Date.now() < son && iskelet() > once; ) await new Promise((r) => setTimeout(r, 20));
    document.getElementById("ana").scrollTop = yer;
  };
  let suren = false;
  tus.addEventListener("click", async () => {
    if (suren) return;
    suren = true;
    const d = EN ? "tr" : "en";
    try {
      if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        document.documentElement.classList.add("dilGecis");
        await document.startViewTransition(() => gec(d)).finished;
      } else await gec(d);
      await dilSec(d);
    } finally { document.documentElement.classList.remove("dilGecis"); suren = false; }
  });
  // Başka sekmedeki panelde değişince burası da uyar.
  addEventListener("storage", (e) => { if (e.key === "dil" && (e.newValue === "en") !== EN) gec(e.newValue); });
}
