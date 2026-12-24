// SVG tahta: zemin yalnız çevrilince, taşlar her hamlede çizilir. Renkler temanın CSS değişkenlerinden gelir.
import { tasCiz } from './taslar.js';
import { rozetIc, SINIF } from './ikonlar.js';
const HARF = 'abcdefgh';

// a karesinden b karesine ok (100 birimlik kareler)
export function okYolu([ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), u = dx / L, v = dy / L, e = L + 6;
  const P = (d, s) => `${(ax + 50 + u * d - v * s).toFixed(1)} ${(ay + 50 + v * d + u * s).toFixed(1)}`;
  return `M${P(8, 9)}L${P(e - 40, 9)}L${P(e - 40, 27)}L${P(e, 0)}L${P(e - 40, -27)}L${P(e - 40, -9)}L${P(8, -9)}Z`;
}

export class Tahta {
  constructor(kutu) {
    let koyu = ''; for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) if ((r + f) % 2) koyu += `M${f * 100} ${r * 100}h100v100h-100Z`;
    kutu.innerHTML = `<svg viewBox="0 0 800 800" role="img"><rect class="kacik" width="800" height="800"/><path class="kkoyu" d="${koyu}"/><g></g><g class="koor"></g><g></g><g></g></svg>`;
    this.svg = kutu.firstChild; [, , this.iz, this.koor, this.taslar, this.ust] = this.svg.children; this.ters = null;
  }
  xy(k) { const f = HARF.indexOf(k[0]), r = +k[1]; return this.ters ? [(7 - f) * 100, (r - 1) * 100] : [f * 100, (8 - r) * 100]; }
  koordinat() {
    let t = ''; for (let i = 0; i < 8; i++) t += `<text x="7" y="${i * 100 + 25}" class="${i % 2 ? 'ka' : 'kk'}">${this.ters ? i + 1 : 8 - i}</text><text x="${i * 100 + 94}" y="793" text-anchor="end" class="${i % 2 ? 'kk' : 'ka'}">${HARF[this.ters ? 7 - i : i]}</text>`;
    this.koor.innerHTML = t;
  }
  // d: { fen, tema, ters, son:[from,to], ok:[from,to], sinif, hareket:[from,to], etiket }
  ciz(d) {
    if (this.ters !== d.ters) { this.ters = d.ters; this.koordinat(); }
    let s = ''; d.fen.split(' ')[0].split('/').forEach((satir, r) => { let f = 0; for (const c of satir) { if (/\d/.test(c)) { f += +c; continue; } const kare = HARF[f++] + (8 - r), [x, y] = this.xy(kare), k = c.toLowerCase(); s += `<g data-k="${kare}"><g transform="translate(${x} ${y})">${tasCiz(d.tema, k, c === k ? 'b' : 'w')}</g></g>`; } });
    this.taslar.innerHTML = s;
    let iz = '', ust = ''; if (d.son) {
      const [x, y] = this.xy(d.son[1]); iz = d.son.map(k => { const [a, b] = this.xy(k); return `<rect class="iz" x="${a}" y="${b}" width="100" height="100"/>`; }).join('') + `<rect x="${x + 4}" y="${y + 4}" width="92" height="92" fill="none" stroke="${SINIF[d.sinif].renk}" stroke-width="8"/>`;
      if (d.ok) ust = `<path class="ok" d="${okYolu(this.xy(d.ok[0]), this.xy(d.ok[1]))}"/>`;
      ust += `<g transform="translate(${Math.min(x + 70, 750)} ${Math.max(y - 20, 2)}) scale(2)">${rozetIc(d.sinif, 1.8)}</g>`;
    }
    this.iz.innerHTML = iz; this.ust.innerHTML = ust; this.svg.setAttribute('aria-label', 'Tahta, ' + d.etiket);
    if (d.hareket && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const el = this.taslar.querySelector(`[data-k="${d.hareket[1]}"]`), [x0, y0] = this.xy(d.hareket[0]), [x1, y1] = this.xy(d.hareket[1]);
      if (el) { this.taslar.append(el); el.animate([{ transform: `translate(${x0 - x1}px,${y0 - y1}px)` }, { transform: 'none' }], { duration: 200, easing: 'ease-out' }); }
    }
  }
}
