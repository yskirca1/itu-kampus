// "Otomatik hazırla" penceresi: dersler ve boş kalacak günler seçilir, okula en az gün gidilen programlar altta canlı görünür.
// Hesap otoplan.js'te. Ders bilgisini ve plana yazmayı taslak.js verir.
import { cv, dilde } from "./dil.js";
import { h, ikon, saat, tost, onlineRozet } from "./arac.js";
import { pencere } from "./kampus.js";
import { planci, onlineMi, doluMu, bitirmeMi, gunListesi } from "./otoplan.js";
import { GUN_ADI } from "./onsart.js";

// Seçimler panel açıkken durur: pencere kapanıp açılınca baştan seçilmesin.
let donem = "", secili = new Map(), ekler = [], bos = 0, onlineDa = false, doluDa = false, sira = 0;
const bicimler = new Map(); // ders kodu ya da grup anahtarı -> "online" | "yuz"; yoksa fark etmez
const HOCALI = /^(ATA|TUR) /, hocalar = new Map(), hocaAcik = new Set(); // ders kodu -> istenen hocalar; tercihtir, sığmazsa başka hocaya geçilir
const gruplar = new Map(); // seçmeli grup -> { durum, dersler, kod }
let HAFTA, KISA;
dilde(() => { HAFTA = [0, 1, 2, 3, 4]; KISA = [cv("Pzt"), cv("Sal"), cv("Çar"), cv("Per"), cv("Cum"), cv("Cmt"), cv("Paz")]; });
const ve = (l) => (l.length < 2 ? l.join("") : cv`${l.slice(0, -1).join(", ")} ve ${l.at(-1)}`);
const gunYaz = (m) => ve(gunListesi(m).map((g) => GUN_ADI[g]));

// b: { donem, yeni, dersler: [{ kod, ad, alt, subeler, uyari, hazir }], gruplar: [{ anahtar, ad, al }], branslar, bransDersleri, planlar, aktif, koy, ceza, uyarilar }
export function otoAc(kaynak, b) {
  if (donem !== b.donem) {
    donem = b.donem; secili = new Map(); ekler = []; bos = 0; doluDa = false; gruplar.clear(); bicimler.clear(); hocalar.clear(); hocaAcik.clear();
    for (const x of b.dersler) if (x.hazir && !x.subeler.every(doluMu)) secili.set(x.kod, x);
  } else for (const x of b.dersler) if (secili.has(x.kod)) secili.set(x.kod, x); // kontenjanlar tazelenmiş olabilir
  sira = 0;
  const dersKutu = h("div.otoDersler"), secmeliKutu = h("div.otoSecmeli"), ekKutu = h("div.otoEk.formAlan"), gunKutu = h("div"), sonucKutu = h("div.otoSonuc", { "aria-live": "polite" });
  // Online / yüz yüze seçimi, derste iki tür şube de varsa sorulur ve yalnız o türün şubelerini bırakır.
  const hocaAdlari = (s) => (s.hoca ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  const karisik = (l) => l.some(onlineMi) && l.some((s) => !onlineMi(s));
  const bicimle = (x, anahtar) => { const t = bicimler.get(anahtar), l = t ? x.subeler.filter((s) => onlineMi(s) === (t === cv("online"))) : []; const y = l.length ? { ...x, subeler: l, hepsi: x.subeler } : x, h_ = y.subeler.filter((s) => hocaAdlari(s).some((ad) => hocalar.get(anahtar)?.has(ad)));
    return h_.length ? { ...y, subeler: h_, hocasiz: y.subeler } : y; };
  const bicimSec = (ad, anahtar, l) => karisik(l) && h("div.otoBicim", { role: "group", "aria-label": cv`${ad}: online ya da yüz yüze` }, [["", cv("Fark etmez")], [cv("online"), cv("Online")], ["yuz", cv("Yüz yüze")]].map(([id, yazi]) => {
    const s = id ? l.filter((x) => onlineMi(x) === (id === cv("online"))) : [];
    return h("button", { type: "button", "aria-pressed": String((bicimler.get(anahtar) ?? "") === id), onclick: (e) => { const no = [...e.currentTarget.parentElement.children].indexOf(e.currentTarget), satirNo = satirlar().indexOf(e.currentTarget.closest(".otoDers")); id ? bicimler.set(anahtar, id) : bicimler.delete(anahtar); degisti(); satirlar()[satirNo]?.querySelectorAll(".otoBicim button")[no]?.focus(); } },
      id === cv("online") && ikon("ekran"), yazi, id && h("small", s.every(doluMu) ? cv("dolu") : cv`${s.filter((x) => !doluMu(x)).length} boş şube`));
  }));
  // Hoca listesi seçilen türün (online / yüz yüze) şubelerinden çıkar.
  function hocaSec(x) {
    if (!HOCALI.test(x.kod)) return false;
    const t = bicimler.get(x.kod), uygun = x.subeler.filter((s) => !t || onlineMi(s) === (t === cv("online"))), l = new Map();
    for (const s of uygun) for (const ad of hocaAdlari(s)) l.set(ad, [...(l.get(ad) ?? []), s]);
    if (l.size < 2) return false;
    const istenen = hocalar.get(x.kod) ?? new Set(), secilen = [...l.keys()].filter((ad) => istenen.has(ad));
    const degis = (ad) => { istenen[istenen.has(ad) ? "delete" : "add"](ad); hocalar.set(x.kod, istenen); const no = satirlar().findIndex((e) => e.contains(document.activeElement)); degisti(); [...(satirlar()[no]?.querySelectorAll(".otoHocalar button") ?? [])].find((b_) => b_.dataset.hoca === ad)?.focus(); };
    return h("details.otoHoca", { open: hocaAcik.has(x.kod), ontoggle: (e) => hocaAcik[e.target.open ? "add" : "delete"](x.kod) },
      h("summary", h("span", secilen.length ? cv`Önce şu hocalar: ${ve(secilen)}` : cv("Hoca seç")), ikon("asagi")),
      h("div.otoHocalar", { role: "group", "aria-label": cv`${x.kod} için istediğin hocalar` }, [...l].sort(([a], [c]) => a.localeCompare(c, "tr")).map(([ad, s]) => h("button", { type: "button", "data-hoca": ad, "aria-pressed": String(istenen.has(ad)), onclick: () => degis(ad) }, ad, h("small", [s.every(doluMu) ? cv("dolu") : cv`${s.filter((y) => !doluMu(y)).length} boş şube`, !t && karisik(uygun) && !s.some(onlineMi) && cv("yüz yüze")].filter(Boolean).join(", "), !t && karisik(uygun) && s.some(onlineMi) && onlineRozet(s.every(onlineMi) ? cv("Online") : cv("Online da var")))))),
      b.bolum && h("small", cv`Yalnız bölümünün (${b.bolum}) alabildiği şubeler.`));
  }
  const satirlar = () => [...dersKutu.children, ...secmeliKutu.querySelectorAll(".otoDers")];
  const secilenler = () => [...[...secili.values()].map((x) => bicimle(x, x.kod)), ...[...gruplar.values()].filter((g) => g.acik && g.dersler?.length).map((g) => { const d = g.dersler.find((x) => x.kod === g.kod); return bicimle(d ?? { kod: g.ad, ad: "", grup: g, subeler: g.dersler.filter((x) => !g.haric.has(x.kod)).flatMap((x) => x.subeler) }, g.anahtar); })];
  const degisti = () => { sira = 0; doluDa = false; dersCiz(); hesapla(); };

  function satir(x, ek = false) {
    const var_ = secili.has(x.kod), dolu = x.subeler.every(doluMu), degis = () => { if (var_) { secili.delete(x.kod); if (ek) ekler = ekler.filter((e) => e !== x); } else secili.set(x.kod, x); degisti(); };
    const online = x.subeler.every(onlineMi);
    return h(`div.otoDers${var_ ? ".secili" : ""}`,
      h("label", h("input", { type: "checkbox", checked: var_, disabled: dolu && !var_, onchange: degis }), h("span", h("b", x.kod), " ", x.ad, h("small", [x.alt, cv`${x.subeler.length} şube`].filter(Boolean).join(", "), online && onlineRozet(cv("Hepsi online"))),
        x.uyari && h("small.otoUyari", x.uyari), dolu && h("small.otoUyari", cv("Kontenjan dolu. Yer açılmazsa kayıt olamazsın.")))),
      dolu && !var_ && h("button.ikincil", { type: "button", "aria-label": cv`${x.kod} yine de ekle`, onclick: degis }, cv("Yine de ekle")),
      var_ && bicimSec(x.kod, x.kod, x.subeler), var_ && hocaSec(x));
  }
  function grupSatir(g) {
    const s = gruplar.get(g.anahtar) ?? { ad: g.tur, kod: "", anahtar: g.anahtar, haric: new Set() }; // haric: "Başka ders bul" denince elenenler
    gruplar.set(g.anahtar, s);
    const yukle = async () => {
      s.durum = "okunuyor"; dersCiz();
      try { s.dersler = await g.al(); s.durum = ""; } catch { s.durum = "hata"; s.acik = false; }
      degisti();
    };
    const sec = s.acik && s.dersler?.length > 0 && h("select", { "aria-label": cv`${g.tur} için ders`, onchange: (e) => { s.kod = e.target.value; degisti(); } }, h("option", { value: "" }, cv("Programa en uygununu bul")), s.dersler.map((x) => h("option", { value: x.kod, selected: x.kod === s.kod }, `${x.kod} - ${x.ad}${x.subeler.every(doluMu) ? cv(" (kontenjan dolu)") : ""}`)));
    const alt = [g.alt, g.program, s.acik && s.dersler?.length > 0 && cv`${s.dersler.length} ders açılmış`].filter(Boolean).join(", ");
    return h(`div.otoDers${s.acik ? ".secili" : ""}`, h("label", h("input", { type: "checkbox", checked: !!s.acik, onchange: (e) => { s.acik = e.target.checked; if (s.acik && !s.dersler) yukle(); else degisti(); } }), h("span", h("b", g.tur), h("small", alt),
      s.durum === "okunuyor" ? h("small", cv("Dersler okunuyor")) : s.durum === "hata" ? h("small.otoUyari", cv("Dersler okunamadı, yeniden dene.")) : s.acik && s.dersler && !s.dersler.length ? h("small.otoUyari", cv("Bu gruptan açılan ve alabileceğin ders yok."))
        : s.acik && !s.kod && s.haric.size > 0 && h("small", cv`Elediklerin: ${[...s.haric].join(", ")}`))),
      sec, s.acik && !s.kod && s.haric.size > 0 && h("button.ikincil", { type: "button", onclick: () => { s.haric.clear(); degisti(); } }, cv("Hepsine yeniden bak")),
      s.acik && s.dersler?.length > 0 && bicimSec(g.tur, g.anahtar, s.dersler.filter((x) => (s.kod ? x.kod === s.kod : !s.haric.has(x.kod))).flatMap((x) => x.subeler)));
  }
  function dersCiz() {
    const odak = document.activeElement?.closest?.(".otoDers"), no = odak ? satirlar().indexOf(odak) : -1, tur = document.activeElement?.tagName;
    dersKutu.replaceChildren(...b.dersler.map((x) => satir(x)), ...ekler.map((x) => satir(x, true)));
    const sirali = b.gruplar.toSorted((x, y) => x.tur.localeCompare(y.tur, "tr")); // aynı tür alt alta
    secmeliKutu.replaceChildren(...(sirali.length ? [h("h3", cv("Seçmeli de almak ister misin?")), h("p.taslakNot", cv("Türünü işaretle, o gruptan programına en uygun ders bulunsun. Dersi kendin de seçebilirsin.")), h("div.otoDersler", sirali.map(grupSatir))] : []));
    if (no >= 0) (satirlar()[no]?.querySelector(tur === "SELECT" ? "select" : "input") ?? dersKutu.querySelector("input"))?.focus();
  }

  // Listede olmayan ders: branş, sonra ders.
  function ekCiz() {
    const ders = h("select", { "aria-label": cv("Eklenecek ders"), disabled: true }, h("option", { value: "" }, cv("Ders")));
    let l = [], istek = 0;
    const brans = h("select", { "aria-label": cv("Branş"), onchange: async (e) => {
      const no = ++istek; l = []; ders.disabled = true; ders.replaceChildren(h("option", { value: "" }, e.target.value ? cv("Okunuyor") : cv("Ders")));
      if (!e.target.value) return;
      try { l = await b.bransDersleri(Number(e.target.value)); } catch { if (no === istek) ders.firstChild.textContent = cv("Okunamadı"); return; }
      if (no !== istek) return;
      ders.replaceChildren(h("option", { value: "" }, l.length ? cv("Ders") : cv("Bölümüne açık ders yok")), ...l.map((x) => h("option", { value: x.kod }, `${x.kod} - ${x.ad}`)));
      ders.disabled = !l.length;
    } }, h("option", { value: "" }, cv("Branş")), b.branslar.map((x) => h("option", { value: x.id }, x.kod)));
    ders.addEventListener("change", () => {
      const x = l.find((y) => y.kod === ders.value);
      ders.value = "";
      if (!x || secili.has(x.kod)) return;
      if (!b.dersler.some((y) => y.kod === x.kod) && !ekler.some((y) => y.kod === x.kod)) ekler.push(x);
      if (!x.subeler.every(doluMu)) secili.set(x.kod, x);
      degisti();
    });
    ekKutu.replaceChildren(brans, ders);
  }

  const nedenYaz = (n, g) => {
    const gun = GUN_ADI[g];
    if (n.tur === "ders") { const hep = n.gunler.every((m) => m & (1 << g)); return hep ? cv`${n.ders.kod} dersinin ${n.ders.hepsi ? cv`${onlineMi(n.ders.subeler[0]) ? cv("online") : cv("yüz yüze")} şubelerinde` : n.gunler.length > 1 ? cv("bütün şubelerinde") : cv("tek seçeneğinde")} ${gun} var` : cv`${n.ders.kod} dersi yalnız ${ve([...new Set(n.gunler.map(gunYaz))].slice(0, 3))} günlerinde açılmış`; }
    if (n.tur === "ayni") return cv`${gun} olmazsa iki seçim için de aynı ders kalıyor`;
    if (n.tur === "ikili") return cv`${gun} olmazsa ${n.dersler[0].kod} ile ${n.dersler[1].kod} çakışıyor`;
    return cv`${gun} olmadan dersler sığmıyor`;
  };
  function gunCiz(durum, l) {
    const gunler = l.some((x) => x.subeler.some((s) => s.dilimler.some((z) => z.gun === 5))) ? [...HAFTA, 5] : HAFTA, kapali = gunler.filter((g) => !durum[g].olur);
    gunKutu.replaceChildren(
      h("div.gunSuz", { role: "group", "aria-label": cv("Boş kalsın istediğin günler") }, gunler.map((g) => h("button", { type: "button", "aria-pressed": String(!!(bos & (1 << g))), disabled: !durum[g].olur, title: durum[g].olur ? "" : nedenYaz(durum[g].neden, g), onclick: () => { bos ^= 1 << g; sira = 0; doluDa = false; hesapla(); gunKutu.querySelectorAll(".gunSuz button")[gunler.indexOf(g)]?.focus(); } }, GUN_ADI[g]))),
      kapali.length ? h("ul.otoNeden", kapali.map((g) => h("li", h("b", cv`${GUN_ADI[g]} boş kalamaz: `), `${nedenYaz(durum[g].neden, g)}.`))) : "",
      h("label.onay", h("input", { type: "checkbox", checked: onlineDa, onchange: (e) => { onlineDa = e.target.checked; sira = 0; hesapla(); } }), cv("Bu günlerde online ders de olmasın")));
  }

  function hesapla() {
    let l = secilenler(), hocasiz = [];
    if (!l.length) { gunCiz(Array(7).fill({ olur: true }), l); return sonucKutu.replaceChildren(h("p.taslakNot", cv("Almak istediğin dersleri seçince program burada çıkar."))); }
    // Hoca tercihi sığmıyorsa önce tek dersten, olmazsa hepsinden vazgeçilir. Gün tuşları tercihe takılmaz.
    const kur = (x) => planci(x, { ceza: b.ceza }), birak = (ler) => l.map((x) => (ler.includes(x) ? { ...x, subeler: x.hocasiz } : x)), tercihli = l.filter((x) => x.hocasiz), serbestP = kur(birak(tercihli));
    if (tercihli.length && !kur(l).sigar(bos, onlineDa)) { hocasiz = [...tercihli.map((x) => [x]), tercihli].find((ler) => kur(birak(ler)).sigar(bos, onlineDa)) ?? tercihli; l = birak(hocasiz); }
    const p = kur(l), tek = p.sigar(0, false);
    // Ders eklenince daha önce boş bırakılan gün artık olamıyorsa kişi gün tuşundan kaldırabilsin diye seçim korunur.
    gunCiz(tek && p.sigar(bos, onlineDa) ? serbestP.gunDurumu(bos, onlineDa) : Array(7).fill({ olur: true }), l);
    const { planlar, yarim } = p.hazirla(bos, onlineDa, doluDa);
    // Kontenjanı dolu bir şube gün sayısını düşürüyorsa söylenir; kişi isterse o program gösterilir.
    const gunSay = (x) => gunListesi(x.okul).length, dolulu = !doluDa && planlar.length ? p.hazirla(bos, onlineDa, true).planlar[0] : null, azalan = dolulu && gunSay(dolulu) < gunSay(planlar[0]) ? dolulu : null;
    if (!planlar.length) {
      const n = p.neden(tek ? bos : 0, tek && onlineDa), secimli = l.filter((x) => x.hepsi), serbest = secimli.length > 0 && planci(l.map((x) => (x.hepsi ? { ...x, subeler: x.hepsi } : x)), { ceza: b.ceza }).sigar(bos, onlineDa);
      return sonucKutu.replaceChildren(h("div.otoOlmaz", { role: "alert" }, h("b", cv("Bu seçimle program çıkmıyor")), h("p", tek ? (n.tur === "ders" ? cv`${n.ders.kod} dersinin boş bıraktığın günlere denk gelmeyen şubesi yok. ` : n.tur === "ikili" ? cv`${n.dersler[0].kod} ile ${n.dersler[1].kod} kalan günlerde çakışıyor. ` : cv("Dersler kalan günlere sığmıyor. ")) + cv("Boş günlerden birini kaldır.")
        : n.tur === "ayni" ? cv("İki seçimin için de aynı ders kalıyor. Birini çıkar.")
        : n.tur === "ikili" ? cv`${n.dersler[0].kod} ile ${n.dersler[1].kod} her şubesinde çakışıyor. Birini çıkar.` : cv("Bu derslerin hepsi aynı haftaya çakışmadan sığmıyor. Birini çıkar.")), serbest && h("p", cv`${ve(secimli.map((x) => x.kod))} için "Fark etmez" dersen program çıkıyor.`)));
    }
    sira = Math.min(sira, planlar.length - 1);
    const ciz = () => {
      const s = planlar[sira], okul = gunListesi(s.okul), ayri = s.online & ~s.okul, ortak = s.online & s.okul, saatsiz = s.subeler.filter((x) => !x.dilimler.length);
      const hedef = b.planlar.find((x) => !x.sayi) ?? b.planlar.find((x) => x.ad === b.aktif);
      const gunler = [...HAFTA, ...[5, 6].filter((g) => (s.okul | s.online) & (1 << g))];
      sonucKutu.replaceChildren(
        planlar.length < 2 ? "" : h("div.planSec", { role: "group", "aria-label": cv("Seçenekler") }, planlar.map((x, i) => h("button", { type: "button", "aria-pressed": String(i === sira), onclick: () => { sira = i; ciz(); sonucKutu.querySelectorAll(".planSec button")[i].focus(); } }, gunListesi(x.okul).map((g) => KISA[g]).join(", ") || cv("Hep online")))),
        h("h3", okul.length ? cv`Okula ${okul.length} gün: ${gunYaz(s.okul)}` : cv("Okula gitmen gerekmiyor")),
        h("p.taslakNot", [ayri && cv`Online: ${gunYaz(ayri)}, evden girersin.`, ortak && cv`Online dersin ${gunYaz(ortak)}, okulda olduğun güne denk geliyor.`, yarim && cv("Çok seçenek var, hepsine bakılamadı; daha iyisi olabilir.")].filter(Boolean).join(" ")),
        hocasiz.length ? h("p.otoUyari", { role: "status" }, cv`${ve(hocasiz.map((x) => x.kod))} için seçtiğin hocalar bu programa sığmadı, başka hocayla hazırlandı.`) : "",
        azalan || doluDa ? h("div.otoDolu", h("span", doluDa ? cv("Kontenjanı dolu şubeler de kullanılıyor. Yer açılmazsa o derse kayıt olamazsın.") : cv`${ve(azalan.subeler.filter(doluMu).map((x) => x.kod))} için dolu bir şube seçilirse okula ${gunSay(azalan)} gün yetiyor. Kontenjan açılması gerekir.`),
          h("button.ikincil", { type: "button", onclick: () => { doluDa = !doluDa; sira = 0; hesapla(); sonucKutu.querySelector(".otoDolu button")?.focus(); } }, doluDa ? cv("Yalnız boş yeri olanlar") : cv("Yine de göster"))) : "",
        h("div.otoHafta", { stil: { "--n": gunler.length } }, gunler.map((g) => { const z = s.subeler.flatMap((x) => x.dilimler.filter((y) => y.gun === g).map((y) => ({ x, y }))).sort((p_, q) => p_.y.bas - q.y.bas);
          return h(`div${s.okul & (1 << g) ? ".okul" : ""}`, h("b", GUN_ADI[g]), z.length ? z.map(({ x, y }) => h(`span${onlineMi(x) ? ".online" : ""}`, h("strong", x.kod), h("small", `${saat(y.bas)} – ${saat(y.bit)}`), onlineMi(x) && onlineRozet())) : h("small", cv("boş"))); })),
        h("ul.otoSube", s.subeler.map((x, i) => h("li", h("b", x.kod), h("span", x.ad, onlineMi(x) && onlineRozet(), h("small", [`CRN ${x.crn}`, !onlineMi(x) && karisik(l[i].hepsi ?? l[i].hocasiz ?? l[i].subeler) && cv("yüz yüze"), x.hoca, cv`${x.yazilan}/${x.kontenjan} kişi`].filter(Boolean).join(", ")), l[i].grup && h("small.otoSecildi", cv`${l[i].kod} için bulundu`), b.uyarilar(x).map((u) => h("small.otoUyari", u))),
          l[i].grup && new Set(l[i].subeler.map((y) => y.kod)).size > 1 && h("button.ikincil", { type: "button", "aria-label": cv`${x.kod} yerine başka ders bul`, onclick: () => { l[i].grup.haric.add(x.kod); degisti(); sonucKutu.querySelectorAll(".otoSube li")[i]?.querySelector("button")?.focus(); } }, cv("Başka ders bul"))))),
        ...[[saatsiz.filter(bitirmeMi), "p.taslakNot", (k) => cv`${k} haftalık saati olmayan bir ders: takvimde görünmez, çakışmaz ama plana ve CRN listesine eklenir.`], [saatsiz.filter((x) => !bitirmeMi(x)), "p.otoUyari", (k) => cv`Saati belli olmayan: ${k}. Saat açıklanınca çakışabilir.`]].filter(([x]) => x.length).map(([x, e, yaz]) => h(e, yaz(ve(x.map((y) => y.kod))))),
        h("div.dugmeler", h("button.ana", { type: "button", onclick: () => { b.koy(hedef.ad, s.subeler); document.getElementById("ayrinti").close(); tost(cv`Plan ${hedef.ad} hazır. Kaydı Kepler'de sen yaparsın.`); } }, hedef.sayi ? cv`Plan ${hedef.ad}'daki ${hedef.sayi} dersin yerine koy`.replace("Plan B'daki", "Plan B'deki").replace("Plan C'daki", "Plan C'deki") : cv`Plan ${hedef.ad}'ya koy`.replace("B'ya", "B'ye").replace("C'ya", "C'ye"))));
    };
    ciz();
  }

  dersCiz(); ekCiz();
  pencere(kaynak, "takvim", cv("Otomatik program"), h("div.oto",
    b.yeni !== true && h("p.otoBilgi", cv`Şu an ${b.donem || cv("yayındaki dönem")} şubeleri gösteriliyor. Yeni dönem yayınlanınca yeniden hazırla; gün ve CRN'ler değişir.`),
    h("div.otoSol", h("h3", cv("Hangi dersleri almak istiyorsun?")), b.dersler.length || b.gruplar.length ? false : h("p.taslakNot", cv("Kalan derslerin okunamadı. Dersleri aşağıdan kendin ekle.")), dersKutu, h("small.otoBaslik", cv("Listede yoksa ekle")), ekKutu, secmeliKutu),
    h("div.otoSag", h("h3", cv("Hangi günler okula gitmek istemiyorsun?")), h("p.taslakNot", cv("Seçmezsen en az güne sığdırılır.")), gunKutu,
    h("h3", cv("Programın")), sonucKutu)));
  hesapla();
}
