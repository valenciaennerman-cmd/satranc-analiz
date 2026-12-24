// Her hamle için kısa Türkçe açıklama. Nedenler tahtadan ve motorun devam yolundan çıkarılır.
import { Chess } from './satranc.js';
import { san, TAS, yuzdeDen, yuzdeE, kareDeki, kareE, buyuk } from './turkce.js';
import { DEGER, alisKazanci, alislar, bosHamle } from './siniflar.js';

const yuzde = w => Math.max(0, Math.min(100, Math.round(w * 100)));
const RENK = { w: 'Beyaz', b: 'Siyah' }, RENKIN = { w: 'Beyazın', b: 'Siyahın' };
const oyna = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { return null; } };
export function sanCevir(fen, uciler, n = 6) { const c = new Chess(fen), o = []; for (const u of uciler.slice(0, n)) { const m = oyna(c, u); if (!m) break; o.push(m); } return o; }
export function devamYazi(fen, uciler, n = 4) { // "19...Fd4 20.cxd4 Vxf3"
  const p = fen.split(' '); let no = +p[5], s = ''; sanCevir(fen, uciler, n).forEach((m, i) => { s += (m.color === 'w' ? `${no}.` : i ? '' : `${no}...`) + san(m.san) + ' '; if (m.color === 'b') no++; }); return s.trim();
}
const malzeme = c => { let t = 0; for (const r of c.board()) for (const k of r) if (k && k.type !== 'k') t += (k.color === 'w' ? 1 : -1) * DEGER[k.type]; return t; };
const kareTehdit = c => { const h = c.history({ verbose: true }), s = h[h.length - 1]; return !!s?.captured && alisKazanci(c, s.to) > 0; };
// Devam yolunda sıradaki tarafın kalıcı malzeme kazancı. Yalnız durulmuş konumlara bakar; ilk ve son duruluşun küçüğünü alır,
// böylece takas ya da geçici kazanç "taş kazandırır" diye anlatılmaz. bas: yoldan önce alınmış/verilmiş malzeme.
function kazanc(fen, uciler, bas = 0) {
  const c = new Chess(fen), ben = c.turn(), yon = ben === 'w' ? 1 : -1, once = malzeme(c) * yon, alinan = []; let ilk = null, son = null, hamle = null;
  for (const u of uciler.slice(0, 14)) { const m = oyna(c, u); if (!m) break; hamle ??= m; if (m.captured && m.color === ben) alinan.push(m); if (!kareTehdit(c)) { son = malzeme(c) * yon - once + bas; if (ilk === null && c.turn() !== ben) ilk = son; } }
  const net = Math.min(ilk ?? 0, son ?? 0); // hangi taş? kazanca denk gelen en değerli alınan taş
  const en = alinan.filter(m => m.captured !== 'p' && DEGER[m.captured] <= net + 1.5).sort((a, b) => DEGER[b.captured] - DEGER[a.captured])[0];
  return { net, en, hamle };
}
// Hamle yapan taşın yeni tehdit ettiği, alınırsa kazanç getiren taşlar (şah hariç)
function tehditler(h) {
  const s = bosHamle(h.after); if (!s) return []; const o = new Chess(h.before), r = [];
  const eski = new Set(alislar(o).filter(m => m.kaynak === h.from).map(m => m.kare));
  for (const m of alislar(s)) if (m.kaynak === h.to && m.alinan !== 'k' && !eski.has(m.kare) && !r.some(x => x.kare === m.kare)) { const v = alisKazanci(s, m.kare); if (v >= 2) r.push({ kare: m.kare, tas: m.alinan, v }); }
  return r.sort((a, b) => b.v - a.v);
}
const durum = w => w >= .97 ? 'kazanan konuma götürür' : w >= .75 ? 'net üstünlük sağlar' : w >= .58 ? 'üstünlük sağlar' : w >= .42 ? 'dengeyi korur' : w >= .2 ? 'direnmeyi sürdürür' : 'kaybı geciktirir';

function neden(fen, m, uciler, w, mat) { // m hamlesinin tek cümlelik gerekçesi (yüklem: geniş zaman)
  if (m.san.endsWith('#')) return 'mat eder';
  if (mat > 0) return mat === 1 ? 'mat eder' : `${mat} hamlede mat eder`;
  const k = kazanc(fen, uciler); if (k.net >= 2) return k.en ? `${TAS[k.en.captured].ad} kazandırır` : 'malzeme kazandırır';
  if (m.captured && k.net >= 1) return `${TAS[m.captured].i} alır ve ${durum(w)}`;
  if (m.isKingsideCastle() || m.isQueensideCastle()) return `şahı güvene alır ve ${durum(w)}`;
  const t = tehditler(m); if (t.length > 1) return `aynı anda ${kareDeki(t[0].kare)} ${TAS[t[0].tas].e} ve ${kareDeki(t[1].kare)} ${TAS[t[1].tas].e} saldırır`;
  if (t.length) return `${kareDeki(t[0].kare)} ${TAS[t[0].tas].e} saldırır ve ${durum(w)}`;
  return durum(w);
}
function neYapti(h, prev) { // olumlu hamlenin ne yaptığı
  const p = TAS[h.piece];
  if (h.isKingsideCastle() || h.isQueensideCastle()) return 'Rok yapıp şahı güvene alıyor.';
  if (h.promotion) return `Piyonu ${TAS[h.promotion].e} çeviriyor.`;
  const sah = h.san.includes('+') ? ' ve şah çekiyor' : '';
  if (h.captured) { if (prev?.captured && prev.to === h.to) return `Verilen taşı geri alıyor${sah}.`; const v = alisKazanci(new Chess(h.before), h.to); return v >= DEGER[h.captured] && h.captured !== 'p' ? `Korumasız ${TAS[h.captured].i} alıyor${sah}.` : v === 0 && DEGER[h.piece] === DEGER[h.captured] ? `${buyuk(TAS[h.captured].ad)} değişimi yapıyor${sah}.` : `${buyuk(TAS[h.captured].i)} alıyor${sah}.`; }
  const t = tehditler(h); if (t.length > 1) return `Çatal: ${kareDeki(t[0].kare)} ${TAS[t[0].tas].e} ve ${kareDeki(t[1].kare)} ${TAS[t[1].tas].e} aynı anda saldırıyor.`;
  if (sah) return t.length ? `Şah çekerken ${kareDeki(t[0].kare)} ${TAS[t[0].tas].e} de saldırıyor.` : 'Şah çekiyor.';
  if (new Chess(h.before).isCheck()) return 'Şahı tehditten kurtarıyor.';
  if (t.length) return `${kareDeki(t[0].kare)} ${TAS[t[0].tas].e} saldırıyor.`;
  const once = bosHamle(h.before), v = once && once.get(h.from) ? alisKazanci(once, h.from) : 0; if (v >= 2 && alisKazanci(new Chess(h.after), h.to) === 0) return `Saldırı altındaki ${TAS[h.piece].i} güvene alıyor.`;
  const arka = h.color === 'w' ? '1' : '8'; if ('nb'.includes(h.piece) && h.from[1] === arka && h.to[1] !== arka) return `${buyuk(p.i)} oyuna sokuyor.`;
  if (h.piece === 'p' && 'cdef'.includes(h.to[0]) && '45'.includes(h.to[1])) return 'Merkezde yer kazanıyor.';
  if (h.piece === 'r') { const ds = [...'12345678'].some(r => { const x = new Chess(h.after).get(h.to[0] + r); return x && x.type === 'p' && x.color === h.color; }); if (!ds) return 'Kaleyi açık hatta yerleştiriyor.'; }
  return h.piece === 'p' ? 'Piyon sürüyor.' : `${buyuk(p.i)} ${h.to}’${kareE(h.to)} getiriyor.`;
}

/* i. hamlenin açıklaması -> { metin, iyi: { san, neden, devam, from, to } | null } */
export function acikla(i, hamleler, konum, sonuc, kitapAdi) {
  const h = hamleler[i], s = sonuc[i]; if (!s) return null; const a = konum[i], b = konum[i + 1], prev = hamleler[i - 1];
  const en = a.satirlar[0], enM = sanCevir(h.before, en.uci, 1)[0], kim = RENKIN[h.color], x = yuzde(s.once), y = yuzde(s.sonra);
  const iyi = s.enIyi || s.kayip === 0 || !enM ? null : { san: san(enM.san), from: enM.from, to: enM.to, neden: neden(h.before, enM, en.uci, s.once, en.mat), devam: devamYazi(h.before, en.uci) };
  const no = `${h.before.split(' ')[5]}${h.color === 'w' ? '.' : '...'}`; if (iyi) iyi.no = no;
  const dustu = x - y >= 1 ? ` ${kim} kazanma şansı ${yuzdeDen(x)} ${yuzdeE(y)} düştü.` : '';
  if (b.bitti === 'mat') return { metin: s.sinif === 'muhtesem' ? 'Taş fedasıyla mat!' : 'Mat! Oyun burada bitiyor.', iyi: null };
  if (s.sinif === 'kitap') return { metin: kitapAdi ? `Açılış teorisi: ${kitapAdi}.` : 'Açılış teorisinde bilinen bir hamle.', iyi: null };
  if (s.sinif === 'muhtesem') { const f = s.feda; return { metin: `Gerçek bir ${TAS[f.tas].ad} fedası! ` + (en.mat > 0 && s.enIyi ? `${buyuk(TAS[f.tas].i)} verip ${en.mat} hamlede matı zorluyor.` : `Karşılığında ${RENK[h.color].toLowerCase()} ${s.sonra >= .75 ? 'kazanan bir saldırı elde ediyor' : s.sonra >= .58 ? 'üstünlük kuruyor' : 'konumu tutuyor'}.`), iyi }; }
  if (s.sinif === 'harika') { const ik = sanCevir(h.before, a.satirlar[1].uci, 1)[0]; return { metin: `${neYapti(h, prev)} ${s.once >= .7 && s.ikinci < .6 ? 'Kazancı getiren' : 'Konumu koruyan'} tek iyi hamle` + (ik ? `; sıradaki seçenek ${san(ik.san)} şansı ${yuzdeE(yuzde(s.ikinci))} indirirdi.` : '.'), iyi: null }; }
  if (s.sinif === 'eniyi') return { metin: `${neYapti(h, prev)} En iyi hamle.`, iyi: null };
  if (s.sinif === 'mukemmel') return { metin: `${neYapti(h, prev)} En iyi hamleye çok yakın.`, iyi };
  if (s.sinif === 'iyi') return { metin: `${neYapti(h, prev)} Sağlam, ama biraz daha iyisi vardı.`, iyi };
  // olumsuz sınıflar
  const c = b.bitti ? null : b.satirlar[0], cv = c && sanCevir(h.after, c.uci, 1)[0]; let n = '';
  if (b.bitti === 'berabere') n = 'Oyunu berabereye bağlıyor.';
  else if (c.mat > 0) n = `Rakibe ${c.mat} hamlede mat yolu açıyor: ${san(cv.san)}.`;
  else if (en.mat > 0) n = `${en.mat} hamlede mat vardı ama görülmedi.`;
  else if (s.sinif === 'kacirilan') { const k = kazanc(h.before, en.uci); n = 'Rakibin hatası cezasız kaldı' + (k.net >= 2 && k.en ? `: ${TAS[k.en.captured].ad} kazanmak mümkündü.` : ': kazanan konuma geçme fırsatı kaçtı.'); }
  else if (cv) { const k = kazanc(h.after, c.uci, h.captured ? -DEGER[h.captured] : 0), ilk = k.hamle;
    if (k.net >= 2 && k.en) n = ilk === k.en ? `${kareDeki(ilk.to)} ${TAS[ilk.captured].i} açıkta bırakıyor: ${san(ilk.san)}.` : `${san(cv.san)} yanıtı ${TAS[k.en.captured].ad} kaybettiriyor.`;
    else if (k.net >= 1) n = `${san(cv.san)} yanıtı malzeme kaybettiriyor.`;
    else { const t = tehditler(cv); n = cv.san.includes('+') ? `Rakip ${san(cv.san)} ile şah çekip üstünlüğü ele geçiriyor.` : t.length ? `${san(cv.san)} yanıtı ${kareDeki(t[0].kare)} ${TAS[t[0].tas].e} saldırıyor.` : `Rakibin en güçlü yanıtı ${san(cv.san)}.`; } }
  return { metin: n + (n.length + dustu.length > 92 ? dustu.replace(kim + ' k', 'K') : dustu), iyi };
}
