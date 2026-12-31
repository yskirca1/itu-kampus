// Kısayollar: [ad, hedef, simge]. Hedef adres ise İTÜ'nün kendi sayfasında, # ile başlıyorsa panelde, işlevse pencerede açılır.
import { akademikTakvimAc, danismanAc, borcAc, transkriptAc, mikroKrediAc, kayitGecmisiAc, bursAc, otoparkAc } from "./ogrenci.js";

const P = "https://portal.itu.edu.tr/apps";
const O = "https://obs.itu.edu.tr/ogrenci";

export const ISLEMLER = {
  "Öğrenci işleri": [
    ["Ders kayıt", `${O}/DersKayitIslemleri/DersKayit`, "yaz"],
    ["Kayıt geçmişi", (k) => kayitGecmisiAc(k), "liste"],
    ["Akademik takvim", (k) => akademikTakvimAc(k), "takvim"],
    ["Akademik durum", "#mezuniyet/durum", "not"],
    ["Transkript", (k) => transkriptAc(k), "dosya"],
    ["Mikrokredi", (k) => mikroKrediAc(k), "dosya"],
    ["Staj", "#mezuniyet/staj", "canta"],
    ["Danışman", (k) => danismanAc(k), "kisi"],
    ["Borç", (k) => borcAc(k), "para"],
  ],
  "Hizmetler": [
    ["Yurt", `${P}/yurt`, "yatak"],
    ["Burs", (k) => bursAc(k), "para"],
    ["VPN", `${P}/hizmetler/vpn-hizmeti/vpn-hesabi-olustur.aspx`, "kilit"],
    ["Otopark", (k) => otoparkAc(k), "araba"],
    ["Kulüpler", `${P}/kulup-yonetim-sistemi`, "kisiler"],
  ],
};
