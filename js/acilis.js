// Açılış kitabı: konumun 7 karakterlik özetine göre arama yapar, hamle sırası fark etmez.
import { ADLAR, KITAP } from '../veri/acilis-verisi.js';
export function anahtar(fen) { // taşlar + sıra + rok + geçerken alma
  const s = fen.split(' ').slice(0, 4).join(' '); let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  return ((a >>> 0) * 16 + ((b >>> 0) & 15)).toString(36).padStart(7, '0').slice(-7);
}
let harita, adlar;
function yukle() { adlar = ADLAR.split('|'); harita = new Map(); for (const p of KITAP.split(' ')) harita.set(p.slice(0, 7), p.length > 7 ? parseInt(p.slice(7), 36) : -1); }
// konumlar: her hamleden SONRAKİ fen listesi. Kitapta kalınan hamle sayısını ve son açılış adını verir.
export function acilisBul(konumlar) {
  if (!harita) yukle(); let sayi = 0, ad = ''; const adHamle = [];
  for (const f of konumlar) { const v = harita.get(anahtar(f)); if (v === undefined) break; sayi++; if (v >= 0) ad = adlar[v]; adHamle.push(ad); }
  return { sayi, ad, eco: ad.slice(0, 3), isim: ad.slice(4), adHamle: adHamle.map(x => x.slice(4)) };
}
