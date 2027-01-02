// Vize ekleme penceresi ve sağ alttaki sınav uyarıları.
import { cv, cvKayit, YEREL } from "./dil.js";
import { h, ikon, bicim, saat, gunBasi, gunEkle, gunFarki, haftaGunu, tost } from "./arac.js";
import { pencere } from "./kampus.js";
import { gunOku, gunYaz, saatOku, sinavListesi, gectiMi, asama } from "./vize.js";

const oku = async (k) => (await chrome.storage.local.get(k))[k];
export const sinavAdi = (s) => (s.tur === "final" ? cv`${s.ders.kod} finali` : cv`${s.ders.kod} vizesi`);
export const sinavSaati = (s) => (s.bas == null ? cv("saati belli değil") : saat(s.bas));
export function kalanGun(s) { const k = gunFarki(new Date(), s.gun); return k <= 0 ? cv("bugün") : k === 1 ? cv("yarın") : cv`${k} gün sonra`; }
const uzunGun = (t) => bicim(t, { weekday: "long", day: "numeric", month: "long" });

// Tek gün seçilen aylık takvim. Geçmiş günler seçilemez.
function gunTakvimi(secili, sec) {
  const bugun = gunBasi(new Date()), kok = h("div.aralikTakvim.tekGun", { role: "group", "aria-label": cv("Vize günü") });
  let ay = new Date((secili ?? bugun).getFullYear(), (secili ?? bugun).getMonth(), 1);
  const ciz = (odak) => {
    const ilk = gunEkle(ay, -haftaGunu(ay)), son = new Date(ay.getFullYear(), ay.getMonth() + 1, 0), n = Math.ceil((haftaGunu(ay) + son.getDate()) / 7) * 7;
    const git = (k) => h("button.simge", { type: "button", "data-git": k, "aria-label": k < 0 ? cv("Önceki ay") : cv("Sonraki ay"), disabled: k < 0 && ay <= bugun,
      onclick: () => { ay = new Date(ay.getFullYear(), ay.getMonth() + k, 1); ciz(`[data-git="${k}"]`); } }, ikon(k < 0 ? "sol" : "sag"));
    kok.replaceChildren(h("div.aralikAy", git(-1), h("b", { "aria-live": "polite" }, bicim(ay, { month: "long", year: "numeric" })), git(1)),
      h("div.aralikGunler", [cv("Pzt"), cv("Sal"), cv("Çar"), cv("Per"), cv("Cum"), cv("Cmt"), cv("Paz")].map((x) => h("span", x)), Array.from({ length: n }, (_, i) => {
        const g = gunEkle(ilk, i), bu = +g === +secili;
        return g.getMonth() !== ay.getMonth() ? h("i") : h(`button${+g === +bugun ? ".bugun" : ""}${bu ? ".uc" : ""}`, { type: "button", "data-gun": String(+g), disabled: g < bugun, "aria-pressed": String(bu), "aria-label": uzunGun(g),
          onclick: () => { secili = g; sec(g); ciz(`[data-gun="${+g}"]`); } }, String(g.getDate()));
      })));
    if (odak) kok.querySelector(odak)?.focus({ preventScroll: true });
  };
  ciz();
  return kok;
}

// kayit verilirse o vize düzenlenir.
export function vizeAc(kaynak, model, kayit) {
  const dersler = model.simdiki.filter((d) => d.programda), kutu = document.getElementById("ayrinti");
  const duzenle = (k) => vizeAc(null, model, k);
  if (!dersler.length) return pencere(kaynak, "takvim", cv("Vize ekle"), h("p.bosluk", cv("Derslerin Kepler'den okununca buradan vize ekleyebilirsin.")));
  let gun = kayit ? gunOku(kayit.gun) : null;
  const ders = h("select", { id: "vizeDers", disabled: !!kayit }, !kayit && h("option", { value: "" }, cv("Ders seç")), dersler.map((d) => h("option", { value: d.url, selected: !!kayit && ((kayit.crn && d.crn === kayit.crn) || d.url === kayit.url) }, `${d.kod} ${d.ad}`)));
  const bas = h("input", { id: "vizeSaat", type: "text", inputmode: "numeric", placeholder: "13:30", autocomplete: "off", maxlength: "5", value: kayit?.bas != null ? saat(kayit.bas) : "" });
  const yer = h("input", { id: "vizeYer", type: "text", placeholder: cv("Örneğin MED A11"), autocomplete: "off", maxlength: "80", value: kayit?.yer ?? "" });
  const hata = h("p.odevHata", { role: "alert" }), liste = h("section.vizeListe");
  const kaydet = async (e) => {
    e.preventDefault();
    const d = dersler.find((x) => x.url === ders.value), dk = saatOku(bas.value);
    hata.textContent = !d ? cv("Dersi seç.") : !gun ? cv("Takvimden vize gününü seç.") : Number.isNaN(dk) ? cv("Saati 13:30 gibi yaz ya da boş bırak.") : "";
    if (hata.textContent) return;
    const yeni = { id: kayit?.id ?? crypto.randomUUID().slice(0, 8), crn: d.crn, url: d.url, kod: d.kod, gun: gunYaz(gun), bas: dk, yer: yer.value.trim() };
    await chrome.storage.local.set({ sinavlar: [...(await oku("sinavlar") ?? []).filter((x) => x.id !== yeni.id), yeni] });
    // Bir haftadan yakınsa uyarı sonraki taramayı beklemeden çıkar; ayrıca masaüstü bildirimi gitmez, zaten şimdi yazdı.
    const a = asama({ gun }), anahtar = `vize-${yeni.id}-${yeni.gun}`;
    if (a) await chrome.storage.local.set({ sinavUyari: { ...await oku("sinavUyari"), [anahtar]: { asama: a, gizli: false } } });
    tost(cv`${d.kod} vizesi ${uzunGun(gun)} gününe eklendi.`);
    vizeAc(null, model);
  };
  const listele = async () => {
    const l = (await oku("sinavlar") ?? []).filter((k) => gunOku(k.gun) >= gunBasi(new Date()) && dersler.some((d) => (k.crn && d.crn === k.crn) || d.url === k.url)).sort((a, b) => a.gun.localeCompare(b.gun));
    liste.replaceChildren(...(l.length ? [h("h3", cv("Eklediğin vizeler")), h("ul", l.map((k) => h("li", h("span", h("b", k.kod), h("small", [uzunGun(gunOku(k.gun)), k.bas == null ? cv("saati belli değil") : saat(k.bas), k.yer].filter(Boolean).join(", "))),
      h("button.simge", { type: "button", title: cv("Düzenle"), "aria-label": cv`${k.kod} vizesini düzenle`, onclick: () => duzenle(k) }, ikon("yaz")),
      h("button.simge", { type: "button", title: cv("Sil"), "aria-label": cv`${k.kod} vizesini sil`, onclick: async () => { if (await vizeSil(k)) listele(); } }, ikon("cop")))))] : []));
  };
  const sor = h("input", { type: "checkbox", checked: model.v.vizeSor !== false, onchange: (e) => chrome.storage.local.set({ vizeSor: (model.v.vizeSor = e.target.checked) }) });
  pencere(kaynak, "takvim", kayit ? cv`${kayit.kod} vizesini düzenle` : cv("Vize ekle"), !kayit && liste, h("form.vizeForm", { onsubmit: kaydet },
    h("div.formAlan", h("label", { for: "vizeDers" }, cv("Ders")), ders),
    gunTakvimi(gun, (g) => { gun = g; hata.textContent = ""; }),
    h("div.vizeIki", h("div.formAlan", h("label", { for: "vizeSaat" }, cv("Saat")), bas), h("div.formAlan", h("label", { for: "vizeYer" }, cv("Yer")), yer)),
    h("p.taslakNot", cv("Saati ve yeri belli değilse boş bırak, öğrenince düzenlersin.")), hata,
    h("div.dugmeler", h("button.ana", { type: "submit" }, kayit ? cv("Kaydet") : cv("Ekle")), kayit && h("button.ikincil", { type: "button", onclick: () => vizeAc(null, model) }, cv("Vazgeç")))),
    !kayit && h("label.ayarSatir.vizeSor", sor, h("span", cv("Dönem içinde her hafta bana vize tarihlerini sor"))));
  kutu.querySelector(".pencereIc").scrollTop = 0;
  if (!kayit) listele();
}

export async function vizeSil(k) {
  if (!confirm(cv`${k.kod} vizesi silinsin mi?`)) return false;
  await chrome.storage.local.set({ sinavlar: (await oku("sinavlar") ?? []).filter((x) => x.id !== k.id) });
  return true;
}

// ---- Sağ alttaki uyarı. Hatırlatma bildirimiyle birlikte çıkar, "Gizle" denene ya da sınav bitene kadar durur. ----
export const gorunurMu = (v, anahtar) => { const u = v.sinavUyari?.[anahtar]; return !!u && !u.gizli; };
export async function hatirlat(anahtar, acik) {
  const u = await oku("sinavUyari") ?? {};
  await chrome.storage.local.set({ sinavUyari: { ...u, [anahtar]: { ...u[anahtar], gizli: !acik } } });
}
export const hatirlatSecimi = (v, s) => !gectiMi(s) && h("label.ayarSatir.hatirlat", h("input", { type: "checkbox", checked: gorunurMu(v, s.anahtar), onchange: (e) => hatirlat(s.anahtar, e.target.checked) }),
  h("span", h("b", cv("Bana hatırlat")), h("small", cv("Sınav bitene kadar sağ altta durur."))));

// Uyarıya basınca: bu hafta ve gelecek hafta. Sınav günleri dersin renginde yanıp söner; basılan günün sınavları altta yazar.
function sinavTakvimi(kaynak, model, ilkSinav, ac) {
  const bugun = gunBasi(new Date()), ilk = gunEkle(bugun, -haftaGunu(bugun)), hepsi = sinavListesi(model);
  const gunler = Array.from({ length: 14 }, (_, i) => { const g = gunEkle(ilk, i); return { g, l: hepsi.filter((s) => +s.gun === +g) }; });
  const acik = new Set(hepsi.filter((s) => gorunurMu(model.v, s.anahtar)).map((s) => s.anahtar));
  let secili = +ilkSinav.gun;
  const takvim = h("div.sinavGunler", { role: "group", "aria-label": cv("Bu hafta ve gelecek hafta") }), alt = h("div.sinavSecili", { "aria-live": "polite" });
  const satir = (s) => h("li", { stil: { "--ton": s.ders.ton } }, h("b", sinavAdi(s)), h("span", s.ders.ad),
    h("small", [sinavSaati(s), cvKayit(s.yer) || cv("yeri belli değil")].join(", ")),
    h("div.dugmeler", h("button.ana", { type: "button", onclick: () => ac(s) }, cv("Ayrıntı")),
      !gectiMi(s) && h("button.ikincil", { type: "button", "data-uyari": s.anahtar, onclick: async () => {
        const ac_ = !acik.has(s.anahtar);
        if (ac_) acik.add(s.anahtar); else acik.delete(s.anahtar);
        await hatirlat(s.anahtar, ac_);
        ciz(`[data-uyari="${CSS.escape(s.anahtar)}"]`);
      } }, acik.has(s.anahtar) ? cv("Gizle") : cv("Bana hatırlat"))));
  const ciz = (odak) => {
    takvim.replaceChildren(...[cv("Pzt"), cv("Sal"), cv("Çar"), cv("Per"), cv("Cum"), cv("Cmt"), cv("Paz")].map((x) => h("span.sinavBaslik", { "aria-hidden": "true" }, x)), ...gunler.map(({ g, l }) => {
      const kalan = l.filter((s) => !gectiMi(s));
      return h(`button.sinavGun${+g === +bugun ? ".bugun" : g < bugun ? ".gecti" : ""}${l.length ? ".dolu" : ""}${kalan.length ? ".yanar" : ""}`, { type: "button", "data-gun": String(+g), stil: { "--ton": l[0]?.ders.ton ?? 262 }, "aria-pressed": String(+g === secili),
        "aria-label": [uzunGun(g), ...l.map(sinavAdi)].join(", "), onclick: () => { secili = +g; ciz(`[data-gun="${+g}"]`); } },
      h("b", String(g.getDate())), l.slice(0, 2).map((s) => h("small", { stil: { "--ton": s.ders.ton } }, s.ders.kod)), l.length > 2 && h("small", `+${l.length - 2}`));
    }));
    const { g, l } = gunler.find((x) => +x.g === secili), k = gunFarki(bugun, g);
    alt.replaceChildren(h("h3", uzunGun(g), k >= 0 && h("small", kalanGun({ gun: g }))), l.length ? h("ul", l.map(satir)) : h("p.bosluk", cv("Bu gün sınavın yok.")));
    if (odak) document.querySelector(`#ayrinti ${odak}`)?.focus({ preventScroll: true });
  };
  ciz();
  pencere(kaynak, "mezun", cv("Yaklaşan sınavlar"), takvim, alt);
}
export function sinavUyarilari(model, ac) {
  const acik = sinavListesi(model).filter((s) => gorunurMu(model.v, s.anahtar) && !gectiMi(s));
  const renk = (s) => (gunFarki(new Date(), s.gun) <= 1 ? "kirmizi" : "sari");
  return ["sari", "kirmizi"].flatMap((r) => {
    const l = acik.filter((s) => renk(s) === r), [ilk] = l;
    if (!ilk) return [];
    const ne = `${kalanGun(ilk)}${ilk.bas == null ? "" : ` ${saat(ilk.bas)}`}`;
    return h(`button.${r}.sinav`, { type: "button", onclick: (e) => sinavTakvimi(e.currentTarget, model, ilk, ac) }, ikon("mezun"),
      h("span", h("b", l.length > 1 ? cv`${l.length} sınav yaklaşıyor` : sinavAdi(ilk)), h("small", l.length > 1 ? cv`İlki: ${sinavAdi(ilk)}, ${ne}` : ne.charAt(0).toLocaleUpperCase(YEREL) + ne.slice(1))));
  });
}
