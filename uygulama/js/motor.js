// Stockfish 19 (WASM). Her işçi tek iş parçacıklıdır; konumlar işçilere paylaştırılır.
// Böylece özel sunucu başlığı (COOP/COEP) gerekmeden çok çekirdek kullanılır.
const AYAR = globalThis.SA_MOTOR || { lite: { js: 'motor/stockfish-19-lite-single.js', wasm: 'motor/stockfish-19-lite-single.wasm', boyut: 1845971 }, tam: { js: 'motor/stockfish-19-single.js', wasm: 'motor/stockfish-19-single.wasm', boyut: 99169054 } };
export const tamVar = !!AYAR.tam;
const mobil = () => navigator.userAgentData?.mobile ?? (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform)));
export const telefon = mobil();
// Otomatik seçim: telefonda lite; bellek ve çekirdek yetiyorsa bilgisayarda tam NNUE.
export function motorSec(tercih) {
  if (!tamVar) return 'lite'; if (tercih === 'lite' || tercih === 'tam') return tercih;
  return !telefon && (navigator.hardwareConcurrency || 2) >= 4 && (navigator.deviceMemory || 8) >= 8 && !navigator.connection?.saveData ? 'tam' : 'lite';
}
const isciSayisi = tur => { const c = navigator.hardwareConcurrency || 2, b = navigator.deviceMemory || 4; return tur === 'tam' ? (b >= 8 ? Math.max(1, Math.min(3, c >> 1)) : 1) : Math.max(1, Math.min(telefon ? 3 : 6, c - 1)); };

const indirilen = {}; // tür -> Promise<{js, wasm}>
function indir(tur, ilerle) { return indirilen[tur] ??= indirGercek(tur, ilerle).catch(e => { delete indirilen[tur]; throw e; }); }
async function indirGercek(tur, ilerle) {
  const k = AYAR[tur], js = new URL(k.js, document.baseURI).href, wurl = new URL(k.wasm, document.baseURI).href; if (k.wasm.startsWith('blob:')) return { js: k.js, wasm: k.wasm };
  let depo = null, y = null; try { depo = await caches.open('sa-motor-19.0.2'); y = await depo.match(wurl); } catch { /* özel pencere: önbelleksiz devam */ }
  if (!y) {
    const c = await fetch(wurl); if (!c.ok || !c.body) throw new Error('Motor dosyası indirilemedi (' + c.status + ').');
    const o = c.body.getReader(), p = []; let n = 0; for (;;) { const { done, value } = await o.read(); if (done) break; p.push(value); n += value.length; ilerle?.(Math.min(1, n / k.boyut)); }
    if (n < k.boyut * .9) throw new Error('Motor dosyası eksik indi.');
    const b = new Blob(p, { type: 'application/wasm' }); try { await depo?.put(wurl, new Response(b, { headers: { 'content-type': 'application/wasm' } })); } catch { /* yer yok */ }
    return { js, wasm: URL.createObjectURL(b) };
  }
  return { js, wasm: URL.createObjectURL(new Blob([await y.arrayBuffer()], { type: 'application/wasm' })) };
}

class Isci {
  constructor(d) {
    this.w = new Worker(d.js + '#' + encodeURIComponent(d.wasm)); this.bekle = null; this.sonHata = null;
    this.w.onmessage = e => { if (typeof e.data === 'string') this.bekle?.satir(e.data); };
    this.w.onerror = e => { e.preventDefault?.(); this.sonHata = new Error('Motor çalışamadı: ' + (e.message || 'bilinmeyen hata')); this.bekle?.hata(this.sonHata); };
  }
  yaz(s) { this.w.postMessage(s); }
  gonder(komutlar, bitis, satir, sure) {
    return new Promise((ok, hata) => { if (this.sonHata) return hata(this.sonHata); const z = sure && setTimeout(() => this.bekle.hata(new Error('Motor yanıt vermedi.')), sure); const bit = f => x => { clearTimeout(z); this.bekle = null; f(x); };
      this.bekle = { satir: s => { satir?.(s); if (s.startsWith(bitis)) bit(ok)(s); }, hata: bit(hata) }; komutlar.forEach(k => this.yaz(k)); });
  }
  async hazirla(tur) { await this.gonder(['uci'], 'uciok', null, 30000); await this.gonder(['setoption name Hash value ' + (tur === 'tam' ? 64 : 16), 'setoption name MultiPV value 2', 'isready'], 'readyok', null, 30000); }
  // Her konum temiz bellekle aranır: sonuç işçi sayısına ve sıraya bağlı olmaz, aynı maç hep aynı isabeti verir.
  async analiz(konum, derinlik) {
    const s = {}; await this.gonder(['ucinewgame', 'position ' + konum,  'go depth ' + derinlik], 'bestmove', l => {
      const m = l.match(/ depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+)(?! (?:lower|upper)bound).*? pv (.+)/); if (m) s[m[2]] = { [m[3] === 'cp' ? 'cp' : 'mat']: +m[4], uci: m[5].trim().split(' ').slice(0, m[2] === '1' ? 14 : 3), d: +m[1] };
    });
    return { satirlar: [s[1], s[2]].filter(Boolean) };
  }
  kapat() { this.w.terminate(); this.bekle?.hata(new Error('iptal')); }
}

let havuz = null; // { tur, isciler }
async function havuzAl(tur, ilerle) {
  if (havuz?.tur === tur) return havuz; motoruKapat(); const d = await indir(tur, ilerle), n = isciSayisi(tur), h = havuz = { tur, d, isciler: [] };
  const ilk = new Isci(d); await ilk.hazirla(tur); h.isciler.push(ilk); // ilki tutmazsa diğerlerini hiç açma
  const di = await Promise.allSettled(Array.from({ length: n - 1 }, async () => { const i = new Isci(d); try { await i.hazirla(tur); } catch (e) { i.kapat(); throw e; } return i; })); di.forEach(x => x.status === 'fulfilled' && h.isciler.push(x.value)); return h;
}
export function motoruKapat() { havuz?.isciler.forEach(i => i.kapat()); havuz = null; }

// isler: [{ no, konum: 'fen …' | 'startpos moves …', derinlik }]. Dönen nesnenin durdur() işlevi vardır.
export function topluAnaliz(tur, isler, { sonuc, ilerle, bitti, hata }) {
  let dur = false; const kuyruk = [...isler]; const kos = async t => {
    const h = await havuzAl(t, p => !dur && ilerle?.(p)); if (dur) return; ilerle?.(null); let ariza = null;
    await Promise.all(h.isciler.map(async (isci, k) => { while (!dur && kuyruk.length) { const is = kuyruk.shift(); try { const r = await isci.analiz(is.konum, is.derinlik); if (!dur) sonuc(is.no, r); } catch (e) { if (dur) return; if (is.deneme) { ariza = e; return; } kuyruk.unshift({ ...is, deneme: 1 }); isci.kapat(); isci = h.isciler[k] = new Isci(h.d); try { await isci.hazirla(t); } catch (x) { ariza = x; return; } } } }));
    if (!dur && ariza && kuyruk.length) throw ariza;
  };
  kos(tur).catch(async e => { if (dur) return; if (tur === 'tam') { motoruKapat(); await kos('lite'); return 'lite'; } throw e; }).then(t => { if (!dur) bitti(t || tur); }).catch(e => { if (!dur) { motoruKapat(); hata(e); } });
  return { durdur() { dur = true; if (kuyruk.length || havuz) motoruKapat(); } };
}
