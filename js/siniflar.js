// Hamle sınıflandırma. Kayıp = hamleyi yapanın kazanma olasılığındaki düşüş (0–1).
import { Chess } from './satranc.js';

export const ESIK = {
  mukemmel: .02, iyi: .05, hatali: .10, yanlis: .20,
  harikaFark: .10,      // en iyi hamle ile ikinci hamle arasındaki en az fark
  firsatHata: .10,      // kaçırılan fırsat: rakibin bir önceki hamledeki hatası en az bu kadar
  firsatKazanc: .70,    // ... ve en iyi hamle kazanan konuma götürüyor olmalı
};
export const DEGER = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

// Motor puanı (sıradaki tarafın gözünden) -> kazanma olasılığı. Lichess'in yayımladığı eğri.
export const olasilik = p => p.mat !== undefined ? (p.mat > 0 ? 1 : 0) : 1 / (1 + Math.exp(-0.00368208 * p.cp));

/* ---- taş alışverişi hesabı ---- */
// chess.js'in ham hamleleri kullanılır: ayrıntılı hamleler her seferinde FEN ürettiği için telefonda çok yavaş.
// (js/satranc.js sürümü sabittir; güncellenirse testler/ bu iç işlevleri de sınar.)
const kareAdi = n => 'abcdefgh'[n & 15] + (8 - (n >> 4));
export const alislar = c => c._moves({ legal: true }).filter(m => m.captured).map(m => ({ ham: m, kaynak: kareAdi(m.from), kare: kareAdi(m.to), tas: m.piece, alinan: m.captured }));
const dene = (c, m, f) => { c._makeMove(m.ham); try { return f(); } finally { c._undoMove(); } };
const enUcuz = (l, kare) => { let iyi = null; for (const m of l) if (m.kare === kare && (!iyi || DEGER[m.tas] < DEGER[iyi.tas])) iyi = m; return iyi; };
export function alisKazanci(c, kare, derin = 0) { // sıradaki taraf bu karede en iyi alışverişten ne kazanır (>=0)
  const m = enUcuz(alislar(c), kare); if (!m || derin > 10) return 0;
  return Math.max(0, DEGER[m.alinan] - dene(c, m, () => alisKazanci(c, kare, derin + 1)));
}
export function enIyiAlis(c) { // tahtadaki en kazançlı alışveriş
  let en = 0, kare = null; for (const k of new Set(alislar(c).map(m => m.kare))) { const v = alisKazanci(c, k); if (v > en) { en = v; kare = k; } } return { deger: en, kare };
}
const siraDegis = fen => { const p = fen.split(' '); p[1] = p[1] === 'w' ? 'b' : 'w'; p[3] = '-'; return p.join(' '); };
export const bosHamle = fen => { try { const c = new Chess(siraDegis(fen)); return c.isCheck() && new Chess(fen).isCheck() ? null : c; } catch { return null; } };

// Rakip hangi taşı (piyon hariç) alırsa hamleyi yapan net olarak ne kaybeder?
function verilenler(c, alinan) {
  const l = alislar(c).filter(m => m.alinan !== 'p');
  return [...new Set(l.map(m => m.kare))].map(k => { const m = enUcuz(l, k), geri = dene(c, m, () => enIyiAlis(c).deger); return { kare: k, tas: m.alinan, net: alinan - DEGER[m.alinan] + geri }; });
}
// Gerçek taş fedası: rakip taşı alabiliyor ve biz en az iki birim (ör. kale karşılığı hafif taş) geride kalıyoruz.
const fedaKayit = new WeakMap(); // aynı hamle analiz sürerken birkaç kez sorulur
export function feda(h) { if (!fedaKayit.has(h)) fedaKayit.set(h, fedaHesapla(h)); return fedaKayit.get(h); }
function fedaHesapla(h) {
  const c = new Chess(h.after), alinan = (h.captured ? DEGER[h.captured] : 0) + (h.promotion ? DEGER[h.promotion] - 1 : 0);
  const aday = verilenler(c, alinan).filter(v => v.net <= -2); if (!aday.length) return null;
  const once = bosHamle(h.before), eski = once ? verilenler(once, 0).filter(v => v.net <= -2).map(v => v.kare) : [];
  for (const v of aday.sort((a, b) => a.net - b.net)) {
    if (v.kare !== h.to) { if (eski.includes(v.kare)) continue; return v; } // zaten asılı duran taş sayılmaz
    if (!eski.includes(h.from)) return v;
    // Taş zaten saldırı altındaydı: güvenli kaçışı varken verildiyse feda, yoksa mecburiyet.
    const b = new Chess(h.before); const kacis = b.moves({ verbose: true, square: h.from }).some(m => { const d = new Chess(m.after); return m.to !== h.to && !verilenler(d, m.captured ? DEGER[m.captured] : 0).some(x => x.kare === m.to && x.net <= -2); });
    if (kacis) return v;
  }
  return null;
}

/* ---- sınıflandırma ----
   hamleler: chess.js ayrıntılı hamleleri · konum[i]: i. hamleden ÖNCEKİ konumun analizi
   { satirlar:[{cp|mat, uci:[...]}], bitti?:'mat'|'berabere' } (son eleman oyun sonu konumu) */
const uci = h => h.from + h.to + (h.promotion || '');
export function siniflaBir(i, hamleler, konum, kitapSayisi, onceki) {
  const h = hamleler[i], a = konum[i], b = konum[i + 1]; if (!a || !b || !a.satirlar?.length) return null;
  const w1 = olasilik(a.satirlar[0]), w2 = a.satirlar[1] ? olasilik(a.satirlar[1]) : null;
  const sonra = b.bitti ? (b.bitti === 'mat' ? 1 : .5) : 1 - olasilik(b.satirlar[0]);
  const enIyi = a.satirlar[0].uci[0] === uci(h) || b.bitti === 'mat';
  const esit = !enIyi && a.satirlar[1]?.uci[0] === uci(h) && a.satirlar[1].cp !== undefined && a.satirlar[1].cp === a.satirlar[0].cp;
  const kayip = enIyi || esit ? 0 : Math.max(0, w1 - sonra);
  const r = { kayip, once: w1, sonra, enIyi, ikinci: w2, enIyiUci: a.satirlar[0].uci[0], sinif: null };
  if (i < kitapSayisi) { r.sinif = 'kitap'; r.kayip = 0; return r; }
  const tekYasal = w2 === null;
  // Muhteşem: en iyi ya da çok yakın + gerçek feda + kötü konuma düşmüyor + başka hamleyle de zaten tamamen kazanmıyor
  if (kayip <= ESIK.mukemmel && !tekYasal && sonra >= .45 && w2 < .95) { const f = feda(h); if (f) { r.sinif = 'muhtesem'; r.feda = f; return r; } }
  // Harika: konumu koruyan (ya da sonucu çeviren) tek iyi hamle; geri alma ve bedava taş alma sayılmaz
  if (enIyi && !b.bitti && !tekYasal && w1 >= .4 && w2 <= .9 && w1 - w2 >= ESIK.harikaFark) {
    const p = hamleler[i - 1], geriAlma = p && p.captured && p.to === h.to; const bedava = h.captured && alisKazanci(new Chess(h.before), h.to) >= 2;
    if (!geriAlma && !bedava) { r.sinif = 'harika'; return r; }
  }
  if (enIyi || esit) { r.sinif = 'eniyi'; return r; }
  // Kaçırılan fırsat (Chess.com "Miss"): rakip hata yaptı, kazanan konuma geçme fırsatı vardı, değerlendirilmedi.
  // Kendi konumunu rakibin hatasından öncekinden belirgin kötüye götürdüyse bu artık kendi hatasıdır.
  if (kayip >= ESIK.hatali && onceki && onceki.sinif !== 'kitap' && onceki.kayip >= ESIK.firsatHata && w1 >= ESIK.firsatKazanc && sonra >= (1 - onceki.once) - .05) { r.sinif = 'kacirilan'; return r; }
  r.sinif = kayip < ESIK.mukemmel ? 'mukemmel' : kayip < ESIK.iyi ? 'iyi' : kayip < ESIK.hatali ? 'hatali' : kayip < ESIK.yanlis ? 'yanlis' : 'vahim';
  return r;
}
export function sinifla(hamleler, konum, kitapSayisi) { const s = []; for (let i = 0; i < hamleler.length; i++) s.push(siniflaBir(i, hamleler, konum, kitapSayisi, s[i - 1])); return s; }

/* ---- isabet yüzdesi: Lichess'in yayımladığı yöntem ---- */
export function isabet(hamleler, sonuc) {
  if (!sonuc.length || sonuc.some(x => !x)) return null;
  const dizi = [50, ...sonuc.map((s, i) => 100 * (hamleler[i].color === 'w' ? s.sonra : 1 - s.sonra))], n = sonuc.length, g = Math.max(2, Math.min(8, Math.floor(n / 10)));
  const sapma = a => { const o = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - o) ** 2, 0) / a.length); };
  const pen = []; for (let i = 0; i < g - 2; i++) pen.push(dizi.slice(0, g)); for (let i = 0; i + g <= dizi.length; i++) pen.push(dizi.slice(i, i + g));
  const ag = pen.map(p => Math.max(.5, Math.min(12, sapma(p)))), out = {};
  for (const renk of ['w', 'b']) { let t = 0, ta = 0, ters = 0, k = 0; sonuc.forEach((s, i) => { if (hamleler[i].color !== renk) return; const a = Math.max(0, Math.min(100, 103.1668 * Math.exp(-.04354 * s.kayip * 100) - 3.1669)), q = ag[i] ?? .5; t += a * q; ta += q; ters += 1 / Math.max(a, 1); k++; }); out[renk] = k ? (t / ta + k / ters) / 2 : null; }
  return out;
}
export const SIRA = ['muhtesem', 'harika', 'eniyi', 'mukemmel', 'iyi', 'kitap', 'hatali', 'yanlis', 'vahim', 'kacirilan'];
export const say = (hamleler, sonuc) => { const o = { w: {}, b: {} }; sonuc.forEach((s, i) => { if (s) o[hamleler[i].color][s.sinif] = (o[hamleler[i].color][s.sinif] || 0) + 1; }); return o; };
