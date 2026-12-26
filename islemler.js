// Sitelerdeki işlemlere kısayollar: [ad, adres, simge]. İTÜ'nün kendi sayfasında açılır.
const P = "https://portal.itu.edu.tr/apps";
const O = "https://obs.itu.edu.tr/ogrenci";

export const ISLEMLER = {
  "Öğrenci işleri": [
    ["Ders kayıt", `${O}/DersKayitIslemleri/DersKayit`, "yaz"],
    ["Akademik takvim", `${O}/Takvim/AkademikTakvim`, "takvim"],
    ["Transkript", `${O}/Belgeler/TranskriptOnizleme`, "dosya"],
    ["Mezuniyet", `${O}/MezuniyetIslemleri/MezuniyetimeNeKaldi`, "mezun"],
  ],
  "Hizmetler": [
    ["Yurt", `${P}/yurt`, "yatak"],
    ["Burs", `${P}/ogrenci/burs-islemleri/`, "para"],
    ["Staj", `${P}/ogrenci/staj-islemleri/staj-bilgileri.aspx`, "canta"],
    ["VPN", `${P}/hizmetler/vpn-hizmeti/vpn-hesabi-olustur.aspx`, "kilit"],
    ["Otopark", `${P}/hizmetler/otopark-hizmetleri/otopark-aboneligi.aspx`, "araba"],
    ["Kulüpler", `${P}/kulup-yonetim-sistemi`, "kisiler"],
  ],
};
