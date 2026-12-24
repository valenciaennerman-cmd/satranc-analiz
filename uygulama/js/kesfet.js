// "Analiz & Keşfet Tahtası" (#kesfet): kendinle oyna, anlık kitap/sınıf rozeti, MultiPV=3 ve açılış gezgini.
// Saf yardımcılar Node'da sınanabilir; kesfetKur denetleyicisi yalnız tarayıcıda çağrılır.
import { Chess } from './satranc.js';
import { san } from './turkce.js';
import { Tahta } from './tahta.js';
import { tekAnaliz } from './motor.js';
import { acilisBul, kitapDevamlari } from './acilis.js';
import { siniflaBir, olasilik } from './siniflar.js';
import { acikla } from './aciklama.js';
import { alinanTaslarVeFark, alinanTaslarCiz } from './taslar.js';
import { rozet, SINIF } from './ikonlar.js';
import { pgnMacCoz } from './kaynaklar.js';

export const BAS_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/* ---- saf yardımcılar ---- */
// UCI varyasyonunu Türkçe SAN satırına çevirir: "1.e4 e5 2.Af3 Ac6 3.Fb5".
export function pvYazi(fen, uciler, n = 8) {
  const c = new Chess(fen); let no = +fen.split(' ')[5], s = '';
  for (const u of (uciler || []).slice(0, n)) {
    if (!u || u.length < 4) break;
    let m; try { m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { break; }
    s += (m.color === 'w' ? `${no}.` : s ? '' : `${no}...`) + san(m.san) + ' ';
    if (m.color === 'b') no++;
  }
  return s.trim();
}
// Üç bölmeli kazanma çubuğu yüzdeleri; 0 maçta NaN/bölme hatası olmaz.
export function explorerYuzde(white, draws, black) {
  const w = +white || 0, d = +draws || 0, b = +black || 0, t = w + d + b;
  if (!t) return { w: 0, d: 0, b: 0 };
  return { w: Math.round(w / t * 100), d: Math.round(d / t * 100), b: Math.round(b / t * 100) };
}
// Explorer API yanıtını satırlara çevirir (oynanma yüzdesi + kazanma çubuğu).
export function explorerSatirlar(json) {
  const moves = json?.moves || [];
  const toplam = moves.reduce((s, m) => s + (+m.white || 0) + (+m.draws || 0) + (+m.black || 0), 0);
  return moves.map(m => {
    const g = (+m.white || 0) + (+m.draws || 0) + (+m.black || 0);
    return { uci: m.uci, san: m.san, toplam: g, oynanma: toplam ? Math.round(g / toplam * 100) : 0, ...explorerYuzde(m.white, m.draws, m.black) };
  });
}
export const sayiKisa = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(n);
// Çevrimdışı fallback: yerel kitaptaki devam hamleleri.
export function kitapFallback(fen) { return kitapDevamlari(fen); }

// Kendinle oynama geçmişi: geri/ileri, kökten farklı hamlede ileri geçmişi kesme, FEN/PGN.
export class KesfetOyun {
  constructor(fen = BAS_FEN) { this.sifirla(fen); }
  sifirla(fen = BAS_FEN) { this.basFen = fen; this.hamleler = []; this.fenler = [fen]; this.no = 0; }
  get fen() { return this.fenler[this.no]; }
  get sonHamle() { return this.no ? this.hamleler[this.no - 1] : null; }
  oyna(from, to, terfi) {
    let m; try { m = new Chess(this.fen).move({ from, to, promotion: terfi }); } catch { return null; }
    this.hamleler.length = this.no; this.fenler.length = this.no + 1;
    this.hamleler.push(m); this.fenler.push(m.after); this.no = this.hamleler.length;
    return m;
  }
  geri() { if (this.no > 0) this.no--; return this.no; }
  ileri() { if (this.no < this.hamleler.length) this.no++; return this.no; }
  git(n) { this.no = Math.max(0, Math.min(this.hamleler.length, n)); return this.no; }
  pgn() {
    const p = this.basFen.split(' '); let no = +p[5], s = '';
    this.hamleler.slice(0, this.no).forEach((m, i) => { if (m.color === 'w') s += `${no}. `; else if (i === 0) s += `${no}... `; s += m.san + ' '; if (m.color === 'b') no++; });
    const bas = this.basFen === BAS_FEN ? '' : `[SetUp "1"]\n[FEN "${this.basFen}"]\n`;
    return `${bas}\n${s.trim()} *`.trim();
  }
}

/* ---- tarayıcı denetleyicisi ---- */
export function kesfetKur(deps) {
  const $ = id => document.getElementById(id);
  const tahtaEl = $('kesfet-tahta'); if (!tahtaEl) return null;
  const board = new Tahta(tahtaEl);
  const oyun = new KesfetOyun();
  let ters = false, sekme = 'analiz', kaynak = 'masters';
  let sinif = 'sirada', sinifMetin = '', acilisAd = '', pvOk = null;
  const motorOnbellek = new Map(), explorerOnbellek = new Map();
  let motorSayac = 0, motorAbort = null, explorerSayac = 0, explorerAbort = null, explorerZaman = null;

  const barIc = (r, mat, tema) => `<b>${r === 'w' ? 'Beyaz' : 'Siyah'}</b><span class="alinan-taslar">${alinanTaslarCiz(mat, r, tema)}</span>`;
  function boardCiz() {
    const son = oyun.sonHamle;
    board.ciz({ fen: oyun.fen, tema: deps.temaAl(), ters, son: son && [son.from, son.to], ok: pvOk, sinif, etiket: son ? `Keşfet ${san(son.san)}` : 'Başlangıç konumu' });
  }
  function evalCiz(r, fen) {
    const d = $('kesfet-deger'), [b, y] = d.children, s = r?.satirlar?.[0];
    d.classList.toggle('ters', ters);
    if (!s) { b.style.height = '50%'; y.textContent = '…'; y.className = 'ustte kk'; return; }
    const sira = fen.split(' ')[1], yon = sira === 'w' ? 1 : -1;
    const w = olasilik(s), wb = sira === 'w' ? w : 1 - w;
    b.style.height = wb * 100 + '%';
    let txt; if (s.mat !== undefined) { const m = s.mat * yon; txt = (m > 0 ? '+M' : '−M') + Math.abs(m); }
    else { const cp = s.cp * yon; txt = (cp > 0 ? '+' : cp < 0 ? '−' : '') + (Math.abs(cp) / 100).toFixed(2); }
    y.textContent = txt; y.className = ((wb >= .5) !== ters ? 'alt ' : 'ustte ') + (wb >= .5 ? 'kk' : 'ak');
  }
  const pvPuan = (s, fen) => {
    const yon = fen.split(' ')[1] === 'w' ? 1 : -1;
    if (s.mat !== undefined) { const m = s.mat * yon; return { yazi: (m > 0 ? '+M' : '−M') + Math.abs(m), sinif: m >= 0 ? 'poz' : 'neg' }; }
    const cp = s.cp * yon; return { yazi: (cp > 0 ? '+' : cp < 0 ? '−' : '') + (Math.abs(cp) / 100).toFixed(2), sinif: cp >= 0 ? 'poz' : 'neg' };
  };
  function pvCiz(r, fen) {
    const bas = $('kesfet-motor-bas'), el = $('kesfet-pv');
    if (!r) { bas.textContent = 'Motor bekleniyor…'; el.innerHTML = ''; return; }
    bas.textContent = `Derinlik ${r.derinlik ?? '—'} · ${r.kaynak || 'Bulut'} Analiz`;
    el.innerHTML = r.satirlar.slice(0, 3).map((s, i) => { const p = pvPuan(s, fen); return `<button type="button" class="pv-satir" data-pv="${i}"><b class="pv-puan ${p.sinif}">${p.yazi}</b><span class="pv-hamle">${esc(pvYazi(fen, s.uci, 8))}</span></button>`; }).join('');
  }
  function sinifCiz() {
    const el = $('kesfet-sinif');
    if (!oyun.no) { el.innerHTML = '<p class="ipucu">Tahtada hamle yap; anlık hamle sınıfı ve açılış istatistikleri burada görünür.</p>'; return; }
    el.innerHTML = `<div class="kesfet-sinif-bas">${rozet(sinif)}<b>${SINIF[sinif]?.ad || ''}</b>${acilisAd ? `<span>${esc(acilisAd)}</span>` : ''}</div>${sinifMetin ? `<p>${esc(sinifMetin)}</p>` : ''}`;
  }
  function listeCiz() {
    let l = '';
    for (let k = 0; k < oyun.hamleler.length; k += 2) l += `<div class="hs"><span>${k / 2 + 1}.</span><button type="button" data-kn="${k + 1}"${oyun.no === k + 1 ? ' aria-current="true"' : ''}>${san(oyun.hamleler[k].san)}</button>${oyun.hamleler[k + 1] ? `<button type="button" data-kn="${k + 2}"${oyun.no === k + 2 ? ' aria-current="true"' : ''}>${san(oyun.hamleler[k + 1].san)}</button>` : '<span></span>'}</div>`;
    $('kesfet-liste').innerHTML = l || '<p class="ipucu">Henüz hamle yok.</p>';
  }
  function dugmeDurum() {
    document.querySelectorAll('#kesfet [data-kis]').forEach(b => {
      const t = b.dataset.kis;
      b.disabled = (t === 'ilk' || t === 'geri') ? oyun.no === 0 : (t === 'ileri' || t === 'son') ? oyun.no === oyun.hamleler.length : t === 'rapor' ? oyun.no < 6 : false;
    });
  }
  function ciz() {
    const fen = oyun.fen, tema = deps.temaAl(), r = motorOnbellek.get(fen), mat = alinanTaslarVeFark(fen);
    boardCiz(); evalCiz(r, fen);
    $('kesfet-ust-bar').innerHTML = barIc(ters ? 'w' : 'b', mat, tema);
    $('kesfet-alt-bar').innerHTML = barIc(ters ? 'b' : 'w', mat, tema);
    pvCiz(r, fen); sinifCiz(); listeCiz(); dugmeDurum();
  }

  function sinifHesapla() {
    if (sinif === 'kitap' || !oyun.no) return;
    const m = oyun.sonHamle, a = motorOnbellek.get(oyun.fenler[oyun.no - 1]), b = motorOnbellek.get(oyun.fen);
    if (!a || !b) return;
    const c = new Chess(oyun.fen);
    const bb = c.isCheckmate() ? { ...b, bitti: 'mat' } : (c.isStalemate() || c.isInsufficientMaterial()) ? { ...b, bitti: 'berabere' } : b;
    const s = siniflaBir(0, [m], [a, bb], 0, null); if (!s) return;
    sinif = s.sinif;
    const acik = acikla(0, [m], [a, bb], [s], acilisAd || null);
    sinifMetin = acik ? acik.metin : '';
  }
  async function getirMotor(fen, signal) {
    if (motorOnbellek.has(fen)) return motorOnbellek.get(fen);
    let r = null; try { r = await tekAnaliz(fen, deps.derinlikAl(), signal); } catch { /* sağlayıcı hatası */ }
    if (r) motorOnbellek.set(fen, r);
    return r;
  }
  async function motorGetir(fen) {
    const id = ++motorSayac; motorAbort?.abort(); const ac = new AbortController(); motorAbort = ac;
    const prev = oyun.no ? oyun.fenler[oyun.no - 1] : null;
    await Promise.all([getirMotor(fen, ac.signal), prev && !motorOnbellek.has(prev) ? getirMotor(prev, ac.signal) : null]);
    if (id !== motorSayac || oyun.fen !== fen) return; // eski yanıt yeni konumu ezmesin
    sinifHesapla(); ciz();
  }

  function explorerBos(metin = 'Bu konumda istatistik yok.') { $('kesfet-explorer').innerHTML = `<p class="ipucu">${metin}</p>`; }
  function explorerCiz(j) {
    const rows = explorerSatirlar(j);
    let h = '<div class="explorer-tablo">' + rows.map(r => `<button type="button" class="ex-satir" data-uci="${r.uci}"><b class="ex-hamle">${esc(r.san)}</b><span class="ex-sayi">%${r.oynanma} · ${sayiKisa(r.toplam)}</span><span class="ex-bar"><i class="w" style="width:${r.w}%"></i><i class="d" style="width:${r.d}%"></i><i class="b" style="width:${r.b}%"></i></span></button>`).join('') + '</div>';
    if (kaynak === 'masters' && j.topGames?.length) h += '<div class="ex-ustalar">' + j.topGames.slice(0, 4).map(g => `<span>${esc(g.white?.name || '?')} – ${esc(g.black?.name || '?')}, ${g.winner === 'white' ? '1-0' : g.winner === 'black' ? '0-1' : '½-½'}${g.year ? ` (${g.year})` : ''}</span>`).join('') + '</div>';
    $('kesfet-explorer').innerHTML = rows.length ? h : '<p class="ipucu">Bu konumda istatistik yok.</p>';
  }
  function explorerFallback(fen) {
    const d = kitapFallback(fen);
    $('kesfet-explorer').innerHTML = d.length
      ? '<p class="ipucu">Çevrimdışı kitap devamaları</p><div class="explorer-tablo">' + d.map(x => `<button type="button" class="ex-satir" data-uci="${x.uci}"><b class="ex-hamle">${esc(x.san)}</b><span class="ex-sayi">${esc(x.eco)} ${esc(x.isim)}</span></button>`).join('') + '</div>'
      : '<p class="ipucu">Bu konumda istatistik yok.</p>';
  }
  async function explorerFetch(fen) {
    const id = ++explorerSayac; explorerAbort?.abort(); const ac = new AbortController(); explorerAbort = ac;
    const tasSay = (fen.split(' ')[0].match(/[a-zA-Z]/g) || []).length;
    if (tasSay <= 7 || oyun.no > 25) { explorerBos(); return; }
    const key = kaynak + ':' + fen;
    if (explorerOnbellek.has(key)) { explorerCiz(explorerOnbellek.get(key)); return; }
    const url = kaynak === 'masters'
      ? `https://explorer.lichess.ovh/masters?fen=${encodeURIComponent(fen)}&moves=8&topGames=4`
      : `https://explorer.lichess.ovh/lichess?fen=${encodeURIComponent(fen)}&moves=8&topGames=0&recentGames=0`;
    let j = null;
    try { const y = await fetch(url, { headers: { Accept: 'application/json' }, credentials: 'omit', signal: ac.signal }); if (!y.ok) throw { status: y.status }; j = await y.json(); } catch { j = null; }
    if (id !== explorerSayac || oyun.fen !== fen) return;
    if (j) { explorerOnbellek.set(key, j); explorerCiz(j); } else explorerFallback(fen);
  }
  const explorerGetir = fen => { clearTimeout(explorerZaman); explorerZaman = setTimeout(() => explorerFetch(fen), 250); };

  function kitapAnlik() {
    const ab = acilisBul(oyun.fenler.slice(1, oyun.no + 1));
    if (oyun.no && ab.sayi === oyun.no) { sinif = 'kitap'; acilisAd = `${ab.eco} ${ab.isim}`.trim(); sinifMetin = 'Kitap hamlesi.'; }
    else { sinif = 'sirada'; acilisAd = ''; sinifMetin = oyun.no ? 'Motor değerlendiriyor…' : ''; }
  }
  function oyna(from, to, terfi) {
    const m = oyun.oyna(from, to, terfi); if (!m) return false;
    pvOk = null; kitapAnlik(); ciz();
    motorGetir(oyun.fen); explorerGetir(oyun.fen);
    return true;
  }
  function afterNav() {
    pvOk = null; kitapAnlik(); sinifHesapla(); ciz();
    if (!motorOnbellek.has(oyun.fen)) motorGetir(oyun.fen);
    explorerGetir(oyun.fen);
  }
  function yeni() { oyun.sifirla(); sinif = 'sirada'; acilisAd = ''; sinifMetin = ''; pvOk = null; ciz(); motorGetir(oyun.fen); explorerGetir(oyun.fen); }

  /* ---- olaylar ---- */
  board.etkilesimKur({ fenAl: () => oyun.fen, oyna, kaydir: dx => { dx < 0 ? oyun.ileri() : oyun.geri(); afterNav(); }, dokun: () => false });
  $('kesfet-pv').addEventListener('mouseover', e => { const b = e.target.closest('[data-pv]'); const r = motorOnbellek.get(oyun.fen); if (!b || !r) return; const u = r.satirlar[+b.dataset.pv]?.uci?.[0]; if (u) { pvOk = [u.slice(0, 2), u.slice(2, 4)]; boardCiz(); } });
  $('kesfet-pv').addEventListener('mouseleave', () => { if (pvOk) { pvOk = null; boardCiz(); } });
  $('kesfet-pv').addEventListener('click', e => { const b = e.target.closest('[data-pv]'); const r = motorOnbellek.get(oyun.fen); if (!b || !r) return; const u = r.satirlar[+b.dataset.pv]?.uci?.[0]; if (u) oyna(u.slice(0, 2), u.slice(2, 4), u[4]); });
  $('kesfet-explorer').addEventListener('click', e => { const b = e.target.closest('[data-uci]'); if (!b) return; const u = b.dataset.uci; oyna(u.slice(0, 2), u.slice(2, 4), u[4]); });
  $('kesfet-liste').addEventListener('click', e => { const b = e.target.closest('[data-kn]'); if (b) { oyun.git(+b.dataset.kn); afterNav(); } });
  $('kesfet-sekmeler').addEventListener('click', e => {
    const b = e.target.closest('[data-sekme]'); if (!b) return; sekme = b.dataset.sekme;
    document.querySelectorAll('#kesfet-sekmeler [data-sekme]').forEach(x => x.setAttribute('aria-selected', String(x === b)));
    $('kesfet-panel-analiz').hidden = sekme !== 'analiz'; $('kesfet-panel-hamleler').hidden = sekme !== 'hamleler';
  });
  $('kesfet-kaynak').addEventListener('click', () => {
    kaynak = kaynak === 'masters' ? 'lichess' : 'masters';
    $('kesfet-kaynak').textContent = kaynak === 'masters' ? 'Ustalar' : 'Lichess Oyuncuları';
    $('kesfet-kaynak').setAttribute('aria-pressed', String(kaynak === 'masters'));
    explorerFetch(oyun.fen);
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('#kesfet [data-kis]'); if (!b) return;
    const t = b.dataset.kis;
    if (t === 'ilk') { oyun.git(0); afterNav(); }
    else if (t === 'geri') { oyun.geri(); afterNav(); }
    else if (t === 'ileri') { oyun.ileri(); afterNav(); }
    else if (t === 'son') { oyun.git(oyun.hamleler.length); afterNav(); }
    else if (t === 'yeni') yeni();
    else if (t === 'cevir') { ters = !ters; ciz(); }
    else if (t === 'pgn') { navigator.clipboard?.writeText(oyun.pgn()).then(() => deps.bildirim('PGN kopyalandı')).catch(() => deps.bildirim('Kopyalanamadı')); }
    else if (t === 'rapor') { if (oyun.no >= 6) { try { deps.raporAc(pgnMacCoz(oyun.pgn())); } catch { deps.bildirim('Rapor oluşturulamadı'); } } }
    else if (t === 'fen') fenModalAc();
  });
  addEventListener('keydown', e => {
    if ($('kesfet').hidden || e.altKey || e.ctrlKey || e.metaKey || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    const t = { ArrowLeft: 'geri', ArrowRight: 'ileri', Home: 'ilk', End: 'son' }[e.key];
    if (t) { e.preventDefault(); document.querySelector(`#kesfet [data-kis="${t}"]`)?.click(); }
  });

  function fenModalAc() {
    const modal = $('kesfet-fen-modal'); modal.hidden = false;
    modal.innerHTML = `<div class="modal-ic" role="dialog" aria-modal="true" aria-label="FEN kur"><header class="modal-bas"><h2>FEN Kur</h2><button type="button" class="ib" id="kesfet-fen-kapat" aria-label="Kapat">&#10005;</button></header><p class="ipucu">Bir FEN dizisi yapıştır; tahta bu konumdan başlasın.</p><input id="kesfet-fen-metin" type="text" class="pgn-metin" spellcheck="false" placeholder="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"><p id="kesfet-fen-hata" class="pgn-hata" role="alert"></p><button type="button" class="ana" id="kesfet-fen-uygula">Tahtayı Kur</button></div>`;
    const kapat = () => { modal.hidden = true; };
    $('kesfet-fen-kapat').onclick = kapat; modal.onclick = e => { if (e.target === modal) kapat(); };
    $('kesfet-fen-uygula').onclick = () => {
      const f = $('kesfet-fen-metin').value.trim();
      try { new Chess(f); } catch { $('kesfet-fen-hata').textContent = 'Geçersiz FEN.'; return; }
      kapat(); oyun.sifirla(f); sinif = 'sirada'; acilisAd = ''; sinifMetin = ''; pvOk = null; ciz(); motorGetir(f); explorerGetir(f);
    };
    $('kesfet-fen-metin').focus();
  }

  function ac() { ciz(); motorGetir(oyun.fen); explorerGetir(oyun.fen); }
  return { ac, yeni, ciz };
}
