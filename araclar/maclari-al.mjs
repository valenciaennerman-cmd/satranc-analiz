// Bir oyuncunun son maçlarını JSON olarak yazar (önizlemeye gömmek için). Kullanım: node araclar/maclari-al.mjs chesscom|lichess <ad> <çıktı>
import fs from 'fs'; import { maclariGetir } from '../uygulama/js/kaynaklar.js';
const [, , kaynak, ad, cikti] = process.argv; const m = await maclariGetir(kaynak, ad); fs.writeFileSync(cikti, JSON.stringify(m)); console.log(m.length, 'maç');
