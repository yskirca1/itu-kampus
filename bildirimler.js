// Bildirimler sekmesi: yakalanan her şey tek listede, gün gün. Üstte tür sekmeleri, sağda ders ve tarih seçimi.
// Aynı dersten aynı gün gelen üç ve daha çok dosya tek satırda toplanır; tıklayınca açılır.
import { cv, dilde } from "./dil.js";
import { h, ikon, bicim, gunBasi, gunFarki, gunEkle, haftaGunu } from "./arac.js";
import { menuAc } from "./sagtik.js";

const PARCA = 30, TOPLA = 3;
let TURLER;
dilde(() => { TURLER = [
  ["not", cv("Notlar"), ["not", "harf"]], ["duyuru", cv("Duyurular"), ["duyuru"]], ["dosya", cv("Dosyalar"), ["dosya"]], ["odev", cv("Ödevler"), ["odev"]],
  ["yoklama", cv("Yoklamalar"), ["yoklama"]], ["final", cv("Sınavlar"), ["final", "sinav"]], ["mesaj", cv("Mesaj panosu"), ["mesaj"]], ["portal", "Portal", ["portal"]], ["diger", cv("Diğer"), null],
]; });
const turu = (o) => (TURLER.find(([, , l]) => l?.includes(o.tur)) ?? TURLER.at(-1))[0];
let TARIHLER;
dilde(() => { TARIHLER = [["", cv("Bütün tarihler"), () => true], ["bugun", cv("Bugün"), (f) => f <= 0], ["hafta", cv("Son 7 gün"), (f) => f < 7], ["ay", cv("Son 30 gün"), (f) => f < 30], ["eski", cv("30 günden eski"), (f) => f >= 30 && f < Infinity], ["aralik", cv("Aralık seç…")]]; });
const fark = (o) => (o.t ? gunFarki(o.t, gunBasi(new Date())) : Infinity);
function gunBasligi(o) {
  const f = fark(o);
  if (!o.t) return cv("Tarihi yazmayanlar");
  return f <= 0 ? cv("Bugün") : f === 1 ? cv("Dün") : bicim(o.t, { day: "numeric", month: "long", weekday: "long", ...(o.t.getFullYear() !== new Date().getFullYear() && f > 60 ? { year: "numeric" } : {}) });
}

const acikToplu = new Set(); // açılmış toplu dosya satırları
let tur = "", ders = "", tarih = "", kac = PARCA, eskiden = false; // eskiden: en eski üstte
// Seçilen aralık [ilk gün, son gün]; takvim açıkken bas ilk basılan gün, ay gösterilen ayın ilk günü.
let aralik = null, takvimAcik = false, bas = null, ay = null, kapat = null;
const ayBasi = (t) => new Date(t.getFullYear(), t.getMonth(), 1);
// Yıl yalnız gerekince yazılır: 18 Ara – 31 Ara 2026.
const aralikYazisi = ([a, b]) => {
  const yaz = (t, yil) => bicim(t, { day: "numeric", month: "short", ...(yil && { year: "numeric" }) }), ayri = a.getFullYear() !== b.getFullYear(), eski = ayri || b.getFullYear() !== new Date().getFullYear();
  return +a === +b ? yaz(b, eski) : `${yaz(a, ayri)} – ${yaz(b, eski)}`;
};
document.addEventListener("click", (e) => { if (takvimAcik && !e.composedPath().some((x) => x.matches?.(".aralikKutu, .bildirimSec"))) kapat?.(); });

// Aralık takvimi: ilk basış başlangıç, ikinci basış bitiş; ters sırada basılırsa yer değiştirir.
function aralikTakvimi(bitti) {
  const kok = h("div.aralikTakvim", { role: "dialog", "aria-label": cv("Tarih aralığı seç") }), bugun = gunBasi(new Date());
  const boya = (uc) => {
    const [a, b] = bas ? (uc && uc < bas ? [uc, bas] : [bas, uc ?? bas]) : aralik ?? [];
    for (const d of kok.querySelectorAll("[data-gun]")) { const t = +d.dataset.gun; d.classList.toggle("arada", !!a && t >= +a && t <= +b); d.classList.toggle("uc", !!a && (t === +a || t === +b)); d.classList.toggle("ilk", !!a && t === +a); d.classList.toggle("son", !!a && t === +b); d.setAttribute("aria-pressed", String(!!a && t >= +a && t <= +b)); }
  };
  const ciz = (odak) => {
    const ilk = gunEkle(ay, -haftaGunu(ay)), son = new Date(ay.getFullYear(), ay.getMonth() + 1, 0), n = Math.ceil((haftaGunu(ay) + son.getDate()) / 7) * 7;
    const git = (k) => h("button.simge", { type: "button", "data-git": k, "aria-label": k < 0 ? cv("Önceki ay") : cv("Sonraki ay"), disabled: k > 0 && +ay >= +ayBasi(bugun), onclick: () => { ay = new Date(ay.getFullYear(), ay.getMonth() + k, 1); ciz(`[data-git="${k}"]`); } }, ikon(k < 0 ? "sol" : "sag"));
    kok.replaceChildren(
      h("div.aralikAy", git(-1), h("b", { "aria-live": "polite" }, bicim(ay, { month: "long", year: "numeric" })), git(1)),
      h("div.aralikGunler", [cv("Pzt"), cv("Sal"), cv("Çar"), cv("Per"), cv("Cum"), cv("Cmt"), cv("Paz")].map((x) => h("span", x)), Array.from({ length: n }, (_, i) => { const g = gunEkle(ilk, i);
        return g.getMonth() !== ay.getMonth() ? h("i") : h(`button${+g === +bugun ? ".bugun" : ""}`, { type: "button", "data-gun": String(+g), disabled: g > bugun, "aria-label": bicim(g, { day: "numeric", month: "long", weekday: "long" }), onpointerenter: () => bas && boya(g), onfocus: () => bas && boya(g),
          onclick: () => { if (!bas) { bas = g; ciz(`[data-gun="${+g}"]`); } else { aralik = g < bas ? [g, bas] : [bas, g]; bas = null; bitti(); } } }, String(g.getDate())); })),
      h("p.aralikNot", bas ? cv`${bicim(bas, { day: "numeric", month: "long" })} seçildi. Son güne bas.` : cv("İlk güne bas.")));
    boya();
    kok.querySelector(odak)?.focus({ preventScroll: true });
  };
  ciz();
  return kok;
}

// Günün satırları: kalabalık dosyalar ilk dosyanın yerinde tek satır olur.
function toplu(gun) {
  const dosyalar = Map.groupBy(gun.filter((o) => o.tur === "dosya" && o.dersi && o.t), (o) => o.dersi.url), yazilan = new Set();
  return gun.flatMap((o) => {
    const l = o.tur === "dosya" && o.dersi && o.t ? dosyalar.get(o.dersi.url) : null;
    if (!l || l.length < TOPLA) return [o];
    if (yazilan.has(l)) return [];
    yazilan.add(l);
    return [{ dosyalar: l, dersi: o.dersi, yeni: l.some((x) => x.yeni) }];
  });
}

// liste: yeniden eskiye bütün bildirimler ({ tur, t, dersi, yeni, ... }).
export function bildirimlerSayfasi({ liste, satir, sil, ac, gorulenler, gizle }) {
  const kutu = h("section.kart.bildirimHepsi");
  const dersler = [...new Map(liste.filter((o) => o.dersi).map((o) => [o.dersi.url, o.dersi])).values()].sort((a, b) => a.eski - b.eski || a.kod.localeCompare(b.kod, "tr"));
  const sekmeler = TURLER.filter(([id]) => liste.some((o) => turu(o) === id));
  if (!dersler.some((d) => d.url === ders)) ders = "";
  if (!sekmeler.some(([id]) => id === tur)) tur = "";

  // Sağ tık (dokunmatikte basılı tutma) ya da Delete tuşu siler. Toplu dosya satırında hepsi birden silinir.
  // gun: aynı günün bütün bildirimleri.
  const islenir = (li, l, gun) => {
    const a = li.querySelector("a, summary"), goruldu = l.every(gorulenler.mi), isaretle = (x, evet) => { gorulenler.yap(x, evet); ciz(); };
    li.classList.toggle("goruldu", goruldu);
    li.addEventListener("contextmenu", (e) => { e.preventDefault(); e.stopPropagation(); const k = a.getBoundingClientRect();
      menuAc(e.clientX || k.left + 40, e.clientY || k.top + 20, [{ ad: goruldu ? cv("Görülmedi olarak işaretle") : cv("Görüldü olarak işaretle"), simge: goruldu ? "zil" : "tik", is: () => isaretle(l, !goruldu) },
        gun?.[1].length > l.length && !gun[1].every(gorulenler.mi) && { ad: cv`${gun[0]}: hepsini gördüm`, simge: "onay", is: () => isaretle(gun[1], true) }, "-",
        { ad: l.length > 1 ? cv`${l.length} dosya bildirimini sil` : cv("Bildirimi sil"), simge: "cop", tehlike: true, is: () => sil(l) }], a); });
    a.addEventListener("keydown", (e) => { if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); sil(l); } });
    return li;
  };
  // Basınca pencere açılır ve bildirim görülmüş olur. Görülenler gizliyse satır pencere kapanınca kalkar.
  const tekSatir = (o, gun) => {
    const li = satir(o, (a) => { gorulenler.yap([o], true); li.classList.add("goruldu"); ac(o, a, () => ciz(`[data-no="${CSS.escape(a.dataset.no)}"]`)); });
    li.querySelector("a").dataset.no = o.id;
    return islenir(li, [o], gun);
  };
  const satirKur = (o, gun) => (o.dosyalar ? islenir(
    h("li", h("details.dosyaToplu", { open: acikToplu.has(o.dosyalar[0].id), ontoggle: (e) => acikToplu[e.target.open ? "add" : "delete"](o.dosyalar[0].id) }, h(`summary${o.yeni ? ".yeni" : ""}`, { stil: { "--ton": o.dersi.ton } }, h("i.simgeKutu", ikon("dosya")),
      h("span.akisMetin", h("b", cv`${o.dersi.kod} dersine ${o.dosyalar.length} dosya eklendi`), h("small", cv`${o.dosyalar.slice(0, 2).map((x) => x.baslik).join(", ")} ve ${o.dosyalar.length - 2} dosya daha`)), ikon("asagi")), h("ul.akis", o.dosyalar.map((x) => tekSatir(x, gun))))), o.dosyalar, gun)
    : tekSatir(o, gun));

  // Seçili aralığın düğmesi, açıkken yanında takvim. Aralık seçilmeden kapanırsa "Bütün tarihler"e dönülür.
  function aralikKutusu() {
    const dugme = h("button.aralikDugme", { type: "button", "aria-haspopup": "dialog", "aria-expanded": String(takvimAcik), onclick: () => { if (takvimAcik) return kapat(); takvimAcik = true; ay = ayBasi(aralik?.[1] ?? new Date()); ciz(".aralikTakvim [data-gun].uc, .aralikTakvim .bugun"); } }, ikon("takvim"), aralik ? aralikYazisi(aralik) : cv("Gün seç"));
    return h("div.aralikKutu", { onkeydown: (e) => { if (e.key === "Escape" && takvimAcik) { e.stopPropagation(); kapat(); } } }, dugme, takvimAcik && aralikTakvimi(() => { takvimAcik = false; kac = PARCA; ciz(".aralikDugme"); }));
  }
  kapat = () => { takvimAcik = false; bas = null; if (!aralik) tarih = ""; ciz(aralik ? ".aralikDugme" : '[data-ad="Tarih"]'); };

  function ciz(odak) {
    const uyar = TARIHLER.find(([id]) => id === tarih)[2] ?? (() => true);
    const arada = (o) => !aralik || (o.t && gunBasi(o.t) >= aralik[0] && gunBasi(o.t) <= aralik[1]);
    const suzulen = liste.filter((o) => (!tur || turu(o) === tur) && (!ders || o.dersi?.url === ders) && (tarih === "aralik" ? arada(o) : !tarih || uyar(fark(o)))), gizlenen = gizle ? suzulen.filter(gorulenler.mi).length : 0, kalanlar = gizle ? suzulen.filter((o) => !gorulenler.mi(o)) : suzulen;
    // Ters sırada da tarihi yazmayanlar en sonda kalır.
    const sirali = eskiden ? [...kalanlar.filter((o) => o.t).reverse(), ...kalanlar.filter((o) => !o.t)] : kalanlar;
    const hamGunler = Map.groupBy(sirali, gunBasligi), gunler = [...hamGunler].map(([ad, l]) => [ad, toplu(l)]), toplam = gunler.reduce((t, [, l]) => t + l.length, 0);
    let kalan = kac;
    const gorunen = gunler.map(([ad, l]) => { const x = l.slice(0, Math.max(0, kalan)); kalan -= l.length; return [ad, x]; }).filter(([, l]) => l.length);
    const sec = (ad, degerler, deger, is) => h(`select.bildirimSec`, { "aria-label": ad, "data-ad": ad, onchange: (e) => { is(e.target.value); kac = PARCA; ciz(`[data-ad="${ad}"]`); } }, degerler.map(([id, x]) => h("option", { value: id, selected: id === deger }, x)));
    const suzgecVar = tur || ders || tarih;
    kutu.replaceChildren(
      h("div.bildirimUst",
        h("div.bildirimSekme", { role: "group", "aria-label": cv("Tür") }, [["", cv("Hepsi")], ...sekmeler].map(([id, ad]) => h("button", { type: "button", "data-id": id, "aria-pressed": String(tur === id), onclick: () => { tur = id; kac = PARCA; ciz(`[data-id="${id}"]`); } }, ad))),
        h("button.bildirimSira", { type: "button", "aria-label": cv`Sıralama: ${eskiden ? cv("en eski üstte") : cv("en yeni üstte")}. Ters çevir.`, title: eskiden ? cv("En yeniyi üste al") : cv("En eskiyi üste al"), onclick: () => { eskiden = !eskiden; kac = PARCA; ciz(".bildirimSira"); } }, ikon("sirala"), eskiden ? cv("En eski üstte") : cv("En yeni üstte")),
        h("div.bildirimSecler", dersler.length > 1 && sec(cv("Ders"), [["", cv("Bütün dersler")], ...dersler.map((d) => [d.url, `${d.kod} ${d.ad}`])], ders, (x) => { ders = x; }), sec(cv("Tarih"), TARIHLER, tarih, (x) => { tarih = x; aralik = bas = null; takvimAcik = x === "aralik"; ay = ayBasi(new Date()); }), tarih === "aralik" && aralikKutusu(),
          h("button.bildirimSira.gorulenDugme", { type: "button", "aria-pressed": String(gizle), onclick: () => { gizle = !gizle; chrome.storage.local.set({ bildirimGizle: gizle }); kac = PARCA; ciz(".gorulenDugme"); } }, ikon("tik"), gizle ? cv("Görülenleri göster") : cv("Görülenleri gizle")))),
      ...(gorunen.length ? gorunen.map(([ad, l]) => h("section.bildirimGrup", h("h3", ad), h("ul.akis", l.map((o) => satirKur(o, [ad, hamGunler.get(ad)])))))
        : [h("p.bosluk", gizlenen ? cv("Hepsini gördün.") : suzgecVar ? cv("Burada bildirim yok.") : cv("Henüz bildirim yok. Yeni not, duyuru, dosya ve ödevler burada görünecek.")), suzgecVar ? h("button.metinDugme", { type: "button", onclick: () => { tur = ders = tarih = ""; aralik = null; kac = PARCA; ciz('[data-id=""]'); } }, cv("Hepsini göster")) : ""]),
      ...(toplam > kac ? [h("button.dahaDugme", { type: "button", onclick: () => { kac += PARCA; ciz(); } }, h("span", eskiden ? cv("Daha yenileri göster") : cv("Daha eskileri göster")), ikon("asagi"))] : []),
    );
    if (odak) kutu.querySelector(odak)?.focus({ preventScroll: true });
    // Sağda yer yoksa takvim düğmenin altına, sağ kenara dayalı açılır.
    const t = kutu.querySelector(".aralikTakvim");
    if (t) requestAnimationFrame(() => t.classList.toggle("altta", t.getBoundingClientRect().right > innerWidth - 16));
  }
  ciz();
  return h("div.bildirimSayfa", kutu);
}
