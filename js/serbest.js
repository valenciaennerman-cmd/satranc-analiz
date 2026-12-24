// Serbest analiz dalı: gerçek maçtan ayrılan yasal hamlelerin durum yöneticisi.
// Saf işlevler (DOM yok), Node'da sınanabilir. Kök konum gerçek maçın bir adımına bağlıdır.
import { Chess } from './satranc.js';

const ayni = (m, from, to, terfi) => !!m && m.from === from && m.to === to && (m.promotion || '') === (terfi || '');

export class SerbestAnaliz {
  constructor() { this.sifirla(); }
  get aktif() { return this.kok !== null; }
  sifirla() { this.kok = null; this.adimlar = []; this.no = 0; }
  // no: gerçek maçtaki kök adım indeksi (bu konumdan sonra gerçek maçtan ayrılır), fen: kök konumu.
  dalAc(no, fen) { this.kok = { no, fen }; this.adimlar = []; this.no = 0; }
  get fen() { return this.no ? this.adimlar[this.no - 1].fen : this.kok.fen; }
  get sonHamle() { return this.no ? this.adimlar[this.no - 1] : null; }

  // gercekHamle: kökte gerçek maçın sıradaki hamlesi; birebir aynıysa dal açılmaz, ana maça birleşilir.
  // Dönüş: { birles:true } | { hamle, mevcut? } | null (yasal değil).
  oyna(from, to, terfi, gercekHamle = null) {
    if (!this.aktif) return null;
    if (this.no === 0 && !this.adimlar.length && ayni(gercekHamle, from, to, terfi)) return { birles: true };
    // Daha önce oynanmış dal adımı yeniden oynanıyorsa dalı uzatma, içinde ilerle.
    if (this.no < this.adimlar.length && ayni(this.adimlar[this.no], from, to, terfi)) { this.no++; return { hamle: this.adimlar[this.no - 1], mevcut: true }; }
    let m; try { m = new Chess(this.fen).move({ from, to, promotion: terfi }); } catch { return null; }
    this.adimlar.length = this.no; // kökten sonra farklı hamle: ileri geçmişi kes
    this.adimlar.push({ from: m.from, to: m.to, san: m.san, fen: m.after, color: m.color, captured: m.captured || null, promotion: m.promotion || null });
    this.no = this.adimlar.length;
    return { hamle: this.adimlar[this.no - 1] };
  }

  // Sol tuş: kökteyse daldan çıkıp ana maça döner ({ cik:true, no }), değilse bir adım geri.
  geri() {
    if (!this.aktif) return null;
    if (this.no === 0) { const no = this.kok.no; this.sifirla(); return { cik: true, no }; }
    this.no--; return { no: this.no };
  }
  ileri() { if (!this.aktif || this.no >= this.adimlar.length) return null; this.no++; return { no: this.no }; }
  basa() { if (!this.aktif) return null; this.no = 0; return { no: 0 }; }
  sona() { if (!this.aktif) return null; this.no = this.adimlar.length; return { no: this.no }; }
}
