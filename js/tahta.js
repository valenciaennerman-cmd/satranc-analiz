// SVG tahta: zemin yalnız çevrilince, taşlar her hamlede çizilir. Renkler temanın CSS değişkenlerinden gelir.
// Etkileşim: tıkla-oyna ve sürükle-bırak (Pointer Events), yasal hamle noktaları, terfi seçici, yatay kaydırma.
import { tasCiz } from './taslar.js';
import { rozetIc, SINIF } from './ikonlar.js';
import { Chess } from './satranc.js';
const HARF = 'abcdefgh';

// a karesinden b karesine ok (100 birimlik kareler)
export function okYolu([ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), u = dx / L, v = dy / L, e = L + 6;
  const P = (d, s) => `${(ax + 50 + u * d - v * s).toFixed(1)} ${(ay + 50 + v * d + u * s).toFixed(1)}`;
  return `M${P(8, 9)}L${P(e - 40, 9)}L${P(e - 40, 27)}L${P(e, 0)}L${P(e - 40, -27)}L${P(e - 40, -9)}L${P(8, -9)}Z`;
}
// Kırmızı kesikli tehdit oku: çizgi + üçgen baş (yarı saydam).
export function tehditOkCiz([ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, u = dx / L, v = dy / L;
  const x0 = ax + 50 + u * 12, y0 = ay + 50 + v * 12, x1 = ax + 50 + u * (L - 26), y1 = ay + 50 + v * (L - 26);
  const tx = ax + 50 + u * (L - 4), ty = ay + 50 + v * (L - 4), px = -v, py = u;
  const f = n => n.toFixed(1);
  return `<path class="tehdit-cizgi" d="M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}"/><path class="tehdit-bas" d="M${f(tx)} ${f(ty)}L${f(x1 + px * 15)} ${f(y1 + py * 15)}L${f(x1 - px * 15)} ${f(y1 - py * 15)}Z"/>`;
}

export class Tahta {
  constructor(kutu) {
    this.kutu = kutu;
    let koyu = ''; for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) if ((r + f) % 2) koyu += `M${f * 100} ${r * 100}h100v100h-100Z`;
    kutu.innerHTML = `<svg viewBox="0 0 800 800" role="img"><rect class="kacik" width="800" height="800"/><path class="kkoyu" d="${koyu}"/><g></g><g class="koor"></g><g></g><g></g><g class="etk"></g></svg>`;
    this.svg = kutu.firstChild; [, , this.iz, this.koor, this.taslar, this.ust, this.etk] = this.svg.children; this.ters = null;
    this.secili = null; this.yasal = []; this.gesture = null; this.terfi = null;
    this.cb = null;
  }
  xy(k) { const f = HARF.indexOf(k[0]), r = +k[1]; return this.ters ? [(7 - f) * 100, (r - 1) * 100] : [f * 100, (8 - r) * 100]; }
  // İstemci koordinatından kare adı (ters çevrim dahil).
  kareAl(e) {
    const r = this.svg.getBoundingClientRect(); if (!r.width || !r.height) return null;
    const fx = Math.floor((e.clientX - r.left) / r.width * 8), ry = Math.floor((e.clientY - r.top) / r.height * 8);
    if (fx < 0 || fx > 7 || ry < 0 || ry > 7) return null;
    const f = this.ters ? 7 - fx : fx, rank = this.ters ? ry + 1 : 8 - ry;
    return HARF[f] + rank;
  }
  koordinat() {
    let t = ''; for (let i = 0; i < 8; i++) t += `<text x="7" y="${i * 100 + 25}" class="${i % 2 ? 'ka' : 'kk'}">${this.ters ? i + 1 : 8 - i}</text><text x="${i * 100 + 94}" y="793" text-anchor="end" class="${i % 2 ? 'kk' : 'ka'}">${HARF[this.ters ? 7 - i : i]}</text>`;
    this.koor.innerHTML = t;
  }
  // d: { fen, tema, ters, son:[from,to], ok:[from,to], tehdit:[from,to], sinif, hareket:[from,to], etiket }
  ciz(d) {
    this.secimTemizle(); this.terfiKapat();
    this.tema = d.tema;
    if (this.ters !== d.ters) { this.ters = d.ters; this.koordinat(); }
    let s = ''; d.fen.split(' ')[0].split('/').forEach((satir, r) => { let f = 0; for (const c of satir) { if (/\d/.test(c)) { f += +c; continue; } const kare = HARF[f++] + (8 - r), [x, y] = this.xy(kare), k = c.toLowerCase(); s += `<g data-k="${kare}"><g transform="translate(${x} ${y})">${tasCiz(d.tema, k, c === k ? 'b' : 'w')}</g></g>`; } });
    this.taslar.innerHTML = s;
    let iz = '', ust = ''; if (d.son) {
      const [x, y] = this.xy(d.son[1]); iz = d.son.map(k => { const [a, b] = this.xy(k); return `<rect class="iz" x="${a}" y="${b}" width="100" height="100"/>`; }).join('') + `<rect x="${x + 4}" y="${y + 4}" width="92" height="92" fill="none" stroke="${SINIF[d.sinif].renk}" stroke-width="8"/>`;
      if (d.ok) ust = `<path class="ok" d="${okYolu(this.xy(d.ok[0]), this.xy(d.ok[1]))}"/>`;
      ust += `<g transform="translate(${Math.min(x + 70, 750)} ${Math.max(y - 20, 2)}) scale(2)">${rozetIc(d.sinif, 1.8)}</g>`;
    }
    if (d.tehdit) ust += `<g class="tehdit-ok">${tehditOkCiz(this.xy(d.tehdit[0]), this.xy(d.tehdit[1]))}</g>`;
    this.iz.innerHTML = iz; this.ust.innerHTML = ust; this.svg.setAttribute('aria-label', 'Tahta, ' + d.etiket);
    if (d.hareket && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const el = this.taslar.querySelector(`[data-k="${d.hareket[1]}"]`), [x0, y0] = this.xy(d.hareket[0]), [x1, y1] = this.xy(d.hareket[1]);
      if (el) { this.taslar.append(el); el.animate([{ transform: `translate(${x0 - x1}px,${y0 - y1}px)` }, { transform: 'none' }], { duration: 200, easing: 'ease-out' }); }
    }
  }

  /* ---- etkileşim ---- */
  // cb: { fenAl(), oyna(from,to,terfi), kaydir(dx), dokun() -> true ise hareket yutulur }
  etkilesimKur(cb) {
    this.cb = cb;
    this.svg.addEventListener('pointerdown', e => this._down(e));
    this.svg.addEventListener('pointermove', e => this._move(e));
    this.svg.addEventListener('pointerup', e => this._up(e));
    this.svg.addEventListener('pointercancel', e => this._cancel(e));
  }
  secimTemizle() { this.secili = null; this.yasal = []; if (this.etk) this.etk.innerHTML = ''; const g = this.taslar?.querySelector('[data-k].soluk'); if (g) g.classList.remove('soluk'); }
  _secimCiz() {
    if (!this.secili) { this.etk.innerHTML = ''; return; }
    const [sx, sy] = this.xy(this.secili);
    let s = `<rect class="sec-kare" x="${sx}" y="${sy}" width="100" height="100"/>`;
    for (const m of this.yasal) { const [x, y] = this.xy(m.to); s += m.captured ? `<circle class="halka" cx="${x + 50}" cy="${y + 50}" r="44"/>` : `<circle class="nokta" cx="${x + 50}" cy="${y + 50}" r="16"/>`; }
    this.etk.innerHTML = s;
  }
  _down(e) {
    if (!this.cb || e.button > 0) return;
    if (this.cb.dokun && this.cb.dokun()) return; // ör. ceza önizlemesini durdur, kontrolü kullanıcıya ver
    const fen = this.cb.fenAl(); if (!fen) return;
    const sq = this.kareAl(e); if (!sq) return;
    const c = new Chess(fen), turn = c.turn(), piece = c.get(sq);
    if (piece && piece.color === turn) {
      const onceki = this.secili;
      this.secili = sq; this.yasal = c.moves({ square: sq, verbose: true }); this._secimCiz();
      this.gesture = { id: e.pointerId, x0: e.clientX, y0: e.clientY, parca: sq, ghost: null, moved: false, toggle: onceki === sq };
      this.svg.setPointerCapture(e.pointerId); e.preventDefault();
    } else if (this.secili && this.yasal.some(m => m.to === sq)) {
      this.gesture = null; this._hamleDene(this.secili, sq); e.preventDefault();
    } else {
      this.secimTemizle();
      this.gesture = { id: e.pointerId, x0: e.clientX, y0: e.clientY, parca: null, ghost: null, moved: false };
      this.svg.setPointerCapture(e.pointerId);
    }
  }
  _move(e) {
    const g = this.gesture; if (!g || e.pointerId !== g.id) return;
    if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > 6) g.moved = true;
    if (g.parca && g.moved) {
      if (!g.ghost) {
        const el = this.taslar.querySelector(`[data-k="${g.parca}"]`); if (!el) return;
        el.classList.add('soluk');
        g.ghost = el.cloneNode(true); g.ghost.classList.add('hayalet'); g.ghost.removeAttribute('data-k');
        g.ghost.firstChild.setAttribute('transform', 'translate(0 0)'); // iç ötelemeyi sıfırla; dış transform imleci izler
        this.etk.appendChild(g.ghost);
      }
      const r = this.svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 800, y = (e.clientY - r.top) / r.height * 800;
      g.ghost.setAttribute('transform', `translate(${x - 50} ${y - 50})`);
    }
  }
  _up(e) {
    const g = this.gesture; if (!g || e.pointerId !== g.id) return; this.gesture = null;
    try { this.svg.releasePointerCapture(e.pointerId); } catch { /* yok */ }
    if (g.ghost) { g.ghost.remove(); const el = this.taslar.querySelector(`[data-k="${g.parca}"]`); if (el) el.classList.remove('soluk'); }
    if (g.parca) {
      const sq = this.kareAl(e);
      if (g.moved && sq && sq !== g.parca && this.yasal.some(m => m.to === sq)) this._hamleDene(g.parca, sq);
      else if (!g.moved && g.toggle) this.secimTemizle();
      else this._secimCiz();
    } else {
      const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
      if (Math.abs(dx) > 40 && Math.abs(dx) > 1.5 * Math.abs(dy)) this.cb.kaydir?.(dx);
    }
  }
  _cancel(e) {
    const g = this.gesture; if (!g || e.pointerId !== g.id) return; this.gesture = null;
    if (g.ghost) { g.ghost.remove(); const el = this.taslar.querySelector(`[data-k="${g.parca}"]`); if (el) el.classList.remove('soluk'); }
    this._secimCiz();
  }
  _hamleDene(from, to) {
    const fen = this.cb.fenAl(); if (!fen) return;
    const ms = new Chess(fen).moves({ square: from, verbose: true }).filter(m => m.to === to);
    if (!ms.length) return;
    if (ms.some(m => m.promotion)) { this._terfiAc(from, to, new Chess(fen).turn()); return; }
    this.secimTemizle(); this.cb.oyna(from, to, null);
  }
  _terfiAc(from, to, renk) {
    this.terfiKapat();
    const sec = document.createElement('div'); sec.className = 'terfi-secici'; sec.setAttribute('role', 'dialog'); sec.setAttribute('aria-label', 'Terfi seçimi');
    const AD = { q: 'Vezir', r: 'Kale', b: 'Fil', n: 'At' };
    sec.innerHTML = ['q', 'r', 'b', 'n'].map(t => `<button type="button" data-t="${t}" aria-label="${AD[t]}"><svg viewBox="0 0 100 100" aria-hidden="true">${tasCiz(this.tema, t, renk)}</svg><span>${AD[t]}</span></button>`).join('') + '<button type="button" class="terfi-iptal" aria-label="Vazgeç">&#10005;</button>';
    sec.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('terfi-iptal')) { this.terfiKapat(); this.secimTemizle(); return; }
      const t = b.dataset.t; this.terfiKapat(); this.secimTemizle(); this.cb.oyna(from, to, t);
    });
    this.kutu.appendChild(sec); this.terfi = sec;
  }
  terfiKapat() { if (this.terfi) { this.terfi.remove(); this.terfi = null; } }
  // Bulmaca ipucu: yalnızca oynanması gereken taşın karesini vurgular (hedef söylenmez).
  ipucuGoster(kare) {
    if (!kare) return; const [x, y] = this.xy(kare);
    this.etk.innerHTML = `<rect class="ipucu-kare" x="${x + 4}" y="${y + 4}" width="92" height="92"/>`;
  }
}
