// Tasarım sayfalarındaki taş çizimlerinden js/tas-verisi.js dosyasını ve uygulama simgesini üretir.
// Kullanım: node araclar/taslar-yap.mjs <Klasik ahşap sayfası> <Gece sayfası> <Kar sayfası>
import fs from 'fs';
const K = new URL('../uygulama/', import.meta.url), [a, g, k] = process.argv.slice(2);
const sade = d => d.replace(/\d+\.\d+/g, s => String(+(+s).toFixed(2))); // 14.500 -> 14.5
const al = f => { const p = JSON.parse(fs.readFileSync(f, 'utf8').match(/const PIECES = (\{.*\});/)[1]), o = {};
  for (const r of 'wb') { o[r] = {}; for (const [t, l] of Object.entries(p[r])) o[r][t.toLowerCase()] = l.map(([d, dolgu, op, cizgi, w]) => { for (const x of [dolgu, cizgi]) if (x && !/^(none|#[0-9A-F]{6})$/i.test(x)) throw new Error('beklenmeyen renk'); if (!/^[MLHVCSQTAZmlhvcsqtaz0-9 ,.\-]+$/.test(d)) throw new Error('beklenmeyen yol'); return [sade(d), dolgu, +(+op).toFixed(3), cizgi || 0, +w]; }); }
  return o; };
const veri = { ahsap: al(a), gece: al(g), kar: al(k) };
fs.writeFileSync(new URL('js/tas-verisi.js', K), '// Üç özgün taş takımı: Torna (ahsap), Akıcı (gece), Kesme (kar). Katman: [yol, dolgu, saydamlık, çizgi, kalınlık]. araclar/taslar-yap.mjs üretir.\nexport const VERI = ' + JSON.stringify(veri) + ';\n');
const yol = ([d, f, o, s, w]) => `<path d="${d}" fill="${f}"${o < 1 ? ` fill-opacity="${o}"` : ''}${s ? ` stroke="${s}" stroke-width="${w}"` : ''}/>`;
fs.writeFileSync(new URL('simge.svg', K), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="#214A37"/><g transform="translate(9 7) scale(.84)" stroke-linejoin="round" stroke-linecap="round">${veri.ahsap.w.n.map(yol).join('')}</g></svg>\n`);
