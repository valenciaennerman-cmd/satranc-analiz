// "Neden hata?" devam oynatıcısı: hatalı hamleden sonraki konumun pv'sini (rakibin cezası) tahtada adım adım oynatır.
import { Chess } from './satranc.js';

// fen konumundan uciler dizisinin ilk `adet` yarı-hamlesini doğrulayıp adım listesine çevirir.
export function cezaVaryasyonu(fen, uciler, adet = 4) {
  const c = new Chess(fen), adimlar = [];
  for (const u of (uciler || []).slice(0, adet)) {
    if (!u || u.length < 4) break;
    try {
      const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      adimlar.push({ fen: m.after, from: m.from, to: m.to, san: m.san });
    } catch { break; }
  }
  return adimlar;
}

// Adımları araMs aralıkla oynatır; her adımda adimCiz(adim, i), bitince bitti(). durdur() zamanlayıcıyı temizler.
export function izleyiciBaslat({ adimlar, araMs = 800, adimCiz, bitti }) {
  let i = 0, z = null, dur = false;
  const adim = () => {
    if (dur) return;
    if (i >= adimlar.length) { bitti?.(); return; }
    adimCiz(adimlar[i], i); i++;
    z = setTimeout(adim, araMs);
  };
  z = setTimeout(adim, 200);
  return { durdur() { dur = true; clearTimeout(z); } };
}
