// Chess.com ve Lichess'ten son maçları getirir ve ortak biçime çevirir.
import { Chess } from './satranc.js';
// tur: yok | bos | ad | cok | ag | yanit | kapali — ekrandaki başlığı ve düğmeyi belirler
export class KaynakHatasi extends Error { constructor(tur, baslik, metin) { super(baslik + ': ' + metin); Object.assign(this, { tur, baslik, metin }); } }
const TUR = { bullet: 'Mermi', ultraBullet: 'Mermi', blitz: 'Yıldırım', rapid: 'Hızlı', classical: 'Klasik', daily: 'Günlük', correspondence: 'Yazışmalı' };
// Sayfa başka bir uygulamanın içinde (ör. Claude önizlemesi) açıldıysa dış sitelere çıkış kapalı olabilir.
export const kapaliHata = () => new KaynakHatasi('kapali', 'Bu önizleme dış sitelere bağlanamıyor', 'Kullanıcı adıyla arama, uygulama kendi adresinde açılınca çalışır. Şimdilik aşağıdaki maçları deneyebilirsin.');
const kapali = () => { try { return globalThis.self !== globalThis.top; } catch { return true; } };
// Yazılanı sade kullanıcı adına çevirir: @ad, profil bağlantısı ve Türkçe klavyenin ı/İ harfleri kabul edilir.
export function adCoz(yazi) {
  let s = yazi.replace(/[\s\u200b-\u200f\u2060\ufeff]+/g, ' ').trim(), kaynak = null; const m = s.match(/(chess\.com|lichess\.org)\/(.+)/i);
  if (m) { kaynak = /lichess/i.test(m[1]) ? 'lichess' : 'chesscom'; s = m[2].split(/[?#]/)[0].replace(/^(?:[a-z]{2}\/)?(?:member|stats|games\/archive|games|play|@)\//i, '').split('/')[0]; }
  return { ad: s.replace(/^@/, '').replace(/[ıİI]/g, 'i').toLowerCase(), kaynak };
}
async function getir(url, site, kabul) {
  let y; try { y = await fetch(url, { headers: { Accept: kabul }, credentials: 'omit' }); } catch { throw kapali() ? kapaliHata() : new KaynakHatasi('ag', `${site} sitesine ulaşılamadı`, 'İnternet bağlantını kontrol edip yeniden dene.'); }
  if (y.status === 404 || y.status === 410) throw new KaynakHatasi('yok', 'Bu adla bir oyuncu bulunamadı', 'Harfleri ve alt çizgileri kontrol et.');
  if (y.status === 429) throw new KaynakHatasi('cok', `${site} şu an çok yoğun`, 'Art arda çok istek gitti. Bir dakika sonra yeniden dene.');
  if (!y.ok) throw new KaynakHatasi('yanit', `${site} yanıt vermedi`, `Site ${y.status} koduyla döndü. Biraz sonra yeniden dene.`); return y;
}
const sure = (s, a) => { const d = s / 60; return `${Number.isInteger(d) ? d : s === 30 ? '½' : s === 15 ? '¼' : s === 45 ? '¾' : d.toLocaleString('tr-TR')}+${a}`; };
export const sonucYaz = (kazanan, ben) => !kazanan ? 'Berabere' : kazanan === ben ? 'Kazandın' : 'Kaybettin';

function chesscomMac(g, ad) {
  const w = g.white, b = g.black, ben = w.username.toLowerCase() === ad ? 'w' : 'b', kazanan = w.result === 'win' ? 'w' : b.result === 'win' ? 'b' : null, t = String(g.time_control || '');
  let tempo = TUR[g.time_class] || ''; if (t.includes('/')) tempo += ` ${Math.round(+t.split('/')[1] / 86400)} gün`; else { const [s, a] = t.split('+'); if (+s) tempo += ' ' + sure(+s, +(a || 0)); }
  return { id: 'c' + (g.uuid || g.url), site: 'Chess.com', url: g.url, beyaz: { ad: w.username, puan: w.rating }, siyah: { ad: b.username, puan: b.rating }, ben, kazanan, tempo, tarih: g.end_time * 1000, pgn: g.pgn || '' };
}
async function chesscom(ad, adet) {
  const kok = 'https://api.chess.com/pub/player/' + encodeURIComponent(ad), a = await (await getir(kok + '/games/archives', 'Chess.com', 'application/json')).json(), maclar = [];
  // En yeni aydan geriye; yeterince maç birikince durur
  for (const u of [...(a.archives || [])].reverse()) { if (!u.startsWith('https://api.chess.com/')) continue; const j = await (await getir(u, 'Chess.com', 'application/json')).json();
    maclar.push(...(j.games || []).filter(g => g.rules === 'chess' && g.pgn).sort((x, y) => y.end_time - x.end_time)); if (maclar.length >= adet) break; }
  return maclar.slice(0, adet).map(g => chesscomMac(g, ad));
}
function lichessMac(g, ad) {
  const kisi = p => ({ ad: p.user?.name || (p.aiLevel ? `Stockfish ${p.aiLevel}. seviye` : 'Anonim'), puan: p.rating }), w = kisi(g.players.white), b = kisi(g.players.black), ben = g.players.white.user?.id === ad ? 'w' : 'b';
  const tempo = (TUR[g.speed] || '') + (g.clock ? ' ' + sure(g.clock.initial, g.clock.increment) : g.daysPerTurn ? ` ${g.daysPerTurn} gün` : '');
  return { id: 'l' + g.id, site: 'Lichess', url: 'https://lichess.org/' + encodeURIComponent(g.id), beyaz: w, siyah: b, ben, kazanan: g.winner === 'white' ? 'w' : g.winner === 'black' ? 'b' : null, tempo, tarih: g.lastMoveAt || g.createdAt, sanlar: g.moves || '' };
}
async function lichess(ad, adet) {
  const y = await getir(`https://lichess.org/api/games/user/${encodeURIComponent(ad)}?max=${adet}&perfType=ultraBullet,bullet,blitz,rapid,classical,correspondence&clocks=false&evals=false&opening=false`, 'Lichess', 'application/x-ndjson');
  return (await y.text()).split('\n').filter(s => s.trim()).map(s => JSON.parse(s)).filter(g => g.variant === 'standard').map(g => lichessMac(g, ad));
}
export async function maclariGetir(kaynak, ad, adet = 20) {
  const a = adCoz(ad).ad; if (!/^[a-z0-9_-]{2,30}$/.test(a)) throw new KaynakHatasi('ad', 'Bu bir kullanıcı adı değil', 'Kullanıcı adında yalnızca İngilizce harf, rakam, tire ve alt çizgi olur. E-posta ya da görünen adını değil, profilindeki kullanıcı adını yaz.');
  const m = await (kaynak === 'lichess' ? lichess : chesscom)(a, adet); if (!m.length) throw new KaynakHatasi('bos', 'Burada henüz maç yok', 'Bu oyuncunun standart satranç maçı bulunamadı.'); return m;
}
export function hamleleriAc(mac) { // -> chess.js ayrıntılı hamleleri
  const c = new Chess(); if (mac.pgn) c.loadPgn(mac.pgn.replace(/\{[^}]*\}/g, '')); else for (const s of mac.sanlar.split(' ')) if (s) c.move(s); return c.history({ verbose: true });
}

/* ---- PGN yapıştırma ve paylaşılabilir link ---- */
const b64Url = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64Coz = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0)));
export const pgnLink = pgn => b64Url(pgn);
export const linkPgn = b64 => { try { return b64Coz(b64); } catch { return null; } };

// Yapıştırılan PGN metnini ortak mac biçimine çevirir; geçersizse KaynakHatasi fırlatır.
export function pgnMacCoz(pgn) {
  const metin = String(pgn ?? '').trim();
  if (!metin) throw new KaynakHatasi('mac', 'PGN boş', 'Önce bir PGN metni yapıştır.');
  const c = new Chess();
  try { c.loadPgn(metin); } catch { throw new KaynakHatasi('mac', 'PGN okunamadı', 'Metin geçerli bir PGN değil; başlıkları ve hamleleri kontrol et.'); }
  const h = c.history({ verbose: true });
  if (!h.length) throw new KaynakHatasi('mac', 'PGN\'de hamle yok', 'Bu PGN\'de oynanmış hamle bulunamadı.');
  const bas = (ad, varsayilan = '') => { const m = metin.match(new RegExp('\\[' + ad + '\\s+"([^"]*)"', 'i')); return m ? m[1].trim() : varsayilan; };
  const sonuc = bas('Result');
  const kazanan = sonuc === '1-0' ? 'w' : sonuc === '0-1' ? 'b' : null;
  const elo = a => { const v = parseInt(bas(a), 10); return Number.isFinite(v) ? v : undefined; };
  const tarih = Date.parse(bas('UTCDate', bas('Date')).replace(/\./g, '-')) || Date.now();
  const tc = timeControlYazi(bas('TimeControl'));
  return { id: 'p' + Math.abs(h.reduce((t, m) => (t * 31 + m.san.charCodeAt(0)) | 0, 7)), site: 'PGN', url: null, beyaz: { ad: bas('White', 'Beyaz'), puan: elo('WhiteElo') }, siyah: { ad: bas('Black', 'Siyah'), puan: elo('BlackElo') }, ben: null, kazanan, tempo: tc, tarih, pgn: metin };
}
const timeControlYazi = t => { const m = String(t ?? '').match(/^(\d+)(?:\+(\d+))?$/); if (!m) return ''; const d = +m[1] / 60; return `${Number.isInteger(d) ? d : d.toLocaleString('tr-TR')}+${+(m[2] || 0)}`; };

// Tek bir Lichess maçını PGN olarak çekip ortak biçime çevirir (saat yorumları dahil).
export async function lichessMacGetir(id) {
  const temiz = String(id ?? '').trim().replace(/[^a-zA-Z0-9]/g, '').slice(0, 12);
  if (!/^[a-zA-Z0-9]{8}$/.test(temiz)) throw new KaynakHatasi('mac', 'Geçersiz Lichess maç kodu', 'Linkteki maç kodu tanınmadı.');
  const y = await getir(`https://lichess.org/game/export/${temiz}?moves=true&clocks=true&evals=false&opening=false&literate=false`, 'Lichess', 'application/x-chess-pgn');
  const pgn = await y.text();
  const mac = pgnMacCoz(pgn);
  return { ...mac, id: 'l' + temiz, site: 'Lichess', url: 'https://lichess.org/' + temiz };
}
