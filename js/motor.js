// Bulut analiz motoru (Zero-WASM): tarayıcıda işçi/WASM yok. Üç katman:
//   1A) <=7 taşta Syzygy tablebase, 1B) Lichess hazır derin bulut (cloud-eval),
//   2/3) topluluk Stockfish API'leri (chess-api.com / stockfish.online) tek/çift round-robin.
// Tüm sağlayıcılar beyaz perspektifinden döner; siniflar.js/app.js sıradaki tarafın perspektifini bekler -> işaret çevrilir.
// Her sağlayıcı için bağımsız zaman aşımı + devre kesici; tümü düşerse 600 ms bekleyip 1 kez yeniden deneme.

export function motorSec() { return 'bulut'; }

const ZAMAN = { lichess: 1600, topluluk: 3800 };
const onbellek = new Map(); // fen -> { satirlar }
const devre = {};           // sağlayıcı -> soğuma bitişi (ms)
let sayac = 0;              // round-robin tek/çift
const aktif = new Set();    // süren AbortController'lar

const bekle = ms => new Promise(ok => setTimeout(ok, ms));
const kistirD = (x, a, b) => Math.min(b, Math.max(a, Math.round(Number.isFinite(x) ? x : a)));
const cevir = (v, sira) => sira === 'w' ? v : -v; // beyaz perspektifi -> sıradaki taraf

async function fetchZamanasimi(url, opts, ms, signal) {
  const d = new AbortController(); aktif.add(d);
  const z = setTimeout(() => d.abort(), ms);
  const dinle = () => d.abort();
  if (signal) { if (signal.aborted) d.abort(); else signal.addEventListener('abort', dinle, { once: true }); }
  try { return await fetch(url, { ...opts, signal: d.signal, credentials: 'omit' }); }
  catch (e) { throw { ag: true, tur: e?.name === 'AbortError' ? 'zamanasimi' : 'ag' }; }
  finally { clearTimeout(z); aktif.delete(d); signal?.removeEventListener('abort', dinle); }
}
export function motoruKapat() { for (const d of aktif) d.abort(); aktif.clear(); }

const devrede = key => Date.now() < (devre[key] || 0);
function devreUygula(key, e) {
  if (e?.status === 429) devre[key] = Date.now() + 60_000;
  else if (e?.ag || e?.status >= 500) devre[key] = Date.now() + 20_000;
}
async function deneSaglayici(key, fn, signal) {
  if (devrede(key)) return null;
  try { return await fn(); } catch (e) { if (!signal?.aborted) devreUygula(key, e); return null; }
}

/* ---- Katman 1A: Syzygy tablebase (kategori zaten sıradaki tarafın gözünden) ---- */
async function tablebase(fen, signal) {
  const y = await fetchZamanasimi('https://tablebase.lichess.ovh/standard?fen=' + encodeURIComponent(fen), { headers: { Accept: 'application/json' } }, ZAMAN.lichess, signal);
  if (y.status === 404) return null;
  if (!y.ok) throw { status: y.status };
  const j = await y.json();
  if (!j.moves?.length) return null;
  const uci = [j.moves[0].uci], dtm = j.dtm, kat = j.category;
  let satir;
  if (kat === 'win') satir = dtm != null ? { mat: Math.max(1, Math.ceil(dtm / 2)), uci } : { cp: 1000, uci };
  else if (kat === 'loss') satir = dtm != null ? { mat: -Math.max(1, Math.ceil(Math.abs(dtm) / 2)), uci } : { cp: -1000, uci };
  else if (kat === 'draw') satir = { cp: 0, uci };
  else if (kat === 'cursed-win') satir = { cp: 100, uci };
  else if (kat === 'blessed-loss') satir = { cp: -100, uci };
  else if (kat === 'maybe-win') satir = { cp: 200, uci };
  else if (kat === 'maybe-loss') satir = { cp: -200, uci };
  else return null;
  return { satirlar: [satir], derinlik: null, kaynak: 'Tablebase' };
}

/* ---- Katman 1B: Lichess hazır derin bulut. 404 normaldir, sıradaki katmana geçilir. ---- */
// multiPv=3: sınıflandırmanın ikinci satıra (harika/muhteşem) gereksinimi var.
async function bulutEval(fen, signal) {
  const y = await fetchZamanasimi('https://lichess.org/api/cloud-eval?fen=' + encodeURIComponent(fen) + '&multiPv=3', { headers: { Accept: 'application/json' } }, ZAMAN.lichess, signal);
  if (y.status === 404) return null;
  if (!y.ok) throw { status: y.status };
  const j = await y.json();
  if (!j.pvs?.length) return null;
  const sira = fen.split(' ')[1], satirlar = [];
  for (const p of j.pvs.slice(0, 3)) {
    const uci = (p.moves || '').trim().split(/\s+/).filter(Boolean);
    if (!uci.length) continue;
    if (p.mate !== undefined) satirlar.push({ mat: cevir(p.mate, sira), uci });
    else if (p.cp !== undefined) satirlar.push({ cp: cevir(p.cp, sira), uci });
  }
  return satirlar.length ? { satirlar, derinlik: j.depth ?? null, kaynak: 'Bulut' } : null;
}

/* ---- Katman 2/3: topluluk Stockfish API'leri ---- */
async function topluluk(key, fen, derinlik, signal) {
  const sira = fen.split(' ')[1];
  if (key === 'chessapi') {
    const y = await fetchZamanasimi('https://chess-api.com/v1', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ fen, depth: kistirD(derinlik, 8, 18), maxThinkingTime: 80, variants: 1 }) }, ZAMAN.topluluk, signal);
    if (!y.ok) throw { status: y.status };
    const j = await y.json();
    const best = j.move || j.lan;
    if (j.type === 'info' || !best) return null;
    const pv = (Array.isArray(j.continuationArr) ? j.continuationArr : []).filter(Boolean);
    if (pv[0] !== best) pv.unshift(best);
    const cp = j.centipawns != null && Number.isFinite(parseInt(j.centipawns, 10)) ? parseInt(j.centipawns, 10) : Math.round((j.eval || 0) * 100);
    const satir = j.mate != null ? { mat: cevir(j.mate, sira), uci: pv } : { cp: cevir(cp, sira), uci: pv };
    return { satirlar: [satir], derinlik: kistirD(derinlik, 8, 18), kaynak: 'ChessAPI' };
  }
  const y = await fetchZamanasimi('https://stockfish.online/api/s/v2.php?fen=' + encodeURIComponent(fen) + '&depth=' + kistirD(derinlik - 1, 8, 18), { headers: { Accept: 'application/json' } }, ZAMAN.topluluk, signal);
  if (!y.ok) throw { status: y.status };
  const j = await y.json();
  if (!j.success) return null;
  const pv = (j.continuation || '').trim().split(/\s+/).filter(Boolean);
  const best = (j.bestmove || '').trim().split(/\s+/)[1];
  if (best && pv[0] !== best) pv.unshift(best);
  if (!pv.length) return null;
  const satir = j.mate != null ? { mat: cevir(j.mate, sira), uci: pv } : { cp: cevir(Math.round((j.evaluation || 0) * 100), sira), uci: pv };
  return { satirlar: [satir], derinlik: kistirD(derinlik - 1, 8, 18), kaynak: 'Stockfish' };
}

/* ---- konum başına katman zinciri + 1 yeniden deneme ---- */
async function konumAnaliz(fen, derinlik, signal) {
  if (signal?.aborted) return null;
  if (onbellek.has(fen)) return onbellek.get(fen);
  const tas = fen.split(' ')[0].replace(/[^a-zA-Z]/g, '').length;
  const tur = async () => {
    if (tas <= 7) { const r = await deneSaglayici('tablebase', () => tablebase(fen, signal), signal); if (r) return r; }
    const b = await deneSaglayici('bulut', () => bulutEval(fen, signal), signal); if (b) return b;
    const ilk = sayac++ % 2 === 0 ? 'chessapi' : 'stockfish', obur = ilk === 'chessapi' ? 'stockfish' : 'chessapi';
    for (const key of [ilk, obur]) { const r = await deneSaglayici(key, () => topluluk(key, fen, derinlik, signal), signal); if (r) return r; }
    return null;
  };
  let r = await tur();
  if (!r && !signal?.aborted) { await bekle(600); if (!signal?.aborted) r = await tur(); }
  if (r && !signal?.aborted) onbellek.set(fen, r);
  return r;
}

// Tek konum (devam oynatıcısı kısa pv'yi tamamlamak için çağırır). signal: dış iptal (serbest analiz).
export async function tekAnaliz(fen, derinlik = 16, signal) { return konumAnaliz(fen, derinlik, signal); }

// isler: [{ no, fen, derinlik }]. Eşzamanlı istek 2 ile sınırlı; durdur() işlevi vardır.
export function topluAnaliz(isler, { sonuc, ilerle, bitti, hata }) {
  let dur = false; const kuyruk = [...isler], toplam = isler.length; let tamamlanan = 0;
  const kos = async () => {
    while (!dur && kuyruk.length) {
      const is = kuyruk.shift();
      let r = null; try { r = await konumAnaliz(is.fen, is.derinlik); } catch { /* sağlayıcı hataları yukarıda yutuldu */ }
      if (dur) return;
      if (r) sonuc(is.no, r);
      tamamlanan++; ilerle?.(toplam ? tamamlanan / toplam : 1);
    }
  };
  Promise.all(Array.from({ length: Math.min(2, Math.max(1, toplam)) }, kos))
    .then(() => { if (!dur) bitti('bulut'); })
    .catch(e => { if (!dur) hata(e); });
  return { durdur() { dur = true; } };
}
