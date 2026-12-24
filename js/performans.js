// Tahmini maç ELO'su, üç evreli karne ve harf notu. Saf işlevler: DOM yok, Node'da sınanabilir.
// Tüm puanlar sıradaki tarafın gözündendir (siniflar.js ile aynı şema); NaN üretmeme garantisi için her giriş kıstırılır.

const kistir = (x, a, b) => Math.min(b, Math.max(a, Number.isFinite(x) ? x : a));

// Lichess'in yayımladığı kazanma yüzdesi eğrisi (cp -> 0..100).
export const kazanmaYuzdesi = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * kistir(cp, -1000, 1000))) - 1);

// Kazanma yüzdesi kaybından (0..100) tek hamle doğruluğu (0..100). Lichess isabet eğrisi.
export const hamleDogruluk = winDiff => kistir(103.1668 * Math.exp(-0.04354 * kistir(winDiff, 0, 100)) - 3.1669, 0, 100);

// Olasılık -> centipawn (eğrinin tersi); uçlarda kıstırılır, sonsuz/NaN dönmez.
const cpOl = w => Math.log(kistir(w, .005, .995) / (1 - kistir(w, .005, .995))) / 0.00368208;

// Konum zorluk/keskinlik ağırlığı: tamamen kararlaşmış ya da çıplak konumlar düşük, dengeli ve taş yoğun gergin konumlar yüksek.
export function konumAgirlik(cp, parca, kayip) {
  const m = Math.abs(kistir(cp, -10000, 10000));
  if (m > 600 || parca <= 1) return .5;
  if (m <= 250 && parca >= 24 && kayip <= .05) return 1.35;
  return 1;
}

export const harfNotu = y => y >= 94 ? 'A+' : y >= 88 ? 'A' : y >= 78 ? 'B' : y >= 66 ? 'C' : y >= 52 ? 'D' : 'F';

// Piyon dışı taş puanı (V=9, K=5, F=3, A=3) ve vezirlerin varlığı.
const PUAN = { q: 9, r: 5, b: 3, n: 3 };
export function malzeme(fen) {
  let piyonDisi = 0, vw = false, vb = false;
  for (const c of String(fen).split(' ')[0]) {
    const t = c.toLowerCase();
    if (t === 'q') { if (c === 'Q') vw = true; else vb = true; }
    else if (PUAN[t]) piyonDisi += PUAN[t];
  }
  return { piyonDisi, vezirlerYok: !vw && !vb };
}
export const oyunSonuMu = fen => { const { piyonDisi, vezirlerYok } = malzeme(fen); return piyonDisi <= 28 || (vezirlerYok && piyonDisi <= 32); };
export const parcaSay = fen => (String(fen).split(' ')[0].match(/[prnbqPRNBQ]/g) || []).length;

// Üç evrenin ply sınırları: açılış [0, acilisSonu), oyun ortası [acilisSonu, oyunSonuBas), oyun sonu [oyunSonuBas, n).
export function evreSinirlari(toplamPly, acilisSayisi, fenler) {
  const acilisSonu = Math.min(toplamPly, Math.min(30, Math.max(12, acilisSayisi || 0)));
  let oyunSonuBas = toplamPly;
  // Oyun sonu en az 2 tam hamle (4 ply) oynandıktan sonra başlayabilir.
  for (let i = Math.max(acilisSonu, 4); i < toplamPly; i++) if (oyunSonuMu(fenler[i])) { oyunSonuBas = i; break; }
  return { acilisSonu, oyunSonuBas };
}

// Oyun sonuna ulaşılmadan biten maçta boş evre hücresinin bağlamsal açıklaması.
// matla: son hamle mat (#) ile mi bitti? ply: toplam yarı-hamle sayısı.
export function bosEvreNeden(evre, ply, matla) {
  if (evre !== 'sonu') return 'Bu evreye ulaşılmadı.';
  const hamle = Math.ceil(ply / 2);
  return matla ? `Maç ${hamle}. hamlede oyun ortasında matla sona erdi.` : `Maç ${hamle}. hamlede oyun sonuna geçilmeden tamamlandı.`;
}

// Bir hamlenin ağırlığı ve cp kaybı (ortak yardımcı).
function hamleOlcu(i, sonuc, konum, fenler) {
  const s = sonuc[i];
  const satir = konum[i]?.satirlar?.[0];
  const cp = satir ? (satir.mat !== undefined ? (satir.mat > 0 ? 1000 : -1000) : satir.cp) : 0;
  const kayip = kistir(s.kayip, 0, 1);
  const w = konumAgirlik(cp, parcaSay(fenler[i]), kayip);
  const acc = hamleDogruluk(kayip * 100);
  const cpKayip = kistir(cpOl(s.once) - cpOl(s.sonra), 0, 1200);
  return { w, acc, cpKayip, sinif: s.sinif };
}

// Ağırlıklı doğruluk ve wACPL'den içsel ELO eğrisi (600..2800).
const eloDogruluk = a => 600 + 2200 * Math.pow(kistir(a, 0, 100) / 100, 1.6);
const eloAcpl = x => kistir(2900 - 380 * Math.log2(1 + kistir(x, 0, 2000) / 8), 600, 2800);
const icElo = (acc, acpl) => kistir((eloDogruluk(acc) + eloAcpl(acpl)) / 2, 600, 2800);

// Tahmini maç ELO'su (her iki renk). pgnElo: { w, b } (PGN'den, yoksa null). 6 tam hamleden kısa maçta yetersiz.
export function eloHesapla(hamleler, sonuc, konum, fenler, pgnElo = {}) {
  const n = hamleler.length;
  if (n < 12) return { w: null, b: null, yetersiz: true };
  const top = { w: { t: 0, ta: 0, c: 0 }, b: { t: 0, ta: 0, c: 0 } };
  for (let i = 0; i < n; i++) {
    const s = sonuc[i]; if (!s) continue;
    const renk = hamleler[i].color, o = top[renk]; if (!o) continue;
    const { w, acc, cpKayip } = hamleOlcu(i, sonuc, konum, fenler);
    o.t += acc * w; o.ta += w; o.c += cpKayip * w;
  }
  const out = { yetersiz: false };
  for (const renk of ['w', 'b']) {
    const o = top[renk];
    if (!o.ta) { out[renk] = null; continue; }
    const acc = o.t / o.ta, acpl = o.c / o.ta;
    let elo = icElo(acc, acpl);
    const cap = pgnElo[renk];
    if (Number.isFinite(cap) && cap > 0) {
      elo = .25 * cap + .75 * elo;
      elo = kistir(elo, Math.max(300, cap - 450), Math.min(3200, cap + 450));
    }
    out[renk] = Math.round(kistir(elo, 300, 3200) / 25) * 25;
  }
  return out;
}

const EVRE_AD = { acilis: 'Açılışta', ortasi: 'Oyun ortasında', sonu: 'Oyun sonunda' };
function teshis(evre, yuzde, hata, parlak) {
  const onek = EVRE_AD[evre], toplam = hata.vahim + hata.yanlis + hata.hatali + hata.kacirilan;
  if (yuzde >= 94) return `${onek} ${parlak ? 'parlak hamlelerle ' : ''}neredeyse kusursuz oynadın.`;
  if (yuzde >= 88) return `${onek} çok sağlam oynadın; yalnız küçük sapmalar oldu.`;
  if (yuzde >= 78) return toplam ? `${onek} iyiydin ama birkaç fırsatı kaçırdın.` : `${onek} istikrarlı ve hatasız sayılır.`;
  if (yuzde >= 66) return hata.kacirilan ? `${onek} taktiksel fırsatları kaçırdın.` : `${onek} belirgin doğruluk kayıpları yaşadın.`;
  if (yuzde >= 52) return hata.vahim ? `${onek} ciddi hatalar konumunu bozdu.` : `${onek} sık sık doğruluktan uzaklaştın.`;
  return hata.vahim >= 2 ? `${onek} art arda vahim hatalar yaptın.` : `${onek} çok sayıda hata yaptın; taş güvenliğine odaklan.`;
}

// Oyuncunun (renk) üç evre karnesi. Evreye ulaşmadıysa ya da hamlesi yoksa null ("—").
export function evreKarnesi(hamleler, sonuc, konum, fenler, renk, acilisSayisi) {
  const n = hamleler.length, { acilisSonu, oyunSonuBas } = evreSinirlari(n, acilisSayisi, fenler);
  const evreler = [{ ad: 'acilis', bas: 0, son: acilisSonu }, { ad: 'ortasi', bas: acilisSonu, son: oyunSonuBas }, { ad: 'sonu', bas: oyunSonuBas, son: n }];
  const out = {};
  for (const e of evreler) {
    let t = 0, ta = 0, parlak = 0; const hata = { vahim: 0, yanlis: 0, hatali: 0, kacirilan: 0 };
    for (let i = e.bas; i < e.son; i++) {
      if (hamleler[i].color !== renk) continue;
      const s = sonuc[i]; if (!s) continue;
      const { w, acc, sinif } = hamleOlcu(i, sonuc, konum, fenler);
      t += acc * w; ta += w;
      if (hata[sinif] !== undefined) hata[sinif]++;
      if (sinif === 'muhtesem' || sinif === 'harika') parlak++;
    }
    if (!ta) { out[e.ad] = null; continue; }
    const yuzde = t / ta;
    out[e.ad] = { yuzde, harf: harfNotu(yuzde), not: teshis(e.ad, yuzde, hata, parlak), hata, parlak };
  }
  return out;
}
