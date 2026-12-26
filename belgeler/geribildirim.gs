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
function doGet() { return yanit({ calisiyor: true }); }
