// Ders programı ve finallerin ortak gün-saat ızgarası.
import { cv, cvKayit, dilde } from "./dil.js";
import { h, ikon, saat, bicim, gunBasi, gunEkle, haftaGunu, onlineRozet } from "./arac.js";
import { finalOlayi } from "./veri.js";
import { gectiMi, programHaftasi } from "./vize.js";

let GUNLER;
dilde(() => { GUNLER = [cv("Pazartesi"), cv("Salı"), cv("Çarşamba"), cv("Perşembe"), cv("Cuma"), cv("Cumartesi"), cv("Pazar")]; });

// Çakışan olayları yan yana şeritlere dağıtır.
export function seritle(liste) {
  const sirali = [...liste].sort((a, b) => a.bas - b.bas || b.bit - a.bit);
  let kume = [], sonBitis = -1;
  const kapat = () => kume.forEach((o) => (o.seritSayisi = Math.max(...kume.map((x) => x.serit)) + 1));
  for (const o of sirali) {
    if (o.bas >= sonBitis) { kapat(); kume = []; }
    let s = 0;
    while (kume.some((x) => x.serit === s && x.bit > o.bas)) s++;
    o.serit = s;
    kume.push(o);
    sonBitis = Math.max(sonBitis, o.bit);
  }
  kapat();
  return sirali;
}

export function izgara(gunler, olaylar, ac, { ilk, son }, isik = "") {
  const simdi = new Date(), simdiDk = simdi.getHours() * 60 + simdi.getMinutes();
  const saatler = Array.from({ length: (son - ilk) / 60 + 1 }, (_, i) => ilk + i * 60);
  return h(`div.izgara${isik}`, { stil: { "--gun": gunler.length, "--saatler": (son - ilk) / 60 } },
    h("div.saatler", { "aria-hidden": "true" }, saatler.map((s) => h("span", { stil: { "--y": (s - ilk) / 60 } }, saat(s)))),
    gunler.map((g) => {
      const bugunku = seritle(olaylar.filter((o) => g.uyar(o)));
      return h(`section.gun${g.bugun ? ".bugun" : ""}${bugunku.length ? "" : ".bos"}`, { "aria-label": g.ad },
        h("header", h("b", g.ad), g.alt && h("span", g.alt)),
        h("div.sutun",
          g.bugun && simdiDk >= ilk && simdiDk <= son && h("i.simdi", { stil: { "--y": (simdiDk - ilk) / 60 } }),
          bugunku.map((o) => h(`button.olay.${o.tur}${o.gecti ? ".gecti" : ""}${o.sinif ?? ""}`, {
            type: "button", onclick: () => ac(o.asil ?? o),
            stil: {
              "--ton": o.ders.ton, "--y": (o.bas - ilk) / 60, "--boy": (o.bit - o.bas) / 60,
              "--serit": o.serit, "--seritler": o.seritSayisi,
            },
          }, h("span.olaySaat", o.tur === "vize" ? saat(o.bas) : `${saat(o.bas)} – ${saat(o.bit)}`), h("b", o.tur === "vize" ? cv`${o.ders.kod} vizesi` : o.ders.ad), h("span.olayAlt", o.tur === "vize" ? o.ders.ad : o.ders.kod), o.online ? onlineRozet() : o.yer && h("span.olayAlt", cvKayit(o.yer))))));
    }));
}

export const sinirlar = (olaylar) => ({
  ilk: Math.min(9 * 60, ...olaylar.map((o) => Math.floor(o.bas / 60) * 60)),
  son: Math.max(17 * 60, ...olaylar.map((o) => Math.ceil(o.bit / 60) * 60)),
});

// Eklenen vizeler ve "Vize ekle" düğmesi.
function vizeUst(model, ac, vizeEkle) {
  const gelecek = model.vizeler.filter((v) => !gectiMi(v));
  return h("div.programUst", gelecek.length > 0 && h("div.vizeSerit", { role: "group", "aria-label": cv("Vizelerin") }, gelecek.map((v) => h("button", { type: "button", stil: { "--ton": v.ders.ton }, onclick: () => ac(v) },
    h("b", cv`${v.ders.kod} vizesi`), h("span", `${bicim(v.gun, { weekday: "short", day: "numeric", month: "long" })}${v.bas == null ? "" : ` ${saat(v.bas)}`}`)))),
    h("button.ikincil.vizeEkle", { type: "button", onclick: (e) => vizeEkle(e.currentTarget) }, ikon("arti"), cv("Vize ekle")));
}

export function dersProgrami(model, ac, vizeEkle) {
  const { ilk: pzt, gunSayisi: haftaBoyu } = programHaftasi(model), ust = vizeUst(model, ac, vizeEkle); // ana sayfadaki hafta
  const olaylar = model.simdiki.flatMap((ders) => ders.dilimler.map((z) => ({ tur: "ders", ders, ...z })));
  olaylar.push(...model.vizeler.filter((v) => v.bas != null && v.gun >= pzt && v.gun < gunEkle(pzt, 7)).map((v) => ({ ...v, gun: haftaGunu(v.gun), asil: v })));
  const saatsiz = model.simdiki.filter((d) => d.programda && !d.dilimler.length);
  if (!olaylar.length) return h("p.bosluk", cv("Ders programı Kepler'den henüz okunmadı. Yenile'ye basıp bir dakika bekle."));
  const gunSayisi = Math.max(haftaBoyu, ...olaylar.map((o) => o.gun + 1));
  // Sınav haftasında tarihler yazılır. Gelecek hafta gösteriliyorsa bugün işaretlenmez, yoksa o günün sınavı bugünmüş gibi durur.
  const sinavli = haftaBoyu === 7, bugun = sinavli && pzt > new Date() ? -1 : haftaGunu(new Date());
  const gunler = GUNLER.slice(0, gunSayisi).map((ad, i) => ({ ad, alt: sinavli && bicim(gunEkle(pzt, i), { day: "numeric", month: "long" }), bugun: i === bugun, uyar: (o) => o.gun === i }));
  return h("div", ust, izgara(gunler, olaylar, ac, sinirlar(olaylar), bugun === -1 ? ".solIsik" : bugun < gunSayisi ? "" : bugun === 6 ? ".solIsik" : ".sagIsik"),
    saatsiz.length > 0 && h("div.saatsiz", h("h3", cv("Programda saati olmayanlar")),
      saatsiz.map((d) => h("a.cip", { href: `#ders/${encodeURIComponent(d.url)}`, stil: { "--ton": d.ton } }, `${d.kod} ${d.ad}`))));
}

// Dönem bitince kalan vizeler de burada, finallerle aynı haftalarda durur.
export function finalTakvimi(model, ac, vizeEkle) {
  const vizeler = model.donemBitti ? model.vizeler.filter((v) => !gectiMi(v)) : [], ust = model.donemBitti && vizeUst(model, ac, vizeEkle);
  if (!model.finaller.length && !vizeler.length) return h("div", ust, h("p.bosluk", cv("Final takvimi henüz açıklanmamış ya da okunmamış. Açıklanınca burada görünecek.")));
  const simdi = new Date();
  const olaylar = [...model.finaller.map((d) => ({ ...finalOlayi(d), gecti: d.final.bit < simdi })), ...vizeler].sort((a, b) => a.gun - b.gun);
  const ortak = sinirlar(olaylar.filter((o) => o.bas != null));
  const pazartesi = (t) => gunEkle(t, -haftaGunu(t));
  const son = olaylar.at(-1).gun, haftalar = [];
  for (let p = pazartesi(olaylar[0].gun); p <= son; p = gunEkle(p, 7)) haftalar.push(p);
  return h("div", ust, h("div.haftalar", haftalar.map((p, i) => {
    const hepsi = olaylar.filter((o) => o.gun >= p && o.gun < gunEkle(p, 7)), buHafta = hepsi.filter((o) => o.bas != null);
    const gunSayisi = hepsi.length ? 7 : 5, finaller = hepsi.filter((o) => o.tur === "final").length, vize = hepsi.length - finaller;
    const gunler = Array.from({ length: gunSayisi }, (_, g) => {
      const t = gunEkle(p, g);
      return { ad: GUNLER[g], alt: bicim(t, { day: "numeric", month: "long" }), bugun: +t === +gunBasi(simdi), uyar: (o) => +o.gun === +t };
    });
    const son = gunEkle(p, gunSayisi - 1);
    return h("section", h("h2.haftaBaslik", cv`${i + 1}. hafta`, h("span",
      `${bicim(p, { day: "numeric", month: "long" })} – ${bicim(son, { day: "numeric", month: "long" })}, ${[finaller && cv`${finaller} final`, vize && cv`${vize} vize`].filter(Boolean).join(", ") || cv("final yok")}`)),
      izgara(gunler, buHafta, ac, ortak, i === 0 && p > simdi ? ".solIsik" : ""));
  })));
}
