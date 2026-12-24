# Satranç Analiz

Chess.com ve Lichess maçlarını **bulut Stockfish motorlarıyla** tarayıcıda Türkçe analiz eden, telefona öncelik veren web uygulaması. Kullanıcı adını yaz, son 20 maçın gelsin, birini seç; her hamle sınıflandırılır, kısaca açıklanır ve daha iyisi okla gösterilir. Cihazına hiçbir motor/WASM indirilmez (Zero-WASM); analiz için internet gerekir.

## Özellikler

- **3 katmanlı bulut motoru** (`js/motor.js`): ≤7 taşta Syzygy tablebase → Lichess hazır derin bulut (`cloud-eval`) → chess-api.com / stockfish.online topluluk motorları (tek/çift round-robin). Sağlayıcı bazlı zaman aşımı + devre kesici (429→60 sn, 5xx/ağ→20 sn), tümü düşerse 600 ms bekleyip 1 yeniden deneme, eşzamanlı istek 2 ve `Map` tabanlı FEN önbelleği. Tüm puanlar sıradaki tarafın perspektifine normalize edilir.
- **Oyuncu profili** (`js/profil.js`): takma ad, avatar (etkileşimli çember kırpıcı: sürükle + yakınlaştır, 128×128 WebP/JPEG çıktı; ya da hazır SVG figürler), Lichess/Chess.com adları. `localStorage` anahtarı: `satranc_oyuncu_profili_v1`.
- **Akıllı PGN eşleştirme**: `[White]`/`[Black]` adları profil adlarıyla eşleşirse tahta otomatik o renge çevrilir; oyuncu barında avatar + takma ad (alt bilgi olarak orijinal PGN adı/ELO) gösterilir.
- **Tahmini maç ELO'su** (`js/performans.js`): Lichess kazanma yüzdesi eğrisi, konum zorluk ağırlığı, wACPL; PGN ELO'su %25 çapa (%75 performans, ±450 sapma), 25'in katına yuvarlama, NaN üretmez. Rapor kartında Beyaz/Siyah **eşit iki sütun** (ince ayırıcı, aynı büyük punto), kullanıcı tarafında "Sen" etiketi.
- **Serbest analiz** (`js/serbest.js`, `js/tahta.js`): tahtada tıkla-oyna / sürükle-bırak (Pointer Events), yasal hamle noktaları, terfi seçici. Gerçek maçtan farklı yasal hamle dal açar; canlı bulut motoru (istek sayacı + AbortController ile eski istek iptali) eval barı, en iyi devam okunu ve paneli günceller. ←/→ dalda gezinir, kökte ← / Escape / "Gerçek Maça Dön" / hamle listesine tık ana maça birleştirir.
- **"Hatalarımı Çöz" bulmaca modu** (`js/bulmaca.js`): oyuncunun `?`/`??`/`✕` hamlelerinin öncesindeki konumları spoilersız kuyruğa alır (eval bar, oklar, rozetler gizli). En iyi hamle veya ≤35 cp yakın alternatif doğru kabul edilir; İpucu (kaynak kare) ve Çözümü Göster; sonda `X / X` özeti.
- **Canlı maç saati ve koçluk** (`js/saat.js`): PGN `%clk` + `TimeControl` ayrıştırma, oyuncu çubuğunda kalan süre (<10 sn kırmızı/ondalıklı), artırmalı harcanan süre; "acele hata" (yeterli süre varken mermi <1.2 sn / diğer <2.8 sn) ve "zaman sıkışması" (<10 sn) Türkçe notları.
- **Rakibin tehdidi oku** (`js/tahta.js`): hatalı hamle (`?!`/`?`/`??`) üzerinde, rakibin cezalandıran ilk hamlesini kırmızı kesikli okla gösterir; "Tehdidi Göster" anahtarıyla aç/kapa, serbest analiz ve bulmacada gizli.
- **PGN yükleme ve paylaşım**: giriş ekranında PGN yapıştırıp doğrudan analiz; `#lichess=<id>` / `#pgn=<Base64URL>` linkleriyle maç açma; "Maç Linkini Kopyala" ve "PGN Kopyala".
- **Analiz & Keşfet Tahtası** (`js/kesfet.js`, `#kesfet`): kendinle oyna (tıkla-oyna/sürükle), hamle anında 0 ms yerel kitap rozeti + açılış adı, kitap dışında bulut motorla anlık sınıf (`!!`/`!`/`★`/`?!`/`?`/`??`) ve Türkçe koçluk; MultiPV=3 canlı varyasyonlar (Türkçe SAN, ok önizleme, tıkla-oyna); Lichess Açılış Gezgini (Ustalar/Lichess, kazanma çubukları, usta maçları, 250 ms debounce + FEN önbellek + çevrimdışı kitap fallback'i); FEN Kur, PGN Kopyala, "Gözden Geçir" ile tam maç raporuna aktarım.
- **"Neden hata?" devam oynatıcısı** (`js/izle.js`): hatalı hamleden sonraki konumun ceza varyasyonunu 800 ms aralıkla tahtada oynatır; "Ana Maça Dön" ile geri dönülür. Tahtaya dokununca önizleme durur, kontrol kullanıcıya geçer.
- **Üç evreli karne**: Açılış / Oyun Ortası / Oyun Sonu doğruluk yüzdesi, harf notu ve Türkçe teşhis. Oyun sonu eşiği: piyon dışı (vezir hariç) malzeme ≤28 veya vezirler yokken ≤32 (en az 4 ply). Oyun sonuna ulaşılmadan biten maçta bağlamsal boş-evre nedeni (mat / diğer).
- **PNG özet kartı** (`js/ozet-karti.js`): harici kütüphanesiz yerel `<canvas>` (1200×675 @2x), avatar + ELO + karne + kazanma olasılığı eğrisi; PNG indir / panoya kopyala.

## Klasörler

- `uygulama/`: yayınlanan klasör. Derleme adımı yok; herhangi bir statik sunucu yeter.
- `testler/`: `node --test` (siniflar, performans, profil, izle, serbest, saat, bulmaca, materyal, kesfet).
- `araclar/acilis-yap.mjs`: açılış kitabını lichess-org/chess-openings tablosundan üretir.
- `araclar/taslar-yap.mjs`: taş takımlarını ve simgeyi tasarım sayfalarından üretir.
- `araclar/tek-dosya.mjs`: yazı tipleri ve kodu tek HTML dosyasına toplar (bulut motoru, WASM gömmez).

Yerelde denemek için: `npx serve uygulama`

> Not: `uygulama/motor/stockfish-19-*` dosyaları artık kullanılmıyor (Zero-WASM); yer kaplamaması için silinebilir.

## Lisanslar

Metinler `uygulama/lisans/` içindedir. Kurallar: chess.js, BSD-2. Yazı tipleri OFL, açılış adları CC0. Taşlar ve ikonlar özgündür. Analiz; Lichess tablebase/cloud-eval, chess-api.com ve stockfish.online bulut servisleriyle, açılış istatistikleri explorer.lichess.ovh ile yapılır. Chess.com ve Lichess ile bağlantılı değildir.
