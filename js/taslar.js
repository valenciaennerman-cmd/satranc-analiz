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
