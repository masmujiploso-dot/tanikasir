/* =====================================================================
 * hal-publik.js — Layar sambutan/masuk, katalog publik & pesanan online,
 * lacak pesanan, dan verifikasi keaslian nota (tanpa login).
 * ===================================================================== */

/* ---------------- MASUK (layar sambutan) ---------------- */
Router.daftar('masuk', {
  judul: 'Masuk', publik: true, layout: 'polos', kerangka: 'polos',
  render: function (ctx) {
    if (Sesi.me && Sesi.boot) { location.replace('#/' + App.halamanAwal()); return; }
    API.hangatkan('masuk');                                          // bangunkan GAS selagi pengguna mengetik
    var t = (Sesi.boot && Sesi.boot.toko) || {}, nama = t.app_nama || 'TaniKasir', slide = 0;
    var SLIDE = [['Kebutuhan Tani Lengkap, Layanan Cepat', 'Kelola kasir, stok batch, dan piutang toko pertanian dalam satu aplikasi'],
      ['Stok Akurat, Bebas Selisih', 'Batch & kedaluwarsa keluar otomatis urut FIFO, dipakai 2–3 kasir bersamaan'],
      ['Piutang & Laporan Rapi', 'Cicilan, tutup shift, dan grafik penjualan bisa dipantau dari mana saja']];
    ctx.el.innerHTML = '<div class="masuk-hal"><section class="masuk-hero"><div class="masuk-logo"><div class="logo-kotak">' + ikon('daun') + '</div><b>' + h(nama) + '</b></div><div class="masuk-ilus">' + Gambar.hero() + '</div></section>' +
      '<form class="masuk-form" id="f-masuk" novalidate><h1 id="sl-j">' + SLIDE[0][0] + '</h1><p class="sub" id="sl-s">' + SLIDE[0][1] + '</p>' +
      '<div class="titik-nav" id="sl-t">' + SLIDE.map(function (s, i) { return '<i class="' + (i ? '' : 'aktif') + '" data-sl="' + i + '"></i>'; }).join('') + '</div>' +
      '<div class="medan"><label for="m-u">Nama Pengguna</label><div class="masukan">' + ikon('profil') + '<input id="m-u" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Masukkan nama pengguna" required></div></div>' +
      '<div class="medan"><label for="m-p">Kata Sandi</label><div class="masukan">' + ikon('kunci') + '<input id="m-p" name="sandi" type="password" autocomplete="current-password" placeholder="Masukkan kata sandi" required><button type="button" class="tbl-ikon polos" data-mata aria-label="Tampilkan sandi" style="width:36px;height:36px">' + ikon('mataTutup') + '</button></div></div>' +
      '<button class="tbl tbl-primer besar penuh" type="submit" id="b-masuk">Masuk</button>' +
      (DEMO ? '<div class="demo-akun"><b class="l-md">Mode demo — coba sebagai:</b><div class="chips">' + [['budi.owner', 'owner123', 'Owner'], ['siti.kasir', 'kasir123', 'Kasir'], ['hendra.gudang', 'gudang123', 'Admin Gudang']].map(function (a) { return '<button type="button" class="chip kecil garis" data-demo="' + a[0] + '|' + a[1] + '">' + a[2] + '</button>'; }).join('') + '</div><span class="b-sm redup">Data contoh tersimpan di peramban ini. Isi URL server di js/config.js untuk memakai Google Sheets. PIN Owner demo: 1234.</span></div>' : '') +
      '<a class="tautan" href="#/katalog" style="text-align:center">' + ikon('toko', 'ik-s') + ' Lihat katalog &amp; pesan online</a></form></div>';
    var putar = setInterval(function () { if (ctx.basi() || !document.getElementById('sl-j')) return clearInterval(putar); keSlide((slide + 1) % SLIDE.length); }, 5000);
    function keSlide(i) { slide = i; $('#sl-j').textContent = SLIDE[i][0]; $('#sl-s').textContent = SLIDE[i][1]; $$('#sl-t i').forEach(function (x, k) { x.classList.toggle('aktif', k === i); }); }
    ctx.on('click', '[data-sl]', function (e, t) { keSlide(+t.getAttribute('data-sl')); });
    ctx.on('click', '[data-mata]', function (e, t) { var i = $('#m-p'); i.type = i.type === 'password' ? 'text' : 'password'; t.innerHTML = ikon(i.type === 'password' ? 'mataTutup' : 'mata'); });
    ctx.on('click', '[data-demo]', function (e, t) { var p = t.getAttribute('data-demo').split('|'); $('#m-u').value = p[0]; $('#m-p').value = p[1]; $('#f-masuk').requestSubmit(); });
    ctx.on('submit', '#f-masuk', function (e) {
      e.preventDefault(); var u = $('#m-u').value.trim(), p = $('#m-p').value;
      if (!u || !p) { Toast.tampil('Isi nama pengguna dan kata sandi.', 'galat'); return; }
      sibuk($('#b-masuk'), App.masuk(u, p)).then(function () { clearInterval(putar); Toast.tampil('Selamat datang, ' + Sesi.me.nama); location.hash = '#/' + App.halamanAwal(); }).catch(galatKeToast);
    });
  }
});

/* ---------------- KATALOG PUBLIK & PESAN ONLINE (F-22) ---------------- */
var KeranjangPublik = {
  ambil: function () { return bacaLokal('tk_krj_publik', []); },
  simpan: function (a) { simpanLokal('tk_krj_publik', a); }
};
Router.daftar('katalog', {
  judul: 'Katalog', publik: true, layout: 'polos',
  render: function (ctx) {
    return Q('publik.katalog', {}, { ttl: 60000 }).then(function (k) {
      if (ctx.basi()) return;
      var t = k.toko || {};
      if (!k.aktif) { ctx.el.innerHTML = '<div class="kosong" style="min-height:90vh;align-content:center">' + ikon('toko') + '<b>Pemesanan online sedang ditutup</b><span>Silakan datang langsung ke ' + h(t.nama_toko) + ' atau hubungi ' + h(t.wa_toko || t.telp || '') + '.</span></div>'; return; }
      var st = HST.katalog = HST.katalog || { kat: '', q: '' }, pm = {}; k.produk.forEach(function (p) { pm[p.id] = p; });
      var hit = function () { return Hitung.keranjang(KeranjangPublik.ambil(), pm, k.diskon, { tanggal: k.tanggal }); };
      function kartu(p) { var s = p.satuan[0] || {}, d = Hitung.keranjang([{ kode_produk: p.id, satuan: s.nama_satuan, qty: 1 }], pm, k.diskon, { tanggal: k.tanggal }).baris[0] || {};
        var pct = d.bruto ? Math.round(d.diskon_auto / d.bruto * 100) : 0;
        return '<div class="kartu-produk" data-p="' + p.id + '"><div class="foto">' + (pct ? '<span class="diskon-badge">-' + pct + '%</span>' : '') + Gambar.produk(p) + (p.tersedia ? '' : '<div class="habis-tag">Stok habis</div>') + '</div><div class="nama">' + h(p.nama) + '</div><div class="satuan-baris"><span class="label-satuan">' + h(s.nama_satuan || '') + '</span></div>' +
          '<div class="bawah"><div>' + (pct ? '<div class="coret">' + rp(d.bruto) + '</div>' : '') + '<div class="harga">' + rp(d.subtotal || s.harga_eceran) + '</div></div><button class="tbl-plus" data-tambah="' + p.id + '" aria-label="Tambah ' + h(p.nama) + '"' + (p.tersedia ? '' : ' disabled') + '>' + ikon('tambah') + '</button></div></div>'; }
      function daftar() { var q = st.q.toLowerCase(); return k.produk.filter(function (p) { return (!st.kat || p.kategori === st.kat) && (!q || (p.nama + ' ' + p.kode + ' ' + p.merek).toLowerCase().indexOf(q) >= 0); }); }
      function gambarGrid() { var l = daftar(); $('#k-grid', ctx.el).innerHTML = l.length ? l.map(kartu).join('') : '<div class="kosong" style="grid-column:1/-1">' + ikon('cari') + '<b>Produk tidak ditemukan</b></div>'; $('#k-jml', ctx.el).textContent = l.length + ' produk'; }
      function bilah() { var hh = hit(), b = $('#k-bilah', ctx.el); if (!hh.baris.length) { b.hidden = true; return; } b.hidden = false; b.querySelector('b').textContent = rp(hh.total); b.querySelector('small').textContent = hh.baris.length + ' produk di keranjang'; }
      ctx.el.innerHTML = '<div class="kepala tetap" style="max-width:1100px;margin:0 auto"><div class="kepala-toko"><div class="pin">' + (t.logo_url ? '<img src="' + h(t.logo_url) + '" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:16px" referrerpolicy="no-referrer">' : ikon('pin')) + '</div><div style="min-width:0"><small>Pesan online di</small><b>' + h(t.nama_toko) + '</b></div></div><a class="tbl-ikon" href="#/lacak" aria-label="Lacak pesanan">' + ikon('truk') + '</a><a class="tbl-ikon" href="#/masuk" aria-label="Masuk karyawan">' + ikon('profil') + '</a></div>' +
        '<div class="isi-hal" style="max-width:1100px;padding-bottom:120px"><div style="padding-top:16px"><label class="cari"><span class="layar-pembaca">Cari</span>' + ikon('cari') + '<input id="k-q" placeholder="Cari produk atau merek" value="' + h(st.q) + '"></label></div>' +
        '<div class="bagian"><div class="carousel"><div class="banner"><div class="daun-bg"></div><div class="teks"><h2>' + h(t.promo_judul || 'Promo Pekan Ini') + '</h2><p>' + h(t.promo_sub || '') + '</p><a class="tbl tbl-putih" href="#k-grid">Belanja Sekarang</a></div><div class="gambar">' + Gambar.promo() + '</div></div></div></div>' +
        '<div class="bagian"><div class="bagian-judul"><h2>Belanja per Kategori</h2></div><div class="chips no-scroll" id="k-chips"><button class="chip' + (st.kat ? '' : ' aktif') + '" data-kat="">Semua</button>' + k.kategori.map(function (c) { return '<button class="chip' + (st.kat === c.nama ? ' aktif' : '') + '" data-kat="' + h(c.nama) + '">' + h(c.nama) + '</button>'; }).join('') + '</div></div>' +
        '<div class="bagian"><div class="bagian-judul"><h2>Produk</h2><span class="redup" id="k-jml"></span></div><div class="grid-produk" id="k-grid"></div></div>' +
        '<p class="redup b-sm" style="margin-top:24px;text-align:center">' + h(t.alamat || '') + (t.wa_toko ? ' · WA ' + h(t.wa_toko) : '') + '</p></div>' +
        '<div class="toast-lime" id="k-bilah" style="bottom:calc(16px + var(--aman-b))" hidden><div class="ikon">' + ikon('keranjang') + '</div><div style="flex:1"><b></b><small></small></div><button class="tbl" data-checkout>Pesan</button></div>';
      gambarGrid(); bilah();
      ctx.on('input', '#k-q', debounce(function (e) { st.q = e.target.value; gambarGrid(); }, 150));
      ctx.on('click', '[data-kat]', function (e, b) { st.kat = b.getAttribute('data-kat'); $$('[data-kat]', ctx.el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); gambarGrid(); });
      ctx.on('click', '[data-tambah]', function (e, b) { e.stopPropagation(); var p = pm[b.getAttribute('data-tambah')], a = KeranjangPublik.ambil(), s = p.satuan[0].nama_satuan, ada = a.filter(function (x) { return x.kode_produk === p.id && x.satuan === s; })[0]; if (ada) ada.qty++; else a.push({ kode_produk: p.id, satuan: s, qty: 1 }); KeranjangPublik.simpan(a); bilah(); Toast.tampil(p.nama + ' ditambahkan'); });
      ctx.on('click', '[data-p]', function (e, c) { if (e.target.closest('[data-tambah]')) return; var p = pm[c.getAttribute('data-p')]; lembarProdukPublik(p, pm, k, bilah); });
      ctx.on('click', '[data-checkout]', function () { lembarCheckout(pm, k, bilah); });
    });
  }
});
function lembarProdukPublik(p, pm, k, cb) {
  var s = p.satuan[0], qty = 1;
  var l = Lembar.buka({ judul: p.nama, isi: '<div class="kartu-produk" style="cursor:default;border:0;padding:0"><div class="foto" style="aspect-ratio:1.6">' + Gambar.produk(p) + '</div></div><p class="redup-3">' + h(p.deskripsi || '') + '</p>' +
    '<div class="medan"><span class="lbl">Pilih satuan</span><div class="chips bungkus" id="pp-s">' + p.satuan.map(function (x, i) { return '<button class="chip' + (i ? '' : ' aktif') + '" data-s="' + i + '">' + h(x.nama_satuan) + ' · ' + rp(x.harga_eceran) + '</button>'; }).join('') + '</div><span class="bantuan" id="pp-g"></span></div>' +
    '<div style="display:flex;justify-content:space-between;align-items:center"><span class="lbl t-md">Jumlah</span><div class="stepper pil"><button data-q="-1" aria-label="Kurangi">' + ikon('kurang') + '</button><input class="nilai" id="pp-q" value="1" inputmode="decimal" aria-label="Jumlah"><button class="plus-g" data-q="1" aria-label="Tambah">' + ikon('tambah') + '</button></div></div>',
    kaki: '<button class="tbl tbl-primer penuh" data-ok' + (p.tersedia ? '' : ' disabled') + '>' + ikon('keranjang', 'ik-s') + 'Tambah ke Keranjang</button>',
    onBuka: function (el, api) {
      var info = function () { el.querySelector('#pp-g').textContent = s.harga_grosir > 0 ? 'Harga grosir ' + rp(s.harga_grosir) + ' mulai ' + s.min_qty_grosir + ' ' + s.nama_satuan : ''; }; info();
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-s]'); if (b) { s = p.satuan[+b.getAttribute('data-s')]; $$('[data-s]', el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); info(); }
        var q = e.target.closest('[data-q]'); if (q) { qty = Math.max(1, (keAngka(el.querySelector('#pp-q').value) || 1) + +q.getAttribute('data-q')); el.querySelector('#pp-q').value = qty; }
        if (e.target.closest('[data-ok]')) { qty = keAngka(el.querySelector('#pp-q').value) || 1; var a = KeranjangPublik.ambil(); a.push({ kode_produk: p.id, satuan: s.nama_satuan, qty: qty }); KeranjangPublik.simpan(a); cb(); api.tutup(); Toast.tampil('Ditambahkan ke keranjang'); }
      });
    } });
}
function lembarCheckout(pm, k, cb) {
  var data = bacaLokal('tk_pembeli', {});
  var gambar = function () {
    var hh = Hitung.keranjang(KeranjangPublik.ambil(), pm, k.diskon, { tanggal: k.tanggal });
    return '<div class="daftar">' + hh.baris.map(function (b, i) { var p = pm[b.kode_produk]; return '<div class="item-keranjang"><div class="thumb">' + Gambar.produk(p) + '</div><div style="min-width:0"><div class="nm">' + h(b.nama) + '</div><div class="meta"><span class="label-satuan">' + h(b.satuan) + '</span></div><div class="bawah"><span class="hrg">' + rp(b.subtotal) + '</span><div class="stepper"><button data-cq="' + i + '|-1" aria-label="Kurangi">' + ikon('kurang') + '</button><span class="nilai">' + angkaID(b.qty) + '</span><button class="plus-g" data-cq="' + i + '|1" aria-label="Tambah">' + ikon('tambah') + '</button></div></div></div><span></span></div>'; }).join('') + '</div>' +
      (hh.total_diskon ? '<div class="baris-info"><span class="redup">Hemat promo</span><span class="lime-t">-' + rp(hh.total_diskon) + '</span></div>' : '') + '<div class="baris-info besar"><span>Total</span><span class="hijau">' + rp(hh.total) + '</span></div>' +
      '<form id="f-co" class="daftar" novalidate><div class="medan"><label>Nama</label><div class="masukan kecil"><input name="nama" value="' + h(data.nama || '') + '" required autocomplete="name"></div></div><div class="medan"><label>No. HP / WhatsApp</label><div class="masukan kecil"><input name="no_hp" inputmode="tel" value="' + h(data.no_hp || '') + '" placeholder="08xxxxxxxxxx" autocomplete="tel"></div></div>' +
      '<div class="medan"><label>Alamat (bila dikirim)</label><div class="masukan area"><textarea name="alamat" rows="2">' + h(data.alamat || '') + '</textarea></div></div><div class="medan"><label>Catatan</label><div class="masukan kecil"><input name="catatan" placeholder="mis. diambil sore"></div></div>' +
      '<input name="situs" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true"></form>';
  };
  Lembar.buka({ judul: 'Keranjang Pesanan', isi: gambar(), kaki: '<button class="tbl tbl-primer penuh" data-kirim>' + ikon('kirim', 'ik-s') + 'Kirim Pesanan</button>', onTutup: cb,
    onBuka: function (el, api) {
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-cq]'); if (b) { var p = b.getAttribute('data-cq').split('|'), a = KeranjangPublik.ambil(); a[+p[0]].qty += +p[1]; if (a[+p[0]].qty <= 0) a.splice(+p[0], 1); KeranjangPublik.simpan(a); if (!a.length) return api.tutup(); el.querySelector('.lembar-isi').innerHTML = gambar(); return; }
        var kb = e.target.closest('[data-kirim]'); if (!kb) return;
        var f = bacaForm(el.querySelector('#f-co')); simpanLokal('tk_pembeli', { nama: f.nama, no_hp: f.no_hp, alamat: f.alamat });
        sibuk(kb, T('publik.pesan', { pembeli: { nama: f.nama, no_hp: f.no_hp, alamat: f.alamat }, items: KeranjangPublik.ambil(), catatan: f.catatan, situs: f.situs })).then(function (r) {
          KeranjangPublik.simpan([]); api.tutup(); cb();
          Lembar.buka({ judul: 'Pesanan terkirim', isi: '<div class="kosong" style="padding:10px">' + ikon('cekBulat') + '<b>Nomor pesanan ' + h(r.no_pesanan) + '</b><span>Total ' + rp(r.total) + ' · status ' + h(r.status) + '</span></div>' +
            '<div class="kartu rapat"><b class="t-md">Cara bayar</b><p class="redup-3" style="margin-top:6px">Transfer ke ' + h(r.rekening || '-') + (r.qris_url ? ' atau pindai QRIS di bawah.' : '.') + ' Toko akan mengonfirmasi lewat WhatsApp.</p>' + (r.qris_url ? '<img src="' + h(r.qris_url) + '" alt="QRIS toko" style="max-width:220px;margin:12px auto 0;border-radius:12px" referrerpolicy="no-referrer">' : '') + '</div>',
            kaki: (r.wa_toko ? '<a class="tbl tbl-garis" target="_blank" rel="noopener" href="https://wa.me/' + h(String(r.wa_toko).replace(/^0/, '62')) + '?text=' + encodeURIComponent('Halo, saya sudah memesan ' + r.no_pesanan + ' (' + rp(r.total) + ').') + '">' + ikon('pesan', 'ik-s') + 'WhatsApp Toko</a>' : '') + '<a class="tbl tbl-primer" href="#/lacak/' + h(r.no_pesanan) + '">' + ikon('truk', 'ik-s') + 'Lacak</a>' });
        }).catch(function (e) { tandaiGalat(el.querySelector('#f-co'), e); });
      });
    } });
}

/* ---------------- LACAK PESANAN ---------------- */
Router.daftar('lacak', {
  judul: 'Lacak Pesanan', publik: true, layout: 'polos',
  render: function (ctx) {
    var pembeli = bacaLokal('tk_pembeli', {});
    ctx.el.innerHTML = '<div class="kepala tetap"><a class="tbl-ikon" href="#/katalog" aria-label="Kembali">' + ikon('kembali') + '</a><div class="judul tengah">Lacak Pesanan</div><span style="width:44px"></span></div>' +
      '<div class="isi-hal" style="max-width:640px;padding-top:20px;display:grid;gap:16px"><form class="kartu daftar" id="f-lc"><div class="medan"><label>Nomor pesanan</label><div class="masukan kecil"><input name="no" value="' + h(ctx.param || '') + '" placeholder="ORD-2026-001" autocapitalize="characters"></div></div><div class="medan"><label>No. HP saat memesan</label><div class="masukan kecil"><input name="no_hp" inputmode="tel" value="' + h(pembeli.no_hp || '') + '"></div></div><button class="tbl tbl-primer">' + ikon('cari', 'ik-s') + 'Lacak</button></form><div id="lc-hasil"></div></div>';
    var lacak = function (btn) { var f = bacaForm($('#f-lc', ctx.el)); return sibuk(btn, T('publik.lacak', { no: f.no, no_hp: f.no_hp })).then(function (r) {
      var urut = ['Menunggu Bayar', 'Dikemas', 'Selesai'], i = urut.indexOf(r.status);
      $('#lc-hasil', ctx.el).innerHTML = '<div class="kartu-daftar"><div class="baris-atas"><span class="id">#' + h(r.no) + '</span>' + chipStatusPesanan(r.status) + '</div><div class="ringkas">' + r.items.map(function (x) { return h(x.nama) + ' (' + angkaID(x.qty) + ' ' + h(x.satuan) + ')'; }).join(', ') + '</div>' +
        '<div style="display:flex;gap:8px;margin:6px 0">' + urut.map(function (s, k) { return '<div style="flex:1;height:6px;border-radius:3px;background:' + (r.status === 'Dibatalkan' ? 'var(--bahaya-bg)' : k <= i ? 'var(--primer)' : 'var(--abu-2)') + '"></div>'; }).join('') + '</div>' +
        (r.siap ? '<span class="stat stat-lime">' + ikon('cek', 'ik-xs') + 'Siap diambil/dikirim</span>' : '') +
        '<div class="daftar" style="gap:6px">' + r.riwayat.slice().reverse().map(function (x) { return '<div class="baris-info" style="font-size:14px"><span>' + h(x.status) + '</span><span class="redup">' + h(relatif(x.waktu)) + '</span></div>'; }).join('') + '</div>' +
        '<div class="kaki"><div><small>Total Belanja</small><b>' + rp(r.total) + '</b></div></div></div>';
    }).catch(galatKeToast); };
    ctx.on('submit', '#f-lc', function (e, f) { e.preventDefault(); lacak(f.querySelector('button')); });
    if (ctx.param && pembeli.no_hp) ctx.nanti(function () { lacak(null); });
  }
});

/* ---------------- VERIFIKASI KEASLIAN (QR) ---------------- */
Router.daftar('v', {
  judul: 'Verifikasi Nota', publik: true, layout: 'polos',
  render: function (ctx) {
    return T('publik.verifikasi', { kode: ctx.param }).then(function (d) {
      if (ctx.basi()) return;
      ctx.el.innerHTML = '<div class="isi-hal" style="max-width:520px;min-height:92vh;display:grid;align-content:center;gap:16px"><div class="kartu bayang" style="display:grid;gap:12px;text-align:center;justify-items:center;padding:30px">' +
        (d.valid ? '<div class="kpi-baris" style="padding:0"><div class="ikon-k" style="background:var(--aksen-cerah);color:var(--primer-tua)">' + ikon('perisai', 'ik-l') + '</div></div><span class="stat stat-lime">ASLI · TERDAFTAR</span><h1 class="h-md">' + h(d.jenis) + ' ' + h(d.no_nota) + '</h1><p class="redup-3">' + h(d.toko) + '</p>' +
          '<div style="width:100%;text-align:left;display:grid;gap:4px">' + '<div class="baris-info"><span class="redup">Tanggal</span><span>' + h(tglID(d.tanggal)) + ' ' + jamID(d.tanggal) + '</span></div>' + (d.total !== undefined ? '<div class="baris-info"><span class="redup">Total</span><b>' + rp(d.total) + '</b></div>' : '') + (d.pelanggan ? '<div class="baris-info"><span class="redup">Pelanggan</span><span>' + h(d.pelanggan) + '</span></div>' : '') + '<div class="baris-info"><span class="redup">Status</span><span>' + h(d.status) + '</span></div>' + (d.hash ? '<div class="b-sm redup" style="word-break:break-all">SHA-256 PDF: ' + h(d.hash) + '</div>' : '') + '</div>'
          : '<div class="kpi-baris" style="padding:0"><div class="ikon-k" style="background:var(--bahaya-bg);color:var(--bahaya-tua)">' + ikon('awas', 'ik-l') + '</div></div><span class="stat stat-merah">TIDAK DIKENAL</span><h1 class="h-md">Dokumen tidak terverifikasi</h1><p class="redup-3">Kode tidak cocok dengan data ' + h(d.toko || 'toko') + '. Mohon konfirmasi langsung ke toko.</p>') +
        '</div><a class="tautan" href="#/katalog" style="text-align:center">Kunjungi katalog toko</a></div>';
    });
  }
});
function chipStatusPesanan(s) { var k = { 'Menunggu Bayar': 'stat-merah', 'Dikemas': 'stat-mint', 'Selesai': 'stat-lime', 'Dibatalkan': 'stat-merah' }[s] || 'stat-abu'; return '<span class="stat ' + k + '">' + h(s) + '</span>'; }
