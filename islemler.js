// Kısayollar: [ad, hedef, simge]. Hedef adres ise İTÜ'nün kendi sayfasında, # ile başlıyorsa panelde, işlevse pencerede açılır.
import { akademikTakvimAc, danismanAc, borcAc, transkriptAc } from "./ogrenci.js";

const P = "https://portal.itu.edu.tr/apps";
const O = "https://obs.itu.edu.tr/ogrenci";

export const ISLEMLER = {
  "Öğrenci işleri": [
    ["Ders kayıt", `${O}/DersKayitIslemleri/DersKayit`, "yaz"],
    ["Akademik takvim", (k) => akademikTakvimAc(k), "takvim"],
    ["Akademik durum", "#mezuniyet/durum", "not"],
    ["Transkript", (k) => transkriptAc(k), "dosya"],
    ["Staj", "#mezuniyet/staj", "canta"],
    ["Danışman", (k) => danismanAc(k), "kisi"],
    ["Borç", (k) => borcAc(k), "para"],
  ],
  "Hizmetler": [
    ["Yurt", `${P}/yurt`, "yatak"],
    ["Burs", `${P}/ogrenci/burs-islemleri/`, "para"],
    ["VPN", `${P}/hizmetler/vpn-hizmeti/vpn-hesabi-olustur.aspx`, "kilit"],
    ["Otopark", `${P}/hizmetler/otopark-hizmetleri/otopark-aboneligi.aspx`, "araba"],
    ["Kulüpler", `${P}/kulup-yonetim-sistemi`, "kisiler"],
  ],
};
