/* =========================================================
   ArdLab YÖNETİM KONSOLU
   Sadece yöneticilere açılan, sitenin geri kalanından ayrı, tam ekran panel.
   - "admin" kullanıcı adıyla giriş yapan hesap doğrudan buraya açılır.
   - Profili olan yöneticiler menüdeki "Yönetim Paneli" ile girer, "Siteye Dön" ile çıkar.
   Bölümler: Genel Bakış, Kullanıcılar, Projeler, Gönderiler, Soru-Cevap,
   Ekip İlanları, Şikayetler, İletişim, Engellenenler.
   Tüm silme / engelleme işlemleri Firestore güvenlik kurallarındaki
   yonetici() yetkisiyle yapılır (ücretsiz Spark planı).
   ========================================================= */
const KONSOL_BOLUMLER = [
    ['genel', 'fa-gauge-high', 'Genel Bakış', 'Sitenin anlık durumu'],
    ['kullanicilar', 'fa-users', 'Kullanıcılar', 'Kayıtlı tüm kullanıcılar'],
    ['projeler', 'fa-laptop-code', 'Projeler', 'Kullanıcıların paylaştığı projeler'],
    ['gonderiler', 'fa-pen-to-square', 'Gönderiler', 'Ana sayfa akışındaki paylaşımlar'],
    ['sorular', 'fa-circle-question', 'Soru-Cevap', 'Sorular ve cevaplar'],
    ['ilanlar', 'fa-people-group', 'Ekip İlanları', 'Ekip Bul ilanları'],
    ['sikayetler', 'fa-flag', 'Şikayetler', 'Kullanıcıların bildirdiği içerikler'],
    ['iletisim', 'fa-envelope', 'İletişim', 'Bize Ulaşın formundan gelen mesajlar'],
    ['engelliler', 'fa-ban', 'Engellenenler', 'Siteye girişi engellenen kullanıcılar']
];
const K = { bolum: 'genel', arama: '', sikayetSekme: 'acik', cekmece: null, sonCizilen: null };

/* ---------- Yardımcılar ---------- */
function kZaman(v) {
    if (!v) return 0;
    if (typeof v === 'number') return v;
    if (typeof v.toMillis === 'function') return v.toMillis();
    if (v.seconds) return v.seconds * 1000;
    return Number(v) || 0;
}
function kTarih(ms) { return ms ? new Date(ms).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'; }
function kAra(...parcalar) {
    if (!K.arama) return true;
    return norm(parcalar.filter(Boolean).join(' ')).includes(norm(K.arama));
}
function kKisi(uid) { return kisiBul(uid) || { ad: 'Silinmiş kullanıcı', uid }; }
function kKisiHucre(kisi) {
    return `<div class="k-kisi">${avatarHTML(kisi)}<div><b>${esc(kisi.ad)}</b>${dogruTik(kisi)}<small>${esc(kullaniciEtiketi(kisi))}</small></div></div>`;
}
function kTablo(basliklar, satirlar, bosMetin) {
    if (!satirlar.length) return `<div class="k-bos"><i class="fa-regular fa-folder-open"></i><p>${esc(K.arama ? `"${K.arama}" için sonuç yok.` : bosMetin)}</p></div>`;
    return `<div class="k-tablo-kap"><table class="k-tablo">
        <thead><tr>${basliklar.map(b => `<th>${b}</th>`).join('')}</tr></thead>
        <tbody>${satirlar.map((s, i) => s.replace('<tr', `<tr style="--i:${Math.min(i, 14)}"`)).join('')}</tbody></table></div>
        <div class="k-tablo-alt">${satirlar.length} kayıt</div>`;
}
function kIslem(ikon, metin, eylem, veri = {}, tehlike = false) {
    const attr = Object.entries(veri).map(([a, v]) => ` data-${a}="${esc(v)}"`).join('');
    return `<button class="k-btn${tehlike ? ' tehlike' : ''}" data-eylem="${eylem}"${attr} title="${esc(metin)}"><i class="fa-solid ${ikon}"></i><span>${esc(metin)}</span></button>`;
}
function kCip(metin, tur = '') { return `<span class="k-cip ${tur}">${metin}</span>`; }
function kYeniBuHafta(liste, alan) {
    const sinir = Date.now() - 7 * 864e5;
    return liste.filter(x => kZaman(alan(x)) >= sinir).length;
}

/* ---------- Aç / kapat ---------- */
function konsolAc(bolum) {
    if (!D.yonetici) return;
    if (bolum) K.bolum = bolum;
    D.konsolAcik = true;
    tumModallariKapat && tumModallariKapat();
    ekranGoster('yonetim');
    if (location.hash !== '#yonetim') history.replaceState(null, '', '#yonetim');
    konsolCiz();
}
function konsolKapat() {
    D.konsolAcik = false;
    K.sonCizilen = null;
    K.cekmece = null;
    ekranGoster('uygulama');
    git('anasayfa');
}

/* ---------- Ana çizim ---------- */
function konsolCiz() {
    if (!D.konsolAcik) return;
    const acikSikayet = (D.sikayetler || []).filter(s => s.durum === 'acik').length;
    const yeniMesaj = (D.iletisim || []).filter(m => m.durum === 'yeni').length;
    const sayaclar = {
        kullanicilar: D.kullanicilar.length, projeler: tumProjeler().length, gonderiler: (D.gonderiler || []).length,
        sorular: (D.sorular || []).length, ilanlar: (D.ilanlar || []).length, sikayetler: acikSikayet,
        iletisim: yeniMesaj, engelliler: (D.engelliler || []).length
    };
    const uyari = { sikayetler: acikSikayet > 0, iletisim: yeniMesaj > 0 };

    yamala($('konsol-menu'), KONSOL_BOLUMLER.map(([id, ikon, ad]) => `
        <button class="konsol-menu-ogesi${K.bolum === id ? ' aktif' : ''}" data-eylem="k-bolum" data-bolum="${id}">
            <i class="fa-solid ${ikon}"></i><span>${ad}</span>
            ${sayaclar[id] !== undefined ? `<b class="${uyari[id] ? 'uyari' : ''}">${sayaclar[id]}</b>` : ''}
        </button>`).join(''));

    const k = auth.currentUser;
    yamala($('konsol-yan-alt'), `
        <div class="konsol-hesap"><div class="konsol-hesap-ikon"><i class="fa-solid fa-user-shield"></i></div>
            <div><b>${esc(D.yoneticiHesabi ? 'admin' : (D.profil.ad || 'Yönetici'))}</b><small>${esc(D.yoneticiHesabi ? 'Sistem yöneticisi' : (k && k.email) || 'Yönetici')}</small></div></div>
        ${D.yoneticiHesabi ? '' : `<button class="konsol-alt-btn" data-eylem="k-siteye-don"><i class="fa-solid fa-arrow-left"></i> Siteye Dön</button>`}
        <button class="konsol-alt-btn" data-eylem="cikis"><i class="fa-solid fa-right-from-bracket"></i> Çıkış Yap</button>`);

    const bolum = KONSOL_BOLUMLER.find(b => b[0] === K.bolum) || KONSOL_BOLUMLER[0];
    $('konsol-baslik').textContent = bolum[2];
    $('konsol-alt-baslik').textContent = bolum[3];
    $('konsol-arama-kutu').hidden = ['genel'].includes(K.bolum);

    const cizici = {
        genel: kGenelHTML, kullanicilar: kKullanicilarHTML, projeler: kProjelerHTML, gonderiler: kGonderilerHTML,
        sorular: kSorularHTML, ilanlar: kIlanlarHTML, sikayetler: kSikayetlerHTML,
        iletisim: () => `<div class="k-kart-liste">${yonetimListeHTML('iletisim')}</div>`,
        engelliler: () => `<div class="k-kart-liste">${yonetimListeHTML('engelli')}</div>`
    }[K.bolum] || kGenelHTML;
    yamala($('konsol-icerik'), cizici());
    kCekmeceCiz();
    // Giriş animasyonu sadece bölüm değişince (canlı güncellemelerde tekrar oynamaz)
    if (K.sonCizilen !== K.bolum) { K.sonCizilen = K.bolum; kGirisAnimasyonu(); }
}

function kGirisAnimasyonu() {
    const ic = $('konsol-icerik');
    ic.classList.remove('k-giris');
    void ic.offsetWidth;                       // animasyonu baştan başlat
    ic.classList.add('k-giris');
    clearTimeout(kGirisAnimasyonu.z);
    kGirisAnimasyonu.z = setTimeout(() => ic.classList.remove('k-giris'), 1400);
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Sayılar 0'dan yukarı sayarak gelsin
    ic.querySelectorAll('.k-kpi strong').forEach(el => {
        const hedef = Number(el.textContent) || 0;
        if (hedef < 2) return;
        const sure = 700, bas = Date.now();
        const adim = () => {
            const t = Math.min(1, (Date.now() - bas) / sure);
            el.textContent = Math.round(hedef * (1 - Math.pow(1 - t, 3)));
            if (t < 1) setTimeout(adim, 16);
        };
        el.textContent = '0';
        adim();
    });
}

/* ---------- Genel Bakış ---------- */
function kGenelHTML() {
    const projeler = tumProjeler();
    const sorular = D.sorular || [];
    const cozulen = sorular.filter(s => s.kabulCevapId).length;
    const acikIlan = (D.ilanlar || []).filter(i => i.durum !== 'kapali').length;
    const acikSikayet = (D.sikayetler || []).filter(s => s.durum === 'acik').length;
    const yeniMesaj = (D.iletisim || []).filter(m => m.durum === 'yeni').length;
    const kartlar = [
        ['fa-users', 'mavi', D.kullanicilar.length, 'Kullanıcı', `+${kYeniBuHafta(D.kullanicilar, k => k.olusturulma)} bu hafta`, 'kullanicilar'],
        ['fa-laptop-code', 'mor', projeler.length, 'Proje', `+${kYeniBuHafta(projeler, x => projeZamani(x.proje))} bu hafta`, 'projeler'],
        ['fa-pen-to-square', 'yesil', (D.gonderiler || []).length, 'Gönderi', `+${kYeniBuHafta(D.gonderiler || [], g => g.zaman)} bu hafta`, 'gonderiler'],
        ['fa-circle-question', 'turuncu', sorular.length, 'Soru', `%${sorular.length ? Math.round(cozulen / sorular.length * 100) : 0} çözüldü · ${(D.cevaplar || []).length} cevap`, 'sorular'],
        ['fa-people-group', 'camgobegi', (D.ilanlar || []).length, 'Ekip İlanı', `${acikIlan} açık ilan`, 'ilanlar'],
        ['fa-flag', acikSikayet ? 'kirmizi' : 'gri', acikSikayet, 'Açık Şikayet', `${(D.sikayetler || []).length} toplam`, 'sikayetler'],
        ['fa-envelope', yeniMesaj ? 'kirmizi' : 'gri', yeniMesaj, 'Yeni Mesaj', `${(D.iletisim || []).length} toplam`, 'iletisim'],
        ['fa-ban', 'gri', (D.engelliler || []).length, 'Engelli Kullanıcı', 'Giriş yapamaz', 'engelliler']
    ];

    // Son 14 günün aktivitesi (yeni kullanıcı, proje, gönderi, soru+cevap)
    const gunler = [];
    const bugun = new Date(); bugun.setHours(0, 0, 0, 0);
    for (let i = 13; i >= 0; i--) gunler.push(bugun.getTime() - i * 864e5);
    const gunIndeksi = (ms) => { if (!ms) return -1; const d = new Date(ms); d.setHours(0, 0, 0, 0); return gunler.indexOf(d.getTime()); };
    const seriler = [
        ['Kullanıcı', 'mavi', D.kullanicilar.map(k => kZaman(k.olusturulma))],
        ['Proje', 'mor', projeler.map(x => projeZamani(x.proje))],
        ['Gönderi', 'yesil', (D.gonderiler || []).map(g => g.zaman)],
        ['Soru-Cevap', 'turuncu', [...sorular.map(s => s.zaman), ...(D.cevaplar || []).map(c => c.zaman)]]
    ].map(([ad, renk, zamanlar]) => {
        const sayi = new Array(14).fill(0);
        zamanlar.forEach(z => { const i = gunIndeksi(kZaman(z)); if (i >= 0) sayi[i]++; });
        return { ad, renk, sayi };
    });
    const toplamlar = gunler.map((_, i) => seriler.reduce((t, s) => t + s.sayi[i], 0));
    const enCok = Math.max(1, ...toplamlar);
    const grafik = `<div class="k-grafik">${gunler.map((g, i) => `
        <div class="k-sutun" style="--i:${i}" title="${esc(new Date(g).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }))}: ${seriler.map(s => `${s.ad} ${s.sayi[i]}`).join(', ')}">
            <div class="k-sutun-yigin" style="height:${Math.round(toplamlar[i] / enCok * 100)}%">${seriler.map(s => s.sayi[i] ? `<span class="${s.renk}" style="flex:${s.sayi[i]}"></span>` : '').join('')}</div>
            <small>${new Date(g).getDate()}</small>
        </div>`).join('')}</div>
        <div class="k-lejant">${seriler.map(s => `<span><i class="${s.renk}"></i>${s.ad} <b>${s.sayi.reduce((a, b) => a + b, 0)}</b></span>`).join('')}</div>`;

    // Son hareketler
    const hareketler = [
        ...D.kullanicilar.map(k => ({ z: kZaman(k.olusturulma), ikon: 'fa-user-plus', renk: 'mavi', metin: `<b>${esc(k.ad)}</b> kayıt oldu`, cek: { tip: 'kullanici', id: k.uid } })),
        ...projeler.map(x => ({ z: projeZamani(x.proje), ikon: 'fa-laptop-code', renk: 'mor', metin: `<b>${esc(x.sahip.ad)}</b> proje ekledi: ${esc(kisaMetin(x.proje.baslik, 40))}`, cek: { tip: 'proje', id: projeAnahtari(x.sahip.uid, x.proje.id) } })),
        ...(D.gonderiler || []).map(g => ({ z: g.zaman, ikon: 'fa-pen-to-square', renk: 'yesil', metin: `<b>${esc(kKisi(g.yazarUid).ad)}</b> paylaştı: ${esc(kisaMetin(g.metin || 'Görsel', 40))}`, cek: { tip: 'gonderi', id: g.id } })),
        ...sorular.map(s => ({ z: s.zaman, ikon: 'fa-circle-question', renk: 'turuncu', metin: `<b>${esc(kKisi(s.yazarUid).ad)}</b> soru sordu: ${esc(kisaMetin(s.baslik, 40))}`, cek: { tip: 'soru', id: s.id } })),
        ...(D.ilanlar || []).map(i => ({ z: i.zaman, ikon: 'fa-people-group', renk: 'camgobegi', metin: `<b>${esc(kKisi(i.sahipUid).ad)}</b> ilan açtı: ${esc(kisaMetin(i.baslik, 40))}`, cek: { tip: 'ilan', id: i.id } }))
    ].filter(h => h.z).sort((a, b) => b.z - a.z).slice(0, 10);

    const bekleyen = [
        [acikSikayet, 'açık şikayet incelenmeyi bekliyor', 'sikayetler', 'fa-flag'],
        [yeniMesaj, 'yeni iletişim mesajı', 'iletisim', 'fa-envelope'],
        [sorular.filter(s => !(D.cevapHarita.get(s.id) || []).length).length, 'cevapsız soru', 'sorular', 'fa-circle-question']
    ];
    const tekno = typeof populerTeknolojiler === 'function' ? populerTeknolojiler() : [];

    return `
    <div class="k-kpi-izgara">${kartlar.map(([ikon, renk, sayi, ad, alt, hedef]) => `
        <button class="k-kpi" style="--i:${kartlar.findIndex(k => k[5] === hedef)}" data-eylem="k-bolum" data-bolum="${hedef}">
            <span class="k-kpi-ikon ${renk}"><i class="fa-solid ${ikon}"></i></span>
            <div><strong>${sayi}</strong><span>${ad}</span><small>${esc(alt)}</small></div>
        </button>`).join('')}</div>
    <div class="k-izgara-2">
        <section class="k-panel genis"><header><h3><i class="fa-solid fa-chart-column"></i> Son 14 Gün Aktivite</h3></header>${grafik}</section>
        <section class="k-panel"><header><h3><i class="fa-solid fa-list-check"></i> Bekleyen İşler</h3></header>
            <div class="k-bekleyen">${bekleyen.map(([n, metin, hedef, ikon]) => `
                <button class="k-bekleyen-satir${n ? ' var' : ''}" data-eylem="k-bolum" data-bolum="${hedef}"><i class="fa-solid ${ikon}"></i><b>${n}</b><span>${metin}</span><i class="fa-solid fa-chevron-right"></i></button>`).join('')}</div>
            <h4 class="k-ara-baslik">Popüler Teknolojiler</h4>
            <div class="k-tekno">${tekno.length ? tekno.map(t => `<div><span>${esc((TEKNOLOJILER[t.k] || {}).ad || t.k)}</span><small>${t.proje} proje · ${t.paylasim} paylaşım</small></div>`).join('') : '<small class="gri">Henüz veri yok.</small>'}</div>
        </section>
    </div>
    <section class="k-panel"><header><h3><i class="fa-solid fa-clock-rotate-left"></i> Son Hareketler</h3></header>
        <div class="k-akis">${hareketler.length ? hareketler.map((h, i) => `
            <button class="k-akis-satir" style="--i:${i}" data-eylem="k-detay" data-tip="${h.cek.tip}" data-id="${esc(h.cek.id)}">
                <span class="k-akis-ikon ${h.renk}"><i class="fa-solid ${h.ikon}"></i></span><span class="k-akis-metin">${h.metin}</span><small>${esc(gecenZaman(h.z))}</small>
            </button>`).join('') : '<p class="gri">Henüz hareket yok.</p>'}</div>
    </section>`;
}

/* ---------- Kullanıcılar ---------- */
function kKullanicilarHTML() {
    const gonderiSay = new Map();
    (D.gonderiler || []).forEach(g => gonderiSay.set(g.yazarUid, (gonderiSay.get(g.yazarUid) || 0) + 1));
    const liste = [...D.kullanicilar]
        .filter(k => kAra(k.ad, kullaniciEtiketi(k), k.meslek, k.okul, Object.keys(k.yetenekler || {}).join(' ')))
        .sort((a, b) => kZaman(b.olusturulma) - kZaman(a.olusturulma));
    const satirlar = liste.map(k => {
        const engelli = engelliMi(k.uid);
        return `<tr>
            <td>${kKisiHucre(k)}</td>
            <td class="k-soluk">${esc(k.meslek || '—')}</td>
            <td class="k-sayi">${(k.projeler || []).length}</td>
            <td class="k-sayi">${gonderiSay.get(k.uid) || 0}</td>
            <td class="k-sayi">${takipcileri(k.uid).length}</td>
            <td class="k-soluk">${kTarih(kZaman(k.olusturulma))}</td>
            <td>${engelli ? kCip('Engelli', 'kirmizi') : kCip('Aktif', 'yesil')}${k.epostaDogrulandi ? kCip('✓ Doğrulanmış', 'mavi') : ''}</td>
            <td class="k-islemler">${kIslem('fa-eye', 'Detay', 'k-detay', { tip: 'kullanici', id: k.uid })}
                ${k.uid === D.uid ? '' : engelli ? kIslem('fa-unlock', 'Engeli Kaldır', 'yonetim-engel-kaldir', { uid: k.uid }) : kIslem('fa-ban', 'Engelle', 'yonetim-engelle', { uid: k.uid }, true)}</td>
        </tr>`;
    });
    return kTablo(['Kullanıcı', 'Meslek', 'Proje', 'Gönderi', 'Takipçi', 'Kayıt', 'Durum', ''], satirlar, 'Henüz kullanıcı yok.');
}

/* ---------- Projeler ---------- */
function kProjelerHTML() {
    const liste = tumProjeler().filter(({ proje, sahip }) => kAra(proje.baslik, sahip.ad, etiketDizisi(proje).join(' ')));
    const satirlar = liste.map(({ proje, sahip }) => {
        const anahtar = projeAnahtari(sahip.uid, proje.id);
        return `<tr>
            <td><b class="k-baslik" data-eylem="k-detay" data-tip="proje" data-id="${esc(anahtar)}">${esc(kisaMetin(proje.baslik, 50))}</b>
                <div class="k-etiketler">${etiketDizisi(proje).slice(0, 3).map(t => `<span>${esc(t)}</span>`).join('')}</div></td>
            <td>${kKisiHucre(sahip)}</td>
            <td class="k-sayi"><i class="fa-regular fa-heart"></i> ${begeniSayisi(anahtar)}</td>
            <td class="k-sayi"><i class="fa-regular fa-comment"></i> ${yorumSayisi(anahtar)}</td>
            <td>${proje.link ? kCip('<i class="fa-brands fa-github"></i> GitHub') : proje.gizliRepo ? kCip('<i class="fa-solid fa-lock"></i> Gizli') : ''}${guvenliDemoLinki(proje.demoLink) ? kCip('Demo', 'yesil') : ''}</td>
            <td class="k-soluk">${kTarih(projeZamani(proje))}</td>
            <td class="k-islemler">${kIslem('fa-eye', 'Görüntüle', 'k-detay', { tip: 'proje', id: anahtar })}${kIslem('fa-trash', 'Kaldır', 'k-sil', { tip: 'proje', id: anahtar }, true)}</td>
        </tr>`;
    });
    return kTablo(['Proje', 'Sahibi', 'Beğeni', 'Yorum', 'Bağlantılar', 'Tarih', ''], satirlar, 'Henüz proje yok.');
}

/* ---------- Gönderiler ---------- */
function kGonderilerHTML() {
    const liste = (D.gonderiler || []).filter(g => kAra(g.metin, kKisi(g.yazarUid).ad, (g.etiketler || []).join(' ')));
    const satirlar = liste.map(g => {
        const anahtar = gonderiAnahtari(g.id);
        return `<tr>
            <td><span class="k-baslik" data-eylem="k-detay" data-tip="gonderi" data-id="${esc(g.id)}">${g.gorselVar ? '<i class="fa-regular fa-image"></i> ' : ''}${esc(kisaMetin(g.metin || 'Görsel', 80))}</span></td>
            <td>${kKisiHucre(kKisi(g.yazarUid))}</td>
            <td class="k-sayi"><i class="fa-regular fa-heart"></i> ${begeniSayisi(anahtar)}</td>
            <td class="k-sayi"><i class="fa-regular fa-comment"></i> ${yorumSayisi(anahtar)}</td>
            <td class="k-soluk">${kTarih(g.zaman)}</td>
            <td class="k-islemler">${kIslem('fa-eye', 'Görüntüle', 'k-detay', { tip: 'gonderi', id: g.id })}${kIslem('fa-trash', 'Sil', 'k-sil', { tip: 'gonderi', id: g.id }, true)}</td>
        </tr>`;
    });
    return kTablo(['Gönderi', 'Yazar', 'Beğeni', 'Yorum', 'Tarih', ''], satirlar, 'Henüz gönderi yok.');
}

/* ---------- Soru-Cevap ---------- */
function kSorularHTML() {
    const liste = (D.sorular || []).filter(s => kAra(s.baslik, s.metin, kKisi(s.yazarUid).ad, (s.etiketler || []).join(' ')));
    const satirlar = liste.map(s => {
        const cevapSay = (D.cevapHarita.get(s.id) || []).length;
        const oy = (D.oySay && D.oySay.get('soru__' + s.id)) || 0;
        return `<tr>
            <td><b class="k-baslik" data-eylem="k-detay" data-tip="soru" data-id="${esc(s.id)}">${esc(kisaMetin(s.baslik, 60))}</b>
                <div class="k-etiketler">${(s.etiketler || []).slice(0, 3).map(t => `<span>${esc(t)}</span>`).join('')}</div></td>
            <td>${kKisiHucre(kKisi(s.yazarUid))}</td>
            <td class="k-sayi">${cevapSay}</td>
            <td class="k-sayi">${oy}</td>
            <td>${s.kabulCevapId ? kCip('✓ Çözüldü', 'yesil') : cevapSay ? kCip('Çözülmedi', 'turuncu') : kCip('Cevapsız', 'gri')}</td>
            <td class="k-soluk">${kTarih(s.zaman)}</td>
            <td class="k-islemler">${kIslem('fa-eye', 'Görüntüle', 'k-detay', { tip: 'soru', id: s.id })}${kIslem('fa-trash', 'Sil', 'k-sil', { tip: 'soru', id: s.id }, true)}</td>
        </tr>`;
    });
    return kTablo(['Soru', 'Soran', 'Cevap', 'Oy', 'Durum', 'Tarih', ''], satirlar, 'Henüz soru yok.');
}

/* ---------- Ekip ilanları ---------- */
function kIlanlarHTML() {
    const liste = (D.ilanlar || []).filter(i => kAra(i.baslik, i.aciklama, i.kategori, kKisi(i.sahipUid).ad));
    const satirlar = liste.map(i => {
        const roller = i.roller || [];
        const dolu = roller.reduce((t, r) => t + (r.uyeler || []).length, 0);
        const toplam = roller.reduce((t, r) => t + (r.kontenjan || 1), 0);
        return `<tr>
            <td><b class="k-baslik" data-eylem="k-detay" data-tip="ilan" data-id="${esc(i.id)}">${esc(kisaMetin(i.baslik, 55))}</b>
                <div class="k-etiketler">${roller.slice(0, 3).map(r => `<span>${esc(r.ad)}</span>`).join('')}</div></td>
            <td>${kKisiHucre(kKisi(i.sahipUid))}</td>
            <td class="k-soluk">${esc(i.kategori || '—')}</td>
            <td><div class="k-doluluk"><span style="width:${toplam ? Math.round(dolu / toplam * 100) : 0}%"></span></div><small class="k-soluk">${dolu} / ${toplam}</small></td>
            <td>${i.durum === 'kapali' ? kCip('Kapalı', 'gri') : kCip('Açık', 'yesil')}</td>
            <td class="k-soluk">${kTarih(i.zaman)}</td>
            <td class="k-islemler">${kIslem('fa-eye', 'Görüntüle', 'k-detay', { tip: 'ilan', id: i.id })}${kIslem('fa-trash', 'Sil', 'k-sil', { tip: 'ilan', id: i.id }, true)}</td>
        </tr>`;
    });
    return kTablo(['İlan', 'Sahibi', 'Kategori', 'Doluluk', 'Durum', 'Tarih', ''], satirlar, 'Henüz ilan yok.');
}

/* ---------- Şikayetler ---------- */
function kSikayetlerHTML() {
    const acik = (D.sikayetler || []).filter(s => s.durum === 'acik').length;
    const kapali = (D.sikayetler || []).length - acik;
    return `<div class="k-alt-sekmeler">
            <button class="${K.sikayetSekme === 'acik' ? 'aktif' : ''}" data-eylem="k-sikayet-sekme" data-sekme="acik">Açık <b>${acik}</b></button>
            <button class="${K.sikayetSekme === 'kapali' ? 'aktif' : ''}" data-eylem="k-sikayet-sekme" data-sekme="kapali">Kapatılanlar <b>${kapali}</b></button>
        </div>
        <div class="k-kart-liste">${yonetimListeHTML(K.sikayetSekme)}</div>`;
}

/* ---------- Sağdan açılan detay çekmecesi ---------- */
function kDetayAc(tip, id) { K.cekmece = { tip, id }; kCekmeceCiz(); }
function kCekmeceKapat() { K.cekmece = null; kCekmeceCiz(); }

function kCekmeceCiz() {
    const kutu = $('konsol-cekmece');
    if (!K.cekmece) { kutu.hidden = true; return; }
    const { tip, id } = K.cekmece;
    let baslik = '', govde = '', alt = '';
    const kapat = `<button class="konsol-ikon-btn" data-eylem="k-cekmece-kapat" title="Kapat"><i class="fa-solid fa-xmark"></i></button>`;

    if (tip === 'kullanici') {
        const k = kisiBul(id);
        if (!k) return kCekmeceKapat();
        const engelli = engelliMi(k.uid);
        const sosyal = Object.entries(k.sosyal || {}).map(([ad, url]) => guvenliUrl(url) ? `<a href="${esc(guvenliUrl(url))}" target="_blank" rel="noopener noreferrer">${esc(ad)}</a>` : '').filter(Boolean);
        const sorular = (D.sorular || []).filter(s => s.yazarUid === k.uid).length;
        const gonderi = (D.gonderiler || []).filter(g => g.yazarUid === k.uid).length;
        baslik = 'Kullanıcı';
        govde = `<div class="k-cekmece-kisi">${avatarHTML(k, 'a-buyuk')}<div><h3>${esc(k.ad)}${dogruTik(k)}</h3><small>${esc(kullaniciEtiketi(k))}</small>${engelli ? kCip('Engelli', 'kirmizi') : ''}</div></div>
            <dl class="k-bilgi">
                <dt>Meslek</dt><dd>${esc(k.meslek || '—')}</dd>
                <dt>Okul</dt><dd>${esc(k.okul || '—')}</dd>
                <dt>Kayıt</dt><dd>${kTarih(kZaman(k.olusturulma))}</dd>
                <dt>İçerik</dt><dd>${(k.projeler || []).length} proje · ${gonderi} gönderi · ${sorular} soru</dd>
                <dt>Takip</dt><dd>${takipcileri(k.uid).length} takipçi · ${(k.takipEdilenler || []).length} takip</dd>
                ${sosyal.length ? `<dt>Bağlantılar</dt><dd class="k-linkler">${sosyal.join('')}</dd>` : ''}
            </dl>
            ${k.bio ? `<h4>Biyografi</h4><p class="k-metin">${esc(k.bio)}</p>` : ''}
            ${Object.keys(k.yetenekler || {}).length ? `<h4>Yetenekler</h4><div class="k-etiketler">${Object.keys(k.yetenekler).map(t => `<span>${esc((TEKNOLOJILER[t] || {}).ad || t)}</span>`).join('')}</div>` : ''}
            <h4>Projeleri</h4>${(k.projeler || []).length ? `<div class="k-mini-liste">${k.projeler.map(p => {
                const a = projeAnahtari(k.uid, p.id);
                return `<div><button class="k-baglanti" data-eylem="k-detay" data-tip="proje" data-id="${esc(a)}">${esc(kisaMetin(p.baslik, 45))}</button>${kIslem('fa-trash', 'Kaldır', 'k-sil', { tip: 'proje', id: a }, true)}</div>`;
            }).join('')}</div>` : '<p class="gri">Projesi yok.</p>'}`;
        alt = k.uid === D.uid ? '' : engelli ? kIslem('fa-unlock', 'Engeli Kaldır', 'yonetim-engel-kaldir', { uid: k.uid }) : kIslem('fa-ban', 'Kullanıcıyı Engelle', 'yonetim-engelle', { uid: k.uid }, true);
    } else if (tip === 'proje') {
        const { sahip, proje } = projeBul(id);
        if (!proje) return kCekmeceKapat();
        const demo = guvenliDemoLinki(proje.demoLink), link = guvenliUrl(proje.link);
        baslik = 'Proje';
        govde = `<h3 class="k-cekmece-baslik">${esc(proje.baslik)}</h3>
            <button class="k-sahip" data-eylem="k-detay" data-tip="kullanici" data-id="${esc(sahip.uid)}">${kKisiHucre(sahip)}</button>
            <div class="k-etiketler">${etiketDizisi(proje).map(t => `<span>${esc(t)}</span>`).join('')}</div>
            <div class="k-linkler">${link ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-github"></i> GitHub</a>` : ''}${demo ? `<a href="${esc(demo)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-play"></i> Canlı Demo</a>` : ''}${proje.gizliRepo ? '<span><i class="fa-solid fa-lock"></i> Gizli depo</span>' : ''}</div>
            <dl class="k-bilgi"><dt>Tarih</dt><dd>${kTarih(projeZamani(proje))}</dd><dt>Etkileşim</dt><dd>${begeniSayisi(id)} beğeni · ${yorumSayisi(id)} yorum</dd></dl>
            <h4>Açıklama</h4><div class="k-metin md-icerik">${markdownHTML(proje.aciklama || '')}</div>`;
        alt = kIslem('fa-trash', 'Projeyi Kaldır', 'k-sil', { tip: 'proje', id }, true);
    } else if (tip === 'gonderi') {
        const g = (D.gonderiler || []).find(x => x.id === id);
        if (!g) return kCekmeceKapat();
        const yazar = kKisi(g.yazarUid), anahtar = gonderiAnahtari(g.id);
        baslik = 'Gönderi';
        govde = `<button class="k-sahip" data-eylem="k-detay" data-tip="kullanici" data-id="${esc(yazar.uid)}">${kKisiHucre(yazar)}</button>
            <dl class="k-bilgi"><dt>Tarih</dt><dd>${kTarih(g.zaman)} · ${esc(gecenZaman(g.zaman))}</dd><dt>Etkileşim</dt><dd>${begeniSayisi(anahtar)} beğeni · ${yorumSayisi(anahtar)} yorum</dd>${g.gorselVar ? '<dt>Görsel</dt><dd>Var</dd>' : ''}</dl>
            <h4>İçerik</h4><div class="k-metin md-icerik">${markdownHTML(g.metin || '')}</div>
            ${(D.yorumHarita.get(anahtar) || []).length ? `<h4>Yorumlar</h4><div class="k-mini-liste">${D.yorumHarita.get(anahtar).map(y => `<div><span><b>${esc(kKisi(y.uid).ad)}:</b> ${esc(kisaMetin(y.metin, 80))}</span></div>`).join('')}</div>` : ''}`;
        alt = kIslem('fa-trash', 'Gönderiyi Sil', 'k-sil', { tip: 'gonderi', id }, true);
    } else if (tip === 'soru') {
        const s = (D.sorular || []).find(x => x.id === id);
        if (!s) return kCekmeceKapat();
        const cevaplar = D.cevapHarita.get(s.id) || [];
        baslik = 'Soru';
        govde = `<h3 class="k-cekmece-baslik">${esc(s.baslik)}</h3>
            <button class="k-sahip" data-eylem="k-detay" data-tip="kullanici" data-id="${esc(s.yazarUid)}">${kKisiHucre(kKisi(s.yazarUid))}</button>
            <div class="k-etiketler">${(s.etiketler || []).map(t => `<span>${esc(t)}</span>`).join('')}</div>
            <div class="k-metin md-icerik">${markdownHTML(s.metin || '')}</div>
            <h4>Cevaplar (${cevaplar.length})</h4>
            ${cevaplar.length ? `<div class="k-mini-liste">${cevaplar.map(c => `<div class="${c.id === s.kabulCevapId ? 'kabul' : ''}">
                <span><b>${esc(kKisi(c.yazarUid).ad)}${c.id === s.kabulCevapId ? ' ✓' : ''}:</b> ${esc(kisaMetin(c.metin, 90))}</span>
                ${kIslem('fa-trash', 'Sil', 'k-sil', { tip: 'cevap', id: c.id }, true)}</div>`).join('')}</div>` : '<p class="gri">Henüz cevap yok.</p>'}`;
        alt = kIslem('fa-trash', 'Soruyu Sil', 'k-sil', { tip: 'soru', id }, true);
    } else if (tip === 'ilan') {
        const i = (D.ilanlar || []).find(x => x.id === id);
        if (!i) return kCekmeceKapat();
        baslik = 'Ekip İlanı';
        govde = `<h3 class="k-cekmece-baslik">${esc(i.baslik)}</h3>
            <button class="k-sahip" data-eylem="k-detay" data-tip="kullanici" data-id="${esc(i.sahipUid)}">${kKisiHucre(kKisi(i.sahipUid))}</button>
            <dl class="k-bilgi"><dt>Kategori</dt><dd>${esc(i.kategori || '—')}</dd><dt>Durum</dt><dd>${i.durum === 'kapali' ? 'Kapalı' : 'Açık'}</dd><dt>Tarih</dt><dd>${kTarih(i.zaman)}</dd>
                ${(i.teknolojiler || []).length ? `<dt>Teknolojiler</dt><dd>${esc((i.teknolojiler || []).join(', '))}</dd>` : ''}</dl>
            <h4>Roller</h4><div class="k-mini-liste">${(i.roller || []).map(r => `<div><span><b>${esc(r.ad)}</b> · ${(r.uyeler || []).length}/${esc(r.kontenjan || 1)}${(r.uyeler || []).length ? ' — ' + (r.uyeler || []).map(u => esc(kKisi(u).ad)).join(', ') : ''}</span></div>`).join('')}</div>
            ${i.aciklama ? `<h4>Açıklama</h4><div class="k-metin md-icerik">${markdownHTML(i.aciklama)}</div>` : ''}`;
        alt = kIslem('fa-trash', 'İlanı Sil', 'k-sil', { tip: 'ilan', id }, true);
    }
    yamala(kutu, `<header class="k-cekmece-ust"><span>${baslik}</span>${kapat}</header><div class="k-cekmece-govde">${govde}</div>${alt ? `<footer class="k-cekmece-alt">${alt}</footer>` : ''}`);
    kutu.hidden = false;
}

/* ---------- Silme işlemleri ---------- */
async function kSil(tip, id) {
    try {
        if (tip === 'proje') {
            const sonuc = await yoneticiProjeKaldir(id, true);
            if (sonuc && K.cekmece && K.cekmece.id === id) kCekmeceKapat();
            return;
        }
        const metinler = {
            gonderi: 'Bu gönderi, yorumları ve beğenileriyle birlikte kalıcı olarak silinecek.',
            soru: 'Bu soru ve tüm cevapları kalıcı olarak silinecek.',
            cevap: 'Bu cevap kalıcı olarak silinecek.',
            ilan: 'Bu ekip ilanı kalıcı olarak silinecek.'
        };
        if (!await onayIste(metinler[tip] + ' Emin misin?', 'Evet, sil')) return;
        if (tip === 'gonderi') {
            const g = (D.gonderiler || []).find(x => x.id === id);
            if (g) await gonderiVerileriniSil(g);
        } else if (tip === 'soru') {
            await soruSil(id, false);
        } else if (tip === 'cevap') {
            await db.collection('cevaplar').doc(id).delete();
        } else if (tip === 'ilan') {
            await db.collection('ilanlar').doc(id).delete();
        }
        if (K.cekmece && K.cekmece.id === id) kCekmeceKapat();
        toast('Silindi.', 'basari');
    } catch (err) {
        toast('Silinemedi: ' + hataMetni(err), 'hata');
    }
}

/* ---------- Eylemler ve başlatma ---------- */
const KONSOL_EYLEMLERI = {
    'k-bolum': (el) => { K.bolum = el.dataset.bolum; K.arama = ''; $('konsol-arama').value = ''; K.cekmece = null; konsolCiz(); $('konsol-icerik').scrollTop = 0; },
    'k-detay': (el) => kDetayAc(el.dataset.tip, el.dataset.id),
    'k-cekmece-kapat': () => kCekmeceKapat(),
    'k-sil': (el) => kSil(el.dataset.tip, el.dataset.id),
    'k-sikayet-sekme': (el) => { K.sikayetSekme = el.dataset.sekme; konsolCiz(); },
    'k-siteye-don': () => konsolKapat()
};

function konsolBaslat() {
    $('konsol-arama').addEventListener('input', (e) => { K.arama = e.target.value.trim(); konsolCiz(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && D.konsolAcik && K.cekmece) kCekmeceKapat(); });
}
