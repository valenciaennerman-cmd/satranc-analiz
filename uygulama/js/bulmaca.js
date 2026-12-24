// "Hatalarımı Çöz": oyuncunun kendi hatalı hamlelerinden spoilersız bulmaca kuyruğu ve çözüm kontrolü. Saf, Node'da sınanabilir.
import { Chess } from './satranc.js';

export const BULMACA_SINIF = ['yanlis', 'vahim', 'kacirilan']; // ?, ??, ✕
export const YAKIN_CP = 35;

// Oyuncunun (renk) hatalı hamlelerinin hemen ÖNCESİNDEKİ konumlar, maç sırasıyla.
export function bulmacaKuyrugu(hamleler, sonuc, konum, renk) {
  const q = [];
  for (let i = 0; i < hamleler.length; i++) {
    if (hamleler[i].color !== renk) continue;
    const s = sonuc[i]; if (!s || !BULMACA_SINIF.includes(s.sinif)) continue;
    const a = konum[i]; if (!a?.satirlar?.length) continue;
    const h = hamleler[i];
    q.push({ no: i, fen: h.before, renk, satirlar: a.satirlar, enIyiUci: a.satirlar[0].uci[0], gercekUci: h.from + h.to + (h.promotion || '') });
  }
  return q;
}

// Oynanan hamle doğru mu? enIyi birebir VEYA multiPv alternatifi <=35 cp fark ve konum kazanç/eşit kalıyor.
export function cozumKontrol(fen, from, to, terfi, satirlar) {
  let m; try { m = new Chess(fen).move({ from, to, promotion: terfi }); } catch { return { dogru: false, neden: 'yasalDegil' }; }
  const uci = m.from + m.to + (m.promotion || '');
  const en = satirlar[0];
  if (en.uci[0] === uci || m.san.endsWith('#')) return { dogru: true, enIyi: true, san: m.san, uci };
  const alt = satirlar.find(p => p.uci[0] === uci);
  if (alt && alt.cp !== undefined && en.cp !== undefined && en.cp - alt.cp <= YAKIN_CP && alt.cp >= 0) return { dogru: true, enIyi: false, san: m.san, uci };
  return { dogru: false, neden: 'maçtaki', san: m.san, uci };
}

export const ipucuKare = enIyiUci => enIyiUci.slice(0, 2);

// Bulmaca oturumu durumu (saf): kuyruk, ilerleme, ipucu adımları.
export class BulmacaOturum {
  constructor(kuyruk) { this.kuyruk = kuyruk; this.i = 0; this.cozulen = 0; this.ipucu = 0; this.bitti = kuyruk.length === 0; }
  get aktif() { return !this.bitti && this.i < this.kuyruk.length; }
  get konum() { return this.kuyruk[this.i]; }
  get toplam() { return this.kuyruk.length; }
  dene(from, to, terfi) {
    if (!this.aktif) return null;
    const r = cozumKontrol(this.konum.fen, from, to, terfi, this.konum.satirlar);
    if (r.dogru) { this.cozulen++; this.ipucu = 0; }
    return r;
  }
  // Çözümü göster: doğru hamleyi döndürür (kullanıcı çözümü sayılmaz), ipucunu sıfırlar.
  cozumGoster() {
    if (!this.aktif) return null;
    const u = this.konum.enIyiUci; let m;
    try { m = new Chess(this.konum.fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { return null; }
    this.ipucu = 0; return { san: m.san, from: m.from, to: m.to, uci: u };
  }
  sonraki() { if (!this.aktif) return this.bitti; this.i++; this.ipucu = 0; if (this.i >= this.kuyruk.length) this.bitti = true; return this.bitti; }
  ipucuAl() { if (!this.aktif) return null; this.ipucu = 1; return ipucuKare(this.konum.enIyiUci); }
}
