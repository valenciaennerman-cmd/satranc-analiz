import { tasSvg, tasCiz, taslarDefs, alinanTaslarVeFark, TAS_SIRA } from './taslar.js';
import { SINIF, rozet, rozetIc, rozetDefs, ikon } from './ikonlar.js';
import { Tahta, okYolu } from './tahta.js';
import { san, tarih, sayi, cumle } from './turkce.js';
import { maclariGetir, hamleleriAc, sonucYaz, adCoz, KaynakHatasi, kapaliHata, pgnMacCoz, lichessMacGetir, pgnLink, linkPgn } from './kaynaklar.js';
import { acilisBul } from './acilis.js';
import { siniflaBir, isabet, say, SIRA, olasilik } from './siniflar.js';
import { acikla, devamYazi } from './aciklama.js';
import { topluAnaliz, motorSec, motoruKapat, tekAnaliz } from './motor.js';
import { ORNEKLER } from './ornek.js';
import { Chess } from './satranc.js';
import { profilOku, profilKur, eslesmeBul, pgnKimlik, varsayilanAvatar } from './profil.js';
import { eloHesapla, evreKarnesi, bosEvreNeden } from './performans.js';
import { cezaVaryasyonu, izleyiciBaslat } from './izle.js';
import { ozetModalAc } from './ozet-karti.js';
import { SerbestAnaliz } from './serbest.js';
import { BulmacaOturum, bulmacaKuyrugu } from './bulmaca.js';
import { clkSerisi, saatKocluk, saatYaz, kalanSure } from './saat.js';

const DEVAM_SINIF = ['hatali', 'yanlis', 'vahim']; // İnce Hata ?!, Hata ?, Vahim Hata ??
const TEHDIT_SINIF = ['hatali', 'yanlis', 'vahim'];

const $ = id => document.getElementById(id), kok = document.documentElement;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const oku = (k, v) => { try { return JSON.parse(localStorage.getItem('sa:' + k)) ?? v; } catch { return v; } };
const yaz = (k, v) => { try { localStorage.setItem('sa:' + k, JSON.stringify(v)); return true; } catch { return false; } };
const TEMA = { ahsap: ['Klasik ahşap', '#214A37'], gece: ['Gece', '#0B1130'], kar: ['Kar', '#FFFFFF'] };
const DERIN = { en: 8, cok: 24 };
const ayar = { tema: 'ahsap', motor: 'oto', derinlik: 16, kaynak: 'chesscom', ad: '', tehdit: true, ...oku('ayar', {}) };
if (!TEMA[ayar.tema]) ayar.tema = 'ahsap';
ayar.derinlik = Math.min(DERIN.cok, Math.max(DERIN.en, +ayar.derinlik || 16));
const ayarYaz = () => yaz('ayar', ayar);
let maclar = [], O = null, is = null, nereden = 'maclar', hata = null, bekle = false; // O: açık oyun
const tahta = new Tahta($('tahta'));

/* ---- serbest analiz ve bulmaca durumu ---- */
const serbest = new SerbestAnaliz();
let serbestSayac = 0, serbestBekliyor = false, serbestAbort = null, serbestCizilen = null;
const serbestOnbellek = new Map(); // fen -> motor sonucu
let bulmaca = null, bulmacaDurum = ''; // BulmacaOturum | null
let tehditGoster = ayar.tehdit !== false;
const aktifFen = () => !O ? null : bulmaca?.aktif ? bulmaca.konum.fen : serbest.aktif ? serbest.fen : O.fenler[O.no];
const modSinif = () => { $('analiz').classList.toggle('serbest', serbest.aktif); $('analiz').classList.toggle('bulmaca', !!bulmaca?.aktif); };

/* ---- tema ---- */
function temaKur() {
  kok.dataset.tema = ayar.tema; document.querySelector('meta[name=theme-color]').content = TEMA[ayar.tema][1];
  listeCiz(); temaListe(); if (O) hepsiniCiz();
}
const KESIT = [['k', 'b', 0, 0], ['p', 'b', 1, 0], ['r', 'b', 0, 1], ['n', 'w', 1, 1], ['q', 'w', 0, 2], ['b', 'w', 1, 2]];
function temaListe() {
  $('temalar').innerHTML = Object.entries(TEMA).map(([k, [ad]]) => `<button type="button" data-tema="${k}" aria-pressed="${k === ayar.tema}"><svg viewBox="0 0 200 300" aria-hidden="true"><rect class="kacik" width="200" height="300"/><path class="kkoyu" d="M100 0h100v100h-100ZM0 100h100v100h-100ZM100 200h100v100h-100Z"/>${KESIT.map(([t, r, x, y]) => `<g transform="translate(${x * 100} ${y * 100})">${tasCiz(k, t, r)}</g>`).join('')}</svg><span>${ad}</span></button>`).join('');
}
$('temalar').onclick = e => { const b = e.target.closest('button'); if (b) { ayar.tema = b.dataset.tema; ayarYaz(); temaKur(); $('temalar').querySelector(`[data-tema=${ayar.tema}]`).focus({ preventScroll: true }); } };

/* ---- gezinme (geri tuşu çalışsın diye adres çapası) ---- */
const EKRAN = ['maclar', 'analiz', 'rapor', 'ayarlar'];
function goster() {
  onizlemeDurdur(false);
  const h = location.hash.slice(1);
  if (h.startsWith('lichess=') || h.startsWith('pgn=')) { paylasimAc(h); return; }
  let e = h; if (!EKRAN.includes(e) || ((e === 'analiz' || e === 'rapor') && !O)) e = 'maclar';
  const onceki = EKRAN.find(x => !$(x).hidden); if (e === 'ayarlar' && onceki !== 'ayarlar') nereden = onceki;
  EKRAN.forEach(x => { $(x).hidden = x !== e; });
  if (e === 'maclar') { if (is) { is.durdur(); is = null; } listeCiz(); }
  if (e === 'analiz') { listeAc(false); devamEt(); analizCiz(); }
  if (e === 'rapor') { devamEt(); raporCiz(); }
  if (e === 'ayarlar') ayarCiz();
  scrollTo(0, 0);
}
const git = e => { if (location.hash.slice(1) === e) goster(); else location.hash = e; };
addEventListener('hashchange', goster);
document.addEventListener('click', e => { const b = e.target.closest('[data-git]'); if (b) git(b.dataset.git); });
$('ayargeri').onclick = () => git(nereden);
document.querySelectorAll('[data-ikon]').forEach(b => { b.innerHTML = ikon(b.dataset.ikon); });

/* ---- maç listesi ---- */
const SITE = { chesscom: 'Chess.com', lichess: 'Lichess' }, obur = () => ayar.kaynak === 'lichess' ? 'chesscom' : 'lichess';
const sekmeCiz = () => document.querySelectorAll('[data-kaynak]').forEach(b => b.setAttribute('aria-pressed', b.dataset.kaynak === ayar.kaynak));
function listeCiz() {
  const kendi = maclar.length > 0, l = kendi ? maclar : ORNEKLER, ozet = oku('ozet', {}), hal = bekle ? 'yukle' : hata ? 'hata' : kendi ? 'liste' : 'ilk';
  $('maclar').dataset.hal = hal; $('maclar').classList.toggle('ornekli', ['kapali', 'mac'].includes(hata?.tur)); $('ad').setAttribute('aria-invalid', String(hal === 'hata' && ['yok', 'ad'].includes(hata.tur)));
  if (hal === 'yukle') {
    $('listead').textContent = `${SITE[ayar.kaynak]} maçların getiriliyor`;
    $('liste').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8].map(n => `<div class="iskelet" aria-hidden="true"><svg viewBox="0 0 100 100"><path d="M0 0H50V50H100V100H50V50H0Z"/><path d="M50 0H100V50H50V100H0V50H50Z"/></svg><div><i style="width:${92 + n * 17 % 40}px"></i><i style="width:${150 + n * 23 % 50}px"></i></div><i></i></div>`).join(''); return;
  }
  if (hal === 'hata') hataCiz(); if (hal === 'ilk') ilkCiz();
  $('listead').textContent = kendi ? `Son ${maclar.length} maç` : 'Hemen denemek için klasik maçlar';
  $('liste').innerHTML = l.map((m, i) => {
    const rakip = m.ben === 'w' ? m.siyah : m.beyaz, s = sonucYaz(m.kazanan, m.ben), iz = ozet[m.id], renk = m.ben === 'w' ? 'Beyaz oynadın' : 'Siyah oynadın';
    return `<button type="button" class="mac" data-no="${i}"><span class="kare ${m.ben}">${tasSvg(ayar.tema, 'k', m.ben, m.ornek ? {} : { etiket: renk })}</span><span class="orta"><span><b>${m.ornek ? `${esc(m.beyaz.ad)} – ${esc(m.siyah.ad)}` : esc(rakip.ad)}</b>${rakip.puan ? `<i>${esc(rakip.puan)}</i>` : ''}</span><span class="alt">${m.ornek ? `${esc(m.tempo)} ${m.yil}` : `${esc(m.tempo)}, ${tarih(m.tarih)}`}</span></span><span class="sag">${m.ornek ? '<b>1-0</b>' : `<b class="${s === 'Kazandın' ? 'kazandi' : s === 'Kaybettin' ? 'kaybetti' : 'berabere'}">${s}</b>`}${iz ? `<small>İsabet <b>%${sayi(iz)}</b></small>` : '<small class="et">Analiz et</small>'}</span></button>`;
  }).join('');
}
function hataCiz() {
  const h = hata, dugme = ['yok', 'bos'].includes(h.tur) ? `<button type="button" class="cizgili" data-ara="obur">${SITE[obur()]} üzerinde ara</button>` : ['cok', 'ag', 'yanit'].includes(h.tur) ? '<button type="button" class="cizgili" data-ara="ayni">Yeniden dene</button>' : '';
  const ek = h.tur === 'yok' ? ` Hesabın ${SITE[obur()]} üzerindeyse aynı adı orada ara.` : '';
  const y = `<svg viewBox="0 0 342 214" aria-hidden="true"><path class="yer" d="M0 190H342"/><ellipse class="golge" cx="172" cy="193" rx="112" ry="7"/><g transform="translate(318 83) rotate(106) scale(2.1)">${tasCiz(ayar.tema, 'p', 'w')}</g></svg><h2>${esc(h.baslik)}</h2><p>${esc(h.metin + ek)}</p>${dugme}`;
  if ($('hata').dataset.icerik !== y) { $('hata').dataset.icerik = y; $('hata').innerHTML = y; }
}
function ilkCiz() {
  const t = (k, r, x, y) => `<g transform="translate(${x * 130} ${y * 130}) scale(1.3)">${tasCiz(ayar.tema, k, r)}</g>`;
  $('ilk').innerHTML = `<svg viewBox="0 0 390 390" aria-hidden="true"><rect class="kacik" width="390" height="390"/><path class="kkoyu" d="M130 0h130v130h-130ZM0 130h130v130h-130ZM260 130h130v130h-130ZM130 260h130v130h-130Z"/><path class="iz" d="M0 260h130v130h-130ZM130 0h130v130h-130Z"/><rect x="135" y="5" width="120" height="120" fill="none" stroke="${SINIF.vahim.renk}" stroke-width="10"/>${t('n', 'w', 1, 0)}${t('k', 'b', 2, 2)}${t('p', 'b', 0, 0)}<g transform="scale(1.3)"><path class="ok" d="${okYolu([0, 200], [200, 100])}"/></g><g transform="translate(224 8) scale(1.9)">${rozetIc('vahim', 1.6)}</g></svg><div><h2>Nerede hata yaptın, ne oynamalıydın?</h2><p>Kullanıcı adını yaz, son 20 maçın gelsin. Birini seçince her hamlen incelenir.</p></div>`;
}
// Form kullanılmaz: korumalı çerçeveler form göndermeyi sessizce engelliyor, düğme tepkisiz kalıyordu.
async function getir() {
  if (bekle) return; const y = $('ad').value.trim(); if (!y) { $('aduyari').textContent = 'Önce kullanıcı adını yaz.'; $('ad').focus(); return; }
  const { ad, kaynak } = adCoz(y); $('aduyari').textContent = ''; $('ad').value = ayar.ad = ad; if (kaynak) ayar.kaynak = kaynak; ayarYaz(); sekmeCiz(); $('ad').blur();
  if (globalThis.SA_ONIZLEME) { hata = kapaliHata(); listeCiz(); return; }
  hata = null; bekle = true; $('getir').disabled = true; listeCiz();
  try { const m = await maclariGetir(ayar.kaynak, ad); maclar = m; yaz('liste', m); }
  catch (h) { if (!(h instanceof KaynakHatasi)) console.error(h); hata = h instanceof KaynakHatasi ? h : new KaynakHatasi('yanit', 'Beklenmeyen bir yanıt geldi', 'Biraz sonra yeniden dene.'); }
  finally { bekle = false; $('getir').disabled = false; listeCiz(); }
}
const kaynakSec = k => { ayar.kaynak = k; ayarYaz(); sekmeCiz(); };
$('ara').onclick = e => { const b = e.target.closest('[data-kaynak]'); if (b && !bekle) kaynakSec(b.dataset.kaynak); };
$('ad').oninput = () => { ayar.ad = $('ad').value.trim(); $('aduyari').textContent = ''; $('ad').setAttribute('aria-invalid', 'false'); ayarYaz(); };
$('ad').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); getir(); } };
$('getir').onclick = getir;
$('hata').onclick = e => { const b = e.target.closest('[data-ara]'); if (!b) return; if (b.dataset.ara === 'obur') kaynakSec(obur()); getir(); scrollTo(0, 0); };
$('liste').onclick = e => { const b = e.target.closest('.mac'); if (b) oyunAc((maclar.length ? maclar : ORNEKLER)[+b.dataset.no]); };

/* ---- PGN yükleme modalı ---- */
function pgnModalAc() {
  const modal = $('pgn-modal'); modal.hidden = false;
  modal.innerHTML = `<div class="modal-ic" role="dialog" aria-modal="true" aria-label="PGN yükle">
    <header class="modal-bas"><h2>PGN Yükle</h2><button type="button" class="ib" id="pgn-kapat" aria-label="Kapat">&#10005;</button></header>
    <p class="ipucu">Chess.com, Lichess ya da başka bir kaynaktan kopyaladığın PGN metnini yapıştır; maç doğrudan analiz edilsin.</p>
    <textarea id="pgn-metin" class="pgn-metin" rows="9" spellcheck="false" placeholder="[Event &quot;...&quot;]&#10;1. e4 e5 2. Nf3 ..."></textarea>
    <p id="pgn-hata" class="pgn-hata" role="alert"></p>
    <button type="button" class="ana" id="pgn-analiz">Analiz Et</button>
  </div>`;
  const kapat = () => { modal.hidden = true; };
  $('pgn-kapat').onclick = kapat;
  modal.onclick = e => { if (e.target === modal) kapat(); };
  $('pgn-analiz').onclick = () => {
    try { const mac = pgnMacCoz($('pgn-metin').value); kapat(); hata = null; oyunAc(mac); }
    catch (x) { $('pgn-hata').textContent = x instanceof KaynakHatasi ? x.metin : 'PGN okunamadı.'; }
  };
  $('pgn-metin').focus();
}
$('pgn-dugme').onclick = pgnModalAc;

/* ---- oyun ve analiz ---- */
function oyunAc(mac, kal) {
  const olmaz = metin => { hata = new KaynakHatasi('mac', 'Bu maç açılamadı', metin); listeCiz(); scrollTo(0, 0); };
  let h; try { h = hamleleriAc(mac); } catch (x) { console.error(x); return olmaz('Maçın hamleleri okunamadı. Başka bir maç seç.'); } if (!h.length) return olmaz('Bu maçta hiç hamle oynanmamış. Başka bir maç seç.');
  is?.durdur(); is = null; onizlemeDurdur(false); serbestTemizle(); bulmaca = null; const fenler = h.map(m => m.after);
  const kimlik = pgnKimlik(mac), eslesme = eslesmeBul(profilOku(), kimlik.beyaz, kimlik.siyah);
  O = { mac, h, kimlik, eslesme, fenler: [h[0].before, ...fenler], acilis: acilisBul(fenler), konum: Array(h.length + 1).fill(null), sonuc: Array(h.length).fill(null), no: 0, ters: eslesme ? eslesme.renk === 'b' : mac.ben === 'b', tur: motorSec(ayar.motor), derinlik: ayar.derinlik, bitti: false, indirme: null, metin: {}, saat: clkSerisi(mac.pgn) };
  const son = h[h.length - 1]; if (son.san.endsWith('#')) O.konum[h.length] = { bitti: 'mat' }; else if (bitmis(son.after)) O.konum[h.length] = { bitti: 'berabere' };
  onbellekten(); if (!kal) git('analiz'); return true;
}
const bitmis = f => { const c = new Chess(f); return c.isStalemate() || c.isInsufficientMaterial(); };
const anahtar = () => `a:${O.mac.id}:${O.tur}:${O.derinlik}`;
function onbellekten() { const v = oku(anahtar(), null); if (v?.length === O.konum.length) { O.konum = v; tumSinif(); O.bitti = O.sonuc.every(Boolean); } }
function onbellege() { let l = oku('sira', []); const k = anahtar(); l = l.filter(x => x !== k); l.push(k); while (l.length > 40) localStorage.removeItem('sa:' + l.shift()); while (!yaz(k, O.konum) && l.length > 1) localStorage.removeItem('sa:' + l.shift()); yaz('sira', l); }
function tumSinif() { O.sonuc.fill(null); for (let i = 0; i < O.h.length; i++) O.sonuc[i] = siniflaBir(i, O.h, O.konum, O.acilis.sayi, O.sonuc[i - 1]); O.metin = {}; }
function devamEt() {
  if (!O || O.bitti || is) return; const oyun = O, kitap = O.acilis.sayi; O.hata = '';
  const isler = O.konum.map((k, i) => k ? null : { no: i, fen: O.fenler[i], derinlik: i < kitap ? Math.min(10, O.derinlik) : O.derinlik }).filter(Boolean);
  is = topluAnaliz(isler, {
    ilerle(p) { if (O !== oyun) return; O.indirme = p; durumYaz(); },
    sonuc(i, r) { if (O !== oyun || !r.satirlar.length) return; O.konum[i] = r; for (let k = Math.max(0, i - 1); k <= Math.min(i + 1, O.h.length - 1); k++) { O.sonuc[k] = siniflaBir(k, O.h, O.konum, kitap, O.sonuc[k - 1]); delete O.metin[k]; } cizSonra(); },
    bitti(t) { if (O !== oyun) return; is = null; O.tur = t; tumSinif(); O.bitti = O.sonuc.every(Boolean); if (!O.bitti) O.hata = 'Bazı hamleler analiz edilemedi.'; else { onbellege(); const a = isabet(O.h, O.sonuc), av = a?.[oyuncuRengi()]; if (av != null) { const z = oku('ozet', {}); z[O.mac.id] = Math.round(av * 10) / 10; yaz('ozet', z); } } hepsiniCiz(); },
    hata(x) { if (O !== oyun) return; console.error(x); is = null; O.hata = 'Bulut analizine ulaşılamadı. İnternet bağlantını kontrol edip yeniden dene.'; hepsiniCiz(); },
  }); durumYaz();
}
let bekliyor = false; const cizSonra = () => { if (!bekliyor) { bekliyor = true; setTimeout(() => { bekliyor = false; if (O) hepsiniCiz(); }, 120); } };

/* ---- çizim ---- */
const hepsiniCiz = () => { if (!$('analiz').hidden) analizCiz(); if (!$('rapor').hidden) raporCiz(); };
const skor = () => O.mac.kazanan === 'w' ? '1-0' : O.mac.kazanan === 'b' ? '0-1' : '½-½';
function durumYaz() {
  const p = O.konum.filter(Boolean).length / O.konum.length, surer = !O.bitti, yuzde = Math.round((O.indirme ?? p) * 100);
  const y = O.hata ? 'Durdu' : O.bitti ? `${O.mac.ornek ? `${esc(O.mac.tempo)} ${O.mac.yil}` : tarih(O.mac.tarih)}, <b>${skor()}</b>` : `Analiz %${yuzde}`;
  document.querySelectorAll('.durumyazi').forEach(x => { x.innerHTML = y; x.classList.toggle('suruyor', surer); });
  document.querySelectorAll('.cubuk').forEach(x => { x.hidden = !surer || !!O.hata; x.setAttribute('aria-valuenow', yuzde); x.firstChild.style.transform = `scaleX(${yuzde / 100})`; });
  $('analiz').dataset.durum = O.hata ? 'hata' : O.bitti ? 'bitti' : 'suruyor';
}
function acilisAd() { const { eco, isim } = O.acilis; if (!isim) return ['Maç analizi', '']; const [aile, ...v] = isim.split(': '), alt = v.join(': '); return /Gambiti$/.test(alt) ? [alt, `${eco} ${aile}`] : [aile, `${eco} ${alt}`.trim()]; }
const puanYaz = (k, sira) => { if (k.bitti) return k.bitti === 'mat' ? (sira === 'w' ? '0-1' : '1-0') : '½'; const s = k.satirlar[0], y = sira === 'w' ? 1 : -1; if (s.mat !== undefined) return (s.mat * y > 0 ? 'M' : '−M') + Math.abs(s.mat); const v = s.cp * y / 100, m = Math.abs(v); return m < .05 ? '0,0' : (v > 0 ? '+' : '−') + sayi(m); };
const beyazW = (k, sira) => { if (!k) return null; if (k.bitti) return k.bitti === 'mat' ? (sira === 'w' ? 0 : 1) : .5; const w = olasilik(k.satirlar[0]); return sira === 'w' ? w : 1 - w; };
const siraAt = i => O.fenler[i].split(' ')[1], hamleNo = i => `${Math.ceil(i / 2)}${i % 2 ? '.' : '...'}`;
// Oyuncu çubukları: avatar/takma ad + kalan süre (varsa) + isabet.
// Alınan taşlar (rakip rengin küçük SVG'leri, üst üste binik) + yalnız önde olan tarafa +puan.
function materyalIc(mat, r) {
  const tasRenk = r === 'w' ? 'b' : 'w'; // alınan taşlar rakibin taşlarıdır
  let s = '';
  for (const t of TAS_SIRA) for (let i = 0; i < mat[r][t]; i++) s += `<span class="tas ${tasRenk}">${tasSvg(ayar.tema, t, tasRenk)}</span>`;
  const onde = r === 'w' ? mat.fark > 0 : mat.fark < 0;
  if (onde) s += `<b class="malzeme-fark">+${Math.abs(mat.fark)}</b>`;
  return s;
}
function materyalGuncelle(fen) {
  if (!O || !fen) return;
  const mat = alinanTaslarVeFark(fen);
  document.querySelectorAll('#oyuncu-ust .alinan-taslar, #oyuncu-alt .alinan-taslar').forEach(sp => { sp.innerHTML = materyalIc(mat, sp.dataset.renk); });
}
function oyuncuCiz(yuzde, { isabet = true, saat = true } = {}) {
  const mat = alinanTaslarVeFark(aktifFen() || O.fenler[O.no]);
  const oy = r => {
    const ad = r === 'w' ? O.kimlik.beyaz : O.kimlik.siyah, puan = r === 'w' ? O.kimlik.wElo : O.kimlik.bElo;
    const ben = O.eslesme?.renk === r, pr = ben ? profilOku() : null;
    const sol = ben ? `<img class="oyuncu-avatar" src="${pr.avatar || varsayilanAvatar}" alt=""><b>${esc(pr.takmaAd || ad)}</b><span class="alt-ad">${esc(ad)}${puan ? ' · ' + esc(puan) : ''}</span>` : `${tasSvg(ayar.tema, 'k', r, { kenar: true })}<b>${esc(ad)}</b><span>${puan ? esc(puan) : 'Reyting yok'}</span>`;
    const alinanKutu = `<span class="alinan-taslar" data-renk="${r}">${materyalIc(mat, r)}</span>`;
    let saatKutu = '';
    if (saat && O.saat) { const k = kalanSure(O.saat, O.h, O.no, r); if (k != null) saatKutu = `<span class="oyuncu-saat${k < 10 ? ' dusuk' : ''}">${saatYaz(k)}</span>`; }
    const isabetKutu = isabet ? `<span class="is">İsabet</span><b>${yuzde ? '%' + sayi(yuzde[r]) : '…'}</b>` : '';
    return `${sol}${alinanKutu}${saatKutu}${isabetKutu}`;
  };
  $('oyuncu-ust').innerHTML = oy(O.ters ? 'w' : 'b'); $('oyuncu-alt').innerHTML = oy(O.ters ? 'b' : 'w');
}
let cizilen = null;
function analizCiz() {
  if (onizleme) { durumYaz(); return; } // devam önizlemesi sürerken tahta bozulmaz
  if (bulmaca?.aktif) { bulmacaCiz(); return; }
  if (serbest.aktif) { serbestCiz(); return; }
  modSinif();
  durumYaz(); const i = O.no, h = O.h[i - 1], s = O.sonuc[i - 1], a = i ? (O.metin[i - 1] ??= s && acikla(i - 1, O.h, O.konum, O.sonuc, O.acilis.adHamle[i - 1])) : null, k = O.konum[i];
  const adim = cizilen?.O === O && i - cizilen.i === 1 ? [h.from, h.to] : cizilen?.O === O && i - cizilen.i === -1 ? [O.h[i].to, O.h[i].from] : null; cizilen = { O, i };
  [$('baslik').textContent, $('altbaslik').textContent] = acilisAd();
  let tehdit = null;
  if (tehditGoster && s && TEHDIT_SINIF.includes(s.sinif) && O.konum[i]?.satirlar?.[0]?.uci?.[0]) { const u = O.konum[i].satirlar[0].uci[0]; tehdit = [u.slice(0, 2), u.slice(2, 4)]; }
  tahta.ciz({ fen: O.fenler[i], tema: ayar.tema, ters: O.ters, son: h && [h.from, h.to], ok: a?.iyi && [a.iyi.from, a.iyi.to], tehdit, sinif: s?.sinif || 'sirada', hareket: adim, etiket: h ? `son hamle ${hamleNo(i)}${san(h.san)}` : 'başlangıç konumu' });
  const w = beyazW(k, siraAt(i)), d = $('deger'), [b, y] = d.children;
  if (w !== null) { const p = puanYaz(k, siraAt(i)); b.style.height = w * 100 + '%'; y.textContent = p.length > 4 ? p.replace(/,\d$/, '') : p; y.className = ((w >= .5) !== O.ters ? 'alt ' : 'ustte ') + (w >= .5 ? 'kk' : 'ak'); d.setAttribute('aria-label', `Değerlendirme ${p}, beyazın kazanma şansı %${Math.round(w * 100)}`); $('gyuzde').textContent = '%' + Math.round(w * 100); }
  d.classList.toggle('ters', O.ters);
  oyuncuCiz(O.bitti ? isabet(O.h, O.sonuc) : null);
  kartCiz(i, h, s, a); grafikCiz($('grafik'), i); $('gkaydir').max = O.h.length; $('gkaydir').value = i; $('gkaydir').setAttribute('aria-valuetext', h ? hamleNo(i) + san(h.san) : 'Başlangıç'); hamleListe(i);
  $('bulmaca-dugme').disabled = !O.bitti;
  tusDurum();
}
function tusDurum() {
  const sb = serbest.aktif, i = sb ? serbest.no : O.no, son = sb ? serbest.adimlar.length : O.h.length;
  document.querySelectorAll('.tuslar [data-is]').forEach(x => { const t = x.dataset.is; x.disabled = t === 'ilk' ? i === 0 : t === 'geri' ? (sb ? false : i === 0) : (t === 'ileri' || t === 'son') ? i === son : false; });
}
const OKCUK = '<svg viewBox="0 0 18 12" aria-hidden="true"><path d="M1 6H16M11.5 1.5L16 6L11.5 10.5"/></svg>';
function kartCiz(i, h, s, a) {
  const bas = (r, ust, alt, sag = '') => `<div class="kbas">${rozet(r)}<div class="kad"><h2>${ust}</h2>${alt ? `<span>${alt}</span>` : ''}</div>${sag}</div>`; let y;
  if (O.hata) y = `<div class="kgovde">${bas('sirada', 'Analiz durdu')}<p>${O.hata}</p><button type="button" class="ana" data-is="yeniden">Yeniden dene</button></div>`;
  else if (!i) y = `<div class="kgovde">${bas('kitap', 'Başlangıç konumu')}<p>${O.acilis.isim ? `Açılış: ${O.acilis.isim}. ` : ''}${O.bitti ? 'Sonraki düğmesiyle maçı baştan gez.' : 'Hamleler sırayla inceleniyor; beklemeden gezebilirsin.'}</p></div>`;
  else if (!s) y = `<div class="kgovde">${bas('sirada', hamleNo(i) + san(h.san), 'Sırada')}<p>Bu hamle henüz incelenmedi. Sıra gelince açıklaması burada görünecek.</p></div>`;
  else {
    const p0 = puanYaz(O.konum[i - 1], siraAt(i - 1)), p1 = puanYaz(O.konum[i], siraAt(i));
    const saatNot = O.saat ? saatKocluk(O.saat, i - 1, s.sinif) : '';
    y = `<div class="kgovde">${bas(s.sinif, hamleNo(i) + san(h.san), SINIF[s.sinif].ad, `<div class="degisim" role="img" aria-label="Değerlendirme ${p0} iken ${p1} oldu"><span>${p0}</span>${OKCUK}<b>${p1}</b></div>`)}<p>${a.metin}${saatNot ? ` <span class="saat-not">${saatNot}</span>` : ''}</p></div>` + (a.iyi ? `<div class="iyi"><div><small>Daha iyi</small><strong>${a.iyi.no}${a.iyi.san}</strong></div><p>${cumle(a.iyi.neden)}.</p></div>` : '');
    if (DEVAM_SINIF.includes(s.sinif)) y += `<div class="devam-dugmeler"><button type="button" class="cizgili" data-devam="ceza">Sonucunu Gör (Cezayı İzle)</button><button type="button" class="cizgili" data-devam="dogru">Doğrusunu Gör</button></div>`;
  }
  const k = $('kart'); if (kartCiz.y !== y) { kartCiz.y = y; k.innerHTML = y; } tasmaBak();
}
const tasmaBak = () => { const g = $('kart').firstElementChild; if (g) g.classList.toggle('tasan', g.scrollHeight > g.clientHeight + 3 && g.scrollTop + g.clientHeight < g.scrollHeight - 3); };
$('kart').addEventListener('scroll', tasmaBak, true);

// Şerit ve liste oyun başına bir kez kurulur; sonra yalnız değişen rozetler ve seçili hamle güncellenir.
let kurulu = null;
function hamleListe(i) {
  if (kurulu !== O) {
    kurulu = O; const dugme = (k, no) => `<button type="button" data-n="${k + 1}">${no}</button>`, r = '<svg class="rozet" viewBox="0 0 24 24" aria-hidden="true"><use/></svg>';
    $('serit').innerHTML = O.h.map((m, k) => dugme(k, `${k % 2 ? '' : `<i>${k / 2 + 1}.</i>`}<span>${san(m.san)}</span>${r}`)).join('');
    let l = ''; for (let k = 0; k < O.h.length; k += 2) l += `<div class="hs"><span>${k / 2 + 1}.</span>${dugme(k, `${r}<span>${san(O.h[k].san)}</span>`)}${O.h[k + 1] ? dugme(k + 1, `${r}<span>${san(O.h[k + 1].san)}</span>`) : '<span></span>'}</div>`;
    $('hamleler').innerHTML = l; hamleListe.sinif = []; hamleListe.i = null;
  }
  O.sonuc.forEach((s, k) => { const c = s?.sinif || 'sirada'; if (hamleListe.sinif[k] === c) return; hamleListe.sinif[k] = c; document.querySelectorAll(`#analiz [data-n="${k + 1}"]`).forEach(b => { b.querySelector('use').setAttribute('href', '#r-' + c); b.setAttribute('aria-label', `${hamleNo(k + 1)}${san(O.h[k].san)}, ${SINIF[c].ad}`); }); });
  const s = O.sonuc[i - 1]; $('seritad').innerHTML = i ? `${hamleNo(i)}${san(O.h[i - 1].san)} <span>${SINIF[s?.sinif || 'sirada'].ad}</span>` : 'Başlangıç konumu';
  if (hamleListe.i !== i) { hamleListe.i = i; document.querySelectorAll('#analiz [data-n][aria-current]').forEach(b => b.removeAttribute('aria-current')); document.querySelectorAll(`#analiz [data-n="${i}"]`).forEach(b => b.setAttribute('aria-current', 'true')); ortala(); }
}
function ortala() {
  const t = $('serit'), l = $('hamleler'), a = t.querySelector('[aria-current]'), b = l.querySelector('[aria-current]');
  t.scrollLeft = a ? a.offsetLeft - (t.clientWidth - a.offsetWidth) / 2 : 0; l.scrollTop = b ? b.offsetTop - (l.clientHeight - 46) / 2 : 0;
}
function listeAc(ac) { $('analiz').classList.toggle('acik', ac); $('listeac').innerHTML = ikon(ac ? 'kapat' : 'liste'); $('listeac').setAttribute('aria-expanded', ac); $('listeac').setAttribute('aria-label', ac ? 'Hamle listesini kapat' : 'Bütün hamle listesini aç'); if (kurulu) { ortala(); if (!ac) { grafikCiz($('grafik'), O.no); tasmaBak(); } } }
$('listeac').onclick = () => listeAc(!$('analiz').classList.contains('acik'));

const NOKTA = ['muhtesem', 'harika', 'hatali', 'yanlis', 'vahim', 'kacirilan'], BUYUK = ['muhtesem', 'vahim', 'kacirilan'];
function grafikCiz(el, secili) {
  const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return; const n = O.h.length, v = O.konum.map((k, i) => beyazW(k, siraAt(i))), pay = Math.max(3, H * .04), rapor = secili === undefined;
  const X = i => 5 + i / n * (W - 10), Y = p => H - pay - p * (H - 2 * pay), sinir = (y, r) => Math.max(r, Math.min(H - r, y)), eksik = v.indexOf(null), son = eksik < 0 ? n : Math.max(0, eksik - 1), f = x => x.toFixed(1);
  let d = `M${f(X(0))} ${H}`; for (let i = 0; i <= son; i++) d += `L${f(X(i))} ${f(Y(v[i] ?? .5))}`; d += `L${f(X(son))} ${H}Z`;
  let nk = '', ig = ''; O.sonuc.forEach((s, k) => {
    const i = k + 1; if (!s || i > son || !NOKTA.includes(s.sinif) || i === secili) return; const x = X(i), y = Y(v[i]);
    if (rapor && BUYUK.includes(s.sinif)) ig += `<g transform="translate(${f(Math.min(W - 18, Math.max(0, x - 9)))} ${f(sinir(y, 10) - 9)}) scale(.75)">${rozetIc(s.sinif, 2)}</g>`;
    else nk += `<path class="gn" fill="${SINIF[s.sinif].renk}" d="${SINIF[s.sinif].kare ? `M${f(x - 3.6)} ${f(y - 3.6)}h7.2v7.2h-7.2Z` : `M${f(x - 4)} ${f(y)}a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z`}"/>`;
  });
  if (secili) { const s = O.sonuc[secili - 1]; ig = `<path class="gi" d="M${f(X(secili))} 0V${H}"/>${nk}<g transform="translate(${f(X(secili) - 9)} ${f(sinir(Y(v[secili] ?? .5), 9) - 9)}) scale(.75)">${rozetIc(s?.sinif || 'sirada', 2)}</g>`; nk = ''; }
  el.firstElementChild.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="height:${H}px" role="img" aria-label="Beyazın kazanma olasılığı grafiği"><path class="ga" d="${d}"/><path class="go" d="M0 ${H / 2}H${W}"/>${son < n ? `<rect class="gb" x="${f(X(son))}" width="${f(W - X(son))}" height="${f(H)}"/>` : ''}${nk}${ig}</svg>`;
}
function raporCiz() {
  durumYaz(); const a = O.bitti ? isabet(O.h, O.sonuc) : null, c = say(O.h, O.sonuc), kz = O.mac.kazanan, T = ayar.tema;
  const kisi = r => { const p = r === 'w' ? O.mac.beyaz : O.mac.siyah; return `<div><b class="kisi">${esc(p.ad)}</b><span>${r === 'w' ? 'Beyaz' : 'Siyah'}, ${!kz ? 'berabere' : kz === r ? 'kazandı' : 'kaybetti'}</span><strong>${a ? '%' + sayi(a[r]) : '…'}</strong><span>isabet</span></div>`; };
  const sah = (r, d) => `<g transform="${d}">${tasCiz(T, 'k', r, true)}</g>`, y = kz === 'b' ? 'b' : 'w', m = kz ? 'translate(166 83) rotate(97) scale(.85)' : 'translate(76 52)', ayakta = kz ? 'translate(-19 21) scale(1.34)' : 'translate(-4 52)';
  $('yuzdeler').innerHTML = `${kisi('w')}<svg viewBox="0 0 172 152" role="img" aria-label="${kz ? `${y === 'w' ? 'Beyaz' : 'Siyah'} şah ayakta, ${y === 'w' ? 'siyah' : 'beyaz'} şah devrilmiş` : 'İki şah da ayakta'}"><ellipse class="golge" cx="86" cy="142" rx="82" ry="5"/><g${y === 'b' ? ' transform="translate(172 0) scale(-1 1)"' : ''}>${sah(y === 'w' ? 'b' : 'w', m)}${sah(y, ayakta)}</g></svg>${kisi('b')}`;
  const [ad, alt] = acilisAd(); $('acilisadi').innerHTML = `${rozet('kitap')}<div><b>${O.acilis.isim ? ad : 'Kitap dışı açılış'}</b>${O.hata ? `<span>${O.hata}</span>` : alt ? `<span>${alt}</span>` : ''}</div>`;
  grafikCiz($('grafik2'));
  const enCok = Math.max(1, ...SIRA.flatMap(s => [c.w[s] || 0, c.b[s] || 0])), birim = Math.min(8, 56 / enCok), h = (n = 0, s) => `<td><div><b${n ? '' : ' class="sifir"'}>${n}</b>${n ? `<i style="width:${Math.max(2, n * birim).toFixed(1)}px;background:${SINIF[s].renk}"></i>` : ''}</div></td>`;
  $('tablo').innerHTML = `<table><thead><tr><th scope="col">Beyaz</th><th scope="col">Hamle sınıfı</th><th scope="col">Siyah</th></tr></thead><tbody>${SIRA.map(s => `<tr>${h(c.w[s], s)}<th scope="row"><div>${rozet(s)}${SINIF[s].ad}</div></th>${h(c.b[s], s)}</tr>`).join('')}</tbody></table>`;
  eloRozetCiz(); karneCiz(); bulmacaRaporDugme(); $('ozet-dugme').disabled = !O.bitti;
}
// Eşit iki sütunlu ELO kartı: Beyaz | ayırıcı | Siyah, aynı büyük punto; kullanıcı tarafında "Sen" etiketi.
function eloRozetCiz() {
  const el = $('elo-rozet'), ben = oyuncuRengi();
  const taraf = (r, elo, ad) => {
    const sen = ben === r;
    const deger = elo == null ? '—' : elo;
    return `<div class="elo-taraf${sen ? ' sen' : ''}"><span class="elo-ad">${r === 'w' ? 'Beyaz' : 'Siyah'} · ${esc(ad)}${sen ? ' <b class="elo-sen">Sen</b>' : ''}</span><b class="elo-deger">${deger}</b></div>`;
  };
  if (!O.bitti) { el.innerHTML = `<div class="elo-kart"><span>Tahmini Maç ELO'su</span><div class="elo-izgara">${taraf('w', '…', O.kimlik.beyaz)}<i class="elo-ayrac"></i>${taraf('b', '…', O.kimlik.siyah)}</div><p>Analiz tamamlanınca hesaplanır.</p></div>`; return; }
  const elo = eloHesapla(O.h, O.sonuc, O.konum, O.fenler, { w: O.kimlik.wElo, b: O.kimlik.bElo });
  const not = elo.yetersiz ? 'ELO tahmini için hamle sayısı yetersiz.' : 'İki tarafın tahmini maç ELO\'su eşit ölçekle gösterilir.';
  el.innerHTML = `<div class="elo-kart"><span>Tahmini Maç ELO'su</span><div class="elo-izgara">${taraf('w', elo.w, O.kimlik.beyaz)}<i class="elo-ayrac"></i>${taraf('b', elo.b, O.kimlik.siyah)}</div><p>${not}</p></div>`;
}
function karneCiz() {
  const el = $('karne');
  if (!O.bitti) { el.innerHTML = ''; return; }
  const karne = evreKarnesi(O.h, O.sonuc, O.konum, O.fenler, oyuncuRengi(), O.acilis.sayi);
  const matla = !!O.h.length && O.h[O.h.length - 1].san.endsWith('#');
  const evreler = [['Açılış', 'acilis'], ['Oyun Ortası', 'ortasi'], ['Oyun Sonu', 'sonu']];
  el.innerHTML = `<h2>Üç Evre Karnesi</h2><div class="karne-izgara">${evreler.map(([ad, k]) => { const e = karne[k]; return `<div class="karne-hucre"><span>${ad}</span>${e ? `<b class="harf harf-${e.harf[0]}">${e.harf}</b><i>%${Math.round(e.yuzde)}</i><p>${e.not}</p>` : `<b class="harf bos">—</b><p>${bosEvreNeden(k, O.h.length, matla)}</p>`}</div>`; }).join('')}</div>`;
}
function ozetVeri() {
  const renk = oyuncuRengi(), obur = renk === 'w' ? 'b' : 'w', pr = profilOku();
  const elo = eloHesapla(O.h, O.sonuc, O.konum, O.fenler, { w: O.kimlik.wElo, b: O.kimlik.bElo });
  const a = isabet(O.h, O.sonuc), karne = evreKarnesi(O.h, O.sonuc, O.konum, O.fenler, renk, O.acilis.sayi), c = say(O.h, O.sonuc);
  const parlak = (c[renk].muhtesem || 0) + (c[renk].harika || 0);
  const hata = (c[renk].hatali || 0) + (c[renk].yanlis || 0) + (c[renk].vahim || 0) + (c[renk].kacirilan || 0);
  const grafik = O.fenler.map((f, i) => beyazW(O.konum[i], siraAt(i)));
  const [aad] = acilisAd();
  return { avatar: pr.avatar, takmaAd: pr.takmaAd || (renk === 'w' ? O.kimlik.beyaz : O.kimlik.siyah), rakipAd: obur === 'w' ? O.kimlik.beyaz : O.kimlik.siyah, sonucYazi: skor(), acilisAdi: O.acilis.isim ? aad : 'Kitap dışı açılış', elo: elo[renk], eloYetersiz: elo.yetersiz, isabet: a ? a[renk] : null, karne, parlak, hata, grafik, kazanan: O.mac.kazanan, renk };
}
function eslesmeYenile() {
  if (!O) return;
  O.eslesme = eslesmeBul(profilOku(), O.kimlik.beyaz, O.kimlik.siyah);
  if (O.eslesme) O.ters = O.eslesme.renk === 'b';
  hepsiniCiz();
}

/* ---- ayarlar ---- */
function ayarCiz() {
  $('motorlar').innerHTML = `<div class="bulut-bilgi"><b>Bulut motoru (Zero-WASM)</b><small>Cihazına motor indirilmez. Üç katman: ≤7 taşta Syzygy tablebase, Lichess hazır derin bulut, ardından chess-api.com ve stockfish.online topluluk motorları (round-robin). Konumlar önbelleğe alınır; hız sınırına takılmamak için eşzamanlı istek 2'dir.</small></div>`;
  const d = ayar.derinlik, k = $('derinlik'); k.value = d; k.style.setProperty('--f', (d - DERIN.en) / (DERIN.cok - DERIN.en) * 100 + '%'); $('derinyazi').textContent = d;
  $('derinnot').textContent = d < 13 ? 'Daha hızlı; topluluk motorları sığ arar, ince taktikler kaçabilir.' : d < 19 ? 'Çoğu maç için iyi denge.' : 'Daha derin arama; topluluk API\'lerinde belirgin uzayabilir.';
  $('yeniden').hidden = !(O && nereden !== 'maclar' && d !== O.derinlik);
  const pr = profilOku();
  $('profil-ozet').innerHTML = `<img src="${pr.avatar || varsayilanAvatar}" alt=""><div><b>${esc(pr.takmaAd || 'Takma ad yok')}</b><span>${pr.lichess ? 'Lichess: ' + esc(pr.lichess) : 'Lichess adı yok'}${pr.chesscom ? ' · Chess.com: ' + esc(pr.chesscom) : ''}</span></div>`;
}
$('derinlik').oninput = () => { ayar.derinlik = +$('derinlik').value; ayarYaz(); ayarCiz(); };

/* ---- devam önizlemesi (Neden hata?) ---- */
const oyuncuRengi = () => O.eslesme?.renk ?? (O.ters ? 'b' : 'w');
let onizleme = null; // { izleyici, tur }
function onizlemeDurdur(ciz = true) {
  if (!onizleme) return;
  onizleme.izleyici?.durdur(); onizleme = null;
  $('onizleme-band').hidden = true;
  if (ciz && O) analizCiz();
}
async function devamBaslat(tur) {
  if (!O || serbest.aktif || bulmaca?.aktif) return;
  const i = O.no; if (i < 1) return;
  const s = O.sonuc[i - 1];
  onizlemeDurdur(false);
  let basFen, uciler, etiket;
  if (tur === 'ceza') {
    if (!DEVAM_SINIF.includes(s?.sinif)) return;
    basFen = O.fenler[i]; uciler = O.konum[i]?.satirlar?.[0]?.uci || []; etiket = 'Önizleme: Hatanın Cezası';
    if (uciler.length < 3) { const r = await tekAnaliz(basFen, O.derinlik); if (!O || O.no !== i) return; if (r?.satirlar?.[0]?.uci?.length) uciler = r.satirlar[0].uci; }
  } else {
    basFen = O.fenler[i - 1]; uciler = O.konum[i - 1]?.satirlar?.[0]?.uci || []; etiket = 'Önizleme: Doğru Hamle';
  }
  let adimlar = cezaVaryasyonu(basFen, uciler, 4);
  if (!adimlar.length) { const c = new Chess(basFen), y = c.moves({ verbose: true }); if (y.length) adimlar = [{ fen: y[0].after, from: y[0].from, to: y[0].to, san: y[0].san }]; }
  if (!adimlar.length || !O) return;
  $('onizleme-band').hidden = false; $('onizleme-etiket').textContent = etiket; $('onizleme-hamle').textContent = '';
  onizleme = { tur, izleyici: null };
  onizleme.izleyici = izleyiciBaslat({
    adimlar, araMs: 800,
    adimCiz(adim) { if (!onizleme || !O) return; tahta.ciz({ fen: adim.fen, tema: ayar.tema, ters: O.ters, son: [adim.from, adim.to], sinif: 'sirada', hareket: [adim.from, adim.to], etiket: `${etiket} ${san(adim.san)}` }); $('onizleme-hamle').textContent = san(adim.san); materyalGuncelle(adim.fen); },
  });
}
document.addEventListener('click', e => { const b = e.target.closest('[data-devam]'); if (b && O) devamBaslat(b.dataset.devam); });
$('onizleme-don').onclick = () => onizlemeDurdur();

/* ---- serbest analiz (kendi hamleni dene) ---- */
function serbestTemizle() { serbest.sifirla(); serbestSayac++; serbestAbort?.abort(); serbestAbort = null; serbestBekliyor = false; serbestCizilen = null; }
function serbestCik(hedef) { if (!serbest.aktif) return; const kok = serbest.kok.no; serbestTemizle(); O.no = hedef ?? kok; cizilen = null; analizCiz(); }
function serbestOyna(from, to, terfi) {
  if (!O) return false;
  if (!serbest.aktif) {
    const kokNo = O.no, gercek = O.h[kokNo] || null;
    serbest.dalAc(kokNo, O.fenler[kokNo]);
    const r = serbest.oyna(from, to, terfi, gercek);
    if (!r) { serbest.sifirla(); return false; }
    if (r.birles) { serbest.sifirla(); hamleGit(kokNo + 1); return true; }
  } else if (!serbest.oyna(from, to, terfi, null)) return false;
  serbestCizilen = null; serbestYenile(); return true;
}
function serbestYenile() { modSinif(); serbestCiz(); if (!serbestOnbellek.has(serbest.fen)) serbestMotorCagir(); }
async function serbestMotorCagir() {
  const fen = serbest.fen, id = ++serbestSayac;
  serbestAbort?.abort(); const ac = new AbortController(); serbestAbort = ac;
  serbestBekliyor = true; serbestCiz();
  let r = null; try { r = await tekAnaliz(fen, ayar.derinlik, ac.signal); } catch { /* sağlayıcı hatası */ }
  if (id !== serbestSayac || !serbest.aktif || serbest.fen !== fen) return; // eski istek yeni konumu ezmesin
  serbestBekliyor = false;
  if (r) serbestOnbellek.set(fen, r);
  serbestCiz();
}
function serbestGecmisYazi() {
  const kok = serbest.kok.fen.split(' '); let no = +kok[5], s = '';
  serbest.adimlar.slice(0, serbest.no).forEach((m, i) => { s += (m.color === 'w' ? `${no}.` : i ? '' : `${no}...`) + san(m.san) + ' '; if (m.color === 'b') no++; });
  return s.trim();
}
function serbestCiz() {
  modSinif(); durumYaz();
  const fen = serbest.fen, son = serbest.sonHamle, sira = fen.split(' ')[1], r = serbestOnbellek.get(fen) || null;
  let ok = null; if (r?.satirlar?.[0]?.uci?.[0]) { const u = r.satirlar[0].uci[0]; ok = [u.slice(0, 2), u.slice(2, 4)]; }
  const hareket = serbestCizilen !== serbest.no && son ? [son.from, son.to] : null; serbestCizilen = serbest.no;
  [$('baslik').textContent, $('altbaslik').textContent] = ['Serbest Analiz', 'Kendi hamleni dene'];
  tahta.ciz({ fen, tema: ayar.tema, ters: O.ters, son: son && [son.from, son.to], ok, sinif: 'sirada', hareket, etiket: son ? `Serbest analiz ${san(son.san)}` : 'Serbest analiz kök konumu' });
  const d = $('deger'), [b, y] = d.children;
  if (r) { const k = { satirlar: r.satirlar }, w = beyazW(k, sira), p = puanYaz(k, sira); b.style.height = w * 100 + '%'; y.textContent = p.length > 4 ? p.replace(/,\d$/, '') : p; y.className = ((w >= .5) !== O.ters ? 'alt ' : 'ustte ') + (w >= .5 ? 'kk' : 'ak'); d.setAttribute('aria-label', `Serbest analiz değerlendirmesi ${p}`); $('gyuzde').textContent = '%' + Math.round(w * 100); }
  else { b.style.height = '50%'; y.textContent = '…'; y.className = 'ustte kk'; $('gyuzde').textContent = '…'; }
  d.classList.toggle('ters', O.ters);
  oyuncuCiz(null, { isabet: false });
  const gecmis = serbestGecmisYazi();
  let govde;
  if (r) { const p = puanYaz({ satirlar: r.satirlar }, sira), devam = devamYazi(fen, r.satirlar[0].uci, 6); govde = `<p><b>Motor değerlendirmesi: ${p}</b>${devam ? ` · En iyi devam: ${devam}` : ''}</p>`; }
  else govde = `<p>${serbestBekliyor ? 'Motor değerlendiriyor…' : 'Motor değerlendirmesi alınamadı.'}</p>`;
  const alinan = { w: [], b: [] }; serbest.adimlar.slice(0, serbest.no).forEach(m => { if (m.captured) alinan[m.color].push(m.captured); });
  const alinanYazi = ['w', 'b'].filter(r => alinan[r].length).map(r => `<span class="serbest-alinan">${r === 'w' ? 'Beyaz' : 'Siyah'} aldı: ${alinan[r].map(t => tasSvg(ayar.tema, t, r === 'w' ? 'b' : 'w')).join('')}</span>`).join('');
  $('kart').innerHTML = `<div class="kgovde"><div class="kbas">${rozet('sirada')}<div class="kad"><h2>Serbest Analiz</h2><span>${son ? san(son.san) : 'Kök konum'}</span></div></div>${govde}${gecmis ? `<p class="serbest-gecmis">${gecmis}</p>` : ''}${alinanYazi}<button type="button" class="ana serbest-don" data-serbest="don">Gerçek Maça Dön</button></div>`;
  tasmaBak(); hamleListe(O.no); tusDurum();
}
function serbestGeri() { const r = serbest.geri(); if (!r) return; if (r.cik) { serbestTemizle(); O.no = r.no; cizilen = null; analizCiz(); } else serbestYenile(); }
function serbestIleri() { if (serbest.ileri()) serbestYenile(); }
document.addEventListener('click', e => { const b = e.target.closest('[data-serbest]'); if (b && b.dataset.serbest === 'don') serbestCik(); });

/* ---- bulmaca modu (Hatalarımı Çöz) ---- */
function bulmacaSayisi() { return O?.bitti ? bulmacaKuyrugu(O.h, O.sonuc, O.konum, oyuncuRengi()).length : 0; }
function bulmacaRaporDugme() {
  const el = $('bulmaca-rapor'); if (!el) return;
  const n = bulmacaSayisi();
  el.hidden = !O.bitti;
  el.disabled = !n;
  el.innerHTML = n ? `Hatalarımı Çöz (${n} Konum)` : 'Hatasız maç çıkardın!';
  el.classList.toggle('hatasiz', !n);
}
function bulmacaBaslat() {
  if (!O?.bitti) return;
  const q = bulmacaKuyrugu(O.h, O.sonuc, O.konum, oyuncuRengi());
  if (!q.length) { bildirim('Bu maçta düzeltilecek hata yok — harika!'); return; }
  serbestTemizle(); onizlemeDurdur(false);
  bulmaca = new BulmacaOturum(q); bulmacaDurum = '';
  O.ters = q[0].renk === 'b';
  git('analiz'); bulmacaCiz();
}
function bulmacaCik() { if (!bulmaca) return; bulmaca = null; bulmacaDurum = ''; O.ters = O.eslesme ? O.eslesme.renk === 'b' : O.mac.ben === 'b'; modSinif(); cizilen = null; analizCiz(); }
function bulmacaCiz() {
  modSinif(); durumYaz();
  const k = bulmaca.konum;
  [$('baslik').textContent, $('altbaslik').textContent] = [`Bulmaca ${bulmaca.i + 1} / ${bulmaca.toplam}`, 'En iyi hamleyi bul'];
  tahta.ciz({ fen: k.fen, tema: ayar.tema, ters: k.renk === 'b', sinif: 'sirada', etiket: `Bulmaca ${bulmaca.i + 1}, en iyi hamleyi bul` });
  if (bulmaca.ipucu) tahta.ipucuGoster(k.enIyiUci.slice(0, 2));
  $('deger').classList.toggle('ters', O.ters);
  oyuncuCiz(null, { isabet: false, saat: false });
  const durumYazi = bulmacaDurum || 'Burada maçta hata yaptın. Tahtada en iyi hamleyi oyna.';
  $('kart').innerHTML = `<div class="kgovde"><div class="kbas">${rozet('sirada')}<div class="kad"><h2>Bulmaca ${bulmaca.i + 1} / ${bulmaca.toplam}</h2><span>${k.renk === 'w' ? 'Beyaz' : 'Siyah'} oynar</span></div></div><p class="bulmaca-durum">${durumYazi}</p><div class="devam-dugmeler"><button type="button" class="cizgili" data-bulmaca="ipucu">İpucu</button><button type="button" class="cizgili" data-bulmaca="cozum">Çözümü Göster</button><button type="button" class="cizgili" data-bulmaca="cik">İncelemeye Dön</button></div></div>`;
  tasmaBak(); hamleListe(O.no);
  document.querySelectorAll('.tuslar [data-is]').forEach(x => { x.disabled = !['cevir'].includes(x.dataset.is); });
}
function bulmacaPanel(metin, sonraki = false) {
  bulmacaDurum = metin;
  const k = bulmaca.konum;
  $('kart').innerHTML = `<div class="kgovde"><div class="kbas">${rozet(sonraki ? 'eniyi' : 'hatali')}<div class="kad"><h2>Bulmaca ${bulmaca.i + 1} / ${bulmaca.toplam}</h2></div></div><p class="bulmaca-durum">${metin}</p><div class="devam-dugmeler">${sonraki ? `<button type="button" class="ana" data-bulmaca="sonraki">${bulmaca.i + 1 >= bulmaca.toplam ? 'Sonucu Gör' : 'Sonraki Bulmaca'}</button>` : `<button type="button" class="cizgili" data-bulmaca="ipucu">İpucu</button><button type="button" class="cizgili" data-bulmaca="cozum">Çözümü Göster</button>`}<button type="button" class="cizgili" data-bulmaca="cik">İncelemeye Dön</button></div></div>`;
  tasmaBak();
}
function bulmacaOyna(from, to, terfi) {
  if (!bulmaca?.aktif) return false;
  const k = bulmaca.konum, r = bulmaca.dene(from, to, terfi);
  if (!r) return false;
  if (r.dogru) {
    const m = new Chess(k.fen).move({ from, to, promotion: terfi });
    tahta.ciz({ fen: m.after, tema: ayar.tema, ters: k.renk === 'b', son: [m.from, m.to], sinif: 'eniyi', hareket: [m.from, m.to], etiket: `Doğru: ${san(m.san)}` });
    bulmacaPanel(r.enIyi ? `Doğru! ${san(m.san)} en iyi hamle.` : `Doğru! ${san(m.san)} güçlü bir devam (en iyisine çok yakın).`, true);
  } else {
    bulmacaCiz(); // taşı yumuşakça geri al
    bulmacaPanel('Maçtaki veya hatalı bir devam; tekrar dene.');
  }
  return true;
}
function bulmacaIlerle() {
  const bitti = bulmaca.sonraki();
  if (bitti) {
    const n = bulmaca.toplam, c = bulmaca.cozulen;
    $('kart').innerHTML = `<div class="kgovde"><div class="kbas">${rozet('eniyi')}<div class="kad"><h2>Bulmaca Bitti</h2></div></div><p class="bulmaca-durum"><b>${c} / ${n}</b> hata düzeltildi.</p><button type="button" class="ana" data-bulmaca="cik">İncelemeye Dön</button></div>`;
    $('baslik').textContent = 'Bulmaca Bitti'; $('altbaslik').textContent = `${c} / ${n} düzeltildi`;
    tasmaBak(); return;
  }
  bulmacaDurum = ''; bulmacaCiz();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-bulmaca]'); if (!b || !bulmaca) return;
  const t = b.dataset.bulmaca;
  if (t === 'cik') bulmacaCik();
  else if (t === 'sonraki') bulmacaIlerle();
  else if (t === 'ipucu') { const kare = bulmaca.ipucuAl(); if (kare) { tahta.ipucuGoster(kare); bulmacaDurum = 'Oynanması gereken taşın karesi vurgulandı.'; bulmacaCiz(); } }
  else if (t === 'cozum') {
    const c = bulmaca.cozumGoster(); if (!c) return;
    const k = bulmaca.konum, m = new Chess(k.fen).move({ from: c.from, to: c.to, promotion: c.uci[4] });
    const devam = devamYazi(k.fen, k.satirlar[0].uci, 6);
    tahta.ciz({ fen: m.after, tema: ayar.tema, ters: k.renk === 'b', son: [m.from, m.to], ok: [m.from, m.to], sinif: 'eniyi', hareket: [m.from, m.to], etiket: `Çözüm: ${san(m.san)}` });
    bulmacaPanel(`En iyi hamle: <b>${san(c.san)}</b>.${devam ? ` Devam: ${devam}.` : ''} Bu hamle konumu en iyi değerlendirmeyle sürdürür.`, true);
  }
});
$('bulmaca-dugme').onclick = bulmacaBaslat;
if ($('bulmaca-rapor')) $('bulmaca-rapor').onclick = bulmacaBaslat;

/* ---- tehdit oku anahtarı ---- */
function tehditAnahtarCiz() { const b = $('tehdit-anahtar'); if (b) { b.setAttribute('aria-pressed', String(tehditGoster)); b.classList.toggle('acik', tehditGoster); } }
$('tehdit-anahtar').onclick = () => { tehditGoster = !tehditGoster; ayar.tehdit = tehditGoster; ayarYaz(); tehditAnahtarCiz(); if (O && !serbest.aktif && !bulmaca?.aktif) analizCiz(); };

/* ---- hamle gezinme ---- */
const hamleGit = n => { onizlemeDurdur(false); if (serbest.aktif) serbestTemizle(); if (bulmaca) bulmacaCik(); O.no = Math.max(0, Math.min(O.h.length, n)); cizilen = null; analizCiz(); };
const ISLER = {
  ilk: () => serbest.aktif ? (serbest.basa(), serbestYenile()) : hamleGit(0),
  geri: () => serbest.aktif ? serbestGeri() : hamleGit(O.no - 1),
  ileri: () => serbest.aktif ? serbestIleri() : hamleGit(O.no + 1),
  son: () => serbest.aktif ? (serbest.sona(), serbestYenile()) : hamleGit(O.h.length),
  cevir: () => { onizlemeDurdur(false); O.ters = !O.ters; analizCiz(); },
  yeniden: () => { onizlemeDurdur(false); const { mac, no, ters } = O; if (!oyunAc(mac, true)) return; O.no = no; O.ters = ters; git('analiz'); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-is]'); if (b && O) ISLER[b.dataset.is](); });
for (const id of ['hamleler', 'serit']) $(id).onclick = e => { const b = e.target.closest('[data-n]'); if (b) hamleGit(+b.dataset.n); };
$('gkaydir').oninput = () => hamleGit(+$('gkaydir').value);
$('grafik2').onclick = e => { onizlemeDurdur(false); const r = $('grafik2').getBoundingClientRect(); const n = Math.max(0, Math.min(O.h.length, Math.round((e.clientX - r.left - 5) / (r.width - 10) * O.h.length))); hamleGit(n); git('analiz'); };
addEventListener('keydown', e => {
  if ($('analiz').hidden || e.altKey || e.ctrlKey || e.metaKey || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
  if (e.key === 'Escape') { if (serbest.aktif) { e.preventDefault(); serbestCik(); return; } if (bulmaca) { e.preventDefault(); bulmacaCik(); return; } }
  const t = { ArrowLeft: 'geri', ArrowRight: 'ileri', Home: 'ilk', End: 'son' }[e.key];
  if (t) { e.preventDefault(); ISLER[t](); }
});
// Tahta etkileşimi: tıkla-oyna / sürükle-bırak ve yatay kaydırma (serbest analizde dal gezinmesi).
tahta.etkilesimKur({
  fenAl: aktifFen,
  dokun: () => { if (onizleme) { onizlemeDurdur(); return true; } return false; },
  oyna: (from, to, terfi) => bulmaca?.aktif ? bulmacaOyna(from, to, terfi) : serbestOyna(from, to, terfi),
  kaydir: dx => { if (bulmaca?.aktif) return; ISLER[dx < 0 ? 'ileri' : 'geri'](); },
});
let boy; const gozcu = new ResizeObserver(() => { clearTimeout(boy); boy = setTimeout(() => { if (!O) return; if (!$('analiz').hidden) { if (!serbest.aktif && !bulmaca?.aktif) grafikCiz($('grafik'), O.no); ortala(); tasmaBak(); } if (!$('rapor').hidden) grafikCiz($('grafik2')); }, 60); }); for (const x of ['grafik', 'grafik2', 'kart', 'hamleler']) gozcu.observe($(x));
addEventListener('pagehide', () => { motoruKapat(); is = null; yaz('acik', O && { mac: O.mac, no: O.no, ters: O.ters }); });
addEventListener('pageshow', e => { if (e.persisted) goster(); });

/* ---- paylaşım: link / PGN kopyala ve hash'ten maç aç ---- */
function bildirim(metin) { const el = $('bildirim'); if (!el) return; el.textContent = metin; el.hidden = false; clearTimeout(bildirim.z); bildirim.z = setTimeout(() => { el.hidden = true; }, 2200); }
async function panoyaYaz(metin, mesaj) {
  try { await navigator.clipboard.writeText(metin); bildirim(mesaj); }
  catch {
    const t = document.createElement('textarea'); t.value = metin; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); bildirim(mesaj); } catch { bildirim('Kopyalanamadı; metni elle seçip kopyala.'); }
    t.remove();
  }
}
function pgnUret() {
  if (O.mac.pgn) return O.mac.pgn;
  let s = '', no = 1; O.h.forEach((m, i) => { if (m.color === 'w') s += `${no}. `; s += m.san + ' '; if (m.color === 'b') no++; });
  return `[White "${O.kimlik.beyaz}"]\n[Black "${O.kimlik.siyah}"]\n\n${s.trim()} ${skor()}`;
}
function linkKopyala() {
  if (!O) return;
  const pgn = pgnUret();
  if (O.mac.site === 'Lichess' && /^l[a-zA-Z0-9]{8}$/.test(O.mac.id)) { panoyaYaz(location.origin + location.pathname + '#lichess=' + O.mac.id.slice(1), 'Link kopyalandı'); return; }
  if (pgn.length > 6000) { panoyaYaz(pgn, 'PGN kopyalandı (link için çok uzun)'); return; }
  panoyaYaz(location.origin + location.pathname + '#pgn=' + pgnLink(pgn), 'Link kopyalandı');
}
document.addEventListener('click', e => { const b = e.target.closest('[data-paylas]'); if (!b || !O) return; if (b.dataset.paylas === 'link') linkKopyala(); else panoyaYaz(pgnUret(), 'PGN kopyalandı'); });
async function paylasimAc(h) {
  try {
    let mac;
    if (h.startsWith('lichess=')) mac = await lichessMacGetir(h.slice(8));
    else { const pgn = linkPgn(h.slice(4)); if (!pgn) throw new KaynakHatasi('mac', 'Link okunamadı', 'Paylaşım linkindeki PGN çözülemedi.'); mac = pgnMacCoz(pgn); }
    hata = null; if (oyunAc(mac, true)) { location.hash = 'analiz'; }
  } catch (x) {
    hata = x instanceof KaynakHatasi ? x : new KaynakHatasi('mac', 'Maç açılamadı', 'Paylaşılan maç yüklenemedi.');
    location.hash = 'maclar'; listeCiz();
  }
}

/* ---- başlat ---- */
document.querySelector('#defs defs').innerHTML = taslarDefs() + rozetDefs(); $('ad').value = ayar.ad; maclar = globalThis.SA_MACLAR || oku('liste', []); sekmeCiz(); listeAc(false); temaKur(); tehditAnahtarCiz();
const profilArayuz = profilKur({ degisti: eslesmeYenile });
$('ozet-dugme').onclick = () => { if (O?.bitti) ozetModalAc(ozetVeri()); };
if ($('profil-duzenle')) $('profil-duzenle').onclick = () => profilArayuz?.ac();
{ const a = oku('acik', null); if (a?.mac && ['#analiz', '#rapor', '#ayarlar'].includes(location.hash) && oyunAc(a.mac, true)) { O.no = Math.min(a.no || 0, O.h.length); O.ters = !!a.ters; } }
goster();
