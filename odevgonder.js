// Ninova'daki ödevin kendi sayfasını okur ve dosya yükler.
import { cv } from "./dil.js";
import { NINOVA, girisSayfasiMi } from "./ninova.js";
import { sayfaGetir, metinAl, OturumKapali } from "./oku.js";

export const EN_BUYUK = 50 * 1048576; // Ninova'nın bir gönderimdeki toplam sınırı
const temiz = (e) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();
const uzantilar = (hucre) => temiz(hucre).split(";").map((u) => u.trim().replace(/^\*/, "").toLowerCase()).filter((u) => /^\.\w+$/.test(u));

export function ayrintiAyikla(doc) {
  const etiket = [...doc.querySelectorAll(".title_field")].find((e) => /^Ödev Açıklaması/.test(temiz(e)));
  const indir = [...doc.querySelectorAll('a[id$="lbOdevDosyalar"]')].map((a) => /__doPostBack\('([^']+)'/.exec(a.getAttribute("href") ?? "")?.[1])[0];
  return {
    indir: !!indir,
    aciklama: metinAl(etiket && [...doc.querySelectorAll(".data_field")].find((e) => etiket.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING)),
    kaynaklar: [...doc.querySelectorAll('[id$="gvDosyalar"] tr')].flatMap((tr) => {
      const a = tr.cells[0]?.querySelector("a[href]"), url = a && new URL(a.getAttribute("href"), NINOVA);
      return url?.origin === NINOVA ? [{ ad: temiz(a), url: url.href, boyut: temiz(tr.cells[1]) }] : [];
    }),
    istenenler: [...doc.querySelectorAll('[id$="gvOdevDosyaTipleri"] tr')].flatMap((tr) => (tr.cells[0]?.tagName === "TD" && tr.cells[1] ? [{ ad: temiz(tr.cells[0].querySelector("strong")), uzantilar: uzantilar(tr.cells[1]) }] : [])),
  };
}

// Yükleme sayfası: istenen her dosya için bir alan ve o dosyanın durumu. Süre dolmuşsa alan yoktur.
export function yuklemeAyikla(doc) {
  const form = doc.querySelector("form#aspnetForm"), dugme = doc.querySelector('a[id$="lbEkle"]')?.getAttribute("href")?.match(/__doPostBack\('([^']+)'/)?.[1];
  const alanlar = [...doc.querySelectorAll('[id$="gvOdevDosyaTipleri"] tr')].flatMap((tr) => {
    const girdi = tr.querySelector('input[type="file"][name]'), durum = tr.querySelector('[id$="lblGonderildi"]');
    return girdi ? [{ alan: girdi.name, ad: temiz(tr.cells[0].querySelector("strong")), uzantilar: uzantilar(tr.cells[1]), durum: temiz(durum), yuklu: !!durum?.classList.contains("uyari-yesil") }] : [];
  });
  return form && dugme && alanlar.length ? { form, dugme, alanlar } : null;
}

const yuklemeSayfasi = async (url) => yuklemeAyikla(await sayfaGetir(`${url}/OdevGonder`));

export async function odevOku(url, acik) {
  const [doc, yukleme] = await Promise.all([sayfaGetir(url), acik ? yuklemeSayfasi(url) : null]);
  return { ...ayrintiAyikla(doc), yukleme };
}

// Öğrencinin yüklediği dosyalar. Ninova bunları sayfadaki düğmeyle, tek ZIP olarak verir.
export async function yuklediklerimiIndir(url) {
  const doc = await sayfaGetir(url), form = doc.querySelector("form#aspnetForm");
  const hedef = /__doPostBack\('([^']+)'/.exec(doc.querySelector('a[id$="lbOdevDosyalar"]')?.getAttribute("href") ?? "")?.[1];
  if (!form || !hedef) throw new Error(cv("Ninova'da bu ödeve yüklenmiş dosya görünmüyor."));
  const govde = new URLSearchParams([...form.querySelectorAll('input[type="hidden"][name]')].map((e) => [e.name, e.value]));
  govde.set("__EVENTTARGET", hedef);
  govde.set("__EVENTARGUMENT", "");
  const yanit = await fetch(url, { method: "POST", credentials: "include", body: govde });
  if (/^text\//i.test(yanit.headers.get("Content-Type") ?? "")) { // dosya yerine sayfa döndü
    if (girisSayfasiMi(yanit.url, new DOMParser().parseFromString(await yanit.text(), "text/html"))) throw new OturumKapali();
    throw new Error(cv("Ninova dosyayı vermedi. Ninova'dan indirmeyi dene."));
  }
  if (!yanit.ok) throw new Error(cv`Ninova ${yanit.status}`);
  return yanit.blob();
}

export function dosyaHatasi(dosya, izinli) {
  if (!dosya.size) return cv("Dosya boş.");
  if (dosya.size > EN_BUYUK) return cv("Dosya 50 MB'ı geçiyor.");
  if (izinli.length && !izinli.some((u) => dosya.name.toLowerCase().endsWith(u))) return cv`Hoca bu biçimi kabul etmiyor. İstenen: ${izinli.join(", ")}`;
  return "";
}

// secilen: Map(alan adı -> File). Dönen: gönderimden sonraki alanlar.
// Sonuç, Ninova'nın yükleme sayfası yeniden okunup dosyanın yazdığı görülerek anlaşılır.
export async function odevGonder(url, secilen) {
  const once = await yuklemeSayfasi(url);
  if (!once) throw new Error(cv("Ninova bu ödev için yüklemeyi kapatmış."));
  if ([...secilen.keys()].some((a) => !once.alanlar.some((x) => x.alan === a))) throw new Error(cv("Ödev sayfası değişmiş. Sayfayı yenileyip dosyaları yeniden seç."));
  const govde = new FormData();
  for (const e of once.form.querySelectorAll('input[type="hidden"][name]')) govde.append(e.name, e.value);
  govde.set("__EVENTTARGET", once.dugme);
  govde.set("__EVENTARGUMENT", "");
  for (const { alan } of once.alanlar) { const d = secilen.get(alan); if (d) govde.append(alan, d, d.name); else govde.append(alan, new File([], "")); }
  let yanitHatasi = false;
  try {
    await sayfaGetir(`${url}/OdevGonder`, { method: "POST", body: govde });
  } catch (hata) {
    if (hata instanceof OturumKapali) throw hata; // giriş sayfasına döndü: dosya işlenmedi
    yanitHatasi = true; // yanıt gelmese de dosya ulaşmış olabilir, sayfaya bakılır
  }
  let sonra;
  try { sonra = await yuklemeSayfasi(url); } catch { /* aşağıda söylenir */ }
  if (!sonra) throw new Error(cv("Dosyanın ulaşıp ulaşmadığı anlaşılamadı. Ninova'da kontrol et."));
  const durum = (liste, alan) => liste.find((x) => x.alan === alan);
  const gelmeyen = [...secilen.keys()].filter((a) => !durum(sonra.alanlar, a)?.yuklu);
  if (gelmeyen.length) throw new Error(cv`Ninova'da yüklü görünmüyor: ${gelmeyen.map((a) => durum(once.alanlar, a).ad || "dosya").join(", ")}. Yeniden dene ya da Ninova'dan yükle.`);
  // Ninova yalnız dakikayı yazar: eskisi değiştirilirken tarih aynı kaldıysa yenisinin geçtiği kesin değildir.
  const belirsiz = [...secilen.keys()].some((a) => durum(once.alanlar, a).yuklu && durum(once.alanlar, a).durum === durum(sonra.alanlar, a).durum);
  if (belirsiz) throw new Error(yanitHatasi ? cv("Ninova yanıt vermedi, eski dosyan duruyor görünüyor. Ninova'da kontrol et.") : cv("Ninova'daki yükleme saati değişmedi. Yeni dosyanın geçtiğini Ninova'da kontrol et."));
  return sonra.alanlar;
}
