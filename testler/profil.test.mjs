// node --test testler/ — PGN kullanıcı adı eşleştirme, renk tespiti ve başlık ayrıştırma.
import test from 'node:test'; import assert from 'node:assert/strict';
import { eslesmeBul, pgnBaslik, pgnKimlik, HAZIR_AVATARLAR } from '../uygulama/js/profil.js';

const P = { takmaAd: 'Kaptan', emoji: '⚡', avatar: null, lichess: 'Hikaru', chesscom: 'MagnusC' };

test('PGN ad eşleştirme ve renk tespiti', () => {
  assert.deepEqual(eslesmeBul(P, 'hikaru', 'Rakip'), { renk: 'w' });
  assert.deepEqual(eslesmeBul(P, 'Rakip', 'MAGNUSC'), { renk: 'b' });
  assert.deepEqual(eslesmeBul(P, 'Kaptan', 'Rakip'), { renk: 'w' });
  assert.deepEqual(eslesmeBul(P, 'Rakip', 'kaptan'), { renk: 'b' });
  assert.equal(eslesmeBul(P, 'Baska', 'Rakip'), null);
  assert.equal(eslesmeBul({ takmaAd: '', lichess: '', chesscom: '' }, 'x', 'y'), null);
});
test('eşleştirme büyük/küçük harf, boşluk kırpma ve Türkçe ı/İ', () => {
  assert.deepEqual(eslesmeBul(P, '  HİKARU  ', 'x'), { renk: 'w' });
  assert.deepEqual(eslesmeBul({ ...P, lichess: 'hıkaru' }, 'HIKARU', 'x'), { renk: 'w' });
  assert.deepEqual(eslesmeBul({ ...P, takmaAd: '  Kaptan  ' }, 'kaptan', 'x'), { renk: 'w' });
});
test('PGN başlık ayrıştırma (büyük/küçük harf duyarsız, kırpma)', () => {
  const pgn = '[White " Magnus "]\n[black "Hikaru"]\n[WhiteElo "2800"]\n[BlackElo "2750"]\n\n1. e4 *';
  assert.equal(pgnBaslik(pgn, 'White'), 'Magnus');
  assert.equal(pgnBaslik(pgn, 'black'), 'Hikaru');
  assert.equal(pgnBaslik(pgn, 'WhiteElo'), '2800');
  assert.equal(pgnBaslik(pgn, 'Yok'), null);
});
test('pgnKimlik ad ve ELO çıkarır (PGN yoksa mac alanları)', () => {
  const mac = { beyaz: { ad: 'a', puan: 1000 }, siyah: { ad: 'b', puan: 1100 }, pgn: '[White "AdW"]\n[Black "AdB"]\n[WhiteElo "2000"]\n[BlackElo "2100"]\n\n1. e4 *' };
  const k = pgnKimlik(mac);
  assert.equal(k.beyaz, 'AdW'); assert.equal(k.siyah, 'AdB'); assert.equal(k.wElo, 2000); assert.equal(k.bElo, 2100);
  const k2 = pgnKimlik({ beyaz: { ad: 'x', puan: 1500 }, siyah: { ad: 'y', puan: 1600 } });
  assert.equal(k2.beyaz, 'x'); assert.equal(k2.wElo, 1500);
});
test('en az 5 hazır SVG avatar, hepsi data URL', () => {
  assert.ok(HAZIR_AVATARLAR.length >= 5);
  for (const a of HAZIR_AVATARLAR) assert.ok(a.url.startsWith('data:image/svg+xml,'));
});
