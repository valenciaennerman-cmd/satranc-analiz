// Oyuncu profili: localStorage, avatar (etkileşimli çember kırpıcı + hazır SVG) ve PGN ad eşleştirme.
// Veri işlevleri ve kırpma matematiği saf, Node'da sınanabilir; arayüz (profilKur) yalnız tarayıcıda çağrılır.

const ANAHTAR = 'satranc_oyuncu_profili_v1';
export const VARSAYILAN = { takmaAd: '', avatar: null, lichess: '', chesscom: '' };

// Eski sürümden kalma `emoji` alanı sessizce ayıklanır; yeni kayıtlarda saklanmaz.
export function profilOku() {
  try { const { emoji, ...kalan } = JSON.parse(localStorage.getItem(ANAHTAR)) ?? {}; return { ...VARSAYILAN, ...kalan }; }
  catch { return { ...VARSAYILAN }; }
}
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

/* ---- çember kırpıcı matematiği (saf, Node'da sınanabilir) ---- */
export const KIRP_KUTU = 220;   // önizleme kutusu kenarı (px)
export const KIRP_CEMBER = 180; // kadraj çemberi çapı (px)
export const KIRP_CIKTI = 128;  // kayıt çıktısı kenarı (px)
export const ZOOM_EN = 1, ZOOM_COK = 3;

// +0 eklemesi -0'u normalize eder: Math.min(0, -0) === -0, sıfır aralığında negatif ofset -0 üretmesin.
export const kelepcele = (deger, en, cok) => Math.min(cok, Math.max(en, deger)) + 0;

// baseScale: fotoğrafın kısa kenarı çember çapını tam doldurur (cover).
// Ofsetler, çember içinde boş kenar kalmayacak şekilde [-max, +max] aralığına sıkıştırılır;
// zoom küçülünce max daraldığı için mevcut ofsetler de yeniden kelepçelenmiş olur.
export function kirpmaHesapla({ genislik, yukseklik, zoom = 1, offsetX = 0, offsetY = 0, cemberCapi = KIRP_CEMBER }) {
  const z = kelepcele(zoom, ZOOM_EN, ZOOM_COK);
  const baseScale = Math.max(cemberCapi / genislik, cemberCapi / yukseklik);
  const toplamOlcek = baseScale * z;
  const maxOffsetX = Math.max(0, (genislik * toplamOlcek - cemberCapi) / 2);
  const maxOffsetY = Math.max(0, (yukseklik * toplamOlcek - cemberCapi) / 2);
  return { zoom: z, baseScale, toplamOlcek, maxOffsetX, maxOffsetY, offsetX: kelepcele(offsetX, -maxOffsetX, maxOffsetX), offsetY: kelepcele(offsetY, -maxOffsetY, maxOffsetY) };
}

/* ---- avatar kırpma (istemci tarafı canvas) ---- */
const gorselYukle = dosya => new Promise((ok, hata) => {
  const url = URL.createObjectURL(dosya), img = new Image();
  img.onload = () => { URL.revokeObjectURL(url); ok(img); };
  img.onerror = () => { URL.revokeObjectURL(url); hata(new Error('Görsel okunamadı')); };
  img.src = url;
});

// Önizleme çemberinin içinde kalan kadrajı, önizlemeyle birebir aynı koordinatlardan
// 128×128 canvas'a çizer; image/webp (destek yoksa image/jpeg), kalite 0.88.
export function avatarKirp(img, { zoom = 1, offsetX = 0, offsetY = 0 } = {}) {
  const d = kirpmaHesapla({ genislik: img.naturalWidth, yukseklik: img.naturalHeight, zoom, offsetX, offsetY });
  const k = KIRP_CIKTI / KIRP_CEMBER;
  const dx = (KIRP_KUTU - img.naturalWidth * d.toplamOlcek) / 2 + d.offsetX;
  const dy = (KIRP_KUTU - img.naturalHeight * d.toplamOlcek) / 2 + d.offsetY;
  const tuval = document.createElement('canvas'); tuval.width = KIRP_CIKTI; tuval.height = KIRP_CIKTI;
  tuval.getContext('2d').drawImage(img, dx * k, dy * k, img.naturalWidth * d.toplamOlcek * k, img.naturalHeight * d.toplamOlcek * k);
  let son = tuval.toDataURL('image/webp', .88);
  if (!son.startsWith('data:image/webp')) son = tuval.toDataURL('image/jpeg', .88);
  return son;
}

// Canlı çember önizleme: fotoğraf + çember dışı yarı saydam koyu maske + vurgu halkası.
function kirpOnizlemeCiz(tuval, img, d) {
  const ctx = tuval.getContext('2d'), dpr = tuval.width / KIRP_KUTU;
  const stil = getComputedStyle(document.documentElement);
  const zemin = stil.getPropertyValue('--kuyu').trim() || '#0b0f17';
  const vurgu = stil.getPropertyValue('--vurgu').trim() || '#E3B05F';
  const dx = (KIRP_KUTU - img.naturalWidth * d.toplamOlcek) / 2 + d.offsetX;
  const dy = (KIRP_KUTU - img.naturalHeight * d.toplamOlcek) / 2 + d.offsetY;
  const c = KIRP_KUTU / 2, r = KIRP_CEMBER / 2;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = zemin; ctx.fillRect(0, 0, KIRP_KUTU, KIRP_KUTU);
  ctx.drawImage(img, dx, dy, img.naturalWidth * d.toplamOlcek, img.naturalHeight * d.toplamOlcek);
  ctx.beginPath(); ctx.rect(0, 0, KIRP_KUTU, KIRP_KUTU); ctx.arc(c, c, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.58)'; ctx.fill('evenodd');
  ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2);
  ctx.strokeStyle = vurgu; ctx.lineWidth = 2; ctx.stroke();
}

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
    <div class="profil-ust"><img id="profil-onizleme" class="profil-buyuk" src="${avatarGoster(p.avatar)}" alt="Avatar önizleme"></div>
    <label class="alan"><span>Site Takma Adı</span><input id="profil-ad" type="text" maxlength="24" placeholder="ör. Kaptan" value="${esc(p.takmaAd)}"></label>
    <div class="alan"><span>Avatar</span><div class="avatar-izgara" id="profil-hazir">${HAZIR_AVATARLAR.map(a => `<button type="button" data-avatar="${a.ad}" aria-label="${a.ad}" aria-pressed="${p.avatar === a.url}"><img src="${a.url}" alt=""></button>`).join('')}</div>
      <label class="dosya-sec"><input id="profil-dosya" type="file" accept="image/*" hidden><span class="cizgili">Bilgisayardan görsel yükle</span></label>
      <div class="kirpici" id="profil-kirpici" hidden>
        <canvas id="profil-kirp-tuval" class="kirp-tuval" role="img" aria-label="Avatar kadraj önizlemesi: fotoğrafı sürükleyerek kadrajla"></canvas>
        <label class="kirp-zoom"><span>Yakınlaştırma</span><input id="profil-kirp-zoom" class="kay" type="range" min="${ZOOM_EN}" max="${ZOOM_COK}" step="0.01" value="1" style="--f:0%"></label>
        <div class="kirp-dugmeler"><button type="button" class="cizgili" id="profil-kirp-sifirla">Sıfırla</button><button type="button" class="cizgili" id="profil-kirp-degistir">Fotoğraf Değiştir</button><button type="button" class="ana" id="profil-kirp-uygula">Kırpmayı Uygula</button></div>
      </div>
      <p class="ipucu">Hazır figür seç ya da fotoğraf yükle; fotoğrafı çember içinde sürükleyip yakınlaştırarak kadrajla. Çemberin içi 128×128 olarak kaydedilir.</p></div>
    <label class="alan"><span>Lichess Kullanıcı Adı</span><input id="profil-lichess" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="lichess.org/…" value="${esc(p.lichess)}"></label>
    <label class="alan"><span>Chess.com Kullanıcı Adı</span><input id="profil-chesscom" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="chess.com/member/…" value="${esc(p.chesscom)}"></label>
    <button type="button" class="ana" id="profil-kaydet">Kaydet</button>
  </div>`;

  const $ = id => modal.querySelector('#' + id);
  const onizleme = $('profil-onizleme');
  const avatarSec = a => { p.avatar = a; onizleme.src = avatarGoster(a); modal.querySelectorAll('[data-avatar]').forEach(b => b.setAttribute('aria-pressed', String(HAZIR_AVATARLAR.find(x => x.ad === b.dataset.avatar)?.url === a))); };

  /* ---- çember kırpıcı: sürükle (pan) + tekerlek/sürgü (zoom) + kelepçe ---- */
  const kirpici = $('profil-kirpici'), kirpTuval = $('profil-kirp-tuval'), zoomKay = $('profil-kirp-zoom');
  const dpr = Math.min(2, devicePixelRatio || 1);
  kirpTuval.width = KIRP_KUTU * dpr; kirpTuval.height = KIRP_KUTU * dpr;
  let kirp = null, suruk = null; // kirp: { img, zoom, offsetX, offsetY }; suruk: { id, x, y }
  const kirpGuncelle = () => {
    if (!kirp) return;
    const d = kirpmaHesapla({ genislik: kirp.img.naturalWidth, yukseklik: kirp.img.naturalHeight, zoom: kirp.zoom, offsetX: kirp.offsetX, offsetY: kirp.offsetY });
    kirp.zoom = d.zoom; kirp.offsetX = d.offsetX; kirp.offsetY = d.offsetY;
    kirpOnizlemeCiz(kirpTuval, kirp.img, d);
    zoomKay.value = String(d.zoom);
    zoomKay.style.setProperty('--f', (d.zoom - ZOOM_EN) / (ZOOM_COK - ZOOM_EN) * 100 + '%');
  };
  const kirpGizle = () => { kirp = null; suruk = null; kirpici.hidden = true; kirpTuval.classList.remove('surukleniyor'); };
  const kirpAc = img => { kirp = { img, zoom: 1, offsetX: 0, offsetY: 0 }; suruk = null; kirpici.hidden = false; kirpGuncelle(); };
  const kirpUygula = () => { if (!kirp) return; avatarSec(avatarKirp(kirp.img, kirp)); kirpGizle(); };

  kirpTuval.addEventListener('pointerdown', e => {
    if (!kirp) return;
    suruk = { id: e.pointerId, x: e.clientX, y: e.clientY };
    kirpTuval.setPointerCapture(e.pointerId);
    kirpTuval.classList.add('surukleniyor');
    e.preventDefault();
  });
  kirpTuval.addEventListener('pointermove', e => {
    if (!kirp || !suruk || e.pointerId !== suruk.id) return;
    kirp.offsetX += e.clientX - suruk.x; kirp.offsetY += e.clientY - suruk.y;
    suruk.x = e.clientX; suruk.y = e.clientY;
    kirpGuncelle();
  });
  const surukBitir = e => { if (!suruk || e.pointerId !== suruk.id) return; suruk = null; kirpTuval.classList.remove('surukleniyor'); };
  kirpTuval.addEventListener('pointerup', surukBitir);
  kirpTuval.addEventListener('pointercancel', surukBitir);
  kirpTuval.addEventListener('wheel', e => {
    if (!kirp) return;
    e.preventDefault();
    kirp.zoom = kelepcele(kirp.zoom * Math.exp(-e.deltaY * .0015), ZOOM_EN, ZOOM_COK);
    kirpGuncelle();
  }, { passive: false });
  zoomKay.oninput = () => { if (!kirp) return; kirp.zoom = +zoomKay.value; kirpGuncelle(); };
  $('profil-kirp-sifirla').onclick = () => { if (!kirp) return; kirp.zoom = 1; kirp.offsetX = 0; kirp.offsetY = 0; kirpGuncelle(); };
  $('profil-kirp-degistir').onclick = () => $('profil-dosya').click();
  $('profil-kirp-uygula').onclick = kirpUygula;

  const ac = () => { p = profilOku(); $('profil-ad').value = p.takmaAd; $('profil-lichess').value = p.lichess; $('profil-chesscom').value = p.chesscom; avatarSec(p.avatar); kirpGizle(); modal.hidden = false; $('profil-ad').focus(); };
  const kapat = () => { kirpGizle(); modal.hidden = true; dugme.focus(); };
  dugme.onclick = ac;
  $('profil-kapat').onclick = kapat;
  modal.addEventListener('click', e => { if (e.target === modal) kapat(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) kapat(); });

  $('profil-hazir').onclick = e => { const b = e.target.closest('[data-avatar]'); if (b) { avatarSec(HAZIR_AVATARLAR.find(x => x.ad === b.dataset.avatar)?.url); kirpGizle(); } };
  $('profil-dosya').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { kirpAc(await gorselYukle(f)); } catch { /* okunamadı: sessiz geç */ } };

  $('profil-kaydet').onclick = () => {
    if (kirp) kirpUygula(); // açık kadraj kaydedilmeden modal kapanmasın
    p.takmaAd = $('profil-ad').value.trim().slice(0, 24);
    p.lichess = $('profil-lichess').value.trim();
    p.chesscom = $('profil-chesscom').value.trim();
    profilYaz(p); dugmeCiz(); kapat(); degisti?.();
  };
  return { ac };
}
