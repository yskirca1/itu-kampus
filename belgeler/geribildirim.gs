// İTÜ Kampüs geri bildirimlerini bu dosyanın bağlı olduğu Google tablosuna yazar.
// Kurulum: tabloda Uzantılar > Apps Komut Dosyası'na yapıştır, "kur"u bir kez çalıştır, sonra
// Dağıt > Yeni dağıtım > Web uygulaması; Şu kullanıcı olarak yürüt: Ben, Erişimi olanlar: Herkes.
const OZELLIKLER = ["Genel", "Takvim", "Program taslağı", "Dersler ve yoklama", "Ödevler", "Notlar", "Mail", "Kampüs", "Bildirimler"];
const BASLIK = ["Zaman", "Tür", "Yazı", "Ad", "Sürüm", "No"].concat(OZELLIKLER);
const GUNLUK_SINIR = 300; // adres herkese açık: biri doldurmaya kalkarsa durur

function kur() {
  const tablo = SpreadsheetApp.getActiveSpreadsheet();
  if (!tablo.getSheetByName("Yanıtlar")) {
    const s = tablo.insertSheet("Yanıtlar");
    s.appendRow(BASLIK);
    s.setFrozenRows(1);
  }
  if (!tablo.getSheetByName("Özet")) {
    const o = tablo.insertSheet("Özet", 0);
    o.appendRow(["Özellik", "Ortalama puan", "Kaç kişi"]);
    OZELLIKLER.forEach(function (ad, i) {
      const sutun = String.fromCharCode(71 + i); // puanlar G sütunundan başlar
      o.getRange(i + 2, 1).setValue(ad);
      o.getRange(i + 2, 2).setFormula("=IFERROR(AVERAGE('Yanıtlar'!" + sutun + "2:" + sutun + "))");
      o.getRange(i + 2, 3).setFormula("=COUNT('Yanıtlar'!" + sutun + "2:" + sutun + ")");
    });
    o.getRange("B2:B10").setNumberFormat("0.0");
    o.setFrozenRows(1);
  }
}

// = + - @ ile başlayan yazı tabloda formül olarak çalışmasın.
function yazi(deger, enFazla) {
  const s = String(deger == null ? "" : deger).slice(0, enFazla).trim();
  return /^[=+\-@\t\r']/.test(s) ? "'" + s : s;
}
const yanit = function (o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); };

function doPost(e) {
  const kilit = LockService.getScriptLock();
  try {
    const ham = e.postData.contents;
    if (ham.length > 12000) return yanit({ hata: "uzun" });
    const g = JSON.parse(ham), puanlar = g.puanlar || {}, no = yazi(g.no, 40);
    if (g.tur === "kullanim") return yanit(kullanimYaz(g, kilit));
    const satirPuan = OZELLIKLER.map(function (ad) { const p = puanlar[ad]; return Number.isInteger(p) && p >= 1 && p <= 5 ? p : ""; });
    const metin = yazi(g.metin, 2000);
    if (!no || (!metin && satirPuan.every(function (p) { return p === ""; }))) return yanit({ hata: "bos" });
    if (g.tur === "Şikayet" && !yazi(g.ad, 60)) return yanit({ hata: "adsiz" });
    kilit.waitLock(10000);
    const s = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Yanıtlar"), son = s.getLastRow();
    // Yanıtı kaybolan gönderim yeniden denenirse ikinci kez yazılmaz.
    if (son > 1) {
      const ilk = Math.max(2, son - 199);
      if (s.getRange(ilk, 6, son - ilk + 1, 1).getValues().some(function (x) { return String(x[0]) === no; })) return yanit({ tamam: true });
    }
    const depo = PropertiesService.getScriptProperties(), bugun = new Date().toISOString().slice(0, 10);
    const kayit = JSON.parse(depo.getProperty("sayac") || "{}"), sayi = kayit.gun === bugun ? kayit.sayi : 0;
    if (sayi >= GUNLUK_SINIR) return yanit({ hata: "dolu" });
    s.appendRow([new Date(), ["Öneri", "Şikayet", "Hata"].indexOf(g.tur) < 0 ? "" : g.tur, metin, yazi(g.ad, 60), yazi(g.surum, 20), no].concat(satirPuan));
    depo.setProperty("sayac", JSON.stringify({ gun: bugun, sayi: sayi + 1 }));
    return yanit({ tamam: true });
  } catch (hata) {
    return yanit({ hata: "olmadi" });
  } finally {
    kilit.releaseLock();
  }
}
// Kullanım ölçümü: "Ziyaretler"de her ziyaret bir satır, "Saatler"de saat başına ziyaret, "Sayfalar"da gün ve sayfa başına toplam. Sayfaları kendisi açar, "kur" gerekmez.
const SAYFA_ADLARI = { "bugun": "Bugün", "bildirimler": "Bildirimler", "takvim": "Ders programı", "takvim/finaller": "Finaller", "takvim/taslak": "Program taslağı", "takvim/akademik": "Akademik takvim", "dersler": "Dersler", "dersler/mesajlar": "Mesaj panoları", "odevler": "Ödevler", "notlar": "Notlar", "mezuniyet": "Kalan dersler", "mezuniyet/alinan": "Aldığın dersler", "mezuniyet/durum": "Akademik durum", "mezuniyet/staj": "Staj", "mail": "Mail", "kampus": "Kampüs", "yardim": "Yardım" };
const DUGME_ADLARI = { "ara": "Ara", "bildirimler": "Bildirimler", "ayarlar": "Ayarlar", "yenile": "Yenile", "geribildirim": "Geri bildirim" };
const KULLANIM_GUNLUK_SINIR = 5000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
function tabloSayfasi(ad, baslik) {
  const tablo = SpreadsheetApp.getActiveSpreadsheet();
  let s = tablo.getSheetByName(ad);
  if (!s) { s = tablo.insertSheet(ad, tablo.getNumSheets()); s.appendRow(baslik); s.setFrozenRows(1); s.getRange("A:A").setNumberFormat("@"); }
  return s;
}
const ZIYARET_BASLIK = ["Gün", "Saat", "Sürüm", "Kurulum", "Toplam saniye", "Kaç sayfa", "Son sayfa", "Gezinti (saniye)", "Düğmeler", "Ziyaret"];
// Sütunlar yerine göre değil başlığına göre bulunur. Eski tabloda "Saat" yoksa "Gün"ün yanına eklenir, eklenemezse en sona.
function ziyaretSutunlari(s) {
  const oku = function () { return s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(String); };
  let b = oku();
  if (b.indexOf("Saat") < 0) {
    const gun = b.indexOf("Gün") + 1;
    try { s.insertColumnAfter(gun); s.getRange(1, gun + 1).setValue("Saat"); } catch (hata) { s.getRange(1, b.length + 1).setValue("Saat"); }
    SpreadsheetApp.flush();
    b = oku();
  }
  return b;
}
function saatlerSayfasi(sutun) {
  if (SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Saatler")) return;
  const s = tabloSayfasi("Saatler", ["Saat", "Kaç ziyaret"]), harf = String.fromCharCode(64 + sutun), satirlar = [];
  for (let i = 0; i < 24; i++) { const n = ("0" + i).slice(-2); satirlar.push(["'" + n + ":00-" + n + ":59", "=COUNTIF('Ziyaretler'!" + harf + ":" + harf + ",\"" + n + ":*\")"]); }
  s.getRange(2, 1, 24, 2).setValues(satirlar);
}
function kullanimYaz(g, kilit) {
  const surum = yazi(g.surum, 20), sahip = function (o, k) { return typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k); };
  if (!UUID.test(g.no) || !Array.isArray(g.ziyaretler)) return { hata: "bos" };
  const gelen = g.ziyaretler.slice(0, 60).map(function (z) {
    if (!z || !UUID.test(z.id) || !/^20\d\d-\d\d-\d\d$/.test(z.gun) || !Array.isArray(z.adimlar)) return null;
    const adimlar = z.adimlar.slice(0, 80).filter(function (a) { return Array.isArray(a) && sahip(SAYFA_ADLARI, a[0]) && Number.isInteger(a[1]) && a[1] >= 0; })
      .map(function (a) { return [SAYFA_ADLARI[a[0]], Math.min(a[1], 86400)]; });
    const dugmeler = Object.keys(DUGME_ADLARI).filter(function (k) { return z.dugmeler && Number.isInteger(z.dugmeler[k]) && z.dugmeler[k] > 0; })
      .map(function (k) { return DUGME_ADLARI[k] + " " + Math.min(z.dugmeler[k], 999); });
    return adimlar.length ? { id: z.id, gun: z.gun, saat: /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(z.saat) ? "'" + z.saat : "", adimlar: adimlar, dugmeler: dugmeler.join(", ") } : null;
  }).filter(Boolean);
  if (!gelen.length) return { hata: "bos" };
  kilit.waitLock(10000);
  const depo = PropertiesService.getScriptProperties(), bugun = new Date().toISOString().slice(0, 10), kayit = JSON.parse(depo.getProperty("kullanim") || "{}"), istek = kayit.gun === bugun ? kayit.sayi : 0;
  if (istek >= KULLANIM_GUNLUK_SINIR) return { hata: "dolu" };
  const s = tabloSayfasi("Ziyaretler", ZIYARET_BASLIK), sutunlar = ziyaretSutunlari(s), idSutun = sutunlar.indexOf("Ziyaret") + 1;
  if (!idSutun) return { hata: "baslik" };
  saatlerSayfasi(sutunlar.indexOf("Saat") + 1);
  // Yanıtı kaybolan gönderim yeniden gelirse aynı ziyaret ikinci kez yazılmaz.
  const son = s.getLastRow(), ilk = Math.max(2, son - 1999), var_ = {};
  if (son > 1) s.getRange(ilk, idSutun, son - ilk + 1, 1).getValues().forEach(function (r) { var_[r[0]] = true; });
  const yeni = gelen.filter(function (z) { const ilkKez = !var_[z.id]; var_[z.id] = true; return ilkKez; });
  if (!yeni.length) return { tamam: true };
  s.getRange(son + 1, 1, yeni.length, sutunlar.length).setValues(yeni.map(function (z) {
    const d = { "Gün": z.gun, "Saat": z.saat, "Sürüm": surum, "Kurulum": g.no, "Toplam saniye": z.adimlar.reduce(function (t, a) { return t + a[1]; }, 0), "Kaç sayfa": z.adimlar.length,
      "Son sayfa": z.adimlar[z.adimlar.length - 1][0], "Gezinti (saniye)": z.adimlar.map(function (a) { return a[0] + " " + a[1]; }).join(" → "), "Düğmeler": z.dugmeler, "Ziyaret": z.id };
    return sutunlar.map(function (ad) { return ad in d ? d[ad] : ""; });
  }));
  const o = tabloSayfasi("Sayfalar", ["Gün", "Sayfa", "Kaç kez açıldı", "Toplam saniye", "Kaç ziyaret burada bitti"]), toplam = {};
  yeni.forEach(function (z) { z.adimlar.forEach(function (a, i) {
    const k = z.gun + "|" + a[0], t = toplam[k] = toplam[k] || [z.gun, a[0], 0, 0, 0];
    t[2]++; t[3] += a[1]; if (i === z.adimlar.length - 1) t[4]++;
  }); });
  const oSon = o.getLastRow(), satirlar = oSon > 1 ? o.getRange(2, 1, oSon - 1, 5).getValues() : [], yer = {}, eklenen = [];
  satirlar.forEach(function (r, i) { yer[r[0] + "|" + r[1]] = i; });
  Object.keys(toplam).forEach(function (k) {
    const t = toplam[k];
    if (!(k in yer)) return eklenen.push(t);
    const r = satirlar[yer[k]];
    o.getRange(yer[k] + 2, 3, 1, 3).setValues([[Number(r[2]) + t[2], Number(r[3]) + t[3], Number(r[4]) + t[4]]]);
  });
  if (eklenen.length) o.getRange(oSon + 1, 1, eklenen.length, 5).setValues(eklenen);
  depo.setProperty("kullanim", JSON.stringify({ gun: bugun, sayi: istek + 1 }));
  return { tamam: true };
}

function doGet() { return yanit({ calisiyor: true }); }
