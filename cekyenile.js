// En üstteyken yukarı çekince sayfayı yeniler. Aşağıdan hızla kaydırıp tepeye çarpmak sayılmaz:
// kaydırma durmalı, sonraki hareket zaten en üstteyken başlamalı.
import { h, ikon } from "./arac.js";

const ESIK = 300, PARMAK_ESIK = 110, ARA = 140, DINLENME = 3000; // piksel, piksel, ms, ms

export function cekYenileKur(yenile) {
  const ana = document.getElementById("ana"), halka = h("div.cekYenile", { "aria-hidden": "true" }, ikon("yenile"));
  document.body.append(halka);
  let son = 0, hazir = false, toplam = 0, bitis = 0, sonYenileme = 0, parmak = null;
  // Altındaki kaydırılan her kutu (mail listesi, seçenekler) en üstte olmalı.
  const tepede = (e) => { if (!ana.contains(e)) return false; for (let k = e; k && k !== document.body; k = k.parentElement) if (k.scrollTop > 0) return false; return true; };
  const goster = (oran) => { const r = ana.getBoundingClientRect(); halka.style.left = `${r.left + r.width / 2}px`; halka.style.setProperty("--cek", Math.min(1, oran)); halka.classList.toggle("acik", oran > 0); };
  const birak = () => { toplam = 0; hazir = false; if (!halka.classList.contains("doner")) goster(0); };
  const ilerle = (oran) => {
    goster(oran);
    if (oran < 1) return;
    hazir = false; parmak = null; toplam = 0; sonYenileme = Date.now();
    halka.classList.add("doner");
    setTimeout(() => { halka.classList.remove("doner"); goster(0); }, 900); // sürdüğünü üstteki "Güncelleniyor" söyler
    yenile();
  };
  const uygun = () => Date.now() - sonYenileme > DINLENME && !document.getElementById("yenile").disabled && !document.querySelector("dialog[open], #acilis");

  addEventListener("wheel", (e) => {
    const yeni = e.timeStamp - son > ARA;
    son = e.timeStamp;
    if (yeni) { toplam = 0; hazir = e.deltaY < 0 && !e.ctrlKey && uygun() && tepede(e.target); }
    if (!hazir) return;
    clearTimeout(bitis);
    if (e.deltaY > 0 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return birak();
    bitis = setTimeout(birak, ARA);
    toplam -= e.deltaY * (e.deltaMode ? 33 : 1);
    ilerle(toplam / ESIK);
  }, { passive: true });

  addEventListener("touchstart", (e) => { parmak = e.touches.length === 1 && uygun() && tepede(e.target) ? e.touches[0].clientY : null; }, { passive: true });
  addEventListener("touchmove", (e) => { if (parmak != null) { if (tepede(e.target)) ilerle(Math.max(0, e.touches[0].clientY - parmak) / PARMAK_ESIK); else { parmak = null; birak(); } } }, { passive: true });
  for (const ad of ["touchend", "touchcancel"]) addEventListener(ad, () => { if (parmak != null) { parmak = null; birak(); } }, { passive: true });
}
