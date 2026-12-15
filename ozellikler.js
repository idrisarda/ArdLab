'use strict';
/* =========================================================
   ArdLab - Geliştirici Özellikleri (ozellikler.js)

   1. Kod paylaşımı      (gönderi/yorumlarda ``` kod blokları, renkli, kopyalanabilir)
   2. Markdown açıklama  (proje açıklaması ve sorular README gibi, canlı önizleme)
   3. Ekip Bul           (ilan ver, rol seçip başvur, kabul/red)
   4. Soru-Cevap         (soru sor, cevap yaz, oy ver, en iyi cevabı seç)
   5. Aktivite haritası  (profilde yıllık katkı takvimi)
   6. Canlı demo         (projenin web sürümü proje sayfasının içinde çalışır)

   Bu dosya app.js'ten ÖNCE yüklenir; buradaki fonksiyonlar app.js'teki
   ortak yardımcıları (D, db, esc, yamala, toast...) çalışırken kullanır.
   Başlatma: app.js en sonda ozellikleriBaslat() çağırır.
   ========================================================= */


/* =========================================================
   1. KOD BLOKLARI (highlight.js)
   ========================================================= */
const kodOnbellek = new Map();

// Kod bloğu kartı: dil etiketi, satır numaraları, "Kopyala" butonu.
// Not: Gönderi metni "white-space: pre-wrap" olduğu için bu HTML tek satırda üretilir.
function kodBlokHTML(kod, dil) {
    kod = String(kod || '').replace(/\s+$/, '');
    dil = String(dil || '').toLowerCase().replace(/[^a-z0-9+#.-]/g, '');
    const anahtar = dil + '\u0000' + kod;
    if (kodOnbellek.has(anahtar)) return kodOnbellek.get(anahtar);
    let renkli = '', ad = dil;
    if (window.hljs) {
        try {
            if (dil && hljs.getLanguage(dil)) renkli = hljs.highlight(kod, { language: dil, ignoreIllegals: true }).value;
            else { const r = hljs.highlightAuto(kod); renkli = r.value; ad = ad || r.language || ''; }
        } catch (e) { renkli = ''; }
    }
    if (!renkli) renkli = esc(kod);
    const satirSayisi = kod.split('\n').length;
    const numaralar = Array.from({ length: satirSayisi }, (_, i) => i + 1).join('\n');
    const html = `<div class="kod-blok"><div class="kod-ust"><span class="dil"><i class="fa-solid fa-code"></i> ${esc((ad || 'kod').toUpperCase())} · ${satirSayisi} satır</span><button class="kod-kopyala" data-eylem="kod-kopyala" title="Kodu kopyala"><i class="fa-regular fa-copy"></i> Kopyala</button></div><div class="kod-govde"><pre class="kod-no">${numaralar}</pre><pre class="kod-icerik"><code class="hljs">${renkli}</code></pre></div></div>`;
    if (kodOnbellek.size > 400) kodOnbellek.clear();
    kodOnbellek.set(anahtar, html);
    return html;
}

// Düz metin + ```kod``` blokları: metin kısımları satirFn ile, kod kısımları kodBlokHTML ile çevrilir
const KOD_BLOK_RE = /```([\w+#.-]*)[ \t]*\n?([\s\S]*?)```/g;
function metinVeKod(metin, satirFn) {
    metin = String(metin || '');
    let html = '', son = 0;
    for (const m of metin.matchAll(KOD_BLOK_RE)) {
        html += satirFn(metin.slice(son, m.index).replace(/\n$/, ''));
        html += kodBlokHTML(m[2].replace(/\n$/, ''), m[1]);
        son = m.index + m[0].length;
    }
    html += satirFn(metin.slice(son).replace(/^\n/, ''));
    return html;
}

function kodKopyala(el) {
    const blok = el.closest('.kod-blok');
    if (!blok) return;
    const kod = blok.querySelector('.kod-icerik').textContent;
    navigator.clipboard.writeText(kod).then(() => {
        el.classList.add('kopyalandi');
        el.innerHTML = '<i class="fa-solid fa-check"></i> Kopyalandı';
        setTimeout(() => { el.classList.remove('kopyalandi'); el.innerHTML = '<i class="fa-regular fa-copy"></i> Kopyala'; }, 2000);
    }).catch(() => toast('Kopyalanamadı. Kodu seçip Ctrl+C ile kopyalayabilirsin.', 'hata'));
}

// Yazma kutusuna kod bloğu şablonu ekler (imleç içine konur)
function kodSablonuEkle(alanId) {
    const t = $(alanId);
    if (!t) return;
    const bas = t.selectionStart ?? t.value.length;
    const onceki = t.value.slice(0, bas);
    const ek = (onceki && !onceki.endsWith('\n') ? '\n' : '') + '```\n\n```\n';
    t.value = onceki + ek + t.value.slice(t.selectionEnd ?? bas);
    const imlec = onceki.length + ek.indexOf('\n\n') + 1;
    t.focus();
    t.setSelectionRange(imlec, imlec);
    t.dispatchEvent(new Event('input'));
}


/* =========================================================
   2. MARKDOWN (marked + DOMPurify ile güvenli)
   ========================================================= */
const mdOnbellek = new Map();

function markdownHTML(metin) {
    metin = String(metin || '');
    if (!metin.trim()) return '';
    if (mdOnbellek.has(metin)) return mdOnbellek.get(metin);
    let html;
    if (window.marked && window.DOMPurify) {
        const r = new marked.Renderer();
        r.code = (kod, bilgi) => kodBlokHTML(kod, String(bilgi || '').split(/\s/)[0]);
        html = marked.parse(metin, { renderer: r, gfm: true, breaks: true });
        // Zararlı kodları temizle (script, onclick, javascript: linkleri vs.)
        html = DOMPurify.sanitize(html, { FORBID_TAGS: ['style', 'iframe', 'form', 'input', 'textarea', 'select'], FORBID_ATTR: ['style'] });
    } else {
        html = esc(metin).replace(/\n/g, '<br>');
    }
    if (mdOnbellek.size > 300) mdOnbellek.clear();
    mdOnbellek.set(metin, html);
    return html;
}

// Kartlardaki kısa önizleme için Markdown işaretlerini temizler
function markdownDuz(metin) {
    return String(metin || '')
        .replace(/```[\s\S]*?```/g, ' [kod] ')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/^#{1,6}\s+/gm, '')
        .replace(/^\s*[-*+]\s+/gm, '• ')
        .replace(/^\s*>\s?/gm, '')
        .replace(/[*_~`]+/g, '')
        .replace(/\n{2,}/g, '\n')
        .trim();
}

// Markdown araç çubuğu: seçili metnin etrafına işaret ekler
function mdAracUygula(alanId, tur) {
    const t = $(alanId);
    if (!t) return;
    const bas = t.selectionStart, son = t.selectionEnd;
    const secili = t.value.slice(bas, son);
    const kalip = {
        kalin: ['**', '**', 'kalın yazı'], italik: ['*', '*', 'italik yazı'], kod: ['`', '`', 'kod'],
        link: ['[', '](https://)', 'link metni'], baslik: ['\n### ', '', 'Başlık'], liste: ['\n- ', '', 'madde'],
        blok: ['\n```\n', '\n```\n', 'kod buraya']
    }[tur];
    if (!kalip) return;
    const ic = secili || kalip[2];
    t.value = t.value.slice(0, bas) + kalip[0] + ic + kalip[1] + t.value.slice(son);
    t.focus();
    t.setSelectionRange(bas + kalip[0].length, bas + kalip[0].length + ic.length);
    t.dispatchEvent(new Event('input'));
}

function mdOnizlemeBagla(alanId, onizlemeId) {
    const t = $(alanId), o = $(onizlemeId);
    if (!t || !o) return;
    const ciz = () => { o.innerHTML = markdownHTML(t.value) || '<p class="md-bos">Yazmaya başlayınca önizleme burada görünür...</p>'; };
    t.addEventListener('input', ciz);
    t._onizlemeCiz = ciz;
    ciz();
}

function mdEditorHTML(alanId) {
    const arac = (tur, ikon, baslik) => `<button type="button" class="md-arac" data-eylem="md-arac" data-alan="${alanId}" data-tur="${tur}" title="${baslik}"><i class="${ikon}"></i></button>`;
    return arac('kalin', 'fa-solid fa-bold', 'Kalın') + arac('italik', 'fa-solid fa-italic', 'İtalik') + arac('baslik', 'fa-solid fa-heading', 'Başlık')
        + arac('liste', 'fa-solid fa-list-ul', 'Liste') + arac('link', 'fa-solid fa-link', 'Link') + arac('kod', 'fa-solid fa-terminal', 'Satır içi kod') + arac('blok', 'fa-solid fa-code', 'Kod bloğu');
}


/* =========================================================
   3. EKİP BUL
   ilanlar/{id}:     sahipUid, baslik, aciklama, kategori, teknolojiler, roller[{ad, kontenjan, uyeler[]}], sonTarih, zaman, durum
   basvurular/{ilanId__uid}: ilanId, ilanSahibi, basvuranUid, rolIndex, mesaj, githubLink?, ekLink?, projeler?[{id, baslik}], durum ('bekliyor'|'kabul'|'red'|'cikarildi'), zaman
   ========================================================= */
const ILAN_KATEGORILERI = ['📱 Mobil', '🌐 Web', '🎮 Oyun', '🤖 Yapay Zekâ', '🏆 Hackathon', '📦 Diğer'];

function ilanSuresiDolduMu(ilan) { return !!ilan.sonTarih && ilan.sonTarih < Date.now(); }
function ilanAcikMi(ilan) { return ilan.durum !== 'kapali' && !ilanSuresiDolduMu(ilan); }
function rolDoluMu(rol) { return (rol.uyeler || []).length >= (rol.kontenjan || 1); }
function benimBasvurum(ilanId) { return D.basvurular.find(b => b.ilanId === ilanId && b.basvuranUid === D.uid) || null; }
function ilanBasvurulari(ilanId) { return D.basvurular.filter(b => b.ilanId === ilanId); }

function kalanSureMetni(ilan) {
    if (ilan.durum === 'kapali') return { metin: 'Kapandı', sinif: 'gri' };
    if (!ilan.sonTarih) return null;
    const gun = Math.ceil((ilan.sonTarih - Date.now()) / 86400000);
    if (gun < 0) return { metin: 'Süresi doldu', sinif: 'gri' };
    return { metin: gun === 0 ? '⏳ Bugün son gün' : `⏳ ${gun} gün kaldı`, sinif: gun <= 2 ? 'acil' : '' };
}

function ilanKartiHTML(ilan) {
    const sahip = kisiBul(ilan.sahipUid) || { ad: 'Silinmiş kullanıcı', uid: ilan.sahipUid };
    const benim = ilan.sahipUid === D.uid;
    const sure = kalanSureMetni(ilan);
    const uyeler = [...new Set((ilan.roller || []).flatMap(r => r.uyeler || []))];
    const basvuru = benimBasvurum(ilan.id);
    const acik = ilanAcikMi(ilan);
    const hepsiDolu = (ilan.roller || []).every(rolDoluMu);
    const bekleyen = benim ? ilanBasvurulari(ilan.id).filter(b => b.durum === 'bekliyor').length : 0;

    let buton;
    if (benim) buton = `<button class="btn-ikincil" data-eylem="ekip-sekme" data-sekme="benim"><i class="fa-solid fa-inbox"></i> Başvurular${bekleyen ? ` <b class="menu-sayac" style="margin:0;">${bekleyen}</b>` : ''}</button>`;
    else if (basvuru && basvuru.durum === 'kabul') buton = `<button class="btn-ikincil" disabled style="color:#16a34a;"><i class="fa-solid fa-users"></i> Ekiptesin 🎉</button>`;
    else if (basvuru && basvuru.durum === 'red') buton = `<button class="btn-ikincil" disabled>Reddedildi</button>`;
    else if (basvuru && basvuru.durum === 'cikarildi') buton = `<button class="btn-ikincil" disabled>Ekipten çıkarıldın</button>`;
    else if (basvuru) buton = `<button class="btn-ikincil" data-eylem="basvuru-geri-cek" data-id="${esc(basvuru.id)}" title="Başvuruyu geri çek"><i class="fa-solid fa-check"></i> Başvuruldu</button>`;
    else if (!acik) buton = `<button class="btn-ikincil" disabled>Başvurular kapalı</button>`;
    else if (hepsiDolu) buton = `<button class="btn-ikincil" disabled>Ekip doldu</button>`;
    else buton = `<button class="btn-yetenek-ekle" data-eylem="basvur-ac" data-id="${esc(ilan.id)}"><i class="fa-solid fa-hand"></i> Başvur</button>`;

    return `<article class="ilan-karti${acik ? '' : ' kapali'}">
        <div class="ilan-ust">
            <a data-eylem="profil-ac" data-uid="${esc(sahip.uid)}">${avatarHTML(sahip, 'a-orta')}</a>
            <div><a data-eylem="profil-ac" data-uid="${esc(sahip.uid)}"><b>${esc(sahip.ad)}</b></a>${dogruTik(sahip)}<small>${esc(ilan.kategori || '')} · ${esc(gecenZaman(ilan.zaman))}</small></div>
            ${sure ? `<span class="ilan-sure ${sure.sinif}">${esc(sure.metin)}</span>` : ''}
            ${!benim ? `<button class="ak-arac" data-eylem="sikayet" data-tip="ilan" data-id="${esc(ilan.id)}" data-uid="${esc(ilan.sahipUid)}" title="Şikayet et"><i class="fa-solid fa-flag"></i></button>` : ''}
        </div>
        <h4>${esc(ilan.baslik)}</h4>
        ${ilan.aciklama ? `<p class="ilan-aciklama">${esc(kisaMetin(ilan.aciklama, 220))}</p>` : ''}
        <div class="roller">${(ilan.roller || []).map(r => `<div class="rol${rolDoluMu(r) ? ' dolu' : ''}">${esc(r.ad)} <span class="slot">${rolDoluMu(r) ? '✓ ' : ''}${(r.uyeler || []).length} / ${esc(r.kontenjan || 1)}</span></div>`).join('')}</div>
        <div class="ilan-alt">
            <div class="ilan-sol">
                ${uyeler.length ? `<div class="yigin">${uyeler.slice(0, 5).map(u => avatarHTML(kisiBul(u) || { ad: '?', uid: u })).join('')}</div>` : ''}
                ${etiketDizisi({ etiketler: ilan.teknolojiler }).slice(0, 4).map(t => `<span class="proje-etiket">${esc(t)}</span>`).join('')}
            </div>
            ${buton}
        </div>
    </article>`;
}

function ekipCiz() {
    document.querySelectorAll('#view-ekip .sekme-btn').forEach(b => b.classList.toggle('aktif', b.dataset.sekme === D.ekipSekme));
    const bekleyen = D.basvurular.filter(b => b.ilanSahibi === D.uid && b.durum === 'bekliyor').length;
    const sayac = $('ekip-bekleyen');
    sayac.hidden = !bekleyen;
    sayac.textContent = bekleyen;
    $('ekip-kategoriler').hidden = D.ekipSekme !== 'tum';
    yamala($('ekip-kategoriler'), ['Tümü', ...ILAN_KATEGORILERI].map(k =>
        `<button class="filtre-btn ${D.ekipKategori === k ? 'aktif' : ''}" data-eylem="ekip-kategori" data-kategori="${esc(k)}">${esc(k)}</button>`).join(''));

    let html = '';
    if (D.ekipSekme === 'tum') {
        let liste = D.ilanlar.filter(i => D.ekipKategori === 'Tümü' || i.kategori === D.ekipKategori);
        liste = [...liste].sort((a, b) => (ilanAcikMi(b) - ilanAcikMi(a)) || (b.zaman - a.zaman));
        html = liste.length ? `<div class="ilan-izgara">${liste.map(ilanKartiHTML).join('')}</div>`
            : `<div class="bos-durum">Bu kategoride henüz ilan yok. İlk ilanı sen ver! <br><br><button class="btn-yetenek-ekle" data-eylem="ilan-ver-ac"><i class="fa-solid fa-plus"></i> İlan Ver</button></div>`;
    } else if (D.ekipSekme === 'benim') {
        const benimkiler = D.ilanlar.filter(i => i.sahipUid === D.uid);
        html = benimkiler.length ? benimkiler.map(ilan => {
            const basvurular = ilanBasvurulari(ilan.id).sort((a, b) => (a.durum === 'bekliyor' ? -1 : 1) - (b.durum === 'bekliyor' ? -1 : 1) || b.zaman - a.zaman);
            return `<div class="kart-kutu ilanim">
                <div class="ilanim-ust"><div><h4>${esc(ilan.baslik)}</h4><small class="gri">${esc(ilan.kategori || '')} · ${ilanAcikMi(ilan) ? '🟢 Açık' : '⚪ Kapalı'}</small></div>
                    <div class="ilanim-araclar">
                        ${ilan.durum !== 'kapali' ? `<button class="btn-ikincil btn-kucuk" data-eylem="ilan-kapat" data-id="${esc(ilan.id)}"><i class="fa-solid fa-lock"></i> Başvuruları Kapat</button>` : `<button class="btn-ikincil btn-kucuk" data-eylem="ilan-ac" data-id="${esc(ilan.id)}"><i class="fa-solid fa-lock-open"></i> Yeniden Aç</button>`}
                        <button class="btn-ikincil btn-kucuk tehlike" data-eylem="ilan-sil" data-id="${esc(ilan.id)}"><i class="fa-solid fa-trash"></i> Sil</button>
                    </div></div>
                <div class="roller" style="margin:10px 0;">${(ilan.roller || []).map(r => `<div class="rol${rolDoluMu(r) ? ' dolu' : ''}">${esc(r.ad)} <span class="slot">${(r.uyeler || []).length} / ${esc(r.kontenjan || 1)}</span></div>`).join('')}</div>
                ${basvurular.length ? basvurular.map(b => {
                    const kisi = kisiBul(b.basvuranUid) || { ad: 'Silinmiş kullanıcı', uid: b.basvuranUid };
                    const rol = (ilan.roller || [])[b.rolIndex] || { ad: '?' };
                    return `<div class="basvuru-satir">
                        <a data-eylem="profil-ac" data-uid="${esc(kisi.uid)}">${avatarHTML(kisi, 'a-orta')}</a>
                        <div class="basvuru-bilgi"><b data-eylem="profil-ac" data-uid="${esc(kisi.uid)}">${esc(kisi.ad)}</b>${dogruTik(kisi)} <small class="gri">· ${esc(rol.ad)} · ${esc(gecenZaman(b.zaman))}</small>
                            ${b.mesaj ? `<p>"${esc(b.mesaj)}"</p>` : ''}
                            ${basvuruEkleriHTML(b)}</div>
                        <div class="basvuru-durum">${b.durum === 'bekliyor'
                            ? `<button class="btn-ikincil btn-kucuk" style="color:#16a34a;border-color:#86efac;" data-eylem="basvuru-kabul" data-id="${esc(b.id)}"><i class="fa-solid fa-check"></i> Kabul Et</button>
                               <button class="btn-ikincil btn-kucuk tehlike" data-eylem="basvuru-red" data-id="${esc(b.id)}">Reddet</button>`
                            : b.durum === 'kabul' ? `<span class="durum-cip yesil">✓ Ekipte</span>
                               <button class="btn-ikincil btn-kucuk tehlike" data-eylem="ekipten-cikar" data-id="${esc(b.id)}" title="Bu kişiyi ekipten çıkar, yeri tekrar boşalsın"><i class="fa-solid fa-user-minus"></i> Ekipten Çıkar</button>`
                            : b.durum === 'cikarildi' ? '<span class="durum-cip kirmizi">Ekipten çıkarıldı</span>' : '<span class="durum-cip">Reddedildi</span>'}</div>
                    </div>`;
                }).join('') : '<p class="bos-kucuk">Henüz başvuru yok.</p>'}
            </div>`;
        }).join('') : `<div class="bos-durum">Henüz ilan vermedin. <br><br><button class="btn-yetenek-ekle" data-eylem="ilan-ver-ac"><i class="fa-solid fa-plus"></i> İlan Ver</button></div>`;
    } else {
        const benimBasvurularim = D.basvurular.filter(b => b.basvuranUid === D.uid).sort((a, b) => b.zaman - a.zaman);
        html = benimBasvurularim.length ? benimBasvurularim.map(b => {
            const ilan = D.ilanlar.find(i => i.id === b.ilanId);
            const sahip = kisiBul(b.ilanSahibi) || { ad: 'Silinmiş kullanıcı', uid: b.ilanSahibi };
            const rol = ilan && (ilan.roller || [])[b.rolIndex];
            const durum = { bekliyor: '<span class="durum-cip">⏳ Bekliyor</span>', kabul: '<span class="durum-cip yesil">✓ Kabul edildi</span>', red: '<span class="durum-cip kirmizi">Reddedildi</span>', cikarildi: '<span class="durum-cip kirmizi">Ekipten çıkarıldın</span>' }[b.durum] || '';
            return `<div class="kart-kutu basvuru-satir">
                ${avatarHTML(sahip, 'a-orta')}
                <div class="basvuru-bilgi"><b>${esc(ilan ? ilan.baslik : '(İlan silinmiş)')}</b><small class="gri">${esc(sahip.ad)} · ${esc(rol ? rol.ad : '')} · ${esc(gecenZaman(b.zaman))}</small></div>
                <div class="basvuru-durum">${durum}${b.durum === 'bekliyor' ? `<button class="btn-metin" data-eylem="basvuru-geri-cek" data-id="${esc(b.id)}">Geri çek</button>` : ''}</div>
            </div>`;
        }).join('') : `<div class="bos-durum">Henüz bir ilana başvurmadın.</div>`;
    }
    yamala($('ekip-icerik'), html);
}

// --- İlan verme penceresi ---
function ilanVerAc() {
    $('ilan-formu').reset();
    $('ilan-kategori').innerHTML = ILAN_KATEGORILERI.map(k => `<option>${esc(k)}</option>`).join('');
    const yarin = new Date(Date.now() + 14 * 86400000);
    $('ilan-sontarih').value = yarin.toISOString().slice(0, 10);
    $('ilan-sontarih').min = new Date().toISOString().slice(0, 10);
    $('ilan-roller').innerHTML = '';
    rolSatiriEkle('');
    modalAc('modal-ilan');
}

function rolSatiriEkle(ad = '', kontenjan = 1) {
    const kutu = $('ilan-roller');
    if (kutu.children.length >= 6) return toast('En fazla 6 rol ekleyebilirsin.', 'bilgi');
    const satir = document.createElement('div');
    satir.className = 'rol-satiri';
    satir.innerHTML = `<input type="text" class="form-girdi rol-ad" maxlength="40" placeholder="Rol (örn: 🎨 UI Tasarımcı)" required value="${esc(ad)}">
        <input type="number" class="form-girdi rol-kontenjan" min="1" max="10" value="${esc(kontenjan)}" title="Kaç kişi?">
        <button type="button" class="ak-arac" data-eylem="rol-sil" title="Rolü kaldır"><i class="fa-solid fa-xmark"></i></button>`;
    kutu.appendChild(satir);
}

async function ilanKaydet(e) {
    e.preventDefault();
    const roller = [...document.querySelectorAll('#ilan-roller .rol-satiri')].map(s => ({
        ad: s.querySelector('.rol-ad').value.trim().slice(0, 40),
        kontenjan: Math.max(1, Math.min(10, Number(s.querySelector('.rol-kontenjan').value) || 1)),
        uyeler: []
    })).filter(r => r.ad);
    if (!roller.length) return toast('En az bir rol eklemelisin.', 'hata');
    const tarih = $('ilan-sontarih').value;
    const btn = e.submitter || e.target.querySelector('[type=submit]');
    butonYukleniyor(btn, true, 'Yayınlanıyor...');
    try {
        await db.collection('ilanlar').add({
            sahipUid: D.uid,
            baslik: $('ilan-baslik').value.trim().slice(0, 120),
            aciklama: $('ilan-aciklama').value.trim().slice(0, 1500),
            kategori: $('ilan-kategori').value,
            teknolojiler: etiketDizisi({ etiketler: $('ilan-teknolojiler').value }).join(', ').slice(0, 150),
            roller,
            sonTarih: tarih ? new Date(tarih + 'T23:59:59').getTime() : null,
            zaman: Date.now(),
            durum: 'acik'
        });
        modalKapat('modal-ilan');
        toast('İlanın yayınlandı! Başvurular gelince bildirim alacaksın.', 'basari');
        D.ekipSekme = 'tum';
        ekipCiz();
    } catch (err) {
        toast('İlan verilemedi: ' + hataMetni(err), 'hata');
    } finally {
        butonYukleniyor(btn, false);
    }
}

// --- Başvuru penceresi ---
// Başvurana ait isteğe bağlı GitHub / proje / link bilgileri (ilan sahibi görür)
function basvuruEkleriHTML(b) {
    const parcalar = [];
    const gh = guvenliUrl(b.githubLink);
    if (gh) parcalar.push(`<a class="be-cip" href="${esc(gh)}" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-github"></i> ${esc(githubKullaniciAdi(gh) || 'GitHub')}</a>`);
    (b.projeler || []).forEach(p => {
        const var_ = projeBul(projeAnahtari(b.basvuranUid, p.id));
        parcalar.push(var_
            ? `<a class="be-cip" data-eylem="proje-detay" data-anahtar="${esc(projeAnahtari(b.basvuranUid, p.id))}"><i class="fa-solid fa-laptop-code"></i> ${esc(p.baslik)}</a>`
            : `<span class="be-cip pasif" title="Proje silinmiş"><i class="fa-solid fa-laptop-code"></i> ${esc(p.baslik)}</span>`);
    });
    const ek = guvenliUrl(b.ekLink);
    if (ek) { let host = ek; try { host = new URL(ek).hostname.replace(/^www\./, ''); } catch (e) {} parcalar.push(`<a class="be-cip" href="${esc(ek)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-link"></i> ${esc(host)}</a>`); }
    return parcalar.length ? `<div class="basvuru-ekler">${parcalar.join('')}</div>` : '';
}

function basvurAc(ilanId) {
    const ilan = D.ilanlar.find(i => i.id === ilanId);
    if (!ilan) return;
    D.basvurulanIlan = ilanId;
    $('basvuru-formu').reset();
    $('basvuru-ilan-bilgi').textContent = `${(kisiBul(ilan.sahipUid) || {}).ad || ''} · ${ilan.baslik}`;
    let ilkAcik = true;
    $('basvuru-roller').innerHTML = (ilan.roller || []).map((r, i) => {
        const dolu = rolDoluMu(r);
        const html = `<label class="rol-secenek${dolu ? ' pasif' : ''}"><input type="radio" name="basvuru-rol" value="${i}" ${dolu ? 'disabled' : ''} ${!dolu && ilkAcik ? 'checked' : ''}> <span>${esc(r.ad)}</span><small>${dolu ? 'Dolu' : `${(r.kontenjan || 1) - (r.uyeler || []).length} yer boş`}</small></label>`;
        if (!dolu) ilkAcik = false;
        return html;
    }).join('');
    // İsteğe bağlı: GitHub profilden hazır gelir, kendi ArdLab projelerinden seçebilir
    $('basvuru-github').value = guvenliUrl(D.profil.sosyal && D.profil.sosyal.github) || '';
    const projeler = D.profil.projeler || [];
    $('basvuru-projeler').innerHTML = projeler.length
        ? projeler.map(p => `<label class="bp-secenek"><input type="checkbox" value="${esc(p.id)}"><span>${esc(kisaMetin(p.baslik, 40))}</span></label>`).join('')
        : '<small class="gri">Henüz projen yok. Projelerim sayfasından ekleyebilirsin.</small>';
    modalAc('modal-basvuru');
}

async function basvuruGonder(e) {
    e.preventDefault();
    const ilan = D.ilanlar.find(i => i.id === D.basvurulanIlan);
    const secili = document.querySelector('input[name="basvuru-rol"]:checked');
    if (!ilan || !secili) return toast('Bir rol seçmelisin.', 'hata');
    const ghHam = $('basvuru-github').value.trim(), linkHam = $('basvuru-link').value.trim();
    const githubLink = ghHam ? guvenliUrl(/^https?:/i.test(ghHam) ? ghHam : 'https://' + ghHam) : '';
    if (ghHam && !/github\.com\//i.test(githubLink)) return toast('GitHub linki github.com/kullanici-adi şeklinde olmalı.', 'hata');
    const ekLink = linkHam ? guvenliUrl(/^https?:/i.test(linkHam) ? linkHam : 'https://' + linkHam) : '';
    if (linkHam && !ekLink) return toast('Proje linki geçersiz.', 'hata');
    const seciliProjeler = [...document.querySelectorAll('#basvuru-projeler input:checked')].map(k => k.value);
    if (seciliProjeler.length > 3) return toast('En fazla 3 proje seçebilirsin.', 'hata');
    const projeler = seciliProjeler.map(id => (D.profil.projeler || []).find(p => p.id === id)).filter(Boolean)
        .map(p => ({ id: p.id, baslik: kisaMetin(p.baslik, 80) }));
    const btn = e.submitter || e.target.querySelector('[type=submit]');
    butonYukleniyor(btn, true, 'Gönderiliyor...');
    try {
        await db.collection('basvurular').doc(ilan.id + '__' + D.uid).set({
            ilanId: ilan.id, ilanSahibi: ilan.sahipUid, basvuranUid: D.uid,
            rolIndex: Number(secili.value), mesaj: $('basvuru-mesaj').value.trim().slice(0, 500),
            githubLink: githubLink.slice(0, 200), ekLink: ekLink.slice(0, 300), projeler,
            durum: 'bekliyor', zaman: Date.now()
        });
        bildirimGonder(ilan.sahipUid, 'basvuru', { ilanId: ilan.id, projeBaslik: kisaMetin(ilan.baslik, 70) });
        modalKapat('modal-basvuru');
        toast(`Başvurun ${(kisiBul(ilan.sahipUid) || {}).ad || 'ilan sahibine'} iletildi.`, 'basari');
    } catch (err) {
        toast(err.code === 'permission-denied' ? 'Bu ilana zaten başvurdun.' : 'Başvuru gönderilemedi: ' + hataMetni(err), 'hata');
    } finally {
        butonYukleniyor(btn, false);
    }
}

async function basvuruSonuclandir(basvuruId, sonuc) {
    const b = D.basvurular.find(x => x.id === basvuruId);
    const ilan = b && D.ilanlar.find(i => i.id === b.ilanId);
    if (!b || !ilan) return;
    try {
        if (sonuc === 'kabul') {
            const rol = (ilan.roller || [])[b.rolIndex];
            if (!rol) return toast('Bu rol artık yok.', 'hata');
            if (rolDoluMu(rol)) return toast('Bu rolün kontenjanı dolu.', 'hata');
            const roller = ilan.roller.map((r, i) => i === b.rolIndex ? { ...r, uyeler: [...new Set([...(r.uyeler || []), b.basvuranUid])] } : r);
            const toplu = db.batch();
            toplu.update(db.collection('basvurular').doc(b.id), { durum: 'kabul' });
            toplu.update(db.collection('ilanlar').doc(ilan.id), { roller });
            await toplu.commit();
        } else {
            await db.collection('basvurular').doc(b.id).update({ durum: 'red' });
        }
        bildirimGonder(b.basvuranUid, 'basvuru-sonuc', { ilanId: ilan.id, sonuc, projeBaslik: kisaMetin(ilan.baslik, 70) });
        toast(sonuc === 'kabul' ? `${(kisiBul(b.basvuranUid) || {}).ad || 'Kullanıcı'} ekibe katıldı 🎉` : 'Başvuru reddedildi.', 'basari');
    } catch (err) {
        toast('İşlem yapılamadı: ' + hataMetni(err), 'hata');
    }
}

// İlan sahibi, kabul ettiği bir kişiyi ekipten çıkarır: rolden silinir, yeri tekrar boşalır
async function ekiptenCikar(basvuruId) {
    const b = D.basvurular.find(x => x.id === basvuruId);
    const ilan = b && D.ilanlar.find(i => i.id === b.ilanId);
    if (!b || !ilan || ilan.sahipUid !== D.uid) return;
    const kisi = kisiBul(b.basvuranUid) || { ad: 'Bu kişi' };
    const rol = (ilan.roller || [])[b.rolIndex];
    if (!(await onayIste(`${kisi.ad}${rol ? ` (${rol.ad})` : ''} ekipten çıkarılsın mı? Yeri tekrar başvuruya açılır.`, 'Evet, çıkar'))) return;
    try {
        // Kişi hangi rolde olursa olsun tüm rollerden çıkarılır
        const roller = (ilan.roller || []).map(r => ({ ...r, uyeler: (r.uyeler || []).filter(u => u !== b.basvuranUid) }));
        const toplu = db.batch();
        toplu.update(db.collection('basvurular').doc(b.id), { durum: 'cikarildi' });
        toplu.update(db.collection('ilanlar').doc(ilan.id), { roller });
        await toplu.commit();
        bildirimGonder(b.basvuranUid, 'basvuru-sonuc', { ilanId: ilan.id, sonuc: 'cikarildi', projeBaslik: kisaMetin(ilan.baslik, 70) });
        toast(`${kisi.ad} ekipten çıkarıldı.`, 'basari');
    } catch (err) {
        toast('İşlem yapılamadı: ' + hataMetni(err), 'hata');
    }
}

async function basvuruGeriCek(id) {
    if (!await onayIste('Başvurunu geri çekmek istiyor musun?', 'Evet, geri çek')) return;
    try { await db.collection('basvurular').doc(id).delete(); toast('Başvurun geri çekildi.', 'basari'); }
    catch (err) { toast(hataMetni(err), 'hata'); }
}

async function ilanSil(id, yoneticiOlarak = false) {
    if (!yoneticiOlarak && !await onayIste('Bu ilanı ve tüm başvurularını silmek istiyor musun?')) return;
    const toplu = db.batch();
    toplu.delete(db.collection('ilanlar').doc(id));
    D.basvurular.filter(b => b.ilanId === id && (b.ilanSahibi === D.uid)).forEach(b => toplu.delete(db.collection('basvurular').doc(b.id)));
    await toplu.commit();
    if (!yoneticiOlarak) toast('İlan silindi.', 'basari');
}

async function ilanDurumDegistir(id, durum) {
    try { await db.collection('ilanlar').doc(id).update({ durum }); toast(durum === 'kapali' ? 'Başvurular kapatıldı.' : 'İlan yeniden açıldı.', 'basari'); }
    catch (err) { toast(hataMetni(err), 'hata'); }
}


/* =========================================================
   4. SORU-CEVAP
   sorular/{id}:  yazarUid, baslik, metin (Markdown), etiketler[], zaman, kabulCevapId
   cevaplar/{id}: soruId, soruSahibi, yazarUid, metin (Markdown), zaman
   oylar/{hedef__uid}: hedef ('soru__id' | 'cevap__id'), hedefSahip, uid, deger (1 | -1)
   ========================================================= */
function oyIndeksi() {
    D.oySay = new Map(); D.benimOy = new Map();
    for (const o of D.oylar) {
        D.oySay.set(o.hedef, (D.oySay.get(o.hedef) || 0) + (o.deger || 0));
        if (o.uid === D.uid) D.benimOy.set(o.hedef, o.deger);
    }
}
function cevapIndeksi() {
    D.cevapHarita = new Map();
    for (const c of D.cevaplar) {
        if (!D.cevapHarita.has(c.soruId)) D.cevapHarita.set(c.soruId, []);
        D.cevapHarita.get(c.soruId).push(c);
    }
}
const puan = (hedef) => D.oySay.get(hedef) || 0;

function oyKutusuHTML(hedef, sahipUid) {
    const benim = D.benimOy.get(hedef) || 0;
    const kendi = sahipUid === D.uid;
    return `<div class="oy">
        <button class="${benim === 1 ? 'aktif' : ''}" data-eylem="oy" data-hedef="${esc(hedef)}" data-sahip="${esc(sahipUid)}" data-deger="1" ${kendi ? 'disabled title="Kendi içeriğine oy veremezsin"' : 'title="Faydalı"'}><i class="fa-solid fa-caret-up"></i></button>
        <b>${puan(hedef)}</b>
        <button class="${benim === -1 ? 'aktif' : ''}" data-eylem="oy" data-hedef="${esc(hedef)}" data-sahip="${esc(sahipUid)}" data-deger="-1" ${kendi ? 'disabled' : 'title="Faydalı değil"'}><i class="fa-solid fa-caret-down"></i></button>
    </div>`;
}

async function oyVer(hedef, sahipUid, deger) {
    if (sahipUid === D.uid) return;
    const ref = db.collection('oylar').doc(hedef + '__' + D.uid);
    try {
        if (D.benimOy.get(hedef) === deger) await ref.delete();
        else await ref.set({ hedef, hedefSahip: sahipUid, uid: D.uid, deger, zaman: Date.now() });
    } catch (err) {
        toast('Oy verilemedi: ' + hataMetni(err), 'hata');
    }
}

function soruListeHTML(s) {
    const cevaplar = D.cevapHarita.get(s.id) || [];
    const yazar = kisiBul(s.yazarUid) || { ad: 'Silinmiş kullanıcı', uid: s.yazarUid };
    return `<article class="soru-satir" data-eylem="soru-ac" data-id="${esc(s.id)}">
        <div class="soru-sayilar">
            <div><b>${puan('soru__' + s.id)}</b><small>oy</small></div>
            <div class="${s.kabulCevapId ? 'cozuldu' : cevaplar.length ? 'var' : ''}"><b>${s.kabulCevapId ? '✓ ' : ''}${cevaplar.length}</b><small>cevap</small></div>
        </div>
        <div class="soru-govde">
            <h4>${esc(s.baslik)}</h4>
            <p>${esc(kisaMetin(markdownDuz(s.metin), 160))}</p>
            <div class="soru-meta">${(s.etiketler || []).map(e => `<a class="proje-etiket" data-eylem="soru-etiket" data-etiket="${esc(e)}">#${esc(e)}</a>`).join(' ')}
                <span>${avatarHTML(yazar)} ${esc(yazar.ad)} · ${esc(gecenZaman(s.zaman))}</span></div>
        </div>
    </article>`;
}

function sorularCiz() {
    document.querySelectorAll('#view-sorular .sekme-btn').forEach(b => b.classList.toggle('aktif', b.dataset.sekme === D.soruSekme));
    yamala($('soru-etiket-filtre'), D.soruEtiket
        ? `<span class="etiket-filtre"><i class="fa-solid fa-hashtag"></i>${esc(D.soruEtiket)} <button data-eylem="soru-etiket" data-etiket="" title="Filtreyi kaldır"><i class="fa-solid fa-xmark"></i></button></span>` : '');
    const ara = norm($('soru-ara').value);
    let liste = D.sorular.filter(s => (!D.soruEtiket || (s.etiketler || []).includes(D.soruEtiket))
        && (!ara || norm(s.baslik).includes(ara) || norm(s.metin).includes(ara)));
    if (D.soruSekme === 'cevapsiz') liste = liste.filter(s => !(D.cevapHarita.get(s.id) || []).length);
    if (D.soruSekme === 'cozulmemis') liste = liste.filter(s => !s.kabulCevapId);   // cevabı kabul edilmemiş tüm sorular
    if (D.soruSekme === 'cozuldu') liste = liste.filter(s => s.kabulCevapId);
    if (D.soruSekme === 'populer') liste = [...liste].sort((a, b) => puan('soru__' + b.id) - puan('soru__' + a.id) || (D.cevapHarita.get(b.id) || []).length - (D.cevapHarita.get(a.id) || []).length);
    yamala($('soru-listesi'), liste.length ? liste.map(soruListeHTML).join('')
        : `<div class="bos-durum">${ara || D.soruEtiket ? 'Aramana uygun soru bulunamadı.' : 'Henüz soru yok. Takıldığın bir yer varsa ilk soruyu sen sor!'}<br><br><button class="btn-yetenek-ekle" data-eylem="soru-sor-ac"><i class="fa-solid fa-plus"></i> Soru Sor</button></div>`);

    // Yan sütun: popüler etiketler
    const sayac = new Map();
    D.sorular.forEach(s => (s.etiketler || []).forEach(e => sayac.set(e, (sayac.get(e) || 0) + 1)));
    const ilk = [...sayac.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
    yamala($('soru-populer-etiketler'), `<h3><i class="fa-solid fa-hashtag" style="color:var(--ana-mavi);"></i> Popüler Etiketler</h3>` + (ilk.length
        ? `<div class="etiket-bulutu">${ilk.map(([e, n]) => `<a class="etiket-cip" data-eylem="soru-etiket" data-etiket="${esc(e)}">#${esc(e)} <small>${n}</small></a>`).join('')}</div>`
        : '<p class="bos-kucuk">Sorulara etiket ekledikçe burada görünür.</p>'));
}

function soruDetayCiz() {
    const s = D.sorular.find(x => x.id === D.acikSoru);
    if (!s) {
        yamala($('soru-detay'), D.sorularYuklendi ? `<div class="bos-durum">Bu soru bulunamadı veya silinmiş. <br><br><button class="btn-ikincil" data-eylem="git" data-hedef="sorular">Sorulara dön</button></div>` : '<div class="yukleniyor-kutu"><div class="spinner"></div></div>');
        $('cevap-formu').hidden = true;
        return;
    }
    $('cevap-formu').hidden = false;
    const yazar = kisiBul(s.yazarUid) || { ad: 'Silinmiş kullanıcı', uid: s.yazarUid };
    const soruBenim = s.yazarUid === D.uid;
    const cevaplar = [...(D.cevapHarita.get(s.id) || [])].sort((a, b) =>
        (b.id === s.kabulCevapId) - (a.id === s.kabulCevapId) || puan('cevap__' + b.id) - puan('cevap__' + a.id) || a.zaman - b.zaman);

    const soruHTML = `<div class="qa">
        ${oyKutusuHTML('soru__' + s.id, s.yazarUid)}
        <div class="qa-govde">
            <h2>${esc(s.baslik)}</h2>
            <div class="md-icerik">${markdownHTML(s.metin)}</div>
            <div class="qa-meta">${(s.etiketler || []).map(e => `<a class="proje-etiket" data-eylem="soru-etiket" data-etiket="${esc(e)}">#${esc(e)}</a>`).join(' ')}
                <span class="qa-kim">Soran: <a data-eylem="profil-ac" data-uid="${esc(yazar.uid)}">${avatarHTML(yazar)} <b>${esc(yazar.ad)}</b></a>${dogruTik(yazar)} · ${esc(gecenZaman(s.zaman))}</span>
                <button class="ak-arac" data-eylem="link-kopyala-soru" data-id="${esc(s.id)}" title="Linki kopyala"><i class="fa-solid fa-link"></i></button>
                ${soruBenim || D.yonetici ? `<button class="ak-arac" data-eylem="soru-sil" data-id="${esc(s.id)}" title="Soruyu sil"><i class="fa-solid fa-trash"></i></button>` : ''}
                ${!soruBenim ? `<button class="ak-arac" data-eylem="sikayet" data-tip="soru" data-id="${esc(s.id)}" data-uid="${esc(s.yazarUid)}" title="Şikayet et"><i class="fa-solid fa-flag"></i></button>` : ''}
            </div>
        </div>
    </div>`;

    const cevapHTML = cevaplar.map(c => {
        const cy = kisiBul(c.yazarUid) || { ad: 'Silinmiş kullanıcı', uid: c.yazarUid };
        const kabul = c.id === s.kabulCevapId;
        const benim = c.yazarUid === D.uid;
        return `<div class="qa cevap${kabul ? ' kabul' : ''}">
            ${oyKutusuHTML('cevap__' + c.id, c.yazarUid)}
            <div class="qa-govde">
                ${kabul ? '<span class="kabul-rozet"><i class="fa-solid fa-check"></i> Kabul edilen cevap</span>' : ''}
                <div class="md-icerik">${markdownHTML(c.metin)}</div>
                <div class="qa-meta">
                    <span class="qa-kim"><a data-eylem="profil-ac" data-uid="${esc(cy.uid)}">${avatarHTML(cy)} <b>${esc(cy.ad)}</b></a>${dogruTik(cy)} · ${esc(gecenZaman(c.zaman))}</span>
                    ${soruBenim && !benim ? (kabul
                        ? `<button class="btn-metin" data-eylem="cevap-kabul" data-id="">Kabulü kaldır</button>`
                        : `<button class="kabul-btn" data-eylem="cevap-kabul" data-id="${esc(c.id)}"><i class="fa-solid fa-check"></i> En iyi cevap seç</button>`) : ''}
                    ${benim || soruBenim || D.yonetici ? `<button class="ak-arac" data-eylem="cevap-sil" data-id="${esc(c.id)}" title="Cevabı sil"><i class="fa-solid fa-trash"></i></button>` : ''}
                    ${!benim ? `<button class="ak-arac" data-eylem="sikayet" data-tip="cevap" data-id="${esc(c.id)}" data-uid="${esc(c.yazarUid)}" data-proje="${esc(s.id)}" title="Şikayet et"><i class="fa-solid fa-flag"></i></button>` : ''}
                </div>
            </div>
        </div>`;
    }).join('');

    yamala($('soru-detay'), `<button class="btn-metin geri-don" data-eylem="git" data-hedef="sorular"><i class="fa-solid fa-arrow-left"></i> Tüm sorular</button>
        ${soruHTML}
        <h3 class="cevaplar-baslik">${cevaplar.length} Cevap ${cevaplar.length > 1 ? '<span class="gri">· en faydalıdan başlayarak</span>' : ''}</h3>
        ${cevapHTML || '<div class="bos-durum" style="padding:24px;">Henüz cevap yok. Bildiğin bir şey varsa ilk cevabı sen yaz!</div>'}`);
}

function soruSorAc() {
    $('soru-formu').reset();
    $('soru-metin')._onizlemeCiz && $('soru-metin')._onizlemeCiz();
    modalAc('modal-soru');
    setTimeout(() => $('soru-baslik').focus(), 100);
}

async function soruKaydet(e) {
    e.preventDefault();
    const baslik = $('soru-baslik').value.trim();
    if (baslik.length < 10) return toast('Başlık en az 10 karakter olmalı. Sorunu kısaca özetle.', 'hata');
    const btn = e.submitter || e.target.querySelector('[type=submit]');
    butonYukleniyor(btn, true, 'Gönderiliyor...');
    try {
        const etiketler = [...new Set(etiketDizisi({ etiketler: $('soru-etiketler').value }).map(t => norm(t).replace(/^#/, '').replace(/\s+/g, '-')))].filter(Boolean).slice(0, 5);
        const ref = await db.collection('sorular').add({
            yazarUid: D.uid, baslik: baslik.slice(0, 150), metin: $('soru-metin').value.trim().slice(0, 5000),
            etiketler, zaman: Date.now(), kabulCevapId: null
        });
        modalKapat('modal-soru');
        toast('Sorun yayınlandı! Cevap gelince bildirim alacaksın.', 'basari');
        git('soru/' + ref.id);
    } catch (err) {
        toast('Soru gönderilemedi: ' + hataMetni(err), 'hata');
    } finally {
        butonYukleniyor(btn, false);
    }
}

async function cevapKaydet(e) {
    e.preventDefault();
    const s = D.sorular.find(x => x.id === D.acikSoru);
    const metin = $('cevap-metin').value.trim();
    if (!s || !metin) return;
    const btn = e.submitter || e.target.querySelector('[type=submit]');
    butonYukleniyor(btn, true, 'Gönderiliyor...');
    try {
        await db.collection('cevaplar').add({ soruId: s.id, soruSahibi: s.yazarUid, yazarUid: D.uid, metin: metin.slice(0, 5000), zaman: Date.now() });
        bildirimGonder(s.yazarUid, 'cevap', { soruId: s.id, projeBaslik: kisaMetin(s.baslik, 70) });
        $('cevap-metin').value = '';
        $('cevap-metin').dispatchEvent(new Event('input'));
        toast('Cevabın eklendi. Teşekkürler! 🙏', 'basari');
    } catch (err) {
        toast('Cevap gönderilemedi: ' + hataMetni(err), 'hata');
    } finally {
        butonYukleniyor(btn, false);
    }
}

async function cevapKabulEt(cevapId) {
    const s = D.sorular.find(x => x.id === D.acikSoru);
    if (!s || s.yazarUid !== D.uid) return;
    try {
        await db.collection('sorular').doc(s.id).update({ kabulCevapId: cevapId || null });
        if (cevapId) {
            const c = D.cevaplar.find(x => x.id === cevapId);
            if (c) bildirimGonder(c.yazarUid, 'cevap-kabul', { soruId: s.id, projeBaslik: kisaMetin(s.baslik, 70) });
            toast('En iyi cevap seçildi ✓', 'basari');
        }
    } catch (err) {
        toast(hataMetni(err), 'hata');
    }
}

async function soruSil(id, onaySor = true) {
    const s = D.sorular.find(x => x.id === id);
    if (!s) return;
    if (onaySor && !await onayIste('Bu soruyu ve tüm cevaplarını silmek istiyor musun?')) return;
    try {
        const toplu = db.batch();
        toplu.delete(db.collection('sorular').doc(id));
        (D.cevapHarita.get(id) || []).forEach(c => toplu.delete(db.collection('cevaplar').doc(c.id)));
        await toplu.commit();
        if (onaySor) { toast('Soru silindi.', 'basari'); git('sorular'); }
    } catch (err) {
        toast('Silinemedi: ' + hataMetni(err), 'hata');
    }
}

async function cevapSil(id) {
    if (!await onayIste('Bu cevabı silmek istiyor musun?')) return;
    try {
        await db.collection('cevaplar').doc(id).delete();
        const s = D.sorular.find(x => x.kabulCevapId === id && x.yazarUid === D.uid);
        if (s) db.collection('sorular').doc(s.id).update({ kabulCevapId: null }).catch(() => {});
    } catch (err) {
        toast('Silinemedi: ' + hataMetni(err), 'hata');
    }
}


/* =========================================================
   5. AKTİVİTE HARİTASI (profilde son 53 hafta)
   Gönderi, proje, yorum, soru ve cevaplar günlere göre sayılır.
   ========================================================= */
const AY_ADLARI = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const GUN_ADLARI = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const gunAnahtari = (ms) => { const d = new Date(ms); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };

function aktiviteVerisi(kisi) {
    const gunler = new Map();
    const ekle = (zaman, tur) => {
        if (!zaman) return;
        const k = gunAnahtari(zaman);
        const g = gunler.get(k) || { toplam: 0, proje: 0, gonderi: 0, yorum: 0, soru: 0, cevap: 0 };
        g.toplam++; g[tur]++;
        gunler.set(k, g);
    };
    (kisi.projeler || []).forEach(p => ekle(projeZamani(p), 'proje'));
    D.gonderiler.forEach(g => g.yazarUid === kisi.uid && ekle(g.zaman, 'gonderi'));
    D.yorumlar.forEach(y => y.yazarUid === kisi.uid && ekle(y.zaman, 'yorum'));
    D.sorular.forEach(s => s.yazarUid === kisi.uid && ekle(s.zaman, 'soru'));
    D.cevaplar.forEach(c => c.yazarUid === kisi.uid && ekle(c.zaman, 'cevap'));
    return gunler;
}

function aktiviteHaritasiHTML(kisi) {
    const gunler = aktiviteVerisi(kisi);
    const bugun = new Date(); bugun.setHours(0, 0, 0, 0);
    const haftaGunu = (bugun.getDay() + 6) % 7;               // Pazartesi = 0
    const bas = new Date(bugun); bas.setDate(bugun.getDate() - haftaGunu - 52 * 7);

    let hucreler = '', aylar = '', oncekiAy = -1, toplam = 0, enUzun = 0, seri = 0;
    const gunToplam = [0, 0, 0, 0, 0, 0, 0];
    const d = new Date(bas);
    for (let h = 0; h < 53; h++) {
        if (d.getMonth() !== oncekiAy) { aylar += `<span style="grid-column:${h + 1}">${AY_ADLARI[d.getMonth()]}</span>`; oncekiAy = d.getMonth(); }
        for (let g = 0; g < 7; g++) {
            if (d > bugun) { hucreler += '<i class="hucre bos"></i>'; d.setDate(d.getDate() + 1); continue; }
            const v = gunler.get(gunAnahtari(d.getTime()));
            const n = v ? v.toplam : 0;
            toplam += n; gunToplam[g] += n;
            seri = n ? seri + 1 : 0; enUzun = Math.max(enUzun, seri);
            const seviye = n === 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : n <= 4 ? 3 : 4;
            const detay = v ? [['proje', '🚀', 'proje'], ['gonderi', '📝', 'gönderi'], ['yorum', '💬', 'yorum'], ['soru', '❓', 'soru'], ['cevap', '✅', 'cevap']].filter(([k]) => v[k]).map(([k, i, a]) => `${i} ${v[k]} ${a}`).join(' · ') : '';
            const tarih = `${d.getDate()} ${AY_ADLARI[d.getMonth()]} ${d.getFullYear()}`;
            hucreler += `<i class="hucre s${seviye}" data-ipucu="${esc(`${tarih} · ${n ? n + ' katkı' : 'katkı yok'}${detay ? '\n' + detay : ''}`)}"></i>`;
            d.setDate(d.getDate() + 1);
        }
    }
    // Şu anki seri: bugünden (ya da dünden) geriye kesintisiz günler
    let simdiki = 0;
    const g2 = new Date(bugun);
    if (!gunler.has(gunAnahtari(g2.getTime()))) g2.setDate(g2.getDate() - 1);
    while (gunler.has(gunAnahtari(g2.getTime()))) { simdiki++; g2.setDate(g2.getDate() - 1); }
    const enAktif = toplam ? GUN_ADLARI[gunToplam.indexOf(Math.max(...gunToplam))] : '-';

    return `<div class="kart-kutu aktivite-kart">
        <h3><i class="fa-solid fa-calendar-days" style="color:var(--koyu-mavi);"></i> Aktivite <span class="gri" style="margin-left:auto;font-size:12px;font-weight:600;">Son 12 ay</span></h3>
        <div class="isi-istat">
            <div><b>${toplam}</b>katkı</div>
            <div><b>🔥 ${enUzun} gün</b>en uzun seri</div>
            <div><b>${simdiki} gün</b>şu anki seri</div>
            <div><b>${enAktif}</b>en aktif gün</div>
        </div>
        <div class="isi-kaydir"><div class="isi-ic">
            <div class="isi-aylar">${aylar}</div>
            <div class="isi-govde"><div class="isi-gunler"><span></span><span>Pzt</span><span></span><span>Çar</span><span></span><span>Cum</span><span></span></div>
            <div class="isi-izgara">${hucreler}</div></div>
        </div></div>
        <div class="lejant">Az <i class="hucre s0"></i><i class="hucre s1"></i><i class="hucre s2"></i><i class="hucre s3"></i><i class="hucre s4"></i> Çok</div>
    </div>`;
}

// Isı haritası hücresinin üzerine gelince ipucu
function isiIpucuBagla() {
    const ip = $('isi-ipucu');
    document.addEventListener('mouseover', (e) => {
        const h = e.target.closest && e.target.closest('.hucre[data-ipucu]');
        if (!h) { ip.hidden = true; return; }
        const [ust, alt] = h.dataset.ipucu.split('\n');
        ip.innerHTML = `<b>${esc(ust)}</b>${alt ? esc(alt) : ''}`;
        ip.hidden = false;
        const r = h.getBoundingClientRect();
        const g = ip.offsetWidth;
        ip.style.left = Math.max(8, Math.min(window.innerWidth - g - 8, r.left + r.width / 2 - g / 2)) + 'px';
        ip.style.top = (r.top - ip.offsetHeight - 8) + 'px';
    });
    window.addEventListener('scroll', () => { ip.hidden = true; }, { passive: true });
}


/* =========================================================
   6. CANLI DEMO (proje detayında, projenin web sürümü)
   ========================================================= */
// Sadece https linkler; ArdLab'ın kendi adresi demo olarak gömülemez (güvenlik)
function guvenliDemoLinki(u) {
    const url = guvenliUrl(u);
    if (!url) return '';
    try {
        const x = new URL(url);
        if (x.protocol !== 'https:' && x.hostname !== 'localhost') return '';
        if (x.origin === location.origin) return '';
        return x.href;
    } catch (e) { return ''; }
}

function demoSekmeleriHTML(proje) {
    if (!guvenliDemoLinki(proje.demoLink)) return '';
    return `<div class="detay-sekmeler">
        <button class="detay-sekme ${D.detaySekme !== 'demo' ? 'aktif' : ''}" data-eylem="detay-sekme" data-sekme="aciklama"><i class="fa-solid fa-file-lines"></i> Açıklama</button>
        <button class="detay-sekme ${D.detaySekme === 'demo' ? 'aktif' : ''}" data-eylem="detay-sekme" data-sekme="demo"><span class="canli-nokta"></span> Canlı Demo</button>
    </div>`;
}

// iframe, sayfa her güncellendiğinde yeniden yüklenmesin diye ayrı bir kutuda elle yönetilir
function demoAlaniniGuncelle(proje) {
    const alan = $('demo-alani');
    const link = proje ? guvenliDemoLinki(proje.demoLink) : '';
    const goster = !!(link && D.detaySekme === 'demo' && $('modal-proje-detay').classList.contains('aktif'));
    alan.hidden = !goster;
    if (!goster) { const f = alan.querySelector('iframe'); if (f && !link) f.remove(); return; }
    $('demo-adres').textContent = link.replace(/^https?:\/\//, '');
    $('demo-yeni-sekme').href = link;
    $('demo-cerceve').classList.toggle('telefon', !!D.demoTelefon);
    $('demo-gorunum-masa').classList.toggle('aktif', !D.demoTelefon);
    $('demo-gorunum-telefon').classList.toggle('aktif', !!D.demoTelefon);
    let f = alan.querySelector('iframe');
    if (!f) {
        f = document.createElement('iframe');
        f.title = 'Canlı demo';
        f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-modals');
        f.setAttribute('referrerpolicy', 'no-referrer');
        f.setAttribute('loading', 'lazy');
        $('demo-cerceve-ic').appendChild(f);
    }
    if (f.dataset.link !== link) { f.dataset.link = link; f.src = link; }
}


/* =========================================================
   7. TANITIM SAYFASI (giriş yapmamış ziyaretçiler)
   ========================================================= */
function tanitimBaslat() {
    // Örnek aktivite haritası (sabit desen)
    const isi = $('tn-isi');
    if (isi && !isi.children.length) {
        let tohum = 11, h = '';
        for (let i = 0; i < 182; i++) {
            tohum = (tohum * 16807) % 2147483647;
            const v = (tohum / 2147483647) * (0.4 + 0.6 * (i / 182));
            h += `<i class="s${v < .2 ? 0 : v < .35 ? 1 : v < .5 ? 2 : v < .65 ? 3 : 4}"></i>`;
        }
        isi.innerHTML = h;
    }
    const hareketAz = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Ekrana giren öğeler yumuşakça belirir
    const ogeler = document.querySelectorAll('.tn-belir');
    if (hareketAz || !('IntersectionObserver' in window)) {
        ogeler.forEach(el => el.classList.add('tn-gorundu'));
    } else {
        const gozlemci = new IntersectionObserver((girdiler) => girdiler.forEach(g => {
            if (g.isIntersecting) { g.target.classList.add('tn-gorundu'); gozlemci.unobserve(g.target); }
        }), { threshold: 0.12 });
        ogeler.forEach(el => gozlemci.observe(el));
    }
    // Fareyi yumuşakça takip eden renkli ışık (dokunmatik ekranlarda ve "hareketi azalt" ayarında kapalı)
    const isik = $('tn-isik');
    if (isik && !hareketAz && window.matchMedia('(hover: hover)').matches) {
        let hx = innerWidth / 2, hy = innerHeight / 3, x = hx, y = hy, calisiyor = false;
        const adim = () => {
            x += (hx - x) * 0.08; y += (hy - y) * 0.08;
            isik.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
            if (Math.abs(hx - x) > 0.5 || Math.abs(hy - y) > 0.5) requestAnimationFrame(adim); else calisiyor = false;
        };
        const tasi = (e) => {
            if (!isik.offsetParent && getComputedStyle(isik).position !== 'fixed') return;
            hx = e.clientX; hy = e.clientY;
            isik.classList.add('aktif');
            if (!calisiyor) { calisiyor = true; requestAnimationFrame(adim); }
        };
        $('giris-sayfasi-kapsayici').addEventListener('mousemove', tasi, { passive: true });
        $('giris-sayfasi-kapsayici').addEventListener('mouseleave', () => isik.classList.remove('aktif'));
    }

    // Sitenin ekran görüntüsü kaydırdıkça eğik halinden düzleşir
    const ekran = $('tn-ekran');
    if (ekran && !hareketAz) {
        let bekliyor = false;
        const guncelle = () => {
            bekliyor = false;
            if (!ekran.offsetParent) return;          // tanıtım sayfası şu an gizli
            const r = ekran.parentElement.getBoundingClientRect();
            const p = Math.max(0, Math.min(1, (window.innerHeight - r.top) / 560));
            ekran.style.transform = `rotateX(${((1 - p) * 26).toFixed(2)}deg) scale(${(0.93 + 0.07 * p).toFixed(3)})`;
        };
        window.addEventListener('scroll', () => { if (!bekliyor) { bekliyor = true; requestAnimationFrame(guncelle); } }, { passive: true });
        window.addEventListener('resize', guncelle, { passive: true });
        window.tanitimGuncelle = guncelle;            // giriş ekranı her gösterildiğinde app.js çağırır
        guncelle();
    }
}


/* =========================================================
   DİNLEYİCİLER, EYLEMLER, BAŞLATMA
   ========================================================= */
function ozellikDinleyicileriniBaslat() {
    const belgeler = (snap) => snap.docs.map(d => ({ ...d.data(), id: d.id }));
    D.dinleyiciler.push(db.collection('ilanlar').orderBy('zaman', 'desc').limit(200).onSnapshot(snap => {
        D.ilanlar = belgeler(snap); ekraniTazele();
    }, hataYakala('ilanlar')));
    // Başvurular: benim yaptıklarım + benim ilanlarıma gelenler
    const basvuruParcalari = { ben: [], bana: [] };
    const basvurulariBirlestir = () => {
        const m = new Map();
        [...basvuruParcalari.ben, ...basvuruParcalari.bana].forEach(b => m.set(b.id, b));
        D.basvurular = [...m.values()];
        ekraniTazele();
    };
    D.dinleyiciler.push(db.collection('basvurular').where('basvuranUid', '==', D.uid).onSnapshot(snap => {
        basvuruParcalari.ben = belgeler(snap); basvurulariBirlestir();
    }, hataYakala('basvurular')));
    D.dinleyiciler.push(db.collection('basvurular').where('ilanSahibi', '==', D.uid).onSnapshot(snap => {
        basvuruParcalari.bana = belgeler(snap); basvurulariBirlestir();
    }, hataYakala('basvurular')));
    D.dinleyiciler.push(db.collection('sorular').orderBy('zaman', 'desc').limit(300).onSnapshot(snap => {
        D.sorular = belgeler(snap); D.sorularYuklendi = true; ekraniTazele();
    }, hataYakala('sorular')));
    D.dinleyiciler.push(db.collection('cevaplar').onSnapshot(snap => {
        D.cevaplar = belgeler(snap); cevapIndeksi(); ekraniTazele();
    }, hataYakala('cevaplar')));
    D.dinleyiciler.push(db.collection('oylar').onSnapshot(snap => {
        D.oylar = belgeler(snap); oyIndeksi(); ekraniTazele();
    }, hataYakala('oylar')));
}

function ozellikDurumunuSifirla() {
    Object.assign(D, { ilanlar: [], basvurular: [], sorular: [], cevaplar: [], oylar: [], sorularYuklendi: false });
    oyIndeksi(); cevapIndeksi();
    // Çıkışta GitHub erişim anahtarı da silinir
    try { sessionStorage.removeItem('ardlab_gh_oturum'); } catch (e) {}
    if (typeof GH !== 'undefined') Object.assign(GH, { durum: 'bos', repolar: [], secili: new Set(), mesaj: '' });
}

/* =========================================================
   8. İLETİŞİM FORMU (giriş yapmadan da çalışır)
   Mesajlar Firestore'daki "iletisim" koleksiyonuna yazılır ve sadece
   yöneticiler Yönetim Paneli > İletişim sekmesinden görür. (Ücretsiz Spark planı)
   ========================================================= */
const ILETISIM_KONULARI = ['Öneri', 'Hata bildirimi', 'Soru', 'Hesap / Veri talebi', 'İşbirliği', 'Diğer'];
const ILETISIM_BEKLEME = 60 * 1000;   // aynı tarayıcıdan art arda gönderim arası

function iletisimAc() {
    // Hakkında gibi başka bir pencereden açıldıysa o pencereyi kapat (arkada kalmasın)
    document.querySelectorAll('.modal-arkaplan.aktif').forEach(m => { if (m.id !== 'modal-iletisim') modalKapat(m.id); });
    $('iletisim-form-alani').hidden = false;
    $('iletisim-basarili').hidden = true;
    // Formu açan kişi değiştiyse (çıkış yapıldı / başka hesapla girildi) önceki bilgileri temizle.
    // Giriş yapmamış ziyaretçide kutular boş gelir; giriş yapmışsa adı ve e-postası hazır gelir.
    const k = typeof auth !== 'undefined' && auth.currentUser;
    const kimlik = k && D.profil ? k.uid : '';
    const form = $('iletisim-formu');
    if (form.dataset.kimlik !== kimlik) {
        form.reset();
        form.dataset.kimlik = kimlik;
        if (kimlik) {
            $('iletisim-ad').value = D.profil.ad || '';
            // Hesabın kayıtlı olduğu e-posta kullanılır (profildeki iletişim e-postası değil)
            $('iletisim-eposta').value = k.email || (gecerliEmail(D.profil.iletisimEmail) && D.profil.iletisimEmail) || '';
        }
    }
    iletisimSayacGuncelle();
    modalAc('modal-iletisim');
    setTimeout(() => ($('iletisim-ad').value ? $('iletisim-konu') : $('iletisim-ad')).focus(), 100);
}

function iletisimSayacGuncelle() {
    $('iletisim-sayac').textContent = $('iletisim-mesaj').value.length + ' / 2000';
}

async function iletisimGonder(e) {
    e.preventDefault();
    formHata('iletisim-hata', '');
    const ad = $('iletisim-ad').value.trim();
    const eposta = $('iletisim-eposta').value.trim();
    const konu = $('iletisim-konu').value;
    const mesaj = $('iletisim-mesaj').value.trim();

    if ($('iletisim-web').value) return;                         // bot tuzağına düştü: sessizce yok say
    if (ad.length < 2) return formHata('iletisim-hata', 'Lütfen adını yaz.');
    if (!gecerliEmail(eposta)) return formHata('iletisim-hata', 'Geçerli bir e-posta adresi yaz, sana buradan dönüş yapılacak.');
    if (!ILETISIM_KONULARI.includes(konu)) return formHata('iletisim-hata', 'Lütfen bir konu seç.');
    if (mesaj.length < 10) return formHata('iletisim-hata', 'Mesajın en az 10 karakter olmalı.');
    const son = Number(localStorage.getItem('ardlab_iletisim_son') || 0);
    const kalan = Math.ceil((son + ILETISIM_BEKLEME - Date.now()) / 1000);
    if (kalan > 0) return formHata('iletisim-hata', `Az önce bir mesaj gönderdin. Tekrar göndermek için ${kalan} saniye bekle.`);

    const btn = e.submitter || e.target.querySelector('[type=submit]');
    butonYukleniyor(btn, true, 'Gönderiliyor...');
    try {
        const k = auth.currentUser;
        await db.collection('iletisim').add({
            ad: ad.slice(0, 80), eposta: eposta.slice(0, 120), konu, mesaj: mesaj.slice(0, 2000),
            uid: k ? k.uid : '', zaman: Date.now(), durum: 'yeni'
        });
        localStorage.setItem('ardlab_iletisim_son', String(Date.now()));
        $('iletisim-basarili-eposta').textContent = eposta;
        $('iletisim-form-alani').hidden = true;
        $('iletisim-basarili').hidden = false;
        $('iletisim-konu').value = ''; $('iletisim-mesaj').value = ''; iletisimSayacGuncelle();
    } catch (err) {
        formHata('iletisim-hata', err.code === 'permission-denied' ? 'Mesaj gönderilemedi. Bilgileri kontrol edip tekrar dene.' : hataMetni(err));
    } finally {
        butonYukleniyor(btn, false);
    }
}

// Yönetim Paneli > İletişim sekmesi
function iletisimMesajlariHTML() {
    const liste = D.iletisim || [];
    if (!liste.length) return `<div class="bos-durum">📭 Henüz iletişim mesajı yok.</div>`;
    return liste.map(m => {
        const kisi = m.uid && kisiBul(m.uid);
        const yanit = gmailLinki(m.eposta, 'Re: ArdLab - ' + (m.konu || 'İletişim'));
        return `<div class="sikayet-karti iletisim-karti ${m.durum === 'yeni' ? 'yeni' : 'kapali'}">
            <div class="sikayet-ust"><span class="sikayet-tip">${esc(m.konu || 'Diğer')}</span> <b>${esc(m.ad)}</b>
                <a class="iletisim-eposta" href="${esc(yanit)}" target="_blank" rel="noopener noreferrer">${esc(m.eposta)}</a>
                ${m.durum === 'yeni' ? '<span class="iletisim-yeni">YENİ</span>' : ''}<small>${esc(gecenZaman(m.zaman))}</small></div>
            <div class="iletisim-metin">${esc(m.mesaj)}</div>
            <div class="sikayet-alt">
                <span>${kisi ? `Üye: <a data-eylem="profil-ac" data-uid="${esc(kisi.uid)}">${esc(kisi.ad)}</a>` : 'Ziyaretçi (giriş yapmamış)'}</span>
                <div class="sikayet-butonlar">
                    <a class="btn-ikincil btn-kucuk" href="${esc(yanit)}" target="_blank" rel="noopener noreferrer" data-eylem="iletisim-okundu" data-id="${esc(m.id)}"><i class="fa-solid fa-reply"></i> Gmail ile Yanıtla</a>
                    <button class="btn-ikincil btn-kucuk" data-eylem="iletisim-durum" data-id="${esc(m.id)}">${m.durum === 'yeni' ? '<i class="fa-solid fa-envelope-open"></i> Okundu' : '<i class="fa-solid fa-envelope"></i> Okunmadı yap'}</button>
                    <button class="btn-ikincil btn-kucuk tehlike" data-eylem="iletisim-sil" data-id="${esc(m.id)}"><i class="fa-solid fa-trash"></i> Sil</button>
                </div>
            </div>
        </div>`;
    }).join('');
}

async function iletisimDurumDegistir(id, durum) {
    const m = (D.iletisim || []).find(x => x.id === id);
    if (!m) return;
    const yeni = durum || (m.durum === 'yeni' ? 'okundu' : 'yeni');
    if (yeni === m.durum) return;
    try { await db.collection('iletisim').doc(id).update({ durum: yeni }); }
    catch (err) { toast(hataMetni(err), 'hata'); }
}

async function iletisimSil(id) {
    if (!(await onayIste('Bu iletişim mesajı kalıcı olarak silinsin mi?'))) return;
    try { await db.collection('iletisim').doc(id).delete(); toast('Mesaj silindi.', 'basari'); }
    catch (err) { toast(hataMetni(err), 'hata'); }
}

/* =========================================================
   9. GITHUB'DAN İÇE AKTAR (GitHub hesabı bağlanarak)
   Kullanıcı GitHub hesabını Firebase Authentication ile (ücretsiz) bağlar.
   GitHub'ın verdiği erişim anahtarı (token) SADECE bu sekmenin belleğinde
   (sessionStorage) tutulur; veritabanına asla yazılmaz. Sekme kapanınca silinir.
   Bağlı hesabın kendi depoları (gizliler dahil) listelenir, seçilenler proje olur:
   ad → başlık, README (yoksa açıklama) → açıklama, dil + konular → etiketler,
   depo linki → GitHub linki (gizli depoda link konmaz), website → canlı demo.
   Aynı depo iki kez eklenmez (projede "githubRepo" alanı tutulur).
   ========================================================= */
const GH = { durum: 'bos', repolar: [], secili: new Set(), mesaj: '', aktariliyor: false };
const GH_OTURUM = 'ardlab_gh_oturum';

function ghOturum() {
    try {
        const o = JSON.parse(sessionStorage.getItem(GH_OTURUM) || 'null');
        return o && o.uid === D.uid && o.token ? o : null;     // başka ArdLab hesabının oturumu kullanılamaz
    } catch (e) { return null; }
}
function ghIstek(yol, ek = {}) {
    const o = ghOturum();
    return fetch('https://api.github.com' + yol, { ...ek, headers: { Accept: 'application/vnd.github+json', ...(o ? { Authorization: 'Bearer ' + o.token } : {}), ...(ek.headers || {}) } });
}

function ghEkliMi(r) {
    return (D.profil.projeler || []).some(p => p.githubRepo === r.tamAd || (p.link && p.link === r.url));
}

function ghAktarAc() {
    GH.secili = new Set();
    ghAktarCiz();
    modalAc('modal-gh-aktar');
    if (ghOturum() && GH.durum !== 'tamam') ghDepolariGetir();
}

// GitHub hesabını bağla: GitHub girişi yoksa hesaba eklenir (link), varsa yeniden doğrulanır.
async function ghBaglan() {
    if (location.protocol === 'file:') return toast('GitHub bağlamak için siteyi bir sunucu üzerinden açmalısın.', 'hata', 6000);
    const k = auth.currentUser;
    if (!k) return;
    const saglayici = new firebase.auth.GithubAuthProvider();
    saglayici.addScope('repo');          // gizli depoları okuyabilmek için
    saglayici.addScope('read:user');
    saglayici.setCustomParameters({ allow_signup: 'false' });
    const btn = $('gh-baglan-btn');
    if (btn) butonYukleniyor(btn, true, 'GitHub açılıyor...');
    try {
        const githubBagli = k.providerData.some(p => p.providerId === 'github.com');
        let token = '';
        try {
            const sonuc = githubBagli ? await k.reauthenticateWithPopup(saglayici) : await k.linkWithPopup(saglayici);
            token = sonuc.credential && sonuc.credential.accessToken;
        } catch (err) {
            // GitHub'ın e-postası başka bir ArdLab hesabında kayıtlıysa Firebase hesabı birleştirmez,
            // ama GitHub'ın verdiği erişim iznini hatayla birlikte döndürür. Depoları okumak için
            // bu izin yeterli: GitHub girişini hesaba eklemeden devam edilir.
            const yedekToken = err && err.credential && err.credential.accessToken;
            if (!yedekToken) throw err;
            token = yedekToken;
        }
        if (!token) throw new Error('GitHub erişim izni alınamadı.');
        const kim = await fetch('https://api.github.com/user', { headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' } });
        if (!kim.ok) throw new Error('GitHub hesabı doğrulanamadı.');
        const u = await kim.json();
        sessionStorage.setItem(GH_OTURUM, JSON.stringify({ uid: D.uid, token, login: u.login, avatar: u.avatar_url || '' }));
        toast(`GitHub hesabın (@${u.login}) bağlandı.`, 'basari');
        await ghDepolariGetir();
    } catch (err) {
        if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') return;
        const mesajlar = {
            'auth/credential-already-in-use': 'Bu GitHub hesabı başka bir ArdLab hesabına bağlı.',
            'auth/account-exists-with-different-credential': 'Bu GitHub hesabının e-postası başka bir ArdLab hesabında kullanılıyor.',
            'auth/user-mismatch': 'Daha önce bağladığın GitHub hesabıyla giriş yapmalısın.',
            'auth/popup-blocked': 'Tarayıcı açılır pencereyi engelledi. Bu site için açılır pencerelere izin ver.',
            'auth/operation-not-allowed': 'GitHub girişi Firebase\'de açık değil (Authentication > Sign-in method > GitHub).'
        };
        toast(mesajlar[err.code] || ('GitHub bağlanamadı: ' + hataMetni(err)), 'hata', 7000);
    } finally {
        if (btn) butonYukleniyor(btn, false);
        ghAktarCiz();
    }
}

function ghBaglantiyiKes() {
    sessionStorage.removeItem(GH_OTURUM);
    Object.assign(GH, { durum: 'bos', repolar: [], secili: new Set(), mesaj: '' });
    ghAktarCiz();
    toast('GitHub bağlantısı bu oturumdan kaldırıldı.');
}

async function ghDepolariGetir() {
    if (!ghOturum()) { GH.durum = 'bos'; return ghAktarCiz(); }
    Object.assign(GH, { durum: 'yukleniyor', repolar: [], secili: new Set(), mesaj: '' });
    ghAktarCiz();
    try {
        // affiliation=owner → sadece kendi depoların (gizliler dahil)
        const yanit = await ghIstek('/user/repos?affiliation=owner&sort=updated&per_page=100');
        if (yanit.status === 401) { sessionStorage.removeItem(GH_OTURUM); throw new Error('GitHub oturumunun süresi doldu. Tekrar bağla.'); }
        if (yanit.status === 403 || yanit.status === 429) throw new Error('GitHub istek sınırı doldu. Biraz sonra tekrar dene.');
        if (!yanit.ok) throw new Error('GitHub yanıt vermedi (HTTP ' + yanit.status + ').');
        const veri = await yanit.json();
        GH.repolar = veri.map(r => ({
            ad: r.name, tamAd: r.full_name, aciklama: r.description || '', dil: r.language || '',
            konular: r.topics || [], yildiz: r.stargazers_count || 0, fork: !!r.fork, gizli: !!r.private,
            url: r.html_url, site: r.homepage || '', varsayilanDal: r.default_branch || 'main',
            guncelleme: Date.parse(r.pushed_at || r.updated_at) || 0
        }));
        GH.durum = 'tamam';
    } catch (err) {
        GH.durum = 'hata'; GH.mesaj = err.message || 'GitHub\'a bağlanılamadı.';
    }
    ghAktarCiz();
}

// Projelerim'deki buton: GitHub bağlıysa avatar + @kullanıcı adı, değilse "GitHub'dan İçe Aktar"
function ghButonGuncelle() {
    const btn = document.querySelector('.btn-gh-aktar');
    if (!btn) return;
    const o = ghOturum();
    const html = o
        ? `${o.avatar ? `<img src="${esc(o.avatar)}" alt="" class="gh-btn-avatar">` : '<i class="fa-brands fa-github"></i>'} @${esc(o.login)}`
        : `<i class="fa-brands fa-github"></i> GitHub'dan İçe Aktar`;
    if (btn.innerHTML !== html) btn.innerHTML = html;
    btn.title = o ? `GitHub (@${o.login}) bağlı · depolarını içe aktar` : 'GitHub hesabını bağla ve depolarını içe aktar';
    btn.classList.toggle('bagli', !!o);
}

function ghAktarCiz() {
    const o = ghOturum();
    ghButonGuncelle();
    // Üst kısım: bağlı değilse "Bağla" düğmesi, bağlıysa hesap bilgisi
    yamala($('gh-hesap'), o
        ? `<div class="gh-bagli">
                ${o.avatar ? `<img src="${esc(o.avatar)}" alt="">` : '<i class="fa-brands fa-github"></i>'}
                <div><b>@${esc(o.login)}</b><small>GitHub hesabın bağlı · gizli depolar dahil</small></div>
                <button type="button" class="btn-metin" data-eylem="gh-yenile" title="Depoları yeniden getir"><i class="fa-solid fa-rotate"></i></button>
                <button type="button" class="btn-metin tehlike" data-eylem="gh-kes">Bağlantıyı kes</button>
           </div>`
        : `<div class="gh-baglan-kutu">
                <i class="fa-brands fa-github"></i>
                <p>Depolarını görmek için GitHub hesabını bağla. Sadece <b>kendi</b> depoların listelenir, <b>gizli</b> depoların da dahil.</p>
                <button type="button" class="btn-proje-kaydet" id="gh-baglan-btn" data-eylem="gh-baglan"><i class="fa-brands fa-github"></i> GitHub Hesabını Bağla</button>
                <small>GitHub'ın izin ekranı açılır. Erişim anahtarı sadece bu sekmede tutulur, kaydedilmez.</small>
           </div>`);

    const kutu = $('gh-liste');
    const forkGoster = $('gh-fork').checked;
    const liste = GH.repolar.filter(r => forkGoster || !r.fork);
    $('gh-alt').hidden = !o || GH.durum !== 'tamam' || !liste.length;
    const secilen = [...GH.secili].filter(t => liste.some(r => r.tamAd === t)).length;
    const btn = $('gh-aktar-btn');
    btn.disabled = !secilen || GH.aktariliyor;
    if (!GH.aktariliyor) btn.innerHTML = `<i class="fa-solid fa-file-import"></i> Seçilenleri Aktar${secilen ? ` (${secilen})` : ''}`;

    if (!o || GH.durum === 'bos') return yamala(kutu, '');
    if (GH.durum === 'yukleniyor') return yamala(kutu, '<div class="yukleniyor-kutu"><div class="spinner"></div></div>');
    if (GH.durum === 'hata') return yamala(kutu, `<div class="form-mesaj hata goster" style="display:block;">${esc(GH.mesaj)}</div>`);
    if (!liste.length) return yamala(kutu, `<div class="bos-durum">${GH.repolar.length ? 'Sadece fork depolar var. Görmek için "Fork\'ları da göster"i işaretle.' : 'Bu hesapta depo yok.'}</div>`);

    const eklenebilir = liste.filter(r => !ghEkliMi(r));
    const gizliSayi = liste.filter(r => r.gizli).length;
    const ust = `<div class="gh-ust"><span>${liste.length} depo${gizliSayi ? ` (${gizliSayi} gizli)` : ''} · ${eklenebilir.length} tanesi eklenebilir</span>
        ${eklenebilir.length ? `<button type="button" class="btn-metin" data-eylem="gh-hepsi">${eklenebilir.every(r => GH.secili.has(r.tamAd)) ? 'Seçimi kaldır' : 'Hepsini seç'}</button>` : ''}</div>`;
    yamala(kutu, ust + liste.map(r => {
        const ekli = ghEkliMi(r);
        const etiketler = [r.dil, ...r.konular].filter(Boolean).slice(0, 5);
        return `<label class="gh-repo${ekli ? ' ekli' : ''}${GH.secili.has(r.tamAd) ? ' secili' : ''}" data-anahtar="${esc(r.tamAd)}">
            <input type="checkbox" class="gh-kutu" value="${esc(r.tamAd)}" ${ekli ? 'disabled' : ''} ${GH.secili.has(r.tamAd) ? 'checked' : ''}>
            <div class="gh-bilgi">
                <b>${esc(r.ad)}${r.gizli ? ' <span class="gh-gizli"><i class="fa-solid fa-lock"></i> Gizli</span>' : ''}${r.fork ? ' <small class="gri">(fork)</small>' : ''}</b>
                <p>${esc(r.aciklama || 'Açıklama yok.')}</p>
                <div class="gh-meta">${etiketler.map(t => `<span class="proje-etiket">${esc(t)}</span>`).join('')}
                    <span><i class="fa-regular fa-star"></i> ${esc(r.yildiz)}</span>
                    ${r.guncelleme ? `<span>${esc(gecenZaman(r.guncelleme))}</span>` : ''}
                    ${r.site ? '<span><i class="fa-solid fa-play"></i> demo</span>' : ''}</div>
            </div>
            ${ekli ? '<span class="gh-ekli"><i class="fa-solid fa-check"></i> Zaten ekli</span>' : ''}
        </label>`;
    }).join(''));
}

// README'yi düz Markdown olarak çeker; göreli resim/link yollarını depoya göre tam adrese çevirir.
// Gizli depoda resimler herkese görünmeyeceği için çıkarılır, depo içi linkler düz yazıya çevrilir.
async function ghReadme(r) {
    try {
        const yanit = await ghIstek(`/repos/${r.tamAd}/readme`, { headers: { Accept: 'application/vnd.github.raw' } });
        if (!yanit.ok) return '';
        let md = (await yanit.text()).trim();
        if (r.gizli) {
            md = md.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/<img\b[^>]*>/gi, '')
                   .replace(/\[([^\]]*)\]\((?!https?:|#|mailto:)[^)]*\)/g, '$1');
            return md.trim();
        }
        const ham = `https://raw.githubusercontent.com/${r.tamAd}/${r.varsayilanDal}/`;
        const sayfa = `https://github.com/${r.tamAd}/blob/${r.varsayilanDal}/`;
        md = md.replace(/(!?)\[([^\]]*)\]\((?!https?:|#|mailto:)\.?\/?([^)\s]+)\)/g, (_, resim, yazi, yol) => `${resim}[${yazi}](${resim ? ham : sayfa}${yol})`);
        // README içindeki HTML etiketlerinde de (<img src>, <a href>) göreli yolları düzelt
        md = md.replace(/\b(src|href)=(["'])(?!https?:|#|mailto:|data:)\.?\/?([^"']+)\2/gi, (_, ozn, t, yol) => `${ozn}=${t}${ozn.toLowerCase() === 'src' ? ham : sayfa}${yol}${t}`);
        return md;
    } catch (e) { return ''; }
}

async function ghAktar() {
    if (!ghOturum()) return toast('Önce GitHub hesabını bağla.', 'hata');
    const forkGoster = $('gh-fork').checked;
    const secilenler = GH.repolar.filter(r => GH.secili.has(r.tamAd) && (forkGoster || !r.fork) && !ghEkliMi(r));
    if (!secilenler.length || GH.aktariliyor) return;
    GH.aktariliyor = true;
    const btn = $('gh-aktar-btn');
    btn.disabled = true;
    const readmeKullan = $('gh-readme').checked;
    const yeniler = [];
    try {
        for (let i = 0; i < secilenler.length; i++) {
            const r = secilenler[i];
            btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Aktarılıyor ${i + 1}/${secilenler.length}`;
            let aciklama = readmeKullan ? await ghReadme(r) : '';
            if (!aciklama) aciklama = r.aciklama || `${r.ad} GitHub deposu.`;
            if (aciklama.length > 5000) aciklama = aciklama.slice(0, 4950).replace(/\s+\S*$/, '') + (r.gizli ? '\n\n…' : `\n\n… [Devamı GitHub'da](${r.url})`);
            const simdi = Date.now() + i;
            const etiketler = [...new Set([r.dil, ...r.konular].filter(Boolean))].slice(0, 6).join(', ').slice(0, 150);
            yeniler.push({
                id: 'prj_' + simdi, zaman: r.guncelleme || simdi, tarih: new Date(r.guncelleme || simdi).toLocaleDateString('tr-TR'),
                baslik: r.ad.slice(0, 80), aciklama, etiketler,
                // Gizli deponun linki başkalarında "bulunamadı" verir, bu yüzden konmaz
                link: r.gizli ? '' : guvenliUrl(r.url),
                demoLink: r.site ? guvenliDemoLinki(/^https?:/i.test(r.site) ? r.site : 'https://' + r.site) : '',
                githubRepo: r.tamAd, ...(r.gizli ? { gizliRepo: true } : {})
            });
        }
        await projeleriKaydet([...yeniler, ...(D.profil.projeler || [])]);
        GH.secili = new Set();
        toast(`${yeniler.length} proje GitHub'dan aktarıldı 🎉`, 'basari');
        modalKapat('modal-gh-aktar');
        aktifSayfayiCiz();
    } catch (err) {
        toast('Aktarılamadı: ' + hataMetni(err), 'hata', 6000);
    } finally {
        GH.aktariliyor = false;
        ghAktarCiz();
    }
}

const OZELLIK_EYLEMLERI = {
    'gh-aktar-ac': () => ghAktarAc(),
    'gh-aktar': () => ghAktar(),
    'gh-baglan': () => ghBaglan(),
    'gh-kes': () => ghBaglantiyiKes(),
    'gh-yenile': () => ghDepolariGetir(),
    'gh-hepsi': () => {
        const forkGoster = $('gh-fork').checked;
        const eklenebilir = GH.repolar.filter(r => (forkGoster || !r.fork) && !ghEkliMi(r));
        const hepsiSecili = eklenebilir.every(r => GH.secili.has(r.tamAd));
        eklenebilir.forEach(r => hepsiSecili ? GH.secili.delete(r.tamAd) : GH.secili.add(r.tamAd));
        ghAktarCiz();
    },
    'iletisim-ac': () => { menuleriKapat(); iletisimAc(); },
    'iletisim-durum': (el) => iletisimDurumDegistir(el.dataset.id),
    'iletisim-okundu': (el) => { window.open(el.href, '_blank', 'noopener'); iletisimDurumDegistir(el.dataset.id, 'okundu'); },
    'iletisim-sil': (el) => iletisimSil(el.dataset.id),
    'gizlilik-ac': () => {
        modalAc('modal-sartlar');
        const kutu = document.querySelector('#modal-sartlar .modal-kutu'), h = $('gizlilik-bolumu');
        kutu.scrollTop = 0;
        kutu.scrollTop = h.getBoundingClientRect().top - kutu.getBoundingClientRect().top - 12;   // pencere görünür olduğu an hesaplanır
    },
    'geri-git': () => { if (history.length > 1) history.back(); else git('anasayfa'); },
    'kod-kopyala': (el) => kodKopyala(el),
    'kod-ekle': (el) => kodSablonuEkle(el.dataset.alan),
    'md-arac': (el) => mdAracUygula(el.dataset.alan, el.dataset.tur),

    'ekip-sekme': (el) => { D.ekipSekme = el.dataset.sekme; if (D.aktifSayfa !== 'ekip') git('ekip'); else ekipCiz(); },
    'ekip-kategori': (el) => { D.ekipKategori = el.dataset.kategori; ekipCiz(); },
    'ilan-ver-ac': () => ilanVerAc(),
    'rol-ekle': () => rolSatiriEkle(),
    'rol-sil': (el) => { if ($('ilan-roller').children.length > 1) el.closest('.rol-satiri').remove(); },
    'basvur-ac': (el) => basvurAc(el.dataset.id),
    'basvuru-kabul': (el) => basvuruSonuclandir(el.dataset.id, 'kabul'),
    'basvuru-red': (el) => basvuruSonuclandir(el.dataset.id, 'red'),
    'basvuru-geri-cek': (el) => basvuruGeriCek(el.dataset.id),
    'ekipten-cikar': (el) => ekiptenCikar(el.dataset.id),
    'ilan-sil': (el) => ilanSil(el.dataset.id).catch(err => toast(hataMetni(err), 'hata')),
    'ilan-kapat': (el) => ilanDurumDegistir(el.dataset.id, 'kapali'),
    'ilan-ac': (el) => ilanDurumDegistir(el.dataset.id, 'acik'),

    'soru-sor-ac': () => soruSorAc(),
    'soru-ac': (el) => git('soru/' + el.dataset.id),
    'soru-sekme': (el) => { D.soruSekme = el.dataset.sekme; sorularCiz(); },
    'soru-etiket': (el) => { D.soruEtiket = el.dataset.etiket || null; if (D.aktifSayfa !== 'sorular') git('sorular'); else sorularCiz(); },
    'oy': (el) => oyVer(el.dataset.hedef, el.dataset.sahip, Number(el.dataset.deger)),
    'cevap-kabul': (el) => cevapKabulEt(el.dataset.id),
    'cevap-sil': (el) => cevapSil(el.dataset.id),
    'soru-sil': (el) => soruSil(el.dataset.id),
    'link-kopyala-soru': (el) => panoyaKopyala(location.href.split('#')[0] + '#soru/' + el.dataset.id, 'Sorunun linki kopyalandı!'),

    'tanitim-git': (el) => { const h = $(el.dataset.hedef); if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    'detay-sekme': (el) => { D.detaySekme = el.dataset.sekme; detayCiz(); },
    'demo-gorunum': (el) => { D.demoTelefon = el.dataset.gorunum === 'telefon'; detayCiz(); }
};

function ozellikleriBaslat() {
    Object.assign(EYLEMLER, OZELLIK_EYLEMLERI);
    if (typeof KONSOL_EYLEMLERI !== 'undefined') { Object.assign(EYLEMLER, KONSOL_EYLEMLERI); konsolBaslat(); }
    Object.assign(D, { ekipSekme: 'tum', ekipKategori: 'Tümü', soruSekme: 'yeni', soruEtiket: null, detaySekme: 'aciklama', demoTelefon: false });
    ozellikDurumunuSifirla();

    if (window.DOMPurify) {
        // Markdown içindeki linkler yeni sekmede ve güvenli açılsın
        DOMPurify.addHook('afterSanitizeAttributes', (n) => {
            if (n.tagName === 'A' && n.getAttribute('href')) { n.setAttribute('target', '_blank'); n.setAttribute('rel', 'noopener noreferrer nofollow'); }
        });
    }
    $('iletisim-formu').addEventListener('submit', iletisimGonder);
    $('gh-fork').addEventListener('change', ghAktarCiz);
    $('gh-liste').addEventListener('change', (e) => {
        if (!e.target.classList.contains('gh-kutu')) return;
        e.target.checked ? GH.secili.add(e.target.value) : GH.secili.delete(e.target.value);
        ghAktarCiz();
    });
    $('iletisim-mesaj').addEventListener('input', iletisimSayacGuncelle);
    $('ilan-formu').addEventListener('submit', ilanKaydet);
    $('basvuru-formu').addEventListener('submit', basvuruGonder);
    $('soru-formu').addEventListener('submit', soruKaydet);
    $('cevap-formu').addEventListener('submit', cevapKaydet);
    $('soru-ara').addEventListener('input', () => sorularCiz());
    mdOnizlemeBagla('proje-aciklama', 'proje-aciklama-onizleme');
    mdOnizlemeBagla('soru-metin', 'soru-metin-onizleme');
    mdOnizlemeBagla('cevap-metin', 'cevap-metin-onizleme');
    isiIpucuBagla();
    tanitimBaslat();
}
