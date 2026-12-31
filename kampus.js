// Yemekhane, kart ve bildirim pencereleri ile kampüs simgeleri.
import { h, ikon, dis, buyut, bicim, gunBasi, gunEkle, gunFarki, tost } from "./arac.js";
import { menuAl, PORTAL_ANA } from "./portal.js";
import { OturumKapali } from "./mail.js";
import { SAFARI } from "./ortam.js";
import { ISLEMLER } from "./islemler.js";

const KART = "https://kampuskart.itu.edu.tr/";
const HAREKET = "https://portal.itu.edu.tr/apps/profil/kart-hareketleri.aspx";
const KIMLIK = "https://portal.itu.edu.tr/apps/profil/kart-secimi.aspx";
// Geliştiricinin isteğe bağlı destek sayfası; hiçbir özellik buna bağlı değil.
export const KAHVE = ["Kahve ısmarla", "https://kreosus.com/yskirca", "kahve"];
const menuler = new Map();
let model;
export const kampusModeli = (m) => (model = m);

export const pencere = (kaynak, simge, baslik, ...ic) => {
  const kutu = document.getElementById("ayrinti");
  kutu.replaceChildren(h("header.pencereUst", ikon(simge), h("h2", baslik), h("button.simge", { type: "button", "aria-label": "Kapat", onclick: () => kutu.close() }, ikon("kapat"))), h("div.pencereIc", ...ic));
  buyut(kutu, kaynak);
};

export function yemekAc(kaynak) {
  const bugun = gunBasi(new Date());
  let gun = bugun, no = 0;
  const serit = h("div.gunSec", { role: "group", "aria-label": "Gün seç" }), icerik = h("div.ogunler", { "aria-live": "polite" });
  const ogun = (ad, simge, liste) => h("section", h("h3", ikon(simge), ad), liste.length ? h("ul.yemek", liste.map((y) => h("li", y))) : h("p.bosluk", "Menü yok."));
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
        else if (benim === no) return icerik.replaceChildren(h("p.bosluk", "Bu günün menüsü henüz yayınlanmamış."));
      }
      if (benim !== no) return;
      const m = menuler.get(istenen);
      icerik.replaceChildren(ogun("Öğle", "gunes", m.ogle), ogun("Akşam", "ay", m.aksam));
    } catch (hata) {
      if (benim !== no) return;
      icerik.replaceChildren(h("p.bosluk", hata instanceof OturumKapali || hata instanceof SyntaxError ? ["Portal oturumun kapanmış. ", dis(PORTAL_ANA, "Giriş yap"), ", sonra günü yeniden seç."] : "Menü alınamadı. Günü yeniden seç."));
    }
  };
  serit.append(...Array.from({ length: 14 }, (_, i) => gunEkle(bugun, i - 5)).map((g) => h("button", { type: "button", "data-gun": String(+g), "aria-label": bicim(g, { weekday: "long", day: "numeric", month: "long" }), onclick: () => { gun = g; goster(); } },
    h("span", gunFarki(bugun, g) === 0 ? "Bugün" : bicim(g, { weekday: "short" })), h("b", String(g.getDate())))));
  serit.addEventListener("keydown", (e) => {
    const komsu = { ArrowLeft: "previousElementSibling", ArrowRight: "nextElementSibling" }[e.key];
    const hedef = komsu && document.activeElement[komsu];
    if (hedef) { e.preventDefault(); hedef.focus({ preventScroll: true }); hedef.click(); }
  });
  pencere(kaynak, "yemek", "Yemekhane", serit, icerik);
  goster();
}

export function kartAc(kaynak) {
  const b = model.v.portal?.bakiye;
  pencere(kaynak, "kart", "Kart", h("p.buyukSayi", b != null ? `₺${b}` : "Bakiye okunamadı"),
    h("div.simgeler", dis(KART, h("i", ikon("ek2")), "Para yükle"), dis(HAREKET, h("i", ikon("liste")), "Hareketler"), dis(KIMLIK, h("i", ikon("kisi")), "Kimlik kartım")));
}

function bildirimAc(kaynak) {
  const liste = model.v.portal?.bildirimler ?? [];
  const dene = async (e) => {
    if (SAFARI) return tost(`Safari eklentilere bildirim izni vermiyor. ${model.v.arkaGorur ? "Yenilikler panel kapalıyken de simgede sayı olarak görünür." : "Yenilikler şimdilik yalnız panel açıkken kontrol ediliyor."} Son okuma: ${Object.entries(model.v.sureler ?? {}).map(([ad, sn]) => `${ad} ${sn} sn`).join(", ")}.`);
    const dugme = e.currentTarget;
    dugme.disabled = true;
    const yanit = await Promise.race([chrome.runtime.sendMessage({ hedef: "arka", tip: "dene" }).catch(() => null), new Promise((r) => setTimeout(r, 5000))]);
    dugme.disabled = false;
    tost(yanit?.tamam ? "Gönderildi. Ekranda çıkmadıysa Windows'ta Rahatsız etme açık olabilir." : yanit?.hata ?? "Eklentinin arka planı yanıt vermedi. brave://extensions sayfasından yeniden yükle.");
  };
  pencere(kaynak, "zil", "Bildirimler", liste.length ? h("ul.portalListe", liste.map((b) => h("li", h("b", b.baslik), h("p", b.ayrinti)))) : h("p.bosluk", "Bildirim yok."),
    h("div.dugmeler", h("button.ikincil", { type: "button", onclick: dene }, "Deneme bildirimi gönder")));
}

export const PENCERELER = [["Yemekhane", "yemek", yemekAc], ["Kart", "kart", kartAc], ["Bildirimler", "zil", bildirimAc]];
const TON = { "Panelde": 200, "Öğrenci işleri": 255, "Hizmetler": 155 };

// Bugün ekranının iki büyük simgesi
export const hizliSimgeler = () => h("div.hizli",
  h("button", { type: "button", stil: { "--ton": 50 }, onclick: (e) => yemekAc(e.currentTarget) }, ikon("yemek"), h("span", "Yemekhane")),
  h("button", { type: "button", stil: { "--ton": 200 }, onclick: (e) => kartAc(e.currentTarget) }, ikon("kart"), h("span", model.v.portal?.bakiye != null ? `₺${model.v.portal.bakiye}` : "Kart")));

const kisayol = ([metin, hedef, simge]) => {
  const ic = [h("i", ikon(simge)), metin];
  return typeof hedef === "function" ? h("button", { type: "button", onclick: (e) => hedef(e.currentTarget) }, ic) : hedef.startsWith("#") ? h("a", { href: hedef }, ic) : dis(hedef, ic);
};
export function kampusGorunumu(ek) {
  return h("div.kampus",
    h("div.simgeler", { stil: { "--ton": 30 } }, [...PENCERELER, ...(ek ? [ek] : [])].map(([ad, simge, ac]) => h("button", { type: "button", onclick: (e) => ac(e.currentTarget) }, h("i", ikon(simge)), ad)), dis(KAHVE[1], h("i", ikon(KAHVE[2])), KAHVE[0])),
    Object.entries(ISLEMLER).map(([ad, liste]) => h("section", h("h2", ad), h("div.simgeler", { stil: { "--ton": TON[ad] } }, liste.map(kisayol)))));
}
