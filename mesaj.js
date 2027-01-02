// Ninova mesaj panoları: ders ders başlıklar, iletiler, yanıt ve yeni başlık.
import { cv, dilDegisince } from "./dil.js";
import { h, ikon, dis, baglantili, yakinlik, trTarih, tost, hataliAlanlar } from "./arac.js";
import { NINOVA } from "./ninova.js";
import { sayfaGetir, metinAl, basliklariAyikla, OturumKapali } from "./oku.js";

const temiz = (e) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();
const duz = (metin) => metin.replace(/\s+/g, " ").trim();
const panoAdresi = (dersUrl) => `${dersUrl}/MesajPanosu`;
export const mesajAdresi = (o) => `#dersler/mesajlar/${encodeURIComponent(o.id)}`;

// ---- Ninova ----
export function iletileriAyikla(doc) {
  return [...doc.querySelectorAll("table.data tr")].flatMap((tr) => {
    if (tr.cells.length !== 2 || tr.cells[0].tagName !== "TD" || tr.querySelector("textarea")) return [];
    const [, kim, tarih] = temiz(tr.cells[0]).match(/^(.*?)\s*(\d{1,2} \p{L}+ \d{4}(?: \d{1,2}:\d{2})?)$/u) ?? [];
    return tarih ? [{ kim, tarih: trTarih(tarih), metin: metinAl(tr.cells[1]) }] : [];
  });
}

// Ninova'nın yazma kutusu zengin metin düzenleyicisidir, iletiyi paragraflı HTML olarak bekler.
export const paragrafla = (metin) => metin.trim().split(/\n+/).map((s) => `<p>${s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`).join("");

async function postala(url, doc, dugmeId, alanlar) {
  const form = doc.querySelector("form#aspnetForm");
  const dugme = doc.querySelector(`a[id$="${dugmeId}"]`)?.getAttribute("href")?.match(/(?:PostBackOptions|__doPostBack)\(["']([^"']+)["']/)?.[1];
  const adlar = Object.keys(alanlar).map((son) => doc.querySelector(`[name$="$${son}"]`)?.name);
  if (!form || !dugme || adlar.some((a) => !a)) throw new Error(cv("Ninova bu panoda yazmaya izin vermiyor."));
  const govde = new URLSearchParams([...form.querySelectorAll('input[type="hidden"][name]')].map((e) => [e.name, e.value]));
  govde.set("__EVENTTARGET", dugme);
  govde.set("__EVENTARGUMENT", "");
  Object.values(alanlar).forEach((deger, i) => govde.set(adlar[i], deger));
  try {
    await sayfaGetir(url, { method: "POST", body: govde });
  } catch (hata) {
    if (hata instanceof OturumKapali) throw hata; // giriş sayfasına döndü: ileti işlenmedi
    // Yanıt gelmese de ileti yazılmış olabilir; sonuç pano yeniden okunarak anlaşılır.
  }
}
const yenidenOku = (url) => sayfaGetir(url).catch(() => { throw new Error(cv("İletinin gidip gitmediği anlaşılamadı. Tekrar göndermeden önce Ninova'da kontrol et.")); });

export async function yanitGonder(url, metin) {
  const say = (liste) => liste.filter((m) => duz(m.metin) === duz(metin)).length;
  const doc = await sayfaGetir(url), once = say(iletileriAyikla(doc));
  await postala(url, doc, "lbMesajEkle", { txtMesaj: paragrafla(metin) });
  const iletiler = iletileriAyikla(await yenidenOku(url));
  if (say(iletiler) <= once) throw new Error(cv("İletin panoda görünmüyor. Tekrar göndermeden önce Ninova'da kontrol et."));
  return iletiler;
}

export async function baslikAc(dersUrl, baslik, metin) {
  const url = panoAdresi(dersUrl), doc = await sayfaGetir(url), once = new Set(basliklariAyikla(doc).map((o) => o.id));
  await postala(url, doc, "lbEkle", { txtBaslik: baslik, txtIcerik: paragrafla(metin) });
  const liste = basliklariAyikla(await yenidenOku(url));
  if (!liste.some((o) => !once.has(o.id) && duz(o.baslik) === duz(baslik))) throw new Error(cv("Başlığın panoda görünmüyor. Tekrar göndermeden önce Ninova'da kontrol et."));
  return liste;
}

// Kendi yazdığın ileti sonraki taramada bildirim olmasın diye pano kaydı hemen yenilenir.
async function kaydet(dersUrl, liste) {
  const { ogeler = {} } = await chrome.storage.local.get("ogeler"), sayfa = panoAdresi(dersUrl);
  for (const [id, o] of Object.entries(ogeler)) if (o.sayfa === sayfa) delete ogeler[id];
  for (const o of liste) ogeler[o.id] = { ...o, sayfa, ders: dersUrl };
  await chrome.storage.local.set({ ogeler });
}

// ---- Ekran ----
// Açık başlıklar ve yazılmakta olan metinler, veri tazelenince kaybolmasın diye saklanır.
const konular = new Map(), formlar = new Map(), acikDers = new Map();
dilDegisince(() => formlar.clear());
const hataMetni = (hata, gonderim) => (hata instanceof OturumKapali
  ? [cv`Ninova oturumun kapalı${gonderim ? cv(", ileti gönderilmedi") : ""}. `, dis(`${NINOVA}/Login.aspx?ReturnUrl=%2fKampus1`, cv("Giriş yap"))] : [hata.message]);

function yazmaFormu({ baslikli, dugme, gonder }) {
  const baslik = baslikli && h("input", { type: "text", maxlength: 100, placeholder: cv("Başlık"), "aria-label": cv("Başlık") });
  const metin = h("textarea", { rows: baslikli ? 4 : 2, maxlength: 4000, placeholder: baslikli ? cv("İleti") : cv("Yanıt yaz"), "aria-label": baslikli ? cv("İleti") : cv("Yanıt") });
  const hata = h("p.odevHata", { role: "alert" }), bas = h("button.ana", { type: "submit" }, ikon("gonder"), dugme);
  const alanlar = [baslik, metin].filter(Boolean);
  return h("form.mesajYaz.formAlan", { onsubmit: async (e) => {
    e.preventDefault();
    const eksik = alanlar.filter((a) => !a.value.trim());
    if (eksik.length) { hata.textContent = cv("Boş alanı doldur."); return hataliAlanlar(eksik); }
    hata.textContent = "";
    for (const a of [...alanlar, bas]) a.disabled = true;
    bas.setAttribute("aria-busy", "true");
    try {
      await gonder(metin.value, baslik && baslik.value.trim());
      for (const a of alanlar) a.value = "";
    } catch (sorun) {
      hata.replaceChildren(...hataMetni(sorun, true));
    }
    for (const a of [...alanlar, bas]) a.disabled = false;
    bas.removeAttribute("aria-busy");
  } }, ...alanlar, hata, h("div.dugmeler", bas, h("small", cv("Sınıftaki herkes görür"))));
}

function konu(o, dersUrl) {
  const kayit = konular.get(o.id);
  if (kayit) {
    if (kayit.imza !== o.imza) { kayit.imza = o.imza; kayit.tazele(o); }
    return kayit.el;
  }
  const iletiler = h("div"), alt = h("small");
  let okundu = false;
  const ciz = (liste) => iletiler.replaceChildren(h("ul.iletiler", liste.map((m) => h("li", h("p", h("b", m.kim), h("time", m.tarih ? yakinlik(m.tarih) : "")), h("div", baglantili(m.metin))))));
  const yukle = async () => {
    okundu = true;
    if (!iletiler.hasChildNodes()) iletiler.replaceChildren(h("p.bosluk", cv("Yükleniyor")));
    try {
      ciz(iletileriAyikla(await sayfaGetir(o.id)));
    } catch (hata) {
      okundu = false;
      iletiler.replaceChildren(h("p.bosluk", hataMetni(hata)), h("button.ikincil", { type: "button", onclick: yukle }, ikon("yenile"), cv("Yeniden dene")));
    }
  };
  const form = yazmaFormu({ dugme: cv("Yanıtla"), gonder: async (metin) => {
    ciz(await yanitGonder(o.id, metin));
    tost(cv("Yanıtın panoya yazıldı."));
    // Pano kaydı yenilenemezse yanıt yine de gitmiştir; sonraki tarama düzeltir.
    await sayfaGetir(panoAdresi(dersUrl)).then((doc) => kaydet(dersUrl, basliklariAyikla(doc))).catch(() => {});
  } });
  const el = h("details", { ontoggle: () => el.open && !okundu && yukle() }, h("summary", h("b", o.baslik), alt, ikon("asagi")), h("div.konuIc", iletiler, form, h("p", dis(o.id, cv("Ninova'da aç"), ikon("dis")))));
  const tazele = (yeni) => {
    const t = trTarih(yeni.ayrinti);
    alt.textContent = [yeni.yazar, t && yakinlik(t)].filter(Boolean).join(", ");
    if (okundu) el.open ? yukle() : (okundu = false);
  };
  tazele(o);
  konular.set(o.id, { el, tazele, imza: o.imza });
  return el;
}

export function dersPanosu(d) {
  if (!d.url.startsWith("http")) return h("p.bosluk", cv("Bu dersin Ninova sınıfı yok."));
  let form = formlar.get(d.url);
  if (!form) {
    const ic = yazmaFormu({ baslikli: true, dugme: cv("Başlığı aç"), gonder: async (metin, baslik) => {
      await kaydet(d.url, await baslikAc(d.url, baslik, metin));
      form.open = false;
      tost(cv("Başlığın panoda açıldı."));
    } });
    form = h("details.yeniBaslik", h("summary", ikon("yaz"), cv("Yeni başlık")), ic);
    formlar.set(d.url, form);
  }
  return h("div.pano", d.mesajlar.length > 0 ? h("div.duyurular", d.mesajlar.map((o) => konu(o, d.url))) : h("p.bosluk", cv("Bu panoda henüz konuşma yok.")), form);
}

// Konuşma olan dersler açık ve üstte, hiç yazılmamış olanlar kapalı gelir.
let sonHedef = null;
export function panolarGorunumu(model, hedef) {
  const sinifli = (l) => l.filter((d) => d.url.startsWith("http")), sonu = (d) => +(d.mesajlar[0]?.tarih ?? 0);
  const okundu = (model.v.sayfalar ?? []).some((s) => s.endsWith("/MesajPanosu"));
  if (!okundu) return h("p.bosluk", model.v.oturumNinova === false ? cv("Mesaj panoları için Ninova'ya giriş yap.") : cv("Mesaj panoları okunuyor."));
  const hedefDers = hedef && model.dersler.find((d) => d.mesajlar.some((o) => o.id === hedef));
  const yeniHedef = hedefDers && sonHedef !== hedef;
  sonHedef = hedef;
  if (yeniHedef) acikDers.set(hedefDers.url, true);
  const liste = (dersler) => dersler.sort((a, b) => sonu(b) - sonu(a)).map((d) => {
    // Panolar kapalı gelir; konuşma olanın çerçevesi belirgindir.
    const e = h(`details.panoDers${d.mesajlar.length ? ".dolu" : ""}`, { open: acikDers.get(d.url) ?? false, stil: { "--ton": d.ton }, ontoggle: () => acikDers.set(d.url, e.open) },
      h("summary", ikon("sag"), h("b.kod", d.kod), h("b", d.ad), h("small", d.mesajlar.length ? cv`${d.mesajlar.length} başlık` : cv("Boş"))), dersPanosu(d));
    return e;
  });
  const eski = sinifli(model.eskiler);
  const el = h("div.panolar", liste(sinifli(model.simdiki)), eski.length > 0 && h("details.diger", { open: eski.includes(hedefDers) }, h("summary", ikon("sag"), cv`Ninova'daki diğer sınıflar (${eski.length})`), liste(eski)));
  if (yeniHedef) {
    const k = konular.get(hedef).el;
    k.open = true;
    setTimeout(() => k.scrollIntoView({ block: "center" }));
  }
  return el;
}
