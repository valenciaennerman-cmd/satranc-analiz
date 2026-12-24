# Satranç Analiz

Chess.com ve Lichess maçlarını tarayıcıda Stockfish 19 ile Türkçe analiz eden, telefona öncelik veren web uygulaması. Kullanıcı adını yaz, son 20 maçın gelsin, birini seç; her hamle sınıflandırılır, kısaca açıklanır ve daha iyisi okla gösterilir. Analiz cihazda yapılır, maçlar hiçbir sunucuya gönderilmez.

- `uygulama/`: yayınlanan klasör. Derleme adımı yok; herhangi bir statik sunucu yeter (`.wasm` dosyaları `application/wasm` türüyle sunulmalı).
- `testler/`: `node --test testler/siniflar.test.mjs`
- `araclar/acilis-yap.mjs`: açılış kitabını lichess-org/chess-openings tablosundan üretir.
- `araclar/taslar-yap.mjs`: taş takımlarını ve simgeyi tasarım sayfalarından üretir.
- `araclar/tek-dosya.mjs`: yalnız Lite motoru içeren, diskten açılabilen tek dosyalık sürümü üretir.

Yerelde denemek için: `npx serve uygulama`

## Lisanslar

Metinler `uygulama/lisans/` içindedir. Stockfish 19 (stockfish.js 19.0.2) GPL-3.0 altındadır; kaynağı: [nmrugg/stockfish.js](https://github.com/nmrugg/stockfish.js) ve [official-stockfish/Stockfish](https://github.com/official-stockfish/Stockfish). chess.js BSD-2, yazı tipleri OFL, açılış adları CC0. Taşlar ve ikonlar özgündür. Chess.com ve Lichess ile bağlantılı değildir.
