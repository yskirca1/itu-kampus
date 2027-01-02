// Sağ üstteki TR / EN tuşu: cam topuz kayar, üstündeki yazı dönerek diğerine dönüşür; kayma bitince panel yeni dilde açılır.
import { h } from "./arac.js";
import { EN, dilSec } from "./dil.js";

const KAYMA = 460; // panel.css'teki geçişle aynı
export function dilTusuKur(tus) {
  let en = EN, mesgul = false;
  const ciz = () => {
    tus.classList.toggle("en", en);
    tus.setAttribute("aria-checked", String(en));
    // Tuş, geçilecek dilde konuşur ki o dili bilen anlasın.
    for (const a of ["title", "aria-label"]) tus.setAttribute(a, en ? "Türkçeye geç" : "Switch to English");
  };
  tus.append(h("span", { "aria-hidden": "true" }, "TR"), h("span", { "aria-hidden": "true" }, "EN"), h("i", { "aria-hidden": "true" }, h("b", "TR"), h("b", "EN")));
  ciz();
  tus.addEventListener("click", async () => {
    if (mesgul) return;
    mesgul = true;
    en = !en;
    ciz();
    await Promise.all([dilSec(en ? "en" : "tr"), new Promise((r) => setTimeout(r, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : KAYMA))]);
    location.reload();
  });
}
