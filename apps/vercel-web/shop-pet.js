(() => {
'use strict';
// Belanja yang berpusat pada hewan aktif user: lencana kecocokan, porsi, kebutuhan,
// rak pribadi, dan halaman detail produk. Dipakai oleh market.js (window.PetaviyoShop).
// Label produk ditebak dari nama/deskripsi/kategori karena katalog belum punya
// atribut jenis hewan, usia, dan alergen.
const Pets = () => window.PetaviyoPets;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => 'Rp' + Number(n).toLocaleString('id-ID');
const read = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* diblokir */ } };
const SPECIES = [['Kucing', /kucing|\bcat\b|kitten|feline/i], ['Anjing', /anjing|\bdog\b|puppy|canine/i], ['Kelinci', /kelinci|rabbit/i], ['Burung', /burung|\bbird\b/i]];
const ALLERGEN_RX = { ayam: /ayam|chicken|poultry|unggas/i, ikan: /ikan|\bfish|salmon|tuna|sarden|makarel/i, sapi: /\bsapi|beef/i, gandum: /gandum|wheat|\bgrain|jagung|\bcorn\b/i, telur: /telur|\begg/i, susu: /susu|\bmilk|dairy/i };
const ARTICLE = { Kucing: 'kucing', Anjing: 'anjing', Kelinci: 'kelinci', Burung: 'burung' };

let petOnly = read('pethub.shop.pet-only', true) !== false;
const cache = new Map();
function profile(p) {
  const key = p.id + '|' + p.name + '|' + p.description;
  if (cache.has(key)) return cache.get(key);
  const text = [p.name, p.description, p.categoryName, p.category].join(' ');
  const food = p.category === 'Makanan';
  const allergens = food ? Object.keys(ALLERGEN_RX).filter(k => ALLERGEN_RX[k].test(text)) : [];
  if (/grain.?free|bebas gandum|tanpa gandum/i.test(text) && allergens.includes('gandum')) allergens.splice(allergens.indexOf('gandum'), 1);
  const w = text.match(/(\d+(?:[.,]\d+)?)\s*(kg|gr|gram|g)\b/i);
  const grams = w ? Math.round(Number(w[1].replace(',', '.')) * (/kg/i.test(w[2]) ? 1000 : 1)) : null;
  const out = {
    species: SPECIES.filter(([, rx]) => rx.test(text)).map(([n]) => n),
    stage: /kitten|puppy|anak/i.test(text) ? 'anak' : /senior/i.test(text) ? 'senior' : /adult|dewasa/i.test(text) ? 'dewasa' : '',
    allergens, food, grams: food ? grams : null, wet: /basah|\bwet\b|pouch|kaleng|\bcan\b/i.test(text),
  };
  cache.set(key, out); return out;
}

// ---------- riwayat per hewan ----------
const LOG = 'pethub.pet-purchases', VIEWS = 'pethub.recent-products';
const purchases = () => (read(LOG, []) || []).filter(x => x && typeof x.itemId === 'string');
const views = () => (read(VIEWS, []) || []).filter(x => typeof x === 'string');
function boughtFor(pet, itemId) { return pet && purchases().some(x => x.petId === pet.id && x.itemId === itemId); }
document.addEventListener('pethub:order-created', e => {
  const pet = Pets()?.active(); if (!pet) return;
  const today = new Date().toISOString().slice(0, 10);
  const add = (e.detail?.items || []).map(i => ({ petId: pet.id, itemId: String(i.itemId), quantity: Number(i.quantity) || 1, date: today }));
  write(LOG, [...add, ...purchases()].slice(0, 60));
});
function trackView(id) { write(VIEWS, [id, ...views().filter(x => x !== id)].slice(0, 12)); }

// ---------- kecocokan ----------
function match(p, pet = Pets()?.active()) {
  const pr = profile(p);
  if (!pet) return { level: 'neutral', pr, warn: [] };
  const warn = pr.allergens.filter(a => pet.allergies.includes(a));
  if (pr.species.length && !pr.species.includes(pet.type)) return { level: 'other', pr, warn };
  if (warn.length) return { level: 'warn', pr, warn };
  const st = Pets().stage(pet);
  if (pr.stage && st && pr.stage !== st) return { level: 'stage', pr, warn };
  if (pr.species.includes(pet.type)) return { level: 'fit', pr, warn };
  return { level: 'neutral', pr, warn };
}
const stageWord = s => ({ anak: 'anak', dewasa: 'dewasa', senior: 'senior' }[s] || '');
function badge(p) {
  const pet = Pets()?.active(); if (!pet) return '';
  const m = match(p, pet);
  const L = Pets().allergenLabel;
  if (m.level === 'warn') return `<span class="pv-fit warn">Mengandung ${esc(m.warn.map(a => L(a).toLowerCase()).join(', '))}</span>`;
  if (m.level === 'other') return `<span class="pv-fit other">Untuk ${esc(m.pr.species.map(s => ARTICLE[s]).join('/'))}</span>`;
  if (m.level === 'stage') return `<span class="pv-fit other">Untuk ${esc(stageWord(m.pr.stage))}</span>`;
  if (boughtFor(pet, p.id)) return `<span class="pv-fit bought">Pernah dibeli</span>`;
  if (m.level === 'fit') return `<span class="pv-fit ok">Cocok untuk ${esc(pet.name)}</span>`;
  return '';
}
function rank(p) { return { fit: 0, neutral: 1, stage: 2, warn: 3, other: 4 }[match(p).level]; }
function filter(list) {
  const pet = Pets()?.active(); if (!pet) return list;
  const out = petOnly ? list.filter(p => match(p, pet).level !== 'other') : list.slice();
  return out.sort((a, b) => rank(a) - rank(b));
}

// ---------- porsi ----------
function portion(p, pet) {
  const pr = profile(p); if (!pet || !pr.food || !pr.grams) return null;
  const perKg = { Kucing: pr.wet ? 45 : 14, Anjing: pr.wet ? 55 : 18 }[pet.type]; if (!perKg) return null;
  const weight = pet.weightKg || (pet.type === 'Kucing' ? 4 : 10);
  const daily = Math.max(5, Math.round(weight * perKg / 5) * 5);
  return { daily, days: Math.max(1, Math.floor(pr.grams / daily)), assumed: !pet.weightKg };
}
const fmtDate = d => new Date(d + 'T12:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });

// ---------- bagian atas marketplace ----------
function needs(pet, ctx, products) {
  const cards = [];
  const lastFood = purchases().filter(x => x.petId === pet.id).map(x => ({ x, p: products.find(p => p.id === x.itemId) })).find(o => o.p && profile(o.p).food);
  const por = lastFood && portion(lastFood.p, pet);
  if (por) {
    const left = por.days * lastFood.x.quantity - Math.floor((Date.now() - new Date(lastFood.x.date + 'T12:00:00')) / 864e5);
    cards.push(left <= 7
      ? ['food', left > 0 ? `Makanan ${pet.name} habis ±${left} hari lagi` : `Makanan ${pet.name} mungkin sudah habis`, esc(lastFood.p.name), `<button data-detail="${esc(lastFood.p.id)}">Beli lagi</button>`, 'urgent']
      : ['food', `Makanan ${pet.name} cukup ±${left} hari`, esc(lastFood.p.name), `<button data-detail="${esc(lastFood.p.id)}">Lihat produk</button>`]);
  } else cards.push(['food', `Makanan untuk ${pet.name}`, `Kami tandai yang cocok dan memberi tahu porsinya.`, `<button data-category="Makanan">Cari makanan</button>`]);
  const rem = (ctx.upcoming || []).find(r => r.petId === pet.id || r.petName === pet.name);
  if (rem) cards.push(['care', `${rem.type} ${fmtDate(rem.date)}`, `Siapkan perlengkapan perawatan ${pet.name}.`, `<button data-category="Perawatan">Lihat perawatan</button>`]);
  else cards.push(['care', `Jadwal perawatan ${pet.name}`, 'Pasang pengingat grooming atau vaksin.', `<button data-new-reminder>Tambah pengingat</button>`]);
  const bd = Pets().daysToBirthday(pet);
  if (bd !== null && bd <= 30) cards.push(['gift', bd === 0 ? `Hari ini ${pet.name} ulang tahun` : `Ulang tahun ${pet.name} ${bd} hari lagi`, 'Pilih hadiah kecil untuknya.', `<button data-category="Mainan">Cari hadiah</button>`, 'gift']);
  else cards.push(['feed', `Berbagi atas nama ${pet.name}`, 'Satu porsi untuk hewan jalanan.', `<button data-route="feed">Buka FeedCare</button>`]);
  return `<div class="pv-needs" aria-label="Kebutuhan ${esc(pet.name)}">${cards.map(([k, t, s, cta, tone]) => `<article class="pv-need ${tone || ''}" data-need="${k}"><div><strong>${esc(t)}</strong><small>${s}</small></div>${cta}</article>`).join('')}</div>`;
}
// Perkiraan isi mangkuk dari pembelian makanan terakhir untuk hewan ini.
function bowlState(pet, products) {
  const lastFood = purchases().filter(x => x.petId === pet.id).map(x => ({ x, p: products.find(p => p.id === x.itemId) })).find(o => o.p && profile(o.p).food);
  const por = lastFood && portion(lastFood.p, pet); if (!por) return null;
  const total = por.days * lastFood.x.quantity;
  const left = Math.max(0, total - Math.floor((Date.now() - new Date(lastFood.x.date + 'T12:00:00')) / 864e5));
  return { left, pct: Math.round(100 * left / total), item: lastFood.p };
}
const BOWL = pct => `<svg viewBox="0 0 120 60" aria-hidden="true"><defs><clipPath id="pv-bowl-in"><path d="M8 14h104l-10 40H18z"/></clipPath></defs><path d="M8 14h104l-10 40H18z" fill="#fff8ea"/><rect clip-path="url(#pv-bowl-in)" x="0" y="${Math.round(54 - 40 * pct / 100)}" width="120" height="60" fill="#d99a5b"/>${pct > 8 ? Array.from({ length: 7 }, (_, i) => `<circle clip-path="url(#pv-bowl-in)" cx="${20 + i * 13}" cy="${Math.round(56 - 40 * pct / 100) + (i % 2) * 3}" r="5" fill="#b9783e"/>`).join('') : ''}<path d="M8 14h104l-10 40H18z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><path d="M4 14h112" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>`;
function petCard(pet, products, cart) {
  const P = Pets(); const list = P.list(); const b = bowlState(pet, products);
  const tone = !b ? 'empty' : b.left <= 3 ? 'low' : b.left <= 7 ? 'mid' : 'ok';
  return `<div class="pv-den-pet">
<div class="pv-pet-switch" role="group" aria-label="Pilih hewan">${list.map(x => `<button data-pet-select="${esc(x.id)}" aria-pressed="${x.id === pet.id}" title="${esc(x.name)}">${P.avatar(x)}<span>${esc(x.name)}</span></button>`).join('')}<button class="pv-pet-add" data-pet-new aria-label="Tambah hewan"><span class="pv-avatar">+</span><span>Tambah</span></button></div>
<div class="pv-den-face">${P.avatar(pet, 'xl')}</div>
<strong class="pv-den-name">${esc(pet.name)}</strong><span class="pv-den-sum">${esc(P.summary(pet))}</span>
<div class="pv-den-bowl ${tone}">${BOWL(b ? b.pct : 0)}<div><small>Mangkuk ${esc(pet.name)}</small><b>${b ? (b.left ? 'cukup ±' + b.left + ' hari' : 'sudah habis') : 'belum tercatat'}</b></div></div>
${cart && cart.qty ? `<button class="pv-den-cart" data-cart>Keranjang ${esc(pet.name)} · ${cart.qty} barang · ${money(cart.total)}</button>` : ''}
<button class="pv-den-edit" data-pet-edit="${esc(pet.id)}">Ubah profil</button></div>`;
}
function petBar(pet) {
  const P = Pets(); const list = P.list();
  return `<div class="pv-pet-bar"><div class="pv-pet-switch" role="group" aria-label="Pilih hewan">${list.map(x => `<button data-pet-select="${esc(x.id)}" aria-pressed="${x.id === pet.id}" title="${esc(x.name)}">${P.avatar(x)}<span>${esc(x.name)}</span></button>`).join('')}<button class="pv-pet-add" data-pet-new aria-label="Tambah hewan"><span class="pv-avatar">+</span><span>Tambah</span></button></div>
<div class="pv-pet-summary"><small>Belanja untuk</small><strong>${esc(pet.name)}</strong><span>${esc(P.summary(pet))}</span></div><button class="secondary pv-pet-edit" data-pet-edit="${esc(pet.id)}">Ubah profil</button></div>`;
}
function top(ctx, products, cart) {
  const P = Pets(); if (!P) return '';
  const pet = P.active();
  if (!pet) return `<section class="pv-shop-top pv-onboard"><div><span class="pv-kicker">Viyo’s Marketplace</span><h1>Kenalkan sahabatmu dulu, yuk.</h1><p>Isi nama, jenis, dan usianya. Toko akan menandai produk yang cocok, menghitung porsi, dan memberi peringatan alergi.</p><div class="pv-onboard-actions"><button class="primary" data-pet-new>Tambah hewan</button><span>Butuh kurang dari 1 menit</span></div></div><img src="assets/hero-illustrated.webp" alt=""></section>`;
  const stage = stageWord(P.stage(pet));
  return `<section class="pv-shop-top pv-den">${petCard(pet, products, cart)}<div class="pv-den-talk"><p class="pv-bubble">Hai, aku <b>${esc(pet.name)}</b>! Ini yang aku butuhkan minggu ini:</p>${needs(pet, ctx, products)}</div>
</section><div class="pv-pet-filter"><button class="pv-toggle" data-pet-only aria-pressed="${petOnly}"><span class="pv-switch" aria-hidden="true"></span>Hanya yang cocok untuk ${esc(pet.name)}</button><span class="pv-pet-tags"><span>${esc(pet.type)}</span>${stage ? `<span>${esc(stage)}</span>` : ''}${pet.allergies.length ? `<span class="warn">tanpa ${esc(pet.allergies.map(a => P.allergenLabel(a).toLowerCase()).join(', '))}</span>` : ''}</span></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-pet-only]'); if (!b) return;
  petOnly = !petOnly; write('pethub.shop.pet-only', petOnly);
  document.dispatchEvent(new CustomEvent('pethub:shop-refresh'));
});

function miniCard(p) { return `<button class="pv-mini" data-detail="${esc(p.id)}"><img src="${esc(p.imageUrl || 'assets/' + p.image)}" alt=""><span>${esc(p.name)}</span><strong>${money(p.price)}</strong></button>`; }
function rails(products) {
  const pet = Pets()?.active(); const out = [];
  if (pet) {
    const again = [...new Set(purchases().filter(x => x.petId === pet.id).map(x => x.itemId))].map(id => products.find(p => p.id === id)).filter(Boolean);
    if (again.length) out.push([`Beli lagi untuk ${pet.name}`, again]);
  }
  const seen = views().map(id => products.find(p => p.id === id)).filter(Boolean);
  if (seen.length) out.push(['Terakhir kamu lihat', seen]);
  return out.map(([t, list]) => `<section class="pv-rail"><h2>${esc(t)}</h2><div class="pv-rail-track">${list.slice(0, 10).map(miniCard).join('')}</div></section>`).join('');
}
const SHELVES = [['Makanan', 'Rak makan', 'food'], ['Mainan', 'Rak main', 'toy'], ['Perawatan', 'Rak mandi dan rawat', 'care'], ['Aksesori', 'Rak tidur dan aksesori', 'acc']];
function shelves(list, card) {
  const pet = Pets()?.active();
  const known = SHELVES.map(([k]) => k);
  const groups = [...SHELVES, ['__', 'Rak lainnya', 'misc']].map(([k, t, tone]) => [k, t, tone, list.filter(p => k === '__' ? !known.includes(p.category) : p.category === k)]).filter(g => g[3].length);
  return `<div class="pv-shelves">${groups.map(([k, t, tone, items]) => `<section class="pv-shelf ${tone}" aria-label="${esc(t)}"><header><h3 class="pv-shelf-sign">${esc(t)}</h3><span>${pet && k === 'Makanan' ? 'Yang aman untuk ' + esc(pet.name) + ' di depan' : items.length + ' produk'}</span>${k !== '__' ? `<button class="text-button" data-category="${esc(k)}">Lihat semua</button>` : ''}</header><div class="pv-shelf-track">${items.map(card).join('')}</div><div class="pv-plank" aria-hidden="true"></div></section>`).join('')}</div>`;
}
function cartSummary(count, total) {
  const pet = Pets()?.active();
  return `<aside class="pv-cart-summary" aria-label="Ringkasan keranjang"><small>${pet ? 'Belanja untuk ' + esc(pet.name) : 'Keranjangmu'}</small><strong>${count ? count + ' barang' : 'Masih kosong'}</strong><span>${count ? money(total) : 'Tambahkan produk yang cocok.'}</span>${count ? '<button class="primary" data-cart>Lihat keranjang</button>' : ''}</aside>`;
}

// ---------- halaman detail produk ----------
function productPage(p, ctx, products) {
  trackView(p.id);
  const P = Pets(); const pet = P?.active(); const m = match(p, pet); const por = portion(p, pet);
  const L = a => P.allergenLabel(a).toLowerCase();
  let petBox = '';
  if (pet) {
    const status = { fit: `Cocok untuk ${pet.name}`, neutral: `Bisa dipakai ${pet.name}`, stage: `Ditujukan untuk hewan ${stageWord(m.pr.stage)}, ${pet.name} ${stageWord(P.stage(pet))}`, warn: `Perhatikan sebelum membeli untuk ${pet.name}`, other: `Produk ini untuk ${m.pr.species.map(s => ARTICLE[s]).join('/')}, bukan ${pet.type.toLowerCase()}` }[m.level];
    petBox = `<section class="pv-for-pet ${m.level}" aria-label="Untuk ${esc(pet.name)}"><div class="pv-for-head">${P.avatar(pet)}<div><small>Untuk ${esc(pet.name)}</small><strong>${esc(status)}</strong></div></div>
${por ? `<dl><div><dt>Porsi harian</dt><dd>±${por.daily} g</dd></div><div><dt>1 kemasan cukup</dt><dd>±${por.days} hari</dd></div></dl><small>${por.assumed ? `Perkiraan memakai berat rata-rata. <button class="text-button" data-pet-edit="${esc(pet.id)}">Isi berat ${esc(pet.name)}</button>` : `Dihitung dari berat ${String(pet.weightKg).replace('.', ',')} kg. Ikuti juga anjuran di kemasan.`}</small>` : ''}
${m.level === 'warn' ? `<p class="pv-allergy-alert" role="alert"><b>Mengandung ${esc(m.warn.map(L).join(', '))}.</b> ${esc(pet.name)} tercatat alergi bahan ini.</p>` : ''}</section>`;
  } else petBox = `<section class="pv-for-pet neutral"><strong>Mau tahu cocok atau tidak?</strong><small>Tambahkan profil hewanmu untuk melihat porsi dan peringatan alergi.</small><button class="secondary" data-pet-new>Tambah hewan</button></section>`;
  const sameCat = products.filter(x => x.id !== p.id && x.category === p.category && x.stock > 0);
  const alt = pet ? sameCat.filter(x => ['fit', 'neutral'].includes(match(x, pet).level)) : sameCat;
  const altTitle = pet ? (m.level === 'warn' ? `Alternatif tanpa ${m.warn.map(L).join(', ')} untuk ${pet.name}` : `Pilihan lain yang cocok untuk ${pet.name}`) : 'Produk serupa';
  const allergenText = m.pr.allergens.length ? m.pr.allergens.map(a => `<span class="${pet?.allergies.includes(a) ? 'warn' : ''}">${esc(P.allergenLabel(a))}</span>`).join('') : '<span>Tidak terdeteksi dari deskripsi</span>';
  return `<article class="pv-product">
<div class="pv-product-media"><img src="${esc(p.imageUrl || 'assets/' + p.image)}" alt="${esc(p.name)}"></div>
<div class="pv-product-info"><span class="pv-kicker">${esc(p.category)}</span><h1>${esc(p.name)}</h1>
<div class="pv-product-meta"><span>${p.stock > 0 ? p.stock + ' tersedia' : 'Stok habis'}</span></div>
<div class="pv-product-price">${money(p.price)}</div>${petBox}
<div class="pv-buy"><div class="qty"><button data-detail-qty="-1" aria-label="Kurangi jumlah">−</button><span id="detail-qty">1</span><button data-detail-qty="1" aria-label="Tambah jumlah">+</button></div><button class="primary" data-detail-add="${esc(p.id)}" ${p.stock > 0 ? '' : 'disabled'}>${pet ? 'Tambah ke keranjang ' + esc(pet.name) : 'Tambah ke keranjang'}</button><button class="pv-fav" data-favorite="${esc(p.id)}" aria-pressed="${ctx.saved}" aria-label="${ctx.saved ? 'Batal menyimpan' : 'Simpan'} produk">♡</button></div>
<small class="pv-pay-note">Bayar dengan QRIS, diverifikasi admin.${pet && profile(p).food ? ` Setelah pesanan dibuat, kami pantau kapan makanan ${esc(pet.name)} perlu dibeli lagi.` : ''}</small></div></article>
<section class="pv-product-more"><div><h2>Deskripsi</h2><p>${esc(p.description || 'Belum ada deskripsi.')}</p></div><div><h2>Bahan yang perlu diperhatikan</h2><div class="pv-allergen-list">${m.pr.food ? allergenText : '<span>Bukan produk makanan</span>'}</div><small>Dibaca otomatis dari nama dan deskripsi, cek juga label kemasan.</small></div></section>
<section class="product-reviews pv-reviews" data-reviews aria-label="Ulasan pembeli"><small>Memuat ulasan…</small></section>
${alt.length ? `<section class="pv-rail"><h2>${esc(altTitle)}</h2><div class="pv-rail-track">${alt.slice(0, 10).map(miniCard).join('')}</div></section>` : ''}`;
}

window.PetaviyoShop = { top, shelves, badge, filter, rails, cartSummary, productPage, match, portion, get petOnly() { return petOnly; } };
})();
