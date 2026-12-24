// node --test testler/ — Keşfet: 0ms kitap tespiti, UCI->Türkçe SAN, explorer yüzde/NaN koruması, geçmiş kesme.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Chess } from '../uygulama/js/satranc.js';
import { pvYazi, explorerYuzde, explorerSatirlar, KesfetOyun, BAS_FEN, kitapFallback } from '../uygulama/js/kesfet.js';
import { acilisBul, kitapKonum, kitapDevamlari } from '../uygulama/js/acilis.js';

const fenE4 = new Chess().move('e4').after;

test('1. e4 anında yerel kitap tespiti ve açılış adı (ağ yok)', () => {
  const k = kitapKonum(fenE4);
  assert.equal(k.kitap, true);
  assert.ok(k.ad.length > 0);
  const ab = acilisBul([fenE4]);
  assert.equal(ab.sayi, 1);
  assert.match(ab.ad, /Şah Piyonu/);
});
test('kitap dışı konum kitap sayılmaz', () => {
  const dusuk = '8/8/8/8/8/1k6/8/1KQ5 w - - 0 1';
  assert.equal(kitapKonum(dusuk).kitap, false);
  assert.equal(acilisBul([dusuk]).sayi, 0);
});
test('kitapDevamlari başlangıçtan bilinen devamaları verir (fallback)', () => {
  const d = kitapDevamlari(BAS_FEN);
  assert.ok(d.length > 5);
  const e4 = d.find(x => x.uci === 'e2e4');
  assert.ok(e4);
  assert.equal(e4.san, 'e4');
  assert.ok(e4.eco.length === 3);
  assert.deepEqual(kitapFallback(BAS_FEN), d);
});
test('UCI varyasyonu Türkçe SAN satırına hatasız çevrilir', () => {
  assert.equal(pvYazi(BAS_FEN, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5']), '1.e4 e5 2.Af3 Ac6 3.Fb5');
  assert.equal(pvYazi(BAS_FEN, ['e2e4', 'zzzz']), '1.e4'); // geçersiz UCI'da kesilir
  assert.equal(pvYazi(BAS_FEN, []), '');
  assert.equal(pvYazi(fenE4, ['e7e5', 'g1f3']), '1...e5 2.Af3'); // siyah başlangıçlı
});
test('explorer kazanma yüzdeleri ve 0 maç / NaN koruması', () => {
  assert.deepEqual(explorerYuzde(50, 30, 20), { w: 50, d: 30, b: 20 });
  assert.deepEqual(explorerYuzde(0, 0, 0), { w: 0, d: 0, b: 0 });
  assert.deepEqual(explorerYuzde(undefined, null, NaN), { w: 0, d: 0, b: 0 });
  assert.deepEqual(explorerYuzde(1, 1, 1), { w: 33, d: 33, b: 33 });
});
test('explorerSatirlar oynanma yüzdesi ve çubuk yüzdeleri', () => {
  const j = { moves: [
    { uci: 'e2e4', san: 'e4', white: 500, draws: 300, black: 200 },
    { uci: 'd2d4', san: 'd4', white: 300, draws: 300, black: 400 },
  ] };
  const r = explorerSatirlar(j);
  assert.equal(r.length, 2);
  assert.equal(r[0].toplam, 1000);
  assert.equal(r[0].oynanma, 50);
  assert.deepEqual({ w: r[0].w, d: r[0].d, b: r[0].b }, { w: 50, d: 30, b: 20 });
  assert.equal(r[1].oynanma, 50);
  assert.deepEqual(explorerSatirlar({ moves: [] }), []);
  assert.equal(explorerSatirlar({ moves: [{ uci: 'e2e4', san: 'e4', white: 0, draws: 0, black: 0 }] })[0].oynanma, 0);
});
test('geri alıp farklı hamle yapınca ileri geçmiş temiz kesilir', () => {
  const o = new KesfetOyun();
  o.oyna('e2', 'e4'); o.oyna('e7', 'e5'); o.oyna('g1', 'f3');
  assert.equal(o.no, 3);
  o.geri(); assert.equal(o.no, 2); // 1.e4 e5 sonrası, sıra Beyaz'da
  const m = o.oyna('d2', 'd4'); // Nf3 yerine farklı Beyaz hamlesi
  assert.ok(m);
  assert.equal(o.hamleler.length, 3);
  assert.equal(o.hamleler[2].san, 'd4');
  assert.equal(o.fenler.length, 4);
  assert.equal(o.no, 3);
});
test('PGN çıktısı ve yasal olmayan hamle geçmişi bozmaz', () => {
  const o = new KesfetOyun();
  o.oyna('e2', 'e4'); o.oyna('e7', 'e5'); o.oyna('g1', 'f3');
  assert.equal(o.pgn(), '1. e4 e5 2. Nf3 *');
  assert.equal(o.oyna('e2', 'e5'), null);
  assert.equal(o.hamleler.length, 3);
  o.git(0); assert.equal(o.no, 0);
  o.ileri(); assert.equal(o.no, 1);
  o.git(99); assert.equal(o.no, 3);
});
