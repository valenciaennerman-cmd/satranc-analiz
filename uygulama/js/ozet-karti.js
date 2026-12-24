// Avatarlı maç özeti kartı: harici kütüphane yok, yerel <canvas> 1200x675 @2x. Tüm görseller data URL -> tainted canvas yok.
import { varsayilanAvatar } from './profil.js';

const W = 1200, H = 675, OLCEK = 2;
const ZEMIN = '#0b0f17', PANEL = '#101826', CIZGI = '#22304a', INK = '#E9EDFF', SOLUK = '#9DABE0', CYAN = '#4fd1c5';
const HARF_RENK = { 'A+': '#6FD9A0', A: '#6FD9A0', B: '#7FB4FF', C: '#EBBB43', D: '#FF9E64', F: '#FF6B6B' };

const gorselYukle = src => new Promise((ok, hata) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => hata(new Error('görsel yüklenemedi')); i.src = src; });
function kutu(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function metin(ctx, s, x, y, { font, fill = INK, align = 'left', max = 0 } = {}) {
  ctx.font = font; ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  let t = String(s ?? '');
  if (max > 0) { while (t.length > 1 && ctx.measureText(t).width > max) t = t.slice(0, -1); if (String(s).length > t.length) t = t.slice(0, -1) + '…'; }
  ctx.fillText(t, x, y);
}
function avatarCiz(ctx, img, cx, cy, r) {
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2); ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, Math.PI * 2); ctx.strokeStyle = CYAN; ctx.lineWidth = 3; ctx.stroke();
}

// veri: { avatar, takmaAd, emoji, rakipAd, sonucYazi, acilisAdi, elo, eloYetersiz, isabet, karne, parlak, hata, grafik, kazanan, renk }
export async function ozetKartiCiz(veri) {
  await Promise.all([
    document.fonts.load('700 110px "Barlow Condensed"'), document.fonts.load('700 40px "Barlow Condensed"'),
    document.fonts.load('700 36px Barlow'), document.fonts.load('500 22px Jost'), document.fonts.load('700 20px Barlow'),
  ]).catch(() => { });
  await document.fonts.ready;

  const tuval = document.createElement('canvas'); tuval.width = W * OLCEK; tuval.height = H * OLCEK;
  const ctx = tuval.getContext('2d'); ctx.scale(OLCEK, OLCEK);

  ctx.fillStyle = ZEMIN; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = CYAN; ctx.fillRect(0, 0, W, 4);
  ctx.strokeStyle = CIZGI; ctx.lineWidth = 1; kutu(ctx, 14, 14, W - 28, H - 28, 18); ctx.stroke();

  // üst kimlik
  const img = await gorselYukle(veri.avatar || varsayilanAvatar).catch(() => null);
  if (img) avatarCiz(ctx, img, 96, 96, 48);
  const ad = (veri.takmaAd || 'Oyuncu') + (veri.emoji ? ' ' + veri.emoji : '');
  metin(ctx, ad, 168, 86, { font: '700 36px Barlow', max: 620 });
  metin(ctx, 'vs ' + (veri.rakipAd || 'Rakip'), 168, 124, { font: '500 22px Jost', fill: SOLUK, max: 620 });
  const sonucRenk = !veri.kazanan ? SOLUK : veri.kazanan === veri.renk ? '#6FD9A0' : '#FF6B6B';
  metin(ctx, veri.sonucYazi || '½-½', W - 48, 88, { font: '700 44px "Barlow Condensed"', fill: sonucRenk, align: 'right' });
  metin(ctx, veri.acilisAdi || 'Kitap dışı açılış', W - 48, 124, { font: '500 20px Jost', fill: SOLUK, align: 'right', max: 420 });
  ctx.strokeStyle = CIZGI; ctx.beginPath(); ctx.moveTo(48, 168); ctx.lineTo(W - 48, 168); ctx.stroke();

  // tahmini ELO
  metin(ctx, 'TAHMİNİ MAÇ ELO’SU', 48, 216, { font: '700 20px Barlow', fill: CYAN });
  if (veri.eloYetersiz || veri.elo == null) {
    metin(ctx, '—', 48, 330, { font: '700 110px "Barlow Condensed"' });
    metin(ctx, 'ELO tahmini için hamle sayısı yetersiz', 48, 372, { font: '500 22px Jost', fill: SOLUK });
  } else {
    metin(ctx, String(veri.elo), 48, 330, { font: '700 110px "Barlow Condensed"' });
    metin(ctx, `Bu maçta yaklaşık ${veri.elo} ELO seviyesinde oynadın`, 48, 372, { font: '500 22px Jost', fill: SOLUK, max: 560 });
  }

  // genel doğruluk
  metin(ctx, 'GENEL DOĞRULUK', 700, 216, { font: '700 20px Barlow', fill: CYAN });
  metin(ctx, veri.isabet != null ? '%' + Math.round(veri.isabet) : '…', 700, 292, { font: '700 72px "Barlow Condensed"' });

  // üç evre karnesi
  const evreler = [['Açılış', veri.karne?.acilis], ['Oyun Ortası', veri.karne?.ortasi], ['Oyun Sonu', veri.karne?.sonu]];
  evreler.forEach(([ad, e], k) => {
    const x = 700 + k * 158, y = 318;
    ctx.fillStyle = PANEL; kutu(ctx, x, y, 146, 96, 12); ctx.fill();
    ctx.strokeStyle = CIZGI; kutu(ctx, x, y, 146, 96, 12); ctx.stroke();
    metin(ctx, ad, x + 14, y + 26, { font: '500 16px Jost', fill: SOLUK });
    if (e) {
      metin(ctx, e.harf, x + 14, y + 72, { font: '700 44px "Barlow Condensed"', fill: HARF_RENK[e.harf] || INK });
      metin(ctx, '%' + Math.round(e.yuzde), x + 132, y + 72, { font: '700 22px "Barlow Condensed"', fill: SOLUK, align: 'right' });
    } else metin(ctx, '—', x + 14, y + 72, { font: '700 44px "Barlow Condensed"', fill: SOLUK });
  });

  // hata / parlak sayıları
  const sayY = 452;
  ctx.fillStyle = '#6FD9A0'; ctx.beginPath(); ctx.arc(56, sayY - 6, 7, 0, Math.PI * 2); ctx.fill();
  metin(ctx, `Parlak hamle: ${veri.parlak ?? 0}`, 74, sayY, { font: '700 22px Barlow' });
  ctx.fillStyle = '#FF6B6B'; ctx.beginPath(); ctx.arc(330, sayY - 6, 7, 0, Math.PI * 2); ctx.fill();
  metin(ctx, `Hatalı hamle: ${veri.hata ?? 0}`, 348, sayY, { font: '700 22px Barlow' });

  // kazanma olasılığı eğrisi
  const gx = 48, gy = 486, gw = W - 96, gh = 140;
  metin(ctx, 'KAZANMA OLASILIĞI (BEYAZ)', gx, gy - 8, { font: '700 15px Barlow', fill: SOLUK });
  ctx.fillStyle = PANEL; kutu(ctx, gx, gy, gw, gh, 10); ctx.fill();
  const v = Array.isArray(veri.grafik) && veri.grafik.length ? veri.grafik : [.5];
  const X = i => gx + 8 + (i / Math.max(1, v.length - 1)) * (gw - 16), Y = p => gy + gh - 10 - (p ?? .5) * (gh - 20);
  ctx.save(); kutu(ctx, gx, gy, gw, gh, 10); ctx.clip();
  ctx.strokeStyle = CIZGI; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.moveTo(gx, Y(.5)); ctx.lineTo(gx + gw, Y(.5)); ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(X(0), gy + gh);
  for (let i = 0; i < v.length; i++) ctx.lineTo(X(i), Y(v[i]));
  ctx.lineTo(X(v.length - 1), gy + gh); ctx.closePath();
  const grad = ctx.createLinearGradient(0, gy, 0, gy + gh); grad.addColorStop(0, 'rgba(79,209,197,.45)'); grad.addColorStop(1, 'rgba(79,209,197,.04)');
  ctx.fillStyle = grad; ctx.fill();
  ctx.beginPath(); for (let i = 0; i < v.length; i++) { const x = X(i), y = Y(v[i]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.strokeStyle = CYAN; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.restore();

  metin(ctx, 'Satranç Analiz', W - 48, H - 26, { font: '500 16px Jost', fill: SOLUK, align: 'right' });
  return tuval;
}

export function pngIndir(tuval, ad = 'mac-ozeti.png') {
  tuval.toBlob(b => { if (!b) return; const u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = ad; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); }, 'image/png');
}
export async function panoyaKopyala(tuval) {
  if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') throw new Error('desteklenmiyor');
  const b = await new Promise(ok => tuval.toBlob(ok, 'image/png'));
  if (!b) throw new Error('png üretilemedi');
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]);
}

// Canlı önizlemeli modal: PNG İndir + Panoya Kopyala.
export async function ozetModalAc(veri) {
  const modal = document.getElementById('ozet-modal'); if (!modal) return;
  modal.hidden = false;
  modal.innerHTML = `<div class="modal-ic ozet-ic" role="dialog" aria-modal="true" aria-label="Maç özeti kartı">
    <header class="modal-bas"><h2>Maç Özeti Kartı</h2><button type="button" class="ib" id="ozet-kapat" aria-label="Kapat">&#10005;</button></header>
    <div class="ozet-onizleme" id="ozet-onizleme"><p class="ipucu">Kart hazırlanıyor…</p></div>
    <p class="ozet-durum" id="ozet-durum" role="status"></p>
    <div class="ozet-dugmeler"><button type="button" class="ana" id="ozet-indir">PNG İndir</button><button type="button" class="cizgili" id="ozet-kopyala">Panoya Kopyala</button></div>
  </div>`;
  const $ = id => modal.querySelector('#' + id);
  const kapat = () => { modal.hidden = true; };
  $('ozet-kapat').onclick = kapat;
  modal.onclick = e => { if (e.target === modal) kapat(); };
  let tuval = null;
  try {
    tuval = await ozetKartiCiz(veri);
    const on = $('ozet-onizleme'); on.innerHTML = ''; tuval.classList.add('ozet-tuval'); on.appendChild(tuval);
    $('ozet-indir').disabled = false; $('ozet-kopyala').disabled = false;
  } catch {
    $('ozet-onizleme').innerHTML = '<p class="ipucu">Kart çizilemedi.</p>';
    $('ozet-indir').disabled = true; $('ozet-kopyala').disabled = true;
  }
  $('ozet-indir').onclick = () => { if (tuval) pngIndir(tuval); };
  $('ozet-kopyala').onclick = async () => {
    if (!tuval) return; const d = $('ozet-durum');
    try { await panoyaKopyala(tuval); d.textContent = 'Kart panoya kopyalandı.'; }
    catch { d.textContent = 'Bu tarayıcı panoya kopyalamayı desteklemiyor; PNG indirebilirsin.'; }
  };
}
