// Bir dersin yoklaması. Önce depodaki son hâl gösterilir, sonra Kepler'den ve Ninova'dan tazelenir.
// Hangi haftanın girildiğini Kepler söyler; Ninova girilmemiş haftayı da 0 gösterir.
import { cv, yuzdeYaz, cvGun } from "./dil.js";
import { KEPLER_GIRIS } from "./ortam.js";
import { h, dis } from "./arac.js";
import { yoklamaGetir, yoklamaOzeti, yoklamaKur, OturumKapali } from "./oku.js";
import { keplerYoklamaAl, OBS_GIRIS } from "./obs.js";
import { OturumKapali as KeplerKapali } from "./mail.js";
import { NINOVA } from "./ninova.js";

const DURUM = [cv("yok"), "var"];
const kayit = {}, kepler = {}, okundu = new Map();
const depodan = chrome.storage.local.get(["yoklama", "keplerYoklama"]).then((v) => { for (const [k, x] of Object.entries(v.yoklama ?? {})) kayit[k] ??= x; for (const [k, x] of Object.entries(v.keplerYoklama ?? {})) kepler[k] ??= x; });
chrome.storage.onChanged.addListener((x) => { if (x?.keplerYoklama?.newValue) Object.assign(kepler, x.keplerYoklama.newValue); });

const saatDurumu = (x, s) => (x.durum === "belirsiz" ? "belirsiz" : DURUM[s]);
const birlestir = (liste) => (liste.length > 1 ? cv`${liste.slice(0, -1).join(", ")} ve ${liste.at(-1)}` : liste[0]);
const yokSaatleri = (x) => cv`${birlestir(x.saatler.flatMap((s, i) => (s ? [] : `${i + 1}.`)))} saat yok`;

function tablo(o) {
  const yarim = o.dersler.filter((x) => x.durum === "kismen");
  const gun = (i) => (o.gunler.length > 1 ? `, ${cvGun(o.gunler[i])}` : "");
  const sayi = (sinif, n, ad) => n > 0 && h("span", h(`i.${sinif}`), cv`${n} saat ${ad}`);
  return [
    h("div.yokUst", h("strong", yuzdeYaz(o.oran)), h("p.yokAnahtar", sayi("var", o.varSaat, cv("var")), sayi("yok", o.yokSaat, cv("yok")), sayi("belirsiz", o.belirsizSaat, o.kesin ? cv("girilmedi") : o.tarihli ? cv("kaldı") : cv("belirsiz")))),
    o.gunler.map((ad, i) => h("section", o.gunler.length > 1 && h("h3", cvGun(ad)),
      h("ol.yokHaftalar", { "aria-label": cv`${cvGun(ad)} haftaları` }, o.dersler.filter((x) => x.gun === i).map((x) => {
        const yok = x.saatler.length - x.gelinen;
        const metin = cv`${x.no}. hafta: ${x.durum === "belirsiz" ? (o.kesin ? cv("girilmedi") : o.tarihli ? cv("henüz yok") : cv("belirsiz")) : [x.gelinen && cv`${x.gelinen} saat var`, yok && cv`${yok} saat yok`].filter(Boolean).join(", ")}`;
        return h(`li${x.durum === "yok" || x.durum === "kismen" ? ".eksik" : ""}${x.no === o.hafta ? ".buHafta" : ""}`, { "aria-current": x.no === o.hafta ? "date" : null, title: metin, "aria-label": metin }, h("b", String(x.no)), x.saatler.map((s) => h(`i.${saatDurumu(x, s)}`)));
      })))),
    yarim.length > 0 && h("section", h("h3", cv("Bir kısmına geldiğin haftalar")), h("ul.yokListe", yarim.map((x) => h("li", h("b", cv`${x.no}. hafta${gun(x.gun)}`), h("span", yokSaatleri(x)))))),
    o.belirsizSaat > 0 && h("p", o.kesin ? cv`Girilmeyenlerin hepsi var yazılırsa %${o.enCok}, yok yazılırsa %${o.enAz}.` : o.tarihli ? cv`Kalan derslere gidersen %${o.enCok}, gitmezsen %${o.enAz}.` : cv`Belirsiz saatlerin hepsi yok çıkarsa oranın %${o.enAz} olur.`),
    h("p.yokNot", o.kesin ? cv`${o.genel ? cv`Dersin genel katılımı %${Math.round(o.genel)}. ` : ""}Boş kutulara hoca henüz yoklama girmedi.` : o.tarihli ? cv("Günü geçen ve 0 yazan ders yok sayılır. Hoca henüz girmediyse girince düzelir.") : cv("Belirsiz: yok yazılmış ya da henüz girilmemiş olabilir, Ninova ayırmıyor.")),
  ];
}

export function yoklamaIcerigi(ders) {
  const ninovali = ders.url.startsWith(NINOVA);
  const kok = h("div.yoklama", { "aria-live": "polite" });
  let sorun = null, keplerKapali = false;
  const ciz = () => {
    const veri = yoklamaKur(kayit[ders.url], kepler[ders.crn]), o = veri && yoklamaOzeti(veri, { bas: ders.dersBasi, bit: ders.dersSonu });
    const yeniden = (ad) => h("button.metinDugme", { type: "button", onclick: oku }, ad);
    kok.replaceChildren(...[
      keplerKapali && h("p.bosluk", cv("Hangi haftaların girildiğini görmek için "), dis(OBS_GIRIS, KEPLER_GIRIS), cv(", sonra "), yeniden(cv("yeniden dene")), "."),
      sorun === "kapali" && !kepler[ders.crn] && h("p.bosluk", cv("Ninova oturumun kapanmış. "), dis(`${NINOVA}/Kampus1`, cv("Giriş yap")), cv(", sonra "), yeniden(cv("yeniden dene")), "."),
      sorun === "hata" && h("p.bosluk", cv("Yoklama okunamadı. "), yeniden(cv("Yeniden dene"))),
      ...(o ? tablo(o).flat() : veri ? [h("p.bosluk", cv("Bu derse henüz yoklama girilmedi."))] : sorun || !ninovali ? [!ninovali && h("p.bosluk", cv("Bu dersin yoklaması bulunamadı."))] : [h("div.iskelet", h("i"), h("i"), h("i"))]),
    ].filter(Boolean));
  };
  async function oku() {
    sorun = null; keplerKapali = false;
    ciz();
    await depodan;
    const no = kepler[ders.crn]?.no;
    const [n, k] = await Promise.allSettled([ninovali ? yoklamaGetir(ders.url) : null, no ? keplerYoklamaAl(no) : null]);
    if (n.value) kayit[ders.url] = n.value;
    if (k.value) kepler[ders.crn] = k.value;
    if (n.value || k.value) { okundu.set(ders.url, Date.now()); await chrome.storage.local.set({ ...(n.value && { yoklama: kayit }), ...(k.value && { keplerYoklama: { ...kepler } }) }); }
    if (n.reason) sorun = n.reason instanceof OturumKapali ? "kapali" : "hata";
    if (k.reason) { if (k.reason instanceof KeplerKapali) keplerKapali = true; else sorun = "hata"; }
    if (!no && !ders.eski) keplerKapali = (await chrome.storage.local.get("oturumKepler")).oturumKepler === false;
    ciz();
  }
  ciz();
  depodan.then(() => (Date.now() - (okundu.get(ders.url) ?? 0) > 60000 ? oku() : ciz()));
  return kok;
}
