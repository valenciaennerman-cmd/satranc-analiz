// Türkçe hamle yazımı ve ek uyumu.
const HARF = { K: 'Ş', Q: 'V', R: 'K', B: 'F', N: 'A' };
export const san = s => s.replace(/O-O-O|O-O/, r => r.replace(/O/g, '0')).replace(/[KQRBN]/g, h => HARF[h]);
export const TAS = {
  p: { ad: 'piyon', i: 'piyonu', e: 'piyona', in: 'piyonun' }, n: { ad: 'at', i: 'atı', e: 'ata', in: 'atın' }, b: { ad: 'fil', i: 'fili', e: 'file', in: 'filin' },
  r: { ad: 'kale', i: 'kaleyi', e: 'kaleye', in: 'kalenin' }, q: { ad: 'vezir', i: 'veziri', e: 'vezire', in: 'vezirin' }, k: { ad: 'şah', i: 'şahı', e: 'şaha', in: 'şahın' },
};
// Rakamın okunuşuna göre ekler: [-e, -den]
const BIR = [['a', 'dan'], ['e', 'den'], ['ye', 'den'], ['e', 'ten'], ['e', 'ten'], ['e', 'ten'], ['ya', 'dan'], ['ye', 'den'], ['e', 'den'], ['a', 'dan']];
const ON = [null, ['a', 'dan'], ['ye', 'den'], ['a', 'dan'], ['a', 'tan'], ['ye', 'den'], ['a', 'tan'], ['e', 'ten'], ['e', 'den'], ['a', 'dan'], ['e', 'den']];
const ek = n => n && n % 10 === 0 ? ON[n / 10] : BIR[n % 10];
export const yuzdeE = n => `%${n}’${ek(n)[0]}`;
export const yuzdeDen = n => `%${n}’${ek(n)[1]}`;
const DEKI = ['', 'deki', 'deki', 'teki', 'teki', 'teki', 'daki', 'deki', 'deki'];
export const kareDeki = k => `${k}’${DEKI[+k[1]]}`;
const KARE_E = ['', 'e', 'ye', 'e', 'e', 'e', 'ya', 'ye', 'e'];
export const kareE = k => KARE_E[+k[1]];
export const buyuk = s => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
// Cümle başı: "h5’teki vezire…" gibi kare adıyla başlayan cümlede harf büyümez
export const cumle = s => /^[a-h][1-8]/.test(s) ? s : buyuk(s);
export const sayi = (x, b = 1) => x.toLocaleString('tr-TR', { minimumFractionDigits: b, maximumFractionDigits: b });
const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
export const tarih = ms => { const d = new Date(ms); return `${d.getDate()} ${AY[d.getMonth()]} ${d.getFullYear()}`; };
