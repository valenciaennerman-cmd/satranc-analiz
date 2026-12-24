// Özgün hamle rozetleri ve arayüz ikonları (24x24). İyi hamleler yuvarlak, hatalar köşeli rozet alır.
const DAIRE = 'M12 0A12 12 0 0 1 12 24A12 12 0 0 1 12 0Z';
const KARE = 'M5 .5H19A4.5 4.5 0 0 1 23.5 5V19A4.5 4.5 0 0 1 19 23.5H5A4.5 4.5 0 0 1 .5 19V5A4.5 4.5 0 0 1 5 .5Z';
export const SINIF = {
  muhtesem: { ad: 'Muhteşem', renk: '#0B8F88', g: 'M8.3 6V13.2M8.3 17.9h.01M15.7 6V13.2M15.7 17.9h.01' },
  harika: { ad: 'Harika', renk: '#3569C4', g: 'M12 6V13.2M12 17.9h.01' },
  eniyi: { ad: 'En iyi', renk: '#357F3B', dolu: true, g: 'M12 5L14.1 9.7L19.2 10.2L15.4 13.6L16.5 18.6L12 16L7.5 18.6L8.6 13.6L4.8 10.2L9.9 9.7Z' },
  mukemmel: { ad: 'Mükemmel', renk: '#5B8F2F', g: 'M4.5 12.5L8 16L14 8.5M12 15.8L12.3 16L19 8.5' },
  iyi: { ad: 'İyi', renk: '#6B8566', g: 'M6.5 12.5L10.5 16.5L17.5 8' },
  kitap: { ad: 'Kitap', renk: '#8C6642', g: 'M12 8.2C10.4 7 8.3 6.8 6 7.1V16.7C8.3 16.4 10.4 16.7 12 17.9C13.6 16.7 15.7 16.4 18 16.7V7.1C15.7 6.8 13.6 7 12 8.2V17.5' },
  hatali: { ad: 'Hatalı', renk: '#EBBB43', kare: true, koyu: true, g: 'M5 8.7A3 3 0 1 1 9.5 11.3C8.4 12 8 12.5 8 13.8M8 17.9h.01M16.7 6V13.2M16.7 17.9h.01' },
  yanlis: { ad: 'Yanlış', renk: '#CC6114', kare: true, g: 'M8.4 8.8A3.7 3.7 0 1 1 14 12C12.5 12.9 12 13.3 12 14.4M12 18.2h.01' },
  vahim: { ad: 'Vahim', renk: '#C42A2A', kare: true, g: 'M4.3 8.7A2.9 2.9 0 1 1 8.7 11.3C7.6 12 7.2 12.5 7.2 13.8M7.2 17.9h.01M13.7 8.7A2.9 2.9 0 1 1 18.1 11.3C17 12 16.6 12.5 16.6 13.8M16.6 17.9h.01' },
  kacirilan: { ad: 'Kaçırılan fırsat', renk: '#AE3E78', kare: true, g: 'M7.5 7.5L16.5 16.5M16.5 7.5L7.5 16.5' },
  sirada: { ad: 'Sırada', renk: '#8A7462', g: 'M7 12h.01M12 12h.01M17 12h.01' },
};
// cizgi: rozet tahtanın ya da grafiğin üstünde duruyorsa çevresindeki açık çizginin kalınlığı
export const rozetIc = (c, cizgi = 0) => { const s = SINIF[c], r = s.koyu ? '#2A1810' : '#FFFFFF';
  return `<path d="${s.kare ? KARE : DAIRE}" fill="${s.renk}"${cizgi ? ` class="muhur" stroke-width="${cizgi}"` : ''}/><path d="${s.g}" fill="${s.dolu ? r : 'none'}" stroke="${r}" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>`; };
export const rozetDefs = () => Object.keys(SINIF).map(c => `<g id="r-${c}">${rozetIc(c)}</g>`).join('');
export const rozet = c => `<svg class="rozet" viewBox="0 0 24 24" aria-hidden="true"><use href="#r-${c}"/></svg>`;

const YOL = {
  geri: 'M14.5 5L7.5 12L14.5 19', cevir: 'M8 20V5M4 9L8 5L12 9M16 4V19M12 15L16 19L20 15', ilk: 'M5 5V19M19 5L10 12L19 19', son: 'M19 5V19M5 5L14 12L5 19',
  onceki: 'M15.5 4.5L8 12L15.5 19.5', sonraki: 'M8.5 4.5L16 12L8.5 19.5', rapor: 'M6 3.5H18V20.5H6ZM9.5 16.5V13M12 16.5V8M14.5 16.5V11', liste: 'M4 6h.01M4 12h.01M4 18h.01M9 6H20M9 12H20M9 18H20', kapat: 'M6 9L12 15L18 9',
  ayar: 'M4 7H12M18 7H20M4 17H6M12 17H20M15 4.5A2.5 2.5 0 1 1 15 9.5A2.5 2.5 0 1 1 15 4.5M9 14.5A2.5 2.5 0 1 1 9 19.5A2.5 2.5 0 1 1 9 14.5',
};
export const ikon = ad => `<svg class="ikon" viewBox="0 0 24 24" aria-hidden="true"><path d="${YOL[ad]}"/></svg>`;
