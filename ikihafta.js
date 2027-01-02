// Ana sayfadaki "Önümüzdeki 2 hafta": pazartesiden başlayan iki hafta. Hafta içi bu hafta ve gelecek hafta,
// hafta sonu sonraki iki hafta; bugün ya da yarın ödev veya final varsa bu hafta da üstte kalır. Günlerde yazı yoktur, yalnız işaret:
// ders renkli nokta, ödev ve final renkli simge, akademik takvim gri simge. Yazı seçilen günün altında çıkar.
import { cv, cvKayit, dilde } from "./dil.js";
import { h, ikon, bicim, gunBasi, gunEkle, haftaGunu, saat } from "./arac.js";
import { olaylar, saatsizVizeler } from "./veri.js";
import { odevListesi } from "./odev.js";
import { odevAdresi } from "./odevler.js";
import { akademikOku } from "./akademik.js";

let HAFTA;
dilde(() => { HAFTA = [cv("Pzt"), cv("Sal"), cv("Çar"), cv("Per"), cv("Cum"), cv("Cmt"), cv("Paz")]; });
let secili = null, akademik = null;

export function ikiHafta(model, ac) {
  const kok = h("div.ikiHafta");
  const bugun = gunBasi(new Date()), hg = haftaGunu(bugun), pazartesi = gunEkle(bugun, -hg);
  const dersler = [...saatsizVizeler(model, bugun, 21), ...olaylar(model, bugun, 21)];
  // Yüklenen ya da "Hallettim" denen ödev artık yapılacak iş değildir.
  const odevler = odevListesi(model.v).filter((o) => o.bitis && !o.yuklu && !o.halledildi && o.bitis > new Date());

  const buHafta = gunEkle(pazartesi, 7), acilVar = dersler.some((x) => x.tur !== "ders" && x.gun < buHafta) || odevler.some((x) => x.bitis < buHafta);
  const ilkGun = hg > 4 && !acilVar ? buHafta : pazartesi;
  const gunler = Array.from({ length: hg > 4 && acilVar ? 21 : 14 }, (_, i) => gunEkle(ilkGun, i));
  const gununIsleri = (g) => {
    if (g < bugun) return { ders: [], is: [] };
    const t = +g, o = dersler.filter((x) => +x.gun === t);
    return {
      ders: o.filter((x) => x.tur === "ders"),
      is: [
        ...o.filter((x) => x.tur === "final").map((x) => ({ tur: "final", ton: x.ders.ton, ad: cv`${x.ders.kod} finali`, alt: [saat(x.bas), cvKayit(x.yer)].filter(Boolean).join(", "), ac: () => ac(x) })),
        ...o.filter((x) => x.tur === "vize").map((x) => ({ tur: "vize", ton: x.ders.ton, ad: cv`${x.ders.kod} vizesi`, alt: [x.bas == null ? cv("saati belli değil") : saat(x.bas), x.yer].filter(Boolean).join(", "), ac: () => ac(x) })),
        ...odevler.filter((x) => +gunBasi(x.bitis) === t).map((x) => { const d = model.bul.get(x.ders); return { tur: "odev", ton: d?.ton ?? 262, ad: x.baslik, alt: [d?.kod, cv`son saat ${saat(x.bitis.getHours() * 60 + x.bitis.getMinutes())}`].filter(Boolean).join(", "), href: odevAdresi(x) }; }),
        // Uzun süren işin yalnız ilk ve son günü işaretlenir.
        ...(akademik ?? []).filter((x) => x.bas === t || x.bit === t).map((x) => ({ tur: "itu", ad: x.bas !== x.bit ? `${x.bit === t ? cv("Son gün") : cv("Başlıyor")}: ${x.ad}` : x.ad, alt: cv("Akademik takvim"), href: "#takvim/akademik" })),
      ],
    };
  };
  const SIMGE = { final: "mezun", vize: "mezun", odev: "odev", itu: "takvim" }, AD = { final: "final", vize: cv("vize"), odev: cv("ödev"), itu: cv("akademik takvim") };
  const satir = (x) => {
    const ic = [h(`i.isaret.${x.tur}`, { stil: { "--ton": x.ton ?? 262 } }, ikon(SIMGE[x.tur])), h("span", h("b", x.ad), h("small", x.alt))];
    return h("li", x.ac ? h("button", { type: "button", onclick: x.ac }, ic) : h("a", { href: x.href }, ic));
  };

  function ciz(odakla) {
    const isler = gunler.map(gununIsleri), onemli = isler.findIndex((x) => x.is.some((y) => y.tur !== "itu")), ilk = onemli < 0 ? isler.findIndex((x) => x.is.length) : onemli;
    let no = secili == null ? -1 : gunler.findIndex((g) => +g === secili);
    if (no < 0) no = ilk >= 0 ? ilk : Math.max(0, gunler.findIndex((g) => g >= bugun));
    const { is, ders } = isler[no], g = gunler[no];
    kok.replaceChildren(h("div.ihTakvim",
      h("div.ihBaslik", { "aria-hidden": "true" }, HAFTA.map((x) => h("span", x))),
      h("div.ihGunler", { role: "group", "aria-label": cv("Önümüzdeki iki hafta") }, gunler.map((x, i) => {
        const o = isler[i], say = Object.entries(Object.groupBy(o.is, (y) => y.tur)).map(([t, l]) => `${l.length} ${AD[t]}`);
        // Aynı günde çok akademik iş tek simge olur; ödev ve final ayrı ayrı durur.
        const isaret = [...o.is.filter((y) => y.tur !== "itu"), ...o.is.filter((y) => y.tur === "itu").slice(0, 1)];
        return h(`button.ihGun${+x === +bugun ? ".bugun" : x < bugun ? ".gecti" : ""}${haftaGunu(x) > 4 ? ".tatil" : ""}`, { type: "button", disabled: x < bugun, "aria-pressed": String(i === no), title: o.is.map((y) => y.ad).join("\n") || null,
          "aria-label": [bicim(x, { weekday: "long", day: "numeric", month: "long" }), ...say, o.ders.length && cv`${o.ders.length} ders`].filter(Boolean).join(", "), onclick: () => { secili = +x; ciz(i); } },
        h("b", String(x.getDate())), h("span.ihIsaret", isaret.slice(0, isaret.length > 2 ? 1 : 2).map((y) => h(`i.isaret.${y.tur}`, { stil: { "--ton": y.ton ?? 262 } }, ikon(SIMGE[y.tur]))), isaret.length > 2 && h("small", `+${isaret.length - 1}`)),
        h("span.ihDers", o.ders.slice(0, 5).map((y) => h("i", { stil: { "--ton": y.ders.ton } }))));
      }))),
      h("div.ihSecili", { "aria-live": "polite" }, h("p", h("b", +g === +bugun ? cv("Bugün") : +g === +gunEkle(bugun, 1) ? cv("Yarın") : bicim(g, { weekday: "long", day: "numeric", month: "long" })), ders.length > 0 && h("small", cv`${ders.length} ders`)),
        is.length ? h("ul", is.slice(0, 3).map(satir), is.length > 3 && h("li", h("small", cv`${is.length - 3} iş daha var`))) : h("small", ilk < 0 ? cv("İki hafta içinde ödev, final ya da takvim işi yok.") : cv("Bu gün için ödev, final ya da takvim işi yok."))));
    if (odakla != null) kok.querySelectorAll(".ihGun")[odakla].focus();
  }
  ciz();
  if (!akademik) akademikOku((l) => { akademik = l; if (kok.isConnected) ciz(); });
  return kok;
}
