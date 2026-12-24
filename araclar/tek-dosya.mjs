// Uygulamayı tek bir HTML dosyasına toplar (Lite motor, yazı tipleri ve kod içinde). Sunucusuz inceleme içindir.
// Kullanım: node araclar/tek-dosya.mjs <esbuild yolu> <çıktı> [onizleme] [maçlar.json]
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const [, , esb, cikti, onizleme, maclar] = process.argv, K = new URL('../uygulama/', import.meta.url).pathname, oku = f => fs.readFileSync(path.join(K, f)), b64 = f => oku(f).toString('base64');
const { build } = await import(pathToFileURL(esb)); const p = await build({ entryPoints: [K + 'js/app.js'], bundle: true, format: 'iife', minify: true, charset: 'utf8', write: false, legalComments: 'inline', target: 'es2021' });
const guvenli = s => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const css = oku('stil.css').toString().replace(/url\((yazi\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${b64(f)})`);
// Motor kodu ve WASM sayfanın içinde durur. Diskten açılan sayfada işçi başka bir blob'u okuyamadığı için
// WASM, işçi kodunun başına gömülür ve fetch yerine oradan verilir.
const motor = `{const y=i=>document.getElementById(i).textContent.trim();const js=new TextDecoder().decode(Uint8Array.from(atob(y('mjs')),x=>x.charCodeAt(0)));
const on='{const b=Uint8Array.from(atob("'+y('mwasm')+'"),x=>x.charCodeAt(0));self.fetch=()=>Promise.resolve(new Response(b,{headers:{"content-type":"application/wasm"}}))}\\n';
globalThis.SA_MOTOR={lite:{js:URL.createObjectURL(new Blob([on,js],{type:'text/javascript'})),wasm:'blob:gomulu',boyut:0}};${onizleme ? 'globalThis.SA_ONIZLEME=true;' : ''}${maclar ? `globalThis.SA_MACLAR=${JSON.stringify(JSON.parse(fs.readFileSync(maclar))).replace(/</g, '\\u003c')};` : ''}}`;
let h = oku('index.html').toString();
if (onizleme) h = h.replace('</title>', () => '</title>\n<meta name="claude:search" content="Türkçe satranç analiz uygulamasının önizlemesi. Örnek klasik maçları tarayıcıda çalışan Stockfish 19 ile hamle hamle inceler: değerlendirme çubuğu, grafik, isabet yüzdesi, hamle sınıfları ve kısa açıklamalar. Ahşap, gece ve kar temaları vardır. Chess game review, chess analysis board.">');
h = h.replace('<link rel="stylesheet" href="stil.css">', () => `<style>${css}</style>`).replace('href="simge.svg"', () => `href="data:image/svg+xml;base64,${b64('simge.svg')}"`)
  .replace('<script type="module" src="js/app.js"></script>', () => `<script type="text/plain" id="mjs">${b64('motor/stockfish-19-lite-single.js')}</script>\n<script type="text/plain" id="mwasm">${b64('motor/stockfish-19-lite-single.wasm')}</script>\n<script>${motor}</script>\n<script>${guvenli(p.outputFiles[0].text)}</script>`);
fs.writeFileSync(cikti, h); console.log(cikti, (h.length / 1048576).toFixed(2) + ' MB');
