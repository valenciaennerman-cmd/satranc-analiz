// node --test testler/ — bulmaca kuyruğu (yalnız seçili rengin hataları), çözüm kontrolü, ipucu, oturum.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Chess } from '../uygulama/js/satranc.js';
import { bulmacaKuyrugu, cozumKontrol, ipucuKare, BulmacaOturum, YAKIN_CP } from '../uygulama/js/bulmaca.js';

const BAS = new Chess().fen();
function oyna(sanlar) { const c = new Chess(); const h = sanlar.map(s => c.move(s)); return { h, fenler: [h[0].before, ...h.map(m => m.after)] }; }

test('kuyruk yalnız seçili oyuncunun ?, ??, ✕ hamlelerinin ÖNCESİNDEKİ konumları alır', () => {
  const { h, fenler } = oyna(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5']);
  const sonuc = h.map((m, i) => ({ sinif: i === 2 ? 'vahim' : i === 4 ? 'yanlis' : i === 3 ? 'kacirilan' : 'eniyi' }));
  const konum = fenler.map(() => ({ satirlar: [{ cp: 50, uci: ['d2d4'] }] }));
  const q = bulmacaKuyrugu(h, sonuc, konum, 'w');
  assert.equal(q.length, 2);
  assert.equal(q[0].no, 2);
  assert.equal(q[1].no, 4);
  assert.equal(q[0].fen, h[2].before);
  assert.equal(q[0].enIyiUci, 'd2d4');
  assert.equal(bulmacaKuyrugu(h, sonuc, konum, 'b').length, 1); // siyahın i3 kacirilan
  assert.equal(bulmacaKuyrugu(h, h.map(() => ({ sinif: 'eniyi' })), konum, 'w').length, 0);
});
test('doğru hamle: en iyi birebir kabul', () => {
  const satirlar = [{ cp: 30, uci: ['e2e4'] }, { cp: 20, uci: ['d2d4'] }];
  const r = cozumKontrol(BAS, 'e2', 'e4', null, satirlar);
  assert.equal(r.dogru, true);
  assert.equal(r.enIyi, true);
});
test('yakın alternatif: <=35 cp fark ve konum kazanç/eşit kalıyorsa kabul', () => {
  const satirlar = [{ cp: 100, uci: ['e2e4'] }, { cp: 65, uci: ['d2d4'] }]; // fark 35
  assert.equal(cozumKontrol(BAS, 'd2', 'd4', null, satirlar).dogru, true);
  const uzak = [{ cp: 100, uci: ['e2e4'] }, { cp: 64, uci: ['d2d4'] }]; // fark 36
  assert.equal(cozumKontrol(BAS, 'd2', 'd4', null, uzak).dogru, false);
  const kotu = [{ cp: 30, uci: ['e2e4'] }, { cp: -10, uci: ['d2d4'] }]; // konum kötüleşiyor
  assert.equal(cozumKontrol(BAS, 'd2', 'd4', null, kotu).dogru, false);
});
test('maçtaki hatalı hamle ve yasal olmayan hamle reddedilir', () => {
  const satirlar = [{ cp: 30, uci: ['e2e4'] }, { cp: -200, uci: ['a2a3'] }];
  const r = cozumKontrol(BAS, 'a2', 'a3', null, satirlar);
  assert.equal(r.dogru, false);
  assert.equal(r.neden, 'maçtaki');
  assert.equal(cozumKontrol(BAS, 'e2', 'e5', null, satirlar).neden, 'yasalDegil');
});
test('ipucu yalnız kaynak kareyi söyler', () => {
  assert.equal(ipucuKare('e2e4'), 'e2');
  assert.equal(ipucuKare('g8f6'), 'g8');
});
test('oturum: doğru çözüm sayacı, ilerleme, bitiş özeti', () => {
  const q = [
    { no: 0, fen: BAS, renk: 'w', satirlar: [{ cp: 30, uci: ['e2e4'] }], enIyiUci: 'e2e4' },
    { no: 2, fen: BAS, renk: 'w', satirlar: [{ cp: 30, uci: ['d2d4'] }], enIyiUci: 'd2d4' },
  ];
  const o = new BulmacaOturum(q);
  assert.equal(o.aktif, true);
  assert.equal(o.toplam, 2);
  assert.equal(o.ipucuAl(), 'e2');
  assert.equal(o.ipucu, 1);
  assert.equal(o.dene('e2', 'e4', null).dogru, true);
  assert.equal(o.cozulen, 1);
  assert.equal(o.sonraki(), false);
  assert.equal(o.i, 1);
  assert.equal(o.dene('d2', 'd4', null).dogru, true);
  assert.equal(o.cozulen, 2);
  assert.equal(o.sonraki(), true);
  assert.equal(o.bitti, true);
  assert.equal(o.aktif, false);
});
test('çözümü göster doğru hamleyi döndürür ama kullanıcı çözümü sayılmaz', () => {
  const o = new BulmacaOturum([{ no: 0, fen: BAS, renk: 'w', satirlar: [{ cp: 30, uci: ['e2e4'] }], enIyiUci: 'e2e4' }]);
  const c = o.cozumGoster();
  assert.equal(c.san, 'e4');
  assert.equal(c.from, 'e2');
  assert.equal(o.cozulen, 0);
});
test('boş kuyrukta oturum doğrudan bitti', () => {
  const o = new BulmacaOturum([]);
  assert.equal(o.aktif, false);
  assert.equal(o.bitti, true);
  assert.equal(o.dene('e2', 'e4', null), null);
});
