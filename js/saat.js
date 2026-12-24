// PGN %clk ve TimeControl ayrıştırma; hamle süresi, acele hata ve zaman sıkışması tespiti. Saf, Node'da sınanabilir.

// "600+5", "300", "2+1", "40/600+0" -> { baslangic, artirim } (saniye). "-" / "*" / yok -> null.
export function timeControlCoz(baslik) {
  const s = String(baslik ?? '').trim();
  if (!s || s === '-' || s === '*') return null;
  const parca = s.includes('/') ? s.split('/').pop() : s; // ilk periyot: 40/600+5 -> 600+5
  const m = parca.match(/^(\d+)(?:\+(\d+))?$/);
  if (!m) return null;
  return { baslangic: +m[1], artirim: +(m[2] || 0) };
}

// "0:09:54.3" / "9:54" / "0:54.3" -> saniye (float)
export function clkSn(s) {
  const p = String(s).split(':').map(Number);
  let sn = 0; for (const x of p) sn = sn * 60 + x;
  return sn;
}

// PGN'den [%clk ...] yorumlarını hamle sırasıyla çıkarır; saat yoksa null.
export function clkSerisi(pgn) {
  const metin = String(pgn ?? '');
  const tc = metin.match(/\[TimeControl\s+"([^"]*)"\]/i);
  const kontrol = tc ? timeControlCoz(tc[1]) : null;
  const saatler = [];
  const re = /\[%clk\s+([0-9]+(?::[0-9]+){1,2}(?:\.[0-9]+)?)\s*\]/g;
  let m; while ((m = re.exec(metin))) saatler.push(clkSn(m[1]));
  if (!saatler.length) return null;
  return { saatler, baslangic: kontrol?.baslangic ?? null, artirim: kontrol?.artirim ?? 0 };
}

// i. yarı-hamleye harcanan saniye (artırım dahil). İlk hamle için başlangıç bilinmiyorsa null.
export function harcananSn(saat, i) {
  if (!saat || i < 0 || i >= saat.saatler.length) return null;
  const { saatler, baslangic, artirim } = saat;
  const sn = i === 0 ? (baslangic == null ? null : baslangic - saatler[0]) : saatler[i - 1] + artirim - saatler[i];
  return sn == null ? null : Math.max(0, sn);
}

export const HATA_SINIF = ['hatali', 'yanlis', 'vahim', 'kacirilan'];
const ACELE_SINIF = ['yanlis', 'vahim'];
export const mermiMi = baslangic => baslangic != null && baslangic <= 120;

// Acele hata: başlangıcın >=%25'i (en az 20 sn) dururken çok hızlı (mermi <1.2, diğer <2.8 sn) ? / ?? yapmak.
export function aceleHataMi(saat, i, sinif) {
  if (!saat || !ACELE_SINIF.includes(sinif)) return false;
  const harcanan = harcananSn(saat, i); if (harcanan == null) return false;
  const kalan = saat.saatler[i];
  if (kalan < Math.max(20, (saat.baslangic ?? 0) * .25)) return false;
  return harcanan < (mermiMi(saat.baslangic) ? 1.2 : 2.8);
}

// Zaman sıkışması: <10 sn kala yapılan hata.
export function zamanSikismasiMi(saat, i, sinif) {
  if (!saat || !HATA_SINIF.includes(sinif)) return false;
  const kalan = saat.saatler[i];
  return kalan != null && kalan < 10;
}

const snYaz = sn => sn < 10 ? sn.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : String(Math.round(sn));
export const aceleNot = harcanan => `Süren varken ${snYaz(harcanan)} sn içinde acele oynayıp hata yaptın.`;
export const zamanNot = kalan => `Zaman sıkışmasında (${snYaz(kalan)} sn kala) yapılan hata.`;

// Tek hamle için koçluk notu (öncelik: zaman sıkışması, sonra acele hata).
export function saatKocluk(saat, i, sinif) {
  if (!saat) return '';
  if (zamanSikismasiMi(saat, i, sinif)) return zamanNot(saat.saatler[i]);
  if (aceleHataMi(saat, i, sinif)) return aceleNot(harcananSn(saat, i));
  return '';
}

// Kalan süre biçimi: "0:54", "10:00"; <10 sn "0:07.4" (ondalıklı).
export function saatYaz(sn) {
  if (sn == null || !Number.isFinite(sn)) return '';
  sn = Math.max(0, sn);
  if (sn < 10) return `0:0${sn.toFixed(1)}`;
  const m = Math.floor(sn / 60), s = Math.floor(sn % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// i. konumda (i yarı-hamle sonrası) bir rengin son hamlesindeki kalan süre; henüz oynamadıysa başlangıç.
export function kalanSure(saat, hamleler, i, renk) {
  if (!saat) return null;
  for (let k = Math.min(i, hamleler.length) - 1; k >= 0; k--) if (hamleler[k].color === renk) return saat.saatler[k] ?? null;
  return saat.baslangic;
}
