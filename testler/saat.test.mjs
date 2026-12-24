// node --test testler/ — %clk / TimeControl ayrıştırma, harcanan süre, acele hata / zaman sıkışması, biçimleme.
import test from 'node:test'; import assert from 'node:assert/strict';
import { timeControlCoz, clkSn, clkSerisi, harcananSn, aceleHataMi, zamanSikismasiMi, saatKocluk, saatYaz, kalanSure, aceleNot, zamanNot } from '../uygulama/js/saat.js';

const PGN = `[Event "Test"]
[TimeControl "600+5"]
[White "A"]
[Black "B"]

1. e4 {[%clk 0:09:55]} e5 {[%clk 0:09:50]} 2. Nf3 {[%clk 0:09:48]} Nc6 {[%clk 0:09:40]} *`;

test('TimeControl ayrıştırma (artırmalı, periyodik, geçersiz)', () => {
  assert.deepEqual(timeControlCoz('600+5'), { baslangic: 600, artirim: 5 });
  assert.deepEqual(timeControlCoz('300'), { baslangic: 300, artirim: 0 });
  assert.deepEqual(timeControlCoz('2+1'), { baslangic: 2, artirim: 1 });
  assert.deepEqual(timeControlCoz('40/600+5'), { baslangic: 600, artirim: 5 });
  assert.equal(timeControlCoz('-'), null);
  assert.equal(timeControlCoz('*'), null);
  assert.equal(timeControlCoz(''), null);
});
test('%clk saatlerini saniyeye çevirir', () => {
  assert.equal(clkSn('0:09:54.3'), 594.3);
  assert.equal(clkSn('9:54'), 594);
  assert.equal(clkSn('0:54.3'), 54.3);
});
test('clkSerisi PGN yorumlarını hamle sırasıyla çıkarır', () => {
  const s = clkSerisi(PGN);
  assert.deepEqual(s.saatler, [595, 590, 588, 580]);
  assert.equal(s.baslangic, 600);
  assert.equal(s.artirim, 5);
});
test('saatsiz PGN zarif boş dönüş', () => {
  assert.equal(clkSerisi('[White "a"]\n\n1. e4 e5 *'), null);
  assert.equal(clkSerisi(''), null);
  assert.equal(harcananSn(null, 0), null);
  assert.equal(saatKocluk(null, 0, 'vahim'), '');
});
test('harcanan süre artırmayı hesaba katar', () => {
  const s = clkSerisi(PGN);
  assert.equal(harcananSn(s, 0), 5);   // 600 - 595
  assert.equal(harcananSn(s, 1), 10);  // 595 + 5 - 590
  assert.equal(harcananSn(s, 2), 7);   // 590 + 5 - 588
  assert.equal(harcananSn(s, 3), 13);  // 588 + 5 - 580
  assert.equal(harcananSn(s, 9), null);
});
test('acele hata: mermi <1.2 sn, yıldırım <2.8 sn, yeterli süre varken', () => {
  const mermi = { saatler: [59], baslangic: 60, artirim: 0 };
  assert.equal(aceleHataMi(mermi, 0, 'vahim'), true);   // 1 sn harcadı
  const mermiYavas = { saatler: [58], baslangic: 60, artirim: 0 };
  assert.equal(aceleHataMi(mermiYavas, 0, 'vahim'), false); // 2 sn >= 1.2
  const blitz = { saatler: [298], baslangic: 300, artirim: 0 };
  assert.equal(aceleHataMi(blitz, 0, 'yanlis'), true);  // 2 sn < 2.8
  const blitzYavas = { saatler: [297], baslangic: 300, artirim: 0 };
  assert.equal(aceleHataMi(blitzYavas, 0, 'yanlis'), false); // 3 sn
  assert.equal(aceleHataMi(blitz, 0, 'eniyi'), false);  // hata değil
});
test('acele hata için süre eşiği: başlangıcın %25\'i, en az 20 sn', () => {
  const azSure = { saatler: [10], baslangic: 60, artirim: 0 }; // kalan 10 < 20
  assert.equal(aceleHataMi(azSure, 0, 'vahim'), false);
});
test('zaman sıkışması: <10 sn kala hata', () => {
  const s = { saatler: [7], baslangic: 300, artirim: 0 };
  assert.equal(zamanSikismasiMi(s, 0, 'yanlis'), true);
  assert.equal(zamanSikismasiMi({ saatler: [50], baslangic: 300, artirim: 0 }, 0, 'yanlis'), false);
  assert.equal(zamanSikismasiMi(s, 0, 'eniyi'), false);
});
test('koçluk notu önceliği ve metni', () => {
  const s = { saatler: [7], baslangic: 300, artirim: 0 };
  assert.equal(saatKocluk(s, 0, 'vahim'), zamanNot(7));
  assert.match(saatKocluk(s, 0, 'vahim'), /Zaman sıkışmasında/);
  const b = { saatler: [298], baslangic: 300, artirim: 0 };
  assert.equal(saatKocluk(b, 0, 'yanlis'), aceleNot(2));
  assert.match(aceleNot(2), /acele oynayıp hata yaptın/);
});
test('kalan süre biçimi', () => {
  assert.equal(saatYaz(54), '0:54');
  assert.equal(saatYaz(600), '10:00');
  assert.equal(saatYaz(594.3), '9:54');
  assert.equal(saatYaz(7.4), '0:07.4');
  assert.equal(saatYaz(null), '');
});
test('kalanSure rengin son hamlesindeki saati verir', () => {
  const s = { saatler: [590, 585, 580, 575], baslangic: 600, artirim: 0 };
  const h = [{ color: 'w' }, { color: 'b' }, { color: 'w' }, { color: 'b' }];
  assert.equal(kalanSure(s, h, 2, 'w'), 590);
  assert.equal(kalanSure(s, h, 2, 'b'), 585);
  assert.equal(kalanSure(s, h, 0, 'w'), 600);
  assert.equal(kalanSure(null, h, 2, 'w'), null);
});
