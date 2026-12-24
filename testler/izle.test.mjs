// node --test testler/ — "Cezayı İzle" devam oynatıcısı: pv doğrulama ve zamanlayıcı.
import test from 'node:test'; import assert from 'node:assert/strict';
import { cezaVaryasyonu, izleyiciBaslat } from '../uygulama/js/izle.js';
import { Chess } from '../uygulama/js/satranc.js';
const BAS = new Chess().fen();
const bekle = ms => new Promise(r => setTimeout(r, ms));

test('cezaVaryasyonu geçerli pv\'yi adımlara çevirir', () => {
  const a = cezaVaryasyonu(BAS, ['e2e4', 'e7e5', 'g1f3', 'b8c6'], 4);
  assert.equal(a.length, 4);
  assert.equal(a[0].from, 'e2'); assert.equal(a[0].to, 'e4'); assert.equal(a[0].san, 'e4');
  assert.ok(a[3].fen.split(' ')[1] === 'w');
});
test('geçersiz hamlede durur', () => {
  assert.equal(cezaVaryasyonu(BAS, ['e2e4', 'e7e5', 'h1h3', 'b8c6'], 4).length, 2);
});
test('boş pv ve adet sınırı', () => {
  assert.deepEqual(cezaVaryasyonu(BAS, [], 4), []);
  assert.equal(cezaVaryasyonu(BAS, ['e2e4', 'e7e5', 'g1f3', 'b8c6'], 2).length, 2);
});
test('terfi hamlesi doğrulanır', () => {
  const a = cezaVaryasyonu('8/P7/8/8/8/8/8/4K2k w - - 0 1', ['a7a8q'], 4);
  assert.equal(a.length, 1); assert.ok(a[0].san.includes('=Q'));
});
test('izleyici adımları oynatır, bitince bitti; durdur zamanlayıcıyı temizler', async () => {
  const adimlar = cezaVaryasyonu(BAS, ['e2e4', 'e7e5', 'g1f3'], 3);
  const cizilen = []; let bitti = false;
  izleyiciBaslat({ adimlar, araMs: 5, adimCiz: a => cizilen.push(a.san), bitti: () => { bitti = true; } });
  await bekle(320);
  assert.equal(cizilen.length, 3); assert.ok(bitti);
  const c2 = [];
  izleyiciBaslat({ adimlar, araMs: 5, adimCiz: a => c2.push(a.san) }).durdur();
  await bekle(320);
  assert.equal(c2.length, 0);
});
