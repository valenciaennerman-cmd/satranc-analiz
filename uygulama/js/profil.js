// Oyuncu profili: localStorage, avatar (canvas kırpma + hazır SVG) ve PGN ad eşleştirme.
// Veri işlevleri saf ve Node'da sınanabilir; arayüz (profilKur) yalnız tarayıcıda çağrılır.

const ANAHTAR = 'satranc_oyuncu_profili_v1';
export const EMOJILER = ['⚡', '🧠', '🔥', '🛡️', '🎯', '🦅', '♟️', '👑'];
export const VARSAYILAN = { takmaAd: '', emoji: '♟️', avatar: null, lichess: '', chesscom: '' };

export function profilOku() { try { return { ...VARSAYILAN, ...JSON.parse(localStorage.getItem(ANAHTAR)) }; } catch { return { ...VARSAYILAN }; } }
export function profilYaz(p) { try { localStorage.setItem(ANAHTAR, JSON.stringify(p)); return true; } catch { return false; } }

/* ---- hazır minimalist SVG avatarlar (koyu tema, data URL; CORS yok) ---- */
const cerceve = ic => `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" fill="#0b0f17"/><circle cx="64" cy="64" r="60" fill="#101826"/><g fill="#4fd1c5">${ic}</g></svg>`;
const svgUrl = s => 'data:image/svg+xml,' + encodeURIComponent(s);
const FIGUR = {
  piyon: '<circle cx="64" cy="38" r="15"/><path d="M52 52 C52 62 46 70 42 82 L86 82 C82 70 76 62 76 52 Z"/><rect x="36" y="84" width="56" height="12" rx="4"/>',
  kale: '<path d="M42 24 h9 v9 h9 v-9 h8 v9 h9 v-9 h9 v20 h-54 Z"/><path d="M46 44 h36 l-3 40 h-30 Z"/><rect x="36" y="86" width="56" height="12" rx="3"/>',
  at: '<path d="M44 98 C44 80 46 68 52 58 C44 56 38 48 40 38 C42 32 46 28 50 26 L52 18 L60 26 C68 22 78 26 82 34 C88 44 88 60 84 72 L84 98 Z"/><circle cx="56" cy="36" r="2.6" fill="#0b0f17"/><path d="M40 38 C36 40 34 44 36 48 C40 48 44 46 46 42 Z"/>',
  fil: '<circle cx="64" cy="24" r="5"/><path d="M64 30 C76 38 80 52 76 64 C72 72 56 72 52 64 C48 52 52 38 64 30 Z"/><path d="M58 44 L70 56" stroke="#0b0f17" stroke-width="4"/><rect x="48" y="72" width="32" height="8" rx="3"/><rect x="38" y="84" width="52" height="12" rx="4"/>',
  vezir: '<path d="M40 30 L48 52 L64 26 L80 52 L88 30 L84 62 H44 Z"/><circle cx="40" cy="28" r="4"/><circle cx="64" cy="22" r="4"/><circle cx="88" cy="28" r="4"/><path d="M46 64 H82 L78 84 H50 Z"/><rect x="38" y="86" width="52" height="12" rx="4"/>',
  sah: '<rect x="60" y="14" width="8" height="20"/><rect x="54" y="20" width="20" height="8"/><path d="M64 36 C78 36 86 46 84 58 C82 68 74 72 64 72 C54 72 46 68 44 58 C42 46 50 36 64 36 Z"/><path d="M48 72 H80 L76 86 H52 Z"/><rect x="38" y="88" width="52" height="12" rx="4"/>',
};
export const HAZIR_AVATARLAR = Object.entries(FIGUR).map(([ad, ic]) => ({ ad, url: svgUrl(cerceve(ic)) }));
export const varsayilanAvatar = HAZIR_AVATARLAR[0].url;

/* ---- PGN eşleştirme ---- */
const norm = s => String(s ?? '').trim().replace(/[ıİI]/g, 'i').toLowerCase().replace(/\s+/g, ' ');
export function pgnBaslik(pgn, anahtar) {
  const m = String(pgn ?? '').match(new RegExp('\\[' + anahtar + '\\s+"([^"]*)"', 'i'));
  return m ? m[1].trim() : null;
}
export function pgnKimlik(mac) {
  let beyaz = mac.beyaz?.ad || '', siyah = mac.siyah?.ad || '', wElo = mac.beyaz?.puan, bElo = mac.siyah?.puan;
  if (mac.pgn) {
    beyaz = pgnBaslik(mac.pgn, 'White') || beyaz;
    siyah = pgnBaslik(mac.pgn, 'Black') || siyah;
    const we = parseInt(pgnBaslik(mac.pgn, 'WhiteElo'), 10); if (Number.isFinite(we)) wElo = we;
    const be = parseInt(pgnBaslik(mac.pgn, 'BlackElo'), 10); if (Number.isFinite(be)) bElo = be;
  }
  return { beyaz, siyah, wElo, bElo };
}
// Profil adlarından biri PGN'deki beyaz/siyah adıyla eşleşirse o rengi döndürür.
export function eslesmeBul(profil, beyazAd, siyahAd) {
  const adaylar = [profil?.lichess, profil?.chesscom, profil?.takmaAd].map(norm).filter(Boolean);
  if (!adaylar.length) return null;
  if (adaylar.includes(norm(beyazAd))) return { renk: 'w' };
  if (adaylar.includes(norm(siyahAd))) return { renk: 'b' };
  return null;
}

/* ---- avatar kırpma (istemci tarafı canvas) ---- */
export async function avatarKirp(dosya) {
  const url = URL.createObjectURL(dosya), img = new Image();
  try {
    await new Promise((ok, hata) => { img.onload = ok; img.onerror = () => hata(new Error('Görsel okunamadı')); img.src = url; });
    const boyut = 128, kenar = Math.min(img.width, img.height), sx = (img.width - kenar) / 2, sy = (img.height - kenar) / 2;
    const tuval = document.createElement('canvas'); tuval.width = boyut; tuval.height = boyut;
    tuval.getContext('2d').drawImage(img, sx, sy, kenar, kenar, 0, 0, boyut, boyut);
    let son = tuval.toDataURL('image/webp', .85);
    if (!son.startsWith('data:image/webp')) son = tuval.toDataURL('image/jpeg', .85);
    return son;
  } finally { URL.revokeObjectURL(url); }
}

const ilkEmoji = s => {
  const t = String(s ?? '').trim(); if (!t) return '';
  if (typeof Intl !== 'undefined' && Intl.Segmenter) { const it = new Intl.Segmenter('tr', { granularity: 'grapheme' }).segment(t)[Symbol.iterator]().next(); return it.done ? '' : it.value.segment; }
  return t.slice(0, 2);
};
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/* ---- arayüz: profil butonu + modal ---- */
export function profilKur({ degisti }) {
  const dugme = document.getElementById('profil-dugme'), modal = document.getElementById('profil-modal');
  if (!dugme || !modal) return;
  let p = profilOku();
  const avatarGoster = a => a || varsayilanAvatar;
  const dugmeCiz = () => { dugme.innerHTML = `<img src="${avatarGoster(p.avatar)}" alt="" class="profil-img">`; dugme.setAttribute('aria-label', p.takmaAd ? `Oyuncu profili: ${p.takmaAd}` : 'Oyuncu profili'); };
  dugmeCiz();

  modal.innerHTML = `<div class="modal-ic" role="dialog" aria-modal="true" aria-label="Oyuncu profili">
    <header class="modal-bas"><h2>Oyuncu Profili</h2><button type="button" class="ib" id="profil-kapat" aria-label="Kapat">&#10005;</button></header>
    <div class="profil-ust"><img id="profil-onizleme" class="profil-buyuk" src="${avatarGoster(p.avatar)}" alt="Avatar önizleme"><div class="profil-emoji-onizleme" id="profil-emoji-onizleme">${esc(p.emoji || '♟️')}</div></div>
    <label class="alan"><span>Site Takma Adı</span><input id="profil-ad" type="text" maxlength="24" placeholder="ör. Kaptan" value="${esc(p.takmaAd)}"></label>
    <div class="alan"><span>Tarz Emojisi</span><div class="emoji-palet" id="profil-emojiler">${EMOJILER.map(e => `<button type="button" data-emoji="${e}" aria-pressed="${e === p.emoji}">${e}</button>`).join('')}</div><input id="profil-emoji-serbest" type="text" inputmode="text" autocomplete="off" placeholder="Serbest tek emoji" aria-label="Serbest tek emoji"></div>
    <div class="alan"><span>Avatar</span><div class="avatar-izgara" id="profil-hazir">${HAZIR_AVATARLAR.map(a => `<button type="button" data-avatar="${a.ad}" aria-label="${a.ad}" aria-pressed="${p.avatar === a.url}"><img src="${a.url}" alt=""></button>`).join('')}</div>
      <label class="dosya-sec"><input id="profil-dosya" type="file" accept="image/*" hidden><span class="cizgili">Bilgisayardan görsel yükle</span></label><p class="ipucu">Yüklenen görsel merkezden kare kırpılıp 128×128 sıkıştırılır.</p></div>
    <label class="alan"><span>Lichess Kullanıcı Adı</span><input id="profil-lichess" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="lichess.org/…" value="${esc(p.lichess)}"></label>
    <label class="alan"><span>Chess.com Kullanıcı Adı</span><input id="profil-chesscom" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="chess.com/member/…" value="${esc(p.chesscom)}"></label>
    <button type="button" class="ana" id="profil-kaydet">Kaydet</button>
  </div>`;

  const $ = id => modal.querySelector('#' + id);
  const onizleme = $('profil-onizleme'), emojiOn = $('profil-emoji-onizleme');
  const emojiSec = e => { p.emoji = e; emojiOn.textContent = e || '♟️'; modal.querySelectorAll('[data-emoji]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.emoji === e))); };
  const avatarSec = a => { p.avatar = a; onizleme.src = avatarGoster(a); modal.querySelectorAll('[data-avatar]').forEach(b => b.setAttribute('aria-pressed', String(HAZIR_AVATARLAR.find(x => x.ad === b.dataset.avatar)?.url === a))); };

  const ac = () => { p = profilOku(); $('profil-ad').value = p.takmaAd; $('profil-lichess').value = p.lichess; $('profil-chesscom').value = p.chesscom; emojiSec(p.emoji || '♟️'); avatarSec(p.avatar); modal.hidden = false; $('profil-ad').focus(); };
  const kapat = () => { modal.hidden = true; dugme.focus(); };
  dugme.onclick = ac;
  $('profil-kapat').onclick = kapat;
  modal.addEventListener('click', e => { if (e.target === modal) kapat(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) kapat(); });

  $('profil-emojiler').onclick = e => { const b = e.target.closest('[data-emoji]'); if (b) emojiSec(b.dataset.emoji); };
  $('profil-emoji-serbest').oninput = e => { const em = ilkEmoji(e.target.value); if (em) { emojiSec(em); e.target.value = em; } };
  $('profil-hazir').onclick = e => { const b = e.target.closest('[data-avatar]'); if (b) avatarSec(HAZIR_AVATARLAR.find(x => x.ad === b.dataset.avatar)?.url); };
  $('profil-dosya').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { avatarSec(await avatarKirp(f)); } catch { /* okunamadı: sessiz geç */ } e.target.value = ''; };

  $('profil-kaydet').onclick = () => {
    p.takmaAd = $('profil-ad').value.trim().slice(0, 24);
    p.lichess = $('profil-lichess').value.trim();
    p.chesscom = $('profil-chesscom').value.trim();
    profilYaz(p); dugmeCiz(); kapat(); degisti?.();
  };
  return { ac };
}
