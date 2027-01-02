// Kısayollar: [ad, hedef, simge]. Hedef adres ise İTÜ'nün kendi sayfasında, # ile başlıyorsa panelde, işlevse pencerede açılır.
import { cv, dilde } from "./dil.js";
import { danismanAc, borcAc, transkriptAc, mikroKrediAc, kayitGecmisiAc, bursAc, otoparkAc } from "./ogrenci.js";

const P = "https://portal.itu.edu.tr/apps";
const O = "https://obs.itu.edu.tr/ogrenci";

export let ISLEMLER;
dilde(() => { ISLEMLER = {
  "Öğrenci işleri": [
    [cv("Ders kayıt"), `${O}/DersKayitIslemleri/DersKayit`, "yaz"],
    [cv("Kayıt geçmişi"), (k) => kayitGecmisiAc(k), "liste"],
    [cv("Akademik takvim"), "#takvim/akademik", "takvim"],
    [cv("Akademik durum"), "#mezuniyet/durum", "not"],
    [cv("Transkript"), (k) => transkriptAc(k), "dosya"],
    [cv("Mikrokredi"), (k) => mikroKrediAc(k), "dosya"],
    [cv("Staj"), "#mezuniyet/staj", "canta"],
    [cv("Danışman"), (k) => danismanAc(k), "kisi"],
    [cv("Borç"), (k) => borcAc(k), "para"],
  ],
  "Hizmetler": [
    [cv("Yurt"), `${P}/yurt`, "yatak"],
    [cv("Burs"), (k) => bursAc(k), "para"],
    ["VPN", `${P}/hizmetler/vpn-hizmeti/vpn-hesabi-olustur.aspx`, "kilit"],
    [cv("Otopark"), (k) => otoparkAc(k), "araba"],
    [cv("Kulüpler"), `${P}/kulup-yonetim-sistemi`, "kisiler"],
  ],
}; });
