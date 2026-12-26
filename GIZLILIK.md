# Verilerin nerede?

**Senin tarayıcında.** İTÜ Kampüs'ün sunucusu, kullanıcı hesabı, reklamı ya da kullanım takibi yok. Geliştirici senin hiçbir bilgini görmez.

## Nasıl çalışıyor?
Girişi İTÜ'nün kendi sayfasında yaparsın. Eklenti, tarayıcında açık olan o oturumla sayfaları senin yerine okur ve tek ekranda gösterir. Şifreni istemez, görmez, saklamaz.

## Nerelere bağlanıyor?
Yalnız şu İTÜ adreslerine:

- `ninova.itu.edu.tr`
- `obs.itu.edu.tr` (Kepler)
- `portal.itu.edu.tr`
- `webmail.itu.edu.tr`
- `yardim.itu.edu.tr`
- `girisv3.itu.edu.tr` (İTÜ giriş sayfası)

Bir bağlantıya tıklarsan o site her zamanki gibi yeni sekmede açılır. Maillerin içindeki dış resimler yüklenmez; böylece gönderen, maili açtığını resimden anlayamaz.

## Tarayıcında ne saklanıyor?
Ekran hızlı açılsın ve yenilikler anlaşılsın diye: adın, ders, duyuru, ödev, dosya ve mesaj panosu başlıklarının listeleri, uzaktan ders oturumları, notlar, yoklama, program, finaller, kart bakiyesi, portal bildirimleri, gelen kutusundaki son maillerin göndereni ve konusu, yarım kalan mail taslağın ve ayarların.

Bunlar ayrıca şifrelenmez. Bilgisayarında aynı tarayıcı profilini kullanan biri paneli açarsa görebilir. Ortak bilgisayara kurma.

## Ne zaman bir şey gönderiliyor?
Yalnız sen istediğinde: Gönder'e bastığın mail, maile eklediğin dosya, yüklediğin ödev, mesaj panosuna yazdığın ileti ve açtığın yardım talebi. Bunlar da doğrudan İTÜ'nün sistemine gider.

## Nasıl silerim?
Eklentiyi tarayıcıdan kaldır. Sakladığı her şey onunla birlikte silinir.

## Buna inanmak zorunda değilsin
- [manifest.json](manifest.json) içindeki `host_permissions` satırına bak: yalnız İTÜ adresleri var.
- Panel açıkken F12 > Ağ (Network) sekmesinde isteklerin nereye gittiğini kendin izle.
- Kodun tamamı bu depoda.
