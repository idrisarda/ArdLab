# ArdLab 3 – Geliştirici Ağı

`ArdLab2.html` dosyasına **dokunulmadı**. Bu klasör, sitenin HTML / CSS / JS olarak ayrılmış yeni sürümüdür.

| Dosya | İçerik |
|---|---|
| `index.html` | Sayfa iskeleti (ekranlar, pencereler) |
| `style.css` | Tüm tasarım: açık/koyu tema, mobil uyum |
| `app.js` | Tüm kod: Firebase, giriş, profil, projeler, mesajlar... |
| `firestore.rules` | Veritabanı güvenlik kuralları |

> Her şey Firebase'in **ücretsiz (Spark)** planıyla çalışır. Ücretli plan gerektiren hiçbir özellik eklenmedi.

---

## Kurulum (bir kerelik, 5 dakika)

### 1. Firestore kurallarını yükle (ZORUNLU)
Firebase Console → **Firestore Database → Rules** → `firestore.rules` dosyasının içeriğini yapıştır → **Publish**.
Bu yapılmazsa beğeni, yorum, mesaj ve bildirimler çalışmaz (ekranda kırmızı uyarı çıkar).

### 2. Google ve GitHub ile girişi aç
Firebase Console → **Authentication → Sign-in method**:
- **Google**: "Enable" de, kaydet. Bu kadar.
- **GitHub**:
  1. GitHub → Settings → Developer settings → **OAuth Apps → New OAuth App**
  2. *Authorization callback URL* alanına Firebase'in gösterdiği adresi yapıştır (`https://ardlab.firebaseapp.com/__/auth/handler`)
  3. GitHub'ın verdiği **Client ID** ve **Client Secret**'ı Firebase'e yapıştır, kaydet.

### 3. Kendini yönetici yap (Yönetim Paneli için)
1. Firebase Console → **Authentication → Users** → kendi hesabının **User UID** değerini kopyala.
2. Firebase Console → **Firestore Database → Start collection** → koleksiyon adı: `yoneticiler`
3. **Document ID** alanına kopyaladığın UID'i yapıştır. Bir alan ekle (ör. `ad` = `Arda`) → **Save**.
4. Siteye tekrar gir: profil menüsünde **Yönetim Paneli** çıkar.

> Yöneticiler sadece konsoldan eklenebilir; site üzerinden kimse kendini yönetici yapamaz.

### 4. Siteyi bir sunucu üzerinden aç
Google/GitHub girişi `file://` (dosyaya çift tıklama) ile **çalışmaz**. İki ücretsiz yol:

- **Bilgisayarında test:** VS Code'da *Live Server* eklentisi ile `index.html`'i aç
  veya bu klasörde `python -m http.server 5500` çalıştırıp `http://localhost:5500` adresine git.
- **İnternete yayınla (ücretsiz):** Firebase Hosting (Spark planında ücretsiz), GitHub Pages veya Netlify.
  Yayınladığın alan adını Firebase → Authentication → Settings → **Authorized domains** listesine ekle.

---

## Neler düzeltildi?

| # | Sorun | Çözüm |
|---|---|---|
| 1 | Google / GitHub butonları çalışmıyordu | Firebase popup girişi bağlandı |
| 2 | Proje dosyası aslında yüklenmiyordu | Dosya yükleme Storage (ücretli) gerektirdiği için kaldırıldı. Yerine **ekran görüntüsü / kapak resmi** eklendi (tarayıcıda küçültülüp ücretsiz Firestore'da saklanır) |
| 3 | Profil sonradan düzenlenemiyordu | "Profili Düzenle" eklendi (fotoğraf dahil) |
| 4 | Projeler düzenlenemiyordu | Kalem ikonu ile düzenleme eklendi |
| 5 | Şifremi unuttum yoktu | E-posta ile şifre sıfırlama eklendi |
| 6 | "Şartlar" linki boştu | Kullanım Şartları ve Gizlilik penceresi eklendi |
| 7 | Hata mesajları tek tipti | Her hata için anlaşılır Türkçe mesaj (e-posta kayıtlı, şifre zayıf, vb.) |
| 8 | "Eski Hesapları Temizle" herkese açıktı | Kaldırıldı (localStorage karmaşası da kaldırıldı, yerine Firestore'un kendi çevrimdışı önbelleği kullanılıyor) |
| 9 | Güvenlik açığı (XSS) | Tüm metinler temizleniyor, linklerde sadece `http/https` kabul ediliyor, `onclick` içine kullanıcı verisi yazılmıyor |
| 10 | Firestore kuralları belirsizdi | `firestore.rules` dosyası hazırlandı |
| 11 | Mobilde bozuk görünüm | Tam mobil uyum: alt sekme çubuğu, tek sütun kartlar, mobil sohbet ekranı |
| 12 | Sadece 10 teknoloji vardı | 34 teknoloji (C#, C++, TypeScript, Kotlin, Go, Docker...) + yetenek arama kutusu |
| + | Giriş e-postası herkesin okuyabildiği profilde duruyordu | Artık saklanmıyor; "Bana Ulaş" sadece profildeki iletişim e-postasını kullanır |

## Neler eklendi?

- **Keşfet sayfası**: tüm kullanıcıların projeleri ve geliştiriciler; teknolojiye göre filtre, "en yeni / en popüler" sıralama, "sadece takip ettiklerim"
- **Takip sistemi**: takip et / bırak, takipçi ve takip listeleri
- **Beğeni ve yorum**: her projeye kalp ve yorum; proje detay penceresi
- **Site içi mesajlaşma**: gerçek zamanlı sohbet, okunmamış sayacı, okundu bilgisi (✓✓)
- **Bildirimler**: zil ikonu → takip, beğeni, yorum bildirimleri
- **Profil fotoğrafı** (otomatik küçültülür)
- **Proje kapak resmi / ekran görüntüsü**
- **GitHub entegrasyonu**: profildeki GitHub linkinden herkese açık repolar otomatik listelenir, tek tıkla projeye eklenir
- **Paylaşılabilir profil linki**: `site.com/#@idrisarda1` (giriş yapan herkes açabilir)
- **Başarı rozetleri**: İlk 10 Üye, İlk Proje, Üretken, Çok Yönlü, Uzman, Popüler, Beğenilen
- **Karanlık mod** (sistem temasına göre otomatik başlar, ay/güneş butonuyla değişir)
- **Teknolojiye göre arama**: arama kutusuna "python" yaz → Python bilenler seviyeye göre listelenir
- **Toast bildirimleri ve yükleniyor animasyonları** (`alert()` / `confirm()` yerine)
- **Ana sayfa istatistikleri** ve son eklenen projeler
- Tarayıcı geri/ileri tuşu çalışır (`#kesfet`, `#projelerim`, `#mesajlar` ...)

## 3. sürümde eklenenler

| Özellik | Açıklama |
|---|---|
| **Hız** | Değişmeyen kartlar yeniden çizilmiyor, proje resimleri ayrı koleksiyonda ve sadece ekranda görününce iniyor, gölge/bulanıklık animasyonları ekran kartına uygun hale getirildi, yazı tipi ve ikonlar sayfayı bekletmiyor, profil önce önbellekten açılıyor. Animasyonların görünümü aynı. |
| **Proje linki** | Her projenin kendi linki var (`#proje/...`). Detay penceresindeki **Linki Kopyala** ile paylaşılabilir. Tarayıcının geri tuşu pencereyi kapatır. |
| **Kaydet** | Projelerdeki 🔖 simgesiyle kaydet; profil menüsü → **Kaydedilenler**. Sadece sen görürsün. |
| **E-posta doğrulama (isteğe bağlı)** | Kayıtta zorunlu değil. **Profilim → "E-postamı Doğrula"** ile mail gönderilir, bağlantıya tıklayıp "Doğruladım"a basınca adın yanında mavi tik ✓ ve "Doğrulanmış" rozeti çıkar. Google/GitHub ile girenler otomatik doğrulanmış sayılır. Rozeti sadece gerçekten doğrulayan alabilir (veritabanı kuralı). |
| **Hesabımı Sil** | Profil menüsü → Hesabımı Sil. Şifre (veya Google/GitHub ile yeniden giriş) + "SİL" yazarak profil, projeler, görseller, yorumlar, beğeniler ve mesajlar kalıcı silinir. |
| **Şikayet + Yönetim Paneli** | Proje, yorum ve kullanıcılar şikayet edilebilir (🚩). Yönetici panelde şikayetleri görür; içeriği silebilir, kullanıcıyı engelleyebilir veya şikayeti yoksayabilir. Engellenen kullanıcı siteye giremez. Projesi kaldırılan kişiye bildirim gider. |
| **Bana Ulaş** | Artık doğrudan **Gmail**'de, alıcısı o kişinin e-postası olan yeni bir mail penceresi açar. |

Eski sürümdeki proje resimleri, sahibi siteye ilk girdiğinde otomatik olarak yeni yapıya taşınır.

## 4. sürüm: Yeni Ana Sayfa (sosyal akış)

> ⚠️ Bu sürümle `firestore.rules` değişti (yeni `gonderiler` koleksiyonu). **Kuralları Firebase konsoluna tekrar yükle**, yoksa gönderiler görünmez.

| Bölüm | İçerik |
|---|---|
| **Sol** | Mini profil kartı + kısayollar: Kaydedilenler, Mesajlar (okunmamış sayısı), Takip Ettiklerim |
| **Orta** | "Ne üzerinde çalışıyorsun?" kutusu (500 karakter + 1 görsel, Ctrl+Enter ile paylaş) ve akış: **Herkes / Takip Ettiklerim** sekmeleri |
| **Akışta** | Gönderiler + "X yeni proje paylaştı" + "X Python seviyesini 8/10 yaptı" |
| **Gönderilerde** | ❤️ beğeni, 💬 yorum, 🔖 kaydet, 🔗 link, 🚩 şikayet, kendi gönderini silme. `#etiket` tıklanınca o etiketin sayfası açılır, `@kullanici` yazılan kişiye bildirim gider |
| **Sağ** | ❓ Çözüm Bekleyen Soru (başkalarının henüz kabul edilmiş cevabı olmayan soruları içinde en çok oy alan, "Cevapla" butonuyla), Popüler Teknolojiler, Popüler #Etiketler |
| **Profilim** | Profil Gücü kartı (%), eksik adımlara tıklayınca ilgili pencere açılır; %100 olunca kaybolur |
| **Mobil** | Sadece akış; Çözüm Bekleyen Soru en üstte |

Eski Ana Sayfa'nın yedeği: `C:\ArdLab\ArdLab3-yedek-2026-11-23_2049`

## Sohbet silme

Mesajlar sayfasında sohbetin üstündeki **Sohbeti Sil** butonu (veya listede sohbetin üzerine gelince çıkan 🗑️) iki seçenek sunar:

| Seçenek | Ne olur? |
|---|---|
| **Sadece benden sil** | Sohbet senin listenden kalkar, karşı taraf görmeye devam eder. Karşı taraf yeni mesaj atarsa sohbet sadece yeni mesajlarla geri gelir. |
| **Herkesten sil** | Sohbetteki tüm mesajlar iki taraftan da kalıcı olarak silinir. Geri alınamaz. |

Bu özellik için kuralları yeniden yüklemeye gerek yok.

## Kuralları tek komutla yüklemek

Klasörde `firebase.json` ve `.firebaserc` (proje: `ardlab`) var. Bilgisayarda Firebase CLI'ye giriş yapılmış olduğu için kuralları konsola kopyalamak yerine bu klasörde şunu çalıştırmak yeterli:

```bash
firebase deploy --only firestore:rules
```

Önce hata kontrolü için: `firebase deploy --only firestore:rules --dry-run`

## 5. sürüm: Geliştirici özellikleri

> ⚠️ `firestore.rules` yine değişti (yeni koleksiyonlar: `ilanlar`, `basvurular`, `sorular`, `cevaplar`, `oylar`). **Kuralları Firebase konsoluna tekrar yükle.**
> Yeni kodun çoğu `ozellikler.js` dosyasında. Önceki sürümün yedeği: `C:\ArdLab\ArdLab3-yedek-2026-12-12_1805`

| Özellik | Nasıl kullanılır |
|---|---|
| **Kod paylaşımı** | Gönderi ve yorumlarda kodu ` ``` ` arasına yaz (dil eklenebilir: ` ```dart `). Renkli, satır numaralı görünür, **Kopyala** butonu vardır. Gönderi kutusundaki **Kod** butonu şablonu ekler. Gönderiler artık 2000, yorumlar 1000 karakter. Satır içi kod için tek ` kullan. |
| **Markdown açıklama** | Proje açıklaması, sorular ve cevaplar Markdown destekler (## başlık, **kalın**, - liste, link, kod). Yazarken sağda canlı önizleme. Zararlı kodlar (DOMPurify ile) temizlenir. |
| **Ekip Bul** | Menüde **Ekip Bul**: ilan ver (roller + kaç kişi + son tarih), başkaları rol seçip başvurur, sen **İlanlarım** sekmesinden kabul/red edersin. Kabul edilince rol otomatik dolar. Her adımda bildirim gider. |
| **Soru-Cevap** | Menüde **Soru-Cevap**: soru sor, cevap yaz, ▲▼ ile oy ver. Soru sahibi **En iyi cevap seç** ile cevabı işaretler, o cevap en üste çıkar. Sekmeler: En Yeni / Popüler / Cevapsız / Çözüldü, etiket ve arama. |
| **Aktivite haritası** | Profilde son 12 ayın katkı takvimi (gönderi, proje, yorum, soru, cevap). Seri ve en aktif gün otomatik hesaplanır. |
| **Canlı demo** | Proje eklerken **Canlı Demo Linki** gir (https). Proje kartında "🟢 Canlı Demo" rozeti çıkar; detayda **Canlı Demo** sekmesinde proje sayfanın içinde çalışır, Masaüstü/Telefon görünümü seçilebilir. |

### Hatırla'nın canlı demosunu yayınlamak (ücretsiz)
1. Hatırla klasöründe: `flutter build web --base-href /hatirla/`
2. `build/web` içindeki dosyaları GitHub'da `hatirla` adlı bir repoya yükle.
3. Repo → **Settings → Pages** → Branch: `main` → Save. Birkaç dakika sonra `https://<kullaniciadin>.github.io/hatirla/` adresinde açılır.
4. Bu adresi ArdLab'da projenin **Canlı Demo Linki** kutusuna yaz.

## Tanıtım sayfası (giriş yapmamış ziyaretçiler)

Siteye ilk gelen kişi artık "Modern Bento" tanıtım sayfasını görür: karşılama, kaydırdıkça düzleşen site görüntüsü, özellikler (bento kutuları), 3 adımda başla, SSS ve "Ücretsiz Katıl" bölümü. Tüm butonlar gerçek kayıt / giriş / Google / GitHub pencerelerini açar. Kodu: `index.html` (#giris-sayfasi-kapsayici), `style.css` bölüm 14, `ozellikler.js` bölüm 7. Önceki giriş ekranının yedeği: `C:\ArdLab\ArdLab3-yedek-2026-12-12_1836`

## Yönetim Konsolu ve "admin" girişi

Yöneticiler, sitenin geri kalanından ayrı, tam ekran bir **Yönetim Konsolu** kullanır (`yonetim.js`):
Genel Bakış (istatistikler, 14 günlük aktivite grafiği, bekleyen işler, son hareketler), Kullanıcılar,
Projeler, Gönderiler, Soru-Cevap, Ekip İlanları, Şikayetler, İletişim ve Engellenenler. Her listede arama,
sağdan açılan detay paneli, silme ve engelleme işlemleri vardır.

**Sadece yönetim için hesap (sosyal profili yok):**
1. Firebase Console → Authentication → Users → **Add user**: e-posta `admin@ardlab.web.app`, şifreyi kendin belirle.
2. Oluşan kullanıcının **User UID** değerini kopyala.
3. Firestore Database → `yoneticiler` koleksiyonu → **Add document**: Document ID = bu UID, bir alan ekle (ör. `rol: "admin"`).
4. Giriş ekranında e-posta kutusuna sadece **`admin`** yazıp şifreyle giriş yap; doğrudan konsol açılır.

Profili olan bir hesap da `yoneticiler` koleksiyonuna eklenirse menüdeki **Yönetim Paneli** ile konsola girer, **Siteye Dön** ile çıkar.

## Finalize eklemeleri (Aralık 2026)

| Özellik | Nerede | Not |
|---|---|---|
| **GitHub'dan İçe Aktar** | Projelerim sayfası, "GitHub'dan İçe Aktar" butonu | Kullanıcı adı yazılır, açık depolar listelenir, seçilenler proje olur: README → açıklama, dil + konular → etiket (en fazla 6), website → canlı demo. Aynı depo iki kez eklenmez. GitHub'ın ücretsiz API'si kullanılır. |
| **Ekipten çıkarma** | Ekip Bul > İlanlarım | İlan sahibi kabul ettiği kişiyi çıkarabilir; rolün yeri boşalır, kişiye bildirim gider. |
| **İletişim formu** | Tanıtım sayfası menüsü ve alt bilgi, uygulama alt bilgisi, Hakkında, 404 sayfası | Giriş yapmadan da gönderilir. Mesajlar Firestore `iletisim` koleksiyonuna yazılır, **sadece yöneticiler** okur. Ücretsiz Spark planında çalışır. |
| **Yönetim Paneli > İletişim** | Yönetim Paneli'nde 4. sekme | Yeni mesaj sayacı, "Gmail ile Yanıtla", Okundu/Okunmadı, Sil |
| **404 sayfası** | Giriş yapmışken bilinmeyen bir adres (ör. `#olmayan-sayfa`) | Ana Sayfaya Dön / Geri Git / Hata Bildir |
| **Hakkında** | Alt bilgilerdeki "Hakkında" linki | Amaç, özellikler, teknolojiler, geliştirici |
| **KVKK aydınlatma metni** | "Kullanım Şartları ve Gizlilik" penceresi | Hangi veri neden işlenir, nerede saklanır, haklar |
| **Sekme simgesi** | `favicon.svg` | |
| **Paylaşım önizlemesi** | `<head>` içindeki og:/twitter: etiketleri + `paylasim.png` (1200×630) | Görsel, site `https://ardlab.web.app` adresinde yayına alınınca görünür. Farklı adreste yayınlanırsa `index.html` içindeki 3 adresi değiştir. |

İletişim formu güvenliği: alan uzunluk sınırları, e-posta biçimi ve konu listesi **güvenlik kurallarında** da kontrol edilir; ziyaretçiler mesajları okuyamaz; aynı tarayıcıdan 60 saniyede bir gönderim; botlar için görünmez tuzak alanı.

## Ücretli plan nedeniyle EKLENMEYENLER

| Özellik | Neden |
|---|---|
| Gerçek dosya (ZIP/PDF) yükleme | Firebase Storage artık ücretli (Blaze) plan istiyor. Projeye GitHub/Drive linki eklemek ücretsiz alternatiftir. |
| Telefona anlık (push) bildirim / e-posta bildirimi | Sunucu tarafı kod (Cloud Functions) gerekir → ücretli plan. Site içi bildirimler ücretsiz ve çalışıyor. |

## Bilinmesi gereken sınırlar

- Projeler kullanıcının profil dokümanında tutulur. Firestore'da bir doküman en fazla **1 MB** olabilir; kapak resimleri küçültüldüğü için yaklaşık **15–20 resimli proje** sığar. Sınıra yaklaşınca site uyarır.
- Uygulama tüm kullanıcıları, beğenileri ve yorumları canlı dinler. Birkaç yüz kullanıcıya kadar sorunsuzdur ve ücretsiz kota (günlük 50.000 okuma) yeterlidir.
- GitHub, giriş yapılmadan saatte 60 istek izni verir; repolar 10 dakika önbellekte tutulur.
- Eski sürümdeki tüm kullanıcılar, yetenekler ve projeler aynen görünür (veri yapısı uyumlu).
