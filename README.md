# ArdLab – Geliştirici Ağı

Türkçe konuşan geliştiricilerin projelerini sergilediği, kod paylaştığı, soru sorup cevapladığı ve birlikte ekip kurduğu **ücretsiz** bir geliştirici sosyal ağı.

🔗 Canlı site: *yakında*

## Özellikler
- **Profil ve portfolyo**: yetenekler, projeler, canlı demo linkleri, aktivite haritası
- **GitHub hesabı bağlama**: kendi depolarını (gizliler dahil) tek tıkla proje olarak ekleme (README, dil, konular)
- **Kod paylaşımı**: Markdown ve renkli kod blokları, beğeni ve yorum
- **Soru-Cevap**: oylama, en iyi cevabı seçme, çözülmemiş sorular
- **Ekip Bul**: rol bazlı ilan, başvuru (GitHub / proje ekleme), kabul, red, ekipten çıkarma
- **Mesajlaşma ve bildirimler**
- **Yönetim konsolu**: tam ekran admin paneli (istatistikler, kullanıcı/içerik tabloları, şikayetler, engelleme)
- **Bize Ulaşın** formu
- Açık / koyu tema, mobil uyumlu tasarım

## Kullanılan teknolojiler
HTML5 · CSS3 · JavaScript (ES2020) · Firebase Authentication · Cloud Firestore · Firestore Güvenlik Kuralları · marked · DOMPurify · highlight.js · Font Awesome

Her şey Firebase'in **ücretsiz Spark planı** ile çalışır.

## Dosyalar
| Dosya | İçerik |
|---|---|
| `index.html` | Sayfa iskeleti (ekranlar, pencereler) |
| `style.css` | Tasarım: açık/koyu tema, mobil uyum |
| `app.js` | Ana kod: Firebase, giriş, profil, projeler, mesajlar |
| `ozellikler.js` | Ek özellikler: Markdown, Ekip Bul, Soru-Cevap, iletişim, GitHub aktarma |
| `yonetim.js` | Yönetim konsolu (sadece yöneticiler) |
| `firestore.rules` | Veritabanı güvenlik kuralları |

## Çalıştırma
Bir yerel sunucuyla açman yeterli:

```bash
python sunucu.py
```

(`sunucu.py` önbelleği kapatır ve sadece bu bilgisayardan erişime izin verir.)

Ardından tarayıcıda `http://localhost:5500` adresine git. Kurulum ayrıntıları için [BENIOKU.md](BENIOKU.md) dosyasına bak.

## Geliştirici
**İdris Arda Kılınç** · Giresun Üniversitesi, Bilgisayar Programcılığı
[GitHub](https://github.com/idrisarda) · [LinkedIn](https://www.linkedin.com/in/idris-arda-k%C4%B1l%C4%B1n%C3%A7-b02735395/)
