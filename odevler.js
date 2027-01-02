// Ödevler bölümü ve köşedeki uyarılar.
import { cv, YEREL } from "./dil.js";
import { h, ikon, dis, baglantili, tost } from "./arac.js";
import { pencere } from "./kampus.js";
import { NINOVA } from "./ninova.js";
import { OturumKapali } from "./oku.js";
import { odevListesi, aciliyet, yananOdevler, kalanSure, teslimMetni } from "./odev.js";
import { odevOku, odevGonder, yuklediklerimiIndir, dosyaHatasi, EN_BUYUK } from "./odevgonder.js";

export const odevAdresi = (o) => `#odevler/${encodeURIComponent(o.id)}`;
const boyut = (n) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toLocaleString(YEREL, { maximumFractionDigits: 1 })} MB`);
const kapaliMi = (hata) => hata instanceof OturumKapali;

async function halledildiYaz(id, bitti) {
  const { halledilen = {} } = await chrome.storage.local.get("halledilen");
  if (bitti) halledilen[id] = Date.now(); else delete halledilen[id];
  await chrome.storage.local.set({ halledilen });
}

// ---- Köşedeki uyarılar ----
function yananlariAc(kaynak, odevler, bul) {
  const kutu = document.getElementById("ayrinti");
  const satir = (o) => {
    const li = h("li"), ders = bul.get(o.ders);
    const dugme = (ad, sinif, bitti) => h(`button.${sinif}`, { type: "button", onclick: async () => { await halledildiYaz(o.id, bitti); ciz(bitti); li.querySelector("button").focus(); } }, ad);
    const ciz = (bitti) => {
      li.className = bitti ? cv("bitti") : "";
      li.replaceChildren(h("b", o.baslik), h("small", [ders?.kod, teslimMetni(o.bitis), !bitti && kalanSure(o.bitis)].filter(Boolean).join(", ")),
        h("div.dugmeler", bitti ? [h("span", ikon("tik"), cv("Halledildi")), dugme(cv("Geri al"), "ikincil", false)]
          : [h("a.ana", { href: odevAdresi(o), onclick: () => kutu.close() }, cv("Ödevi aç")), dugme(cv("Hallettim, yükledim"), "ikincil", true)]));
    };
    ciz(false);
    return li;
  };
  const kirmizi = odevler[0].acil === "kirmizi";
  pencere(kaynak, "saat", kirmizi ? cv("Teslimin son günü") : cv("Bir haftadan az kaldı"), h("ul.odevListe", odevler.map(satir)));
}

export function odevUyarisiCiz(v, bul, sinavlar = []) {
  const yanan = yananOdevler(v);
  document.getElementById("odevUyari").replaceChildren(...sinavlar, ...["sari", "kirmizi"].flatMap((renk) => {
    const liste = yanan.filter((o) => o.acil === renk), [ilk] = liste;
    if (!ilk) return [];
    const kalan = kalanSure(ilk.bitis);
    return h(`button.${renk}`, { type: "button", onclick: (e) => yananlariAc(e.currentTarget, liste, bul) }, ikon("saat"),
      h("span", h("b", liste.length > 1 ? cv`${liste.length} ödev${renk === "kirmizi" ? cv("in son günü") : cv(" yaklaşıyor")}` : ilk.baslik), h("small", liste.length > 1 ? cv`İlki: ${kalan.toLocaleLowerCase("tr")}` : kalan)));
  }));
}

// ---- Bölüm ----
let acik = null; // açık ödevin sayfası: veri tazelenince seçilen dosyalar kaybolmasın diye saklanır
export function odevlerGorunumu(model, id) {
  const liste = odevListesi(model.v);
  if (id) {
    const o = liste.find((x) => x.id === id);
    if (!o) return h("p.bosluk", cv("Bu ödev bulunamadı."));
    if (acik?.id !== id) acik = { id, el: odevSayfasi(o, model.bul.get(o.ders)) };
    return acik.el;
  }
  acik = null;
  if (!liste.length) return h("p.bosluk", model.v.oturumNinova === false ? cv("Ödevlerin için Ninova'ya giriş yap.") : cv("Ödev yok."));
  const simdi = new Date(), gecti = (o) => o.bitis && o.bitis < simdi, bitti = (o) => o.yuklu || o.halledildi;
  const sirala = (a, b) => (a.bitis ?? 8e15) - (b.bitis ?? 8e15);
  const satirlar = (l) => h("div.odevSatirlar", l.map((o) => {
    const ders = model.bul.get(o.ders), acil = aciliyet(o, simdi);
    return h(`a${acil && !gecti(o) ? `.${acil}` : ""}`, { href: odevAdresi(o), stil: { "--ton": ders?.ton ?? 200 } }, h("b.kod", ders?.kod ?? ""),
      h("span", h("b", o.baslik), h("small", o.bitis ? teslimMetni(o.bitis, simdi) : cv("Teslim tarihi yazmıyor"))),
      h("strong", o.yuklu ? [ikon("tik"), cv("Yüklendi")] : o.halledildi ? [ikon("tik"), cv("Halledildi")] : o.bitis && !gecti(o) ? kalanSure(o.bitis, simdi) : gecti(o) ? cv("Yüklenmedi") : ""));
  }));
  const bekleyen = liste.filter((o) => !bitti(o) && !gecti(o)).sort(sirala), biten = liste.filter((o) => bitti(o) && !gecti(o)).sort(sirala), eski = liste.filter(gecti).sort((a, b) => b.bitis - a.bitis);
  return h("div.odevler", h("h2", cv("Yapılacaklar")), bekleyen.length ? satirlar(bekleyen) : h("p.bosluk", cv("Bekleyen ödevin yok.")),
    biten.length > 0 && [h("h2", cv("Tamamlananlar")), satirlar(biten)],
    eski.length > 0 && h("details.diger", h("summary", ikon("sag"), cv`Süresi geçenler (${eski.length})`), satirlar(eski)));
}

function odevSayfasi(o, ders) {
  const govde = h("div.odevGovde", h("div.iskelet", h("i"), h("i"), h("i"))), acikMi = () => !o.bitis || o.bitis > new Date();
  const yukle = async () => {
    try {
      cizGovde(await odevOku(o.id, acikMi()));
    } catch (hata) {
      govde.replaceChildren(h("p.bosluk", kapaliMi(hata) ? [cv("Ninova oturumun kapalı. "), dis(`${NINOVA}/Login.aspx?ReturnUrl=%2fKampus1`, cv("Giriş yap")), cv(", sonra yeniden dene.")] : cv`Ödev okunamadı: ${hata.message}`),
        h("button.ikincil", { type: "button", onclick: yukle }, ikon("yenile"), cv("Yeniden dene")));
    }
  };
  // Geniş ekranda iki sütun: solda ödev, sağda kaydırırken yerinde duran teslim bölümü. Dar ekranda alt alta gelir.
  const cizGovde = (a) => govde.replaceChildren(h("div.odevSol",
    h("section", h("h3", cv("Açıklama")), h("div.odevAciklama", a.aciklama ? baglantili(a.aciklama) : cv("Hoca açıklama yazmamış."))),
    a.kaynaklar.length ? h("section", h("h3", cv("Hocanın eklediği dosyalar")), h("ul.dosyalar", a.kaynaklar.map((d) => {
      const u = /\.([a-z0-9]{1,5})$/i.exec(d.ad)?.[1]?.toLowerCase() ?? "link";
      return h("li", h("a", { href: d.url, target: "_blank" }, h("i.uzanti", { "data-u": u }, u), h("b", d.ad), h("small", d.boyut)));
    }))) : ""), h("aside.odevTeslim", { "aria-label": cv("Teslim") },
    o.bitis && h("p.odevKalan", h("b", kalanSure(o.bitis)), teslimMetni(o.bitis)),
    h("section", h("h3", cv("İstenen dosyalar")), a.yukleme ? yuklemeFormu(o, a.yukleme.alanlar) : [
      h("ul.odevIstenen", a.istenenler.map((x) => h("li", h("b", x.ad || cv("Dosya")), h("small", x.uzantilar.join(", ") || cv("Biçim belirtilmemiş"))))),
      h("p.bosluk", acikMi() ? cv("Ninova'da yükleme şu an açık değil.") : cv("Teslim süresi doldu, Ninova artık dosya kabul etmiyor."))]),
    a.indir && h("section", h("h3", cv("Yüklediğin dosyalar")), indirme(o))));
  yukle();
  return h("div.odevSayfa", { stil: { "--ton": ders?.ton ?? 200 } }, h("a.geri", { href: "#odevler" }, ikon("sol"), cv("Ödevler")),
    h("header", h("h2", o.baslik), h("p", ders?.ad, o.bitis && h("span.odevUstTeslim", `${ders?.ad ? ", " : ""}${teslimMetni(o.bitis)}, ${kalanSure(o.bitis)}`)), dis(o.id, cv("Ninova'da aç"), ikon("dis"))), govde);
}

function indirme(o) {
  const hata = h("p.odevHata", { role: "alert" });
  const dugme = h("button.ikincil", { type: "button", onclick: async () => {
    dugme.disabled = true; hata.textContent = "";
    try {
      const adres = URL.createObjectURL(await yuklediklerimiIndir(o.id));
      h("a", { href: adres, download: `${o.baslik.replace(/[\\/:*?"<>|]+/g, " ").trim() || "odev"}.zip` }).click();
      setTimeout(() => URL.revokeObjectURL(adres), 60000);
    } catch (e) {
      hata.textContent = kapaliMi(e) ? cv("Ninova oturumun kapalı. Giriş yapıp yeniden bas.") : e.message;
    }
    dugme.disabled = false;
  } }, ikon("indir"), cv("ZIP olarak indir"));
  return [h("div.dugmeler", dugme), hata];
}

// Ninova: "Dosyayı 01 Ocak 2027 22:23 tarihinde sisteme yüklediniz." Tanınmazsa olduğu gibi gösterilir.
const yuklenme = (durum) => { const m = /(\d{1,2}) (\p{L}+) (\d{4}) (\d{2}:\d{2})/u.exec(durum ?? ""); return m ? cv`Yüklendi, ${Number(m[1])} ${m[2]} ${m[4]}` : durum || cv("Yüklendi"); };

function yuklemeFormu(o, ilkAlanlar) {
  const secilen = new Map(), kap = h("div.odevYukle");
  let suruyor = false, alanlar = ilkAlanlar;
  const hata = h("p.odevHata", { role: "alert" });
  const sec = (a, dosya) => {
    if (!dosya || suruyor) return;
    const sorun = dosyaHatasi(dosya, a.uzantilar);
    hata.textContent = sorun && `${dosya.name}: ${sorun}`;
    if (!sorun) secilen.set(a.alan, dosya);
    ciz();
  };
  const gonder = async () => {
    if ([...secilen.values()].reduce((t, d) => t + d.size, 0) > EN_BUYUK) return void (hata.textContent = cv("Dosyaların toplamı 50 MB'ı geçiyor."));
    suruyor = true; hata.textContent = ""; ciz();
    try {
      alanlar = await odevGonder(o.id, secilen);
      secilen.clear();
      const { ogeler } = await chrome.storage.local.get("ogeler");
      if (ogeler?.[o.id]) { ogeler[o.id].yuklenen = alanlar.filter((a) => a.yuklu).length; await chrome.storage.local.set({ ogeler }); }
      tost(cv("Ödevin Ninova'ya yüklendi."));
    } catch (e) {
      hata.textContent = kapaliMi(e) ? cv("Ninova oturumun kapalı, dosya gönderilmedi. Giriş yapıp yeniden bas.") : e.message;
    }
    suruyor = false; ciz();
  };
  const ciz = () => {
    const eskisi = alanlar.some((a) => a.yuklu && secilen.has(a.alan));
    kap.replaceChildren(...alanlar.map((a) => {
      const dosya = secilen.get(a.alan);
      const girdi = h("input", { type: "file", accept: a.uzantilar.join(",") || null, disabled: suruyor, "aria-label": cv`${a.ad || cv("Dosya")} seç`, onchange: (e) => sec(a, e.target.files[0]) });
      const kutu = h("label.dosyaSec", { ondragover: (e) => { e.preventDefault(); kutu.classList.add("ustte"); }, ondragleave: () => kutu.classList.remove("ustte"), ondrop: (e) => { e.preventDefault(); kutu.classList.remove("ustte"); sec(a, e.dataTransfer.files[0]); } },
        girdi, ikon(dosya ? "dosya" : a.yuklu ? "tik" : "ek"), h("span", h("b", a.ad || cv("Dosya")), h("small", dosya ? `${dosya.name}, ${boyut(dosya.size)}` : a.yuklu ? yuklenme(a.durum) : cv`Henüz yüklenmedi${a.uzantilar.length ? `, ${a.uzantilar.join(cv(" ya da "))}` : ""}`)),
        h("strong", dosya || a.yuklu ? cv("Değiştir") : cv("Dosya seç")));
      kutu.title = a.durum || ""; // tıklayınca ya da üstüne dosya sürükleyince seçilir
      if (dosya) kutu.classList.add("secili"); else if (a.yuklu) kutu.classList.add("yuklenmis");
      return h("div.odevAlan", kutu, dosya && !suruyor && h("button.metinDugme", { type: "button", onclick: () => { secilen.delete(a.alan); ciz(); } }, cv("Seçimi kaldır")));
    }), eskisi ? h("p.odevUyariYazi", cv("Ninova'daki eski dosyan silinir, yerine bu kaydedilir.")) : "", hata,
    h("div.dugmeler", h("button.ana", { type: "button", disabled: suruyor || !secilen.size, onclick: gonder }, ikon("gonder"), suruyor ? cv("Gönderiliyor") : cv("Ödevi gönder"))));
  };
  ciz();
  return kap;
}
