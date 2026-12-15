'use strict';
/* =========================================================
   ArdLab - Uygulama Kodu (app.js)

   İÇİNDEKİLER
   1.  Firebase bağlantısı
   2.  Uygulama durumu (state)
   3.  Yardımcı fonksiyonlar (güvenlik, toast, resim küçültme...)
   4.  Hızlı ekran güncelleme (sadece değişen kısımlar çizilir) ve tembel resim yükleme
   5.  Teknoloji veritabanı
   6.  Ekranlar, pencereler (modal), tema
   7.  Kimlik doğrulama (e-posta, Google, GitHub, şifre sıfırlama, e-posta doğrulama)
   8.  Canlı veri dinleyicileri ve hızlı arama tabloları
   9.  Sayfa yönlendirme (#kesfet, #@etiket, #proje/... )
   10. Kart / HTML üreticileri
   11. Sayfa çizimleri
   12. Profil kurulum / düzenleme
   13. Yetenekler
   14. Projeler ve proje görselleri
   15. Beğeni, kaydetme, yorum, takip
   16. Mesajlaşma
   17. Bildirimler
   18. Arama
   19. GitHub entegrasyonu
   20. Şikayet sistemi ve yönetim paneli
   21. Hesap silme
   22. Tıklama yönetimi (data-eylem) ve başlatma

   NOT: Bu sürüm yalnızca Firebase'in ÜCRETSİZ (Spark) planındaki
   özellikleri kullanır: Authentication + Firestore.
   ========================================================= */


/* =========================================================
   1. FIREBASE BAĞLANTISI
   ========================================================= */
const firebaseConfig = {
    apiKey: "AIzaSyDkeFLMm5T0HJzgM9aGqM2mID2g7WpPW2c",
    authDomain: "ardlab.firebaseapp.com",
    projectId: "ardlab",
    storageBucket: "ardlab.firebasestorage.app",
    messagingSenderId: "365163079127",
    appId: "1:365163079127:web:28c42c49e3d524138f5792"
};
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
// Çevrimdışı önbellek: sayfa yenilenince veriler anında gelir, internet kopsa da okunabilir
db.enablePersistence({ synchronizeTabs: true }).catch(() => {});
const FS = firebase.firestore.FieldValue;


/* =========================================================
   2. UYGULAMA DURUMU
   ========================================================= */
const D = {
    uid: null,                 // giriş yapan kullanıcının uid'si
    profil: null,              // giriş yapan kullanıcının profil dokümanı
    yonetici: false,           // yönetici mi?
    kullanicilar: [],
    kullanicilarYuklendi: false,
    begeniler: [],
    yorumlar: [],
    mesajlar: [],
    bildirimler: [],
    gonderiler: [],            // Ana Sayfa akışındaki kısa gönderiler (canlı)
    sikayetler: [],            // sadece yöneticiler
    engelliler: [],            // sadece yöneticiler
    iletisim: [],              // iletişim formu mesajları (sadece yöneticiler)
    dinleyiciler: [],
    izinUyarisiGosterildi: false,

    // Hızlı arama tabloları (her güncellemede bir kez hesaplanır)
    begeniSay: new Map(), sahipBegeniSay: new Map(), benimBegeniler: new Set(),
    yorumHarita: new Map(), takipciHarita: new Map(), projeListesi: null,

    aktifSayfa: null,
    sonSayfaHash: 'anasayfa',
    baskaUid: null,
    bekleyenRota: false,
    aktifSohbet: null,
    acikProje: null,
    detayIcGecis: false,       // detay penceresi site içinden mi açıldı (geri tuşu için)
    kisiListesi: null,
    sikayetHedef: null,
    yonetimSekme: 'acik',

    akisSekme: 'herkes',       // 'herkes' | 'takip'
    akisEtiket: null,          // #etiket filtresi
    akisLimit: 30,             // akışta gösterilen öğe sayısı ("Daha fazla" ile artar)
    gonderiGorsel: '',         // paylaşılmayı bekleyen gönderi görseli

    projeFiltresi: 'TÜMÜ',
    kesfetSekme: 'projeler',
    duzenlenenProjeId: null,
    projeGorsel: undefined,    // undefined: değişmedi, '': kaldırıldı, 'data:...': yeni
    kurulumModu: 'yeni',
    yeniFoto: undefined,

    gorselOnbellek: new Map(), // proje görselleri (bir kez indirilir)
    gorselTasimaYapildi: false,
    ghOnbellek: {},
    okunduIsaretlenen: new Set(),
    sonMesajSayisi: {},
    dogrulamaSonGonderim: 0,
    onayCozucu: null
};


/* =========================================================
   3. YARDIMCI FONKSİYONLAR
   ========================================================= */
const $ = (id) => document.getElementById(id);

// HTML'e basılan her metin bundan geçer (XSS koruması)
function esc(m) {
    return String(m ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Sadece http/https linklerine izin ver. "javascript:..." gibi zararlı linkler boş döner.
function guvenliUrl(u) {
    const s = String(u || '').trim();
    if (!s) return '';
    try {
        const url = new URL(s);
        return (url.protocol === 'https:' || url.protocol === 'http:') ? url.href : '';
    } catch (e) {
        return '';
    }
}

function guvenliResim(u) {
    const s = String(u || '');
    if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(s)) return s;
    return guvenliUrl(s);
}

function gecerliEmail(e) {
    return /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(String(e || ''));
}

// "Bana Ulaş": doğrudan Gmail'de, alıcısı dolu yeni bir e-posta penceresi açar
function gmailLinki(email, konu) {
    return 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(email) + '&su=' + encodeURIComponent(konu);
}

function norm(s) {
    return String(s || '').toLocaleLowerCase('tr-TR').trim();
}

function arttir(harita, anahtar) {
    harita.set(anahtar, (harita.get(anahtar) || 0) + 1);
}

function gecenZaman(ms) {
    if (!ms) return '';
    const fark = (Date.now() - ms) / 1000;
    if (fark < 60) return 'az önce';
    if (fark < 3600) return Math.floor(fark / 60) + ' dk önce';
    if (fark < 86400) return Math.floor(fark / 3600) + ' sa önce';
    if (fark < 604800) return Math.floor(fark / 86400) + ' gün önce';
    return new Date(ms).toLocaleDateString('tr-TR');
}

function toast(mesaj, tip = 'bilgi', sure = 3500) {
    const ikon = { bilgi: 'fa-circle-info', basari: 'fa-circle-check', hata: 'fa-circle-exclamation' }[tip] || 'fa-circle-info';
    const el = document.createElement('div');
    el.className = 'toast ' + tip;
    el.innerHTML = `<i class="fa-solid ${ikon}"></i><span>${esc(mesaj)}</span>`;
    $('toast-kutusu').appendChild(el);
    setTimeout(() => { el.classList.add('cikiyor'); setTimeout(() => el.remove(), 300); }, sure);
}

function butonYukleniyor(btn, aktif, metin = 'Kaydediliyor...') {
    if (!btn) return;
    if (aktif) {
        btn.dataset.eskiMetin = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `<span class="spinner kucuk"></span> ${esc(metin)}`;
    } else {
        btn.disabled = false;
        if (btn.dataset.eskiMetin) btn.innerHTML = btn.dataset.eskiMetin;
    }
}

// confirm() yerine şık onay penceresi. Promise<boolean> döner.
function onayIste(metin, evetMetni = 'Evet, sil') {
    return new Promise(coz => {
        $('onay-metni').textContent = metin;
        $('onay-evet').textContent = evetMetni;
        const bitir = (sonuc) => {
            D.onayCozucu = null;
            $('modal-onay').classList.remove('aktif');
            coz(sonuc);
        };
        D.onayCozucu = bitir;
        $('onay-evet').onclick = () => bitir(true);
        $('onay-hayir').onclick = () => bitir(false);
        $('modal-onay').classList.add('aktif');
    });
}

// Seçilen resmi tarayıcıda küçültüp JPEG'e çevirir (Storage gerekmez, ücretsiz)
function resimKucult(dosya, maxBoyut, kalite) {
    return new Promise((coz, reddet) => {
        if (!dosya || !dosya.type.startsWith('image/')) return reddet(new Error('Lütfen bir resim dosyası seçin.'));
        if (dosya.size > 15 * 1024 * 1024) return reddet(new Error('Resim 15 MB\'den büyük olamaz.'));
        const okuyucu = new FileReader();
        okuyucu.onerror = () => reddet(new Error('Dosya okunamadı.'));
        okuyucu.onload = () => {
            const img = new Image();
            img.onerror = () => reddet(new Error('Resim açılamadı.'));
            img.onload = () => {
                const oran = Math.min(1, maxBoyut / Math.max(img.width, img.height));
                const tuval = document.createElement('canvas');
                tuval.width = Math.round(img.width * oran);
                tuval.height = Math.round(img.height * oran);
                const ctx = tuval.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, tuval.width, tuval.height);
                ctx.drawImage(img, 0, 0, tuval.width, tuval.height);
                coz(tuval.toDataURL('image/jpeg', kalite));
            };
            img.src = okuyucu.result;
        };
        okuyucu.readAsDataURL(dosya);
    });
}

function hataMetni(err) {
    const kod = err && err.code ? err.code : '';
    const harita = {
        'auth/email-already-in-use': 'Bu e-posta adresiyle zaten bir hesap var. Giriş yapmayı dene.',
        'auth/invalid-email': 'Geçersiz e-posta adresi.',
        'auth/weak-password': 'Şifre çok zayıf. En az 6 karakter kullan.',
        'auth/user-not-found': 'Bu e-posta ile kayıtlı hesap bulunamadı.',
        'auth/wrong-password': 'Şifre hatalı.',
        'auth/invalid-credential': 'E-posta veya şifre hatalı.',
        'auth/invalid-login-credentials': 'E-posta veya şifre hatalı.',
        'auth/missing-password': 'Lütfen şifreni yaz.',
        'auth/too-many-requests': 'Çok fazla deneme yapıldı. Biraz bekleyip tekrar dene.',
        'auth/network-request-failed': 'İnternet bağlantısı yok veya sunucuya ulaşılamıyor.',
        'auth/popup-blocked': 'Açılır pencere tarayıcı tarafından engellendi. İzin verip tekrar dene.',
        'auth/popup-closed-by-user': 'Giriş penceresi kapatıldı.',
        'auth/user-mismatch': 'Farklı bir hesapla giriş yaptın. Kendi hesabınla tekrar dene.',
        'auth/requires-recent-login': 'Güvenlik için tekrar giriş yapman gerekiyor.',
        'auth/account-exists-with-different-credential': 'Bu e-posta başka bir giriş yöntemiyle kayıtlı. O yöntemle giriş yap.',
        'auth/operation-not-allowed': 'Bu giriş yöntemi Firebase konsolunda henüz etkinleştirilmemiş.',
        'auth/unauthorized-domain': 'Bu alan adı Firebase konsolunda yetkili değil (Authentication > Settings > Authorized domains).',
        'auth/operation-not-supported-in-this-environment': 'Google/GitHub girişi için siteyi bir sunucu üzerinden açmalısın (BENIOKU dosyasına bak).',
        'permission-denied': 'Bu işlem için izin yok. (Firestore kuralları yüklenmemiş olabilir.)',
        'unavailable': 'Sunucuya ulaşılamıyor. İnternet bağlantını kontrol et.'
    };
    return harita[kod] || (err && err.message) || 'Bilinmeyen bir hata oluştu.';
}

function formHata(id, mesaj) {
    const el = $(id);
    if (!el) return;
    el.textContent = mesaj || '';
    el.classList.toggle('goster', !!mesaj);
}


/* =========================================================
   4. HIZLI EKRAN GÜNCELLEME VE TEMBEL RESİM YÜKLEME
   ========================================================= */

/* yamala(kutu, html): Kutunun içeriğini yeni HTML ile günceller ama
   DEĞİŞMEYEN kartlara dokunmaz. Böylece bir beğeni geldiğinde 300 kartın
   hepsi yeniden çizilmez, resimler tekrar yüklenmez, ekran titremez. */
function yamala(kutu, html) {
    if (!kutu || kutu._html === html) return;
    kutu._html = html;
    const sablon = document.createElement('template');
    sablon.innerHTML = html;
    const yeniler = [...sablon.content.childNodes].filter(n => n.nodeType === 1 || (n.nodeType === 3 && n.textContent.trim()));

    // Mevcut düğümleri HTML'lerine göre havuza koy
    const havuz = new Map();
    for (const n of kutu.childNodes) {
        if (n.nodeType === 1 && n._html) {
            if (!havuz.has(n._html)) havuz.set(n._html, []);
            havuz.get(n._html).push(n);
        }
    }
    const sonuc = yeniler.map(n => {
        if (n.nodeType !== 1) return n;
        const h = n.outerHTML;
        const eskiler = havuz.get(h);
        if (eskiler && eskiler.length) return eskiler.shift();   // aynısı var: yeniden kullan
        n._html = h;
        return n;
    });
    sonuc.forEach((n, i) => {
        const yer = kutu.childNodes[i];
        if (yer !== n) kutu.insertBefore(n, yer || null);
    });
    while (kutu.childNodes.length > sonuc.length) kutu.removeChild(kutu.lastChild);
    gorselleriBagla(kutu);
}

// Proje görselleri ekranda görünmeye yaklaşınca indirilir
const gorselGozlemci = new IntersectionObserver((girdiler) => {
    girdiler.forEach(g => {
        if (!g.isIntersecting) return;
        gorselGozlemci.unobserve(g.target);
        gorselVerisi(g.target.dataset.gorsel, g.target.dataset.surum).then(v => gorselKoy(g.target, v));
    });
}, { rootMargin: '400px' });

function gorselAnahtari(anahtar, surum) { return anahtar + '|' + (surum || ''); }

function gorselKoy(img, veri) {
    if (!veri) { img.classList.add('yok'); return; }
    img.onload = () => img.classList.add('yuklendi');
    img.src = veri;
    if (img.complete) img.classList.add('yuklendi');
}

function gorselVerisi(anahtar, surum) {
    const k = gorselAnahtari(anahtar, surum);
    const onbellek = D.gorselOnbellek.get(k);
    if (onbellek !== undefined) return Promise.resolve(onbellek);
    const istek = (async () => {
        const { proje } = projeBul(anahtar);
        if (proje && proje.gorsel) return guvenliResim(proje.gorsel);   // eski sürümden kalan kayıt
        const doc = await db.collection('gorseller').doc(anahtar).get();
        return doc.exists ? guvenliResim(doc.data().veri) : '';
    })().then(v => { D.gorselOnbellek.set(k, v); return v; })
        .catch(() => { D.gorselOnbellek.delete(k); return ''; });
    D.gorselOnbellek.set(k, istek);
    return istek;
}

function gorselleriBagla(kutu) {
    kutu.querySelectorAll('img[data-gorsel]:not([src])').forEach(img => {
        const v = D.gorselOnbellek.get(gorselAnahtari(img.dataset.gorsel, img.dataset.surum));
        if (typeof v === 'string') gorselKoy(img, v);
        else gorselGozlemci.observe(img);
    });
    // Profil fotoğrafları HTML'e gömülmez, sonradan yerleştirilir (karşılaştırma hızlı olsun diye)
    kutu.querySelectorAll('[data-av]:not([data-av-ok])').forEach(el => {
        el.dataset.avOk = '1';
        const kisi = kisiBul(el.dataset.av);
        const foto = guvenliResim(kisi && kisi.foto);
        if (!foto) return;
        const img = new Image();
        img.alt = '';
        img.decoding = 'async';
        img.src = foto;
        el.textContent = '';
        el.appendChild(img);
    });
}


/* =========================================================
   5. TEKNOLOJİ VERİTABANI
   ========================================================= */
const TEKNOLOJILER = {
    'python':     { ad: 'Python',     ikon: 'fa-brands fa-python',    renk: '#3776AB' },
    'java':       { ad: 'Java',       ikon: 'fa-brands fa-java',      renk: '#E76F00' },
    'flutter':    { ad: 'Flutter',    kisa: 'Fl',                     renk: '#54C5F8' },
    'react':      { ad: 'React',      ikon: 'fa-brands fa-react',     renk: '#61DAFB' },
    'html':       { ad: 'HTML',       ikon: 'fa-brands fa-html5',     renk: '#E34F26' },
    'css':        { ad: 'CSS',        ikon: 'fa-brands fa-css3-alt',  renk: '#264DE4' },
    'javascript': { ad: 'JavaScript', ikon: 'fa-brands fa-js',        renk: '#F0C000' },
    'node.js':    { ad: 'Node.js',    ikon: 'fa-brands fa-node-js',   renk: '#339933' },
    'sql':        { ad: 'SQL',        ikon: 'fa-solid fa-database',   renk: '#F29111' },
    'figma':      { ad: 'Figma',      ikon: 'fa-brands fa-figma',     renk: '#F24E1E' },
    'typescript': { ad: 'TypeScript', kisa: 'TS',                     renk: '#3178C6' },
    'c':          { ad: 'C',          kisa: 'C',                      renk: '#5C6BC0' },
    'c++':        { ad: 'C++',        kisa: 'C++',                    renk: '#00599C' },
    'c#':         { ad: 'C#',         kisa: 'C#',                     renk: '#68217A' },
    'go':         { ad: 'Go',         ikon: 'fa-brands fa-golang',    renk: '#00ADD8' },
    'rust':       { ad: 'Rust',       ikon: 'fa-brands fa-rust',      renk: '#B7410E' },
    'kotlin':     { ad: 'Kotlin',     kisa: 'Kt',                     renk: '#7F52FF' },
    'swift':      { ad: 'Swift',      ikon: 'fa-brands fa-swift',     renk: '#F05138' },
    'dart':       { ad: 'Dart',       kisa: 'Dt',                     renk: '#0175C2' },
    'php':        { ad: 'PHP',        ikon: 'fa-brands fa-php',       renk: '#777BB4' },
    'laravel':    { ad: 'Laravel',    ikon: 'fa-brands fa-laravel',   renk: '#FF2D20' },
    'vue':        { ad: 'Vue.js',     ikon: 'fa-brands fa-vuejs',     renk: '#42B883' },
    'angular':    { ad: 'Angular',    ikon: 'fa-brands fa-angular',   renk: '#DD0031' },
    'sass':       { ad: 'Sass',       ikon: 'fa-brands fa-sass',      renk: '#CC6699' },
    'bootstrap':  { ad: 'Bootstrap',  ikon: 'fa-brands fa-bootstrap', renk: '#7952B3' },
    'android':    { ad: 'Android',    ikon: 'fa-brands fa-android',   renk: '#3DDC84' },
    'mongodb':    { ad: 'MongoDB',    kisa: 'Mg',                     renk: '#47A248' },
    'firebase':   { ad: 'Firebase',   kisa: 'Fb',                     renk: '#FFA000' },
    'docker':     { ad: 'Docker',     ikon: 'fa-brands fa-docker',    renk: '#2496ED' },
    'git':        { ad: 'Git',        ikon: 'fa-brands fa-git-alt',   renk: '#F05032' },
    'linux':      { ad: 'Linux',      ikon: 'fa-brands fa-linux',     renk: '#E0A800' },
    'aws':        { ad: 'AWS',        ikon: 'fa-brands fa-aws',       renk: '#FF9900' },
    'unity':      { ad: 'Unity',      ikon: 'fa-brands fa-unity',     renk: '#6B7280' },
    'yapay-zeka': { ad: 'Yapay Zekâ', ikon: 'fa-solid fa-brain',      renk: '#8B5CF6' }
};

function teknoIkon(anahtar) {
    const t = TEKNOLOJILER[anahtar];
    if (!t) return '';
    if (t.ikon) return `<i class="tekno-ikon ${t.ikon}" style="color:${t.renk}"></i>`;
    return `<span class="tekno-harf" style="background:${t.renk}">${esc(t.kisa)}</span>`;
}

function etiketTeknoEslesir(etiket, anahtar) {
    const e = norm(etiket);
    const t = TEKNOLOJILER[anahtar];
    return !!t && (e === anahtar || e === norm(t.ad));
}


/* =========================================================
   6. EKRANLAR, PENCERELER (MODAL), TEMA
   ========================================================= */
const EKRANLAR = {
    giris: 'giris-sayfasi-kapsayici', kurulum: 'kurulum-ekrani', uygulama: 'ana-uygulama-kapsayici',
    engel: 'engel-ekrani', yonetim: 'yonetim-ekrani'
};

function ekranGoster(ad) {
    for (const [k, id] of Object.entries(EKRANLAR)) $(id).style.display = k === ad ? 'flex' : 'none';
    if (ad === 'giris' && window.tanitimGuncelle) requestAnimationFrame(window.tanitimGuncelle);
}

function yuklemeBitir() {
    $('yukleme-ekrani').classList.add('gizle');
}

function modalAc(id) {
    const m = $(id);
    if (!m) return;
    m.querySelectorAll('.form-mesaj').forEach(el => formHata(el.id, ''));
    if (!m.classList.contains('aktif')) { const k = m.querySelector('.modal-kutu'); if (k) k.scrollTop = 0; }   // her açılışta en üstten başla
    m.classList.add('aktif');
    if (id === 'modal-yetenek') { $('yetenek-arama').value = ''; yetenekSecenekleriCiz(); setTimeout(() => $('yetenek-arama').focus(), 100); }
    if (id === 'modal-sifre') $('sifre-email').value = $('giris-email').value;
}

// sessiz: true ise adres çubuğuna (#proje/...) dokunulmaz
function modalKapat(id, sessiz = false) {
    if (id === 'modal-onay' && D.onayCozucu) return D.onayCozucu(false);
    const m = $(id);
    if (!m || !m.classList.contains('aktif')) return;
    m.classList.remove('aktif');
    if (id === 'modal-kisi-listesi') D.kisiListesi = null;
    if (id === 'modal-proje-detay') {
        D.acikProje = null;
        D.detaySekme = 'aciklama';
        const demo = $('demo-alani').querySelector('iframe');
        if (demo) demo.remove();          // demo kapanınca arka planda çalışmasın
        $('demo-alani').hidden = true;
        if (!sessiz && detayAdresiMi()) {
            if (D.detayIcGecis) { D.detayIcGecis = false; history.back(); }
            else { history.replaceState(null, '', '#' + D.sonSayfaHash); rotaIsle(); }
        }
    }
}

function tumModallariKapat() {
    document.querySelectorAll('.modal-arkaplan.aktif').forEach(m => modalKapat(m.id, true));
}

function menuleriKapat() {
    document.querySelectorAll('.acilir-kapsayici.acik').forEach(k => k.classList.remove('acik'));
}

function temaUygula(tema) {
    document.documentElement.setAttribute('data-tema', tema);
    try { localStorage.setItem('ardlab_tema', tema); } catch (e) {}
    document.querySelectorAll('[data-eylem="tema-degistir"] i').forEach(i => {
        i.className = tema === 'koyu' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    });
}


/* =========================================================
   7. KİMLİK DOĞRULAMA
   ========================================================= */
// Sadece e-posta/şifre ile açılmış hesaplar doğrulama ister (Google/GitHub zaten doğrulanmış sayılır)
function sifreliHesap(k) {
    return !!k && k.providerData.length > 0 && k.providerData.every(p => p.providerId === 'password');
}

$('kayit-formu').addEventListener('submit', async (e) => {
    e.preventDefault();
    formHata('kayit-hata', '');
    const email = $('kayit-email').value.trim();
    const sifre = $('kayit-sifre').value;
    if (sifre !== $('kayit-sifre2').value) return formHata('kayit-hata', 'Şifreler birbiriyle aynı değil.');
    const btn = e.submitter || e.target.querySelector('[type=submit]');
    butonYukleniyor(btn, true, 'Hesap oluşturuluyor...');
    try {
        await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
        auth.languageCode = 'tr';
        await auth.createUserWithEmailAndPassword(email, sifre);
        e.target.reset();
        toast('Hesabın oluşturuldu! Şimdi profilini tamamla.', 'basari');
    } catch (err) {
        formHata('kayit-hata', hataMetni(err));
    } finally {
        butonYukleniyor(btn, false);
    }
});

$('giris-formu').addEventListener('submit', async (e) => {
    e.preventDefault();
    formHata('giris-hata', '');
    const btn = e.submitter || e.target.querySelector('[type=submit]');
    butonYukleniyor(btn, true, 'Giriş yapılıyor...');
    try {
        const kalicilik = $('beni-hatirla').checked ? firebase.auth.Auth.Persistence.LOCAL : firebase.auth.Auth.Persistence.SESSION;
        await auth.setPersistence(kalicilik);
        await auth.signInWithEmailAndPassword(girisEpostasi($('giris-email').value), $('giris-sifre').value);
        $('giris-sifre').value = '';
    } catch (err) {
        formHata('giris-hata', hataMetni(err));
    } finally {
        butonYukleniyor(btn, false);
    }
});

$('sifre-formu').addEventListener('submit', async (e) => {
    e.preventDefault();
    formHata('sifre-hata', '');
    formHata('sifre-basari', '');
    const btn = e.submitter || e.target.querySelector('[type=submit]');
    butonYukleniyor(btn, true, 'Gönderiliyor...');
    try {
        auth.languageCode = 'tr';
        await auth.sendPasswordResetEmail($('sifre-email').value.trim());
        formHata('sifre-basari', 'Bu adrese kayıtlı bir hesap varsa sıfırlama bağlantısı gönderildi. Gelen kutunu (ve spam klasörünü) kontrol et.');
    } catch (err) {
        formHata('sifre-hata', hataMetni(err));
    } finally {
        butonYukleniyor(btn, false);
    }
});

// Giriş kutusuna e-posta ya da "admin" kullanıcı adı yazılabilir
const YONETICI_EPOSTA = 'admin@ardlab.web.app';
function girisEpostasi(deger) {
    const v = String(deger || '').trim();
    if (!v.includes('@') && v.toLocaleLowerCase('tr-TR') === 'admin') return YONETICI_EPOSTA;
    return v;
}

function saglayiciOlustur(tur) {
    return tur === 'google' ? new firebase.auth.GoogleAuthProvider() : new firebase.auth.GithubAuthProvider();
}

async function sosyalGiris(tur) {
    if (location.protocol === 'file:') {
        toast('Google/GitHub ile giriş için siteyi bir sunucu üzerinden açmalısın (BENIOKU.md dosyasına bak).', 'hata', 7000);
        return;
    }
    try {
        auth.languageCode = 'tr';
        await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
        await auth.signInWithPopup(saglayiciOlustur(tur));
    } catch (err) {
        if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') return;
        toast(hataMetni(err), 'hata', 7000);
    }
}

async function cikisYap() {
    dinleyicileriDurdur();
    await auth.signOut();
    history.replaceState(null, '', location.pathname + location.search);
    toast('Çıkış yapıldı.');
}

function durumuSifirla() {
    Object.assign(D, {
        uid: null, profil: null, yonetici: false, kullanicilar: [], kullanicilarYuklendi: false,
        begeniler: [], yorumlar: [], mesajlar: [], bildirimler: [], sikayetler: [], engelliler: [], iletisim: [], gonderiler: [],
        aktifSohbet: null, baskaUid: null, aktifSayfa: null, projeListesi: null, gorselTasimaYapildi: false,
        konsolAcik: false, yoneticiHesabi: false
    });
    begeniIndeksi(); yorumIndeksi(); takipIndeksi();
    ozellikDurumunuSifirla();
    $('menu-yonetim').hidden = true;
}

auth.onAuthStateChanged(async (kullanici) => {
    dinleyicileriDurdur();
    menuleriKapat();
    tumModallariKapat();

    if (!kullanici) {
        durumuSifirla();
        ekranGoster('giris');
        yuklemeBitir();
        return;
    }
    D.uid = kullanici.uid;
    D.dogrulamaMailiGonderildi = false;
    await oturumuBaslat(kullanici);
});

async function oturumuBaslat(kullanici) {
    const ref = db.collection('kullanicilar').doc(kullanici.uid);
    let profil = null;
    // Önce tarayıcı önbelleğinden dene (anında açılır), yoksa sunucudan çek
    try {
        const onbellek = await ref.get({ source: 'cache' });
        if (onbellek.exists) profil = { ...onbellek.data(), uid: kullanici.uid };
    } catch (e) { /* önbellekte yok */ }
    if (!profil) {
        try {
            const doc = await ref.get();
            if (doc.exists) profil = { ...doc.data(), uid: kullanici.uid };
        } catch (err) {
            console.warn('Profil okunamadı:', err);
            toast('Profil yüklenemedi: ' + hataMetni(err), 'hata', 7000);
        }
    }

    // Sosyal profili olmayan yönetici hesabı (ör. "admin") profil kurulumuna değil, yönetim konsoluna açılır
    let yoneticiHesabi = false;
    if (!profil) {
        const y = await db.collection('yoneticiler').doc(kullanici.uid).get().catch(() => null);
        yoneticiHesabi = !!(y && y.exists);
    }

    if (profil) {
        D.profil = profil;
        uygulamayiAc();
    } else if (yoneticiHesabi) {
        // Sadece bellekte tutulan boş profil: veritabanına yazılmaz, yönetici sosyal sitede görünmez
        D.profil = { uid: kullanici.uid, ad: 'Yönetici', etiket: 'admin', projeler: [], yetenekler: {}, takipEdilenler: [], kaydedilenler: [], sosyal: {} };
        D.yoneticiHesabi = true;
        D.yonetici = true;
    } else {
        kurulumAc('yeni');
    }
    dinleyicileriBaslat();
    yuklemeBitir();
    if (D.yoneticiHesabi) { yoneticiDinleyicileriniBaslat(); konsolAc('genel'); return; }
    hesapDurumunuKontrolEt(kullanici.uid);
    if (profil) dogrulamaDurumunuEsle();
}

// E-posta doğrulandıysa bunu profile de yaz (diğer kullanıcılar "✓ Doğrulanmış" rozetini görsün)
function dogrulamaDurumunuEsle() {
    const k = auth.currentUser;
    if (!k || !D.profil || D.profil.epostaDogrulandi) return;
    if (k.emailVerified || !sifreliHesap(k)) {
        D.profil.epostaDogrulandi = true;
        db.collection('kullanicilar').doc(k.uid).update({ epostaDogrulandi: true }).catch(err => console.warn('Doğrulama durumu yazılamadı:', err));
    }
}

// Engel ve yöneticilik durumu arka planda kontrol edilir (açılışı yavaşlatmasın diye)
async function hesapDurumunuKontrolEt(uid) {
    const [engel, yonetici] = await Promise.all([
        db.collection('engelliler').doc(uid).get().catch(() => null),
        db.collection('yoneticiler').doc(uid).get().catch(() => null)
    ]);
    if (D.uid !== uid) return;
    if (engel && engel.exists) {
        dinleyicileriDurdur();
        tumModallariKapat();
        const sebep = engel.data().sebep;
        $('engel-sebep').textContent = sebep ? 'Sebep: ' + sebep : '';
        ekranGoster('engel');
        return;
    }
    D.yonetici = !!(yonetici && yonetici.exists);
    // Profili olmayan yönetici hesabı ilk kontrolü kaçırıp profil kurulumuna düştüyse doğrudan konsola geç
    if (D.yonetici && !D.profil) {
        D.profil = { uid, ad: 'Yönetici', etiket: 'admin', projeler: [], yetenekler: {}, takipEdilenler: [], kaydedilenler: [], sosyal: {} };
        D.yoneticiHesabi = true;
        yoneticiDinleyicileriniBaslat();
        return konsolAc('genel');
    }
    $('menu-yonetim').hidden = !D.yonetici;
    if (D.yonetici) yoneticiDinleyicileriniBaslat();
    ekraniTazele();
}

async function dogrulamaKontrol(btn) {
    const k = auth.currentUser;
    if (!k) return;
    butonYukleniyor(btn, true, 'Kontrol ediliyor...');
    try {
        await k.reload();
        if (auth.currentUser.emailVerified) {
            await auth.currentUser.getIdToken(true);   // veritabanı izinleri için yeni kimlik
            D.dogrulamaMailiGonderildi = false;
            dogrulamaDurumunuEsle();
            toast('E-postan doğrulandı! Profilinde artık ✓ Doğrulanmış rozeti var.', 'basari', 5000);
            aktifSayfayiCiz();
        } else {
            toast('Henüz doğrulanmamış görünüyor. Maildeki bağlantıya tıkladığından emin ol.', 'hata', 5000);
        }
    } catch (err) {
        toast(hataMetni(err), 'hata');
    } finally {
        butonYukleniyor(btn, false);
    }
}

async function dogrulamaTekrarGonder() {
    const kalan = 60 - Math.floor((Date.now() - D.dogrulamaSonGonderim) / 1000);
    if (kalan > 0) return toast(`Tekrar göndermek için ${kalan} saniye bekle.`, 'bilgi');
    try {
        auth.languageCode = 'tr';
        await auth.currentUser.sendEmailVerification();
        D.dogrulamaSonGonderim = Date.now();
        D.dogrulamaMailiGonderildi = true;
        toast(`Doğrulama maili ${auth.currentUser.email} adresine gönderildi. Spam klasörüne de bak.`, 'basari', 6000);
        aktifSayfayiCiz();
    } catch (err) {
        toast(hataMetni(err), 'hata');
    }
}

function uygulamayiAc() {
    ekranGoster('uygulama');
    ustMenuyuDoldur();
    rotaIsle();
    gorselleriTasi();
}


/* =========================================================
   8. CANLI VERİ DİNLEYİCİLERİ VE HIZLI ARAMA TABLOLARI
   ========================================================= */
function begeniIndeksi() {
    D.begeniSay = new Map(); D.sahipBegeniSay = new Map(); D.benimBegeniler = new Set();
    for (const b of D.begeniler) {
        arttir(D.begeniSay, b.projeAnahtar);
        arttir(D.sahipBegeniSay, b.sahipUid);
        if (b.uid === D.uid) D.benimBegeniler.add(b.projeAnahtar);
    }
}

function yorumIndeksi() {
    D.yorumHarita = new Map();
    for (const y of D.yorumlar) {
        if (!D.yorumHarita.has(y.projeAnahtar)) D.yorumHarita.set(y.projeAnahtar, []);
        D.yorumHarita.get(y.projeAnahtar).push(y);
    }
}

function takipIndeksi() {
    D.takipciHarita = new Map();
    for (const k of D.kullanicilar) {
        for (const t of (k.takipEdilenler || [])) {
            if (t === k.uid) continue;
            if (!D.takipciHarita.has(t)) D.takipciHarita.set(t, []);
            D.takipciHarita.get(t).push(k);
        }
    }
}

function hataYakala(ad) {
    return (err) => {
        console.warn('Dinleyici hatası (' + ad + '):', err);
        if (err.code === 'permission-denied' && !D.izinUyarisiGosterildi) {
            D.izinUyarisiGosterildi = true;
            toast('Veritabanı izinleri eksik. firestore.rules dosyasını Firebase konsoluna yükle.', 'hata', 9000);
        }
    };
}

function dinleyicileriBaslat() {
    dinleyicileriDurdur();
    const dokumanlar = (snap) => snap.docs.map(d => ({ ...d.data(), id: d.id }));

    D.dinleyiciler.push(db.collection('kullanicilar').onSnapshot(snap => {
        D.kullanicilar = snap.docs.map(d => ({ ...d.data(), uid: d.id }));
        D.kullanicilarYuklendi = true;
        D.projeListesi = null;
        takipIndeksi();
        const ben = D.kullanicilar.find(k => k.uid === D.uid);
        if (ben && D.profil) { D.profil = ben; ustMenuyuDoldur(); }
        if (D.bekleyenRota) rotaIsle(); else ekraniTazele();
    }, hataYakala('kullanicilar')));

    D.dinleyiciler.push(db.collection('begeniler').onSnapshot(snap => {
        D.begeniler = dokumanlar(snap);
        begeniIndeksi();
        ekraniTazele();
    }, hataYakala('begeniler')));

    D.dinleyiciler.push(db.collection('yorumlar').onSnapshot(snap => {
        D.yorumlar = dokumanlar(snap);
        yorumIndeksi();
        ekraniTazele();
    }, hataYakala('yorumlar')));

    // Son 300 gönderi canlı dinlenir (Ana Sayfa akışı)
    D.dinleyiciler.push(db.collection('gonderiler').orderBy('zaman', 'desc').limit(300).onSnapshot(snap => {
        D.gonderiler = dokumanlar(snap);
        D.gonderilerYuklendi = true;
        if (D.bekleyenRota) rotaIsle(); else ekraniTazele();
    }, hataYakala('gonderiler')));

    D.dinleyiciler.push(db.collection('mesajlar').where('katilimcilar', 'array-contains', D.uid).onSnapshot(snap => {
        D.mesajlar = dokumanlar(snap);
        ekraniTazele();
    }, hataYakala('mesajlar')));

    ozellikDinleyicileriniBaslat();

    D.dinleyiciler.push(db.collection('bildirimler').where('alici', '==', D.uid).onSnapshot(snap => {
        D.bildirimler = dokumanlar(snap).sort((a, b) => (b.zaman || 0) - (a.zaman || 0));
        ekraniTazele();
    }, hataYakala('bildirimler')));
}

function yoneticiDinleyicileriniBaslat() {
    D.dinleyiciler.push(db.collection('sikayetler').onSnapshot(snap => {
        D.sikayetler = snap.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => (b.zaman || 0) - (a.zaman || 0));
        ekraniTazele();
    }, hataYakala('sikayetler')));
    D.dinleyiciler.push(db.collection('engelliler').onSnapshot(snap => {
        D.engelliler = snap.docs.map(d => ({ ...d.data(), uid: d.id }));
        ekraniTazele();
    }, hataYakala('engelliler')));
    D.dinleyiciler.push(db.collection('iletisim').orderBy('zaman', 'desc').limit(200).onSnapshot(snap => {
        D.iletisim = snap.docs.map(d => ({ ...d.data(), id: d.id }));
        ekraniTazele();
    }, hataYakala('iletisim')));
}

function dinleyicileriDurdur() {
    D.dinleyiciler.forEach(iptal => { try { iptal(); } catch (e) {} });
    D.dinleyiciler = [];
}

// Çok sık gelen güncellemeleri tek çizime toplar
let tazeleBekliyor = false;
function ekraniTazele() {
    if (tazeleBekliyor) return;
    tazeleBekliyor = true;
    const ciz = () => {
        if (!tazeleBekliyor) return;
        tazeleBekliyor = false;
        aktifSayfayiCiz();
    };
    requestAnimationFrame(ciz);
    setTimeout(ciz, 150);   // sekme/pencere arka plandaysa requestAnimationFrame bekler; ekran yine de güncel kalsın
}


/* =========================================================
   9. SAYFA YÖNLENDİRME (URL #hash)
   #anasayfa, #kesfet, #projelerim, #mesajlar, #mesajlar/<uid>, #profilim,
   #kaydedilenler, #yonetim, #@etiket, #proje/<uid>/<projeId>
   ========================================================= */
const SAYFALAR = ['anasayfa', 'kesfet', 'projelerim', 'mesajlar', 'profilim', 'kaydedilenler', 'yonetim', 'ekip', 'sorular'];

// Adres çubuğunda bir proje/gönderi detayı mı açık?
function detayAdresiMi() {
    return /^#(proje|gonderi)\//.test(location.hash);
}

function git(hedef) {
    // Proje/gönderi detayı açıkken başka sayfaya gidiliyorsa detay adresini geçmişte bırakma
    if (detayAdresiMi()) {
        modalKapat('modal-proje-detay', true);
        D.detayIcGecis = false;
        history.replaceState(null, '', '#' + hedef);
        return rotaIsle();
    }
    if (location.hash === '#' + hedef) rotaIsle();
    else location.hash = hedef;
}
window.addEventListener('hashchange', rotaIsle);

function rotaIsle() {
    if (!D.profil) return;
    const h = decodeURIComponent(location.hash.replace(/^#/, ''));

    // Proje / gönderi linki: sayfanın üstünde detay penceresi açılır
    if (h.startsWith('proje/') || h.startsWith('gonderi/')) {
        let anahtar;
        if (h.startsWith('proje/')) {
            const [, uid, ...geri] = h.split('/');
            anahtar = projeAnahtari(uid, geri.join('/'));
        } else {
            anahtar = gonderiAnahtari(h.slice('gonderi/'.length));
        }
        if (!hedefBilgisi(anahtar).var) {
            const yukleniyor = !D.kullanicilarYuklendi || (anahtar.startsWith('gonderi__') && !D.gonderilerYuklendi);
            if (yukleniyor) { D.bekleyenRota = true; return; }
            D.bekleyenRota = false;
            toast('Bu içerik bulunamadı veya silinmiş.', 'hata');
            history.replaceState(null, '', '#' + D.sonSayfaHash);
            return rotaIsle();
        }
        D.bekleyenRota = false;
        if (!D.aktifSayfa) sayfaGoster('anasayfa');
        if (D.acikProje !== anahtar) { D.detaySekme = D.sonrakiDetaySekme || 'aciklama'; D.demoTelefon = false; }
        D.sonrakiDetaySekme = null;
        D.acikProje = anahtar;
        $('yorum-input').value = '';
        modalAc('modal-proje-detay');
        detayCiz();
        return;
    }

    if ($('modal-proje-detay').classList.contains('aktif')) modalKapat('modal-proje-detay', true);

    // #etiket/flutter → Ana Sayfa akışı o etikete göre süzülür
    if (h.startsWith('etiket/')) {
        D.akisEtiket = norm(h.slice('etiket/'.length));
        D.akisLimit = 30;
        D.sonSayfaHash = h;
        D.bekleyenRota = false;
        return sayfaGoster('anasayfa');
    }
    if (h === '' || h === 'anasayfa') D.akisEtiket = null;

    if (h.startsWith('@')) {
        const kisi = D.kullanicilar.find(k => norm(kullaniciEtiketi(k)) === norm(h));
        if (!kisi) {
            if (!D.kullanicilarYuklendi) { D.bekleyenRota = true; return; }
            D.bekleyenRota = false;
            toast('Kullanıcı bulunamadı: ' + h, 'hata');
            return git('anasayfa');
        }
        D.bekleyenRota = false;
        D.sonSayfaHash = h;
        if (kisi.uid === D.uid) return sayfaGoster('profilim');
        D.baskaUid = kisi.uid;
        return sayfaGoster('profil');
    }

    D.bekleyenRota = false;
    if (h.startsWith('soru/')) {
        D.acikSoru = h.slice('soru/'.length);
        D.sonSayfaHash = h;
        return sayfaGoster('soru');
    }
    if (h.startsWith('mesajlar/')) {
        const hedef = h.split('/')[1];
        D.aktifSohbet = hedef && hedef !== D.uid ? hedef : null;
        D.sonSayfaHash = h;
        return sayfaGoster('mesajlar');
    }
    if (h === 'mesajlar') D.aktifSohbet = null;
    if (h && !SAYFALAR.includes(h)) {           // bilinmeyen adres → 404 sayfası
        $('bulunamadi-adres').textContent = '#' + h;
        return sayfaGoster('bulunamadi');
    }
    const sayfa = h || 'anasayfa';
    D.sonSayfaHash = sayfa;
    sayfaGoster(sayfa);
}

function sayfaGoster(ad) {
    const degisti = D.aktifSayfa !== ad;
    D.aktifSayfa = ad;
    document.querySelectorAll('.uygulama-sayfasi').forEach(s => s.classList.toggle('aktif-sayfa', s.id === 'view-' + ad));
    const navAd = ad === 'soru' ? 'sorular' : ad;
    document.querySelectorAll('.sayfa-linkleri a').forEach(a => a.classList.toggle('secili-sayfa', a.dataset.nav === navAd));
    aramaKapat();
    menuleriKapat();
    aktifSayfayiCiz();
    if (degisti || ad === 'profil') window.scrollTo(0, 0);
}

function aktifSayfayiCiz() {
    if (D.konsolAcik && typeof konsolCiz === 'function') return konsolCiz();
    if (!D.profil) return;
    sayaclariGuncelle();
    bildirimleriCiz();
    switch (D.aktifSayfa) {
        case 'anasayfa': anasayfaCiz(); break;
        case 'kesfet': kesfetCiz(); break;
        case 'projelerim': projelerimCiz(); break;
        case 'mesajlar': mesajlarCiz(); break;
        case 'kaydedilenler': kaydedilenlerCiz(); break;
        case 'yonetim': yonetimCiz(); break;
        case 'ekip': ekipCiz(); break;
        case 'sorular': sorularCiz(); break;
        case 'soru': soruDetayCiz(); break;
        case 'profilim': profilCiz('profilim-icerik', D.profil, true); break;
        case 'profil': profilCiz('profil-icerik', kisiBul(D.baskaUid), false); break;
    }
    if ($('modal-proje-detay').classList.contains('aktif')) detayCiz();
    if ($('modal-kisi-listesi').classList.contains('aktif')) kisiListesiCiz();
    if ($('modal-yetenek').classList.contains('aktif')) yetenekSecenekleriCiz();
}


/* =========================================================
   10. KART / HTML ÜRETİCİLERİ
   ========================================================= */
function kisiBul(uid) {
    if (!uid) return null;
    if (uid === D.uid && D.profil) return D.profil;
    return D.kullanicilar.find(k => k.uid === uid) || null;
}

function etiketKoku(ad) {
    const harita = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u' };
    const kok = (ad || '').toLocaleLowerCase('tr-TR').replace(/[çğıöşü]/g, h => harita[h]).replace(/[^a-z0-9]/g, '');
    return kok || 'kullanici';
}

function kullaniciEtiketi(kisi) {
    if (!kisi) return '';
    if (typeof kisi.etiket === 'string' && kisi.etiket.trim()) {
        return kisi.etiket.startsWith('@') ? kisi.etiket : '@' + kisi.etiket;
    }
    return '@' + etiketKoku(kisi.ad) + (kisi.sira || 1);
}

// Fotoğrafın kısa imzası: fotoğraf değişince avatar da yenilensin diye
function fotoImzasi(foto) {
    return foto ? foto.length + '-' + foto.slice(-10) : '';
}

function avatarHTML(kisi, boyut = 'a-kucuk') {
    const harf = kisi && kisi.ad ? kisi.ad.charAt(0).toLocaleUpperCase('tr-TR') : '?';
    const foto = guvenliResim(kisi && kisi.foto);
    if (!foto) return `<span class="avatar ${boyut}">${esc(harf)}</span>`;
    return `<span class="avatar ${boyut}" data-av="${esc(kisi.uid)}" data-avs="${esc(fotoImzasi(foto))}">${esc(harf)}</span>`;
}

function projeAnahtari(uid, projeId) { return uid + '__' + projeId; }

function projeBul(anahtar) {
    const i = String(anahtar || '').indexOf('__');
    if (i < 0) return {};
    const sahip = kisiBul(anahtar.slice(0, i));
    const id = anahtar.slice(i + 2);
    const proje = sahip && Array.isArray(sahip.projeler) ? sahip.projeler.find(p => p.id === id) : null;
    return { sahip, proje };
}

// --- Gönderiler (Ana Sayfa akışı) ---
// Beğeni, yorum, kaydetme ve şikayette gönderiler "gonderi__<id>" anahtarıyla tanınır
function gonderiAnahtari(id) { return 'gonderi__' + id; }

function gonderiBul(anahtar) {
    if (!String(anahtar || '').startsWith('gonderi__')) return {};
    const gonderi = D.gonderiler.find(g => g.id === anahtar.slice(9));
    if (!gonderi) return {};
    return { gonderi, yazar: kisiBul(gonderi.yazarUid) || { ad: 'Silinmiş kullanıcı', uid: gonderi.yazarUid } };
}

// Proje veya gönderi fark etmeksizin: sahibi kim, kısa başlığı ne, hâlâ var mı?
function hedefBilgisi(anahtar) {
    if (String(anahtar || '').startsWith('gonderi__')) {
        const { gonderi, yazar } = gonderiBul(anahtar);
        return gonderi ? { var: true, tur: 'gonderi', sahipUid: gonderi.yazarUid, sahip: yazar, baslik: kisaMetin(gonderi.metin || 'Görsel', 60) } : { var: false };
    }
    const { sahip, proje } = projeBul(anahtar);
    return proje ? { var: true, tur: 'proje', sahipUid: sahip.uid, sahip, baslik: String(proje.baslik).slice(0, 80) } : { var: false };
}

function kisaMetin(metin, uzunluk) {
    const s = String(metin || '').replace(/\s+/g, ' ').trim();
    return s.length > uzunluk ? s.slice(0, uzunluk - 1) + '…' : s;
}

// #etiket ve @bahsetme kalıpları (Türkçe harfler dahil)
const HASHTAG_RE = /(^|[\s(])#([\p{L}\p{N}_]{2,30})/gu;
const BAHSETME_RE = /(^|[\s(])@([a-z0-9]{2,40})/giu;

function metindenEtiketler(metin) {
    const set = new Set();
    for (const m of String(metin || '').matchAll(HASHTAG_RE)) set.add(norm(m[2]));
    return [...set].slice(0, 10);
}

function etiketleKisiBul(etiket) {
    const aranan = norm('@' + String(etiket).replace(/^@/, ''));
    return D.kullanicilar.find(k => norm(kullaniciEtiketi(k)) === aranan) || null;
}

function metindenBahsedilenler(metin) {
    const set = new Set();
    for (const m of String(metin || '').matchAll(BAHSETME_RE)) {
        const k = etiketleKisiBul(m[2]);
        if (k && k.uid !== D.uid) set.add(k.uid);
    }
    return [...set].slice(0, 10);
}

// Gönderi/yorum metni: ```kod``` blokları renkli kod kartına, geri kalanı satirMetni ile çevrilir
function zenginMetin(metin) {
    return metinVeKod(metin, satirMetni);
}

// Düz metin kısmı: önce her şey kaçırılır, sonra `kod`, #etiket, @kişi ve linkler işlenir
function satirMetni(metin) {
    let h = esc(metin);
    h = h.replace(/`([^`\n]+)`/g, '<code class="satir-kod">$1</code>');
    h = h.replace(/(https?:\/\/[^\s<]+)/g, (u) => {
        const temiz = guvenliUrl(u.replace(/&amp;/g, '&'));
        return temiz ? `<a class="g-link" href="${esc(temiz)}" target="_blank" rel="noopener noreferrer nofollow">${u}</a>` : u;
    });
    h = h.replace(HASHTAG_RE, (tam, on, t) => `${on}<a class="hashtag" data-eylem="etiket-ac" data-etiket="${esc(norm(t))}">#${t}</a>`);
    h = h.replace(BAHSETME_RE, (tam, on, e) => {
        const k = etiketleKisiBul(e);
        return k ? `${on}<a class="bahsetme" data-eylem="profil-ac" data-uid="${esc(k.uid)}">@${e}</a>` : tam;
    });
    return h;
}

function detayLinki(anahtar) {
    if (anahtar.startsWith('gonderi__')) return location.href.split('#')[0] + '#gonderi/' + anahtar.slice(9);
    return projeLinki(anahtar);
}

function projeLinki(anahtar) {
    const i = anahtar.indexOf('__');
    return location.href.split('#')[0] + '#proje/' + anahtar.slice(0, i) + '/' + anahtar.slice(i + 2);
}

function projeZamani(p) {
    return p.zaman || Number(String(p.id || '').replace(/\D/g, '')) || 0;
}

function tumProjeler() {
    if (D.projeListesi) return D.projeListesi;
    const liste = [];
    D.kullanicilar.forEach(k => (Array.isArray(k.projeler) ? k.projeler : []).forEach(p => liste.push({ proje: p, sahip: k })));
    D.projeListesi = liste.sort((a, b) => projeZamani(b.proje) - projeZamani(a.proje));
    return D.projeListesi;
}

function begeniSayisi(anahtar) { return D.begeniSay.get(anahtar) || 0; }
function begendimMi(anahtar) { return D.benimBegeniler.has(anahtar); }
function yorumSayisi(anahtar) { return (D.yorumHarita.get(anahtar) || []).length; }
function kaydettimMi(anahtar) { return (D.profil.kaydedilenler || []).includes(anahtar); }
function takipcileri(uid) { return D.takipciHarita.get(uid) || []; }
function takipEttikleri(kisi) { return (kisi.takipEdilenler || []).map(kisiBul).filter(Boolean); }
function takipEdiyorMuyum(uid) { return (D.profil.takipEdilenler || []).includes(uid); }
function engelliMi(uid) { return D.engelliler.some(e => e.uid === uid); }

function etiketDizisi(proje) {
    return String(proje.etiketler || '').split(',').map(t => t.trim()).filter(Boolean);
}

function gorselImgHTML(proje, anahtar, sinif, ekstra = '') {
    if (!(proje.gorselVar || proje.gorsel)) return '';
    return `<img class="${sinif}" data-gorsel="${esc(anahtar)}" data-surum="${esc(proje.gorselSurum || '')}" alt="${esc(proje.baslik)}" decoding="async" ${ekstra}>`;
}

function projeKartiHTML(proje, sahip, ayar = {}) {
    const anahtar = projeAnahtari(sahip.uid, proje.id);
    const gorselVar = !!(proje.gorselVar || proje.gorsel);
    const link = guvenliUrl(proje.link);
    const begendim = begendimMi(anahtar);
    const kayitli = kaydettimMi(anahtar);
    const etiketler = etiketDizisi(proje);
    const tarih = proje.tarih || (projeZamani(proje) ? new Date(projeZamani(proje)).toLocaleDateString('tr-TR') : '');

    return `<article class="proje-karti-modern">
        ${ayar.duzenle ? `
        <div class="kart-araclari">
            <button class="kart-araci" data-eylem="proje-duzenle" data-id="${esc(proje.id)}" title="Düzenle"><i class="fa-solid fa-pen"></i></button>
            <button class="kart-araci sil" data-eylem="proje-sil" data-id="${esc(proje.id)}" title="Sil"><i class="fa-solid fa-trash"></i></button>
        </div>` : ''}
        ${gorselImgHTML(proje, anahtar, 'proje-kapak', `data-eylem="proje-detay" data-anahtar="${esc(anahtar)}"`)}
        <div class="proje-govde" data-eylem="proje-detay" data-anahtar="${esc(anahtar)}">
            <div class="proje-karti-ust">
                ${gorselVar ? '' : '<div class="proje-kart-ikon"><i class="fa-solid fa-laptop-code"></i></div>'}
                <div>
                    <h3 class="proje-baslik-metin">${esc(proje.baslik)}</h3>
                    <span class="proje-tarih-metin"><i class="fa-regular fa-calendar"></i> ${esc(tarih)}</span>
                </div>
            </div>
            ${ayar.sahibiGoster ? `<a class="proje-sahibi" data-eylem="profil-ac" data-uid="${esc(sahip.uid)}">${avatarHTML(sahip)} <span>${esc(sahip.ad)}</span></a>` : ''}
            <p class="proje-aciklama-metin kisalt">${esc(markdownDuz(proje.aciklama))}</p>
            ${proje.dosyaAdi ? `<div class="proje-dosya-rozet" title="Eski sürümden kalan dosya bilgisi"><i class="fa-solid fa-paperclip"></i> <span>${esc(proje.dosyaAdi)}</span> <small>(${esc(proje.dosyaBoyut)})</small></div>` : ''}
            ${etiketler.length ? `<div class="proje-etiket-kutusu">${etiketler.map(t => `<span class="proje-etiket">${esc(t)}</span>`).join('')}</div>` : ''}
        </div>
        <div class="proje-kart-alt">
            <div class="etkilesim-grubu">
                <button class="etkilesim-btn ${begendim ? 'begenildi' : ''}" data-eylem="begen" data-anahtar="${esc(anahtar)}" title="Beğen"><i class="fa-${begendim ? 'solid' : 'regular'} fa-heart"></i> ${begeniSayisi(anahtar)}</button>
                <button class="etkilesim-btn yorum" data-eylem="proje-detay" data-anahtar="${esc(anahtar)}" title="Yorumlar"><i class="fa-regular fa-comment"></i> ${yorumSayisi(anahtar)}</button>
                <button class="etkilesim-btn kaydet ${kayitli ? 'kaydedildi' : ''}" data-eylem="kaydet" data-anahtar="${esc(anahtar)}" title="${kayitli ? 'Kaydedilenlerden çıkar' : 'Kaydet'}"><i class="fa-${kayitli ? 'solid' : 'regular'} fa-bookmark"></i></button>
            </div>
            ${guvenliDemoLinki(proje.demoLink) ? `<button class="demo-rozet" data-eylem="demo-ac" data-anahtar="${esc(anahtar)}" title="Projeyi sayfadan çıkmadan dene"><span class="canli-nokta"></span> Canlı Demo</button>` : ''}
            ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer" class="proje-link-btn"><i class="fa-solid fa-arrow-up-right-from-square"></i> İncele</a>`
                : proje.gizliRepo ? '<span class="gizli-repo-rozet" title="Kodu gizli bir GitHub deposunda"><i class="fa-solid fa-lock"></i> Gizli depo</span>' : ''}
        </div>
    </article>`;
}

function gelistiriciKartiHTML(kisi) {
    const yetenekler = Object.entries(kisi.yetenekler || {})
        .filter(([k]) => TEKNOLOJILER[k])
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4);
    const altBilgi = kisi.okul || kisi.meslek || '';
    return `<article class="gelistirici-karti" data-eylem="profil-ac" data-uid="${esc(kisi.uid)}">
        <div class="gelistirici-ust">
            ${avatarHTML(kisi, 'a-buyuk')}
            <div><h3>${esc(kisi.ad)}</h3><span class="kullanici-etiketi">${esc(kullaniciEtiketi(kisi))}</span></div>
        </div>
        ${altBilgi ? `<p class="sayfa-alt-baslik" style="margin:0;">${esc(altBilgi)}</p>` : ''}
        <div class="gelistirici-yetenekleri">
            ${yetenekler.length ? yetenekler.map(([k, s]) => `<span class="mini-yetenek">${teknoIkon(k)} ${esc(TEKNOLOJILER[k].ad)} <small>${esc(s)}/10</small></span>`).join('') : '<small class="sayfa-alt-baslik">Henüz yetenek eklememiş</small>'}
        </div>
        <div class="gelistirici-alt">
            <span><i class="fa-solid fa-users"></i> ${takipcileri(kisi.uid).length} takipçi</span>
            <span><i class="fa-solid fa-laptop-code"></i> ${(kisi.projeler || []).length} proje</span>
        </div>
    </article>`;
}

function basariRozetleri(kisi) {
    const projeler = kisi.projeler || [];
    const seviyeler = Object.values(kisi.yetenekler || {});
    const takipci = takipcileri(kisi.uid).length;
    const begeni = D.sahipBegeniSay.get(kisi.uid) || 0;
    const r = [];
    if (kisi.sira && kisi.sira <= 10) r.push(['fa-medal', 'İlk 10 Üye', '#0d9488', 'Platforma ilk katılan 10 kişiden biri']);
    if (projeler.length >= 1) r.push(['fa-rocket', 'İlk Proje', '#2563eb', 'İlk projesini paylaştı']);
    if (projeler.length >= 5) r.push(['fa-fire', 'Üretken', '#ea580c', '5 veya daha fazla proje']);
    if (seviyeler.length >= 5) r.push(['fa-layer-group', 'Çok Yönlü', '#7c3aed', '5 veya daha fazla teknoloji']);
    if (seviyeler.some(s => s >= 10)) r.push(['fa-crown', 'Uzman', '#ca8a04', 'Bir teknolojide 10/10 seviye']);
    if (takipci >= 5) r.push(['fa-users', 'Popüler', '#db2777', '5 veya daha fazla takipçi']);
    if (begeni >= 10) r.push(['fa-heart', 'Beğenilen', '#dc2626', 'Projeleri toplam 10+ beğeni aldı']);
    return r.map(([ikon, ad, renk, aciklama]) =>
        `<span class="basari-rozeti" style="color:${renk};border-color:${renk}" title="${esc(aciklama)}"><i class="fa-solid ${ikon}"></i> ${esc(ad)}</span>`
    ).join('');
}


/* =========================================================
   11. SAYFA ÇİZİMLERİ
   ========================================================= */
function ustMenuyuDoldur() {
    const p = D.profil;
    if (!p) return;
    yamala($('menu-avatar'), avatarHTML(p, 'a-orta'));
    $('aktif-kullanici-adi').textContent = (p.ad || '').split(' ')[0];
    $('menu-kullanici-tam-ad').textContent = p.ad || '';
    $('menu-kullanici-etiket').textContent = kullaniciEtiketi(p);
}

function sayaclariGuncelle() {
    const okunmamisMesaj = gorunurMesajlar().filter(m => m.alici === D.uid && !m.okundu).length;
    const okunmamisBildirim = D.bildirimler.filter(b => !b.okundu).length;
    const yeniIletisim = D.yonetici ? (D.iletisim || []).filter(m => m.durum === 'yeni').length : 0;
    const acikSikayet = D.yonetici ? D.sikayetler.filter(s => s.durum === 'acik').length + yeniIletisim : 0;
    const yaz = (id, sayi) => { const el = $(id); el.hidden = sayi === 0; el.textContent = sayi > 99 ? '99+' : sayi; };
    yaz('mesaj-sayac', okunmamisMesaj);
    yaz('bildirim-sayac', okunmamisBildirim);
    yaz('yonetim-sayac', acikSikayet);
    const toplam = okunmamisMesaj + okunmamisBildirim;
    document.title = (toplam > 0 ? `(${toplam}) ` : '') + 'ArdLab - Geliştirici Ağı';
}

// --- ANA SAYFA (3 sütun: mini profil | akış | haftanın projesi & popülerler) ---
function anasayfaCiz() {
    miniProfilCiz();
    yamala($('yazma-avatar'), avatarHTML(D.profil, 'a-buyuk'));
    akisCiz();
    cevapBekleyenSoruCiz();
    populerTeknolojilerCiz();
    populerEtiketlerCiz();
}

function miniProfilCiz() {
    const p = D.profil;
    yamala($('mini-profil'), `<div data-eylem="git" data-hedef="profilim">
        <div class="ust-band"></div>
        ${avatarHTML(p)}
        <h4>${esc(p.ad)}${dogruTik(p)}</h4>
        <div class="alt-yazi">${esc(kullaniciEtiketi(p))}${p.meslek ? ' · ' + esc(p.meslek) : ''}</div>
        <div class="sayilar">
            <div><b>${takipcileri(p.uid).length}</b>Takipçi</div>
            <div><b>${takipEttikleri(p).length}</b>Takip</div>
            <div><b>${(p.projeler || []).length}</b>Proje</div>
        </div>
    </div>`);
    const okunmamis = gorunurMesajlar().filter(m => m.alici === D.uid && !m.okundu).length;
    const kayitli = (p.kaydedilenler || []).filter(a => hedefBilgisi(a).var).length;
    yamala($('kisayollar'), `
        <button class="kisayol" data-eylem="git" data-hedef="kaydedilenler"><i class="fa-solid fa-bookmark"></i> Kaydedilenler <span class="kisayol-sayi">${kayitli || ''}</span></button>
        <button class="kisayol" data-eylem="git" data-hedef="mesajlar"><i class="fa-solid fa-comments"></i> Mesajlar ${okunmamis ? `<span class="kisayol-sayi kirmizi">${okunmamis}</span>` : ''}</button>
        <button class="kisayol" data-eylem="kisi-listesi" data-tur="takip" data-uid="${esc(D.uid)}"><i class="fa-solid fa-user-group"></i> Takip Ettiklerim <span class="kisayol-sayi">${takipEttikleri(p).length || ''}</span></button>`);
}

// Akış öğeleri: gönderiler + yeni projeler + yetenek güncellemeleri, en yeniden eskiye
function akisOgeleri() {
    const ogeler = [];
    D.gonderiler.forEach(g => ogeler.push({ tur: 'gonderi', zaman: g.zaman || 0, uid: g.yazarUid, gonderi: g }));
    tumProjeler().forEach(x => ogeler.push({ tur: 'proje', zaman: projeZamani(x.proje), uid: x.sahip.uid, proje: x.proje, sahip: x.sahip }));
    D.kullanicilar.forEach(k => (k.yetenekGecmisi || []).forEach(y => {
        if (TEKNOLOJILER[y.tekno]) ogeler.push({ tur: 'yetenek', zaman: y.zaman || 0, uid: k.uid, kisi: k, yetenek: y });
    }));

    let liste = ogeler;
    if (D.akisEtiket) {
        // Etiket sayfasında sadece o #etiketi içeren gönderiler ve o teknolojiyi kullanan projeler
        liste = liste.filter(o =>
            (o.tur === 'gonderi' && (o.gonderi.etiketler || []).includes(D.akisEtiket)) ||
            (o.tur === 'proje' && etiketDizisi(o.proje).some(e => norm(e).replace(/\s+/g, '') === D.akisEtiket)));
    } else if (D.akisSekme === 'takip') {
        const takip = new Set([...(D.profil.takipEdilenler || []), D.uid]);
        liste = liste.filter(o => takip.has(o.uid));
    }
    return liste.sort((a, b) => b.zaman - a.zaman);
}

function akisCiz() {
    document.querySelectorAll('#view-anasayfa .akis-ust .sekme-btn').forEach(b => b.classList.toggle('aktif', !D.akisEtiket && b.dataset.sekme === D.akisSekme));
    yamala($('akis-etiket-filtre'), D.akisEtiket
        ? `<span class="etiket-filtre"><i class="fa-solid fa-hashtag"></i>${esc(D.akisEtiket)} <button data-eylem="git" data-hedef="anasayfa" title="Filtreyi kaldır"><i class="fa-solid fa-xmark"></i></button></span>` : '');

    const ogeler = akisOgeleri();
    const gosterilen = ogeler.slice(0, D.akisLimit);
    let html = gosterilen.map(o => {
        if (o.tur === 'gonderi') return gonderiKartiHTML(o.gonderi);
        if (o.tur === 'proje') return projeEtkinlikHTML(o.proje, o.sahip);
        return yetenekEtkinlikHTML(o.kisi, o.yetenek);
    }).join('');
    if (!ogeler.length) {
        html = D.akisEtiket
            ? `<div class="bos-durum">#${esc(D.akisEtiket)} etiketiyle henüz bir paylaşım yok. İlk paylaşan sen ol!</div>`
            : D.akisSekme === 'takip'
                ? `<div class="bos-durum">Takip ettiğin kişilerin paylaşımları burada görünecek.<br><br><button class="btn-yetenek-ekle" data-eylem="git" data-hedef="kesfet"><i class="fa-solid fa-compass"></i> Geliştiricileri Keşfet</button></div>`
                : `<div class="bos-durum">Akış henüz boş. Yukarıdan ilk gönderiyi sen paylaş! 🚀</div>`;
    }
    if (ogeler.length > D.akisLimit) html += `<button class="btn-ikincil akis-daha" data-eylem="akis-daha"><i class="fa-solid fa-angles-down"></i> Daha fazla göster</button>`;
    yamala($('akis'), html);
}

// E-postasını doğrulamış kullanıcıların adının yanındaki mavi tik
function dogruTik(kisi) {
    return kisi && kisi.epostaDogrulandi ? ' <i class="fa-solid fa-circle-check dogru-tik" title="E-posta adresi doğrulanmış"></i>' : '';
}

function akisUstHTML(kisi, eylemMetni, zaman, araclar = '') {
    return `<div class="ak-ust">
        <a data-eylem="profil-ac" data-uid="${esc(kisi.uid)}">${avatarHTML(kisi, 'a-buyuk')}</a>
        <div class="ak-bilgi"><a data-eylem="profil-ac" data-uid="${esc(kisi.uid)}">${esc(kisi.ad)}</a>${dogruTik(kisi)} ${eylemMetni}<br><small>${esc(kullaniciEtiketi(kisi))} · ${esc(gecenZaman(zaman))}</small></div>
        ${araclar ? `<div class="ak-araclar">${araclar}</div>` : ''}
    </div>`;
}

function etkilesimButonlariHTML(anahtar) {
    const begendim = begendimMi(anahtar);
    const kayitli = kaydettimMi(anahtar);
    return `<div class="ak-alt">
        <button class="etkilesim-btn ${begendim ? 'begenildi' : ''}" data-eylem="begen" data-anahtar="${esc(anahtar)}" title="Beğen"><i class="fa-${begendim ? 'solid' : 'regular'} fa-heart"></i> ${begeniSayisi(anahtar)}</button>
        <button class="etkilesim-btn yorum" data-eylem="proje-detay" data-anahtar="${esc(anahtar)}" title="Yorumlar"><i class="fa-regular fa-comment"></i> ${yorumSayisi(anahtar)}</button>
        <button class="etkilesim-btn kaydet ${kayitli ? 'kaydedildi' : ''}" data-eylem="kaydet" data-anahtar="${esc(anahtar)}" title="${kayitli ? 'Kaydedilenlerden çıkar' : 'Kaydet'}"><i class="fa-${kayitli ? 'solid' : 'regular'} fa-bookmark"></i></button>
        <button class="etkilesim-btn yorum" data-eylem="link-kopyala" data-anahtar="${esc(anahtar)}" title="Linki kopyala" style="margin-left:auto;"><i class="fa-solid fa-link"></i></button>
    </div>`;
}

function gonderiKartiHTML(g, ayar = {}) {
    const anahtar = gonderiAnahtari(g.id);
    const yazar = kisiBul(g.yazarUid) || { ad: 'Silinmiş kullanıcı', uid: g.yazarUid };
    const benim = g.yazarUid === D.uid;
    let araclar = '';
    if (benim || D.yonetici) araclar += `<button class="ak-arac" data-eylem="gonderi-sil" data-id="${esc(g.id)}" title="${benim ? 'Gönderiyi sil' : 'Yönetici: Sil'}"><i class="fa-solid fa-trash"></i></button>`;
    if (!benim) araclar += `<button class="ak-arac" data-eylem="sikayet" data-tip="gonderi" data-id="${esc(anahtar)}" data-uid="${esc(g.yazarUid)}" title="Şikayet et"><i class="fa-solid fa-flag"></i></button>`;
    const gorsel = g.gorselVar
        ? `<img class="g-gorsel" data-gorsel="${esc(g.yazarUid + '__g_' + g.id)}" data-surum="${esc(g.gorselSurum || '')}" alt="" decoding="async" ${ayar.detay ? '' : `data-eylem="proje-detay" data-anahtar="${esc(anahtar)}"`}>` : '';
    return `<article class="akis-karti${ayar.detay ? ' detay' : ''}">
        ${akisUstHTML(yazar, '', g.zaman, araclar)}
        ${g.metin ? `<div class="g-metin">${zenginMetin(g.metin)}</div>` : ''}
        ${gorsel}
        ${etkilesimButonlariHTML(anahtar)}
    </article>`;
}

function projeEtkinlikHTML(proje, sahip) {
    const anahtar = projeAnahtari(sahip.uid, proje.id);
    const gorselVar = !!(proje.gorselVar || proje.gorsel);
    const etiketler = etiketDizisi(proje);
    return `<article class="akis-karti">
        ${akisUstHTML(sahip, 'yeni bir proje paylaştı 🚀', projeZamani(proje))}
        <div class="ak-proje" data-eylem="proje-detay" data-anahtar="${esc(anahtar)}">
            <div class="ak-kapak"><i class="fa-solid fa-laptop-code"></i>${gorselVar ? `<img data-gorsel="${esc(anahtar)}" data-surum="${esc(proje.gorselSurum || '')}" alt="" decoding="async">` : ''}</div>
            <div class="ak-ic">
                <h4>${esc(proje.baslik)}</h4>
                <p class="kisalt">${esc(markdownDuz(proje.aciklama))}</p>
                ${etiketler.length ? `<div class="proje-etiket-kutusu">${etiketler.map(t => `<span class="proje-etiket">${esc(t)}</span>`).join('')}</div>` : ''}
            </div>
        </div>
        ${etkilesimButonlariHTML(anahtar)}
    </article>`;
}

function yetenekEtkinlikHTML(kisi, y) {
    const t = TEKNOLOJILER[y.tekno];
    const metin = y.yeni ? `yeteneklerine <b>${esc(t.ad)}</b> ekledi` : `<b>${esc(t.ad)}</b> seviyesini <b>${esc(y.seviye)}/10</b> yaptı`;
    return `<article class="akis-karti">
        ${akisUstHTML(kisi, metin, y.zaman)}
        <div class="ak-yetenek">${teknoIkon(y.tekno)} ${esc(t.ad)}<div class="cubuk"><i style="width:${Math.max(0, Math.min(10, Number(y.seviye) || 0)) * 10}%;background:${t.renk}"></i></div>${esc(y.seviye)}/10</div>
    </article>`;
}

// Çözüm Bekleyen Soru: başkalarının, henüz kabul edilmiş cevabı olmayan (çözülmemiş) soruları içinde
// en çok oy alan (eşitse en yeni). Cevap yazılmış olsa bile soru sahibi bir cevabı kabul edene kadar listede kalır.
function cevapBekleyenSoru() {
    const oy = (s) => (D.oySay && D.oySay.get('soru__' + s.id)) || 0;
    return (D.sorular || [])
        .filter(s => s.yazarUid !== D.uid && !s.kabulCevapId)
        .sort((a, b) => oy(b) - oy(a) || (b.zaman || 0) - (a.zaman || 0))[0] || null;
}

function cevapBekleyenSoruCiz() {
    const s = cevapBekleyenSoru();
    const baslik = `<h3><i class="fa-solid fa-circle-question" style="color:var(--ana-mavi);"></i> Çözüm Bekleyen Soru</h3>`;
    if (!s) return yamala($('hafta-projesi'), `<div class="kart-kutu cb-kart">${baslik}
        <p class="cb-bos">Tüm sorular çözüldü 🎉<br>Takıldığın bir yer varsa sen sor.</p>
        <button class="cb-btn" data-eylem="soru-sor-ac"><i class="fa-solid fa-plus"></i> Soru Sor</button></div>`);
    const yazar = kisiBul(s.yazarUid) || { ad: 'Silinmiş kullanıcı', uid: s.yazarUid };
    const etiketler = (s.etiketler || []).slice(0, 3);
    const oySayisi = (D.oySay && D.oySay.get('soru__' + s.id)) || 0;
    const cevapSayisi = ((D.cevapHarita && D.cevapHarita.get(s.id)) || []).length;
    yamala($('hafta-projesi'), `<div class="kart-kutu cb-kart">${baslik}
        <div class="cb-soru" data-eylem="soru-ac" data-id="${esc(s.id)}">
            <h4>${esc(s.baslik)}</h4>
            ${etiketler.length ? `<div class="cb-etiketler">${etiketler.map(e => `<span class="proje-etiket">#${esc(e)}</span>`).join('')}</div>` : ''}
            <div class="cb-meta">${avatarHTML(yazar)} <span>${esc(yazar.ad)} · ${esc(gecenZaman(s.zaman))}</span></div>
            <div class="cb-durum"><span><i class="fa-solid fa-arrow-up"></i> ${oySayisi} oy</span><span><i class="fa-regular fa-comment"></i> ${cevapSayisi ? cevapSayisi + ' cevap · çözülmedi' : 'Henüz cevap yok'}</span></div>
        </div>
        <button class="cb-btn" data-eylem="soru-ac" data-id="${esc(s.id)}"><i class="fa-solid fa-reply"></i> ${cevapSayisi ? 'Sen de Cevapla' : 'İlk Cevabı Sen Yaz'}</button>
    </div>`);
}

// Serbest yazılmış bir etiketi ("Flutter", "#flutter", "node.js") teknoloji anahtarına çevirir
const KOD_DILI_TEKNO = { js: 'javascript', ts: 'typescript', py: 'python', 'c#': 'c#', csharp: 'c#', cs: 'c#', kt: 'kotlin', sh: 'bash' };
let teknoAdHaritasi = null;
function teknoEsle(metin) {
    if (!teknoAdHaritasi) {
        teknoAdHaritasi = new Map();
        for (const [k, t] of Object.entries(TEKNOLOJILER)) {
            teknoAdHaritasi.set(norm(k).replace(/\s+/g, ''), k);
            teknoAdHaritasi.set(norm(t.ad).replace(/\s+/g, ''), k);
        }
    }
    const a = norm(metin).replace(/^#/, '').replace(/\s+/g, '');
    const k = teknoAdHaritasi.get(a) || teknoAdHaritasi.get(KOD_DILI_TEKNO[a] || '');
    return k || null;
}

// Popüler Teknolojiler: sitede GERÇEKTEN kullanılanlar
// proje = 3 puan, gönderi/soru (#etiket veya kod bloğu) = 2 puan, profil yeteneği = 1 puan (sadece sıralamada eşitlik bozucu).
// Hiçbir projede veya paylaşımda kullanılmamış (sadece profilde yazan) teknolojiler listelenmez.
function populerTeknolojiler() {
    const veri = new Map();   // anahtar -> { proje, paylasim, gelistirici }
    const al = (k) => { if (!veri.has(k)) veri.set(k, { proje: 0, paylasim: 0, gelistirici: 0 }); return veri.get(k); };
    const kodDilleri = (metin) => [...String(metin || '').matchAll(/```([^\s`]+)/g)].map(m => m[1]);

    tumProjeler().forEach(({ proje }) => {
        new Set(etiketDizisi(proje).map(teknoEsle).filter(Boolean)).forEach(k => al(k).proje++);
    });
    const paylasimSay = (etiketler, metin) => {
        new Set([...(etiketler || []), ...kodDilleri(metin)].map(teknoEsle).filter(Boolean)).forEach(k => al(k).paylasim++);
    };
    (D.gonderiler || []).forEach(g => paylasimSay(g.etiketler, g.metin));
    (D.sorular || []).forEach(q => paylasimSay(q.etiketler, q.metin));
    D.kullanicilar.forEach(k => Object.keys(k.yetenekler || {}).forEach(t => { if (TEKNOLOJILER[t]) al(t).gelistirici++; }));

    return [...veri.entries()]
        .filter(([, v]) => v.proje || v.paylasim)
        .map(([k, v]) => ({ k, ...v, puan: v.proje * 3 + v.paylasim * 2 + v.gelistirici }))
        .sort((a, b) => b.puan - a.puan || b.proje - a.proje || TEKNOLOJILER[a.k].ad.localeCompare(TEKNOLOJILER[b.k].ad, 'tr'))
        .slice(0, 5);
}

function populerTeknolojilerCiz() {
    const ilk = populerTeknolojiler();
    yamala($('populer-teknolojiler'), `<h3><i class="fa-solid fa-fire" style="color:#ea580c;"></i> Popüler Teknolojiler</h3>` + (ilk.length
        ? ilk.map((x, i) => {
            const parca = [x.proje && `${x.proje} proje`, x.paylasim && `${x.paylasim} paylaşım`].filter(Boolean).join(' · ');
            const etiket = norm(TEKNOLOJILER[x.k].ad).replace(/\s+/g, '');
            return `<button class="trend" data-eylem="git" data-hedef="etiket/${esc(etiket)}" title="${esc(TEKNOLOJILER[x.k].ad)} paylaşımlarını gör"><span class="sira">${i + 1}</span>${teknoIkon(x.k)} ${esc(TEKNOLOJILER[x.k].ad)} <small>${esc(parca)}</small></button>`;
        }).join('')
        : `<p class="bos-kucuk">Projelerde ve paylaşımlarda teknoloji kullanıldıkça burada görünür.</p>`));
}

function populerEtiketlerCiz() {
    // Önce son 7 günün gönderilerine bakılır; az veri varsa tüm gönderiler sayılır
    const sinir = Date.now() - 7 * 24 * 3600 * 1000;
    const say = (liste) => { const m = new Map(); liste.forEach(g => (g.etiketler || []).forEach(e => arttir(m, e))); return m; };
    let sayac = say(D.gonderiler.filter(g => (g.zaman || 0) >= sinir));
    if (sayac.size < 3) sayac = say(D.gonderiler);
    const ilk = [...sayac.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    yamala($('populer-etiketler'), `<h3><i class="fa-solid fa-hashtag" style="color:var(--ana-mavi);"></i> Popüler Etiketler</h3>` + (ilk.length
        ? `<div class="etiket-bulutu">${ilk.map(([e, n]) => `<a class="etiket-cip" data-eylem="etiket-ac" data-etiket="${esc(e)}">#${esc(e)} <small>${n}</small></a>`).join('')}</div>`
        : `<p class="bos-kucuk">Gönderilerinde #flutter, #python gibi etiketler kullan; en popülerleri burada görünür.</p>`));
}

// --- GÖNDERİ PAYLAŞMA ---
function gonderiKutusunuGuncelle() {
    const metin = $('gonderi-metin').value;
    const uzunluk = metin.length;
    $('gonderi-sayac').textContent = `${uzunluk}/2000`;
    $('gonderi-sayac').classList.toggle('uyari', uzunluk > 1900);
    $('gonderi-paylas').disabled = !metin.trim() && !D.gonderiGorsel;
    // Kutu yazdıkça büyür
    const t = $('gonderi-metin');
    t.style.height = 'auto';
    t.style.height = Math.min(240, t.scrollHeight + 2) + 'px';
}
$('gonderi-metin').addEventListener('input', gonderiKutusunuGuncelle);
$('gonderi-metin').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); gonderiPaylas(); }
});

function gonderiGorselOnizle() {
    $('gonderi-gorsel-onizleme').innerHTML = D.gonderiGorsel
        ? `<img src="${esc(D.gonderiGorsel)}" alt=""><button type="button" class="btn-metin" data-eylem="gonderi-gorsel-kaldir"><i class="fa-solid fa-xmark"></i> Görseli kaldır</button>` : '';
    gonderiKutusunuGuncelle();
}

$('gonderi-gorsel-input').addEventListener('change', async (e) => {
    const dosya = e.target.files[0];
    e.target.value = '';
    if (!dosya) return;
    try {
        D.gonderiGorsel = await resimKucult(dosya, 1000, 0.72);
        gonderiGorselOnizle();
    } catch (err) {
        toast(err.message, 'hata');
    }
});

$('gonderi-paylas').addEventListener('click', () => gonderiPaylas());

async function gonderiPaylas() {
    const metin = $('gonderi-metin').value.trim().slice(0, 2000);
    if (!metin && !D.gonderiGorsel) return;
    const btn = $('gonderi-paylas');
    if (btn.disabled && btn.dataset.eskiMetin) return;   // zaten gönderiliyor
    butonYukleniyor(btn, true, 'Paylaşılıyor...');
    try {
        const ref = db.collection('gonderiler').doc();
        const simdi = Date.now();
        const veri = {
            yazarUid: D.uid, metin, zaman: simdi,
            etiketler: metindenEtiketler(metin),
            bahsedilenler: metindenBahsedilenler(metin),
            gorselVar: !!D.gonderiGorsel
        };
        if (D.gonderiGorsel) {
            const gorselAnahtar = D.uid + '__g_' + ref.id;
            await db.collection('gorseller').doc(gorselAnahtar).set({ veri: D.gonderiGorsel, sahipUid: D.uid, zaman: simdi });
            veri.gorselSurum = simdi;
            D.gorselOnbellek.set(gorselAnahtari(gorselAnahtar, simdi), D.gonderiGorsel);
        }
        await ref.set(veri);
        veri.bahsedilenler.forEach(uid => bildirimGonder(uid, 'bahsetme', { projeAnahtar: gonderiAnahtari(ref.id), projeBaslik: kisaMetin(metin || 'Görsel', 60) }));
        $('gonderi-metin').value = '';
        D.gonderiGorsel = '';
        gonderiGorselOnizle();
        if (D.akisEtiket || D.akisSekme !== 'herkes') { D.akisSekme = 'herkes'; }
        toast('Gönderin paylaşıldı!', 'basari');
    } catch (err) {
        toast('Paylaşılamadı: ' + hataMetni(err), 'hata', 6000);
    } finally {
        butonYukleniyor(btn, false);
        gonderiKutusunuGuncelle();
    }
}

async function gonderiSil(id) {
    const g = D.gonderiler.find(x => x.id === id);
    if (!g) return;
    const benim = g.yazarUid === D.uid;
    if (!benim && !D.yonetici) return;
    if (!await onayIste(benim ? 'Bu gönderiyi silmek istiyor musun? Beğeni ve yorumları da silinir.' : 'Yönetici olarak bu gönderiyi silmek istiyor musun?')) return;
    try {
        await gonderiVerileriniSil(g);
        if (D.acikProje === gonderiAnahtari(id)) modalKapat('modal-proje-detay');
        toast('Gönderi silindi.', 'basari');
    } catch (err) {
        toast('Silinemedi: ' + hataMetni(err), 'hata');
    }
}

// Gönderi ile birlikte görselini, beğenilerini ve yorumlarını siler
async function gonderiVerileriniSil(g) {
    const anahtar = gonderiAnahtari(g.id);
    const toplu = db.batch();
    toplu.delete(db.collection('gonderiler').doc(g.id));
    if (g.gorselVar) toplu.delete(db.collection('gorseller').doc(g.yazarUid + '__g_' + g.id));
    (D.yorumHarita.get(anahtar) || []).forEach(y => toplu.delete(db.collection('yorumlar').doc(y.id)));
    D.begeniler.filter(b => b.projeAnahtar === anahtar).forEach(b => toplu.delete(db.collection('begeniler').doc(b.id)));
    await toplu.commit();
}

// --- KEŞFET ---
function kesfetCiz() {
    const tekno = $('kesfet-tekno').value;
    const siralama = $('kesfet-siralama').value;
    const sadeceTakip = $('kesfet-takip').checked;
    const takipListem = D.profil.takipEdilenler || [];

    document.querySelectorAll('#view-kesfet .sekme-btn').forEach(b => b.classList.toggle('aktif', b.dataset.sekme === D.kesfetSekme));

    let html;
    if (D.kesfetSekme === 'projeler') {
        let liste = tumProjeler();
        if (tekno) liste = liste.filter(x => etiketDizisi(x.proje).some(e => etiketTeknoEslesir(e, tekno)));
        if (sadeceTakip) liste = liste.filter(x => takipListem.includes(x.sahip.uid));
        if (siralama === 'populer') {
            const puan = x => { const a = projeAnahtari(x.sahip.uid, x.proje.id); return begeniSayisi(a) * 2 + yorumSayisi(a); };
            liste = [...liste].sort((a, b) => puan(b) - puan(a));
        }
        html = liste.length
            ? liste.map(x => projeKartiHTML(x.proje, x.sahip, { sahibiGoster: true, duzenle: x.sahip.uid === D.uid })).join('')
            : `<div class="bos-durum">Bu filtreye uygun proje bulunamadı.</div>`;
    } else {
        let liste = D.kullanicilar.filter(k => k.uid !== D.uid && k.ad);
        if (tekno) liste = liste.filter(k => (k.yetenekler || {})[tekno] !== undefined);
        if (sadeceTakip) liste = liste.filter(k => takipListem.includes(k.uid));
        if (siralama === 'populer') liste.sort((a, b) => takipcileri(b.uid).length - takipcileri(a.uid).length);
        else if (tekno) liste.sort((a, b) => (b.yetenekler[tekno] || 0) - (a.yetenekler[tekno] || 0));
        else liste.sort((a, b) => (b.sira || 0) - (a.sira || 0));
        html = liste.length
            ? liste.map(gelistiriciKartiHTML).join('')
            : `<div class="bos-durum">Bu filtreye uygun geliştirici bulunamadı.</div>`;
    }
    yamala($('kesfet-izgara'), html);
}

// --- PROJELERİM ---
function projelerimCiz() {
    if (typeof ghButonGuncelle === 'function') ghButonGuncelle();
    const projeler = [...(D.profil.projeler || [])].sort((a, b) => projeZamani(b) - projeZamani(a));
    const sayilar = {};
    projeler.forEach(p => etiketDizisi(p).forEach(t => {
        const anahtar = t.charAt(0).toLocaleUpperCase('tr-TR') + t.slice(1);
        sayilar[anahtar] = (sayilar[anahtar] || 0) + 1;
    }));
    const anahtarlar = Object.keys(sayilar).sort((a, b) => a.localeCompare(b, 'tr'));
    if (D.projeFiltresi !== 'TÜMÜ' && !anahtarlar.some(k => norm(k) === norm(D.projeFiltresi))) D.projeFiltresi = 'TÜMÜ';

    yamala($('proje-filtre-butonlari'),
        `<button type="button" class="filtre-btn ${D.projeFiltresi === 'TÜMÜ' ? 'aktif' : ''}" data-eylem="proje-filtre" data-tekno="TÜMÜ"><i class="fa-solid fa-shapes"></i> Tümü <span class="filtre-sayisi">${projeler.length}</span></button>` +
        anahtarlar.map(t => `<button type="button" class="filtre-btn ${norm(D.projeFiltresi) === norm(t) ? 'aktif' : ''}" data-eylem="proje-filtre" data-tekno="${esc(t)}">${esc(t)} <span class="filtre-sayisi">${sayilar[t]}</span></button>`).join(''));

    if (!projeler.length) {
        return yamala($('projelerim-listesi'), `<div class="bos-durum">Henüz eklenmiş projen yok. "Yeni Proje Ekle" butonunu kullanarak ilk projeni ekleyebilirsin.</div>`);
    }
    const gosterilecek = D.projeFiltresi === 'TÜMÜ' ? projeler : projeler.filter(p => etiketDizisi(p).some(e => norm(e) === norm(D.projeFiltresi)));
    yamala($('projelerim-listesi'), gosterilecek.length
        ? gosterilecek.map(p => projeKartiHTML(p, D.profil, { duzenle: true })).join('')
        : `<div class="bos-durum">"${esc(D.projeFiltresi)}" teknolojisiyle eşleşen proje bulunamadı.</div>`);
}

// --- KAYDEDİLENLER ---
function kaydedilenlerCiz() {
    const anahtarlar = [...(D.profil.kaydedilenler || [])].reverse();
    const bulunan = anahtarlar.filter(a => hedefBilgisi(a).var);
    const silinmis = anahtarlar.length - bulunan.length;
    let html = bulunan.map(a => {
        if (a.startsWith('gonderi__')) return gonderiKartiHTML(gonderiBul(a).gonderi);
        const { sahip, proje } = projeBul(a);
        return projeKartiHTML(proje, sahip, { sahibiGoster: true });
    }).join('');
    if (!bulunan.length) html = `<div class="bos-durum"><i class="fa-regular fa-bookmark" style="font-size:28px;display:block;margin-bottom:10px;"></i>Henüz kaydettiğin bir şey yok. Proje ve gönderilerdeki <i class="fa-regular fa-bookmark"></i> simgesine tıklayarak kaydedebilirsin.</div>`;
    if (silinmis) html += `<div class="bos-durum" style="padding:16px;">${silinmis} kayıtlı içerik sahibi tarafından silinmiş. <button class="btn-metin" data-eylem="kaydedilenleri-temizle">Listeden temizle</button></div>`;
    yamala($('kaydedilenler-izgara'), html);
}

// --- PROFİL (kendi ve başkasının) ---
function profilCiz(kutuId, kisi, kendi) {
    const kutu = $(kutuId);
    if (!kisi) {
        kutu.dataset.iskelet = '';
        kutu._html = null;
        kutu.innerHTML = `<div class="bos-durum">Bu kullanıcı bulunamadı veya hesabını silmiş.</div>`;
        return;
    }
    // Sayfa bölümlere ayrılır; her bölüm ayrı ayrı (sadece değiştiyse) güncellenir
    if (!kutu.dataset.iskelet) {
        kutu.innerHTML = `<div class="p-ust"></div><div class="p-eposta"></div><div class="p-tamam"></div><div class="p-aktivite"></div>
            <div class="bolum-basliklari p-yb"></div><div class="kart-izgarasi p-yetenek"></div>
            <div class="bolum-basliklari p-pb" style="margin-top:40px;"></div><div class="kart-izgarasi p-proje"></div>
            <div class="p-gh"></div>`;
        kutu.dataset.iskelet = '1';
    }
    const bolum = (s) => kutu.querySelector(s);

    const projeler = [...(kisi.projeler || [])].sort((a, b) => projeZamani(b) - projeZamani(a));
    const toplamBegeni = D.sahipBegeniSay.get(kisi.uid) || 0;
    const takipte = !kendi && takipEdiyorMuyum(kisi.uid);
    const iletisim = gecerliEmail(kisi.iletisimEmail) ? kisi.iletisimEmail : '';
    const ghKullanici = githubKullaniciAdi(kisi.sosyal && kisi.sosyal.github);
    const harf = kisi.ad ? kisi.ad.charAt(0).toLocaleUpperCase('tr-TR') : '?';
    const foto = guvenliResim(kisi.foto);

    let bilgi = '';
    if (kisi.yas) bilgi += `<span class="kullanici-detay-etiketi"><i class="fa-solid fa-cake-candles"></i> ${esc(kisi.yas)} Yaşında</span>`;
    const meslek = kisi.meslek || kisi.is;
    if (meslek) bilgi += `<span class="kullanici-detay-etiketi"><i class="fa-solid fa-briefcase"></i> ${esc(meslek)}</span>`;
    if (kisi.okul) bilgi += `<span class="kullanici-detay-etiketi"><i class="fa-solid fa-school"></i> ${esc(kisi.okul)}</span>`;
    if (kisi.epostaDogrulandi) bilgi += `<span class="kullanici-detay-etiketi dogrulandi"><i class="fa-solid fa-circle-check"></i> Doğrulanmış</span>`;

    const sosyalTanim = [['github', 'fa-github', 'var(--koyu-yazi)'], ['linkedin', 'fa-linkedin', '#0A66C2'], ['youtube', 'fa-youtube', '#FF0000']];
    const sosyal = sosyalTanim.map(([k, ikon, renk]) => {
        const url = guvenliUrl(kisi.sosyal && kisi.sosyal[k]);
        return url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" style="color:${renk};" title="${k}"><i class="fa-brands ${ikon}"></i></a>` : '';
    }).join('');

    let butonlar;
    if (kendi) {
        butonlar = `<button class="btn-ikincil" data-eylem="profil-duzenle"><i class="fa-solid fa-pen"></i> Profili Düzenle</button>
            <button class="btn-ikincil" data-eylem="profil-link-kopyala"><i class="fa-solid fa-link"></i> Linki Kopyala</button>`;
    } else {
        butonlar = `<button class="btn-takip ${takipte ? 'takipte' : ''}" data-eylem="takip" data-uid="${esc(kisi.uid)}">${takipte ? '<i class="fa-solid fa-check"></i> Takiptesin' : '<i class="fa-solid fa-user-plus"></i> Takip Et'}</button>
            <button class="btn-ikincil" data-eylem="mesaj-at" data-uid="${esc(kisi.uid)}"><i class="fa-solid fa-paper-plane"></i> Mesaj Gönder</button>
            <button class="btn-ikincil" data-eylem="profil-link-kopyala" data-uid="${esc(kisi.uid)}" title="Profil linkini kopyala"><i class="fa-solid fa-link"></i></button>
            <button class="btn-ikincil" data-eylem="sikayet" data-tip="kullanici" data-id="${esc(kisi.uid)}" data-uid="${esc(kisi.uid)}" title="Şikayet et"><i class="fa-solid fa-flag"></i></button>`;
        if (D.yonetici) {
            butonlar += engelliMi(kisi.uid)
                ? `<button class="btn-ikincil btn-kucuk" data-eylem="yonetim-engel-kaldir" data-uid="${esc(kisi.uid)}"><i class="fa-solid fa-unlock"></i> Engeli Kaldır</button>`
                : `<button class="btn-ikincil btn-kucuk tehlike" data-eylem="yonetim-engelle" data-uid="${esc(kisi.uid)}"><i class="fa-solid fa-ban"></i> Engelle</button>`;
        }
    }

    yamala(bolum('.p-ust'), `<div class="profil-ust-kart">
        <div class="profil-ust-avatar" ${foto ? `data-av="${esc(kisi.uid)}" data-avs="${esc(fotoImzasi(foto))}"` : ''}>${esc(harf)}</div>
        <div class="profil-bilgi">
            <div class="profil-isim-satiri">
                <div><h1>${esc(kisi.ad)}${kisi.epostaDogrulandi ? ' <i class="fa-solid fa-circle-check dogru-tik" title="E-posta adresi doğrulanmış"></i>' : ''}</h1><span class="kullanici-etiketi">${esc(kullaniciEtiketi(kisi))}</span></div>
                <div class="profil-butonlar">${butonlar}</div>
            </div>
            <div class="profil-sayilar">
                <a data-eylem="kisi-listesi" data-tur="takipci" data-uid="${esc(kisi.uid)}"><b>${takipcileri(kisi.uid).length}</b> Takipçi</a>
                <a data-eylem="kisi-listesi" data-tur="takip" data-uid="${esc(kisi.uid)}"><b>${takipEttikleri(kisi).length}</b> Takip</a>
                <span><b>${projeler.length}</b> Proje</span>
                <span><b>${toplamBegeni}</b> Beğeni</span>
            </div>
            ${bilgi ? `<div class="rozet-satiri">${bilgi}</div>` : ''}
            <div class="rozet-satiri">${basariRozetleri(kisi)}</div>
            <p class="profil-biyografi">${esc(kisi.bio || (kendi ? 'Kendinden kısaca bahsetmeye ne dersin? "Profili Düzenle" butonuna tıkla.' : 'Bu kullanıcı henüz bir biyografi eklememiş.'))}</p>
            <div class="profil-alt-satir">
                <div class="profil-sosyal-linkler">${sosyal}</div>
                ${!kendi && iletisim ? `<a class="btn-bana-ulas" href="${esc(gmailLinki(iletisim, 'ArdLab - ' + (kisi.ad || '') + ' ile İletişim'))}" target="_blank" rel="noopener noreferrer" title="Gmail'de yeni e-posta açar: ${esc(iletisim)}"><i class="fa-solid fa-envelope"></i> Bana Ulaş</a>` : ''}
            </div>
        </div>
    </div>`);

    yamala(bolum('.p-eposta'), kendi ? epostaDogrulamaHTML() : '');
    yamala(bolum('.p-tamam'), kendi ? profilTamamlamaHTML(kisi) : '');
    const aktiviteIlk = !bolum('.p-aktivite').children.length;
    yamala(bolum('.p-aktivite'), aktiviteHaritasiHTML(kisi));
    if (aktiviteIlk) { const k = bolum('.p-aktivite .isi-kaydir'); if (k) k.scrollLeft = k.scrollWidth; }

    yamala(bolum('.p-yb'), `<h2>${kendi ? 'Teknoloji Havuzum' : 'Uzmanlık Alanları'}</h2>
        ${kendi ? '<button class="btn-yetenek-ekle" data-eylem="modal-ac" data-modal="modal-yetenek"><i class="fa-solid fa-plus"></i> Yetenek Ekle</button>' : ''}`);

    const yetenekler = Object.entries(kisi.yetenekler || {}).filter(([k]) => TEKNOLOJILER[k]).sort((a, b) => b[1] - a[1]);
    yamala(bolum('.p-yetenek'), yetenekler.length ? yetenekler.map(([anahtar, seviye]) => {
        let noktalar = '';
        for (let i = 1; i <= 10; i++) {
            noktalar += kendi
                ? `<div class="nokta-secim etkilesimli ${i <= seviye ? 'aktif' : ''}" data-eylem="seviye" data-tekno="${esc(anahtar)}" data-seviye="${i}" title="${i}/10"></div>`
                : `<div class="nokta-secim ${i <= seviye ? 'aktif' : ''}"></div>`;
        }
        return `<div class="yetenek-karti">
            ${kendi ? `<button class="silme-butonu" data-eylem="yetenek-sil" data-tekno="${esc(anahtar)}" title="Kaldır"><i class="fa-solid fa-trash"></i></button>` : ''}
            <div class="kart-ust-kisim"><div class="kart-ikonu">${teknoIkon(anahtar)}</div><h3>${esc(TEKNOLOJILER[anahtar].ad)}</h3></div>
            <div class="seviye-alani"><span class="seviye-baslik">Seviye: ${esc(seviye)}/10</span><div class="noktalar-grubu">${noktalar}</div></div>
        </div>`;
    }).join('') : `<div class="bos-durum">${kendi ? 'Henüz yetenek havuzun boş. "Yetenek Ekle" butonuna basarak kullandığın teknolojileri seçebilirsin.' : 'Bu geliştirici henüz yetenek eklememiş.'}</div>`);

    yamala(bolum('.p-pb'), `<h2>${kendi ? 'Projelerim' : 'Projeler'}</h2>
        ${kendi ? '<button class="btn-yetenek-ekle" data-eylem="proje-ekle-ac" style="background:var(--ana-mavi);"><i class="fa-solid fa-cloud-arrow-up"></i> Yeni Proje Ekle</button>' : ''}`);

    yamala(bolum('.p-proje'), projeler.length
        ? projeler.map(p => projeKartiHTML(p, kisi, { duzenle: kendi })).join('')
        : `<div class="bos-durum">${kendi ? 'Henüz profiline proje eklemedin.' : 'Bu geliştirici henüz proje eklememiş.'}</div>`);

    yamala(bolum('.p-gh'), ghKullanici ? `
        <div class="bolum-basliklari" style="margin-top:40px;">
            <h2><i class="fa-brands fa-github"></i> GitHub Repoları</h2>
            <a class="btn-metin" href="https://github.com/${esc(ghKullanici)}" target="_blank" rel="noopener noreferrer">GitHub'da gör <i class="fa-solid fa-arrow-up-right-from-square"></i></a>
        </div>
        <div class="kart-izgarasi">${githubRepolariHTML(ghKullanici, kendi)}</div>` : '');
}

function epostaDogrulanmisMi(kisi) {
    const k = auth.currentUser;
    return !!(kisi.epostaDogrulandi || (k && kisi.uid === k.uid && (k.emailVerified || !sifreliHesap(k))));
}

// Profilim: e-posta doğrulanmadıysa isteğe bağlı doğrulama kartı (zorunlu değil)
function epostaDogrulamaHTML() {
    const k = auth.currentUser;
    if (!k || epostaDogrulanmisMi(D.profil)) return '';
    const gonderildi = D.dogrulamaMailiGonderildi;
    return `<div class="eposta-karti">
        <div class="eposta-ikon"><i class="fa-solid fa-envelope${gonderildi ? '-open-text' : ''}"></i></div>
        <div class="eposta-bilgi">
            <b>${gonderildi ? 'Doğrulama maili gönderildi 📬' : 'E-posta adresin henüz doğrulanmadı'}</b>
            <p>${gonderildi
                ? `<b>${esc(k.email)}</b> adresine gelen bağlantıya tıkla, sonra "Doğruladım" butonuna bas. Mail gelmediyse spam klasörüne bak.`
                : `<b>${esc(k.email)}</b> — Doğrularsan profilinde <i class="fa-solid fa-circle-check dogru-tik"></i> Doğrulanmış rozeti görünür ve şifreni unutursan hesabını kurtarman kolaylaşır.`}</p>
        </div>
        <div class="eposta-butonlar">
            ${gonderildi
                ? `<button class="btn-yetenek-ekle" data-eylem="dogrulama-kontrol"><i class="fa-solid fa-check"></i> Doğruladım</button>
                   <button class="btn-metin" data-eylem="dogrulama-tekrar">Tekrar gönder</button>`
                : `<button class="btn-yetenek-ekle" data-eylem="dogrulama-tekrar"><i class="fa-solid fa-paper-plane"></i> E-postamı Doğrula</button>`}
        </div>
    </div>`;
}

// Profil Gücü: eksik adımları gösterir; %100 olunca kart kaybolur
function profilTamamlamaHTML(kisi) {
    const adimlar = [
        ['Profil fotoğrafı ekle', !!guvenliResim(kisi.foto), 15, 'profil'],
        ['Kısa bir biyografi yaz', String(kisi.bio || '').trim().length >= 10, 15, 'profil'],
        ['En az 3 yetenek ekle', Object.keys(kisi.yetenekler || {}).length >= 3, 15, 'yetenek'],
        ['İlk projeni paylaş', (kisi.projeler || []).length >= 1, 20, 'proje'],
        ['E-postanı doğrula', epostaDogrulanmisMi(kisi), 15, 'eposta'],
        ['GitHub linkini ekle', !!guvenliUrl(kisi.sosyal && kisi.sosyal.github), 10, 'profil'],
        ['İletişim e-postası ekle', gecerliEmail(kisi.iletisimEmail), 10, 'profil']
    ];
    const yuzde = adimlar.reduce((t, a) => t + (a[1] ? a[2] : 0), 0);
    if (yuzde >= 100) return '';
    return `<div class="tamam-karti">
        <div>
            <h3><i class="fa-solid fa-id-card" style="color:var(--ana-mavi);"></i> Profil Gücü</h3>
            <div class="yuzde">%${yuzde}</div>
            <div class="tamam-cubuk"><i style="width:${yuzde}%"></i></div>
            <p class="ipucu">Tamamlanmış profiller Keşfet'te daha çok görülür.</p>
        </div>
        <div class="tamam-liste">
            ${adimlar.map(([ad, tamam, puan, hedef]) => tamam
                ? `<div class="tamam-madde tamam"><i class="fa-solid fa-circle-check"></i> ${esc(ad)}</div>`
                : `<button class="tamam-madde eksik" data-eylem="tamam-git" data-hedef="${hedef}"><i class="fa-regular fa-circle"></i> ${esc(ad)} <span class="puan">+%${puan}</span></button>`).join('')}
        </div>
    </div>`;
}

function kisiListesiCiz() {
    if (!D.kisiListesi) return;
    const kisi = kisiBul(D.kisiListesi.uid);
    if (!kisi) return;
    const takipci = D.kisiListesi.tur === 'takipci';
    const liste = takipci ? takipcileri(kisi.uid) : takipEttikleri(kisi);
    $('kisi-listesi-baslik').textContent = (takipci ? 'Takipçiler' : 'Takip Edilenler') + ` (${liste.length})`;
    yamala($('kisi-listesi-icerik'), liste.length ? liste.map(k => `
        <div class="arama-sonuc-item" data-eylem="profil-ac" data-uid="${esc(k.uid)}">
            ${avatarHTML(k)}
            <div class="arama-sonuc-bilgi"><h5>${esc(k.ad)}</h5><span class="kullanici-etiketi">${esc(kullaniciEtiketi(k))}</span></div>
        </div>`).join('') : `<div class="bildirim-bos">Burada henüz kimse yok.</div>`);
}


/* =========================================================
   12. PROFİL KURULUM / DÜZENLEME
   ========================================================= */
function kurulumAc(mod) {
    D.kurulumModu = mod;
    D.yeniFoto = undefined;
    $('kurulum-formu').reset();
    const duzenle = mod === 'duzenle';
    const p = duzenle ? D.profil : null;

    $('kurulum-baslik-metni').textContent = duzenle ? 'Profili Düzenle' : 'Profilini Tamamla';
    $('kurulum-alt-metni').textContent = duzenle ? 'Bilgilerini güncelle, değişiklikler anında herkese yansır.' : "ArdLab topluluğuna hoş geldin! Kendini tanıt.";
    $('kurulum-kaydet').textContent = duzenle ? 'Değişiklikleri Kaydet' : 'Kaydet ve Başla';
    $('kurulum-vazgec').hidden = !duzenle;
    $('kurulum-cikis').hidden = duzenle;

    if (duzenle) {
        $('kurulum-ad').value = p.ad || '';
        $('kurulum-yas').value = p.yas || '';
        const meslek = p.meslek || p.is || '';
        if (meslek.endsWith(' Öğrencisi')) {
            $('kurulum-is').value = 'Öğrenci';
            $('kurulum-egitim').value = meslek.replace(' Öğrencisi', '');
        } else {
            $('kurulum-is').value = [...$('kurulum-is').options].some(o => o.value === meslek && meslek) ? meslek : (meslek ? 'Diğer' : '');
        }
        $('kurulum-okul').value = p.okul || '';
        $('kurulum-bio').value = p.bio || '';
        $('kurulum-iletisim-email').value = p.iletisimEmail || '';
        $('kurulum-github').value = (p.sosyal && p.sosyal.github) || '';
        $('kurulum-linkedin').value = (p.sosyal && p.sosyal.linkedin) || '';
        $('kurulum-youtube').value = (p.sosyal && p.sosyal.youtube) || '';
    } else {
        const k = auth.currentUser;
        if (k && k.displayName) $('kurulum-ad').value = k.displayName;
        if (k && k.email && !sifreliHesap(k)) $('kurulum-iletisim-email').value = k.email;
        if (k && guvenliUrl(k.photoURL)) D.yeniFoto = guvenliUrl(k.photoURL);
    }
    ogrenciAlaniniGuncelle();
    kurulumFotoOnizle();
    ekranGoster('kurulum');
    window.scrollTo(0, 0);
}

function ogrenciAlaniniGuncelle() {
    $('ogrenci-detay').hidden = $('kurulum-is').value !== 'Öğrenci';
}

function kurulumFotoOnizle() {
    const mevcut = D.yeniFoto !== undefined ? D.yeniFoto : (D.kurulumModu === 'duzenle' ? D.profil.foto : '');
    const foto = guvenliResim(mevcut);
    $('kurulum-foto-onizleme').innerHTML = foto ? `<img src="${esc(foto)}" alt="">` : '<i class="fa-solid fa-user"></i>';
    $('kurulum-foto-kaldir').hidden = !foto;
}

$('kurulum-is').addEventListener('change', ogrenciAlaniniGuncelle);
$('kurulum-foto-input').addEventListener('change', async (e) => {
    const dosya = e.target.files[0];
    e.target.value = '';
    if (!dosya) return;
    try {
        D.yeniFoto = await resimKucult(dosya, 200, 0.82);
        kurulumFotoOnizle();
    } catch (err) {
        toast(err.message, 'hata');
    }
});
$('kurulum-foto-kaldir').addEventListener('click', () => { D.yeniFoto = ''; kurulumFotoOnizle(); });
$('kurulum-vazgec').addEventListener('click', () => { ekranGoster('uygulama'); });
$('kurulum-cikis').addEventListener('click', cikisYap);

async function benzersizEtiketAl(ad) {
    let liste = D.kullanicilar;
    try {
        const snap = await db.collection('kullanicilar').get();
        liste = snap.docs.map(d => d.data());
    } catch (e) { /* çevrimdışıysa eldeki liste kullanılır */ }
    let maxSira = 0;
    liste.forEach(u => {
        const s = parseInt(u.sira, 10);
        if (!isNaN(s)) maxSira = Math.max(maxSira, s);
        const m = String(u.etiket || '').match(/\d+$/);
        if (m) maxSira = Math.max(maxSira, parseInt(m[0], 10));
    });
    const sira = Math.max(maxSira, liste.length) + 1;
    return { sira, etiket: '@' + etiketKoku(ad) + sira };
}

$('kurulum-formu').addEventListener('submit', async (e) => {
    e.preventDefault();
    const ad = $('kurulum-ad').value.trim();
    const isSecimi = $('kurulum-is').value;
    const iletisimEmail = $('kurulum-iletisim-email').value.trim();
    const sosyal = {
        github: $('kurulum-github').value.trim(),
        linkedin: $('kurulum-linkedin').value.trim(),
        youtube: $('kurulum-youtube').value.trim()
    };
    if (ad.length < 2) return toast('Lütfen adını yaz.', 'hata');
    if (iletisimEmail && !gecerliEmail(iletisimEmail)) return toast('İletişim e-postası geçersiz.', 'hata');
    for (const [k, v] of Object.entries(sosyal)) {
        if (v && !guvenliUrl(v)) return toast(`${k} linki geçersiz. https:// ile başlayan bir link yaz.`, 'hata');
        sosyal[k] = v ? guvenliUrl(v) : '';
    }

    const veri = {
        uid: D.uid,
        ad,
        yas: Number($('kurulum-yas').value) || '',
        meslek: isSecimi === 'Öğrenci' ? $('kurulum-egitim').value + ' Öğrencisi' : isSecimi,
        okul: isSecimi === 'Öğrenci' ? $('kurulum-okul').value.trim() : '',
        bio: $('kurulum-bio').value.trim(),
        iletisimEmail,
        sosyal,
        profilHarf: ad.charAt(0).toLocaleUpperCase('tr-TR'),
        email: FS.delete()     // gizlilik: giriş e-postası herkese açık profilde tutulmaz
    };
    if (D.yeniFoto !== undefined) veri.foto = D.yeniFoto ? D.yeniFoto : FS.delete();

    const btn = $('kurulum-kaydet');
    butonYukleniyor(btn, true);
    try {
        if (D.kurulumModu === 'yeni') {
            const { sira, etiket } = await benzersizEtiketAl(ad);
            veri.sira = sira;
            veri.etiket = etiket;
            veri.olusturulma = FS.serverTimestamp();
        }
        const ref = db.collection('kullanicilar').doc(D.uid);
        await ref.set(veri, { merge: true });
        const doc = await ref.get();
        D.profil = { ...doc.data(), uid: D.uid };
        const yeniMi = D.kurulumModu === 'yeni';
        toast(yeniMi ? 'Profilin oluşturuldu. Hoş geldin!' : 'Profilin güncellendi.', 'basari');
        ustMenuyuDoldur();
        ekranGoster('uygulama');
        if (yeniMi) git('profilim'); else aktifSayfayiCiz();
    } catch (err) {
        toast('Kaydedilemedi: ' + hataMetni(err), 'hata', 6000);
    } finally {
        butonYukleniyor(btn, false);
    }
});

async function panoyaKopyala(metin, basariMesaji) {
    try {
        await navigator.clipboard.writeText(metin);
        toast(basariMesaji, 'basari');
    } catch (e) {
        toast('Link: ' + metin, 'bilgi', 8000);
    }
}

function profilLinkiKopyala(uid) {
    const kisi = kisiBul(uid || D.uid);
    if (kisi) panoyaKopyala(location.href.split('#')[0] + '#' + kullaniciEtiketi(kisi), 'Profil linki kopyalandı!');
}


/* =========================================================
   13. YETENEKLER
   ========================================================= */
function yetenekSecenekleriCiz() {
    const ara = norm($('yetenek-arama').value);
    const mevcut = D.profil.yetenekler || {};
    const liste = Object.entries(TEKNOLOJILER)
        .filter(([k, t]) => !ara || k.includes(ara) || norm(t.ad).includes(ara))
        .sort((a, b) => a[1].ad.localeCompare(b[1].ad, 'tr'));
    yamala($('yetenek-secenekleri'), liste.length ? liste.map(([k, t]) => `
        <button class="dil-secme-butonu ${mevcut[k] !== undefined ? 'eklendi' : ''}" data-eylem="yetenek-ekle" data-tekno="${esc(k)}">
            ${teknoIkon(k)} <span>${esc(t.ad)}</span> ${mevcut[k] !== undefined ? '<i class="fa-solid fa-check" style="margin-left:auto;color:var(--basari);"></i>' : ''}
        </button>`).join('') : `<div class="bildirim-bos" style="grid-column:1/-1;">Eşleşen teknoloji yok.</div>`);
}
$('yetenek-arama').addEventListener('input', yetenekSecenekleriCiz);

// degisen: { tekno, seviye, yeni } verilirse Ana Sayfa akışında "X Python seviyesini 8/10 yaptı" olarak görünür.
// Her kişi için son 5 güncelleme tutulur; aynı teknoloji tekrar güncellenirse eskisinin yerine geçer.
async function yetenekleriKaydet(yeni, degisen = null) {
    const eski = D.profil.yetenekler;
    const eskiGecmis = D.profil.yetenekGecmisi;
    const guncelleme = { yetenekler: yeni };
    if (degisen) {
        const onceki = (eskiGecmis || []).find(g => g.tekno === degisen.tekno);
        const gecmis = (eskiGecmis || []).filter(g => g.tekno !== degisen.tekno);
        gecmis.unshift({ tekno: degisen.tekno, seviye: degisen.seviye, zaman: Date.now(), yeni: !!(degisen.yeni || (onceki && onceki.yeni && Date.now() - onceki.zaman < 3600000)) });
        guncelleme.yetenekGecmisi = gecmis.slice(0, 5);
    } else {
        guncelleme.yetenekGecmisi = (eskiGecmis || []).filter(g => yeni[g.tekno] !== undefined);
    }
    D.profil.yetenekler = yeni;
    D.profil.yetenekGecmisi = guncelleme.yetenekGecmisi;
    aktifSayfayiCiz();
    try {
        await db.collection('kullanicilar').doc(D.uid).update(guncelleme);
    } catch (err) {
        D.profil.yetenekler = eski;
        D.profil.yetenekGecmisi = eskiGecmis;
        aktifSayfayiCiz();
        toast('Yetenek kaydedilemedi: ' + hataMetni(err), 'hata');
    }
}


/* =========================================================
   14. PROJELER VE PROJE GÖRSELLERİ
   Görseller artık profil dokümanında değil, ayrı "gorseller" koleksiyonunda.
   Böylece kullanıcı listesi indirilirken resimler indirilmez (çok daha hızlı).
   ========================================================= */
function projeModalAc(projeId = null) {
    D.duzenlenenProjeId = projeId;
    D.projeGorsel = undefined;
    $('proje-formu').reset();
    const p = projeId ? (D.profil.projeler || []).find(x => x.id === projeId) : null;
    if (projeId && !p) return toast('Proje bulunamadı.', 'hata');

    $('proje-modal-baslik').innerHTML = p
        ? '<i class="fa-solid fa-pen" style="color:var(--ana-mavi);"></i> Projeyi Düzenle'
        : '<i class="fa-solid fa-cloud-arrow-up" style="color:var(--ana-mavi);"></i> Yeni Proje Ekle';
    $('proje-kaydet-btn').innerHTML = p ? '<i class="fa-solid fa-floppy-disk"></i> Değişiklikleri Kaydet' : '<i class="fa-solid fa-plus"></i> Projeyi Ekle';
    if (p) {
        $('proje-baslik').value = p.baslik || '';
        $('proje-etiketler').value = p.etiketler || '';
        $('proje-aciklama').value = p.aciklama || '';
        $('proje-link').value = p.link || '';
        $('proje-demo').value = p.demoLink || '';
    }
    $('proje-aciklama')._onizlemeCiz && $('proje-aciklama')._onizlemeCiz();
    projeGorselOnizle();
    modalAc('modal-proje');
}

async function projeGorselOnizle() {
    let g = '';
    if (D.projeGorsel !== undefined) g = D.projeGorsel;
    else if (D.duzenlenenProjeId) {
        const p = (D.profil.projeler || []).find(x => x.id === D.duzenlenenProjeId);
        if (p && (p.gorselVar || p.gorsel)) {
            $('proje-gorsel-onizleme').innerHTML = '<div class="spinner kucuk"></div>';
            g = await gorselVerisi(projeAnahtari(D.uid, p.id), p.gorselSurum);
        }
    }
    g = guvenliResim(g);
    $('proje-gorsel-bilgi').textContent = g ? 'Resmi değiştir' : 'Resim Seç (PNG, JPG)';
    $('proje-gorsel-onizleme').innerHTML = g ? `<img src="${esc(g)}" alt=""><button type="button" class="btn-metin" data-eylem="proje-gorsel-kaldir"><i class="fa-solid fa-xmark"></i> Resmi kaldır</button>` : '';
}

$('proje-gorsel-input').addEventListener('change', async (e) => {
    const dosya = e.target.files[0];
    e.target.value = '';
    if (!dosya) return;
    try {
        D.projeGorsel = await resimKucult(dosya, 900, 0.7);
        projeGorselOnizle();
    } catch (err) {
        toast(err.message, 'hata');
    }
});

async function projeleriKaydet(projeler) {
    const boyut = new Blob([JSON.stringify({ ...D.profil, projeler })]).size;
    if (boyut > 950000) throw new Error('Profil verin 1 MB sınırına ulaştı. Bazı projeleri sil veya açıklamaları kısalt.');
    await db.collection('kullanicilar').doc(D.uid).update({ projeler });
    D.profil.projeler = projeler;
    D.projeListesi = null;
}

$('proje-formu').addEventListener('submit', async (e) => {
    e.preventDefault();
    const linkHam = $('proje-link').value.trim();
    if (linkHam && !guvenliUrl(linkHam)) return toast('Proje linki geçersiz. https:// ile başlayan bir link yaz.', 'hata');
    const demoHam = $('proje-demo').value.trim();
    if (demoHam && !guvenliDemoLinki(demoHam)) return toast('Canlı demo linki https:// ile başlamalı (örn: https://kullanici.github.io/proje).', 'hata');

    const projeler = [...(D.profil.projeler || [])];
    const idx = D.duzenlenenProjeId ? projeler.findIndex(p => p.id === D.duzenlenenProjeId) : -1;
    const simdi = Date.now();
    const proje = idx > -1 ? { ...projeler[idx] } : { id: 'prj_' + simdi, zaman: simdi, tarih: new Date(simdi).toLocaleDateString('tr-TR') };

    proje.baslik = $('proje-baslik').value.trim();
    proje.aciklama = $('proje-aciklama').value.trim();
    proje.etiketler = etiketDizisi({ etiketler: $('proje-etiketler').value }).join(', ');
    proje.link = linkHam ? guvenliUrl(linkHam) : '';
    proje.demoLink = demoHam ? guvenliDemoLinki(demoHam) : '';
    if (!proje.baslik || !proje.aciklama) return toast('Başlık ve açıklama zorunlu.', 'hata');

    const btn = $('proje-kaydet-btn');
    butonYukleniyor(btn, true);
    try {
        if (D.projeGorsel !== undefined) {
            const anahtar = projeAnahtari(D.uid, proje.id);
            const ref = db.collection('gorseller').doc(anahtar);
            if (D.projeGorsel) {
                await ref.set({ veri: D.projeGorsel, sahipUid: D.uid, zaman: simdi });
                proje.gorselVar = true;
                proje.gorselSurum = simdi;
                D.gorselOnbellek.set(gorselAnahtari(anahtar, simdi), D.projeGorsel);
            } else {
                await ref.delete().catch(() => {});
                delete proje.gorselVar;
                delete proje.gorselSurum;
            }
            delete proje.gorsel;
        }
        if (idx > -1) projeler[idx] = proje; else projeler.unshift(proje);
        await projeleriKaydet(projeler);
        modalKapat('modal-proje');
        toast(idx > -1 ? 'Proje güncellendi.' : 'Proje eklendi!', 'basari');
        aktifSayfayiCiz();
    } catch (err) {
        toast(hataMetni(err), 'hata', 6000);
    } finally {
        butonYukleniyor(btn, false);
    }
});

// Projeye ait görsel, beğeni ve yorumları toplu siler
function projeBagliVerileriSil(anahtar) {
    const toplu = db.batch();
    toplu.delete(db.collection('gorseller').doc(anahtar));
    (D.yorumHarita.get(anahtar) || []).forEach(y => toplu.delete(db.collection('yorumlar').doc(y.id)));
    D.begeniler.filter(b => b.projeAnahtar === anahtar).forEach(b => toplu.delete(db.collection('begeniler').doc(b.id)));
    return toplu.commit().catch(err => console.warn('Proje verileri temizlenemedi:', err));
}

async function projeSil(projeId) {
    const p = (D.profil.projeler || []).find(x => x.id === projeId);
    if (!p) return;
    if (!await onayIste(`"${p.baslik}" projesini silmek istediğine emin misin? Bu işlem geri alınamaz.`)) return;
    try {
        await projeleriKaydet((D.profil.projeler || []).filter(x => x.id !== projeId));
        projeBagliVerileriSil(projeAnahtari(D.uid, projeId));
        toast('Proje silindi.', 'basari');
        aktifSayfayiCiz();
    } catch (err) {
        toast('Silinemedi: ' + hataMetni(err), 'hata');
    }
}

// Eski sürümde profile gömülen proje resimlerini bir kerelik ayrı koleksiyona taşır
async function gorselleriTasi() {
    if (D.gorselTasimaYapildi || !D.profil) return;
    D.gorselTasimaYapildi = true;
    const projeler = D.profil.projeler || [];
    if (!projeler.some(p => p.gorsel)) return;
    try {
        const simdi = Date.now();
        const yeni = [];
        for (const p of projeler) {
            if (!p.gorsel) { yeni.push(p); continue; }
            const anahtar = projeAnahtari(D.uid, p.id);
            await db.collection('gorseller').doc(anahtar).set({ veri: p.gorsel, sahipUid: D.uid, zaman: simdi });
            D.gorselOnbellek.set(gorselAnahtari(anahtar, simdi), guvenliResim(p.gorsel));
            const { gorsel, ...kalan } = p;
            yeni.push({ ...kalan, gorselVar: true, gorselSurum: simdi });
        }
        await projeleriKaydet(yeni);
    } catch (err) {
        console.warn('Görsel taşıma yapılamadı:', err);
    }
}


/* =========================================================
   15. BEĞENİ, KAYDETME, YORUM, TAKİP
   ========================================================= */
function bildirimGonder(alici, tip, ek = {}) {
    if (!alici || alici === D.uid) return;
    db.collection('bildirimler').add({ alici, gonderen: D.uid, tip, ...ek, zaman: Date.now(), okundu: false })
        .catch(err => console.warn('Bildirim gönderilemedi:', err));
}

async function begeniDegistir(anahtar) {
    const hedef = hedefBilgisi(anahtar);
    if (!hedef.var) return toast('Bu içerik bulunamadı.', 'hata');
    const ref = db.collection('begeniler').doc(anahtar + '__' + D.uid);
    try {
        if (begendimMi(anahtar)) {
            await ref.delete();
        } else {
            await ref.set({ projeAnahtar: anahtar, sahipUid: hedef.sahipUid, uid: D.uid, zaman: Date.now() });
            bildirimGonder(hedef.sahipUid, 'begeni', { projeAnahtar: anahtar, projeBaslik: hedef.baslik });
        }
    } catch (err) {
        toast('Beğeni kaydedilemedi: ' + hataMetni(err), 'hata');
    }
}

async function kaydetDegistir(anahtar) {
    const kayitli = kaydettimMi(anahtar);
    const eski = D.profil.kaydedilenler || [];
    D.profil.kaydedilenler = kayitli ? eski.filter(a => a !== anahtar) : [...eski, anahtar];
    aktifSayfayiCiz();
    try {
        await db.collection('kullanicilar').doc(D.uid).update({ kaydedilenler: kayitli ? FS.arrayRemove(anahtar) : FS.arrayUnion(anahtar) });
        toast(kayitli ? 'Kaydedilenlerden çıkarıldı.' : 'Kaydedildi! Profil menüsünden "Kaydedilenler"e bakabilirsin.', 'basari');
    } catch (err) {
        D.profil.kaydedilenler = eski;
        aktifSayfayiCiz();
        toast('Kaydedilemedi: ' + hataMetni(err), 'hata');
    }
}

async function kaydedilenleriTemizle() {
    const kalan = (D.profil.kaydedilenler || []).filter(a => hedefBilgisi(a).var);
    D.profil.kaydedilenler = kalan;
    aktifSayfayiCiz();
    db.collection('kullanicilar').doc(D.uid).update({ kaydedilenler: kalan }).catch(err => toast(hataMetni(err), 'hata'));
}

// Detay penceresini adres çubuğuna yazarak açar (#proje/uid/id veya #gonderi/id) → link paylaşılabilir
function projeDetayAc(anahtar) {
    let hedef;
    if (anahtar.startsWith('gonderi__')) hedef = 'gonderi/' + anahtar.slice(9);
    else {
        const i = anahtar.indexOf('__');
        hedef = 'proje/' + anahtar.slice(0, i) + '/' + anahtar.slice(i + 2);
    }
    if (location.hash === '#' + hedef) return rotaIsle();
    D.detayIcGecis = !detayAdresiMi();
    if (D.detayIcGecis) location.hash = hedef;
    else { history.replaceState(null, '', '#' + hedef); rotaIsle(); }
}

function detayCiz() {
    if (String(D.acikProje || '').startsWith('gonderi__')) gonderiDetayCiz();
    else projeDetayCiz();
}

function gonderiDetayCiz() {
    const anahtar = D.acikProje;
    const { gonderi } = gonderiBul(anahtar);
    if (!gonderi) {
        modalKapat('modal-proje-detay');
        return toast('Bu gönderi silinmiş.', 'hata');
    }
    // Gönderi kartı pencerede de aynı görünür; altına yorumlar gelir
    yamala($('proje-detay-icerik'), gonderiKartiHTML(gonderi, { detay: true }));
    demoAlaniniGuncelle(null);
    yorumlariCiz(anahtar);
}

function projeDetayCiz() {
    const anahtar = D.acikProje;
    const { sahip, proje } = projeBul(anahtar);
    if (!proje) {
        modalKapat('modal-proje-detay');
        return toast('Bu proje silinmiş.', 'hata');
    }
    const link = guvenliUrl(proje.link);
    const begendim = begendimMi(anahtar);
    const kayitli = kaydettimMi(anahtar);
    const benim = sahip.uid === D.uid;
    const etiketler = etiketDizisi(proje);

    yamala($('proje-detay-icerik'), `
        ${gorselImgHTML(proje, anahtar, 'detay-kapak')}
        <a class="proje-sahibi" data-eylem="profil-ac" data-uid="${esc(sahip.uid)}">${avatarHTML(sahip)} <span>${esc(sahip.ad)}</span> <small class="kullanici-etiketi" style="margin:0;">${esc(kullaniciEtiketi(sahip))}</small></a>
        <h2 class="detay-baslik">${esc(proje.baslik)}</h2>
        <span class="proje-tarih-metin"><i class="fa-regular fa-calendar"></i> ${esc(proje.tarih || '')}</span>
        ${demoSekmeleriHTML(proje)}
        ${D.detaySekme === 'demo' && guvenliDemoLinki(proje.demoLink) ? '' : `<div class="detay-aciklama md-icerik">${markdownHTML(proje.aciklama)}</div>`}
        ${etiketler.length ? `<div class="proje-etiket-kutusu">${etiketler.map(t => `<span class="proje-etiket">${esc(t)}</span>`).join('')}</div>` : ''}
        <div class="detay-alt">
            <div class="detay-araclar">
                <button class="etkilesim-btn ${begendim ? 'begenildi' : ''}" data-eylem="begen" data-anahtar="${esc(anahtar)}" style="font-size:15px;"><i class="fa-${begendim ? 'solid' : 'regular'} fa-heart"></i> ${begeniSayisi(anahtar)} beğeni</button>
                <button class="etkilesim-btn kaydet ${kayitli ? 'kaydedildi' : ''}" data-eylem="kaydet" data-anahtar="${esc(anahtar)}" style="font-size:15px;"><i class="fa-${kayitli ? 'solid' : 'regular'} fa-bookmark"></i> ${kayitli ? 'Kaydedildi' : 'Kaydet'}</button>
                <button class="etkilesim-btn yorum" data-eylem="proje-link-kopyala" data-anahtar="${esc(anahtar)}" style="font-size:15px;" title="Bu projenin linkini kopyala"><i class="fa-solid fa-link"></i> Linki Kopyala</button>
                ${benim ? `<button class="etkilesim-btn yorum" data-eylem="detaydan-duzenle" data-id="${esc(proje.id)}" style="font-size:15px;"><i class="fa-solid fa-pen"></i> Düzenle</button>`
                    : `<button class="etkilesim-btn sikayet" data-eylem="sikayet" data-tip="proje" data-id="${esc(anahtar)}" data-uid="${esc(sahip.uid)}" style="font-size:15px;" title="Şikayet et"><i class="fa-solid fa-flag"></i></button>`}
                ${D.yonetici && !benim ? `<button class="btn-ikincil btn-kucuk tehlike" data-eylem="yonetim-proje-kaldir" data-anahtar="${esc(anahtar)}"><i class="fa-solid fa-shield-halved"></i> Yönetici: Kaldır</button>` : ''}
            </div>
            ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer" class="btn-bana-ulas"><i class="fa-solid fa-arrow-up-right-from-square"></i> Projeyi İncele</a>` : ''}
        </div>`);
    demoAlaniniGuncelle(proje);
    yorumlariCiz(anahtar);
}

// Detay penceresindeki yorum listesi (proje ve gönderi için ortak)
function yorumlariCiz(anahtar) {
    const yorumlar = [...(D.yorumHarita.get(anahtar) || [])].sort((a, b) => (a.zaman || 0) - (b.zaman || 0));
    $('yorum-baslik').textContent = `Yorumlar (${yorumlar.length})`;
    yamala($('yorum-listesi'), yorumlar.length ? yorumlar.map(y => {
        const yazar = kisiBul(y.yazarUid) || { ad: 'Silinmiş kullanıcı', uid: y.yazarUid };
        const silebilir = y.yazarUid === D.uid || y.sahipUid === D.uid || D.yonetici;
        const sikayetEdebilir = y.yazarUid !== D.uid;
        return `<div class="yorum">
            ${avatarHTML(yazar)}
            <div class="yorum-balon">
                <div class="yorum-ust">
                    <b data-eylem="profil-ac" data-uid="${esc(yazar.uid)}">${esc(yazar.ad)}</b>
                    <span><small>${esc(gecenZaman(y.zaman))}</small>
                    ${sikayetEdebilir ? `<button class="yorum-sil" data-eylem="sikayet" data-tip="yorum" data-id="${esc(y.id)}" data-uid="${esc(y.yazarUid)}" data-proje="${esc(anahtar)}" title="Şikayet et"><i class="fa-solid fa-flag"></i></button>` : ''}
                    ${silebilir ? `<button class="yorum-sil" data-eylem="yorum-sil" data-id="${esc(y.id)}" title="Yorumu sil"><i class="fa-solid fa-trash"></i></button>` : ''}</span>
                </div>
                <div class="yorum-metin">${zenginMetin(y.metin)}</div>
            </div>
        </div>`;
    }).join('') : `<div class="bildirim-bos">Henüz yorum yok. İlk yorumu sen yaz!</div>`);
}

$('yorum-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('yorum-formu').requestSubmit(); }
});
$('yorum-input').addEventListener('input', (e) => { const t = e.target; t.style.height = 'auto'; t.style.height = Math.min(200, t.scrollHeight + 2) + 'px'; });

$('yorum-formu').addEventListener('submit', async (e) => {
    e.preventDefault();
    const metin = $('yorum-input').value.trim();
    const anahtar = D.acikProje;
    const hedef = hedefBilgisi(anahtar);
    if (!metin || !hedef.var) return;
    $('yorum-input').value = '';
    try {
        await db.collection('yorumlar').add({ projeAnahtar: anahtar, sahipUid: hedef.sahipUid, yazarUid: D.uid, metin: metin.slice(0, 1000), zaman: Date.now() });
        bildirimGonder(hedef.sahipUid, 'yorum', { projeAnahtar: anahtar, projeBaslik: hedef.baslik });
        const liste = $('yorum-listesi');
        setTimeout(() => { liste.scrollTop = liste.scrollHeight; }, 50);
    } catch (err) {
        $('yorum-input').value = metin;
        toast('Yorum gönderilemedi: ' + hataMetni(err), 'hata');
    }
});

async function yorumSil(id) {
    if (!await onayIste('Bu yorumu silmek istiyor musun?')) return;
    try {
        await db.collection('yorumlar').doc(id).delete();
    } catch (err) {
        toast('Silinemedi: ' + hataMetni(err), 'hata');
    }
}

async function takipDegistir(uid) {
    if (!uid || uid === D.uid) return;
    const takipte = takipEdiyorMuyum(uid);
    const eski = D.profil.takipEdilenler || [];
    D.profil.takipEdilenler = takipte ? eski.filter(x => x !== uid) : [...eski, uid];
    takipIndeksi();
    aktifSayfayiCiz();
    try {
        await db.collection('kullanicilar').doc(D.uid).update({ takipEdilenler: takipte ? FS.arrayRemove(uid) : FS.arrayUnion(uid) });
        if (!takipte) {
            bildirimGonder(uid, 'takip');
            toast(`${(kisiBul(uid) || {}).ad || 'Kullanıcı'} takip ediliyor.`, 'basari');
        }
    } catch (err) {
        D.profil.takipEdilenler = eski;
        takipIndeksi();
        aktifSayfayiCiz();
        toast('İşlem yapılamadı: ' + hataMetni(err), 'hata');
    }
}


/* =========================================================
   16. MESAJLAŞMA
   ========================================================= */
// "Sadece benden sil" ile gizlenen sohbetler: { karşıTarafUid: silinmeZamanı }.
// Bu zamandan ÖNCEKİ mesajlar bana gösterilmez; karşı taraf yeni mesaj atarsa sohbet yeni mesajlarla geri gelir.
function gorunurMesajlar() {
    const gizli = (D.profil && D.profil.gizlenenSohbetler) || {};
    return D.mesajlar.filter(m => {
        const diger = (m.katilimcilar || []).find(u => u !== D.uid);
        const sinir = gizli[diger];
        return !sinir || (m.zaman || 0) > sinir;
    });
}

function konusmalar() {
    const harita = new Map();
    gorunurMesajlar().forEach(m => {
        const diger = (m.katilimcilar || []).find(u => u !== D.uid);
        if (!diger) return;
        const k = harita.get(diger) || { uid: diger, son: null, okunmamis: 0 };
        if (!k.son || (m.zaman || 0) > (k.son.zaman || 0)) k.son = m;
        if (m.alici === D.uid && !m.okundu) k.okunmamis++;
        harita.set(diger, k);
    });
    if (D.aktifSohbet && !harita.has(D.aktifSohbet)) harita.set(D.aktifSohbet, { uid: D.aktifSohbet, son: null, okunmamis: 0 });
    return [...harita.values()].sort((a, b) => ((b.son && b.son.zaman) || Date.now()) - ((a.son && a.son.zaman) || Date.now()));
}

function mesajlarCiz() {
    const liste = konusmalar();
    $('sohbet-duzeni').classList.toggle('sohbet-acik', !!D.aktifSohbet);

    yamala($('sohbet-listesi'), liste.length ? liste.map(k => {
        const kisi = kisiBul(k.uid) || { ad: 'Bilinmeyen kullanıcı', uid: k.uid };
        const onizleme = k.son ? (k.son.gonderen === D.uid ? 'Sen: ' : '') + k.son.metin : 'Yeni sohbet';
        return `<div class="sohbet-oge ${k.uid === D.aktifSohbet ? 'aktif' : ''} ${k.okunmamis ? 'okunmadi' : ''}" data-eylem="sohbet-ac" data-uid="${esc(k.uid)}">
            ${avatarHTML(kisi, 'a-buyuk')}
            <div class="sohbet-oge-bilgi">
                <h5><span>${esc(kisi.ad)}</span><small>${k.son ? esc(gecenZaman(k.son.zaman)) : ''}</small></h5>
                <p>${esc(onizleme)}</p>
            </div>
            ${k.okunmamis ? '<span class="okunmadi-nokta"></span>' : ''}
            ${k.son ? `<button class="sohbet-oge-sil" data-eylem="sohbet-sil-ac" data-uid="${esc(k.uid)}" title="Sohbeti sil"><i class="fa-solid fa-trash"></i></button>` : ''}
        </div>`;
    }).join('') : `<div class="bildirim-bos">Henüz mesajın yok.<br>Bir geliştiricinin profiline gidip "Mesaj Gönder"e tıkla.</div>`);

    const kutu = $('sohbet-mesajlari');
    const form = $('mesaj-formu');

    if (!D.aktifSohbet) {
        yamala($('sohbet-ust'), '');
        yamala(kutu, `<div class="sohbet-bos"><i class="fa-regular fa-comments"></i>Bir sohbet seç veya yeni bir sohbet başlat.</div>`);
        form.hidden = true;
        return;
    }

    const kisi = kisiBul(D.aktifSohbet) || { ad: 'Bilinmeyen kullanıcı', uid: D.aktifSohbet };
    const mesajlar = gorunurMesajlar().filter(m => (m.katilimcilar || []).includes(D.aktifSohbet)).sort((a, b) => (a.zaman || 0) - (b.zaman || 0));
    yamala($('sohbet-ust'), `
        <button class="sohbet-geri" data-eylem="git" data-hedef="mesajlar" title="Geri"><i class="fa-solid fa-arrow-left"></i></button>
        ${avatarHTML(kisi, 'a-orta')}
        <div><h4 data-eylem="profil-ac" data-uid="${esc(kisi.uid)}">${esc(kisi.ad)}</h4><span class="kullanici-etiketi" style="margin:0;">${esc(kullaniciEtiketi(kisi))}</span></div>
        ${mesajlar.length ? `<button class="sohbet-sil-btn" data-eylem="sohbet-sil-ac" data-uid="${esc(kisi.uid)}" title="Sohbeti sil"><i class="fa-solid fa-trash"></i> <span>Sohbeti Sil</span></button>` : ''}`);

    const enAltta =kutu.scrollHeight - kutu.scrollTop - kutu.clientHeight < 80;
    yamala(kutu, mesajlar.length ? mesajlar.map(m => `
        <div class="mesaj ${m.gonderen === D.uid ? 'giden' : 'gelen'}">${esc(m.metin)}<small>${esc(gecenZaman(m.zaman))}${m.gonderen === D.uid && m.okundu ? ' · <i class="fa-solid fa-check-double"></i>' : ''}</small></div>`).join('')
        : `<div class="sohbet-bos"><i class="fa-regular fa-hand"></i>${esc(kisi.ad)} ile sohbete başla!</div>`);
    form.hidden = false;

    const onceki = D.sonMesajSayisi[D.aktifSohbet];
    if (onceki !== mesajlar.length || enAltta) kutu.scrollTop = kutu.scrollHeight;
    D.sonMesajSayisi[D.aktifSohbet] = mesajlar.length;

    if (document.visibilityState === 'visible') {
        const okunacak = mesajlar.filter(m => m.alici === D.uid && !m.okundu && !D.okunduIsaretlenen.has(m.id));
        if (okunacak.length) {
            const toplu = db.batch();
            okunacak.forEach(m => { D.okunduIsaretlenen.add(m.id); toplu.update(db.collection('mesajlar').doc(m.id), { okundu: true }); });
            toplu.commit().catch(err => console.warn('Okundu işaretlenemedi:', err));
        }
    }
}

// --- SOHBET SİLME ---
function sohbetSilAc(uid) {
    const kisi = kisiBul(uid) || { ad: 'Bu kullanıcı' };
    const sayi = D.mesajlar.filter(m => (m.katilimcilar || []).includes(uid)).length;
    D.silinecekSohbet = uid;
    $('sohbet-sil-metni').textContent = `${kisi.ad} ile olan sohbet silinsin mi?`;
    $('sohbet-sil-herkes-aciklama').textContent = `${sayi} mesajın tamamı iki taraftan da kalıcı olarak silinir. Geri alınamaz.`;
    modalAc('modal-sohbet-sil');
}

async function sohbetSil(tur, btn) {
    const uid = D.silinecekSohbet;
    if (!uid) return;
    const kisi = kisiBul(uid) || { ad: 'Kullanıcı' };
    butonYukleniyor(btn, true, 'Siliniyor...');
    const eskiGizli = D.profil.gizlenenSohbetler;
    try {
        if (tur === 'ben') {
            // Sadece benden: mesajlar silinmez, benim için bu ana kadarki kısım gizlenir
            const simdi = Date.now();
            D.profil.gizlenenSohbetler = { ...(eskiGizli || {}), [uid]: simdi };
            await db.collection('kullanicilar').doc(D.uid).update({ ['gizlenenSohbetler.' + uid]: simdi });
        } else {
            // Herkesten: sohbetteki tüm mesajlar (iki tarafınki de) veritabanından silinir
            const refler = D.mesajlar.filter(m => (m.katilimcilar || []).includes(uid)).map(m => db.collection('mesajlar').doc(m.id));
            for (let i = 0; i < refler.length; i += 450) {
                const toplu = db.batch();
                refler.slice(i, i + 450).forEach(r => toplu.delete(r));
                await toplu.commit();
            }
        }
        modalKapat('modal-sohbet-sil');
        D.silinecekSohbet = null;
        toast(tur === 'ben' ? `${kisi.ad} ile olan sohbet listenden kaldırıldı.` : `${kisi.ad} ile olan sohbet iki taraftan da silindi.`, 'basari');
        if (D.aktifSohbet === uid) git('mesajlar'); else aktifSayfayiCiz();
    } catch (err) {
        if (tur === 'ben') D.profil.gizlenenSohbetler = eskiGizli;
        toast('Sohbet silinemedi: ' + hataMetni(err), 'hata');
    } finally {
        butonYukleniyor(btn, false);
    }
}

$('mesaj-formu').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('mesaj-input');
    const metin = input.value.trim();
    const alici = D.aktifSohbet;
    if (!metin || !alici || alici === D.uid) return;
    input.value = '';
    db.collection('mesajlar').add({
        katilimcilar: [D.uid, alici], gonderen: D.uid, alici,
        metin: metin.slice(0, 1000), zaman: Date.now(), okundu: false
    }).catch(err => {
        input.value = metin;
        toast('Mesaj gönderilemedi: ' + hataMetni(err), 'hata');
    });
});

document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') ekraniTazele(); });


/* =========================================================
   17. BİLDİRİMLER
   ========================================================= */
function bildirimleriCiz() {
    const liste = D.bildirimler.slice(0, 40);
    yamala($('bildirim-listesi'), liste.length ? liste.map(b => {
        const kimden = kisiBul(b.gonderen) || { ad: 'Bir kullanıcı', uid: b.gonderen };
        const baslik = esc(b.projeBaslik || 'projen');
        const gonderiMi = String(b.projeAnahtar || '').startsWith('gonderi__');
        const metin = {
            takip: `<b>${esc(kimden.ad)}</b> seni takip etmeye başladı.`,
            begeni: `<b>${esc(kimden.ad)}</b> "${baslik}" ${gonderiMi ? 'gönderini' : 'projeni'} beğendi.`,
            yorum: `<b>${esc(kimden.ad)}</b> "${baslik}" ${gonderiMi ? 'gönderine' : 'projene'} yorum yaptı.`,
            bahsetme: `<b>${esc(kimden.ad)}</b> bir gönderide senden bahsetti: "${baslik}"`,
            basvuru: `<b>${esc(kimden.ad)}</b> "${baslik}" ilanına başvurdu.`,
            'basvuru-sonuc': b.sonuc === 'kabul' ? `<b>${esc(kimden.ad)}</b> seni "${baslik}" ekibine kabul etti 🎉`
                : b.sonuc === 'cikarildi' ? `<b>${esc(kimden.ad)}</b> seni "${baslik}" ekibinden çıkardı.`
                : `<b>${esc(kimden.ad)}</b> "${baslik}" ilanındaki başvurunu reddetti.`,
            cevap: `<b>${esc(kimden.ad)}</b> "${baslik}" soruna cevap yazdı.`,
            'cevap-kabul': `<b>${esc(kimden.ad)}</b> "${baslik}" sorusunda cevabını en iyi cevap seçti ✓`,
            kaldirildi: `Bir yönetici "${baslik}" projeni topluluk kurallarına aykırı bulduğu için kaldırdı.`
        }[b.tip] || `<b>${esc(kimden.ad)}</b> bir işlem yaptı.`;
        return `<div class="bildirim-oge ${b.okundu ? '' : 'okunmadi'}" data-eylem="bildirim-tikla" data-id="${esc(b.id)}">
            ${b.tip === 'kaldirildi' ? '<span class="avatar a-kucuk" style="background:var(--tehlike);"><i class="fa-solid fa-shield-halved"></i></span>' : avatarHTML(kimden)}
            <div class="bildirim-metin">${metin}<small>${esc(gecenZaman(b.zaman))}</small></div>
            <button class="bildirim-sil" data-eylem="bildirim-sil" data-id="${esc(b.id)}" title="Bildirimi sil" aria-label="Bildirimi sil"><i class="fa-solid fa-xmark"></i></button>
        </div>`;
    }).join('') : `<div class="bildirim-bos"><i class="fa-regular fa-bell-slash"></i><br>Henüz bildirimin yok.</div>`);
}

function bildirimTikla(id) {
    const b = D.bildirimler.find(x => x.id === id);
    if (!b) return;
    menuleriKapat();
    if (!b.okundu) db.collection('bildirimler').doc(id).update({ okundu: true }).catch(() => {});
    if (b.tip === 'takip') profilAc(b.gonderen);
    else if (b.tip === 'kaldirildi') toast('Bu proje bir yönetici tarafından kaldırıldı.', 'bilgi');
    else if (b.tip === 'basvuru') { D.ekipSekme = 'benim'; git('ekip'); }
    else if (b.tip === 'basvuru-sonuc') { D.ekipSekme = 'basvurularim'; git('ekip'); }
    else if (b.soruId) git('soru/' + b.soruId);
    else if (b.projeAnahtar) {
        if (hedefBilgisi(b.projeAnahtar).var) projeDetayAc(b.projeAnahtar);
        else toast('Bu içerik artık mevcut değil.', 'hata');
    }
}

// Tek bir bildirimi siler (× butonu). Önce ekrandan kaldırılır, hata olursa geri gelir.
async function bildirimSil(id) {
    const eski = D.bildirimler;
    D.bildirimler = eski.filter(b => b.id !== id);
    sayaclariGuncelle();
    bildirimleriCiz();
    try {
        await db.collection('bildirimler').doc(id).delete();
    } catch (err) {
        D.bildirimler = eski;
        sayaclariGuncelle();
        bildirimleriCiz();
        toast('Bildirim silinemedi: ' + hataMetni(err), 'hata');
    }
}

function bildirimleriOkunduYap() {
    const okunmamis = D.bildirimler.filter(b => !b.okundu);
    if (!okunmamis.length) return;
    const toplu = db.batch();
    okunmamis.forEach(b => toplu.update(db.collection('bildirimler').doc(b.id), { okundu: true }));
    toplu.commit().catch(err => toast(hataMetni(err), 'hata'));
}


/* =========================================================
   18. ARAMA (isim, @etiket veya teknoloji)
   ========================================================= */
function aramaKapat() {
    $('arama-sonuc-kutusu').classList.remove('acik');
}

function aramaSonucOgesi(kisi, ek = '') {
    const bilgi = kisi.okul || kisi.meslek || '';
    return `<div class="arama-sonuc-item" data-eylem="profil-ac" data-uid="${esc(kisi.uid)}">
        ${avatarHTML(kisi)}
        <div class="arama-sonuc-bilgi"><h5>${esc(kisi.ad)}</h5><span class="kullanici-etiketi">${esc(kullaniciEtiketi(kisi))}</span>${bilgi ? `<p>${esc(bilgi)}</p>` : ''}</div>
        ${ek}
    </div>`;
}

function aramaYap() {
    const kutu = $('arama-sonuc-kutusu');
    const q = norm($('arama-input').value);
    if (!q) return aramaKapat();
    const qEtiket = q.replace(/^@/, '');

    const kisiler = D.kullanicilar.filter(k => k.ad && (norm(k.ad).includes(q) || norm(kullaniciEtiketi(k)).replace(/^@/, '').includes(qEtiket))).slice(0, 8);
    const teknolar = Object.entries(TEKNOLOJILER).filter(([k, t]) =>
        k === q || norm(t.ad) === q || (q.length >= 2 && (k.startsWith(q) || norm(t.ad).startsWith(q)))
    ).slice(0, 2);

    let html = '';
    if (kisiler.length) html += `<div class="arama-grup-baslik">Geliştiriciler</div>` + kisiler.map(k => aramaSonucOgesi(k)).join('');
    teknolar.forEach(([anahtar, t]) => {
        const bilenler = D.kullanicilar
            .filter(k => k.ad && (k.yetenekler || {})[anahtar] !== undefined)
            .sort((a, b) => b.yetenekler[anahtar] - a.yetenekler[anahtar])
            .slice(0, 8);
        html += `<div class="arama-grup-baslik">${esc(t.ad)} bilen geliştiriciler</div>`;
        html += bilenler.length
            ? bilenler.map(k => aramaSonucOgesi(k, `<span class="arama-seviye">${esc(k.yetenekler[anahtar])}/10</span>`)).join('')
            : `<div class="arama-bos">Henüz ${esc(t.ad)} ekleyen kimse yok.</div>`;
    });
    yamala(kutu, html || `<div class="arama-bos">Sonuç bulunamadı.</div>`);
    kutu.classList.add('acik');
}
$('arama-input').addEventListener('input', aramaYap);
$('arama-input').addEventListener('focus', () => { if ($('arama-input').value.trim()) aramaYap(); });

function profilAc(uid) {
    if (!uid) return;
    tumModallariKapat();
    menuleriKapat();
    $('arama-input').value = '';
    aramaKapat();
    if (uid === D.uid) return git('profilim');
    const kisi = kisiBul(uid);
    if (!kisi) return toast('Kullanıcı bulunamadı.', 'hata');
    git(kullaniciEtiketi(kisi));
}


/* =========================================================
   19. GITHUB ENTEGRASYONU (ücretsiz, herkese açık API)
   ========================================================= */
function githubKullaniciAdi(url) {
    const m = String(url || '').match(/github\.com\/([A-Za-z0-9-]{1,39})(?:[\/?#]|$)/i);
    return m ? m[1] : '';
}

function githubRepolariHTML(kullanici, kendi) {
    const c = D.ghOnbellek[kullanici];
    if (!c) {
        D.ghOnbellek[kullanici] = { durum: 'yukleniyor' };
        setTimeout(() => githubYukle(kullanici), 0);
    }
    if (!c || c.durum === 'yukleniyor') return `<div class="yukleniyor-kutu"><div class="spinner"></div></div>`;
    if (c.durum === 'hata') return `<div class="bos-durum">GitHub repoları alınamadı: ${esc(c.mesaj)}</div>`;
    if (!c.repolar.length) return `<div class="bos-durum">Herkese açık repo bulunamadı.</div>`;

    const ekliLinkler = new Set((D.profil.projeler || []).map(p => p.link));
    return c.repolar.map((r, i) => `<div class="repo-karti">
            <h4><i class="fa-solid fa-book-bookmark" style="color:var(--gri-yazi);"></i> <a href="${esc(guvenliUrl(r.url))}" target="_blank" rel="noopener noreferrer" class="proje-link-btn">${esc(r.ad)}</a></h4>
            <p>${esc(r.aciklama || 'Açıklama yok.')}</p>
            <div class="repo-alt">
                <span>${r.dil ? `<span><i class="fa-solid fa-circle" style="font-size:9px;color:var(--ana-mavi);"></i> ${esc(r.dil)}</span>` : ''}<span><i class="fa-regular fa-star"></i> ${esc(r.yildiz)}</span><span><i class="fa-solid fa-code-fork"></i> ${esc(r.fork)}</span></span>
                ${kendi ? (ekliLinkler.has(r.url)
                    ? '<small style="color:var(--basari);font-weight:700;"><i class="fa-solid fa-check"></i> Projelerinde</small>'
                    : `<button class="btn-metin" data-eylem="gh-ekle" data-kullanici="${esc(kullanici)}" data-index="${i}"><i class="fa-solid fa-plus"></i> Projelerime ekle</button>`) : ''}
            </div>
        </div>`).join('');
}

async function githubYukle(kullanici) {
    const onbellekAnahtari = 'ardlab_gh_' + kullanici;
    try {
        const kayit = JSON.parse(sessionStorage.getItem(onbellekAnahtari) || 'null');
        if (kayit && Date.now() - kayit.zaman < 10 * 60 * 1000) {
            D.ghOnbellek[kullanici] = { durum: 'tamam', repolar: kayit.repolar };
            return ekraniTazele();
        }
        const yanit = await fetch(`https://api.github.com/users/${encodeURIComponent(kullanici)}/repos?sort=updated&per_page=12`);
        if (yanit.status === 404) throw new Error('GitHub kullanıcısı bulunamadı.');
        if (yanit.status === 403) throw new Error('GitHub istek sınırı doldu, birazdan tekrar dene.');
        if (!yanit.ok) throw new Error('HTTP ' + yanit.status);
        const veri = await yanit.json();
        const repolar = veri.filter(r => !r.fork).slice(0, 9).map(r => ({
            ad: r.name, aciklama: r.description || '', dil: r.language || '',
            yildiz: r.stargazers_count || 0, fork: r.forks_count || 0, url: r.html_url
        }));
        sessionStorage.setItem(onbellekAnahtari, JSON.stringify({ zaman: Date.now(), repolar }));
        D.ghOnbellek[kullanici] = { durum: 'tamam', repolar };
    } catch (err) {
        D.ghOnbellek[kullanici] = { durum: 'hata', mesaj: err.message };
    }
    ekraniTazele();
}

async function githubRepoEkle(kullanici, index) {
    const r = ((D.ghOnbellek[kullanici] || {}).repolar || [])[index];
    if (!r) return;
    const simdi = Date.now();
    const proje = {
        id: 'prj_' + simdi, zaman: simdi, tarih: new Date(simdi).toLocaleDateString('tr-TR'),
        baslik: r.ad.slice(0, 80), aciklama: (r.aciklama || 'GitHub reposu.').slice(0, 1500),
        etiketler: r.dil || '', link: guvenliUrl(r.url)
    };
    try {
        await projeleriKaydet([proje, ...(D.profil.projeler || [])]);
        toast(`"${r.ad}" projelerine eklendi.`, 'basari');
        aktifSayfayiCiz();
    } catch (err) {
        toast(hataMetni(err), 'hata');
    }
}


/* =========================================================
   20. ŞİKAYET SİSTEMİ VE YÖNETİM PANELİ
   Yönetici olmak için: Firebase Console > Firestore > "yoneticiler"
   koleksiyonuna, doküman ID'si kendi kullanıcı UID'in olan bir doküman ekle.
   ========================================================= */
const SIKAYET_TIPLERI = { proje: 'Proje', gonderi: 'Gönderi', yorum: 'Yorum', kullanici: 'Kullanıcı', ilan: 'Ekip İlanı', soru: 'Soru', cevap: 'Cevap' };

function sikayetAc(el) {
    const tip = el.dataset.tip;
    D.sikayetHedef = { tip, id: el.dataset.id, uid: el.dataset.uid, proje: el.dataset.proje || (tip === 'proje' ? el.dataset.id : '') };
    $('sikayet-formu').reset();
    const hedefAdi = tip === 'kullanici' ? (kisiBul(el.dataset.uid) || {}).ad
        : (tip === 'proje' || tip === 'gonderi') ? hedefBilgisi(el.dataset.id).baslik
        : tip === 'ilan' ? (D.ilanlar.find(i => i.id === el.dataset.id) || {}).baslik
        : tip === 'soru' ? (D.sorular.find(x => x.id === el.dataset.id) || {}).baslik
        : tip === 'cevap' ? 'bu cevabı' : 'bu yorumu';
    $('sikayet-hedef-metni').textContent = `"${hedefAdi || ''}" (${SIKAYET_TIPLERI[tip]}) neden şikayet ediyorsun? Şikayetin sadece yöneticilere iletilir.`;
    modalAc('modal-sikayet');
}

$('sikayet-formu').addEventListener('submit', async (e) => {
    e.preventDefault();
    const h = D.sikayetHedef;
    if (!h) return;
    const btn = e.submitter || e.target.querySelector('[type=submit]');
    butonYukleniyor(btn, true, 'Gönderiliyor...');
    try {
        // Doküman adı sabit: aynı kişi aynı içeriği iki kez şikayet edemez
        await db.collection('sikayetler').doc(`${h.tip}__${h.id}__${D.uid}`).set({
            hedefTip: h.tip, hedefId: h.id, hedefUid: h.uid || '', projeAnahtar: h.proje || '',
            sebep: $('sikayet-sebep').value, aciklama: $('sikayet-aciklama').value.trim().slice(0, 500),
            gonderen: D.uid, zaman: Date.now(), durum: 'acik'
        });
        modalKapat('modal-sikayet');
        toast('Şikayetin yöneticilere iletildi. Teşekkürler!', 'basari');
    } catch (err) {
        formHata('sikayet-hata', err.code === 'permission-denied' ? 'Bu içeriği daha önce şikayet ettin.' : hataMetni(err));
    } finally {
        butonYukleniyor(btn, false);
    }
});

function sikayetHedefOzeti(s) {
    if (s.hedefTip === 'proje') {
        const { sahip, proje } = projeBul(s.hedefId);
        return proje ? `<b>${esc(proje.baslik)}</b><small>Sahibi: ${esc(sahip.ad)} · ${esc(String(proje.aciklama || '').slice(0, 120))}</small>` : '<i>(Proje silinmiş)</i>';
    }
    if (s.hedefTip === 'ilan') {
        const i = D.ilanlar.find(x => x.id === s.hedefId);
        return i ? `<b>${esc(i.baslik)}</b><small>İlan sahibi: ${esc((kisiBul(i.sahipUid) || {}).ad || '?')}</small>` : '<i>(İlan silinmiş)</i>';
    }
    if (s.hedefTip === 'soru') {
        const q = D.sorular.find(x => x.id === s.hedefId);
        return q ? `<b>${esc(q.baslik)}</b><small>${esc(kisaMetin(markdownDuz(q.metin), 160))}</small>` : '<i>(Soru silinmiş)</i>';
    }
    if (s.hedefTip === 'cevap') {
        const c = D.cevaplar.find(x => x.id === s.hedefId);
        return c ? `"${esc(kisaMetin(markdownDuz(c.metin), 200))}"<small>Yazan: ${esc((kisiBul(c.yazarUid) || {}).ad || '?')}</small>` : '<i>(Cevap silinmiş)</i>';
    }
    if (s.hedefTip === 'gonderi') {
        const { gonderi, yazar } = gonderiBul(s.hedefId);
        return gonderi ? `"${esc(kisaMetin(gonderi.metin || '(sadece görsel)', 200))}"<small>Yazan: ${esc(yazar.ad)}${gonderi.gorselVar ? ' · görsel içeriyor' : ''}</small>` : '<i>(Gönderi silinmiş)</i>';
    }
    if (s.hedefTip === 'yorum') {
        const y = D.yorumlar.find(x => x.id === s.hedefId);
        return y ? `"${esc(y.metin)}"<small>Yazan: ${esc((kisiBul(y.yazarUid) || {}).ad || 'Bilinmiyor')}</small>` : '<i>(Yorum silinmiş)</i>';
    }
    const k = kisiBul(s.hedefId);
    return k ? `<b>${esc(k.ad)}</b> <small>${esc(kullaniciEtiketi(k))}</small>` : '<i>(Kullanıcı silinmiş)</i>';
}

// Şikayet / engelli / iletişim listelerini üretir (eski panel ve yeni konsol ortak kullanır)
function yonetimListeHTML(sekme) {
    let html = '';
    const acik = D.sikayetler.filter(s => s.durum === 'acik');
    const kapali = D.sikayetler.filter(s => s.durum !== 'acik');
    if (sekme === 'iletisim') {
        html = iletisimMesajlariHTML();
    } else if (sekme === 'engelli') {
        html = D.engelliler.length ? D.engelliler.map(e => {
            const k = kisiBul(e.uid);
            return `<div class="sikayet-karti">
                <div class="sikayet-ust">${k ? avatarHTML(k) : ''} <b>${esc(k ? k.ad : 'Silinmiş kullanıcı')}</b> <span class="kullanici-etiketi" style="margin:0;">${esc(k ? kullaniciEtiketi(k) : e.uid)}</span><small>${esc(gecenZaman(e.zaman))}</small></div>
                ${e.sebep ? `<div class="sikayet-aciklama">Sebep: ${esc(e.sebep)}</div>` : ''}
                <div class="sikayet-butonlar">
                    ${k ? `<button class="btn-ikincil btn-kucuk" data-eylem="profil-ac" data-uid="${esc(e.uid)}"><i class="fa-solid fa-eye"></i> Profili Gör</button>` : ''}
                    <button class="btn-ikincil btn-kucuk" data-eylem="yonetim-engel-kaldir" data-uid="${esc(e.uid)}"><i class="fa-solid fa-unlock"></i> Engeli Kaldır</button>
                </div>
            </div>`;
        }).join('') : `<div class="bos-durum">Engellenmiş kullanıcı yok.</div>`;
    } else {
        const liste = sekme === 'acik' ? acik : kapali.slice(0, 50);
        html = liste.length ? liste.map(s => {
            const gonderen = kisiBul(s.gonderen);
            const hedefKisi = s.hedefUid && kisiBul(s.hedefUid);
            const sonucMetni = { silindi: 'İçerik silindi', yoksayildi: 'Yoksayıldı', engellendi: 'Kullanıcı engellendi' }[s.sonuc] || 'Kapatıldı';
            return `<div class="sikayet-karti ${s.durum === 'acik' ? '' : 'kapali'}">
                <div class="sikayet-ust"><span class="sikayet-tip">${esc(SIKAYET_TIPLERI[s.hedefTip] || s.hedefTip)}</span> <b>${esc(s.sebep)}</b><small>${esc(gecenZaman(s.zaman))}</small></div>
                <div class="sikayet-hedef">${sikayetHedefOzeti(s)}</div>
                ${s.aciklama ? `<div class="sikayet-aciklama">"${esc(s.aciklama)}"</div>` : ''}
                <div class="sikayet-alt">
                    <span>Şikayet eden: ${gonderen ? `<a data-eylem="profil-ac" data-uid="${esc(gonderen.uid)}">${esc(gonderen.ad)}</a>` : 'Silinmiş kullanıcı'}${s.durum !== 'acik' ? ` · <b style="color:var(--basari);">${esc(sonucMetni)}</b>` : ''}</span>
                    ${s.durum === 'acik' ? `<div class="sikayet-butonlar">
                        <button class="btn-ikincil btn-kucuk" data-eylem="yonetim-incele" data-id="${esc(s.id)}"><i class="fa-solid fa-eye"></i> İncele</button>
                        ${s.hedefTip !== 'kullanici' ? `<button class="btn-ikincil btn-kucuk tehlike" data-eylem="yonetim-icerik-sil" data-id="${esc(s.id)}"><i class="fa-solid fa-trash"></i> İçeriği Sil</button>` : ''}
                        ${hedefKisi && hedefKisi.uid !== D.uid && !engelliMi(hedefKisi.uid) ? `<button class="btn-ikincil btn-kucuk tehlike" data-eylem="yonetim-engelle" data-uid="${esc(hedefKisi.uid)}" data-sikayet="${esc(s.id)}"><i class="fa-solid fa-ban"></i> Kullanıcıyı Engelle</button>` : ''}
                        <button class="btn-ikincil btn-kucuk" data-eylem="yonetim-yoksay" data-id="${esc(s.id)}"><i class="fa-solid fa-check"></i> Yoksay</button>
                    </div>` : ''}
                </div>
            </div>`;
        }).join('') : `<div class="bos-durum">${sekme === 'acik' ? '🎉 Bekleyen şikayet yok.' : 'Kapatılmış şikayet yok.'}</div>`;
    }
    return html;
}

function yonetimCiz() {
    // Yöneticiler artık tam ekran yönetim konsolunu kullanır
    if (D.yonetici && typeof konsolAc === 'function') return konsolAc();
    if (!D.yonetici) return yamala($('yonetim-liste'), `<div class="bos-durum">Bu sayfaya erişim yetkin yok.</div>`);
    document.querySelectorAll('#view-yonetim .sekme-btn').forEach(b => b.classList.toggle('aktif', b.dataset.sekme === D.yonetimSekme));

    const acik = D.sikayetler.filter(s => s.durum === 'acik');
    const kapali = D.sikayetler.filter(s => s.durum !== 'acik');
    yamala($('yonetim-istatistik'), [
        ['fa-flag', acik.length, 'Açık şikayet'], ['fa-circle-check', kapali.length, 'Kapatılan'],
        ['fa-ban', D.engelliler.length, 'Engelli kullanıcı'], ['fa-users', D.kullanicilar.length, 'Toplam kullanıcı'],
        ['fa-envelope', (D.iletisim || []).filter(m => m.durum === 'yeni').length, 'Yeni iletişim mesajı']
    ].map(([i, s, a]) => `<div class="istatistik-karti"><i class="fa-solid ${i}"></i><div><strong>${s}</strong><span>${a}</span></div></div>`).join(''));

    const yeniMesaj = (D.iletisim || []).filter(m => m.durum === 'yeni').length;
    const sekmeSayac = $('iletisim-sekme-sayac');
    if (sekmeSayac) { sekmeSayac.hidden = !yeniMesaj; sekmeSayac.textContent = yeniMesaj; }

    const html = yonetimListeHTML(D.yonetimSekme);
    yamala($('yonetim-liste'), html);
}

// Aynı içeriğe ait tüm açık şikayetleri kapatır
async function sikayetleriKapat(s, sonuc) {
    const toplu = db.batch();
    D.sikayetler.filter(x => x.durum === 'acik' && x.hedefTip === s.hedefTip && x.hedefId === s.hedefId)
        .forEach(x => toplu.update(db.collection('sikayetler').doc(x.id), { durum: 'kapali', sonuc, kapatan: D.uid, kapanmaZamani: Date.now() }));
    await toplu.commit();
}

function yonetimIncele(id) {
    const s = D.sikayetler.find(x => x.id === id);
    if (!s) return;
    if (s.hedefTip === 'kullanici') return profilAc(s.hedefId);
    if (s.hedefTip === 'ilan') { D.ekipSekme = 'tum'; return git('ekip'); }
    if (s.hedefTip === 'soru') return git('soru/' + s.hedefId);
    if (s.hedefTip === 'cevap') return git('soru/' + s.projeAnahtar);
    const anahtar = (s.hedefTip === 'proje' || s.hedefTip === 'gonderi') ? s.hedefId : s.projeAnahtar;
    if (anahtar && hedefBilgisi(anahtar).var) projeDetayAc(anahtar);
    else toast('İçerik artık mevcut değil.', 'bilgi');
}

async function yoneticiProjeKaldir(anahtar, onaySor = true) {
    const { sahip, proje } = projeBul(anahtar);
    if (!proje) return toast('Proje zaten silinmiş.', 'bilgi');
    if (onaySor && !await onayIste(`"${proje.baslik}" projesini yönetici olarak kaldırmak istiyor musun?`, 'Evet, kaldır')) return false;
    await db.collection('kullanicilar').doc(sahip.uid).update({ projeler: (sahip.projeler || []).filter(p => p.id !== proje.id) });
    projeBagliVerileriSil(anahtar);
    bildirimGonder(sahip.uid, 'kaldirildi', { projeAnahtar: anahtar, projeBaslik: String(proje.baslik).slice(0, 80) });
    if (D.acikProje === anahtar) modalKapat('modal-proje-detay');
    toast('Proje kaldırıldı.', 'basari');
    return true;
}

async function yonetimIcerikSil(id) {
    const s = D.sikayetler.find(x => x.id === id);
    if (!s) return;
    if (!await onayIste('Şikayet edilen içerik kalıcı olarak silinecek. Emin misin?')) return;
    try {
        if (s.hedefTip === 'proje') await yoneticiProjeKaldir(s.hedefId, false);
        else if (s.hedefTip === 'gonderi') { const { gonderi } = gonderiBul(s.hedefId); if (gonderi) await gonderiVerileriniSil(gonderi); }
        else if (s.hedefTip === 'yorum') await db.collection('yorumlar').doc(s.hedefId).delete();
        else if (s.hedefTip === 'ilan') await db.collection('ilanlar').doc(s.hedefId).delete();
        else if (s.hedefTip === 'soru') await soruSil(s.hedefId, false);
        else if (s.hedefTip === 'cevap') await db.collection('cevaplar').doc(s.hedefId).delete();
        await sikayetleriKapat(s, 'silindi');
        toast('İçerik silindi ve şikayet kapatıldı.', 'basari');
    } catch (err) {
        toast('İşlem yapılamadı: ' + hataMetni(err), 'hata');
    }
}

async function yonetimEngelle(uid, sikayetId) {
    if (!uid || uid === D.uid) return toast('Kendini engelleyemezsin.', 'hata');
    const kisi = kisiBul(uid);
    const s = sikayetId ? D.sikayetler.find(x => x.id === sikayetId) : null;
    if (!await onayIste(`${kisi ? kisi.ad : 'Bu kullanıcı'} engellensin mi? Engellenen kullanıcı siteye giriş yapamaz.`, 'Evet, engelle')) return;
    try {
        await db.collection('engelliler').doc(uid).set({ zaman: Date.now(), sebep: s ? s.sebep : 'Topluluk kurallarının ihlali', yonetici: D.uid });
        if (s) await sikayetleriKapat(s, 'engellendi');
        toast('Kullanıcı engellendi.', 'basari');
    } catch (err) {
        toast('Engellenemedi: ' + hataMetni(err), 'hata');
    }
}

async function yonetimEngelKaldir(uid) {
    if (!await onayIste('Bu kullanıcının engeli kaldırılsın mı?', 'Evet, kaldır')) return;
    try {
        await db.collection('engelliler').doc(uid).delete();
        toast('Engel kaldırıldı.', 'basari');
    } catch (err) {
        toast(hataMetni(err), 'hata');
    }
}

async function yonetimYoksay(id) {
    const s = D.sikayetler.find(x => x.id === id);
    if (!s) return;
    try {
        await sikayetleriKapat(s, 'yoksayildi');
        toast('Şikayet kapatıldı.', 'basari');
    } catch (err) {
        toast(hataMetni(err), 'hata');
    }
}


/* =========================================================
   21. HESAP SİLME
   ========================================================= */
function hesapSilAc() {
    menuleriKapat();
    $('hesap-sil-formu').reset();
    const sifreli = sifreliHesap(auth.currentUser);
    $('hesap-sil-sifre-grup').hidden = !sifreli;
    $('hesap-sil-sosyal-not').hidden = sifreli;
    modalAc('modal-hesap-sil');
}

// Kullanıcıya ait tüm verileri 450'lik paketler halinde siler
async function kullaniciVerileriniSil(uid) {
    const refler = new Map();
    const topla = async (sorgu) => { (await sorgu.get()).docs.forEach(d => refler.set(d.ref.path, d.ref)); };
    await Promise.all([
        topla(db.collection('begeniler').where('uid', '==', uid)),
        topla(db.collection('begeniler').where('sahipUid', '==', uid)),
        topla(db.collection('yorumlar').where('yazarUid', '==', uid)),
        topla(db.collection('yorumlar').where('sahipUid', '==', uid)),
        topla(db.collection('mesajlar').where('katilimcilar', 'array-contains', uid)),
        topla(db.collection('bildirimler').where('alici', '==', uid)),
        topla(db.collection('gorseller').where('sahipUid', '==', uid)),
        topla(db.collection('gonderiler').where('yazarUid', '==', uid)),
        topla(db.collection('ilanlar').where('sahipUid', '==', uid)),
        topla(db.collection('basvurular').where('basvuranUid', '==', uid)),
        topla(db.collection('basvurular').where('ilanSahibi', '==', uid)),
        topla(db.collection('sorular').where('yazarUid', '==', uid)),
        topla(db.collection('cevaplar').where('yazarUid', '==', uid)),
        topla(db.collection('cevaplar').where('soruSahibi', '==', uid)),
        topla(db.collection('oylar').where('uid', '==', uid)),
        topla(db.collection('oylar').where('hedefSahip', '==', uid))
    ]);
    const liste = [...refler.values()];
    for (let i = 0; i < liste.length; i += 450) {
        const toplu = db.batch();
        liste.slice(i, i + 450).forEach(r => toplu.delete(r));
        await toplu.commit();
    }
    await db.collection('kullanicilar').doc(uid).delete();
}

$('hesap-sil-formu').addEventListener('submit', async (e) => {
    e.preventDefault();
    formHata('hesap-sil-hata', '');
    if (norm($('hesap-sil-onay').value) !== 'sil') return formHata('hesap-sil-hata', 'Onaylamak için kutuya SİL yazmalısın.');
    const k = auth.currentUser;
    if (!k) return;
    const btn = $('hesap-sil-btn');
    butonYukleniyor(btn, true, 'Siliniyor...');
    try {
        // 1) Güvenlik için yeniden kimlik doğrulama
        const saglayici = (k.providerData[0] || {}).providerId;
        if (saglayici === 'password') {
            const sifre = $('hesap-sil-sifre').value;
            if (!sifre) throw { code: 'auth/missing-password' };
            await k.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(k.email, sifre));
        } else if (saglayici === 'google.com' || saglayici === 'github.com') {
            await k.reauthenticateWithPopup(saglayici === 'google.com' ? saglayiciOlustur('google') : saglayiciOlustur('github'));
        }
        // 2) Verileri sil  3) Hesabı sil
        dinleyicileriDurdur();
        await kullaniciVerileriniSil(k.uid);
        await k.delete();
        modalKapat('modal-hesap-sil', true);
        history.replaceState(null, '', location.pathname + location.search);
        toast('Hesabın ve tüm verilerin silindi. Hoşça kal!', 'basari', 6000);
    } catch (err) {
        formHata('hesap-sil-hata', hataMetni(err));
        if (auth.currentUser && !D.dinleyiciler.length && D.profil) dinleyicileriBaslat();
    } finally {
        butonYukleniyor(btn, false);
    }
});


/* =========================================================
   22. TIKLAMA YÖNETİMİ VE BAŞLATMA
   HTML'deki her tıklanabilir öğe data-eylem="..." ile buraya bağlanır.
   ========================================================= */
const EYLEMLER = {
    'modal-ac': (el) => modalAc(el.dataset.modal),
    'modal-kapat': (el) => modalKapat(el.closest('.modal-arkaplan').id),
    'modal-degistir': (el) => { modalKapat(el.closest('.modal-arkaplan').id); modalAc(el.dataset.modal); },
    'tema-degistir': () => temaUygula(document.documentElement.getAttribute('data-tema') === 'koyu' ? 'acik' : 'koyu'),
    'google-giris': () => sosyalGiris('google'),
    'github-giris': () => sosyalGiris('github'),
    'cikis': () => { menuleriKapat(); cikisYap(); },
    'dogrulama-kontrol': (el) => dogrulamaKontrol(el),
    'dogrulama-tekrar': () => dogrulamaTekrarGonder(),
    'hesap-sil-ac': () => hesapSilAc(),

    'git': (el) => { menuleriKapat(); git(el.dataset.hedef); },
    'profil-ac': (el) => profilAc(el.dataset.uid),
    'profil-menu-ac': () => { $('bildirim-kapsayici').classList.remove('acik'); $('profil-menu-kapsayici').classList.toggle('acik'); },
    'bildirim-ac': () => { $('profil-menu-kapsayici').classList.remove('acik'); $('bildirim-kapsayici').classList.toggle('acik'); },
    'profil-duzenle': () => { menuleriKapat(); kurulumAc('duzenle'); },
    'profil-link-kopyala': (el) => { menuleriKapat(); profilLinkiKopyala(el.dataset.uid); },
    'kisi-listesi': (el) => { D.kisiListesi = { uid: el.dataset.uid, tur: el.dataset.tur }; modalAc('modal-kisi-listesi'); kisiListesiCiz(); },

    'kesfet-sekme': (el) => { D.kesfetSekme = el.dataset.sekme; kesfetCiz(); },
    'proje-filtre': (el) => { D.projeFiltresi = el.dataset.tekno; projelerimCiz(); },

    'yetenek-ekle': (el) => {
        const k = el.dataset.tekno;
        if ((D.profil.yetenekler || {})[k] !== undefined) return;
        modalKapat('modal-yetenek');
        yetenekleriKaydet({ ...(D.profil.yetenekler || {}), [k]: 1 }, { tekno: k, seviye: 1, yeni: true });
        toast(`${TEKNOLOJILER[k].ad} eklendi. Seviyeni noktalara tıklayarak ayarla.`, 'basari');
    },
    'yetenek-sil': (el) => { const y = { ...(D.profil.yetenekler || {}) }; delete y[el.dataset.tekno]; yetenekleriKaydet(y); },
    'seviye': (el) => yetenekleriKaydet({ ...(D.profil.yetenekler || {}), [el.dataset.tekno]: Number(el.dataset.seviye) }, { tekno: el.dataset.tekno, seviye: Number(el.dataset.seviye) }),

    'proje-ekle-ac': () => projeModalAc(null),
    'proje-duzenle': (el) => projeModalAc(el.dataset.id),
    'detaydan-duzenle': (el) => { modalKapat('modal-proje-detay'); projeModalAc(el.dataset.id); },
    'proje-sil': (el) => projeSil(el.dataset.id),
    'proje-gorsel-kaldir': () => { D.projeGorsel = ''; projeGorselOnizle(); },
    'proje-detay': (el) => projeDetayAc(el.dataset.anahtar),
    'demo-ac': (el) => { D.sonrakiDetaySekme = 'demo'; projeDetayAc(el.dataset.anahtar); },
    'proje-link-kopyala': (el) => panoyaKopyala(projeLinki(el.dataset.anahtar), 'Proje linki kopyalandı! İstediğin yerde paylaşabilirsin.'),
    'link-kopyala': (el) => panoyaKopyala(detayLinki(el.dataset.anahtar), 'Link kopyalandı! İstediğin yerde paylaşabilirsin.'),

    // Ana Sayfa akışı
    'akis-sekme': (el) => { D.akisSekme = el.dataset.sekme; D.akisLimit = 30; if (D.akisEtiket) git('anasayfa'); else akisCiz(); },
    'akis-daha': () => { D.akisLimit += 30; akisCiz(); },
    'etiket-ac': (el) => { tumModallariKapat(); git('etiket/' + el.dataset.etiket); },
    'gonderi-sil': (el) => gonderiSil(el.dataset.id),
    'gonderi-gorsel-kaldir': () => { D.gonderiGorsel = ''; gonderiGorselOnizle(); },
    'populer-tekno': (el) => { $('kesfet-tekno').value = el.dataset.tekno; D.kesfetSekme = 'gelistiriciler'; git('kesfet'); },
    'tamam-git': (el) => {
        const hedef = el.dataset.hedef;
        if (hedef === 'eposta') dogrulamaTekrarGonder();
        else if (hedef === 'yetenek') modalAc('modal-yetenek');
        else if (hedef === 'proje') projeModalAc(null);
        else kurulumAc('duzenle');
    },
    'begen': (el) => begeniDegistir(el.dataset.anahtar),
    'kaydet': (el) => kaydetDegistir(el.dataset.anahtar),
    'kaydedilenleri-temizle': () => kaydedilenleriTemizle(),
    'yorum-sil': (el) => yorumSil(el.dataset.id),
    'takip': (el) => takipDegistir(el.dataset.uid),
    'gh-ekle': (el) => githubRepoEkle(el.dataset.kullanici, Number(el.dataset.index)),

    'mesaj-at': (el) => git('mesajlar/' + el.dataset.uid),
    'sohbet-sil-ac': (el) => sohbetSilAc(el.dataset.uid),
    'sohbet-sil': (el) => sohbetSil(el.dataset.tur, el),
    'sohbet-ac': (el) => git('mesajlar/' + el.dataset.uid),

    'bildirim-tikla': (el) => bildirimTikla(el.dataset.id),
    'bildirimleri-okundu': () => bildirimleriOkunduYap(),
    'bildirim-sil': (el) => bildirimSil(el.dataset.id),

    'sikayet': (el) => sikayetAc(el),
    'yonetim-sekme': (el) => { D.yonetimSekme = el.dataset.sekme; yonetimCiz(); },
    'yonetim-incele': (el) => yonetimIncele(el.dataset.id),
    'yonetim-icerik-sil': (el) => yonetimIcerikSil(el.dataset.id),
    'yonetim-yoksay': (el) => yonetimYoksay(el.dataset.id),
    'yonetim-engelle': (el) => yonetimEngelle(el.dataset.uid, el.dataset.sikayet),
    'yonetim-engel-kaldir': (el) => yonetimEngelKaldir(el.dataset.uid),
    'yonetim-proje-kaldir': async (el) => { try { await yoneticiProjeKaldir(el.dataset.anahtar); } catch (err) { toast(hataMetni(err), 'hata'); } }
};

document.addEventListener('click', (e) => {
    document.querySelectorAll('.acilir-kapsayici.acik').forEach(k => { if (!k.contains(e.target)) k.classList.remove('acik'); });
    if (!$('arama-kapsayici').contains(e.target)) aramaKapat();
    if (e.target.classList.contains('modal-arkaplan')) return modalKapat(e.target.id);

    const el = e.target.closest('[data-eylem]');
    if (!el) return;
    const link = e.target.closest('a[href]');
    if (link && link !== el && el.contains(link)) return;

    const eylem = EYLEMLER[el.dataset.eylem];
    if (eylem) {
        e.preventDefault();
        eylem(el, e);
    }
});

document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    menuleriKapat();
    aramaKapat();
    const acik = [...document.querySelectorAll('.modal-arkaplan.aktif')].pop();
    if (acik) modalKapat(acik.id);
});

['kesfet-tekno', 'kesfet-siralama', 'kesfet-takip'].forEach(id => $(id).addEventListener('change', kesfetCiz));
$('kesfet-tekno').innerHTML = '<option value="">Tüm teknolojiler</option>' +
    Object.entries(TEKNOLOJILER).sort((a, b) => a[1].ad.localeCompare(b[1].ad, 'tr'))
        .map(([k, t]) => `<option value="${esc(k)}">${esc(t.ad)}</option>`).join('');

temaUygula(document.documentElement.getAttribute('data-tema') || 'acik');
ozellikleriBaslat();
