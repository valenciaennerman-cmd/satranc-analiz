# Satranç Analiz

Chess.com ve Lichess maçlarını **bulut Stockfish motorlarıyla** tarayıcıda Türkçe analiz eden, telefona öncelik veren web uygulaması. Kullanıcı adını yaz, son 20 maçın gelsin, birini seç; her hamle sınıflandırılır, kısaca açıklanır ve daha iyisi okla gösterilir. Cihazına hiçbir motor/WASM indirilmez (Zero-WASM); analiz için internet gerekir.

## Özellikler

- **3 katmanlı bulut motoru** (`js/motor.js`): ≤7 taşta Syzygy tablebase → Lichess hazır derin bulut (`cloud-eval`) → chess-api.com / stockfish.online topluluk motorları (tek/çift round-robin). Sağlayıcı bazlı zaman aşımı + devre kesici (429→60 sn, 5xx/ağ→20 sn), tümü düşerse 600 ms bekleyip 1 yeniden deneme, eşzamanlı istek 2 ve `Map` tabanlı FEN önbelleği. Tüm puanlar sıradaki tarafın perspektifine normalize edilir.
- **Oyuncu profili** (`js/profil.js`): takma ad, tarz emojisi, avatar (canvas ile 128×128 kırpma ya da hazır SVG figürler), Lichess/Chess.com adları. `localStorage` anahtarı: `satranc_oyuncu_profili_v1`.
- **Akıllı PGN eşleştirme**: `[White]`/`[Black]` adları profil adlarıyla eşleşirse tahta otomatik o renge çevrilir; oyuncu barında avatar + takma ad + emoji gösterilir.
- **Tahmini maç ELO'su** (`js/performans.js`): Lichess kazanma yüzdesi eğrisi, konum zorluk ağırlığı, wACPL; PGN ELO'su %25 çapa (%75 performans, ±450 sapma), 25'in katına yuvarlama, NaN üretmez.
- **"Neden hata?" devam oynatıcısı** (`js/izle.js`): hatalı hamleden sonraki konumun ceza varyasyonunu 800 ms aralıkla tahtada oynatır; "Ana Maça Dön" ile geri dönülür.
- **Üç evreli karne**: Açılış / Oyun Ortası / Oyun Sonu doğruluk yüzdesi, harf notu ve Türkçe teşhis.
- **PNG özet kartı** (`js/ozet-karti.js`): harici kütüphanesiz yerel `<canvas>` (1200×675 @2x), avatar + ELO + karne + kazanma olasılığı eğrisi; PNG indir / panoya kopyala.

## Klasörler

- `uygulama/`: yayınlanan klasör. Derleme adımı yok; herhangi bir statik sunucu yeter.
- `testler/`: `node --test testler/siniflar.test.mjs testler/performans.test.mjs testler/profil.test.mjs testler/izle.test.mjs`
- `araclar/acilis-yap.mjs`: açılış kitabını lichess-org/chess-openings tablosundan üretir.
- `araclar/taslar-yap.mjs`: taş takımlarını ve simgeyi tasarım sayfalarından üretir.
- `araclar/tek-dosya.mjs`: yazı tipleri ve kodu tek HTML dosyasına toplar (bulut motoru, WASM gömmez).

Yerelde denemek için: `npx serve uygulama`

> Not: `uygulama/motor/stockfish-19-*` dosyaları artık kullanılmıyor (Zero-WASM); yer kaplamaması için silinebilir.

## Lisanslar

Metinler `uygulama/lisans/` içindedir. Kurallar: chess.js, BSD-2. Yazı tipleri OFL, açılış adları CC0. Taşlar ve ikonlar özgündür. Analiz; Lichess tablebase/cloud-eval, chess-api.com ve stockfish.online bulut servisleriyle yapılır. Chess.com ve Lichess ile bağlantılı değildir.
