// node --test testler/ — serbest analiz dalı: dal açma, birleşme, geri/ileri, kökte ana maça dönüş, kesme.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Chess } from '../uygulama/js/satranc.js';
import { SerbestAnaliz } from '../uygulama/js/serbest.js';

const BAS = new Chess().fen();
const gercekE4 = { from: 'e2', to: 'e4', promotion: undefined };

test('farklı hamle dal açar, FEN ve SAN güncellenir', () => {
  const s = new SerbestAnaliz();
  s.dalAc(0, BAS);
  const r = s.oyna('d2', 'd4', null, gercekE4);
  assert.ok(r && r.hamle);
  assert.equal(s.aktif, true);
  assert.equal(s.adimlar.length, 1);
  assert.equal(s.no, 1);
  assert.equal(s.sonHamle.san, 'd4');
  assert.equal(s.fen, new Chess(BAS).move('d4').after);
});
test('gerçek maçtaki hamle birebir aynıysa birleşir (dal açılmaz)', () => {
  const s = new SerbestAnaliz();
  s.dalAc(0, BAS);
  const r = s.oyna('e2', 'e4', null, gercekE4);
  assert.deepEqual(r, { birles: true });
  assert.equal(s.adimlar.length, 0);
});
test('yasal olmayan hamle reddedilir', () => {
  const s = new SerbestAnaliz();
  s.dalAc(0, BAS);
  assert.equal(s.oyna('e2', 'e5', null, gercekE4), null);
  assert.equal(s.adimlar.length, 0);
});
test('sol tuşla köke dönünce ana maça birleşme sinyali', () => {
  const s = new SerbestAnaliz();
  s.dalAc(5, BAS);
  s.oyna('d2', 'd4', null, null);
  assert.deepEqual(s.geri(), { no: 0 });
  const c = s.geri();
  assert.deepEqual(c, { cik: true, no: 5 });
  assert.equal(s.aktif, false);
});
test('dal içinde ileri/geri gezinme', () => {
  const s = new SerbestAnaliz();
  s.dalAc(0, BAS);
  s.oyna('d2', 'd4', null, null);
  s.oyna('g8', 'f6', null, null);
  assert.equal(s.no, 2);
  assert.deepEqual(s.geri(), { no: 1 });
  assert.deepEqual(s.ileri(), { no: 2 });
  assert.equal(s.ileri(), null); // ucda
  s.basa(); assert.equal(s.no, 0);
  s.sona(); assert.equal(s.no, 2);
});
test('kökten farklı hamle ileri geçmişi keser', () => {
  const s = new SerbestAnaliz();
  s.dalAc(0, BAS);
  s.oyna('d2', 'd4', null, null);
  s.oyna('g8', 'f6', null, null);
  s.geri(); // no 1, siyah oynar
  const r = s.oyna('d7', 'd5', null, null);
  assert.ok(r.hamle);
  assert.equal(s.adimlar.length, 2);
  assert.equal(s.adimlar[1].san, 'd5');
  assert.equal(s.no, 2);
});
test('mevcut dal adımı yeniden oynanınca dal uzamaz, içinde ilerler', () => {
  const s = new SerbestAnaliz();
  s.dalAc(0, BAS);
  s.oyna('d2', 'd4', null, null);
  s.oyna('g8', 'f6', null, null);
  s.basa();
  const r = s.oyna('d2', 'd4', null, null);
  assert.equal(r.mevcut, true);
  assert.equal(s.adimlar.length, 2);
  assert.equal(s.no, 1);
});
test('terfi hamlesi seçilen parçayla oynanır, terfisiz reddedilir', () => {
  const fen = '8/P7/8/8/8/8/8/4K2k w - - 0 1';
  const s = new SerbestAnaliz();
  s.dalAc(0, fen);
  assert.equal(s.oyna('a7', 'a8', null, null), null);
  const r = s.oyna('a7', 'a8', 'q', null);
  assert.ok(r && r.hamle);
  assert.equal(r.hamle.promotion, 'q');
  assert.equal(s.sonHamle.promotion, 'q');
});
test('sifirla dalı tamamen temizler', () => {
  const s = new SerbestAnaliz();
  s.dalAc(3, BAS);
  s.oyna('d2', 'd4', null, null);
  s.sifirla();
  assert.equal(s.aktif, false);
  assert.equal(s.adimlar.length, 0);
  assert.equal(s.no, 0);
  assert.equal(s.geri(), null);
});
