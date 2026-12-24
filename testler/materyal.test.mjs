// node --test testler/ — alınan taşlar ve malzeme farkı: başlangıç, Anderssen–Dufresne matı, terfi koruması.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Chess } from '../uygulama/js/satranc.js';
import { alinanTaslarVeFark, TAS_SIRA } from '../uygulama/js/taslar.js';

const BAS = new Chess().fen();

test('taş sırası Vezir, Kale, Fil, At, Piyon', () => {
  assert.deepEqual(TAS_SIRA, ['q', 'r', 'b', 'n', 'p']);
});
test('başlangıç FEN: alınan taş yok, fark 0', () => {
  const m = alinanTaslarVeFark(BAS);
  assert.equal(m.fark, 0);
  for (const r of ['w', 'b']) for (const t of TAS_SIRA) assert.equal(m[r][t], 0);
});
test('Anderssen–Dufresne mat konumu: Siyah +12 önde, alınan beyaz vezir/kale/atlar doğru', () => {
  const fen = '1r3kr1/pbpBBp1p/1b3P2/8/8/2P2q2/P4PPP/3R2K1 b - - 0 24';
  const m = alinanTaslarVeFark(fen);
  assert.equal(m.fark, -12); // Siyah 12 puan önde
  // Siyahın aldıkları (eksik beyaz taşlar): vezir 1, kale 1, at 2, piyon 2
  assert.deepEqual(m.b, { q: 1, r: 1, b: 0, n: 2, p: 2 });
  // Beyazın aldıkları (eksik siyah taşlar): at 2, piyon 4
  assert.deepEqual(m.w, { q: 0, r: 0, b: 0, n: 2, p: 4 });
});
test('tek piyon alımı: exd5 sonrası Beyaz +1 ve 1 piyon', () => {
  const c = new Chess(); c.move('e4'); c.move('d5'); c.move('exd5');
  const m = alinanTaslarVeFark(c.fen());
  assert.equal(m.fark, 1);
  assert.equal(m.w.p, 1);
  assert.equal(m.b.p, 0);
});
test('vezir terfisi: negatif veya hatalı yenmiş taş çıkmaz', () => {
  // Beyazın 2 veziri (1 terfi) ve 8 piyonu var; siyah sadece şah.
  const fen = '4k3/8/8/8/8/8/PPPPPPPP/QQ4K1 w - - 0 1';
  const m = alinanTaslarVeFark(fen);
  assert.equal(m.b.q, 0); // 1 - 2 -> negatif değil, 0
  assert.equal(m.b.p, 0); // 8 - 8 - 1 terfi -> 0
  assert.equal(m.w.p, 8); // siyahın 8 piyonu da alınmış
  assert.equal(m.w.q, 1);
  assert.equal(m.fark, 26); // 2 vezir (18) + 8 piyon (8)
});
test('çoklu terfi: piyon kaybı terfi kadar düşülür', () => {
  // Beyaz 3 vezir (2 terfi), 6 piyon; siyah 8 piyon, sadece şah.
  const fen = '4k3/8/8/8/8/8/PPPPPP2/QQQ3K1 w - - 0 1';
  const m = alinanTaslarVeFark(fen);
  assert.equal(m.b.p, 0); // 8 - 6 - 2 = 0
  assert.equal(m.b.q, 0);
  assert.equal(m.w.p, 8);
});
test('malzeme farkı tahtadaki gerçek puanlardan (q9 r5 b3 n3 p1)', () => {
  // Beyaz: 1 kale (5); Siyah: 1 fil (3) -> Beyaz +2
  const fen = '4kb2/8/8/8/8/8/8/4K2R w - - 0 1';
  const m = alinanTaslarVeFark(fen);
  assert.equal(m.fark, 2);
  // beyazın aldıkları (eksik siyah taşlar): vezir 1, kale 2, fil 1, at 2, piyon 8
  assert.deepEqual(m.w, { q: 1, r: 2, b: 1, n: 2, p: 8 });
});
