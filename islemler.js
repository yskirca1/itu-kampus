// Kısayollar: [ad, hedef, simge]. Hedef adres ise İTÜ'nün kendi sayfasında, # ile başlıyorsa panelde, işlevse pencerede açılır.
import { akademikTakvimAc, danismanAc } from "./ogrenci.js";

const P = "https://portal.itu.edu.tr/apps";
const O = "https://obs.itu.edu.tr/ogrenci";

export const ISLEMLER = {
  "Öğrenci işleri": [
    ["Ders kayıt", `${O}/DersKayitIslemleri/DersKayit`, "yaz"],
    ["Akademik takvim", (k) => akademikTakvimAc(k), "takvim"],
    ["Transkript", `${O}/Belgeler/TranskriptOnizleme`, "dosya"],
    ["Mezuniyet", "#notlar/mezuniyet", "mezun"],
    ["Staj", "#notlar/staj", "canta"],
    ["Danışman", (k) => danismanAc(k), "kisi"],
  ],
  "Hizmetler": [
    ["Yurt", `${P}/yurt`, "yatak"],
    ["Burs", `${P}/ogrenci/burs-islemleri/`, "para"],
    ["VPN", `${P}/hizmetler/vpn-hizmeti/vpn-hesabi-olustur.aspx`, "kilit"],
    ["Otopark", `${P}/hizmetler/otopark-hizmetleri/otopark-aboneligi.aspx`, "araba"],
    ["Kulüpler", `${P}/kulup-yonetim-sistemi`, "kisiler"],
  ],
};
