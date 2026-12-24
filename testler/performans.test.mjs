// node --test testler/ — tahmini ELO, üç evre ayrımı, harf notu ve NaN üretmeme garantisi.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Chess } from '../uygulama/js/satranc.js';
import { eloHesapla, evreKarnesi, evreSinirlari, harfNotu, kazanmaYuzdesi, hamleDogruluk, konumAgirlik, oyunSonuMu, malzeme } from '../uygulama/js/performans.js';

const BAS = new Chess().fen();
function oyna(sanlar) { const c = new Chess(); const h = sanlar.map(s => c.move(s)); return { h, fenler: [h[0].before, ...h.map(m => m.after)] }; }
function sahte(h, fenler, kayip = 0, cp = 0) {
  return { sonuc: h.map(() => ({ kayip, once: .5, sonra: Math.max(0, .5 - kayip), sinif: kayip === 0 ? 'eniyi' : 'hatali' })), konum: fenler.map(() => ({ satirlar: [{ cp, uci: ['e2e4'] }] })) };
}
// 20 ply, hiç taş alınmamış sakin bir İtalyan açılışı -> oyun sonuna ulaşılmaz.
const UZUN = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O', 'O-O', 'Re1', 'Re8', 'Nbd2', 'Nfd7', 'Nf1', 'Nf8', 'Ng3', 'Ng6'];

test('harf notu sınır değerleri', () => {
  assert.equal(harfNotu(100), 'A+'); assert.equal(harfNotu(94), 'A+'); assert.equal(harfNotu(93.9), 'A');
  assert.equal(harfNotu(88), 'A'); assert.equal(harfNotu(87.9), 'B'); assert.equal(harfNotu(78), 'B');
  assert.equal(harfNotu(77.9), 'C'); assert.equal(harfNotu(66), 'C'); assert.equal(harfNotu(65.9), 'D');
  assert.equal(harfNotu(52), 'D'); assert.equal(harfNotu(51.9), 'F'); assert.equal(harfNotu(0), 'F');
});
test('kazanma yüzdesi eğrisi ve clamp', () => {
  assert.ok(Math.abs(kazanmaYuzdesi(0) - 50) < 1e-9);
  assert.ok(kazanmaYuzdesi(1000) > 97); assert.ok(kazanmaYuzdesi(-1000) < 3);
  assert.ok(kazanmaYuzdesi(5000) <= 100); assert.ok(kazanmaYuzdesi(-5000) >= 0);
});
test('hamle doğruluğu kazanma kaybından', () => {
  assert.ok(hamleDogruluk(0) > 99); assert.equal(hamleDogruluk(100), 0); assert.ok(hamleDogruluk(10) > 60);
});
test('konum zorluk ağırlığı', () => {
  assert.equal(konumAgirlik(700, 30, 0), .5);
  assert.equal(konumAgirlik(0, 1, 0), .5);
  assert.equal(konumAgirlik(100, 30, 0), 1.35);
  assert.equal(konumAgirlik(100, 30, .2), 1);
  assert.equal(konumAgirlik(400, 20, 0), 1);
});
test('6 tam hamleden kısa maçta ELO yetersiz', () => {
  const { h, fenler } = oyna(UZUN.slice(0, 10)); const { sonuc, konum } = sahte(h, fenler);
  const e = eloHesapla(h, sonuc, konum, fenler, {});
  assert.equal(e.yetersiz, true); assert.equal(e.w, null); assert.equal(e.b, null);
});
test('kusursuz oyun yüksek, kötü oyun düşük ELO; 25 katına yuvarlanır, NaN yok', () => {
  const { h, fenler } = oyna(UZUN);
  const iyi = sahte(h, fenler, 0, 0), kotu = sahte(h, fenler, .4, 0);
  const eIyi = eloHesapla(h, iyi.sonuc, iyi.konum, fenler, {}), eKotu = eloHesapla(h, kotu.sonuc, kotu.konum, fenler, {});
  assert.ok(eIyi.w > 2500 && eIyi.b > 2500); assert.ok(eKotu.w < 1200 && eKotu.b < 1200);
  for (const e of [eIyi, eKotu]) for (const r of ['w', 'b']) { assert.ok(Number.isFinite(e[r])); assert.equal(e[r] % 25, 0); }
});
test('PGN ELO çapası ±450 sapmayı sınırlar (%25 çapa + %75 performans)', () => {
  const { h, fenler } = oyna(UZUN); const { sonuc, konum } = sahte(h, fenler, 0, 0);
  const e = eloHesapla(h, sonuc, konum, fenler, { w: 1500, b: 1500 });
  assert.equal(e.w, 1950); assert.ok(Math.abs(e.w - 1500) <= 450); assert.equal(e.w % 25, 0);
});
test('uç olasılık ve mat değerlerinde NaN üretmez', () => {
  const { h, fenler } = oyna(UZUN);
  const sonuc = h.map((m, i) => ({ kayip: i % 2 ? .5 : 0, once: i % 3 ? 1 : 0, sonra: i % 3 ? 0 : 1, sinif: 'vahim' }));
  const konum = fenler.map(() => ({ satirlar: [{ mat: 3, uci: ['e2e4'] }] }));
  const e = eloHesapla(h, sonuc, konum, fenler, { w: NaN, b: undefined });
  for (const r of ['w', 'b']) assert.ok(Number.isFinite(e[r]));
});
test('açılış sınırı 12-30 ply arasına kelepçelenir', () => {
  const fenler = Array(40).fill(BAS);
  assert.equal(evreSinirlari(40, 0, fenler).acilisSonu, 12);
  assert.equal(evreSinirlari(40, 40, fenler).acilisSonu, 30);
  assert.equal(evreSinirlari(40, 20, fenler).acilisSonu, 20);
  assert.equal(evreSinirlari(8, 20, fenler).acilisSonu, 8);
});
test('oyun sonu malzeme ile tespit edilir (<=26 veya vezir yok <=30)', () => {
  const dusuk = '8/8/8/8/8/1k6/8/1KQ5 w - - 0 1';
  const fenler = Array(40).fill(BAS); fenler[25] = dusuk;
  assert.equal(evreSinirlari(40, 10, fenler).oyunSonuBas, 25);
  assert.equal(oyunSonuMu(dusuk), true);
  const vezirYok = 'rrb1k3/8/8/8/8/8/8/RRBNK3 w - - 0 1';
  assert.equal(malzeme(vezirYok).piyonDisi, 29); assert.equal(malzeme(vezirYok).vezirlerYok, true);
  assert.equal(oyunSonuMu(vezirYok), true);
  assert.equal(oyunSonuMu(BAS), false);
});
test('10 hamlede biten maç: oyun sonu yok (—), açılış ve orta var', () => {
  const { h, fenler } = oyna(UZUN); const { sonuc, konum } = sahte(h, fenler, 0, 0);
  const k = evreKarnesi(h, sonuc, konum, fenler, 'w', 8);
  assert.ok(k.acilis); assert.ok(k.ortasi); assert.equal(k.sonu, null);
  assert.equal(k.acilis.harf, 'A+');
});
test('evre karnesi yüzdeleri 0-100 ve sonlu', () => {
  const { h, fenler } = oyna(UZUN); const { sonuc, konum } = sahte(h, fenler, .2, 0);
  const k = evreKarnesi(h, sonuc, konum, fenler, 'b', 8);
  for (const e of Object.values(k)) if (e) { assert.ok(e.yuzde >= 0 && e.yuzde <= 100); assert.ok(Number.isFinite(e.yuzde)); assert.ok(e.not.length > 0); }
});
