(() => {
'use strict';
// Navbar ekosistem Viyo: satu bar tetap di setiap "beranda ekosistem" (Marketplace,
// FeedCare, Veterinary, ...). Kiri: peluncur "Semua ekosistem" yang membuka panel
// berisi seluruh ekosistem. Tengah: identitas ekosistem aktif. Kanan: menu milik
// ekosistem itu. Beranda utama tidak memakai bar ini (di sana ada Peta Kota).
// Nama mengikuti rebrand terbaru: "Viyo’s <Ekosistem>".
const ECO = [
  { id: 'shop', name: 'Marketplace', icon: 'shop', color: '#ffe0c2', ok: true, line: 'Belanja kebutuhan harian sahabatmu.' },
  { id: 'vet', name: 'Veterinary', icon: 'vet', color: '#d6ebff', line: 'Klinik dan layanan kesehatan hewan.' },
  { id: 'groom', name: 'Grooming', icon: 'groom', color: '#ffe3d6', line: 'Mandi dan rapikan bulu sahabatmu.' },
  { id: 'hotel', name: 'Hotel', icon: 'hotel', color: '#e4f3d7', line: 'Penitipan saat kamu bepergian.' },
  { id: 'adopt', name: 'Adoption', icon: 'adopt', color: '#ffd6e5', line: 'Hewan yang sedang mencari rumah.' },
  { id: 'community', name: 'Community', icon: 'community', color: '#cff5e3', line: 'Cerita dan teman sesama pemilik hewan.' },
  { id: 'feed', name: 'FeedCare', icon: 'feed', color: '#d7f0db', ok: true, line: 'Beli makanan untuk hewan jalanan.' },
  { id: 'event', name: 'Events', icon: 'event', color: '#fff0b3', line: 'Agenda kumpul dan kegiatan seru.' },
  { id: 'ai', name: 'AI Assistant', icon: 'ai', color: '#e6d8ff', ok: true, line: 'Tanya apa saja soal sahabatmu.' },
  { id: 'passport', name: 'Passport', icon: 'passport', color: '#bfeae6', ok: true, line: 'Profil dan jadwal perawatan.' },
];
const full = e => 'Viyo’s ' + e.name;
// Rute yang termasuk ke sebuah ekosistem.
const OWNER = { shop: 'shop', favorites: 'shop', product: 'shop', orders: 'shop' };
// Menu milik tiap ekosistem. [label, atribut tombol]
const MENU = {
  shop: [['Beranda', 'data-route="shop"', 'shop', 'home'], ['Favorit', 'data-route="favorites"', 'favorites', 'heart'], ['Pesanan', 'data-route="orders"', 'orders', 'orders'], ['Keranjang', 'data-cart', 'cart', 'cart']],
  feed: [['Tentang', 'data-eco-jump="fc-about"', '', 'info'], ['Cara kerja', 'data-eco-jump="fc-flow"', '', 'steps'], ['Pilih makanan', 'data-eco-jump="fc-choose"', '', 'feed'], ['Buku stiker', 'data-eco-jump="fc-my-orders"', '', 'book']],
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Ikon yang tidak ada di sprite halaman digambar langsung.
const EXTRA = {
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.2"/>',
  steps: '<circle cx="6" cy="7" r="2.3"/><circle cx="18" cy="17" r="2.3"/><path d="M8.3 7H14a3 3 0 0 1 0 6h-4a3 3 0 0 0 0 6h5.7"/>',
};
const ico = n => EXTRA[n] ? `<svg viewBox="0 0 24 24" aria-hidden="true">${EXTRA[n]}</svg>` : `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;

let bar, open = false, lastView = null;
function tile(e, current) {
  return `<button type="button" class="eco-tile${e.id === current ? ' is-here' : ''}" data-route="${e.id}" style="--c:${e.color}" ${e.id === current ? 'aria-current="true"' : ''}><span class="eco-tile-ico">${ico(e.icon)}</span><span class="eco-tile-txt"><b>${esc(e.name)}</b><small>${esc(e.line)}</small></span><em class="${e.ok ? 'ok' : ''}">${e.id === current ? 'Kamu di sini' : e.ok ? 'Bisa dicoba' : 'Segera hadir'}</em></button>`;
}
function paint() {
  const view = document.body.dataset.view || 'home';
  const ownerId = OWNER[view] || view;
  const eco = ECO.find(e => e.id === ownerId);
  lastView = view;
  const menu = (eco && MENU[eco.id]) || [];
  const cart = document.querySelector('.cart-total')?.textContent || '0';
  bar.innerHTML = `<div class="eco-bar-row">
  <button type="button" class="eco-launch" aria-expanded="${open}" aria-controls="eco-panel" data-eco-toggle><span class="eco-dots" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span>Semua ekosistem</span></button>
  ${eco ? `<div class="eco-here" style="--c:${eco.color}"><span class="eco-here-ico">${ico(eco.icon)}</span><div><small>Viyo’s</small><strong>${esc(eco.name)}</strong></div></div>`
        : `<div class="eco-here" style="--c:#ddebcf"><span class="eco-here-ico">${ico('home')}</span><div><small>Ruang</small><strong>Petaviyo</strong></div></div>`}
  <nav class="eco-menu" aria-label="Menu ${eco ? esc(full(eco)) : 'Petaviyo'}">${menu.map(([label, attr, key, icon]) => `<button type="button" ${attr} class="${key && (key === view || (key === 'shop' && view === 'product')) ? 'on' : ''}">${ico(icon)}<span>${esc(label)}</span>${key === 'cart' && cart !== '0' ? ` <span class="eco-count">${esc(cart)}</span>` : ''}</button>`).join('')}${eco && !eco.ok ? '<span class="eco-soon">Segera hadir</span>' : ''}</nav>
</div>
<div class="eco-panel" id="eco-panel" role="region" aria-label="Viyo’s Ecosystem" ${open ? '' : 'hidden'}>
  <div class="eco-panel-head"><div><strong>Viyo’s Ecosystem</strong><span>Sepuluh tempat, satu akun. Pilih ke mana kamu mau pergi.</span></div><button type="button" class="eco-map-link" data-route="home">Lihat di Peta Kota</button></div>
  <div class="eco-grid">${ECO.map(e => tile(e, ownerId)).join('')}</div>
</div>`;
}
function setOpen(v) {
  open = v; const p = bar.querySelector('#eco-panel'), b = bar.querySelector('[data-eco-toggle]');
  if (!p) return; p.hidden = !v; b.setAttribute('aria-expanded', String(v));
  bar.classList.toggle('is-open', v);
  if (v) p.querySelector('.eco-tile')?.focus({ preventScroll: true });
}
function init() {
  bar = document.querySelector('.ecosystem-nav'); if (!bar) return;
  bar.classList.add('eco-bar'); bar.setAttribute('aria-label', 'Viyo’s Ecosystem');
  paint();
  new MutationObserver(() => { if (document.body.dataset.view !== lastView) { open = false; bar.classList.remove('is-open'); paint(); } }).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  // angka keranjang berubah tanpa ganti halaman
  const total = document.querySelector('.cart-total');
  if (total) new MutationObserver(() => paint()).observe(total, { childList: true, characterData: true, subtree: true });
  bar.addEventListener('click', e => {
    if (e.target.closest('[data-eco-toggle]')) { e.stopPropagation(); setOpen(!open); return; }
    const j = e.target.closest('[data-eco-jump]');
    if (j) { document.getElementById(j.dataset.ecoJump)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); return; }
    if (e.target.closest('[data-route],[data-cart]')) setOpen(false);
  });
  document.addEventListener('click', e => { if (open && !bar.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && open) { setOpen(false); bar.querySelector('[data-eco-toggle]')?.focus(); } });
}
window.PetaviyoEco = { ECO, full, name: id => (ECO.find(e => e.id === id) || {}).name };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
