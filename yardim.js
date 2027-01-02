// İTÜ Yardım: birimler, talep formu, biletler. Talep yalnız kullanıcı düğmeye basınca gönderilir.
import { cv } from "./dil.js";
import { metinAl } from "./oku.js";
import { OturumKapali } from "./mail.js";

export const YARDIM = "https://yardim.itu.edu.tr";
export const YARDIM_GIRIS = `${YARDIM}/login.aspx?ReturnUrl=%7e%2fBiletlerim.aspx`;
export const biletAdresi = (no) => `${YARDIM}/itubilet.aspx?id=${no}`;
export const EN_BUYUK = 10 * 1024 * 1024;

const temiz = (e) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();

async function sayfa(yol, secenek) {
  const yanit = await fetch(`${YARDIM}/${yol}`, { credentials: "include", ...secenek });
  const doc = new DOMParser().parseFromString(await yanit.text(), "text/html");
  const u = new URL(yanit.url);
  if (u.origin !== YARDIM || /\/(choose|login)\.aspx/i.test(u.pathname) || doc.querySelector("input[type=password]")) throw new OturumKapali();
  if (!yanit.ok) throw new Error(cv`İTÜ Yardım ${yanit.status} döndü.`);
  return { doc, u };
}

const gizliler = (doc) => [...doc.querySelectorAll("form input[type=hidden][name]")].map((e) => [e.name, e.value]);

export async function birimleriAl() {
  const { doc } = await sayfa("birimsec.aspx");
  const gizli = gizliler(doc);
  return [...doc.querySelectorAll("a[href*='CtrlList']")].flatMap((a) => {
    const hedef = /'([^']+)'/.exec(a.getAttribute("href"))?.[1];
    return hedef ? [{ ad: temiz(a), hedef, gizli }] : [];
  });
}

// Site birimin numarasını ancak birim seçilince söylüyor.
export async function birimNumarasi({ hedef, gizli }) {
  const govde = new URLSearchParams(gizli);
  govde.set("__EVENTTARGET", hedef);
  const { u } = await sayfa("birimsec.aspx", { method: "POST", body: govde });
  const no = u.searchParams.get("birim");
  if (!no) throw new Error(cv("Birim açılamadı."));
  return no;
}

const STANDART = /\$(CtrlTalepKonusuId|CtrlTalepAltKonusuId|CtrlTitle|CtrlDescription|FileUpload1|btnSubmit)$/;

export async function formAl(birim, konu = "0", alt = "0") {
  const { doc, u } = await sayfa(`biletolustur.aspx?${new URLSearchParams({ birim, kid: konu, akid: alt })}`);
  return formuAyikla(doc, u.pathname.slice(1) + u.search);
}

export function formuAyikla(doc, adres) {
  const form = doc.querySelector("#aspnetForm") ?? doc.querySelector("form");
  const bul = (ad) => form?.querySelector(`[name$="$${ad}"]`);
  if (!bul("CtrlTitle") || !bul("btnSubmit")) throw new Error(cv("Talep formu tanınmadı."));
  const secenekler = (ad) => bul(ad) && [...bul(ad).options].filter((o) => o.value !== "0").map((o) => ({ no: o.value, ad: temiz(o) }));
  const metin = [...doc.querySelectorAll("script")].map((s) => s.textContent).join("\n");

  // Bazı konular fazladan alan ister (dekont, plaka, belge...).
  const ekAlanlar = [];
  let taninmayan = false;
  const onek = bul("CtrlTitle").name.replace(/CtrlTitle$/, "");
  for (const e of form.querySelectorAll("input[name], select[name], textarea[name]")) {
    if (e.type === "hidden" || !e.name.startsWith(onek) || STANDART.test(e.name)) continue;
    const grup = e.closest(".form-group");
    const etiket = temiz(grup?.querySelector("[id$=lblKey]")) || e.getAttribute("placeholder")?.trim();
    const tur = e.tagName === "SELECT" ? "secim" : e.tagName === "TEXTAREA" ? "uzun" : { file: "dosya", text: "metin" }[e.type];
    if (!tur || !etiket) { taninmayan = true; continue; }
    const denetim = grup.querySelector("[id$=rvData]");
    ekAlanlar.push({
      ad: e.name, etiket, tur,
      zorunlu: !!denetim && !new RegExp(`\\b${denetim.id}\\.enabled\\s*=\\s*"False"`).test(metin),
      secenekler: tur === "secim" ? [...e.options].map((o) => ({ no: o.value, ad: temiz(o) })) : null,
    });
  }
  return {
    adres, gizli: gizliler(doc), konular: secenekler("CtrlTalepKonusuId") ?? [], altKonular: secenekler("CtrlTalepAltKonusuId"),
    ekAlanlar, taninmayan, dil: form.querySelector('[name$="$ddlLanguage"]')?.name,
    adlar: Object.fromEntries(["CtrlTalepKonusuId", "CtrlTalepAltKonusuId", "CtrlTitle", "CtrlDescription", "FileUpload1", "btnSubmit"].map((a) => [a, bul(a)?.name])),
    dugme: bul("btnSubmit").value,
  };
}

export async function biletleriAl() {
  const { doc } = await sayfa("Biletlerim.aspx");
  return [...doc.querySelectorAll("table tr")].flatMap((tr) => {
    const no = /itubilet\.aspx\?id=(\d+)/.exec(tr.cells[0]?.querySelector("a[href]")?.getAttribute("href") ?? "")?.[1];
    if (!no || tr.cells.length < 5) return [];
    return [{ no, konu: temiz(tr.cells[1]), durum: temiz(tr.cells[2]), son: tarih(temiz(tr.cells[3])), acilis: tarih(temiz(tr.cells[4])) }];
  });
}

// "04/29/2026 13:48:46" (ay/gün/yıl)
function tarih(metin) {
  const m = /(\d\d?)\/(\d\d?)\/(\d{4}) (\d\d?):(\d\d)/.exec(metin);
  return m ? new Date(+m[3], m[1] - 1, +m[2], +m[4], +m[5]) : null;
}

export async function biletOku(no) {
  const { doc } = await sayfa(`itubilet.aspx?id=${no}`);
  return biletiAyikla(doc);
}
export function biletiAyikla(doc) {
  const kutu = doc.querySelector(".results");
  const tablolar = [...(kutu?.querySelectorAll("table") ?? [])].map((t) => [...t.rows].filter((r) => r.cells.length === 2 && r.cells[0].tagName === "TD"));
  if (!tablolar.length) throw new Error(cv("Bilet okunamadı."));
  const mesajMi = (r) => /@\d\d?\/\d\d?\/\d{4}/.test(r.textContent);
  const satirlar = tablolar.flat();
  return {
    konu: temiz(kutu.querySelector("h1")),
    bilgiler: satirlar.filter((r) => !mesajMi(r)).map((r) => [temiz(r.cells[0]), temiz(r.cells[1])]).filter(([, d]) => d && !d.startsWith("/birim_data_param")),
    mesajlar: satirlar.filter(mesajMi).map((r) => ({ kim: temiz(r.cells[0].querySelector("strong")), zaman: tarih(temiz(r.cells[0])) ?? tarih(temiz(r.cells[1])), metin: metinAl(r.cells[1]) })).reverse(),
  };
}

// veri: { konu, alt, baslik, aciklama, dosyalar: File[], ek: Map(ad -> metin | File[]) }
export async function talepGonder(form, veri) {
  // Sonuç, bilet listesinde yeni bir numara çıkmasından anlaşılır; bu yüzden önce eldekiler okunur.
  const onceki = new Set((await biletleriAl()).map((b) => b.no));
  const govde = new FormData();
  for (const [ad, deger] of form.gizli) govde.set(ad, deger);
  if (form.dil) govde.set(form.dil, "1");
  const dosyaEkle = (ad, liste) => {
    if (!liste?.length) return govde.append(ad, new File([], ""));
    for (const d of liste) govde.append(ad, d);
  };
  govde.set(form.adlar.CtrlTalepKonusuId, veri.konu);
  if (form.adlar.CtrlTalepAltKonusuId) govde.set(form.adlar.CtrlTalepAltKonusuId, veri.alt);
  for (const a of form.ekAlanlar) a.tur === "dosya" ? dosyaEkle(a.ad, veri.ek.get(a.ad)) : govde.set(a.ad, veri.ek.get(a.ad) ?? "");
  govde.set(form.adlar.CtrlTitle, veri.baslik);
  govde.set(form.adlar.CtrlDescription, veri.aciklama);
  if (form.adlar.FileUpload1) dosyaEkle(form.adlar.FileUpload1, veri.dosyalar);
  govde.set(form.adlar.btnSubmit, form.dugme);

  let uyari = "";
  try {
    const { doc } = await sayfa(form.adres, { method: "POST", body: govde });
    uyari = [...doc.querySelectorAll(".alert, [id*=Validator], [id$=rvData]")]
      .filter((e) => !/display:\s*none|visibility:\s*hidden/.test(e.getAttribute("style") ?? "")).map(temiz).find(Boolean) ?? "";
  } catch (hata) {
    if (hata instanceof OturumKapali) throw hata; // giriş sayfasına döndü: form işlenmedi
    // Yanıt gelmedi ya da hata sayfası döndü; talep yine de oluşmuş olabilir, listeye bakılır.
  }
  let yeni;
  try {
    yeni = (await biletleriAl()).find((b) => !onceki.has(b.no));
  } catch {
    throw new Error(cv("Talebin oluşup oluşmadığı anlaşılamadı. Tekrar göndermeden önce biletlerine bak."));
  }
  if (!yeni) throw new Error(uyari ? cv`Talep oluşmadı: ${uyari}` : cv("Talep, biletlerinde görünmüyor. Tekrar göndermeden önce listeyi yenileyip bak."));
  return yeni;
}
