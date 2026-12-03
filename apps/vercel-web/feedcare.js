(() => {
'use strict';
// FeedCare: pilih item makanan -> isi data donatur -> order -> bayar QRIS -> kirim bukti -> diverifikasi admin.
// Backend: catalog/items/feedcare, feedcare/donors, feedcare/orders, feedcare/payments/order/:id.
const ORDERS_KEY = 'pethub.feedcare.orders';
const DONOR_KEY = 'pethub.feedcare.donor';
const PAYMENT_WINDOW_MS = 10 * 60 * 1000;
const STATUS = {
  PENDING: ['Menunggu pembayaran', 'Bayar lewat QRIS lalu kirim bukti sebelum waktu habis.'],
  VERIFYING: ['Menunggu verifikasi', 'Bukti sudah diterima. Tim PetHub sedang memeriksanya.'],
  PAID: ['Pembayaran terverifikasi', 'Terima kasih! Makananmu masuk antrean penyaluran.'],
  REJECTED: ['Bukti ditolak', 'Periksa alasannya lalu kirim ulang bukti sebelum waktu habis.'],
  FAILED: ['Waktu pembayaran habis', 'Pesanan dibatalkan dan stok dikembalikan. Buat pesanan baru bila ingin melanjutkan.'],
};
let controller, pollTimer, tickTimer;

const api = (path, options) => window.PetHubAPI.request(path, options);
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* penyimpanan diblokir */ } };
const myOrders = () => { const list = read(ORDERS_KEY, []); return Array.isArray(list) ? list.filter(o => o && typeof o.id === 'string') : []; };
const rememberOrder = entry => write(ORDERS_KEY, [entry, ...myOrders().filter(o => o.id !== entry.id)].slice(0, 20));
const deadlineOf = p => Date.parse(p.status === 'REJECTED' ? p.updatedAt : p.createdAt) + PAYMENT_WINDOW_MS;
const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

const bowl = n => `<svg viewBox="0 0 260 165" role="img" aria-label="Ilustrasi mangkuk makanan"><ellipse cx="130" cy="151" rx="104" ry="9" fill="#17472c" opacity=".12"/><g stroke="#17472c" stroke-width="4" stroke-linejoin="round"><path d="M28 71h204l-21 68H49z" fill="#f58212"/><ellipse cx="130" cy="71" rx="102" ry="23" fill="#fff1d5"/>${Array.from({ length: Math.min(32, Math.round(n / 2) + 5) }, (_, i) => `<circle cx="${54 + (i * 29) % 154}" cy="${65 - Math.floor(i / 8) * 8 + (i % 3) * 4}" r="8" fill="${i % 2 ? '#b9783e' : '#d99a5b'}"/>`).join('')}<path d="M28 71q102 50 204 0l-21 68H49z" fill="#f58212"/><path d="M130 124s-28-16-28-32a14 14 0 0 1 28-2 14 14 0 0 1 28 2c0 16-28 32-28 32z" fill="#fffdf8"/></g></svg>`;

function render(c) {
  const journey = [['shop', 'Pilih makanan', 'Pilih paket dari stok PetHub.'], ['cart', 'Bayar lewat QRIS', 'Kirim bukti, tim memverifikasi.'], ['pin', 'Lihat kabarnya', 'Ikuti status donasimu di sini.']];
  const faq = [
    ['Bagaimana cara membayar?', 'Setelah pesanan dibuat, pindai QRIS PetHub.id dan bayar sesuai total tagihan. Unggah bukti transfer dalam 10 menit. Pesanan dianggap lunas setelah diverifikasi admin.'],
    ['Apa yang terjadi jika waktu pembayaran habis?', 'Pesanan otomatis dibatalkan dan stok makanan dikembalikan. Kamu bisa membuat pesanan baru kapan saja.'],
    ['Di mana saya melihat status donasi?', 'Di bagian "Donasi saya" di halaman ini. Daftar itu tersimpan di perangkat ini, jadi buka dari browser yang sama.'],
  ];
  return `<div class="feedcare-page">
<section class="fc-editorial" aria-labelledby="fc-editorial-title"><div class="fc-editorial-stage"><span class="fc-editorial-word fc-editorial-feed" aria-hidden="true">Feed</span><figure class="fc-editorial-photo"><img src="assets/feedcare-illustrated.webp" alt="Relawan menyiapkan makanan untuk dua kucing" width="1000" height="1094"><figcaption>Satu mangkuk bisa memulai cerita baru.</figcaption></figure><span class="fc-editorial-word fc-editorial-care" aria-hidden="true">Care</span></div><div class="fc-editorial-message"><span class="sr-only">FeedCare · Berbagi untuk mereka</span><h1 id="fc-editorial-title">Beli makanannya.<br>Bantu berikan.</h1><p>Pilih makanan untuk hewan terlantar, bayar lewat QRIS, lalu ikuti kabarnya di bawah ini.</p></div></section>
<ol class="fc-journey" aria-label="Alur FeedCare">${journey.map(([i, t, d]) => `<li><span class="fc-step-icon">${c.icon(i)}</span><div><strong>${t}</strong><p>${d}</p></div></li>`).join('')}</ol>
<div class="fc-contribute" id="fc-choose">
 <section class="fc-package-panel"><div class="fc-section-title"><div><h2>Satu mangkuk, awal yang baik.</h2><p>Pilih makanan yang ingin kamu bagikan.</p></div><span class="fc-price-chip">Bayar via QRIS</span></div>
  <div class="fc-package-grid" role="group" aria-label="Pilih makanan FeedCare" data-fc-items><p class="fc-loading" role="status">Memuat pilihan makanan…</p></div>
  <div class="fc-package-note">${c.icon('feed')}<p>Pilihan diambil langsung dari stok PetHub. Stok berkurang saat pesanan dibuat dan kembali jika pembayaran tidak selesai dalam 10 menit.</p></div>
 </section>
 <aside class="fc-summary" aria-labelledby="fc-summary-title" data-fc-summary>
  <span class="fc-summary-kicker">Yang ingin kamu bagikan</span><div data-fc-bowl>${bowl(5)}</div>
  <h2 id="fc-summary-title">Mulai dari satu pilihan.</h2><p data-fc-summary-copy>Pilih makanan di samping untuk melanjutkan.</p>
  <div class="fc-total"><span>Total</span><strong data-fc-total>—</strong></div>
  <form class="fc-donor-form" data-fc-donor hidden novalidate>
   <label for="fc-name">Nama</label><input id="fc-name" name="name" required maxlength="100" autocomplete="name">
   <label for="fc-email">Email</label><input id="fc-email" name="email" type="email" required maxlength="254" autocomplete="email">
   <label for="fc-phone">Nomor WhatsApp</label><input id="fc-phone" name="phone" type="tel" required minlength="8" maxlength="20" autocomplete="tel" inputmode="tel" placeholder="08xxxxxxxxxx">
   <button class="fc-primary" type="submit">Buat pesanan${c.icon('arrow')}</button>
   <p class="fc-preview-note">Data dipakai untuk konfirmasi donasi. Pesanan berlaku 10 menit untuk pembayaran.</p>
  </form>
  <p class="fc-save-result" role="alert" data-fc-error hidden></p>
 </aside>
</div>
<section class="fc-payment" id="fc-payment" data-fc-payment hidden aria-live="polite"></section>
<section class="fc-my-plan" id="fc-my-orders"><div class="fc-section-title"><div><h2>Donasi saya</h2><p>Pesanan FeedCare dari perangkat ini.</p></div>${c.icon('orders')}</div><div data-fc-orders></div></section>
<section class="fc-faq"><h2>Sebelum mulai berbagi</h2>${faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</section>
<footer class="fc-page-footer">Setiap makanan berarti harapan.<button class="fc-outline" data-route="home">Kembali ke kota PetHub${c.icon('arrow')}</button></footer>
</div>`;
}

function itemCard(item, c, selected) {
  const on = item.id === selected;
  return `<button type="button" data-fc-item="${c.esc(item.id)}" aria-pressed="${on}" ${item.stock > 0 ? '' : 'disabled'}><span class="fc-package-number fc-item-name">${c.esc(item.name)}</span><strong>${c.money(item.price)}</strong><span class="fc-package-caption">${item.stock > 0 ? 'Stok ' + item.stock : 'Stok habis'}</span><i aria-hidden="true">${on ? '✓' : '+'}</i></button>`;
}

function ordersMarkup(c, statuses) {
  const list = myOrders();
  if (!list.length) return `<div class="fc-plan-empty"><span>Belum ada donasi dari perangkat ini.</span><button class="fc-outline" data-fc-jump="fc-choose">Pilih makanan pertama</button></div>`;
  return list.map(o => {
    const st = statuses[o.id];
    const label = st ? (STATUS[st]?.[0] || st) : 'Memuat status…';
    return `<article class="fc-plan-item"><span class="fc-step-icon">${c.icon('feed')}</span><div><h3>${c.esc(o.itemName)}</h3><p>${c.esc(o.orderNumber)} · ${c.money(o.total)} · <b data-fc-status="${c.esc(o.id)}">${c.esc(label)}</b></p></div><button class="fc-outline" data-fc-open="${c.esc(o.id)}">Lihat pembayaran</button></article>`;
  }).join('');
}

function paymentMarkup(c, order, p) {
  const [title, copy] = STATUS[p.status] || [p.status, ''];
  const open = ['PENDING', 'REJECTED'].includes(p.status);
  const left = deadlineOf(p) - Date.now();
  return `<div class="fc-section-title"><div><h2>Pembayaran ${c.esc(order.orderNumber)}</h2><p>${c.esc(order.itemName)}</p></div><span class="fc-status-chip" data-state="${c.esc(p.status)}">${c.esc(title)}</span></div>
<div class="fc-payment-grid">
 <div class="fc-pay-info">
  <div class="fc-total"><span>Total tagihan</span><strong>${c.money(p.amount)}</strong></div>
  <p>${c.esc(copy)}</p>
  ${p.status === 'REJECTED' && p.rejectionReason ? `<p class="fc-reject-reason"><b>Alasan:</b> ${c.esc(p.rejectionReason)}</p>` : ''}
  ${open ? `<p class="fc-countdown">Sisa waktu <strong data-fc-countdown="${deadlineOf(p)}">${clock(left)}</strong></p>
  <form class="fc-proof-form" data-fc-proof="${c.esc(order.id)}">
   <label for="fc-paid">Nominal yang dibayar (Rp)</label><input id="fc-paid" name="paidAmount" type="number" min="1" step="1" required value="${Math.round(Number(p.amount))}">
   <label for="fc-proof">Bukti pembayaran (JPG, PNG, atau WebP)</label><input id="fc-proof" name="proof" type="file" accept="image/jpeg,image/png,image/webp" required>
   <button class="fc-primary" type="submit">Kirim bukti${c.icon('arrow')}</button>
   <p class="fc-save-result" role="alert" data-fc-proof-error hidden></p>
  </form>` : ''}
  ${p.status === 'VERIFYING' ? '<p class="fc-preview-note">Status diperbarui otomatis setiap 20 detik.</p>' : ''}
  ${p.status === 'FAILED' ? `<button class="fc-outline" data-fc-jump="fc-choose">Buat pesanan baru</button>` : ''}
 </div>
 ${open ? `<figure class="fc-qris"><img src="assets/qris-pethub.id.jpeg" alt="QRIS resmi PetHub.id untuk pembayaran FeedCare" width="480" height="480"><figcaption><ol><li>Buka aplikasi bank atau dompet digital yang mendukung QRIS.</li><li>Pindai QRIS PetHub.id, masukkan nominal persis ${c.money(p.amount)}.</li><li>Simpan bukti transaksi lalu unggah di formulir ini.</li></ol><p><b>Penting:</b> QRIS ini dipakai bersama dan tidak mengonfirmasi pembayaran otomatis. Pesanan baru lunas setelah diverifikasi admin.</p></figcaption></figure>` : ''}
</div>`;
}

// Kompres gambar di browser supaya muat dikirim sebagai data URL (< ~1 MB).
async function compressImage(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Format bukti harus JPG, PNG, atau WebP.');
  if (file.size > 15 * 1024 * 1024) throw new Error('Ukuran file terlalu besar (maks. 15 MB).');
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('Gambar tidak dapat dibaca.'); });
  for (const [side, quality] of [[1600, .82], [1280, .75], [1024, .7], [800, .6]]) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL('image/jpeg', quality);
    if (url.length <= 1_400_000) return url;
  }
  throw new Error('Gambar masih terlalu besar setelah dikompres. Coba tangkapan layar yang lebih kecil.');
}

function mount(root, c, initial) {
  controller?.abort(); clearInterval(pollTimer); clearInterval(tickTimer);
  controller = new AbortController(); const signal = controller.signal;
  const $ = s => root.querySelector(s);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const jump = id => root.querySelector('#' + id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  let items = [], selected = null, active = null; const statuses = {};

  const showError = (el, text) => { el.textContent = text; el.hidden = !text; };
  const paintOrders = () => { $('[data-fc-orders]').innerHTML = ordersMarkup(c, statuses); };
  const paintItems = () => {
    const box = $('[data-fc-items]');
    box.innerHTML = items.length ? items.map(i => itemCard(i, c, selected)).join('')
      : '<p class="fc-loading">Belum ada makanan FeedCare yang tersedia. Coba lagi nanti.</p>';
  };
  const choose = id => {
    const item = items.find(i => i.id === id); if (!item) return;
    selected = id; c.setPackage(id); paintItems();
    $('[data-fc-bowl]').innerHTML = bowl(Math.min(60, Math.round(Number(item.price) / 5000)));
    $('#fc-summary-title').textContent = item.name;
    $('[data-fc-summary-copy]').textContent = item.description || 'Makanan untuk hewan terlantar.';
    $('[data-fc-total]').textContent = c.money(item.price);
    const form = $('[data-fc-donor]'); form.hidden = false;
    const donor = read(DONOR_KEY, {});
    for (const k of ['name', 'email', 'phone']) { const input = form.elements.namedItem(k); if (!input.value && donor[k]) input.value = donor[k]; }
    showError($('[data-fc-error]'), '');
  };

  const refreshStatuses = async () => {
    await Promise.all(myOrders().map(async o => {
      try { statuses[o.id] = (await api('feedcare/payments/order/' + encodeURIComponent(o.id))).status; } catch { /* abaikan */ }
    }));
    if (!signal.aborted) paintOrders();
  };

  const openPayment = async order => {
    active = order; clearInterval(pollTimer);
    const box = $('[data-fc-payment]'); box.hidden = false;
    try {
      const p = await api('feedcare/payments/order/' + encodeURIComponent(order.id));
      if (signal.aborted || active?.id !== order.id) return;
      statuses[order.id] = p.status; paintOrders();
      box.innerHTML = paymentMarkup(c, order, p);
      if (p.status === 'VERIFYING') pollTimer = setInterval(() => !signal.aborted && active?.id === order.id && openPayment(order), 20000);
    } catch (e) { box.innerHTML = `<p class="fc-save-result" role="alert">${c.esc(e.message)}</p>`; }
  };

  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.fcJump) { jump(b.dataset.fcJump); return; }
    if (b.dataset.fcItem) { choose(b.dataset.fcItem); return; }
    if (b.dataset.fcOpen) { const o = myOrders().find(x => x.id === b.dataset.fcOpen); if (o) { openPayment(o).then(() => jump('fc-payment')); } }
  }, { signal });

  root.addEventListener('submit', async e => {
    const form = e.target;
    if (form.matches('[data-fc-donor]')) {
      e.preventDefault(); const err = $('[data-fc-error]'); showError(err, '');
      if (!form.reportValidity()) return;
      const item = items.find(i => i.id === selected); if (!item) return;
      const f = form.elements; const donor = { name: f.namedItem('name').value.trim(), email: f.namedItem('email').value.trim(), phone: f.namedItem('phone').value.replace(/[\s-]/g, '') };
      const btn = form.querySelector('button'); btn.disabled = true;
      try {
        await api('feedcare/donors', { method: 'POST', body: donor });
        write(DONOR_KEY, donor);
        const order = await api('feedcare/orders', { method: 'POST', body: { phone: donor.phone, itemId: item.id } });
        const entry = { id: order.id, orderNumber: order.orderNumber, itemName: item.name, total: order.totalAmount, createdAt: order.createdAt };
        rememberOrder(entry); item.stock = Math.max(0, item.stock - 1); paintItems();
        await openPayment(entry); jump('fc-payment');
      } catch (error) {
        showError(err, error.status === 409 && /telepon/i.test(error.message) ? error.message + ' Gunakan nama dan email yang sama seperti donasi sebelumnya.' : error.message);
      } finally { btn.disabled = false; }
      return;
    }
    if (form.matches('[data-fc-proof]')) {
      e.preventDefault(); const err = form.querySelector('[data-fc-proof-error]'); showError(err, '');
      if (!form.reportValidity()) return;
      const btn = form.querySelector('button'); btn.disabled = true;
      try {
        const proofUrl = await compressImage(form.elements.namedItem('proof').files[0]);
        await api('feedcare/payments/order/' + encodeURIComponent(form.dataset.fcProof) + '/proof', { method: 'PATCH', body: { paidAmount: Number(form.elements.namedItem('paidAmount').value), proofUrl } });
        await openPayment(active);
      } catch (error) { showError(err, error.message); btn.disabled = false; }
    }
  }, { signal });

  tickTimer = setInterval(() => {
    const el = root.querySelector('[data-fc-countdown]'); if (!el) return;
    const left = Number(el.dataset.fcCountdown) - Date.now(); el.textContent = clock(left);
    if (left <= 0 && active) { el.removeAttribute('data-fc-countdown'); setTimeout(() => !signal.aborted && openPayment(active), 20000); }
  }, 1000);
  signal.addEventListener('abort', () => { clearInterval(pollTimer); clearInterval(tickTimer); });

  paintOrders(); refreshStatuses();
  api('catalog/items/feedcare').then(list => {
    if (signal.aborted) return;
    items = (Array.isArray(list) ? list : []).filter(i => i.isActive !== false);
    paintItems();
    const remembered = typeof initial === 'string' ? initial : null;
    if (remembered && items.some(i => i.id === remembered)) choose(remembered);
  }).catch(error => {
    if (signal.aborted) return;
    $('[data-fc-items]').innerHTML = `<p class="fc-loading" role="alert">Pilihan makanan belum dapat dimuat. ${c.esc(error.message)}</p>`;
  });
}

window.PetHubFeedCare = { render, mount, unmount: () => controller?.abort() };
})();
