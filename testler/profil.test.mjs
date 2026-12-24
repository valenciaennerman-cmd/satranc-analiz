// node --test testler/ — PGN kullanıcı adı eşleştirme, renk tespiti, başlık ayrıştırma,
// emojisiz profil şeması ve çember kırpıcı (pan/zoom) kelepçe matematiği.
import test from 'node:test'; import assert from 'node:assert/strict';
import { eslesmeBul, pgnBaslik, pgnKimlik, HAZIR_AVATARLAR, VARSAYILAN, profilOku, profilYaz, kelepcele, kirpmaHesapla, KIRP_CEMBER, ZOOM_EN, ZOOM_COK } from '../uygulama/js/profil.js';

const P = { takmaAd: 'Kaptan', avatar: null, lichess: 'Hikaru', chesscom: 'MagnusC' };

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

/* ---- emojisiz profil şeması ---- */
test('varsayılan profilde emoji alanı yok', () => {
  assert.ok(!('emoji' in VARSAYILAN));
});
test('eski sürümden kalma emoji alanı yok sayılır, yeni kayıtta saklanmaz', () => {
  const depo = new Map();
  const sahte = { getItem: k => depo.has(k) ? depo.get(k) : null, setItem: (k, v) => depo.set(k, String(v)), removeItem: k => depo.delete(k) };
  const eski = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: sahte, configurable: true, writable: true });
  try {
    localStorage.setItem('satranc_oyuncu_profili_v1', JSON.stringify({ takmaAd: 'Eski', emoji: '⚡', avatar: null, lichess: 'h', chesscom: 'c' }));
    const p = profilOku();
    assert.equal(p.takmaAd, 'Eski');
    assert.equal(p.lichess, 'h');
    assert.ok(!('emoji' in p));
    assert.ok(profilYaz(p));
    assert.ok(!('emoji' in JSON.parse(localStorage.getItem('satranc_oyuncu_profili_v1'))));
  } finally {
    if (eski) Object.defineProperty(globalThis, 'localStorage', eski); else delete globalThis.localStorage;
  }
});

/* ---- çember kırpıcı: kelepçe (clamp) matematiği ---- */
test('kelepcele değeri aralığa sıkıştırır', () => {
  assert.equal(kelepcele(5, -3, 3), 3);
  assert.equal(kelepcele(-5, -3, 3), -3);
  assert.equal(kelepcele(1.5, -3, 3), 1.5);
  assert.equal(kelepcele(-3, -3, 3), -3);
  assert.equal(kelepcele(3, -3, 3), 3);
});
test('kirpmaHesapla: kısa kenar çemberi tam doldurur (cover)', () => {
  const d = kirpmaHesapla({ genislik: 800, yukseklik: 400, zoom: 1 });
  assert.equal(d.baseScale, KIRP_CEMBER / 400);
  assert.equal(d.toplamOlcek, .45);
  assert.equal(d.maxOffsetX, (800 * .45 - KIRP_CEMBER) / 2);
  assert.equal(d.maxOffsetY, 0); // kısa kenar tam dolduğu için dikey kayma alanı yok
  const dikey = kirpmaHesapla({ genislik: 400, yukseklik: 800, zoom: 1 });
  assert.equal(dikey.baseScale, KIRP_CEMBER / 400);
  assert.equal(dikey.maxOffsetX, 0);
  assert.equal(dikey.maxOffsetY, (800 * .45 - KIRP_CEMBER) / 2);
});
test('kirpmaHesapla: ofsetler çemberde boşluk bırakmayacak şekilde kelepçelenir', () => {
  const artı = kirpmaHesapla({ genislik: 800, yukseklik: 400, zoom: 1, offsetX: 9999, offsetY: 9999 });
  assert.equal(artı.offsetX, artı.maxOffsetX);
  assert.equal(artı.offsetY, 0);
  const eksi = kirpmaHesapla({ genislik: 800, yukseklik: 400, zoom: 1, offsetX: -9999, offsetY: -9999 });
  assert.equal(eksi.offsetX, -eksi.maxOffsetX);
  assert.equal(eksi.offsetY, 0);
  const orta = kirpmaHesapla({ genislik: 800, yukseklik: 400, zoom: 2, offsetX: 30, offsetY: -20 });
  assert.equal(orta.offsetX, 30);
  assert.equal(orta.offsetY, -20);
});
test('zoom küçülünce mevcut ofsetler yeniden kelepçelenir', () => {
  const genis = { genislik: 600, yukseklik: 400, zoom: 3, offsetX: 500, offsetY: 500 };
  const d3 = kirpmaHesapla(genis);
  assert.equal(d3.offsetX, d3.maxOffsetX);
  assert.equal(d3.offsetY, d3.maxOffsetY);
  const d1 = kirpmaHesapla({ ...genis, zoom: 1, offsetX: d3.offsetX, offsetY: d3.offsetY });
  assert.ok(d1.offsetX <= d1.maxOffsetX);
  assert.ok(d1.offsetY <= d1.maxOffsetY);
  assert.equal(d1.offsetX, (600 * .45 - KIRP_CEMBER) / 2);
  assert.equal(d1.offsetY, 0);
});
test('zoom 1–3 aralığına sıkıştırılır', () => {
  assert.equal(kirpmaHesapla({ genislik: 100, yukseklik: 100, zoom: .2 }).zoom, ZOOM_EN);
  assert.equal(kirpmaHesapla({ genislik: 100, yukseklik: 100, zoom: 9 }).zoom, ZOOM_COK);
  assert.equal(kirpmaHesapla({ genislik: 100, yukseklik: 100, zoom: 1.5 }).zoom, 1.5);
});
test('kare görselde zoom 1 iken kayma alanı sıfırdır', () => {
  const d = kirpmaHesapla({ genislik: 500, yukseklik: 500, zoom: 1, offsetX: 40, offsetY: -40 });
  assert.equal(d.maxOffsetX, 0);
  assert.equal(d.maxOffsetY, 0);
  assert.equal(d.offsetX, 0);
  assert.equal(d.offsetY, 0);
  const z = kirpmaHesapla({ genislik: 500, yukseklik: 500, zoom: 2, offsetX: 40, offsetY: -40 });
  assert.equal(z.maxOffsetX, (500 * .72 - KIRP_CEMBER) / 2);
  assert.equal(z.offsetX, 40);
  assert.equal(z.offsetY, -40);
});
