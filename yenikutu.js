// Ana sayfadaki "Yeni" kutusu: günlere bölünür, bugün açık, eskiler kapalı gelir. "Gördüm" denen satır yalnız buradan
// kalkar; Bildirimler sekmesinde silik durur. Üç günden eskiler kendiliğinden gider.
import { cv } from "./dil.js";
import { h, ikon, gunBasi, gunFarki, tost } from "./arac.js";
import { bildirimAnahtari } from "./bildirim.js";
import { menuAc } from "./sagtik.js";

const GUN = 3, KISA = 3, ESIK = 110, GECE = 5 * 36e5; // piksel; gece 5'e kadar gelenler önceki günün sayılır
const acikGunler = new Set();
let uzun = false;

const anahtarlari = (o) => (o.uyeler ?? [o]).map(bildirimAnahtari);
// Saati yazmayan (tam gece yarısı) tarih kendi gününde kalır.
const gunu = (t) => gunBasi(t.getHours() || t.getMinutes() || t.getSeconds() ? new Date(t - GECE) : t);
const gunOnce = (t) => gunFarki(gunu(t), gunBasi(new Date(Date.now() - GECE)));
function gunAdi(t) {
  return [cv("Bugün"), cv("Dün"), cv("Önceki gün")][Math.max(0, gunOnce(t))];
}

// akis: yeniden eskiye satırlar. satir: satırı çizen işlev. gorulen: depodaki "Gördüm" listesi, burada güncellenir.
export function yeniKutusu({ akis: hepsi, satir, gorulen, sonGorulme, kart }) {
  const akis = hepsi.filter((o) => o.t && gunOnce(o.t) < GUN);
  const kutu = h("div.yeniKutu"), sayac = h("small.yeniSayi"), kok = kart("zil", cv("Yeni"), h("div.yeniSag", sayac, h("a", { href: "#bildirimler" }, cv("Tümü"))), kutu);
  const sakla = () => { gorulen.splice(0, Math.max(0, gorulen.length - 4000)); return chrome.storage.local.set({ yeniGorulen: gorulen }); };

  async function gordum(liste, satirlar = []) {
    const eklenen = liste.flatMap(anahtarlari);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) await Promise.race([new Promise((r) => setTimeout(r, 400)), Promise.all(satirlar.map((a) => a.animate([{}, { transform: "translateX(105%)", opacity: 0 }], { duration: 200, easing: "ease-in", fill: "forwards" }).finished.catch(() => {})))]);
    gorulen.push(...eklenen); sakla(); ciz();
    tost(liste.length > 1 ? cv`${liste.length} bildirim görüldü.` : cv("Görüldü. Bildirimler'de duruyor."));
    document.getElementById("tost").append(h("button", { type: "button", onclick: () => {
      const sil = new Set(eklenen); gorulen.splice(0, gorulen.length, ...gorulen.filter((k) => !sil.has(k))); sakla(); ciz(); document.getElementById("tost").className = "";
    } }, cv("Geri al")));
  }

  function satirKur(o, grup) {
    const li = satir(o), a = li.firstChild, tek = () => gordum([o], [a]);
    a.draggable = false;
    li.classList.add("gorulur");
    li.append(h("button.simge.gordum", { type: "button", title: cv("Gördüm"), "aria-label": cv("Gördüm, listeden kaldır"), onclick: tek }, ikon("tik")));
    li.addEventListener("contextmenu", (e) => { e.preventDefault(); const k = a.getBoundingClientRect();
      menuAc(e.clientX || k.left + 40, e.clientY || k.top + 20, [{ ad: cv("Gördüm"), simge: "tik", is: tek }, grup.length > 1 && { ad: cv`${gunAdi(o.t)}: hepsini gördüm`, simge: "onay", is: () => gordum(grup, [...li.parentElement.children].map((x) => x.firstChild)) }], a); });
    a.addEventListener("keydown", (e) => { if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); tek(); } });
    // Sağa sürükleme: eşiği geçince bırakınca görülür, geçmezse yerine döner.
    let bas = null, kaydi = 0;
    a.addEventListener("pointerdown", (e) => { if (e.button === 0) { bas = [e.clientX, e.clientY]; kaydi = 0; } });
    a.addEventListener("pointermove", (e) => {
      if (!bas) return;
      const x = e.clientX - bas[0], y = Math.abs(e.clientY - bas[1]);
      if (!kaydi) { if (y > 10 && y > x) return void (bas = null); if (x < 8) return; a.setPointerCapture(e.pointerId); li.classList.add("cekiliyor"); }
      kaydi = Math.max(1, x);
      a.style.transform = `translateX(${kaydi}px)`; li.classList.toggle("yeter", kaydi > ESIK);
    });
    const birak = (e) => {
      if (!bas) return;
      const yeter = e.type === "pointerup" && kaydi > ESIK; bas = null;
      if (yeter) return tek();
      li.classList.remove("cekiliyor", "yeter"); a.style.transform = "";
    };
    a.addEventListener("pointerup", birak); a.addEventListener("pointercancel", birak);
    a.addEventListener("click", (e) => { if (kaydi) { e.preventDefault(); e.stopImmediatePropagation(); kaydi = 0; } }, true);
    return li;
  }

  function ciz() {
    const yok = new Set(gorulen), kalan = akis.filter((o) => !anahtarlari(o).every((k) => yok.has(k)));
    const sayi = kalan.filter((o) => o.zaman > sonGorulme).length;
    sayac.hidden = !sayi; sayac.textContent = sayi > 99 ? "99+" : String(sayi); sayac.setAttribute("aria-label", cv`${sayi} yeni bildirim`);
    if (!kalan.length) return kutu.replaceChildren(h("p.bosluk", akis.length ? cv("Hepsini gördün.") : cv("Son 3 günde yeni bir şey yok.")));
    const gunler = Map.groupBy(kalan, (o) => gunAdi(o.t)), bugun = gunler.get(cv("Bugün")) ?? [], gizli = bugun.length - KISA;
    kutu.replaceChildren(
      ...(bugun.length ? [h("h3.yeniGun", cv("Bugün")), h("ul.akis", bugun.slice(0, uzun ? bugun.length : KISA).map((o) => satirKur(o, bugun)))] : [h("p.yeniBos", cv("Bugün yeni bir şey yok."))]),
      ...(gizli > 0 ? [h("button.dahaDugme", { type: "button", "aria-expanded": String(uzun), onclick: () => { uzun = !uzun; ciz(); } }, h("span", uzun ? cv("Daha az göster") : cv`Bugünden ${gizli} tane daha`), ikon("asagi"))] : []),
      ...[cv("Dün"), cv("Önceki gün")].filter((ad) => gunler.has(ad)).map((ad) => {
        const l = gunler.get(ad), yeni = l.filter((o) => o.zaman > sonGorulme).length;
        return h("details.yeniGrup", { open: acikGunler.has(ad), ontoggle: (e) => acikGunler[e.target.open ? "add" : "delete"](ad) },
          h("summary", h("b", ad), h("small", yeni ? cv`${l.length} bildirim, ${yeni} yeni` : cv`${l.length} bildirim`), ikon("asagi")), h("ul.akis", l.map((o) => satirKur(o, l))));
      }));
  }
  ciz();
  return kok;
}
