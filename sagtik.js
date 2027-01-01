// Sağ tık menüsü. ogeler: { ad, simge, is, alt: [ogeler], tehlike } ya da "-" (ayraç). alt varsa menü yerinde o listeye geçer.
import { h, ikon } from "./arac.js";

let acik = null;
export const menuKapat = () => acik?.();

export function menuAc(x, y, ogeler, kaynak) {
  menuKapat();
  const menu = h("div.sagtik", { role: "menu" });
  const kapat = (odak) => {
    if (acik !== kapat) return;
    acik = null;
    menu.remove();
    removeEventListener("pointerdown", disari, true); removeEventListener("wheel", disari, true);
    removeEventListener("resize", kapatOlay); removeEventListener("hashchange", kapatOlay); removeEventListener("blur", kapatOlay);
    if (odak === true && kaynak?.isConnected) kaynak.focus();
  };
  const kapatOlay = () => kapat();
  const disari = (e) => { if (!menu.contains(e.target)) kapat(); };
  const ciz = (liste, baslik) => {
    menu.replaceChildren(...[
      baslik && h("button.geri", { type: "button", role: "menuitem", onclick: () => ciz(ogeler) }, ikon("sol"), h("span", baslik)),
      ...liste.filter(Boolean).map((o) => (o === "-" ? h("hr") : h(`button${o.tehlike ? ".tehlike" : ""}`, { type: "button", role: "menuitem", "aria-haspopup": o.alt ? "menu" : null,
        onclick: () => { if (o.alt) return ciz(o.alt, o.ad); kapat(true); o.is(); } }, ikon(o.simge), h("span", o.ad), o.alt && ikon("sag")))),
    ].filter(Boolean));
    const { offsetWidth: en, offsetHeight: boy } = menu;
    menu.style.left = `${Math.max(8, Math.min(x, innerWidth - en - 8))}px`; menu.style.top = `${Math.max(8, Math.min(y, innerHeight - boy - 8))}px`;
    menu.querySelector("button")?.focus({ preventScroll: true });
  };
  menu.addEventListener("contextmenu", (e) => e.preventDefault());
  menu.addEventListener("keydown", (e) => {
    const l = [...menu.querySelectorAll("button")], i = l.indexOf(document.activeElement);
    const git = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: l.length - 1 }[e.key];
    if (git !== undefined) { e.preventDefault(); l[(git + l.length) % l.length].focus(); }
    else if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); e.stopPropagation(); kapat(true); }
    else if (e.key === "ArrowRight" && l[i]?.getAttribute("aria-haspopup")) { e.preventDefault(); l[i].click(); }
    else if (e.key === "ArrowLeft") { const g = menu.querySelector(".geri"); if (g) { e.preventDefault(); g.click(); } }
  });
  acik = kapat;
  document.body.append(menu);
  ciz(ogeler);
  addEventListener("pointerdown", disari, true); addEventListener("wheel", disari, { capture: true, passive: true });
  addEventListener("resize", kapatOlay); addEventListener("hashchange", kapatOlay); addEventListener("blur", kapatOlay);
}
