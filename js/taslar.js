// Üç özgün taş takımı. Çizimler bir kez <defs> içine konur, tahta onları <use> ile çağırır.
import { VERI } from './tas-verisi.js';

// Koyu şah koyu zeminde (oyuncu satırı, rapor) kaybolmasın diye açık bir kenar çizgisi alır.
const KENAR = { ahsap: '#D9B27F', gece: '#A3B8FF', kar: '#0A1E2E' };
const yol = ([d, dolgu, saydam, cizgi, kalin]) => `<path d="${d}" fill="${dolgu}"${saydam < 1 ? ` fill-opacity="${saydam}"` : ''}${cizgi ? ` stroke="${cizgi}" stroke-width="${kalin}"` : ''}/>`;
const grup = (id, katman) => `<g id="${id}" stroke-linejoin="round" stroke-linecap="round">${katman.map(yol).join('')}</g>`;

export function taslarDefs() {
  let o = '';
  for (const [tema, renkler] of Object.entries(VERI)) {
    for (const [r, taslar] of Object.entries(renkler)) for (const [t, k] of Object.entries(taslar)) o += grup(`t-${tema}-${r}${t}`, k);
    const [ilk, ...kalan] = renkler.b.k; o += grup(`t-${tema}-bk-kenar`, [[ilk[0], ilk[1], ilk[2], KENAR[tema], 6], ...kalan]);
  }
  return o;
}
export const tasCiz = (tema, tas, renk, kenar) => `<use href="#t-${tema}-${renk}${tas}${kenar && renk === 'b' && tas === 'k' ? '-kenar' : ''}"/>`;
export const tasSvg = (tema, tas, renk, { etiket, kenar } = {}) => `<svg viewBox="0 0 100 100" ${etiket ? `role="img" aria-label="${etiket}"` : 'aria-hidden="true"'}>${tasCiz(tema, tas, renk, kenar)}</svg>`;

/* ---- alınan taşlar ve malzeme farkı (saf, Node'da sınanabilir) ---- */
const BASLANGIC = { q: 1, r: 2, b: 2, n: 2, p: 8 };
const PUAN = { q: 9, r: 5, b: 3, n: 3, p: 1 };
export const TAS_SIRA = ['q', 'r', 'b', 'n', 'p']; // Vezir, Kale, Fil, At, Piyon
// Bir tarafın başlangıç fazlası taşı = piyon terfileri (şah hariç).
const terfiSay = s => Math.max(0, s.q - 1) + Math.max(0, s.r - 2) + Math.max(0, s.b - 2) + Math.max(0, s.n - 2);
// FEN'den her iki tarafın aldığı taşları (terfi korumalı) ve tahtadaki malzeme farkını hesaplar.
// fark > 0 ise Beyaz önde; yalnız önde olanın dizisine +puan yazılır.
export function alinanTaslarVeFark(fen) {
  const say = { w: { q: 0, r: 0, b: 0, n: 0, p: 0 }, b: { q: 0, r: 0, b: 0, n: 0, p: 0 } };
  for (const c of String(fen).split(' ')[0]) {
    const t = c.toLowerCase();
    if (t === 'k' || !PUAN[t]) continue;
    say[c === t ? 'b' : 'w'][t]++;
  }
  // rakibin eksik taşları = bu tarafın aldıkları; piyonlarda terfiler düşülür, negatif çıkmaz.
  const alinan = rakip => {
    const rt = terfiSay(rakip), o = {};
    for (const t of TAS_SIRA) o[t] = t === 'p' ? Math.max(0, 8 - rakip.p - rt) : Math.max(0, BASLANGIC[t] - rakip[t]);
    return o;
  };
  const puan = s => TAS_SIRA.reduce((top, t) => top + s[t] * PUAN[t], 0);
  return { w: alinan(say.b), b: alinan(say.w), fark: puan(say.w) - puan(say.b) };
}
// Alınan taşların küçük SVG dizisi (üst üste binik) + yalnız önde olan tarafa +puan.
export function alinanTaslarCiz(mat, r, tema) {
  const tasRenk = r === 'w' ? 'b' : 'w'; // alınan taşlar rakibin taşlarıdır
  let s = '';
  for (const t of TAS_SIRA) for (let i = 0; i < mat[r][t]; i++) s += `<span class="tas ${tasRenk}">${tasSvg(tema, t, tasRenk)}</span>`;
  const onde = r === 'w' ? mat.fark > 0 : mat.fark < 0;
  if (onde) s += `<b class="malzeme-fark">+${Math.abs(mat.fark)}</b>`;
  return s;
}
