// Yemekhane ve kart pencereleri ile kampüs simgeleri.
import { cv, dilde } from "./dil.js";
import { h, ikon, dis, buyut, bicim, gunBasi, gunEkle, gunFarki, tost } from "./arac.js";
import { menuAl, PORTAL_ANA } from "./portal.js";
import { OturumKapali } from "./mail.js";
import { SAFARI } from "./ortam.js";
import { ISLEMLER } from "./islemler.js";

const KART = "https://kampuskart.itu.edu.tr/";
const HAREKET = "https://portal.itu.edu.tr/apps/profil/kart-hareketleri.aspx";
const KIMLIK = "https://portal.itu.edu.tr/apps/profil/kart-secimi.aspx";
// Geliştiricinin isteğe bağlı destek sayfası; hiçbir özellik buna bağlı değil.
export let KAHVE;
dilde(() => { KAHVE = [cv("Kahve ısmarla"), "https://kreosus.com/yskirca", "kahve"]; });
const menuler = new Map();
let model;
export const kampusModeli = (m) => (model = m);

export const pencere = (kaynak, simge, baslik, ...ic) => {
  const kutu = document.getElementById("ayrinti");
  kutu.replaceChildren(h("header.pencereUst", ikon(simge), h("h2", baslik), h("button.simge", { type: "button", "aria-label": cv("Kapat"), onclick: () => kutu.close() }, ikon("kapat"))), h("div.pencereIc", ...ic));
  buyut(kutu, kaynak);
};

export function yemekAc(kaynak) {
  const bugun = gunBasi(new Date());
  let gun = bugun, no = 0;
  const serit = h("div.gunSec", { role: "group", "aria-label": cv("Gün seç") }), icerik = h("div.ogunler", { "aria-live": "polite" });
  const ogun = (ad, simge, liste) => h("section", h("h3", ikon(simge), ad), liste.length ? h("ul.yemek", liste.map((y) => h("li", y))) : h("p.bosluk", cv("Menü yok.")));
  const goster = async () => {
    const benim = ++no;
    for (const d of serit.children) d.setAttribute("aria-pressed", d.dataset.gun === String(+gun));
    serit.querySelector("[aria-pressed=true]").scrollIntoView({ inline: "center", block: "nearest" });
    if (!menuler.has(+gun)) icerik.replaceChildren(h("div.iskelet", h("i"), h("i"), h("i")));
    try {
      const istenen = +gun;
      if (!menuler.has(istenen)) {
        const m = await menuAl(gun);
        if (m.ogle.length || m.aksam.length) menuler.set(istenen, m); // yayınlanmamış gün sonra yeniden sorulur
        else if (benim === no) return icerik.replaceChildren(h("p.bosluk", cv("Bu günün menüsü henüz yayınlanmamış.")));
      }
      if (benim !== no) return;
      const m = menuler.get(istenen);
      icerik.replaceChildren(ogun(cv("Öğle"), "gunes", m.ogle), ogun(cv("Akşam"), "ay", m.aksam));
    } catch (hata) {
      if (benim !== no) return;
      icerik.replaceChildren(h("p.bosluk", hata instanceof OturumKapali || hata instanceof SyntaxError ? [cv("Portal oturumun kapanmış. "), dis(PORTAL_ANA, cv("Giriş yap")), cv(", sonra günü yeniden seç.")] : cv("Menü alınamadı. Günü yeniden seç.")));
    }
  };
  serit.append(...Array.from({ length: 14 }, (_, i) => gunEkle(bugun, i - 5)).map((g) => h("button", { type: "button", "data-gun": String(+g), "aria-label": bicim(g, { weekday: "long", day: "numeric", month: "long" }), onclick: () => { gun = g; goster(); } },
    h("span", gunFarki(bugun, g) === 0 ? cv("Bugün") : bicim(g, { weekday: "short" })), h("b", String(g.getDate())))));
  serit.addEventListener("keydown", (e) => {
    const komsu = { ArrowLeft: "previousElementSibling", ArrowRight: "nextElementSibling" }[e.key];
    const hedef = komsu && document.activeElement[komsu];
    if (hedef) { e.preventDefault(); hedef.focus({ preventScroll: true }); hedef.click(); }
  });
  pencere(kaynak, "yemek", cv("Yemekhane"), serit, icerik);
  goster();
}

export function kartAc(kaynak) {
  const b = model.v.portal?.bakiye;
  pencere(kaynak, "kart", cv("Kart"), h("p.buyukSayi", b != null ? `₺${b}` : cv("Bakiye okunamadı")),
    h("div.simgeler", dis(KART, h("i", ikon("ek2")), cv("Para yükle")), dis(HAREKET, h("i", ikon("liste")), cv("Hareketler")), dis(KIMLIK, h("i", ikon("kisi")), cv("Kimlik kartım"))));
}

export const bildirimDene = async (e) => {
  if (SAFARI) return tost(cv`Safari eklentilere bildirim izni vermiyor. ${model.v.arkaGorur ? cv("Yenilikler panel kapalıyken de simgede sayı olarak görünür.") : cv("Yenilikler şimdilik yalnız panel açıkken kontrol ediliyor.")} Son okuma: ${Object.entries(model.v.sureler ?? {}).map(([ad, sn]) => cv`${ad} ${sn} sn`).join(", ")}.`);
  const dugme = e.currentTarget;
  dugme.disabled = true;
  const yanit = await Promise.race([chrome.runtime.sendMessage({ hedef: "arka", tip: "dene" }).catch(() => null), new Promise((r) => setTimeout(r, 5000))]);
  dugme.disabled = false;
  tost(yanit?.tamam ? cv("Gönderildi. Ekranda çıkmadıysa bilgisayarında ") + (/Mac/.test(navigator.platform) ? cv("Odak (Rahatsız Etme) açık ya da tarayıcının bildirim izni kapalı olabilir.") : cv("Rahatsız etme açık olabilir.")) : yanit?.hata ?? cv("Eklentinin arka planı yanıt vermedi. brave://extensions sayfasından yeniden yükle."));
};

export let PENCERELER;
dilde(() => { PENCERELER = [[cv("Yemekhane"), "yemek", yemekAc], [cv("Kart"), "kart", kartAc]]; });
const TON = { "Panelde": 200, "Öğrenci işleri": 255, "Hizmetler": 155 };

// Bugün ekranının iki büyük simgesi
export const hizliSimgeler = () => h("div.hizli",
  h("button", { type: "button", stil: { "--ton": 50 }, onclick: (e) => yemekAc(e.currentTarget) }, ikon("yemek"), h("span", cv("Yemekhane"))),
  h("button", { type: "button", stil: { "--ton": 262 }, onclick: (e) => kartAc(e.currentTarget) }, ikon("kart"), h("span", model.v.portal?.bakiye != null ? `₺${model.v.portal.bakiye}` : cv("Kart"))));

const kisayol = ([metin, hedef, simge]) => {
  const ic = [h("i", ikon(simge)), metin];
  return typeof hedef === "function" ? h("button", { type: "button", onclick: (e) => hedef(e.currentTarget) }, ic) : hedef.startsWith("#") ? h("a", { href: hedef }, ic) : dis(hedef, ic);
};
export function kampusGorunumu(ek) {
  return h("div.kampus",
    h("div.simgeler", { stil: { "--ton": 30 } }, [...PENCERELER, ...(ek ? [ek] : [])].map(([ad, simge, ac]) => h("button", { type: "button", onclick: (e) => ac(e.currentTarget) }, h("i", ikon(simge)), ad)), dis(KAHVE[1], h("i", ikon(KAHVE[2])), KAHVE[0])),
    Object.entries(ISLEMLER).map(([ad, liste]) => h("section", h("h2", cv(ad)), h("div.simgeler", { stil: { "--ton": TON[ad] } }, liste.map(kisayol)))));
}
