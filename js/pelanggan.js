/* =====================================================================
 * pelanggan.js — Halaman pelanggan v1.1
 * Onboarding (Studio: slide geser, bingkai, latar), Admin/Staff di kanan atas,
 * Login/Daftar pelanggan (persetujuan admin), Belanja tanpa login,
 * Checkout dengan ongkir sesuai jarak + biaya penanganan unik per platform,
 * Bayar & unggah bukti, Lacak, Akun pelanggan, Panduan pelanggan, CS AI.
 * ===================================================================== */
aksiBaca('publik.lacak publik.ongkir publik.pg pelanggan.saya retur.cek retur.list nota.info plus.get cs.pengetahuan cs.log pg.info ai.list ai.katalog ai.model');

/* ---------------- sesi pelanggan (terpisah dari sesi staf) ---------------- */
var Akun = {
  d: bacaLokal('tk_pelanggan', null),
  aktif: function () { return !!(this.d && this.d.token && this.d.x > Date.now()); },
  me: function () { return this.aktif() ? this.d.me : null; },
  simpan: function (token, me) { this.d = { token: token, me: me, x: Date.now() + 12 * 36e5 }; simpanLokal('tk_pelanggan', this.d); },
  keluar: function () { this.d = null; try { localStorage.removeItem('tk_pelanggan'); } catch (e) { } },
  panggil: function (aksi, payload, o) {
    var self = this; o = Object.assign({}, o || {});
    if (this.aktif()) { o.token = this.d.token; o.saatTokenBaru = function (t) { if (self.d) { self.d.token = t; self.d.x = Date.now() + 12 * 36e5; simpanLokal('tk_pelanggan', self.d); } }; }
    return API.panggil(aksi, payload, o).catch(function (e) { if (e.code === 'AUTH_REQUIRED' && self.aktif()) { self.keluar(); Toast.tampil('Sesi pelanggan berakhir. Silakan masuk lagi.', 'galat'); location.hash = '#/pelanggan'; } throw e; });
  }
};
var PesananSaya = {                                                   // pesanan tamu diingat di perangkat ini (untuk bayar & lacak)
  semua: function () { return bacaLokal('tk_pesanan_saya', []); },
  tambah: function (no, hp) { var a = this.semua().filter(function (x) { return x.no !== no; }); a.unshift({ no: no, hp: hp, t: Date.now() }); simpanLokal('tk_pesanan_saya', a.slice(0, 20)); },
  hp: function (no) { var x = this.semua().filter(function (y) { return y.no === no; })[0]; return x ? x.hp : ((Akun.me() || {}).no_hp || (bacaLokal('tk_pembeli', {}) || {}).no_hp || ''); }
};

/* ---------------- katalog: tampil instan dari salinan terakhir di perangkat ---------------- */
function katalogCepat() {
  var k = Data.kunci('publik.katalog', {});
  if (!Data.c[k]) { var s = bacaLokal('tk_katalog', null); if (s && s.d && Date.now() - s.t < 864e5) Data.c[k] = { d: s.d, t: 0, h: hashData(s.d), basi: true }; }
  return Q('publik.katalog', {}, { ttl: 60000 }).then(function (d) { if (d && d.aktif !== undefined) simpanLokal('tk_katalog', { t: Date.now(), d: d }); return d; });
}
function plusDari(k) { return (k && k.plus) || { onboarding: {}, panduan: { aktif: 0 }, metode: [], ongkir: { aktif: 0, ambil: 1 }, akun: { aktif: 1 }, cs: { aktif: 0 } }; }
function warnaTerang(hex) { var m = String(hex || '').match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i); if (!m) return false; return (parseInt(m[1], 16) * 299 + parseInt(m[2], 16) * 587 + parseInt(m[3], 16) * 114) / 1000 > 160; }

/* ---------------- ilustrasi (SVG buatan sendiri; admin bisa mengganti dengan foto) ---------------- */
var GambarPL = {
  logo: function () { return '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M30 58C14 52 8 36 16 20 24 8 40 6 52 6c-2 14-4 30-14 42-2 3-5 7-8 10Z" fill="#43A047"/><path d="M30 58c1-14 6-30 20-48" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M28 58C20 50 8 46 4 34c10-2 20 2 26 10 2 4 0 10-2 14Z" fill="#2E7D32"/></svg>'; },
  daun: function (c) { return '<svg viewBox="0 0 40 40" class="pl-daun" aria-hidden="true"><path d="M19 36C7 30 5 18 12 8c6 1 14 5 14 16 0 6-3 10-7 12Z" fill="' + (c || '#2E8B3A') + '"/><path d="M21 36c8-5 15-12 15-24-8-1-15 5-16 14" fill="' + (c ? c : '#5DB34A') + '" opacity=".85"/></svg>'; },
  orang: function (tambah) { return '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="28" cy="20" r="12" fill="currentColor"/><path d="M6 56c0-13 10-22 22-22s22 9 22 22c0 2-1 3-3 3H9c-2 0-3-1-3-3Z" fill="currentColor"/>' + (tambah ? '<path d="M50 26v18M41 35h18" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>' : '') + '</svg>'; },
  troli: function () { return '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M4 8h9l7 32h30l7-22H17" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M19 20h36l-6 18H23Z" fill="currentColor" opacity=".9"/><circle cx="25" cy="52" r="5.5" fill="currentColor"/><circle cx="46" cy="52" r="5.5" fill="currentColor"/></svg>'; },
  adegan: function (jenis) {
    var langit = '<defs><linearGradient id="lg-l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9ED3F2"/><stop offset=".55" stop-color="#E6F4F8"/><stop offset="1" stop-color="#FFF5D6"/></linearGradient><radialGradient id="lg-m" cx=".7" cy=".42" r=".35"><stop offset="0" stop-color="#FFFBEA"/><stop offset=".35" stop-color="#FFF1BF" stop-opacity=".9"/><stop offset="1" stop-color="#FFF1BF" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="lg-s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A7D65A"/><stop offset="1" stop-color="#3F8F2A"/></linearGradient><linearGradient id="lg-k" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".45" stop-color="#fff" stop-opacity=".55"/><stop offset=".75" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
      '<radialGradient id="lg-semprot" cx="0" cy=".5" r="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="800" height="400" fill="url(#lg-l)"/><rect width="800" height="400" fill="url(#lg-m)"/>' +
      '<g fill="#fff" opacity=".8"><ellipse cx="150" cy="70" rx="70" ry="16"/><ellipse cx="200" cy="58" rx="46" ry="18"/><ellipse cx="470" cy="48" rx="60" ry="13"/><ellipse cx="660" cy="86" rx="54" ry="12"/></g>' +
      '<path d="M0 205 C60 170 110 192 160 176 C220 156 260 190 330 172 C400 154 440 186 520 168 C600 150 650 182 720 164 C760 156 790 170 800 168 V220 H0Z" fill="#5E8F4B" opacity=".75"/>' +
      '<g fill="#3F7A35"><circle cx="560" cy="176" r="20"/><circle cx="584" cy="168" r="26"/><circle cx="612" cy="178" r="18"/><circle cx="700" cy="170" r="24"/><circle cx="724" cy="178" r="16"/><circle cx="90" cy="184" r="16"/><rect x="580" y="182" width="6" height="26" fill="#4E5B2F"/><rect x="698" y="182" width="6" height="22" fill="#4E5B2F"/></g>' +
      '<path d="M0 214 H800 V400 H0Z" fill="url(#lg-s)"/>';
    var baris = ''; for (var i = -12; i <= 24; i++) { var x = 400 + i * 60; baris += '<path d="M' + (400 + i * 9) + ' 214 L' + x + ' 400" stroke="' + (i % 2 ? '#7DBB3C' : '#5E9F2E') + '" stroke-width="' + (i % 2 ? 7 : 4) + '" opacity=".55"/>'; }
    var rumput = ''; for (var j = 0; j < 46; j++) { var gx = j * 18 + (j % 3) * 4, gh = 26 + (j * 7) % 22; rumput += '<path d="M' + gx + ' 400 q' + (4 + j % 5) + ' -' + gh / 2 + ' ' + (j % 2 ? 10 : -6) + ' -' + gh + '" stroke="#3B8A22" stroke-width="3" fill="none" stroke-linecap="round"/>'; }
    var petani = '<g transform="translate(600 196)"><path d="M14 196 l-6 -70 h40 l-6 70" fill="#4A5A6B"/><path d="M2 58 q24 -10 48 0 l6 74 h-60Z" fill="#2F5D8C"/><rect x="40" y="56" width="40" height="72" rx="10" fill="#EEF2EC" stroke="#B9C6B5" stroke-width="3"/><rect x="46" y="66" width="28" height="8" rx="3" fill="#C9D7C4"/>' +
      '<path d="M8 86 q-30 18 -52 40" stroke="#2F5D8C" stroke-width="14" stroke-linecap="round" fill="none"/><path d="M-44 126 l-70 30" stroke="#5C6B57" stroke-width="5" stroke-linecap="round"/><path d="M-114 156 l-120 -6 l0 70 Z" fill="url(#lg-semprot)" opacity=".8"/>' +
      '<circle cx="26" cy="40" r="15" fill="#8C5A3C"/><path d="M-18 34 L26 2 L70 34 Q26 44 -18 34Z" fill="#E7C77A" stroke="#C9A24F" stroke-width="2"/></g>';
    var daunBesar = '<path d="M800 0 C740 20 700 70 712 140 C760 120 800 70 800 0Z" fill="#2E7D32" opacity=".9"/><path d="M800 40 C770 60 750 100 760 150 C790 130 800 100 800 40Z" fill="#43A047" opacity=".9"/>';
    var isi = '';
    if (jenis === 'benih') {
      isi = '<path d="M0 300 Q200 250 400 290 T800 280 V400 H0Z" fill="#6B4B2E"/><path d="M0 320 Q200 280 400 312 T800 305 V400 H0Z" fill="#8A6239"/>';
      for (var b = 0; b < 9; b++) { var bx = 360 + b * 48, by = 300 - (b % 3) * 6; isi += '<path d="M' + bx + ' ' + by + ' q2 -40 0 -70" stroke="#3E8E2C" stroke-width="5" fill="none"/><path d="M' + bx + ' ' + (by - 50) + ' q-30 -16 -36 -40 q28 4 36 32Z" fill="#62B33F"/><path d="M' + bx + ' ' + (by - 62) + ' q30 -18 38 -44 q-30 6 -38 36Z" fill="#7CC84C"/>'; }
      return '<svg viewBox="0 0 800 400" preserveAspectRatio="xMidYMid slice" class="pl-adegan" aria-hidden="true">' + langit + baris + isi + daunBesar + '</svg>';
    }
    if (jenis === 'pupuk') {
      var karung = function (x, y, w, warna, teks) { return '<g transform="translate(' + x + ' ' + y + ')"><path d="M8 0 h' + (w - 16) + ' q10 4 8 14 l6 ' + (w * 1.1) + ' q-' + (w / 2 + 4) + ' 14 -' + (w + 12) + ' 0 l6 -' + (w * 1.1) + ' q-2 -10 8 -14Z" fill="' + warna + '" stroke="rgba(0,0,0,.12)" stroke-width="2"/><rect x="' + (w * 0.18) + '" y="' + (w * 0.32) + '" width="' + (w * 0.64) + '" height="' + (w * 0.46) + '" rx="6" fill="#fff" opacity=".92"/><text x="' + w / 2 + '" y="' + (w * 0.6) + '" font-family="Plus Jakarta Sans,sans-serif" font-weight="800" font-size="' + (w * 0.14) + '" fill="#1F5E2B" text-anchor="middle">' + teks + '</text></g>'; };
      isi = karung(470, 210, 120, '#F4F6F1', 'PUPUK') + karung(590, 222, 112, '#E9D9A6', 'BENIH') + karung(530, 250, 130, '#EEF3F9', 'NPK');
      return '<svg viewBox="0 0 800 400" preserveAspectRatio="xMidYMid slice" class="pl-adegan" aria-hidden="true">' + langit + baris + rumput + isi + daunBesar + '</svg>';
    }
    return '<svg viewBox="0 0 800 400" preserveAspectRatio="xMidYMid slice" class="pl-adegan" aria-hidden="true">' + langit + baris + rumput + petani + daunBesar + '</svg>';
  },
  ombak: function (warna) { return '<svg class="pl-ombak" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 26 C80 44 150 2 230 18 C300 32 350 30 400 12 V40 H0Z" fill="' + (warna || '#fff') + '"/><path d="M0 34 C90 46 170 20 250 30 C320 38 360 34 400 26" stroke="#7CC84C" stroke-width="3" fill="none" opacity=".75"/></svg>'; },
  metode: function (m) {
    if (m.logo) return '<span class="pl-logo-m"><img src="' + h(m.logo) + '" alt="' + h(m.nama) + '" referrerpolicy="no-referrer" loading="lazy"></span>';
    var gaya = { qris: ['#111827', 'qr'], transfer: ['#1D4ED8', 'bank'], ewallet: ['#0E7490', 'dompet'], tunai: ['#15803D', 'uang'], gateway: ['#6D28D9', 'kartu'] }[m.jenis] || ['#475569', 'dompet'];
    return '<span class="pl-logo-m" style="background:' + gaya[0] + '">' + ikon(gaya[1], 'ik-s') + '<b>' + h(String(m.nama || '').replace(/[^A-Za-z0-9 ]/g, '').split(' ')[0].slice(0, 9)) + '</b></span>';
  }
};

/* ---------------- onboarding (dipakai halaman & pratinjau Studio) ---------------- */
var Onboarding = {
  slideHtml: function (s, k, i, o) {
    var t = k.toko || {}, pm = {}; (k.produk || []).forEach(function (p) { pm[p.id] = p; });
    var bg = '', judul = s.judul_besar || String(t.nama_toko || 'Toko Tani').toUpperCase(), sub = s.sub, ekstra = '', p = s.jenis === 'produk' ? pm[s.produk] : null;
    if (s.jenis === 'gambar' && (s.gambar_url || s.gambar)) bg = '<img class="pl-foto ' + (o.ukuran_gambar === 'pas' ? 'pas' : '') + '" src="' + h(s.gambar_url || fotoPL(s.gambar)) + '" alt="" referrerpolicy="no-referrer"' + (i ? ' loading="lazy"' : '') + '>';
    else if (p) {
      var d = Hitung.keranjang([{ kode_produk: p.id, satuan: (p.satuan[0] || {}).nama_satuan, qty: 1 }], pm, k.diskon || [], { tanggal: k.tanggal }).baris[0] || {};
      bg = GambarPL.adegan('benih') + '<div class="pl-produk-slide">' + Gambar.produk(p) + '</div>';
      if (!s.judul_besar) judul = p.nama.length > 22 ? p.nama.split(' ').slice(0, 3).join(' ') : p.nama;
      ekstra = '<span class="pl-harga-slide">' + (d.diskon_auto ? '<s>' + rp(d.bruto) + '</s>' : '') + rp(d.subtotal || (p.satuan[0] || {}).harga_eceran) + ' <small>/ ' + h((p.satuan[0] || {}).nama_satuan || '') + '</small></span>';
    } else bg = GambarPL.adegan(s.ilustrasi || 'sawah');
    var href = { katalog: '#/katalog', daftar: '#/daftar', masuk: '#/pelanggan', lacak: '#/lacak', produk: '#/katalog' }[s.tautan] || '#/katalog';
    return '<div class="pl-slide ' + (s.teks === 'terang' ? 'terang' : '') + '" role="group" aria-roledescription="slide" aria-label="' + (i + 1) + '">' + bg + '<div class="pl-tirai"></div><div class="pl-teks">' +
      (s.judul_kecil ? '<span class="pl-kecil">' + h(s.judul_kecil) + '</span>' : '') + '<h1' + (judul.length > 13 ? ' class="panjang"' : '') + '>' + h(judul) + '</h1>' + (sub ? '<p>' + h(sub) + '</p>' : '') + ekstra +
      (s.tombol ? '<a class="pl-cta" href="' + href + '">' + h(s.tombol) + ikon('panahKanan', 'ik-s') + '</a>' : '') + '</div></div>';
  },
  html: function (k, o, opsi) {
    opsi = opsi || {}; o = o || {};
    var t = k.toko || {}, pl = plusDari(k), lat = o.latar || {}, kartu = o.kartu || { login: 1, daftar: 1, tamu: 1 }, akunAktif = pl.akun && Number(pl.akun.aktif);
    var slides = (o.slides || []).filter(function (s) { return Number(s.aktif); }); if (!slides.length) slides = [{ jenis: 'ilustrasi', ilustrasi: 'sawah', judul_kecil: 'Selamat Datang di', sub: '', tombol: 'Belanja Sekarang', tautan: 'katalog' }];
    var latar = lat.jenis === 'gradien' ? 'linear-gradient(180deg,' + lat.warna + ',' + lat.warna2 + ')' : lat.jenis === 'gambar' && (lat.gambar_url || lat.gambar) ? 'linear-gradient(rgba(255,255,255,.82),rgba(255,255,255,.9)),url("' + (lat.gambar_url || fotoPL(lat.gambar)) + '") center/cover' : (lat.warna || '#fff');
    var tombol = o.warna_tombol || '#17803A', me = Akun.me();
    var promo = this.promoHtml(k, o);
    return '<div class="pl-hal' + (opsi.pratinjau ? ' pratinjau' : '') + '" style="--pl-tombol:' + h(tombol) + ';--pl-tombol-teks:' + (warnaTerang(tombol) ? '#1A1A1A' : '#fff') + ';background:' + latar + '">' +
      '<header class="pl-kepala"><a class="pl-merek" href="#/masuk"><span class="pl-logo">' + (t.logo_url ? '<img src="' + h(t.logo_url) + '" alt="" referrerpolicy="no-referrer">' : GambarPL.logo()) + '</span><span class="pl-nama"><b' + (String(t.nama_toko || '').length > 16 ? ' class="panjang"' : '') + '>' + h(String(t.nama_toko || 'Toko Tani').toUpperCase()) + '</b><small>' + h(o.tagline || 'Sahabat Petani Indonesia') + '</small></span></a>' +
      '<a class="pl-staf" href="#/staf">' + ikon('perisai', 'ik-s') + '<span>Admin / Staff</span></a></header>' +
      '<section class="pl-hero bingkai-' + h(o.bingkai || 'gelombang') + '" style="--rasio:' + String(o.rasio || '2:1').replace(':', '/') + '" aria-label="Promosi"><div class="pl-track">' + slides.map(function (s, i) { return Onboarding.slideHtml(s, k, i, o); }).join('') + '</div>' +
      (slides.length > 1 ? '<div class="pl-titik">' + slides.map(function (s, i) { return '<button class="' + (i ? '' : 'aktif') + '" data-ke="' + i + '" aria-label="Slide ' + (i + 1) + '"></button>'; }).join('') + '</div>' : '') + (o.bingkai === 'gelombang' || !o.bingkai ? GambarPL.ombak(lat.jenis === 'warna' ? lat.warna : '#fff') : '') + '</section>' +
      '<section class="pl-mulai"><h2>' + GambarPL.daun() + '<span>' + h(o.judul_bagian || 'Mulai Belanja Sekarang') + '</span>' + GambarPL.daun() + '</h2><p>' + h(o.sub_bagian || 'Pilih cara berbelanja sesuai kebutuhan Anda.') + '</p><div class="pl-kartu-grid">' +
      (me ? '<a class="pl-kartu biru" href="#/akun"><span class="pl-ik">' + GambarPL.orang() + '</span><span class="pl-k-teks"><b>Halo, ' + h(me.nama.split(' ')[0]) + '</b><span>Anda masuk sebagai pelanggan. Lihat pesanan & profil Anda.</span></span><span class="pl-tbl biru">AKUN SAYA</span></a>'
        : (akunAktif && Number(kartu.login) ? '<a class="pl-kartu biru" href="#/pelanggan"><span class="pl-ik">' + GambarPL.orang() + '</span><span class="pl-k-teks"><b>Login Pelanggan</b><span>Sudah memiliki akun? Masuk untuk menikmati pengalaman belanja yang lebih mudah.</span></span><span class="pl-tbl biru">LOGIN</span></a>' : '') +
          (akunAktif && Number(kartu.daftar) ? '<a class="pl-kartu hijau" href="#/daftar"><span class="pl-ik">' + GambarPL.orang(true) + '</span><span class="pl-k-teks"><b>Daftar Pelanggan</b><span>Daftar di sini jika belum punya akun pelanggan. Gratis!</span></span><span class="pl-tbl hijau">DAFTAR</span></a>' : '')) +
      (Number(kartu.tamu) || !akunAktif ? '<a class="pl-kartu oranye" href="#/katalog"><span class="pl-ik goyang">' + GambarPL.troli() + '</span><span class="pl-k-teks"><b>Belanja Tanpa Login</b><span>Tidak ingin membuat akun? Langsung pilih produk pertanian.</span></span><span class="pl-tbl oranye">MULAI BELANJA' + ikon('panahKanan', 'ik-xs') + '</span></a>' : '') +
      '</div></section>' + promo +
      '<footer class="pl-kaki"><div class="pl-kaki-baris">' + GambarPL.daun('#2E8B3A') + '<b>' + h(String(t.nama_toko || '').toUpperCase()) + '</b><span>· ' + h(o.kaki || 'Solusi Pertanian Terbaik') + '</span></div>' +
      '<div class="pl-kaki-link"><a href="#/lacak">' + ikon('truk', 'ik-xs') + 'Lacak pesanan</a>' + (pl.panduan && Number(pl.panduan.aktif) ? '<button type="button" data-panduan>' + ikon('buku', 'ik-xs') + 'Panduan belanja</button>' : '') + (t.wa_toko ? '<a target="_blank" rel="noopener" href="https://wa.me/' + h(String(t.wa_toko).replace(/^0/, '62')) + '">' + ikon('whatsapp', 'ik-xs') + 'WhatsApp toko</a>' : '') + '</div>' +
      '<small>' + h(t.alamat || '') + (pl.jam_buka ? ' · ' + h(pl.jam_buka) : '') + '</small><div class="pl-kaki-hias">' + GambarPL.daun('#3E9B3A') + GambarPL.daun('#62B33F') + '</div></footer></div>';
  },
  promoHtml: function (k, o) {
    var pr = o.promo || {}; if (!Number(pr.aktif) || !k.produk || !k.produk.length) return '';
    var pm = {}; k.produk.forEach(function (p) { pm[p.id] = p; });
    var info = function (p) { var s0 = p.satuan[0] || {}, d = Hitung.keranjang([{ kode_produk: p.id, satuan: s0.nama_satuan, qty: 1 }], pm, k.diskon || [], { tanggal: k.tanggal }).baris[0] || {}; return { s: s0, d: d }; };
    var daftar = pr.sumber === 'pilih' && (pr.produk || []).length ? pr.produk.map(function (id) { return pm[id]; }).filter(Boolean)
      : k.produk.filter(function (p) { return p.tersedia; }).map(function (p) { return { p: p, i: info(p) }; }).sort(function (a, b) { return (b.i.d.diskon_auto || 0) - (a.i.d.diskon_auto || 0); }).slice(0, 10).map(function (x) { return x.p; });
    if (!daftar.length) return '';
    var lb = pr.label || {}, warnaLb = { Promo: 'merah', Terlaris: 'hijau', Pilihan: 'biru', Baru: 'oranye' };
    return '<section class="pl-promo"><div class="pl-promo-kepala"><h2>' + ikon('megafon') + h(pr.judul || 'Promo Spesial') + '</h2><a href="#/katalog">Lihat Semua' + ikon('kanan', 'ik-xs') + '</a></div><div class="pl-geser-wadah"><div class="pl-geser no-scroll">' + daftar.map(function (p) {
      var x = info(p), lab = lb[p.id] || p.label || (x.d.diskon_auto ? 'Promo' : '');
      return '<div class="pl-pkartu" data-pp="' + h(p.id) + '"><div class="pl-pfoto">' + (lab ? '<span class="pl-lencana ' + (warnaLb[lab] || 'hijau') + '">' + h(lab) + '</span>' : '') + Gambar.produk(p) + '</div><b class="pl-pnama">' + h(p.nama) + '</b><div class="pl-pbawah"><span><span class="pl-pharga">' + rp(x.d.subtotal || x.s.harga_eceran) + '</span>' + (x.d.diskon_auto ? '<s>' + rp(x.d.bruto) + '</s>' : '<small>/' + h(x.s.nama_satuan || '') + '</small>') + '</span><button type="button" class="pl-pkeranjang" data-pk="' + h(p.id) + '" aria-label="Masukkan ' + h(p.nama) + ' ke keranjang"' + (p.tersedia ? '' : ' disabled') + '>' + ikon('keranjang', 'ik-s') + '</button></div></div>';
    }).join('') + '</div><button type="button" class="pl-geser-kanan" data-geser aria-label="Geser promo">' + ikon('kanan') + '</button></div></section>';
  },
  /* slideshow geser ke samping: otomatis, titik, sapuan jari */
  pasang: function (root, o, basi) {
    var hero = root.querySelector('.pl-hero'), track = root.querySelector('.pl-track'); if (!hero || !track) return;
    var n = track.children.length, i = 0, t = null, dur = Math.max(2, Number(o.durasi) || 5) * 1000, x0 = null;
    var ke = function (j) { i = (j + n) % n; track.style.transform = 'translateX(' + (-100 * i) + '%)'; $$('.pl-titik button', hero).forEach(function (b, k) { b.classList.toggle('aktif', k === i); }); };
    var mulai = function () { clearInterval(t); if (n > 1 && Number(o.otomatis) !== 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches) t = setInterval(function () { if (basi && basi()) return clearInterval(t); if (!document.body.contains(track)) return clearInterval(t); ke(i + 1); }, dur); };
    hero.addEventListener('click', function (e) { var b = e.target.closest('[data-ke]'); if (b) { ke(+b.getAttribute('data-ke')); mulai(); } });
    hero.addEventListener('pointerdown', function (e) { x0 = e.clientX; }, { passive: true });
    hero.addEventListener('pointerup', function (e) { if (x0 === null) return; var dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) { ke(i + (dx < 0 ? 1 : -1)); mulai(); } });
    hero.addEventListener('mouseenter', function () { clearInterval(t); }); hero.addEventListener('mouseleave', mulai);
    var g = root.querySelector('[data-geser]'); if (g) g.addEventListener('click', function () { var w = root.querySelector('.pl-geser'); w.scrollBy({ left: w.clientWidth * 0.8, behavior: 'smooth' }); });
    mulai(); return { ke: ke, henti: function () { clearInterval(t); } };
  }
};
function fotoPL(v) { v = String(v || ''); if (!v) return ''; if (/^https?:|^data:/.test(v)) return v; var m = v.match(/[-\w]{25,}/); return m ? 'https://drive.google.com/thumbnail?id=' + m[0] + '&sz=w1600' : v; }

/* ---------------- Panduan pelanggan baru ---------------- */
var Panduan = {
  buka: function (pd) {
    if (!pd || !Number(pd.aktif) || !(pd.langkah || []).length) return;
    var i = 0, L = pd.langkah;
    var isi = function () { var l = L[i]; return '<div class="pl-panduan"><div class="pl-pd-ikon">' + ikon(l.ikon || 'info', 'ik-l') + '</div><span class="pl-pd-ke">Langkah ' + (i + 1) + ' dari ' + L.length + '</span><h3>' + h(l.judul) + '</h3><p>' + h(l.isi) + '</p><div class="pl-pd-titik">' + L.map(function (x, k) { return '<i class="' + (k === i ? 'aktif' : '') + '"></i>'; }).join('') + '</div></div>'; };
    Lembar.buka({ judul: pd.judul || 'Panduan Belanja', isi: isi(), kaki: '<button class="tbl tbl-garis" data-pd="-1">Sebelumnya</button><button class="tbl tbl-primer" data-pd="1">Lanjut</button>',
      onBuka: function (el, api) {
        var gambar = function () { el.querySelector('.lembar-isi').innerHTML = isi(); el.querySelector('[data-pd="-1"]').disabled = i === 0; el.querySelector('[data-pd="1"]').textContent = i === L.length - 1 ? 'Mulai belanja' : 'Lanjut'; };
        gambar(); el.addEventListener('click', function (e) { var b = e.target.closest('[data-pd]'); if (!b) return; var d = +b.getAttribute('data-pd'); if (d > 0 && i === L.length - 1) { api.tutup(); return; } i = Math.min(L.length - 1, Math.max(0, i + d)); gambar(); });
      }, onTutup: function () { simpanLokal('tk_panduan_lihat', 1); } });
  },
  otomatis: function (pd) { if (pd && Number(pd.aktif) && Number(pd.otomatis) && !bacaLokal('tk_panduan_lihat', 0)) setTimeout(function () { if (!Lembar.tumpuk.length) Panduan.buka(pd); }, 900); }
};

/* ---------------- CS (asisten AI) melayang ---------------- */
var CS = {
  el: null, cfg: null, riwayat: bacaSesiS('tk_cs_riwayat', []), sesi: bacaLokal('tk_cs_sesi', '') || ('cs' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)),
  tampil: function (cfg) {
    if (!cfg || !Number(cfg.aktif)) return this.sembunyi(); this.cfg = cfg; simpanLokal('tk_cs_sesi', this.sesi);
    if (this.el) { this.el.hidden = false; return; }
    var d = document.createElement('div'); d.className = 'cs-wadah';
    d.innerHTML = '<button class="cs-fab" aria-label="Tanya ' + h(cfg.nama) + '">' + ikon('bot', 'ik-l') + '<span>Tanya CS</span></button><div class="cs-panel" hidden role="dialog" aria-label="Chat CS"><div class="cs-kepala"><span class="cs-av">' + ikon('bot') + '</span><div><b>' + h(cfg.nama) + '</b><small>' + (cfg.ai ? 'Asisten toko · dibantu AI' : 'Asisten toko · jawab otomatis') + '</small></div><button class="tbl-ikon polos" data-cs-tutup aria-label="Tutup">' + ikon('tutup') + '</button></div><div class="cs-isi"></div><div class="cs-saran"></div><form class="cs-form"><input name="q" autocomplete="off" placeholder="Tulis pertanyaan…" maxlength="500" aria-label="Pertanyaan"><input name="situs" tabindex="-1" autocomplete="off" class="layar-pembaca" aria-hidden="true"><button class="tbl tbl-primer" aria-label="Kirim">' + ikon('kirim', 'ik-s') + '</button></form></div>';
    document.body.appendChild(d); this.el = d; var self = this;
    d.querySelector('.cs-fab').onclick = function () { var p = d.querySelector('.cs-panel'); p.hidden = !p.hidden; d.classList.toggle('buka', !p.hidden); if (!p.hidden) { self.gambar(); d.querySelector('input[name=q]').focus(); } };
    d.querySelector('[data-cs-tutup]').onclick = function () { d.querySelector('.cs-panel').hidden = true; d.classList.remove('buka'); };
    d.querySelector('.cs-saran').onclick = function (e) { var b = e.target.closest('[data-saran]'); if (b) self.tanya(b.getAttribute('data-saran')); };
    d.querySelector('.cs-form').onsubmit = function (e) { e.preventDefault(); var i = this.q; if (i.value.trim()) { self.tanya(i.value.trim(), this.situs.value); i.value = ''; } };
  },
  sembunyi: function () { if (this.el) { this.el.hidden = true; } },
  gambar: function () {
    var isi = this.el.querySelector('.cs-isi'), c = this.cfg || {};
    isi.innerHTML = '<div class="cs-msg cs">' + h(c.salam || 'Halo! Ada yang bisa dibantu?') + '</div>' + this.riwayat.map(function (m) { return '<div class="cs-msg ' + (m.peran === 'saya' ? 'saya' : 'cs') + (m.galat ? ' galat' : '') + '">' + h(m.teks).replace(/\n/g, '<br>') + (m.wa ? '<a class="cs-wa" target="_blank" rel="noopener" href="https://wa.me/' + h(String(m.wa).replace(/^0/, '62')) + '">' + ikon('whatsapp', 'ik-xs') + 'Chat admin</a>' : '') + '</div>'; }).join('');
    this.el.querySelector('.cs-saran').innerHTML = this.riwayat.length ? '' : (c.saran || []).map(function (s) { return '<button type="button" class="chip kecil" data-saran="' + h(s) + '">' + h(s) + '</button>'; }).join('');
    isi.scrollTop = isi.scrollHeight;
  },
  tanya: function (q, situs) {
    var self = this; this.riwayat.push({ peran: 'saya', teks: q }); this.gambar();
    var isi = this.el.querySelector('.cs-isi'); isi.insertAdjacentHTML('beforeend', '<div class="cs-msg cs ketik"><i></i><i></i><i></i></div>'); isi.scrollTop = isi.scrollHeight;
    API.panggil('cs.tanya', { pesan: q, sesi: this.sesi, situs: situs || '', riwayat: this.riwayat.slice(-7, -1) }, { diam: true }).then(function (r) {
      self.riwayat.push({ peran: 'cs', teks: r.jawaban, wa: r.sumber !== 'ai' && /WhatsApp|admin/i.test(r.jawaban) ? r.wa : '' });
    }).catch(function (e) { self.riwayat.push({ peran: 'cs', teks: e.message || 'Maaf, CS sedang tidak bisa dihubungi.', galat: 1 }); }).then(function () { self.riwayat = self.riwayat.slice(-20); simpanSesiS('tk_cs_riwayat', self.riwayat); self.gambar(); });
  }
};
window.addEventListener('hashchange', function () { var r = Router.parse(), d = Halaman[r.id]; if (!d || !d.publik || r.id === 'staf' || r.id === 'v') CS.sembunyi(); });

/* ================================================================
 * HALAMAN SAMBUTAN (onboarding) — menggantikan layar masuk lama
 * ================================================================ */
Halaman.staf = Object.assign({}, Halaman.masuk, { judul: 'Masuk Admin / Staff' });
(function () {
  var renderLama = Halaman.masuk.render;
  Halaman.staf.render = function (ctx) {
    var r = renderLama(ctx);
    var a = ctx.el.querySelector('a.tautan[href="#/katalog"]'); if (a) { a.setAttribute('href', '#/masuk'); a.innerHTML = ikon('kembali', 'ik-s') + ' Kembali ke halaman toko'; }
    var f = ctx.el.querySelector('.masuk-form h1'); if (f) f.insertAdjacentHTML('beforebegin', '<span class="stat stat-lime-l" style="justify-self:start">' + ikon('perisai', 'ik-xs') + 'Khusus Admin &amp; Staff</span>');
    return r;
  };
})();
Router.daftar('masuk', {
  judul: 'Selamat Datang', publik: true, layout: 'polos', kerangka: 'polos',
  render: function (ctx) {
    if (Sesi.me && Sesi.boot) { location.replace('#/' + App.halamanAwal()); return; }
    API.hangatkan('masuk');
    var k = null, pl = plusDari(null), kk = Data.kunci('publik.katalog', {}), dingin = !Data.c[kk] && !bacaLokal('tk_katalog', null);
    ctx.on('click', '[data-panduan]', function () { Panduan.buka(pl.panduan); });
    ctx.on('click', '[data-pk]', function (e, b) { e.preventDefault(); if (k) tambahKeranjangPublik(k, b.getAttribute('data-pk')); });
    ctx.on('click', '[data-pp]', function (e, c) { if (e.target.closest('[data-pk]') || !k) return; var p = (k.produk || []).filter(function (x) { return x.id === c.getAttribute('data-pp'); })[0]; if (p) { var pm = {}; k.produk.forEach(function (x) { pm[x.id] = x; }); lembarProdukPublik(p, pm, k, function () { }); } });
    var gambar = function (d) {
      if (ctx.basi()) return;
      k = d; pl = plusDari(d); var o = pl.onboarding || {};
      ctx.el.innerHTML = Onboarding.html(k, o) + (DEMO ? '<div class="pita-demo pl-pita" title="Data disimpan di peramban ini saja">Mode demo</div>' : '');
      ctx.nanti(function () { Onboarding.pasang(ctx.el, o, ctx.basi); CS.tampil(pl.cs); Panduan.otomatis(pl.panduan); });
    };
    /* turbo2: kunjungan pertama tidak menunggu server — kerangka halaman (tombol Login/Daftar/Belanja) langsung bisa dipakai,
       nama toko, slide & promo menyusul begitu data tiba. Kunjungan berikutnya memakai salinan lokal (instan). */
    if (dingin) { ctx.el.innerHTML = Onboarding.html({ toko: { nama_toko: '\u00a0' }, produk: [] }, {}); katalogCepat().then(gambar).catch(function () { }); return; }
    return katalogCepat().then(gambar);
  }
});
function tambahKeranjangPublik(k, id) {
  var p = (k.produk || []).filter(function (x) { return x.id === id; })[0]; if (!p) return;
  var a = KeranjangPublik.ambil(), s = p.satuan[0].nama_satuan, ada = a.filter(function (x) { return x.kode_produk === p.id && x.satuan === s; })[0];
  if (ada) ada.qty++; else a.push({ kode_produk: p.id, satuan: s, qty: 1 }); KeranjangPublik.simpan(a);
  Toast.tampil(p.nama + ' masuk keranjang · ' + a.length + ' produk');
}

/* ---------------- LOGIN & DAFTAR PELANGGAN ---------------- */
function kepalaPL(judul, kembali) { return '<header class="kepala tetap pl-kepala-hal"><a class="tbl-ikon" href="' + (kembali || '#/masuk') + '" aria-label="Kembali">' + ikon('kembali') + '</a><div class="judul tengah">' + h(judul) + '</div><a class="tbl-ikon" href="#/katalog" aria-label="Katalog">' + ikon('keranjang') + '</a></header>'; }
Router.daftar('pelanggan', {
  judul: 'Login Pelanggan', publik: true, layout: 'polos',
  render: function (ctx) {
    if (Akun.aktif()) { location.replace('#/akun'); return; }
    ctx.el.innerHTML = kepalaPL('Login Pelanggan') + '<div class="isi-hal pl-form-hal"><div class="kartu pl-form-kartu"><div class="pl-form-ikon biru">' + GambarPL.orang() + '</div><h1 class="h-md">Masuk sebagai Pelanggan</h1><p class="redup-3">Pakai nomor HP/WhatsApp atau email yang didaftarkan.</p>' +
      '<form id="f-lp" class="daftar" novalidate><div class="medan"><label for="lp-id">No. HP/WA atau email</label><div class="masukan">' + ikon('hp') + '<input id="lp-id" name="id" autocomplete="username" inputmode="email" placeholder="08xxxxxxxxxx" autofocus></div></div>' +
      '<div class="medan"><label for="lp-s">Kata sandi</label><div class="masukan">' + ikon('kunci') + '<input id="lp-s" name="sandi" type="password" autocomplete="current-password"></div></div>' +
      '<button class="tbl tbl-primer besar penuh pl-biru" id="b-lp">' + ikon('masuk', 'ik-s') + 'Masuk</button></form>' +
      '<p class="pl-atau">Belum punya akun? <a class="tautan" href="#/daftar">Daftar di sini jika belum punya akun pelanggan</a></p><a class="tbl tbl-garis penuh" href="#/katalog">' + ikon('keranjang', 'ik-s') + 'Belanja tanpa login</a>' +
      (DEMO ? '<p class="b-sm redup">Demo: 081234560001 / pelanggan123</p>' : '') + '</div></div>';
    ctx.on('submit', '#f-lp', function (e, f) {
      e.preventDefault(); var d = bacaForm(f), id = d.id.trim(), p = /@/.test(id) ? { email: id, sandi: d.sandi } : { no_hp: id, sandi: d.sandi };
      sibuk($('#b-lp', ctx.el), API.panggil('auth.pelanggan', p)).then(function (r) { Akun.simpan(r.token, r.me); Toast.tampil('Selamat datang, ' + r.me.nama); location.hash = '#/akun'; })
        .catch(function (er) { Toast.tampil(er.message, er.code === 'MENUNGGU' ? 'info' : 'galat'); });
    });
  }
});
Router.daftar('daftar', {
  judul: 'Daftar Pelanggan', publik: true, layout: 'polos',
  render: function (ctx) {
    return katalogCepat().then(function (k) {
      if (ctx.basi()) return;
      var pl = plusDari(k);
      if (!Number(pl.akun.aktif)) { ctx.el.innerHTML = kepalaPL('Daftar Pelanggan') + '<div class="kosong" style="min-height:70vh;align-content:center">' + ikon('tambahPengguna') + '<b>Pendaftaran akun sedang ditutup</b><span>Anda tetap bisa belanja tanpa login.</span><a class="tbl tbl-primer" href="#/katalog">Belanja tanpa login</a></div>'; return; }
      var f = function (n, l, t, ph, ik, wajib) { return '<div class="medan"><label for="dp-' + n + '">' + l + (wajib ? '' : ' <span class="redup">(opsional)</span>') + '</label><div class="masukan">' + ikon(ik) + '<input id="dp-' + n + '" name="' + n + '" type="' + (t || 'text') + '"' + (ph ? ' placeholder="' + ph + '"' : '') + (n === 'no_hp' ? ' inputmode="tel" autocomplete="tel"' : n === 'nama' ? ' autocomplete="name"' : n === 'email' ? ' autocomplete="email"' : n.indexOf('sandi') === 0 ? ' autocomplete="new-password"' : '') + '></div></div>'; };
      ctx.el.innerHTML = kepalaPL('Daftar Pelanggan') + '<div class="isi-hal pl-form-hal"><div class="kartu pl-form-kartu" id="dp-wadah"><div class="pl-form-ikon hijau">' + GambarPL.orang(true) + '</div><h1 class="h-md">Daftar Akun Pelanggan</h1><p class="redup-3">Daftar di sini jika belum punya akun pelanggan. ' + (Number(pl.akun.persetujuan) ? 'Akun aktif setelah disetujui admin — Anda akan menerima pemberitahuan lewat WhatsApp/email.' : '') + '</p>' +
        '<form id="f-dp" class="daftar" novalidate>' + f('nama', 'Nama lengkap', 'text', 'Nama sesuai KTP', 'profil', 1) + f('no_hp', 'No. HP / WhatsApp', 'tel', '08xxxxxxxxxx', 'whatsapp', 1) + f('email', 'Email', 'email', 'nama@email.com', 'surat') +
        '<div class="medan"><label for="dp-alamat">Alamat <span class="redup">(opsional)</span></label><div class="masukan area"><textarea id="dp-alamat" name="alamat" rows="2" placeholder="Desa, kecamatan, kabupaten"></textarea></div></div>' +
        f('sandi', 'Kata sandi', 'password', 'Min. 6 karakter', 'kunci', 1) + f('sandi2', 'Ulangi kata sandi', 'password', '', 'kunci', 1) + '<input name="situs" tabindex="-1" autocomplete="off" class="layar-pembaca" aria-hidden="true">' +
        '<button class="tbl tbl-primer besar penuh" id="b-dp">' + ikon('tambahPengguna', 'ik-s') + 'Daftar Sekarang</button></form><p class="pl-atau">Sudah punya akun? <a class="tautan" href="#/pelanggan">Masuk sebagai pelanggan</a></p></div></div>';
      ctx.on('submit', '#f-dp', function (e, form) {
        e.preventDefault(); var d = bacaForm(form);
        if (d.sandi !== d.sandi2) { tandaiGalat(form, { message: 'Ulangi kata sandi belum sama.', fields: { sandi2: 'Tidak sama' } }); return; }
        sibuk($('#b-dp', ctx.el), T('publik.daftar', { nama: d.nama, no_hp: d.no_hp, email: d.email, alamat: d.alamat, sandi: d.sandi, situs: d.situs })).then(function (r) {
          simpanLokal('tk_pembeli', { nama: d.nama, no_hp: d.no_hp, alamat: d.alamat, email: d.email });
          $('#dp-wadah', ctx.el).innerHTML = '<div class="kosong" style="padding:8px">' + ikon(r.status === 'AKTIF' ? 'cekBulat' : 'jamPasir') + '<b>' + (r.status === 'AKTIF' ? 'Akun Anda sudah aktif' : 'Pendaftaran terkirim') + '</b><span>' + (r.status === 'AKTIF' ? 'Silakan masuk dengan nomor HP dan kata sandi Anda.' : 'Menunggu persetujuan admin. Kami kirim pemberitahuan lewat WhatsApp' + (d.email ? '/email' : '') + ' setelah akun disetujui.') + '</span></div>' +
            '<a class="tbl tbl-primer penuh" href="' + (r.status === 'AKTIF' ? '#/pelanggan' : '#/katalog') + '">' + (r.status === 'AKTIF' ? 'Masuk sekarang' : 'Belanja tanpa login sambil menunggu') + '</a><a class="tbl tbl-garis penuh" href="#/masuk">Kembali ke beranda</a>';
        }).catch(function (er) { tandaiGalat(form, er); });
      });
    });
  }
});

/* ---------------- AKUN PELANGGAN ---------------- */
Router.daftar('akun', {
  judul: 'Akun Saya', publik: true, layout: 'polos',
  render: function (ctx) {
    if (!Akun.aktif()) { location.replace('#/pelanggan'); return; }
    return Promise.all([Akun.panggil('pelanggan.saya', {}), katalogCepat()]).then(function (res) {
      if (ctx.basi()) return;
      var d = res[0], k = res[1], pr = d.profil, pl = plusDari(k);
      Akun.d.me = Object.assign({}, Akun.d.me, pr); simpanLokal('tk_pelanggan', Akun.d);
      var kartuP = function (x) { var bayar = x.status === 'Menunggu Pembayaran'; return '<a class="kartu-daftar" href="#/' + (bayar ? 'bayar/' : 'lacak/') + encodeURIComponent(x.no) + '" style="gap:6px"><div class="baris-atas"><span class="id">#' + h(x.no) + '</span>' + chipStatusPesanan(x.status) + '</div><div class="ringkas b-sm">' + x.items.map(function (i) { return h(i.nama) + ' ×' + angkaID(i.qty); }).join(', ') + '</div><div class="kaki" style="padding-top:8px"><div><small>' + h(relatif(x.tanggal)) + ' · ' + (x.pengiriman === 'antar' ? 'Diantar' : 'Ambil di toko') + '</small><b>' + rp(x.total) + '</b></div>' + (bayar ? '<span class="tbl tbl-aksen mini">' + ikon('unggah', 'ik-xs') + 'Bayar</span>' : ikon('kanan')) + '</div></a>'; };
      ctx.el.innerHTML = kepalaPL('Akun Saya') + '<div class="isi-hal pl-akun"><div class="kartu pl-akun-sapa"><div class="pl-av">' + h(inisial(pr.nama)) + '</div><div style="min-width:0"><b>' + h(pr.nama) + '</b><span class="redup-3">' + h(pr.no_hp) + (pr.email ? ' · ' + h(pr.email) : '') + '</span></div><button class="tbl tbl-garis mini" data-keluar>' + ikon('keluar', 'ik-xs') + 'Keluar</button></div>' +
        (d.piutang > 0 ? '<div class="kartu rapat pl-info merah">' + ikon('dompet', 'ik-s') + '<span>Tagihan tempo di toko: <b>' + rp(d.piutang) + '</b>. Pembayaran dilakukan langsung di toko.</span></div>' : '') +
        '<div class="pl-aksi-cepat"><a class="kartu" href="#/katalog">' + ikon('keranjang') + '<b>Belanja</b></a><a class="kartu" href="#/lacak">' + ikon('truk') + '<b>Lacak</b></a>' + (Number(pl.panduan.aktif) ? '<button class="kartu" data-panduan>' + ikon('buku') + '<b>Panduan</b></button>' : '') + '</div>' +
        '<div class="bagian-judul" style="margin-top:22px"><h2>Pesanan Saya</h2><span class="redup">' + d.pesanan.length + '</span></div><div class="daftar">' + (d.pesanan.length ? d.pesanan.map(kartuP).join('') : '<div class="kosong">' + ikon('pesanan') + '<b>Belum ada pesanan</b><span>Pesanan Anda akan tampil di sini.</span></div>') + '</div>' +
        '<div class="kartu" style="margin-top:22px;display:grid;gap:12px"><h3>Profil &amp; alamat pengiriman</h3><form id="f-pr" class="daftar" novalidate><div class="medan"><label>Nama</label><div class="masukan kecil"><input name="nama" value="' + h(pr.nama) + '"></div></div><div class="medan"><label>Email (untuk notifikasi)</label><div class="masukan kecil"><input name="email" type="email" value="' + h(pr.email) + '"></div></div>' +
        '<div class="medan"><label>Alamat</label><div class="masukan area"><textarea name="alamat" rows="2">' + h(pr.alamat) + '</textarea></div></div><div class="baris-tbl" style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="tbl tbl-garis" data-lok>' + ikon('lokasi', 'ik-s') + (pr.lat ? 'Perbarui lokasi' : 'Simpan lokasi saya') + '</button><button class="tbl tbl-primer">' + ikon('simpan', 'ik-s') + 'Simpan profil</button></div>' + (pr.lat ? '<span class="bantuan">Lokasi tersimpan — ongkir dihitung otomatis saat checkout.</span>' : '') + '</form>' +
        '<button class="tbl tbl-teks" data-sandi style="justify-self:start">' + ikon('kunciPas', 'ik-s') + 'Ganti kata sandi</button></div></div>';
      var lok = null;
      ctx.nanti(function () { CS.tampil(pl.cs); });
      ctx.on('click', '[data-panduan]', function () { Panduan.buka(pl.panduan); });
      ctx.on('click', '[data-keluar]', function () { Akun.keluar(); Toast.tampil('Anda sudah keluar'); location.hash = '#/masuk'; });
      ctx.on('click', '[data-lok]', function (e, b) { ambilLokasi(b).then(function (l) { lok = l; Toast.tampil('Lokasi didapat. Tekan Simpan profil.'); }).catch(galatKeToast); });
      ctx.on('submit', '#f-pr', function (e, f) { e.preventDefault(); var v = bacaForm(f); v.lokasi = lok; sibuk(f.querySelector('.tbl-primer'), Akun.panggil('pelanggan.ubahsaya', v)).then(function () { Toast.tampil('Profil disimpan'); ctx.muatUlang(); }).catch(function (er) { tandaiGalat(f, er); }); });
      ctx.on('click', '[data-sandi]', function () {
        Lembar.buka({ judul: 'Ganti kata sandi', isi: '<form id="f-ss" class="daftar"><div class="medan"><label>Sandi lama</label><div class="masukan"><input name="lama" type="password" autocomplete="current-password"></div></div><div class="medan"><label>Sandi baru</label><div class="masukan"><input name="baru" type="password" autocomplete="new-password"></div></div></form>', kaki: '<button class="tbl tbl-primer penuh" data-ok>Simpan</button>',
          onBuka: function (el, api) { el.querySelector('[data-ok]').onclick = function () { var f = el.querySelector('#f-ss'); sibuk(this, Akun.panggil('pelanggan.sandisaya', bacaForm(f))).then(function () { api.tutup(); Akun.keluar(); Toast.tampil('Sandi diganti. Silakan masuk lagi.'); location.hash = '#/pelanggan'; }).catch(function (er) { tandaiGalat(f, er); }); }; } });
      });
    });
  }
});
function ambilLokasi(btn) {
  return new Promise(function (ok, gagal) {
    if (!navigator.geolocation) return gagal(new ApiError('VALIDATION', 'Perangkat tidak mendukung lokasi. Tulis alamat lengkap.'));
    if (btn) btn.classList.add('memuat-tbl');
    navigator.geolocation.getCurrentPosition(function (p) { if (btn) btn.classList.remove('memuat-tbl'); ok({ lat: p.coords.latitude, lng: p.coords.longitude }); },
      function () { if (btn) btn.classList.remove('memuat-tbl'); gagal(new ApiError('VALIDATION', 'Izin lokasi ditolak. Tulis alamat lengkap lalu tekan Hitung ongkir.')); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  });
}

/* ================================================================
 * KATALOG (dipertahankan) + tombol akun/panduan + checkout halaman penuh
 * ================================================================ */
(function () {
  var renderLama = Halaman.katalog.render;
  Halaman.katalog.render = function (ctx) {
    var k0 = Data.intip('publik.katalog', {}); if (!k0) katalogCepat();
    return Promise.resolve(renderLama(ctx)).then(function () {
      if (ctx.basi()) return;
      var k = Data.intip('publik.katalog', {}) || {}, pl = plusDari(k), me = Akun.me();
      var staf = ctx.el.querySelector('.kepala a[href="#/masuk"]');
      if (staf) { staf.setAttribute('href', me ? '#/akun' : '#/pelanggan'); staf.setAttribute('aria-label', me ? 'Akun saya' : 'Login pelanggan'); }
      var kepala = ctx.el.querySelector('.kepala'); if (kepala && Number(pl.panduan.aktif)) kepala.insertAdjacentHTML('beforeend', '<button class="tbl-ikon" data-panduan aria-label="Panduan belanja">' + ikon('buku') + '</button>');
      var pin = ctx.el.querySelector('.kepala-toko'); if (pin) pin.outerHTML = '<a class="kepala-toko" href="#/masuk">' + pin.innerHTML + '</a>';
      var kirim = ctx.el.querySelector('[data-checkout]'); if (kirim) kirim.textContent = 'Checkout';
      ctx.on('click', '[data-panduan]', function () { Panduan.buka(pl.panduan); });
      ctx.nanti(function () { CS.tampil(pl.cs); Panduan.otomatis(pl.panduan); });
    });
  };
})();
lembarCheckout = function () { location.hash = '#/checkout'; };

var Checkout = { st: null };
Router.daftar('checkout', {
  judul: 'Checkout', publik: true, layout: 'polos',
  render: function (ctx) {
    return katalogCepat().then(function (k) {
      if (ctx.basi()) return;
      if (!k.aktif) { location.replace('#/katalog'); return; }
      var pl = plusDari(k), pm = {}; k.produk.forEach(function (p) { pm[p.id] = p; });
      var me = Akun.me(), simpan = bacaLokal('tk_pembeli', {}) || {};
      var st = Checkout.st = Checkout.st || { kirim: pl.ongkir.ambil ? 'ambil' : 'antar', metode: (pl.metode[0] || {}).kode || '', ongkir: null, lokasi: me && me.lat ? { lat: +me.lat, lng: +me.lng } : null };
      if (!Number(pl.ongkir.aktif)) st.kirim = 'ambil'; if (!Number(pl.ongkir.ambil) && Number(pl.ongkir.aktif)) st.kirim = 'antar';
      if (!pl.metode.some(function (m) { return m.kode === st.metode; })) st.metode = (pl.metode[0] || {}).kode || '';
      var hit = function () { return Hitung.keranjang(KeranjangPublik.ambil(), pm, k.diskon, { tanggal: k.tanggal }); };
      if (!hit().baris.length) { ctx.el.innerHTML = kepalaPL('Checkout', '#/katalog') + '<div class="kosong" style="min-height:70vh;align-content:center">' + ikon('keranjang') + '<b>Keranjang masih kosong</b><span>Pilih produk terlebih dahulu.</span><a class="tbl tbl-primer" href="#/katalog">Lihat katalog</a></div>'; return; }
      var metodeSaat = function () { return pl.metode.filter(function (m) { return m.kode === st.metode; })[0] || null; };
      var ringkas = function () {
        var hh = hit(), m = metodeSaat(), og = st.kirim === 'antar' ? st.ongkir : { ongkir: 0 }, ongkir = og && og.bisa !== false ? og.ongkir || 0 : 0, biaya = m ? m.biaya : 0, total = hh.total + ongkir + biaya;
        var str = rp(total), ekor = String(Math.round(total)).slice(-3);
        return '<div class="baris-info"><span class="redup-3">Subtotal belanja (' + hh.baris.length + ' produk)</span><span class="angka">' + rp(hh.bruto) + '</span></div>' + (hh.total_diskon ? '<div class="baris-info"><span class="redup-3">Hemat promo</span><span class="lime-t angka">-' + rp(hh.total_diskon) + '</span></div>' : '') +
          '<div class="baris-info"><span class="redup-3">Ongkos kirim' + (st.kirim === 'antar' && og && og.jarak_km ? ' (' + String(og.jarak_km).replace('.', ',') + ' km)' : '') + '</span><span class="angka">' + (st.kirim === 'ambil' ? 'Ambil di toko' : og ? (og.bisa === false ? '<span class="merah">Di luar jangkauan</span>' : rp(ongkir)) : '<span class="redup">Bagikan lokasi</span>') + '</span></div>' +
          '<div class="baris-info"><span class="redup-3">Biaya penanganan' + (m ? ' · ' + h(m.nama) : '') + '</span><span class="angka pl-unik">' + (m ? rp(biaya).replace(/(\d{3})$/, '<mark>$1</mark>') : '-') + '</span></div><div class="sekat"></div>' +
          '<div class="baris-info besar"><span>Total bayar</span><span class="hijau angka">' + str.slice(0, -3) + '<mark>' + str.slice(-3) + '</mark></span></div><p class="b-sm redup-3">3 digit terakhir (<b>' + ekor + '</b>) menandai pembayaran Anda lewat ' + h(m ? m.nama : 'platform yang dipilih') + '. Bayar TEPAT sesuai total.</p>';
      };
      var itemHtml = function () { var hh = hit(); return hh.baris.map(function (b, i) { var p = pm[b.kode_produk]; return '<div class="item-keranjang"><div class="thumb">' + Gambar.produk(p) + '</div><div style="min-width:0"><div class="nm">' + h(b.nama) + '</div><div class="meta"><span class="label-satuan">' + h(b.satuan) + '</span>' + (b.diskon_auto ? '<span class="stat stat-lime" style="height:22px">Promo</span>' : '') + '</div><div class="bawah"><span class="hrg">' + rp(b.subtotal) + '</span><div class="stepper"><button data-cq="' + i + '|-1" aria-label="Kurangi">' + ikon('kurang') + '</button><span class="nilai">' + angkaID(b.qty) + '</span><button class="plus-g" data-cq="' + i + '|1" aria-label="Tambah">' + ikon('tambah') + '</button></div></div></div><span></span></div>'; }).join(''); };
      var antarHtml = function () { return st.kirim !== 'antar' ? '' : '<div class="medan"><label for="co-al">Alamat lengkap pengiriman</label><div class="masukan area"><textarea id="co-al" name="alamat_antar" rows="2" placeholder="Nama jalan/dusun, RT/RW, desa, kecamatan, kabupaten">' + h(simpan.alamat_antar || (me && me.alamat) || simpan.alamat || '') + '</textarea></div></div>' +
        '<div class="pl-lokasi"><button type="button" class="tbl tbl-garis" data-lokasi>' + ikon('lokasi', 'ik-s') + 'Pakai lokasi saya</button><button type="button" class="tbl tbl-garis" data-ongkir>' + ikon('peta', 'ik-s') + 'Hitung ongkir dari alamat</button></div><div id="co-og" class="pl-og">' + ogHtml() + '</div>' +
        '<div class="medan"><label for="co-ct">Catatan / keterangan pengantaran <span class="redup">(opsional)</span></label><div class="masukan kecil"><input id="co-ct" name="catatan" maxlength="200" placeholder="mis. rumah cat hijau dekat masjid, kirim pagi" value="' + h(simpan.catatan || '') + '"></div></div>'; };
      var ogHtml = function () { var o = st.ongkir; if (!o) return '<span class="redup-3 b-sm">' + ikon('info', 'ik-xs') + ' Ongkir ' + rp(pl.ongkir.dasar) + ' untuk ' + angkaID(pl.ongkir.km_dasar) + ' km pertama, lalu ' + rp(pl.ongkir.per_km) + '/km' + (pl.ongkir.maks_km ? ' (maks. ' + angkaID(pl.ongkir.maks_km) + ' km)' : '') + '. ' + h(pl.ongkir.catatan || '') + '</span>';
        return o.bisa === false ? '<span class="merah b-sm">' + ikon('awas', 'ik-xs') + ' Lokasi ' + angkaID(o.jarak_km) + ' km — di luar jangkauan antar (maks. ' + angkaID(o.maks_km) + ' km). Pilih ambil di toko.</span>' : '<span class="b-sm">' + ikon('cekBulat', 'ik-xs') + ' Jarak ' + (o.jarak_km === null ? '—' : angkaID(o.jarak_km) + ' km') + ' (' + (o.metode === 'rute' ? 'rute jalan' : o.metode === 'tetap' ? 'tarif dasar' : 'perkiraan') + ') · ongkir <b>' + rp(o.ongkir) + '</b>' + (o.catatan ? ' · ' + h(o.catatan) : '') + '</span>'; };
      var metodeHtml = function () { return pl.metode.length ? pl.metode.map(function (m) { return '<label class="pl-metode' + (m.kode === st.metode ? ' aktif' : '') + '"><input type="radio" name="metode" value="' + h(m.kode) + '"' + (m.kode === st.metode ? ' checked' : '') + '>' + GambarPL.metode(m) + '<span class="pl-m-teks"><b>' + h(m.nama) + '</b><small>' + h({ qris: 'QRIS semua bank & e-wallet', transfer: 'Transfer bank', ewallet: 'E-wallet', tunai: 'Bayar tunai di toko', gateway: 'Kartu / VA / e-wallet otomatis' }[m.jenis] || '') + '</small></span><span class="pl-m-biaya">+' + rp(m.biaya).replace(/(\d{3})$/, '<mark>$1</mark>') + '</span></label>'; }).join('') : '<div class="kosong">Belum ada metode pembayaran aktif. Hubungi toko.</div>'; };
      ctx.el.innerHTML = kepalaPL('Checkout', '#/katalog') + '<div class="isi-hal pl-co"><form id="f-co2" novalidate><div class="pl-co-grid"><div class="pl-co-kiri">' +
        '<section class="kartu pl-co-bag"><h3>' + ikon('keranjang', 'ik-s') + 'Keranjang</h3><div class="daftar" id="co-item">' + itemHtml() + '</div></section>' +
        '<section class="kartu pl-co-bag"><h3>' + ikon('truk', 'ik-s') + 'Pengiriman</h3><div class="pl-pilih2">' + (Number(pl.ongkir.ambil) ? '<label class="radio-kartu' + (st.kirim === 'ambil' ? ' aktif' : '') + '"><input type="radio" name="kirim" value="ambil"' + (st.kirim === 'ambil' ? ' checked' : '') + '>' + ikon('toko', 'ik-s') + '<span style="flex:1"><b>Ambil di toko</b><small class="redup" style="display:block">' + h((k.toko || {}).alamat || '') + '</small></span><span class="tanda">' + ikon('cek', 'ik-xs') + '</span></label>' : '') +
        (Number(pl.ongkir.aktif) ? '<label class="radio-kartu' + (st.kirim === 'antar' ? ' aktif' : '') + '"><input type="radio" name="kirim" value="antar"' + (st.kirim === 'antar' ? ' checked' : '') + '>' + ikon('kurir', 'ik-s') + '<span style="flex:1"><b>Diantar ke alamat</b><small class="redup" style="display:block">Ongkir sesuai jarak lokasi</small></span><span class="tanda">' + ikon('cek', 'ik-xs') + '</span></label>' : '') + '</div><div id="co-antar" class="daftar">' + antarHtml() + '</div></section>' +
        '<section class="kartu pl-co-bag"><h3>' + ikon('profil', 'ik-s') + 'Data pemesan</h3><div class="medan"><label for="co-n">Nama</label><div class="masukan kecil"><input id="co-n" name="nama" autocomplete="name" value="' + h((me && me.nama) || simpan.nama || '') + '"></div></div>' +
        '<div class="medan"><label for="co-hp">No. HP / WhatsApp</label><div class="masukan kecil"><input id="co-hp" name="no_hp" inputmode="tel" autocomplete="tel" placeholder="08xxxxxxxxxx" value="' + h((me && me.no_hp) || simpan.no_hp || '') + '"' + (me ? ' readonly' : '') + '></div><span class="bantuan">Notifikasi pesanan dikirim lewat WhatsApp ke nomor ini.</span></div>' +
        '<div class="medan"><label for="co-em">Email <span class="redup">(opsional, untuk notifikasi)</span></label><div class="masukan kecil"><input id="co-em" name="email" type="email" autocomplete="email" value="' + h((me && me.email) || simpan.email || '') + '"></div></div>' +
        (st.kirim === 'ambil' ? '<div class="medan"><label for="co-ct2">Catatan <span class="redup">(opsional)</span></label><div class="masukan kecil"><input id="co-ct2" name="catatan_ambil" maxlength="200" placeholder="mis. diambil sore"></div></div>' : '') + '</section></div>' +
        '<div class="pl-co-kanan"><section class="kartu pl-co-bag"><h3>' + ikon('dompet', 'ik-s') + 'Pilih platform pembayaran</h3><div class="daftar" id="co-metode">' + metodeHtml() + '</div></section>' +
        '<section class="kartu pl-co-bag pl-ringkas"><h3>' + ikon('daftar', 'ik-s') + 'Ringkasan pembayaran</h3><div id="co-rk">' + ringkas() + '</div>' +
        '<div class="pl-peringatan">' + ikon('awas', 'ik-s') + '<span>Setelah pesanan dibuat, bayar lewat platform yang dipilih lalu <b>unggah bukti bayar</b>. Pesanan <b>tidak akan diproses</b> sebelum bukti bayar diunggah.</span></div>' +
        '<input name="situs" tabindex="-1" autocomplete="off" class="layar-pembaca" aria-hidden="true"><button class="tbl tbl-primer besar penuh" id="co-buat">' + ikon('cekBulat', 'ik-s') + 'Buat Pesanan &amp; Bayar</button></section></div></div></form></div>';
      var perbarui = function () { $('#co-rk', ctx.el).innerHTML = ringkas(); };
      var hitungOngkir = function (btn, pakaiAlamat) {
        var hh = hit(), al = ($('#co-al', ctx.el) || {}).value || '';
        var p = pakaiAlamat ? { alamat: al, subtotal: hh.total } : { lokasi: st.lokasi, subtotal: hh.total };
        return sibuk(btn, T('publik.ongkir', p)).then(function (o) { st.ongkir = o; if (pakaiAlamat) st.lokasi = { lat: o.lat, lng: o.lng }; $('#co-og', ctx.el).innerHTML = ogHtml(); perbarui(); }).catch(galatKeToast);
      };
      if (st.kirim === 'antar' && st.lokasi && !st.ongkir) ctx.nanti(function () { hitungOngkir(null, false); });
      ctx.on('click', '[data-cq]', function (e, b) { var p = b.getAttribute('data-cq').split('|'), a = KeranjangPublik.ambil(); a[+p[0]].qty += +p[1]; if (a[+p[0]].qty <= 0) a.splice(+p[0], 1); KeranjangPublik.simpan(a); if (!a.length) return ctx.muatUlang(); $('#co-item', ctx.el).innerHTML = itemHtml(); perbarui(); });
      ctx.on('change', '[name=kirim]', function (e, i) { st.kirim = i.value; simpanForm(); ctx.muatUlang(); });
      ctx.on('change', '[name=metode]', function (e, i) { st.metode = i.value; $$('.pl-metode', ctx.el).forEach(function (l) { l.classList.toggle('aktif', l.querySelector('input').checked); }); perbarui(); });
      ctx.on('click', '[data-lokasi]', function (e, b) { ambilLokasi(b).then(function (l) { st.lokasi = l; return hitungOngkir(b, false); }).catch(galatKeToast); });
      ctx.on('click', '[data-ongkir]', function (e, b) { hitungOngkir(b, true); });
      var simpanForm = function () { var f = bacaForm($('#f-co2', ctx.el)); simpanLokal('tk_pembeli', { nama: f.nama, no_hp: f.no_hp, email: f.email, alamat: f.alamat_antar || simpan.alamat || '', alamat_antar: f.alamat_antar, catatan: f.catatan }); return f; };
      ctx.on('submit', '#f-co2', function (e, form) {
        e.preventDefault(); var f = simpanForm(), m = metodeSaat();
        if (!m) { Toast.tampil('Pilih platform pembayaran.', 'galat'); return; }
        if (st.kirim === 'antar' && !st.ongkir) { Toast.tampil('Hitung ongkir dulu: tekan "Pakai lokasi saya" atau "Hitung ongkir dari alamat".', 'galat'); return; }
        if (st.kirim === 'antar' && st.ongkir && st.ongkir.bisa === false) { Toast.tampil('Lokasi di luar jangkauan antar. Pilih ambil di toko.', 'galat'); return; }
        var payload = { pembeli: { nama: f.nama, no_hp: f.no_hp, email: f.email, alamat: f.alamat_antar || '' }, items: KeranjangPublik.ambil(), pengiriman: st.kirim, alamat_antar: f.alamat_antar, lokasi: st.kirim === 'antar' ? st.lokasi : null, metode: m.kode, catatan: st.kirim === 'antar' ? f.catatan : f.catatan_ambil, situs: f.situs, klien_id: uidKlien() };
        sibuk($('#co-buat', ctx.el), Akun.panggil('publik.order', payload)).then(function (r) {
          KeranjangPublik.simpan([]); Checkout.st = null; PesananSaya.tambah(r.no_pesanan, r.no_hp);
          simpanSesiS('tk_order_' + r.no_pesanan, r);
          if (r.pg_url) { location.href = r.pg_url; return; }
          location.hash = '#/bayar/' + encodeURIComponent(r.no_pesanan);
        }).catch(function (er) { tandaiGalat(form, er); });
      });
      ctx.nanti(function () { CS.tampil(pl.cs); });
    });
  }
});

/* ---------------- BAYAR & UNGGAH BUKTI ---------------- */
function salinTeks(t, label) { var ok = function () { Toast.tampil((label || 'Teks') + ' disalin'); }; try { navigator.clipboard.writeText(String(t)).then(ok, function () { prompt('Salin manual:', t); }); } catch (e) { prompt('Salin manual:', t); } }
Router.daftar('bayar', {
  judul: 'Pembayaran', publik: true, layout: 'polos',
  render: function (ctx) {
    var no = String(ctx.param || '').toUpperCase(), hp = PesananSaya.hp(no);
    if (!hp && !Akun.aktif()) { location.replace('#/lacak/' + encodeURIComponent(no)); return; }
    return Akun.panggil('publik.lacak', { no: no, no_hp: hp }).then(function (x) {
      if (ctx.basi()) return;
      var m = x.metode || {}, total = rp(x.total), bukti = null, menunggu = x.status === 'Menunggu Pembayaran' && !x.kadaluarsa;
      var sisaWaktu = function () { var d = keTgl(x.batas_bayar); if (!d) return ''; var s = Math.max(0, d - Date.now()), j = Math.floor(s / 36e5), mnt = Math.floor(s % 36e5 / 6e4); return s ? j + ' jam ' + mnt + ' menit' : 'habis'; };
      var detailMetode = function () {
        if (m.jenis === 'gateway') return '<p class="redup-3">Bayar di halaman pembayaran resmi. Status lunas tercatat otomatis.</p><div class="baris-tbl" style="display:flex;gap:8px;flex-wrap:wrap">' + (x.pg_url ? '<a class="tbl tbl-primer" href="' + h(x.pg_url) + '">' + ikon('tautan', 'ik-s') + 'Buka halaman pembayaran</a>' : '') + '<button class="tbl tbl-garis" data-pg>' + ikon('segarkan', 'ik-s') + 'Cek status pembayaran</button></div>';
        return (m.jenis === 'qris' && m.qris ? '<div class="pl-qris"><img src="' + h(m.qris) + '" alt="Kode QRIS toko" referrerpolicy="no-referrer"><span class="b-sm redup">Pindai dengan aplikasi bank/e-wallet apa pun</span></div>' : m.jenis === 'qris' && !m.akun ? '<div class="pl-info kuning" style="border:1px solid #FFE08A;border-radius:12px;padding:10px 12px">' + ikon('info', 'ik-s') + '<span>Gambar QRIS belum dipasang toko. Minta kode QRIS lewat WhatsApp toko, atau pilih metode lain.</span></div>' : '') +
          (m.akun ? '<div class="pl-rek"><span class="redup-3 b-sm">' + h(m.jenis === 'ewallet' ? 'Nomor ' + m.nama : m.jenis === 'qris' ? 'NMID' : 'Rekening') + '</span><b class="angka">' + h(m.akun) + '</b>' + (m.atas_nama ? '<span class="b-sm">a.n. ' + h(m.atas_nama) + '</span>' : '') + '<button type="button" class="tbl tbl-garis mini" data-salin="' + h(String(m.akun).replace(/[^\d]/g, '') || m.akun) + '" data-lbl="Nomor">' + ikon('salin', 'ik-xs') + 'Salin</button></div>' : '') +
          (m.petunjuk ? '<p class="b-sm redup-3">' + h(m.petunjuk) + '</p>' : '');
      };
      ctx.el.innerHTML = kepalaPL('Pembayaran', '#/lacak/' + encodeURIComponent(no)) + '<div class="isi-hal pl-bayar"><div class="kartu pl-bayar-atas"><span class="redup-3">Pesanan <b>#' + h(x.no) + '</b></span>' + chipStatusPesanan(x.status) +
        '<div class="pl-bayar-total"><small>Total yang harus dibayar</small><b class="angka">' + total.slice(0, -3) + '<mark>' + total.slice(-3) + '</mark></b><button type="button" class="tbl tbl-garis mini" data-salin="' + Math.round(x.total) + '" data-lbl="Nominal">' + ikon('salin', 'ik-xs') + 'Salin nominal</button></div>' +
        '<div class="pl-rinci b-sm"><span>Belanja ' + rp(x.subtotal) + '</span>' + (x.ongkir ? '<span>Ongkir ' + rp(x.ongkir) + '</span>' : '') + '<span>Biaya penanganan ' + rp(x.biaya) + '</span></div>' + (menunggu && x.batas_bayar ? '<span class="stat stat-kuning">' + ikon('jam', 'ik-xs') + 'Bayar sebelum ' + h(tglID(x.batas_bayar)) + ' ' + jamID(x.batas_bayar) + ' (sisa ' + sisaWaktu() + ')</span>' : '') + '</div>' +
        (menunggu ? '<div class="kartu pl-bayar-cara"><div class="pl-m-judul">' + GambarPL.metode(m) + '<div><b>Bayar via ' + h(m.nama || '-') + '</b><small class="redup-3">Transfer TEPAT ' + total + ' agar mudah dikenali</small></div></div>' + detailMetode() + '</div>' +
          (m.jenis !== 'gateway' ? '<div class="kartu pl-unggah" id="by-unggah"><h3>' + ikon('unggah', 'ik-s') + 'Unggah bukti bayar</h3><div class="pl-peringatan">' + ikon('awas', 'ik-s') + '<span>Pesanan <b>tidak akan diproses</b> sebelum bukti bayar diunggah.</span></div><button type="button" class="pl-drop" data-pilih><span id="by-pratinjau">' + ikon('kamera', 'ik-l') + '<b>Pilih foto / tangkapan layar</b><small>JPG atau PNG, otomatis dikompres</small></span></button><button class="tbl tbl-primer besar penuh" data-kirim-bukti disabled>' + ikon('kirim', 'ik-s') + 'Kirim Bukti Bayar</button></div>' : '')
          : x.status === 'Menunggu Pembayaran' && x.kadaluarsa ? '<div class="kosong">' + ikon('jamPasir') + '<b>Batas waktu bayar sudah lewat</b><span>Pesanan akan dibatalkan otomatis. Silakan pesan ulang atau hubungi toko.</span></div>'
          : '<div class="kosong">' + ikon('cekBulat') + '<b>' + (x.status === 'Menunggu Verifikasi' ? 'Bukti bayar sudah diterima' : 'Status: ' + h(x.status)) + '</b><span>' + (x.status === 'Menunggu Verifikasi' ? 'Kasir sedang memverifikasi pembayaran Anda. Notifikasi dikirim lewat WhatsApp/email.' : 'Lihat detail di halaman lacak.') + '</span></div>') +
        '<div class="baris-tbl pl-bayar-bawah"><a class="tbl tbl-garis" href="#/lacak/' + encodeURIComponent(x.no) + '">' + ikon('truk', 'ik-s') + 'Lacak pesanan</a>' + (x.wa_toko ? '<a class="tbl tbl-garis" target="_blank" rel="noopener" href="https://wa.me/' + h(String(x.wa_toko).replace(/^0/, '62')) + '?text=' + encodeURIComponent('Halo, saya memesan ' + x.no + ' (' + total + ').') + '">' + ikon('whatsapp', 'ik-s') + 'WhatsApp toko</a>' : '') + '</div></div>';
      ctx.on('click', '[data-salin]', function (e, b) { salinTeks(b.getAttribute('data-salin'), b.getAttribute('data-lbl')); });
      ctx.on('click', '[data-pilih]', function () { pilihBerkas('image/png,image/jpeg,image/webp').then(function (f) { if (!f) return; return kompresGambar(f, 1400, .8).then(function (d) { bukti = d; $('#by-pratinjau', ctx.el).innerHTML = '<img src="' + d + '" alt="Pratinjau bukti bayar"><small>Ketuk untuk ganti foto</small>'; $('[data-kirim-bukti]', ctx.el).disabled = false; }); }).catch(galatKeToast); });
      ctx.on('click', '[data-kirim-bukti]', function (e, b) {
        if (!bukti) { Toast.tampil('Pilih foto bukti bayar dulu.', 'galat'); return; }
        sibuk(b, T('publik.bukti', { no: x.no, no_hp: x.no_hp, bukti: bukti })).then(function () {
          $('#by-unggah', ctx.el).innerHTML = '<div class="kosong" style="padding:6px">' + ikon('cekBulat') + '<b>Bukti bayar terkirim!</b><span>Pesanan diteruskan ke kasir untuk diverifikasi. Anda akan menerima notifikasi WhatsApp/email.</span></div>';
          Toast.tampil('Bukti bayar terkirim');
        }).catch(galatKeToast);
      });
      ctx.on('click', '[data-pg]', function (e, b) { sibuk(b, T('publik.pg', { no: x.no, no_hp: x.no_hp })).then(function (r) { if (r.status !== 'Menunggu Pembayaran') { Toast.tampil('Pembayaran diterima'); ctx.muatUlang(); } else Toast.tampil('Pembayaran belum diterima. Selesaikan di halaman pembayaran.', 'info'); }).catch(galatKeToast); });
    });
  }
});
Router.daftar('bayar-demo', {
  judul: 'Simulasi Gateway', publik: true, layout: 'polos',
  render: function (ctx) {
    var no = String(ctx.param || '').toUpperCase();
    ctx.el.innerHTML = kepalaPL('Simulasi Payment Gateway', '#/bayar/' + no) + '<div class="isi-hal pl-form-hal"><div class="kartu pl-form-kartu"><div class="pl-form-ikon biru">' + ikon('kartu', 'ik-l') + '</div><h1 class="h-md">Halaman bayar (simulasi)</h1><p class="redup-3">Mode demo: di aplikasi asli halaman ini milik penyedia payment gateway (Midtrans/Xendit).</p><button class="tbl tbl-primer besar penuh" data-ok>Bayar sekarang (simulasi)</button></div></div>';
    ctx.on('click', '[data-ok]', function () { if (window.Demo && Demo.bayarDemo) Demo.bayarDemo(no); location.hash = '#/bayar/' + no; });
  }
});

/* ---------------- LACAK (status baru + rincian ongkir & biaya) ---------------- */
function chipStatusPesanan(s) {
  var k = { 'Menunggu Pembayaran': 'stat-kuning', 'Menunggu Verifikasi': 'stat-oranye', 'Menunggu Bayar': 'stat-merah', 'Dikemas': 'stat-mint', 'Dikirim': 'stat-biru', 'Selesai': 'stat-lime', 'Dibatalkan': 'stat-abu' }[s] || 'stat-abu';
  return '<span class="stat ' + k + '">' + h(s === 'Menunggu Verifikasi' ? 'Verifikasi bayar' : s) + '</span>';
}
Router.daftar('lacak', {
  judul: 'Lacak Pesanan', publik: true, layout: 'polos',
  render: function (ctx) {
    var no = String(ctx.param || '').toUpperCase(), hp = no ? PesananSaya.hp(no) : ((Akun.me() || {}).no_hp || (bacaLokal('tk_pembeli', {}) || {}).no_hp || '');
    var saya = PesananSaya.semua();
    ctx.el.innerHTML = kepalaPL('Lacak Pesanan', Akun.aktif() ? '#/akun' : '#/katalog') + '<div class="isi-hal" style="max-width:680px;padding-top:20px;display:grid;gap:16px"><form class="kartu daftar" id="f-lc"><div class="medan"><label>Nomor pesanan</label><div class="masukan kecil"><input name="no" value="' + h(no) + '" placeholder="ORD-2026-001" autocapitalize="characters"></div></div><div class="medan"><label>No. HP saat memesan</label><div class="masukan kecil"><input name="no_hp" inputmode="tel" value="' + h(hp) + '"></div></div><button class="tbl tbl-primer">' + ikon('cari', 'ik-s') + 'Lacak</button></form>' +
      (saya.length && !no ? '<div class="chips bungkus">' + saya.slice(0, 6).map(function (x) { return '<a class="chip kecil garis" href="#/lacak/' + h(x.no) + '">#' + h(x.no) + '</a>'; }).join('') + '</div>' : '') + '<div id="lc-hasil"></div></div>';
    var lacak = function (btn) {
      var f = bacaForm($('#f-lc', ctx.el)); PesananSaya.tambah(String(f.no).toUpperCase(), f.no_hp);
      return sibuk(btn, Akun.panggil('publik.lacak', { no: f.no, no_hp: f.no_hp })).then(function (r) {
        var urut = ['Menunggu Pembayaran', 'Menunggu Verifikasi', 'Dikemas', r.pengiriman === 'antar' ? 'Dikirim' : 'Siap', 'Selesai'], st = r.status === 'Menunggu Bayar' ? 'Menunggu Verifikasi' : r.status, i = urut.indexOf(st);
        if (r.siap && st === 'Dikemas') i = 3;
        var label = ['Dibuat', 'Dibayar', 'Dikemas', r.pengiriman === 'antar' ? 'Dikirim' : 'Siap diambil', 'Selesai'];
        $('#lc-hasil', ctx.el).innerHTML = '<div class="kartu-daftar"><div class="baris-atas"><span class="id">#' + h(r.no) + '</span>' + chipStatusPesanan(r.status) + '</div>' +
          '<ol class="pl-langkah">' + label.map(function (l, k) { return '<li class="' + (r.status === 'Dibatalkan' ? 'batal' : k <= i ? 'selesai' : '') + '"><i></i><span>' + l + '</span></li>'; }).join('') + '</ol>' +
          (r.status === 'Menunggu Pembayaran' && !r.kadaluarsa ? '<a class="tbl tbl-aksen penuh" href="#/bayar/' + encodeURIComponent(r.no) + '">' + ikon('unggah', 'ik-s') + 'Bayar &amp; unggah bukti</a>' : '') +
          '<div class="daftar" style="gap:6px">' + r.items.map(function (x) { return '<div class="baris-info" style="font-size:14px"><span>' + h(x.nama) + ' <span class="redup">× ' + angkaID(x.qty) + ' ' + h(x.satuan) + '</span></span><span style="white-space:nowrap" class="angka">' + rp(x.subtotal) + '</span></div>'; }).join('') +
          '<div class="sekat"></div>' + (r.ongkir ? '<div class="baris-info"><span class="redup-3">Ongkir ' + (r.jarak_km ? '(' + h(String(r.jarak_km).replace('.', ',')) + ' km)' : '') + '</span><span>' + rp(r.ongkir) + '</span></div>' : '') + (r.biaya ? '<div class="baris-info"><span class="redup-3">Biaya penanganan' + (r.metode ? ' · ' + h(r.metode.nama) : '') + '</span><span>' + rp(r.biaya) + '</span></div>' : '') + '</div>' +
          '<div class="baris-info b-sm redup-3"><span>' + (r.pengiriman === 'antar' ? 'Diantar ke: ' + h(r.alamat) : 'Ambil di toko') + '</span></div>' +
          '<div class="daftar" style="gap:6px">' + r.riwayat.slice().reverse().map(function (x) { return '<div class="baris-info" style="font-size:14px"><span>' + h(x.status) + (x.catatan ? ' <span class="redup">· ' + h(x.catatan) + '</span>' : '') + '</span><span class="redup">' + h(relatif(x.waktu)) + '</span></div>'; }).join('') + '</div>' +
          '<div class="kaki"><div><small>Total</small><b>' + rp(r.total) + '</b></div></div></div>';
      }).catch(galatKeToast);
    };
    ctx.on('submit', '#f-lc', function (e, f) { e.preventDefault(); lacak(f.querySelector('button')); });
    if (no && hp) ctx.nanti(function () { lacak(null); });
    var k = Data.intip('publik.katalog', {}); if (k) ctx.nanti(function () { CS.tampil(plusDari(k).cs); });
  }
});
