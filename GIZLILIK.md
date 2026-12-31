# Verilerin nerede?

**Senin tarayıcında.** İTÜ Kampüs'ün sunucusu, kullanıcı hesabı, reklamı ya da kullanım takibi yok. Kendin geri bildirim göndermedikçe geliştirici senin hiçbir bilgini görmez.

## Nasıl çalışıyor?
Girişi İTÜ'nün kendi sayfasında yaparsın. Eklenti, tarayıcında açık olan o oturumla sayfaları senin yerine okur ve tek ekranda gösterir. Şifreni istemez, görmez, saklamaz.

## Nerelere bağlanıyor?
Bilgilerin için yalnız şu İTÜ adreslerine:

- `ninova.itu.edu.tr`
- `obs.itu.edu.tr` (Kepler)
- `portal.itu.edu.tr`
- `webmail.itu.edu.tr`
- `yardim.itu.edu.tr`
- `girisv3.itu.edu.tr` (İTÜ giriş sayfası)
- `takvim.sis.itu.edu.tr` (herkese açık akademik takvim; çerez ve bilgi gönderilmez)

Geliştiriciden herkese bir mesaj var mı diye de GitHub'daki `duyurular.json` dosyasına, yeni dönem programı yayınlandı mı diye Kepler'in herkese açık sayfasına bakar; bu isteklerde de senden bilgi gitmez.

Bir de yeni sürüm çıkmış mı diye 6 saatte bir GitHub'a (`raw.githubusercontent.com`) bakar. Bu istekte senden hiçbir bilgi ya da çerez gitmez; her siteye bağlanırken olduğu gibi GitHub yalnız IP adresini görür. **Güncelle**'ye basarsan yeni dosyalar da oradan iner ve yalnız senin seçtiğin eklenti klasörüne yazılır.

Bir bağlantıya tıklarsan o site her zamanki gibi yeni sekmede açılır. Maillerin içindeki dış resimler yüklenmez; böylece gönderen, maili açtığını resimden anlayamaz.

**GitHub'da yıldız ver** yalnız bir bağlantıdır: basıp basmadığın bir daha sorulmasın diye bu tarayıcıda tutulur, bir yere gönderilmez. **Kahve ısmarla** da yalnız böyle bir bağlantıdır: Kreosus sitesini açar. Eklenti oraya hiçbir bilgini göndermez, ödeme bilgilerini görmez.

## Tarayıcında ne saklanıyor?
Ekran hızlı açılsın ve yenilikler anlaşılsın diye: adın ve soyadın, ders, duyuru, ödev, dosya ve mesaj panosu başlıklarının listeleri, uzaktan ders oturumları, notlar, yoklama, program, finaller, kart bakiyesi, portal bildirimleri ve silene kadar duran bildirim listen, gelen kutusundaki son maillerin göndereni ve konusu, yarım kalan mail taslağın, ders programı taslakların, geçmiş derslerin ve harf notların, mezuniyet durumun, dönem ortalamaların ve staj kayıtların, bölümünün adı ve ayarların (menü genişliği dahil). Transkriptin, mikrokredi belgen, borç bilgin, ders kayıt geçmişin, burs başvuruların, otopark aboneliğin, danışmanın ve akademik takvim saklanmaz; açtığında Kepler ya da Portal'dan okunur.

Bunlar ayrıca şifrelenmez. Bilgisayarında aynı tarayıcı profilini kullanan biri paneli açarsa görebilir. Ortak bilgisayara kurma.

**Safari sürümü** Kepler'i okuyabilmek için açık Kepler sekmenden geçici oturum anahtarını alır. Bu anahtar yalnız tarayıcının belleğinde durur, diske yazılmaz, Kepler'den başka yere gönderilmez; İTÜ'nün çıkış sayfası açılınca silinir.

## Ne zaman bir şey gönderiliyor?
Yalnız sen istediğinde: Gönder'e bastığın mail, maile eklediğin dosya, yüklediğin ödev, mesaj panosuna yazdığın ileti ve açtığın yardım talebi. Bunlar da doğrudan İTÜ'nün sistemine gider.

**Geri bildirim** kutusu isteğe bağlıdır ve İTÜ'ye değil, geliştiricinin Google tablosuna (`script.google.com`) gider. Giden şeyler: verdiğin puanlar, yazdığın metin, türü, eklentinin sürümü, aynı gönderim iki kez yazılmasın diye rastgele bir numara ve adın. Adın Ninova'dan gelir ve kutuda değiştirilemez; **İsmimi gizle**'yi seçersen gönderilmez. Şikayetler isimle gönderilir. Ders, not ya da mail bilgin gitmez.

## Nasıl silerim?
Eklentiyi tarayıcıdan kaldır. Sakladığı her şey onunla birlikte silinir.

## Buna inanmak zorunda değilsin
- [manifest.json](manifest.json) içindeki `host_permissions` satırına bak: yalnız İTÜ adresleri var. Eklenti başka bir sitedeki oturumuna erişemez.
- Panel açıkken F12 > Ağ (Network) sekmesinde isteklerin nereye gittiğini kendin izle.
- Kodun tamamı bu depoda.
