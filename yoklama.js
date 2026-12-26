// Bir dersin yoklaması. Önce depodaki son hâl gösterilir, sonra Ninova'dan tazelenir.
import { h, dis } from "./arac.js";
import { yoklamaGetir, yoklamaOzeti, OturumKapali } from "./oku.js";
import { NINOVA } from "./ninova.js";

const DURUM = ["yok", "var"];
const kayit = {}, okundu = new Map();
const depodan = chrome.storage.local.get("yoklama").then(({ yoklama }) => { for (const [k, v] of Object.entries(yoklama ?? {})) kayit[k] ??= v; });

const saatDurumu = (x, s) => (x.durum === "belirsiz" ? "belirsiz" : DURUM[s]);
const birlestir = (liste) => (liste.length > 1 ? `${liste.slice(0, -1).join(", ")} ve ${liste.at(-1)}` : liste[0]);
const yokSaatleri = (x) => `${birlestir(x.saatler.flatMap((s, i) => (s ? [] : `${i + 1}.`)))} saat yok`;

function tablo(o) {
  const yarim = o.dersler.filter((x) => x.durum === "kismen");
  const gun = (i) => (o.gunler.length > 1 ? `, ${o.gunler[i]}` : "");
  const sayi = (sinif, n, ad) => n > 0 && h("span", h(`i.${sinif}`), `${n} saat ${ad}`);
  return [
    h("div.yokUst", h("strong", `%${o.oran}`), h("p.yokAnahtar", sayi("var", o.varSaat, "var"), sayi("yok", o.yokSaat, "yok"), sayi("belirsiz", o.belirsizSaat, o.tarihli ? "kaldı" : "belirsiz"))),
    o.gunler.map((ad, i) => h("section", o.gunler.length > 1 && h("h3", ad),
      h("ol.yokHaftalar", { "aria-label": `${ad} haftaları` }, o.dersler.filter((x) => x.gun === i).map((x) => {
        const yok = x.saatler.length - x.gelinen;
        const metin = `${x.no}. hafta: ${x.durum === "belirsiz" ? (o.tarihli ? "henüz yok" : "belirsiz") : [x.gelinen && `${x.gelinen} saat var`, yok && `${yok} saat yok`].filter(Boolean).join(", ")}`;
        return h(`li${x.durum === "yok" || x.durum === "kismen" ? ".eksik" : ""}${x.no === o.hafta ? ".buHafta" : ""}`, { "aria-current": x.no === o.hafta ? "date" : null, title: metin, "aria-label": metin }, h("b", String(x.no)), x.saatler.map((s) => h(`i.${saatDurumu(x, s)}`)));
      })))),
    yarim.length > 0 && h("section", h("h3", "Bir kısmına geldiğin haftalar"), h("ul.yokListe", yarim.map((x) => h("li", h("b", `${x.no}. hafta${gun(x.gun)}`), h("span", yokSaatleri(x)))))),
    o.belirsizSaat > 0 && h("p", o.tarihli ? `Kalan derslere gidersen %${o.enCok}, gitmezsen %${o.enAz}.` : `Belirsiz saatlerin hepsi yok çıkarsa oranın %${o.enAz} olur.`),
    h("p.yokNot", o.tarihli ? "Günü geçen ve 0 yazan ders yok sayılır. Hoca henüz girmediyse girince düzelir." : "Belirsiz: yok yazılmış ya da henüz girilmemiş olabilir, Ninova ayırmıyor."),
  ];
}

export function yoklamaIcerigi(ders) {
  if (!ders.url.startsWith(NINOVA)) return h("p.bosluk", "Bu dersin Ninova sınıfı yok.");
  const kok = h("div.yoklama", { "aria-live": "polite" });
  let sorun = null;
  const ciz = () => {
    const veri = kayit[ders.url], o = veri && yoklamaOzeti(veri, { bas: ders.dersBasi, bit: ders.dersSonu });
    kok.replaceChildren(...[
      sorun === "kapali" && h("p.bosluk", "Ninova oturumun kapanmış. ", dis(`${NINOVA}/Kampus1`, "Giriş yap"), ", sonra ", h("button.metinDugme", { type: "button", onclick: oku }, "yeniden dene"), "."),
      sorun === "hata" && h("p.bosluk", "Yoklama okunamadı. ", h("button.metinDugme", { type: "button", onclick: oku }, "Yeniden dene")),
      ...(o ? tablo(o).flat() : veri ? [h("p.bosluk", "Bu derse henüz yoklama girilmedi.")] : sorun ? [] : [h("div.iskelet", h("i"), h("i"), h("i"))]),
    ].filter(Boolean));
  };
  async function oku() {
    sorun = null;
    ciz();
    try {
      kayit[ders.url] = await yoklamaGetir(ders.url);
      okundu.set(ders.url, Date.now());
      await depodan;
      await chrome.storage.local.set({ yoklama: kayit });
    } catch (hata) {
      sorun = hata instanceof OturumKapali ? "kapali" : "hata";
    }
    ciz();
  }
  ciz();
  depodan.then(() => (Date.now() - (okundu.get(ders.url) ?? 0) > 60000 ? oku() : ciz()));
  return kok;
}
