# Verilerin nerede?

**Senin tarayıcında.** İTÜ Kampüs'ün kendi sunucusu, kullanıcı hesabı ya da reklamı yok. Kullanım ölçümünü açmadıkça ve geri bildirim göndermedikçe geliştirici senden hiçbir şey görmez.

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

Geliştiriciden herkese bir mesaj var mı diye de GitHub'daki `duyurular.json` dosyasına, yeni dönem programı yayınlandı mı diye Kepler'in herkese açık sayfasına bakar; bu isteklerde de senden bilgi gitmez. Derslerin önceki dönem not dağılımı da Kepler'in herkese açık sayfasından okunur; yalnız dersin kodu sorulur, kim olduğun gitmez.

Bir de yeni sürüm çıkmış mı diye 6 saatte bir GitHub'a (`raw.githubusercontent.com`) bakar. Bu istekte senden hiçbir bilgi ya da çerez gitmez; her siteye bağlanırken olduğu gibi GitHub yalnız IP adresini görür. **Güncelle**'ye basarsan yeni dosyalar da oradan iner ve yalnız senin seçtiğin eklenti klasörüne yazılır. Chrome Web Mağazası ve Firefox sürümleri bunu yapmaz; onları tarayıcın kendi mağazasından günceller.

Bir bağlantıya tıklarsan o site her zamanki gibi yeni sekmede açılır. Maillerin içindeki dış resimler yüklenmez; böylece gönderen, maili açtığını resimden anlayamaz.

**GitHub'da yıldız ver** yalnız bir bağlantıdır: basıp basmadığın bir daha sorulmasın diye bu tarayıcıda tutulur, bir yere gönderilmez. **Kahve ısmarla** da yalnız böyle bir bağlantıdır: Kreosus sitesini açar. Eklenti oraya hiçbir bilgini göndermez, ödeme bilgilerini görmez.

## Tarayıcında ne saklanıyor?
Ekran hızlı açılsın ve yenilikler anlaşılsın diye: adın ve soyadın, ders, duyuru, ödev, dosya ve mesaj panosu başlıklarının listeleri, uzaktan ders oturumları, notlar, yoklama, program, finaller, eklediğin vizelerin günü, saati ve yeri, sınav hatırlatmaların, İTÜ'nün herkese açık akademik takvimi, kart bakiyesi, portal bildirimleri, bildirim listen (en yeni 2000 kayıt) ve "Gördüm" dediklerin ile sildiklerin, gelen kutusundaki son maillerin göndereni ve konusu, yarım kalan mail taslağın, ders programı taslakların, geçmiş derslerin ve harf notların, mezuniyet durumun, dönem ortalamaların ve staj kayıtların, bölümünün adı ve ayarların (dil, menü genişliği ve menü düzeni dahil). Transkriptin, mikrokredi belgen, borç bilgin, ders kayıt geçmişin, burs başvuruların, otopark aboneliğin ve danışmanın saklanmaz; açtığında Kepler ya da Portal'dan okunur.

Bunlar ayrıca şifrelenmez. Bilgisayarında aynı tarayıcı profilini kullanan biri paneli açarsa görebilir. Ortak bilgisayara kurma.

**Safari sürümü** Kepler'i okuyabilmek için açık Kepler sekmenden geçici oturum anahtarını alır. Bu anahtar yalnız tarayıcının belleğinde durur, diske yazılmaz, Kepler'den başka yere gönderilmez; İTÜ'nün çıkış sayfası açılınca silinir.

**Firefox sürümünde** İTÜ sitelerine erişimi Firefox'un eklenti ayarlarından istediğin zaman kapatabilirsin. Kullanım ölçümü ve isimle geri bildirim için panelin sorusuna ek olarak Firefox'un kendi izni de istenir; vermezsen hiçbiri gitmez.

## Ne zaman bir şey gönderiliyor?
Yalnız sen istediğinde: Gönder'e bastığın mail, maile eklediğin dosya, yüklediğin ödev, mesaj panosuna yazdığın ileti, açtığın yardım talebi ve mail kutunda açtığın yeni klasör. Bunlar da doğrudan İTÜ'nün sistemine gider.

**Geri bildirim** kutusu isteğe bağlıdır ve İTÜ'ye değil, geliştiricinin Google tablosuna (`script.google.com`) gider. Giden şeyler: verdiğin puanlar, yazdığın metin, türü, eklentinin sürümü, aynı gönderim iki kez yazılmasın diye rastgele bir numara ve adın. Adın Ninova'dan gelir ve kutuda değiştirilemez; **İsmimi gizle**'yi seçersen gönderilmez. Şikayetler isimle gönderilir. Ders, not ya da mail bilgin gitmez.

**Kullanım ölçümü** isteğe bağlıdır. İlk açılışta sorulur; **Evet** demedikçe hiçbir şey ölçülmez ve gönderilmez. Açarsan günde en çok bir kez geliştiricinin Google tablosuna (`script.google.com`) şunlar gider:
- hangi sayfada kaç saniye kaldığın, sayfaları hangi sırayla gezdiğin ve en son hangisinden çıktığın
- ara, bildirimler, ayarlar, yenile ve geri bildirim düğmelerine kaç kez bastığın
- panele girdiğin zaman (gün, saat, dakika ve saniye), eklentinin sürümü ve her ziyaret ile bu kurulum için üretilen rastgele numaralar

Saat bilgisi sonradan eklendi: ölçüme daha önce izin verdiysen ayrıca sorulur, istemezsen yalnız gün gider.

Kurulum numarası aynı tarayıcıdan gelen ziyaretleri birbirine bağlar; adınla, öğrenci numaranla ya da mailinle eşleştirilmez. Sayfalar yalnız genel adıyla yazılır ("Mail", "Notlar"); hangi dersi, notu ya da maili açtığın gitmez. Her sitede olduğu gibi bağlantıyı ve IP adresini Google görür; IP adresi geliştiriciye iletilmez, tabloya yazılmaz. Bu bilgiler yalnız İTÜ Kampüs'ü geliştirmek için kullanılır, satılmaz ve başkasıyla paylaşılmaz.

**Ayarlar > Gizlilik**'ten istediğin zaman kapatabilirsin; kapatınca bekleyen kayıtlar ve kurulum numaran tarayıcından silinir. Daha önce gidenlerin silinmesini istersen kapatmadan önce oradaki numarayı geri bildirim kutusundan yaz.

**CRN'leri doldur** (Program taslağı ve Kepler'in ders kayıt sayfasının üstündeki etiket): planındaki CRN'leri Kepler'in ders kayıt sayfasındaki kutulara yazar, kaydı göndermez. CRN'ler bunun için en çok 10 dakika tarayıcında bekler, yazılınca silinir.

**Çıkış yap** (Ayarlar): İTÜ sitelerinin bu tarayıcıdaki oturum çerezlerini siler. Çerezler yalnız bunun için kullanılır, okunup saklanmaz ve hiçbir yere gönderilmez.

## Nasıl silerim?
Eklentiyi tarayıcıdan kaldır. Sakladığı her şey onunla birlikte silinir.

## Buna inanmak zorunda değilsin
- [manifest.json](manifest.json) içindeki `host_permissions` satırına bak: yalnız İTÜ adresleri var. Eklenti başka bir sitedeki oturumuna erişemez.
- Panel açıkken F12 > Ağ (Network) sekmesinde isteklerin nereye gittiğini kendin izle.
- Kodun tamamı bu depoda.
