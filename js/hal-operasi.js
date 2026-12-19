/* =====================================================================
 * hal-operasi.js — Pesanan online & riwayat nota, Piutang, Stok & Gudang
 * (stok, barang masuk, batch & kedaluwarsa, produk, mutasi), Tutup Shift.
 * ===================================================================== */
function kepalaHal(judul, kembali, kanan, opsi) {
  opsi = opsi || {};
  return '<header class="kepala"><a class="tbl-ikon polos" href="' + (kembali || '#/' + App.halamanAwal()) + '" aria-label="Kembali">' + ikon('kembali') + '</a><div class="judul' + (opsi.tengah ? ' tengah' : '') + '">' + h(judul) + '</div><div class="aksi">' + (kanan || '') + '</div></header>' +
    '<div class="isi-hal hanya-desktop"><div class="judul-hal"><div><h1>' + h(opsi.judulD || judul) + (opsi.lencanaD || '') + '</h1>' + (opsi.sub ? '<p>' + h(opsi.sub) + '</p>' : '') + '</div>' + (opsi.kananD !== undefined ? opsi.kananD : (kanan || '')) + '</div></div>';
}
function chipStatusPiutang(s) { var k = { 'Belum Lunas': 'stat-merah', 'Sebagian': 'stat-merah', 'Lunas': 'stat-mint', 'Dihapuskan': 'stat-abu', 'Dibatalkan': 'stat-abu' }[s] || 'stat-abu'; return '<span class="stat ' + k + '" style="' + (s === 'Sebagian' ? 'background:#FDE2DC;color:#8A2B1A' : '') + '">' + h(s) + '</span>'; }
function chipStatusNota(s) { var k = { Lunas: 'stat-lime', Piutang: 'stat-merah', Sebagian: 'stat-merah', Batal: 'stat-abu', Dibatalkan: 'stat-abu', Dikemas: 'stat-mint', Pesanan: 'stat-kuning' }[s] || 'stat-abu'; return '<span class="stat ' + k + '">' + h(s === 'Piutang' || s === 'Sebagian' ? 'Tempo' : s) + '</span>'; }

/* ================================================================
 * PESANAN: Online + Riwayat Nota
 * ================================================================ */
Router.daftar('pesanan', {
  judul: 'Pesanan', nav: 'pesanan',
  muat: function (q) { return (q && q.tab === 'riwayat') ? [['transaksi.list', { dari: tambahHari(tglISO(), -6), sampai: tglISO() }]] : [['pesanan.list', {}]]; },
  render: function (ctx) {
    var st = HST.pesanan = HST.pesanan || { tab: 'online', status: '', q: '' }; if (ctx.q.tab) st.tab = ctx.q.tab;
    if (Sesi.peran() === 'GUDANG') st.tab = 'online';
    var tabs = Sesi.peran() !== 'GUDANG' ? '<div class="segmen" style="margin:16px 0 4px"><button class="' + (st.tab === 'online' ? 'aktif' : '') + '" data-tab="online">' + ikon('truk', 'ik-s') + 'Pesanan Online</button><button class="' + (st.tab === 'riwayat' ? 'aktif' : '') + '" data-tab="riwayat">' + ikon('riwayat', 'ik-s') + 'Riwayat Nota</button></div>' : '';
    var kanan = '<button class="tbl-ikon polos" data-cari-tog aria-label="Cari">' + ikon('cari') + '</button><a class="tbl-ikon polos" href="#/piutang" aria-label="Piutang">' + ikon('dompet') + '</a>';
    if (st.tab === 'riwayat') return renderRiwayat(ctx, st, tabs, kanan);
    return Q('pesanan.list', {}).then(function (list) {
      if (ctx.basi()) return;
      var statusL = ['', 'Menunggu Verifikasi', 'Menunggu Bayar', 'Dikemas', 'Dikirim', 'Menunggu Pembayaran', 'Selesai', 'Dibatalkan'];
      var isi = function () {
        var q = st.q.toLowerCase(), l = list.filter(function (x) { return (!st.status || x.status === st.status) && (!q || (x.id + ' ' + x.pembeli + ' ' + x.no_hp).toLowerCase().indexOf(q) >= 0); });
        if (!l.length) return '<div class="kosong">' + ikon('pesanan') + '<b>Belum ada pesanan</b><span>Pesanan dari katalog online (' + h(location.origin + location.pathname) + '#/katalog) akan muncul di sini.</span></div>';
        return '<div class="daftar dua">' + l.map(function (x) {
          var ik = { 'Dikemas': 'paket', 'Dikirim': 'truk', 'Menunggu Bayar': 'jam', 'Menunggu Verifikasi': 'dompet', 'Menunggu Pembayaran': 'jamPasir', 'Selesai': 'cekBulat', 'Dibatalkan': 'pesanan' }[x.status] || 'pesanan';
          return '<div class="kartu-daftar"><div class="baris-atas"><span class="id">#' + h(x.id) + '</span>' + chipStatusPesanan(x.status) + '</div><div class="nama">' + h(x.pembeli) + (x.siap ? ' <span class="stat stat-lime" style="vertical-align:3px">Siap</span>' : '') + '</div><div class="ringkas">' + x.items.map(function (i) { return h(i.nama) + ' (' + angkaID(i.qty) + ' ' + h(i.satuan.toLowerCase()) + ')'; }).join(', ') + '</div>' + (window.infoPesananPlus ? infoPesananPlus(x) : '') +
            '<div class="kaki"><div><small>Total Belanja</small><b>' + rp(x.total) + '</b></div><button class="tbl-lacak" data-pesanan="' + x.id + '">' + ikon(ik) + 'Track / Detail</button></div></div>';
        }).join('') + '</div>';
      };
      ctx.el.innerHTML = kepalaHal('Pesanan Online', '#/' + App.halamanAwal(), kanan, { judulD: 'Pesanan', sub: 'Pesanan online dari katalog publik & riwayat nota kasir.', kananD: '' }) +
        '<div class="isi-hal">' + tabs + '<label class="cari" id="ps-cari" style="margin-top:14px;height:52px"' + (st.q ? '' : ' hidden') + '>' + ikon('cari') + '<input id="ps-q" placeholder="Cari no pesanan / pembeli" value="' + h(st.q) + '"></label>' +
        '<div class="chips no-scroll" style="margin:16px 0 18px">' + statusL.map(function (s) { var n = s ? list.filter(function (x) { return x.status === s; }).length : list.length; return '<button class="chip' + (st.status === s ? ' aktif' : '') + '" data-status="' + h(s) + '">' + (s || 'Semua') + (n && s ? ' · ' + n : '') + '</button>'; }).join('') + '</div><div id="ps-isi">' + isi() + '</div></div>';
      ctx.on('click', '[data-status]', function (e, b) { st.status = b.getAttribute('data-status'); $$('[data-status]', ctx.el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); $('#ps-isi', ctx.el).innerHTML = isi(); });
      ctx.on('click', '[data-cari-tog]', function () { var c = $('#ps-cari', ctx.el); c.hidden = !c.hidden; if (!c.hidden) c.querySelector('input').focus(); });
      ctx.on('input', '#ps-q', debounce(function (e) { st.q = e.target.value; $('#ps-isi', ctx.el).innerHTML = isi(); }, 150));
      ctx.on('click', '[data-pesanan]', function (e, b) { lembarPesanan(list.filter(function (x) { return x.id === b.getAttribute('data-pesanan'); })[0], ctx); });
      pasangTab(ctx);
    });
  }
});
function pasangTab(ctx) { ctx.on('click', '[data-tab]', function (e, b) { HST.pesanan.tab = b.getAttribute('data-tab'); location.hash = '#/pesanan?tab=' + HST.pesanan.tab; }); }
function lembarPesanan(x, ctx) {
  var peran = Sesi.peran(), kurang = Math.max(0, x.total - x.dibayar), metode = 'transfer';
  var langkah = { 'Menunggu Bayar': 'Dikemas', 'Dikemas': 'Selesai' }[x.status];
  var isi = '<div class="baris-info"><span class="id redup-3">#' + h(x.id) + '</span>' + chipStatusPesanan(x.status) + '</div>' +
    '<div class="kartu rapat"><b class="t-md">' + h(x.pembeli) + '</b><div class="redup-3 b-sm" style="margin-top:4px">' + h(x.no_hp) + (x.alamat ? ' · ' + h(x.alamat) : '') + '</div>' + (x.catatan ? '<div class="b-sm" style="margin-top:6px">Catatan: ' + h(x.catatan) + '</div>' : '') +
    '<div class="tbl-row" style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><a class="tbl tbl-garis mini" target="_blank" rel="noopener" href="https://wa.me/' + h(String(x.no_hp).replace(/^0/, '62')) + '?text=' + encodeURIComponent('Halo ' + x.pembeli + ', pesanan ' + x.id + ' (' + rp(x.total) + ') status: ' + x.status + '.') + '">' + ikon('pesan', 'ik-xs') + 'WhatsApp</a><button class="tbl tbl-garis mini" data-slip>' + ikon('printer', 'ik-xs') + 'Cetak Slip</button></div></div>' +
    '<div class="daftar" style="gap:6px">' + x.items.map(function (i) { return '<div class="baris-info"><span>' + h(i.nama) + ' <span class="redup">× ' + angkaID(i.qty) + ' ' + h(i.satuan) + '</span></span><span class="angka">' + rp(i.subtotal) + '</span></div>'; }).join('') +
    '<div class="sekat"></div><div class="baris-info besar"><span>Total</span><span>' + rp(x.total) + '</span></div><div class="baris-info"><span class="redup">Sudah dibayar</span><span class="angka">' + rp(x.dibayar) + '</span></div></div>' +
    '<div><span class="l-md redup-3">Riwayat</span>' + x.riwayat.slice().reverse().map(function (r) { return '<div class="baris-info" style="font-size:13.5px"><span>' + h(r.status) + ' <span class="redup">· ' + h(r.oleh) + '</span></span><span class="redup">' + h(relatif(r.waktu)) + '</span></div>'; }).join('') + '</div>' +
    (langkah && peran !== 'GUDANG' && kurang > 0 ? '<div class="kartu rapat" style="display:grid;gap:10px"><b class="t-md">Catat pembayaran ' + rp(kurang) + '</b><div class="chips">' + ['transfer', 'qris', 'tunai', 'ewallet'].map(function (k) { return '<button class="chip kecil' + (k === metode ? ' aktif' : '') + '" data-pm="' + k + '">' + LABEL_METODE[k] + '</button>'; }).join('') + '</div><div class="masukan kecil">' + ikon('pagar', 'ik-s') + '<input id="lp-ref" placeholder="No. referensi (opsional)"></div><label class="cek"><input type="checkbox" id="lp-bayar" ' + (langkah === 'Selesai' ? 'checked' : '') + '> Pembeli sudah membayar</label></div>' : '');
  var kaki = '';
  if (peran === 'GUDANG') kaki = x.status === 'Dikemas' ? '<button class="tbl tbl-aksen penuh" data-siap>' + ikon('cek', 'ik-s') + (x.siap ? 'Batalkan tanda siap' : 'Tandai siap diambil/dikirim') + '</button>' : '<button class="tbl tbl-garis penuh" data-tutup>Tutup</button>';
  else if (langkah) kaki = '<button class="tbl tbl-bahaya" data-batal>Batalkan</button><button class="tbl tbl-primer" data-lanjut>' + (langkah === 'Dikemas' ? ikon('paket', 'ik-s') + 'Konfirmasi &amp; Kemas' : ikon('cekBulat', 'ik-s') + 'Selesaikan Pesanan') + '</button>';
  else kaki = '<a class="tbl tbl-garis penuh" href="#/nota/' + encodeURIComponent(x.id) + '">' + ikon('dokumen', 'ik-s') + 'Lihat Nota</a>';
  Lembar.buka({ judul: 'Detail Pesanan', isi: isi, kaki: kaki, onBuka: function (el, api) {
    el.addEventListener('click', function (e) {
      var pm = e.target.closest('[data-pm]'); if (pm) { metode = pm.getAttribute('data-pm'); $$('[data-pm]', el).forEach(function (q) { q.classList.toggle('aktif', q === pm); }); }
      if (e.target.closest('[data-slip]')) { T('transaksi.detail', { no_nota: x.id }).then(function (n) { var d = Struk.dataNota(n, toko()); d.STATUS = x.status.toUpperCase(); d.CATATAN = x.catatan; Struk.cetak(Struk.template('PESANAN') || Struk.template('STRUK'), d, {}); }).catch(galatKeToast); }
      var s = e.target.closest('[data-siap]'); if (s) sibuk(s, T('pesanan.siap', { id: x.id, siap: x.siap ? 0 : 1 })).then(function () { api.tutup(); Toast.tampil('Status siap diperbarui'); ctx.muatUlang(); }).catch(galatKeToast);
      var b = e.target.closest('[data-batal]'); if (b) konfirmasi('Batalkan pesanan ' + x.id + '?', 'Stok yang sudah dipotong akan dikembalikan.', { input: 'Alasan', ya: 'Batalkan', bahaya: true }).then(function (al) { if (!al) return; sibuk(b, T('pesanan.status', { id: x.id, status: 'Dibatalkan', catatan: al })).then(function () { api.tutup(); Toast.tampil('Pesanan dibatalkan'); ctx.muatUlang(); }).catch(galatKeToast); });
      var l = e.target.closest('[data-lanjut]'); if (l) {
        var cb = el.querySelector('#lp-bayar'), bayar = cb && cb.checked ? [{ metode: metode, nominal: kurang, no_referensi: (el.querySelector('#lp-ref') || {}).value || '' }] : [];
        (bayar.some(function (b) { return b.metode === 'tunai'; }) ? pastikanShift() : Promise.resolve(true)).then(function (ok) { if (!ok) return;
          sibuk(l, T('pesanan.status', { id: x.id, status: langkah, pembayaran: bayar })).then(function () { api.tutup(); Toast.tampil('Pesanan ' + x.id + ' → ' + langkah); ctx.muatUlang(); }).catch(galatKeToast); });
      }
    });
  } });
}
function renderRiwayat(ctx, st, tabs, kanan) {
  st.dari = st.dari || tambahHari(tglISO(), -6); st.sampai = st.sampai || tglISO();
  return Q('transaksi.list', { dari: st.dari, sampai: st.sampai }).then(function (list) {
    if (ctx.basi()) return;
    var isi = function () {
      var q = st.q.toLowerCase(), l = list.filter(function (t) { return !q || (t.no_nota + ' ' + t.pelanggan + ' ' + t.kasir).toLowerCase().indexOf(q) >= 0; });
      if (!l.length) return '<div class="kosong">' + ikon('riwayat') + '<b>Tidak ada transaksi</b><span>Ubah rentang tanggal atau kata pencarian.</span></div>';
      if (LEBAR.matches) return '<div class="kartu" style="padding:0;overflow:hidden"><div class="tabel-wadah"><table class="tabel"><thead><tr><th>No. Nota</th><th>Waktu</th><th>Kasir</th><th>Pelanggan</th><th>Metode</th><th class="kanan">Total</th><th>Status</th></tr></thead><tbody>' + l.map(function (t) { return '<tr class="klik" data-nota="' + h(t.no_nota) + '"><td class="tebal">#' + h(t.no_nota) + '</td><td>' + h(relatif(t.tanggal)) + '</td><td>' + h(t.kasir) + '</td><td>' + h(t.pelanggan) + '</td><td>' + t.metode.map(function (m) { return '<span class="label-sku">' + LABEL_METODE[m] + '</span>'; }).join(' ') + '</td><td class="kanan tebal">' + rp(t.total) + '</td><td>' + chipStatusNota(t.status) + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
      return '<div class="daftar">' + l.map(function (t) { return '<a class="kartu-daftar" href="#/nota/' + encodeURIComponent(t.no_nota) + '" style="gap:6px"><div class="baris-atas"><span class="id">#' + h(t.no_nota) + '</span>' + chipStatusNota(t.status) + '</div><div class="nama" style="font-size:17px">' + h(t.pelanggan) + '</div><div class="ringkas b-sm">' + h(relatif(t.tanggal)) + ' · ' + h(t.kasir) + ' · ' + t.metode.map(function (m) { return LABEL_METODE[m]; }).join(', ') + '</div><div class="kaki" style="padding-top:10px"><b style="font-size:21px">' + rp(t.total) + '</b>' + ikon('kanan') + '</div></a>'; }).join('') + '</div>';
    };
    ctx.el.innerHTML = kepalaHal('Riwayat Nota', '#/' + App.halamanAwal(), kanan, { judulD: 'Pesanan', sub: 'Cetak ulang nota dan bagikan via WhatsApp/PDF (F-10).', kananD: '' }) +
      '<div class="isi-hal">' + tabs + '<div style="display:flex;gap:10px;flex-wrap:wrap;margin:16px 0"><label class="cari putih" style="flex:1;min-width:220px;height:52px">' + ikon('cari') + '<input id="rw-q" placeholder="Cari nota, pelanggan, kasir" value="' + h(st.q) + '"></label>' +
      '<div class="masukan kecil putih" style="width:auto">' + ikon('kalender', 'ik-s') + '<input type="date" id="rw-d" value="' + st.dari + '" aria-label="Dari"></div><div class="masukan kecil putih" style="width:auto"><input type="date" id="rw-s" value="' + st.sampai + '" aria-label="Sampai"></div></div><div id="rw-isi">' + isi() + '</div></div>';
    ctx.on('input', '#rw-q', debounce(function (e) { st.q = e.target.value; $('#rw-isi', ctx.el).innerHTML = isi(); }, 150));
    ctx.on('change', '#rw-d', function (e) { st.dari = e.target.value; ctx.muatUlang(); });
    ctx.on('change', '#rw-s', function (e) { st.sampai = e.target.value; ctx.muatUlang(); });
    ctx.on('click', '[data-nota]', function (e, r) { location.hash = '#/nota/' + encodeURIComponent(r.getAttribute('data-nota')); });
    pasangTab(ctx);
  });
}

/* ================================================================
 * PIUTANG (Owner & Kasir)
 * ================================================================ */
Router.daftar('piutang', {
  judul: 'Piutang', peran: ['OWNER', 'KASIR'], nav: 'pesanan', navD: 'piutang',
  muat: function () { return [['piutang.list', {}]]; },
  render: function (ctx) {
    return Q('piutang.list', {}).then(function (d) {
      if (ctx.basi()) return;
      var st = HST.piutang = HST.piutang || { f: '', q: '' }; if (ctx.q.f) st.f = ctx.q.f;
      var owner = Sesi.peran() === 'OWNER', r = d.ringkasan;
      var filter = [['', 'Semua'], ['Belum Lunas', 'Belum Lunas'], ['Sebagian', 'Sebagian'], ['tempo', 'Jatuh Tempo'], ['Lunas', 'Lunas']];
      var isi = function () {
        var q = st.q.toLowerCase(), l = d.daftar.filter(function (x) { return (!st.f || (st.f === 'tempo' ? x.tempo : x.status === st.f)) && (!q || (x.pelanggan + ' ' + x.no_nota + ' ' + x.kelompok).toLowerCase().indexOf(q) >= 0); });
        if (!l.length) return '<div class="kosong">' + ikon('dompet') + '<b>Tidak ada piutang</b><span>Piutang tercatat saat transaksi memakai metode Piutang.</span></div>';
        return '<div class="daftar dua">' + l.map(function (x) {
          var aktif = x.status === 'Belum Lunas' || x.status === 'Sebagian';
          var tgl = x.status === 'Lunas' ? '<div class="tgl-tempo" style="color:var(--sukses)">' + ikon('cekBulat', 'ik-xs') + 'Lunas</div>' : '<div class="tgl-tempo' + (x.terlambat ? ' telat' : '') + '">' + ikon(x.terlambat ? 'jam' : 'kalender', 'ik-xs') + 'Jatuh Tempo: ' + h(tglID(x.jatuh_tempo)) + (x.terlambat ? ' (lewat ' + Math.abs(x.hari_lagi) + ' hr)' : x.hari_lagi === 0 ? ' (hari ini)' : '') + '</div>';
          return '<div class="kartu-daftar"><div class="baris-atas"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;min-width:0"><span class="nama">' + h(x.pelanggan) + '</span><span class="label-sku">#' + h(x.no_nota.replace(/^TRX-\d{4}/, 'TK-')) + '</span></div>' + chipStatusPiutang(x.status) + '</div>' + tgl +
            '<div class="kaki"><div><small>Sisa Tagihan</small><b style="color:var(--teks)">' + rp(x.sisa) + '</b></div><div style="display:flex;gap:8px">' +
            (aktif ? '<button class="tbl tbl-abu" data-hapuskan="' + x.id + '" style="height:60px;padding:0 16px;line-height:17px;font-size:14px"' + (owner ? '' : ' disabled title="Khusus Owner"') + '>' + ikon(owner ? 'sapu' : 'kunci', 'ik-xs') + 'Hapuskan<br>Tagihan</button><button class="tbl tbl-primer" data-cicil="' + x.id + '" style="height:60px;padding:0 22px;line-height:20px">Catat<br>Cicilan</button>' : '<button class="tbl tbl-abu" data-riwayat="' + x.id + '">Lihat Riwayat</button>') + '</div></div></div>';
        }).join('') + '</div>';
      };
      var kpi = function (ik, bg, warna, label, nilai) { return '<div class="kartu kpi-baris"><div class="ikon-k" style="background:' + bg + ';color:' + warna + '">' + ikon(ik, 'ik-l') + '</div><div><small>' + label + '</small><b>' + nilai + '</b></div></div>'; };
      ctx.el.innerHTML = kepalaHal('Manajemen Piutang', '#/pesanan', '<button class="tbl-ikon polos" data-notif aria-label="Notifikasi">' + ikon('lonceng') + (r.jatuh_tempo ? '<span class="titik merah"></span>' : '') + '</button>', { tengah: true, sub: 'Tagihan pelanggan, cicilan, dan jatuh tempo.' }) +
        '<div class="isi-hal"><div style="display:grid;gap:14px;padding-top:18px" class="kpi-3">' + kpi('dompet', 'var(--primer)', '#fff', 'Total Piutang', rp(r.total)) + kpi('kalender', 'var(--aksen-cerah)', 'var(--primer-tua)', 'Jatuh Tempo', rp(r.jatuh_tempo)) + kpi('pengguna', 'var(--primer-tua)', '#fff', 'Pelanggan', angkaID(r.pelanggan)) + '</div>' +
        '<label class="cari" style="margin-top:18px">' + ikon('cari') + '<input id="pt-q" placeholder="Cari nama pelanggan atau nomor nota (#TK-)" value="' + h(st.q) + '"></label>' +
        '<div class="chips no-scroll" style="margin:16px 0 18px">' + filter.map(function (f) { return '<button class="chip' + (st.f === f[0] ? ' aktif' : '') + '" data-f="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div><div id="pt-isi">' + isi() + '</div></div>';
      ctx.on('input', '#pt-q', debounce(function (e) { st.q = e.target.value; $('#pt-isi', ctx.el).innerHTML = isi(); }, 150));
      ctx.on('click', '[data-f]', function (e, b) { st.f = b.getAttribute('data-f'); $$('[data-f]', ctx.el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); $('#pt-isi', ctx.el).innerHTML = isi(); });
      ctx.on('click', '[data-cicil]', function (e, b) { lembarCicil(d.daftar.filter(function (x) { return x.id === b.getAttribute('data-cicil'); })[0], ctx); });
      ctx.on('click', '[data-riwayat]', function (e, b) { lembarRiwayatPiutang(b.getAttribute('data-riwayat'), ctx); });
      ctx.on('click', '[data-hapuskan]', function (e, b) { var x = d.daftar.filter(function (y) { return y.id === b.getAttribute('data-hapuskan'); })[0];
        konfirmasi('Hapuskan tagihan ' + x.pelanggan + '?', 'Sisa ' + rp(x.sisa) + ' dihapuskan (write-off). Tercatat di log aktivitas.', { input: 'Alasan penghapusan', ya: 'Hapuskan', bahaya: true }).then(function (al) { if (!al) return; sibuk(b, T('piutang.hapuskan', { id: x.id, alasan: al })).then(function () { Toast.tampil('Tagihan dihapuskan'); ctx.muatUlang(); }).catch(galatKeToast); }); });
      ctx.on('click', '.kartu-daftar .nama', function (e, n) { var b = n.closest('.kartu-daftar').querySelector('[data-cicil],[data-riwayat]'); if (b) lembarRiwayatPiutang(b.getAttribute('data-cicil') || b.getAttribute('data-riwayat'), ctx); });
    });
  }
});
function lembarCicil(x, ctx) {
  var metode = 'tunai';
  Lembar.buka({ judul: 'Catat Cicilan', isi: '<div class="kartu rapat"><b class="t-md">' + h(x.pelanggan) + '</b><div class="redup-3 b-sm">Nota ' + h(x.no_nota) + ' · Jatuh tempo ' + h(tglID(x.jatuh_tempo)) + '</div><div class="baris-info"><span class="redup">Total tagihan</span><span class="angka">' + rp(x.total) + '</span></div><div class="baris-info"><span class="redup">Sudah dibayar</span><span class="angka">' + rp(x.dibayar) + '</span></div><div class="baris-info besar"><span>Sisa</span><span class="hijau">' + rp(x.sisa) + '</span></div></div>' +
    '<form id="f-cc" class="daftar" novalidate><div class="medan"><label>Nominal cicilan</label><div class="masukan besar"><span class="awalan">Rp</span><input name="nominal" inputmode="numeric" autofocus></div><div class="chips"><button type="button" class="chip kecil lime" data-isi="' + x.sisa + '">Lunasi ' + rp(x.sisa) + '</button><button type="button" class="chip kecil lime" data-isi="' + Math.round(x.sisa / 2 / 1000) * 1000 + '">Setengah</button></div></div>' +
    '<div class="medan"><span class="lbl">Metode</span><div class="chips">' + ['tunai', 'qris', 'transfer', 'ewallet'].map(function (k) { return '<button type="button" class="chip kecil' + (k === 'tunai' ? ' aktif' : '') + '" data-m="' + k + '">' + LABEL_METODE[k] + '</button>'; }).join('') + '</div></div><div class="medan"><label>No. referensi (non-tunai)</label><div class="masukan kecil"><input name="no_referensi"></div></div></form>',
    kaki: '<button class="tbl tbl-primer penuh" data-ok>' + ikon('koin', 'ik-s') + 'Simpan &amp; Cetak Kwitansi</button>',
    onBuka: function (el, api) {
      var inp = el.querySelector('[name=nominal]'); inp.oninput = function () { var n = keAngka(inp.value); inp.value = n ? rp(n, true) : ''; };
      el.addEventListener('click', function (e) {
        var i = e.target.closest('[data-isi]'); if (i) inp.value = rp(+i.getAttribute('data-isi'), true);
        var m = e.target.closest('[data-m]'); if (m) { metode = m.getAttribute('data-m'); $$('[data-m]', el).forEach(function (q) { q.classList.toggle('aktif', q === m); }); }
        var ok = e.target.closest('[data-ok]'); if (!ok) return;
        var f = bacaForm(el.querySelector('#f-cc'));
        (metode === 'tunai' ? pastikanShift() : Promise.resolve(true)).then(function (lanjut) { if (!lanjut) return;
          sibuk(ok, T('piutang.cicil', { id: x.id, nominal: keAngka(f.nominal), metode: metode, no_referensi: f.no_referensi })).then(function (r) {
            api.tutup(); Toast.tampil('Cicilan tercatat. Sisa ' + rp(r.sisa));
            var t = toko(), k = Object.assign({ TOKO_NAMA: t.nama_toko, TOKO_ALAMAT: t.alamat }, r.kwitansi); k.TANGGAL = String(k.TANGGAL).slice(0, 16);
            Struk.cetak(Struk.template('CICILAN'), k, {}).catch(function () { });
            ctx.muatUlang();
          }).catch(function (er) { tandaiGalat(el.querySelector('#f-cc'), er); }); });
      });
    } });
}
function lembarRiwayatPiutang(id, ctx) {
  T('piutang.detail', { id: id }).then(function (x) {
    var owner = Sesi.peran() === 'OWNER';
    Lembar.buka({ judul: 'Riwayat Piutang', isi: '<div class="kartu rapat"><div class="baris-info"><b class="t-md">' + h(x.pelanggan) + '</b>' + chipStatusPiutang(x.status) + '</div><div class="redup-3 b-sm">Nota <a class="tautan" href="#/nota/' + encodeURIComponent(x.no_nota) + '">' + h(x.no_nota) + '</a> · ' + h(tglID(x.tgl)) + '</div><div class="baris-info"><span class="redup">Total</span><span>' + rp(x.total) + '</span></div><div class="baris-info"><span class="redup">Dibayar</span><span>' + rp(x.dibayar) + '</span></div><div class="baris-info besar"><span>Sisa</span><span>' + rp(x.sisa) + '</span></div>' + (x.catatan ? '<div class="b-sm redup">' + h(x.catatan) + '</div>' : '') + '</div>' +
      '<div><span class="l-md redup-3">Cicilan</span>' + (x.cicilan.length ? x.cicilan.map(function (c) { return '<div class="baris-info" style="font-size:14px"><span>' + h(tglID(c.tanggal)) + ' ' + jamID(c.tanggal) + ' · ' + LABEL_METODE[c.metode] + ' · ' + h(c.kasir) + '</span><b class="angka">' + rp(c.nominal) + '</b></div>'; }).join('') : '<p class="redup b-sm">Belum ada cicilan.</p>') + '</div>' +
      (owner && (x.status === 'Belum Lunas' || x.status === 'Sebagian') ? '<div class="kartu rapat" style="display:grid;gap:10px"><b class="t-md">Ubah (khusus Owner)</b><div class="medan"><label>Jatuh tempo</label><div class="masukan kecil"><input type="date" id="rp-jt" value="' + h(x.jatuh_tempo) + '"></div></div><div class="medan"><label>Batas piutang pelanggan (Rp)</label><div class="masukan kecil"><input id="rp-bt" inputmode="numeric" value="' + rp(x.batas_piutang, true) + '"></div></div><button class="tbl tbl-garis kecil" data-ubah>Simpan perubahan</button></div>' : ''),
      onBuka: function (el, api) { var u = el.querySelector('[data-ubah]'); if (u) u.onclick = function () { sibuk(u, T('piutang.ubah', { id: x.id, tgl_jatuh_tempo: el.querySelector('#rp-jt').value, batas_piutang: keAngka(el.querySelector('#rp-bt').value) })).then(function () { api.tutup(); Toast.tampil('Piutang diperbarui'); ctx.muatUlang(); }).catch(galatKeToast); }; } });
  }).catch(galatKeToast);
}

/* ================================================================
 * STOK & GUDANG
 * ================================================================ */
Router.daftar('stok', {
  judul: 'Stok & Gudang', nav: function () { return Sesi.peran() === 'GUDANG' ? (Router.kini && Router.kini.q.tab === 'masuk' ? 'masuk' : 'stok') : 'kategori'; }, navD: 'stok',
  muat: function () { return [['stok.list', {}]]; },
  render: function (ctx) {
    var st = HST.stok = HST.stok || { tab: 'stok', q: '', f: '' }; if (ctx.q.tab) st.tab = ctx.q.tab; if (ctx.q.f) st.f = ctx.q.f;
    var bolehKelola = Sesi.peran() !== 'KASIR';
    var tabs = [['stok', 'Stok'], ['masuk', 'Barang Masuk'], ['batch', 'Batch & Kedaluwarsa'], ['produk', 'Produk'], ['mutasi', 'Mutasi']].filter(function (t) { return bolehKelola || t[0] === 'stok' || t[0] === 'batch'; });
    var tombolMasuk = bolehKelola ? '<button class="tbl tbl-aksen" data-masuk style="height:50px;font-size:17px">' + ikon('tambah', 'ik-s') + 'Barang Masuk</button>' : '';
    var muatan = st.tab === 'mutasi' ? Q('stok.mutasi', { dari: st.mdari || tambahHari(tglISO(), -30), sampai: st.msampai || tglISO() }) : Q('stok.list', {});
    return Promise.all([muatan, st.tab === 'produk' || st.tab === 'masuk' ? Q('produk.list', bolehKelola ? { semua: true } : {}) : Promise.resolve(null)]).then(function (res) {
      if (ctx.basi()) return;
      var d = res[0], pl = res[1];
      var kepala = '<header class="kepala"><a class="tbl-ikon polos" href="#/' + App.halamanAwal() + '" aria-label="Kembali">' + ikon('kembali') + '</a><div class="judul">Stok &amp; Gudang</div>' + tombolMasuk + '</header>' +
        '<div class="isi-hal hanya-desktop"><div class="judul-hal"><div><h1>Stok &amp; Gudang</h1><p>Batch, kedaluwarsa, barang masuk, opname, dan riwayat mutasi.</p></div>' + tombolMasuk + '</div></div>';
      var bar = '<div class="chips no-scroll" style="margin:18px 0">' + tabs.map(function (t) { return '<a class="chip' + (st.tab === t[0] ? ' aktif' : '') + '" href="#/stok?tab=' + t[0] + '" style="height:48px;font-size:17px;padding:0 24px">' + t[1] + '</a>'; }).join('') + '</div>';
      var isi = '';
      if (st.tab === 'mutasi') isi = tabMutasi(d, st);
      else if (st.tab === 'produk') isi = tabProduk(pl, st);
      else if (st.tab === 'masuk') isi = tabMasuk(pl);
      else isi = tabStok(d, st);
      ctx.el.innerHTML = kepala + '<div class="isi-hal">' + bar + isi + '</div>';
      pasangAksiStok(ctx, d, pl, st);
    });
  }
});
function kartuStok(p, b) {
  var pct = b ? Math.max(3, Math.min(100, b.awal ? b.sisa / b.awal * 100 : 0)) : Math.max(3, Math.min(100, p.kapasitas ? p.stok / p.kapasitas * 100 : 0));
  var sisa = b ? b.sisa : p.stok, total = b ? b.awal : (p.kapasitas || p.stok), exp = b ? b.exp : p.exp_terdekat, hari = b ? b.hari_exp : p.hari_exp;
  var chip = sisa <= 0 ? '<span class="stat stat-merah">Habis</span>' : hari !== null && hari !== undefined && hari <= 30 ? '<span class="stat stat-merah">' + (hari < 0 ? 'Kedaluwarsa' : '‹ ' + hari + ' hari') + '</span>' : p.status_stok === 'Menipis' && !b ? '<span class="stat stat-kuning">Menipis</span>' : '<span class="stat stat-mint">Stok Aman</span>';
  var kls = sisa <= 0 ? 'habis' : (hari !== null && hari <= 30) || p.status_stok === 'Menipis' ? 'tipis' : '';
  var batchLbl = b ? b.kode_batch : (p.batch.filter(function (x) { return x.sisa > 0; })[0] || p.batch[0] || {}).kode_batch || '-';
  return '<div class="kartu-daftar kartu-stok" data-sp="' + p.id + '"' + (b ? ' data-sb="' + b.id + '"' : '') + ' style="cursor:pointer"><div class="thumb">' + Gambar.produk(p) + '</div><div style="min-width:0;display:grid;gap:8px"><div class="baris-atas"><b class="t-md" style="font-size:19px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + h(p.nama) + '</b>' + chip + '</div>' +
    '<div class="redup">Batch: ' + h(batchLbl) + (b ? '' : (p.batch.filter(function (x) { return x.sisa > 0; }).length > 1 ? ' +' + (p.batch.filter(function (x) { return x.sisa > 0; }).length - 1) + ' batch' : '')) + '</div>' +
    '<div class="baris-info" style="padding:0"><b class="angka' + (sisa <= 0 ? ' merah' : '') + '">' + angkaID(sisa) + ' / ' + angkaID(total) + ' ' + h(p.satuan_dasar) + '</b><span class="' + (hari !== null && hari <= 30 ? 'merah' : 'redup') + '" style="font-size:14px">' + (exp ? 'Exp: ' + h(tglID(exp)) : 'Tanpa exp') + '</span></div><div class="batang ' + kls + '"><i style="width:' + pct + '%"></i></div></div></div>';
}
function tabStok(d, st) {
  var r = d.ringkasan, q = st.q.toLowerCase();
  var l = d.produk.filter(function (p) { return (!q || (p.nama + ' ' + p.kode + ' ' + p.batch.map(function (b) { return b.kode_batch; }).join(' ')).toLowerCase().indexOf(q) >= 0) && (!st.f || (st.f === 'menipis' ? p.status_stok !== 'Aman' : true)); });
  return '<div class="kpi-grid" style="margin-bottom:16px">' + [['Produk', r.total, 'paket', 'var(--mint-2)'], ['Menipis', r.menipis, 'awas', 'var(--waspada-bg)'], ['Habis', r.habis, 'rusak', 'var(--bahaya-bg)'], ['Segera exp (≤30 hr)', r.segera_exp, 'jamPasir', 'var(--aksen-lembut)']].map(function (k) { return '<div class="kpi" style="padding:14px 16px"><div class="atas"><span style="font-size:13.5px">' + k[0] + '</span><div class="ikon-b" style="background:' + k[3] + ';width:36px;height:36px">' + ikon(k[2], 'ik-s') + '</div></div><div class="nilai" style="font-size:24px;line-height:28px">' + k[1] + '</div></div>'; }).join('') + '</div>' +
    '<label class="cari putih" style="height:56px">' + ikon('cari') + '<input id="st-q" placeholder="Cari produk, SKU, atau nomor batch..." value="' + h(st.q) + '"></label>' +
    '<div class="chips" style="margin:14px 0"><button class="chip kecil' + (st.f ? '' : ' aktif') + '" data-sf="">Semua</button><button class="chip kecil' + (st.f === 'menipis' ? ' aktif' : '') + '" data-sf="menipis">Menipis &amp; Habis</button></div>' +
    '<div class="daftar dua" id="st-isi">' + (l.length ? l.map(function (p) { return kartuStok(p); }).join('') : '<div class="kosong">' + ikon('arsip') + '<b>Tidak ada produk</b></div>') + '</div>';
}
function tabMasuk(pl) {
  var produk = (pl && pl.produk || []).filter(function (p) { return p.status_aktif; });
  return '<form class="kartu" id="f-masuk" style="display:grid;gap:14px;max-width:760px" novalidate><div class="kartu-judul" style="margin:0"><h3>Barang Masuk dari Supplier</h3><div class="ikon-kotak">' + ikon('masuk') + '</div></div>' +
    '<div class="medan"><label>Produk</label><div class="masukan kecil">' + ikon('paket', 'ik-s') + '<select name="kode_produk" id="bm-p">' + produk.map(function (p) { return '<option value="' + p.id + '">' + h(p.nama) + ' (' + h(p.kode) + ')</option>'; }).join('') + '</select></div></div>' +
    '<div class="grid2" style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><div class="medan"><label>Jumlah</label><div class="masukan kecil"><input name="qty" inputmode="decimal" placeholder="0"></div></div><div class="medan"><label>Satuan</label><div class="masukan kecil"><select name="satuan" id="bm-s"></select></div></div>' +
    '<div class="medan"><label>Harga beli per satuan (Rp)</label><div class="masukan kecil"><input name="harga_beli" inputmode="numeric" placeholder="0"></div></div><div class="medan"><label>Tgl kedaluwarsa</label><div class="masukan kecil"><input type="date" name="tgl_kedaluwarsa" min="' + tambahHari(tglISO(), 1) + '"></div></div>' +
    '<div class="medan"><label>No. batch (kosong = otomatis)</label><div class="masukan kecil"><input name="kode_batch" placeholder="BTH-…" autocapitalize="characters"></div></div><div class="medan"><label>Supplier</label><div class="masukan kecil"><input name="supplier"></div></div></div>' +
    '<div class="medan"><label>Catatan / No. faktur</label><div class="masukan kecil"><input name="catatan"></div></div><button class="tbl tbl-primer" type="submit">' + ikon('simpan', 'ik-s') + 'Simpan Barang Masuk</button></form>';
}
function tabProduk(pl, st) {
  var l = (pl && pl.produk) || [], q = (st.pq || '').toLowerCase();
  l = l.filter(function (p) { return !q || (p.nama + ' ' + p.kode + ' ' + p.kategori).toLowerCase().indexOf(q) >= 0; });
  return '<div style="display:flex;gap:10px;margin-bottom:14px;flex-wrap:wrap"><label class="cari putih" style="flex:1;min-width:220px;height:52px">' + ikon('cari') + '<input id="pr-q" placeholder="Cari produk" value="' + h(st.pq || '') + '"></label><button class="tbl tbl-primer" data-produk-baru>' + ikon('tambah', 'ik-s') + 'Produk Baru</button></div>' +
    '<div class="daftar dua">' + l.map(function (p) { return '<div class="kartu-daftar" style="grid-template-columns:72px 1fr auto;display:grid;align-items:center;gap:14px"><div class="thumb" style="width:72px;height:72px;border-radius:14px;background:var(--abu);overflow:hidden;display:grid;place-items:center">' + Gambar.produk(p) + '</div><div style="min-width:0"><b class="t-md">' + h(p.nama) + '</b><div class="b-sm redup">' + h(p.kode) + ' · ' + h(p.kategori) + ' · ' + p.satuan.length + ' satuan</div><div class="b-sm">' + p.satuan.map(function (s) { return h(s.nama_satuan) + ' ' + rp(s.harga_eceran); }).join(' · ') + '</div>' + (p.status_aktif ? '' : '<span class="stat stat-abu">Nonaktif</span>') + '</div><button class="tbl-ikon" data-edit-p="' + p.id + '" aria-label="Ubah">' + ikon('pensil', 'ik-s') + '</button></div>'; }).join('') + '</div>';
}
function tabMutasi(list, st) {
  var lbl = { masuk: 'stat-mint', keluar: 'stat-abu', opname: 'stat-kuning', rusak: 'stat-merah', kedaluwarsa: 'stat-merah', batal: 'stat-lime-l' };
  return '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px"><div class="masukan kecil putih" style="width:auto">' + ikon('kalender', 'ik-s') + '<input type="date" id="mt-d" value="' + (st.mdari || tambahHari(tglISO(), -30)) + '"></div><div class="masukan kecil putih" style="width:auto"><input type="date" id="mt-s" value="' + (st.msampai || tglISO()) + '"></div></div>' +
    (list.length ? '<div class="kartu" style="padding:0;overflow:hidden"><div class="tabel-wadah"><table class="tabel"><thead><tr><th>Waktu</th><th>Produk</th><th>Batch</th><th>Jenis</th><th class="kanan">Jumlah</th><th>Ref</th><th>Oleh</th></tr></thead><tbody>' +
      list.map(function (m) { return '<tr><td>' + h(relatif(m.tanggal)) + '</td><td>' + h(m.produk) + '</td><td>' + h(m.kode_batch) + '</td><td><span class="stat ' + (lbl[m.jenis] || 'stat-abu') + '">' + h(m.jenis) + '</span></td><td class="kanan tebal ' + (m.jumlah < 0 ? 'merah' : 'hijau') + '">' + (m.jumlah > 0 ? '+' : '') + angkaID(m.jumlah) + ' ' + h(m.satuan) + '</td><td>' + h(m.ref) + '</td><td>' + h(m.user) + '</td></tr>'; }).join('') + '</tbody></table></div></div>' : '<div class="kosong">' + ikon('riwayat') + '<b>Belum ada mutasi pada rentang ini</b></div>');
}
function pasangAksiStok(ctx, d, pl, st) {
  ctx.on('input', '#st-q', debounce(function (e) { st.q = e.target.value; var g = ctx.el.querySelector('#st-isi'); var tmp = document.createElement('div'); tmp.innerHTML = tabStok(d, st); g.innerHTML = tmp.querySelector('#st-isi').innerHTML; }, 150));
  ctx.on('click', '[data-sf]', function (e, b) { st.f = b.getAttribute('data-sf'); ctx.muatUlang(); });
  ctx.on('input', '#pr-q', debounce(function (e) { st.pq = e.target.value; ctx.muatUlang(); }, 250));
  ctx.on('change', '#mt-d', function (e) { st.mdari = e.target.value; ctx.muatUlang(); });
  ctx.on('change', '#mt-s', function (e) { st.msampai = e.target.value; ctx.muatUlang(); });
  ctx.on('click', '[data-masuk]', function () { location.hash = '#/stok?tab=masuk'; });
  ctx.on('click', '[data-produk-baru]', function () { lembarProdukForm(null, pl, ctx); });
  ctx.on('click', '[data-edit-p]', function (e, b) { lembarProdukForm(pl.produk.filter(function (p) { return p.id === b.getAttribute('data-edit-p'); })[0], pl, ctx); });
  ctx.on('click', '[data-sp]', function (e, c) { var p = (d.produk || []).filter(function (x) { return x.id === c.getAttribute('data-sp'); })[0]; if (p) lembarBatch(p, ctx); });
  var fm = $('#f-masuk', ctx.el);
  if (fm) {
    var isiSatuan = function () { var p = pl.produk.filter(function (x) { return x.id === $('#bm-p', ctx.el).value; })[0]; $('#bm-s', ctx.el).innerHTML = (p ? p.satuan : []).map(function (s) { return '<option>' + h(s.nama_satuan) + '</option>'; }).join('') || '<option>' + h(p ? p.satuan_dasar : '') + '</option>'; };
    isiSatuan(); $('#bm-p', ctx.el).onchange = isiSatuan;
    ctx.on('submit', '#f-masuk', function (e, f) { e.preventDefault(); var v = bacaForm(f); v.qty = keAngka(v.qty); v.harga_beli = keAngka(v.harga_beli);
      sibuk(f.querySelector('[type=submit]'), T('stok.masuk', v)).then(function (r) { Toast.tampil('Batch ' + r.batch[0].kode_batch + ' tersimpan'); f.reset(); isiSatuan(); }).catch(function (er) { tandaiGalat(f, er); }); });
  }
}
function lembarBatch(p, ctx) {
  var kelola = Sesi.peran() !== 'KASIR';
  Lembar.buka({ judul: p.nama, lebar: true, isi: '<div style="display:flex;gap:10px;flex-wrap:wrap">' + chipStok(p) + (p.exp_terdekat ? '<span class="stat stat-abu">Exp terdekat ' + h(tglID(p.exp_terdekat)) + '</span>' : '') + '<span class="stat stat-abu">Min. ' + angkaID(p.stok_minimum) + ' ' + h(p.satuan_dasar) + '</span></div>' +
    '<div class="daftar" style="gap:10px">' + (p.batch.length ? p.batch.map(function (b) { return '<div class="kartu rapat" style="display:grid;gap:8px"><div class="baris-info" style="padding:0"><b>' + h(b.kode_batch) + '</b><span class="b-sm redup">Masuk ' + h(tglID(b.tgl_masuk)) + (b.supplier ? ' · ' + h(b.supplier) : '') + '</span></div><div class="baris-info" style="padding:0"><span class="angka">' + angkaID(b.sisa) + ' / ' + angkaID(b.awal) + ' ' + h(p.satuan_dasar) + '</span><span class="' + (b.hari_exp !== null && b.hari_exp <= 30 ? 'merah' : 'redup') + '">' + (b.exp ? 'Exp ' + h(tglID(b.exp)) : 'Tanpa exp') + '</span></div>' +
      (kelola ? '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="tbl tbl-garis mini" data-opname="' + b.id + '">' + ikon('opname', 'ik-xs') + 'Opname</button>' + (b.sisa > 0 ? '<button class="tbl tbl-bahaya mini" data-rusak="' + b.id + '">' + ikon('rusak', 'ik-xs') + 'Rusak/Exp</button>' : '') + (b.harga_beli !== undefined ? '<span class="b-sm redup" style="align-self:center">HPP ' + rp(b.harga_beli) + '/' + h(p.satuan_dasar) + '</span>' : '') + '</div>' : '') + '</div>'; }).join('') : '<p class="redup">Belum ada batch.</p>') + '</div>' +
    (kelola ? '<button class="tbl tbl-garis" data-opname-baru>' + ikon('opname', 'ik-s') + 'Opname tanpa batch (stok fisik ditemukan)</button>' : ''),
    onBuka: function (el, api) {
      el.addEventListener('click', function (e) {
        var o = e.target.closest('[data-opname]'), r = e.target.closest('[data-rusak]'), ob = e.target.closest('[data-opname-baru]');
        if (o) { var b = p.batch.filter(function (x) { return x.id === o.getAttribute('data-opname'); })[0]; konfirmasi('Stok Opname ' + b.kode_batch, 'Sistem: ' + angkaID(b.sisa) + ' ' + p.satuan_dasar + '. Masukkan jumlah fisik hasil hitung (' + p.satuan_dasar + ').', { input: 'Jumlah fisik', ya: 'Simpan Opname' }).then(function (v) { if (v === false || v === true) return; sibuk(o, T('stok.opname', { id_batch: b.id, jumlah_fisik: keAngka(v), catatan: 'Opname' })).then(function () { api.tutup(); Toast.tampil('Opname tersimpan'); ctx.muatUlang(); }).catch(galatKeToast); }); }
        if (r) { var b2 = p.batch.filter(function (x) { return x.id === r.getAttribute('data-rusak'); })[0]; konfirmasi('Barang Rusak / Kedaluwarsa', 'Batch ' + b2.kode_batch + ' (sisa ' + angkaID(b2.sisa) + ' ' + p.satuan_dasar + '). Tulis: jumlah;keterangan — contoh: 2;karung sobek', { input: 'Jumlah;keterangan', ya: 'Catat', bahaya: true }).then(function (v) { if (!v || v === true) return; var bag = String(v).split(';'); sibuk(r, T('stok.rusak', { id_batch: b2.id, jumlah: keAngka(bag[0]), catatan: (bag[1] || 'rusak').trim(), jenis: /exp|kedaluwarsa/i.test(bag[1] || '') ? 'kedaluwarsa' : 'rusak' })).then(function () { api.tutup(); Toast.tampil('Tercatat'); ctx.muatUlang(); }).catch(galatKeToast); }); }
        if (ob) konfirmasi('Opname tanpa batch', 'Masukkan jumlah fisik ' + p.nama + ' (' + p.satuan_dasar + ') yang belum tercatat.', { input: 'Jumlah fisik', ya: 'Simpan' }).then(function (v) { if (!v || v === true) return; sibuk(ob, T('stok.opname', { kode_produk: p.id, jumlah_fisik: keAngka(v), catatan: 'Opname tanpa batch' })).then(function () { api.tutup(); Toast.tampil('Opname tersimpan'); ctx.muatUlang(); }).catch(galatKeToast); });
      });
    } });
}
function lembarProdukForm(p, pl, ctx) {
  var owner = Sesi.peran() === 'OWNER', foto = null, kat = (pl && pl.kategori || []).map(function (k) { return k.nama; });
  var sat = p ? p.satuan.slice() : [{ nama_satuan: '', isi_per_satuan: 1, harga_eceran: '', harga_grosir: '', min_qty_grosir: '' }];
  var barisSat = function (s, i) { return '<div class="kartu rapat" data-sat="' + i + '" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;align-items:end"><div class="medan"><label class="l-md">Nama satuan</label><div class="masukan kecil"><input data-k="nama_satuan" value="' + h(s.nama_satuan) + '" placeholder="Karung 50kg"></div></div><div class="medan"><label class="l-md">Isi (satuan dasar)</label><div class="masukan kecil"><input data-k="isi_per_satuan" inputmode="decimal" value="' + h(s.isi_per_satuan) + '"></div></div>' +
    '<div class="medan"><label class="l-md">Harga eceran</label><div class="masukan kecil"><input data-k="harga_eceran" inputmode="numeric" value="' + h(s.harga_eceran) + '"' + (owner ? '' : ' disabled') + '></div></div><div class="medan"><label class="l-md">Harga grosir</label><div class="masukan kecil"><input data-k="harga_grosir" inputmode="numeric" value="' + h(s.harga_grosir || '') + '"' + (owner ? '' : ' disabled') + '></div></div><div class="medan"><label class="l-md">Min. qty grosir</label><div class="masukan kecil"><input data-k="min_qty_grosir" inputmode="numeric" value="' + h(s.min_qty_grosir || '') + '"' + (owner ? '' : ' disabled') + '></div></div>' + (owner ? '<button type="button" class="tbl tbl-bahaya mini" data-hapus-sat="' + i + '">Hapus</button>' : '') + '</div>'; };
  Lembar.buka({ judul: p ? 'Ubah Produk' : 'Produk Baru', lebar: true, isi: '<form id="f-pr" class="daftar" novalidate><div style="display:flex;gap:16px;align-items:center"><div style="width:96px;height:96px;border-radius:18px;background:var(--abu);overflow:hidden;display:grid;place-items:center;flex-shrink:0" id="pr-foto">' + (p ? Gambar.produk(p) : ikon('gambar', 'ik-l')) + '</div><div><button type="button" class="tbl tbl-garis kecil" data-foto>' + ikon('kamera', 'ik-s') + 'Pilih Foto</button><p class="b-sm redup" style="margin-top:6px">JPG/PNG, dikompres otomatis sebelum diunggah ke Google Drive.</p></div></div>' +
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px"><div class="medan"><label>Nama produk</label><div class="masukan kecil"><input name="nama" value="' + h(p ? p.nama : '') + '" required></div></div><div class="medan"><label>Kode / barcode</label><div class="masukan kecil"><input name="kode" value="' + h(p ? p.kode : '') + '" placeholder="otomatis bila kosong" autocapitalize="characters"></div></div>' +
    '<div class="medan"><label>Kategori</label><div class="masukan kecil"><input name="kategori" list="dl-kat" value="' + h(p ? p.kategori : '') + '"></div><datalist id="dl-kat">' + kat.map(function (k) { return '<option value="' + h(k) + '">'; }).join('') + '</datalist></div><div class="medan"><label>Merek</label><div class="masukan kecil"><input name="merek" value="' + h(p ? p.merek : '') + '"></div></div>' +
    '<div class="medan"><label>Satuan dasar stok</label><div class="masukan kecil"><input name="satuan_dasar" value="' + h(p ? p.satuan_dasar : 'kg') + '" placeholder="kg / botol / unit"></div></div><div class="medan"><label>Stok minimum (satuan dasar)</label><div class="masukan kecil"><input name="stok_minimum" inputmode="decimal" value="' + h(p ? p.stok_minimum : 0) + '"></div></div></div>' +
    '<div class="medan"><label>Deskripsi</label><div class="masukan area"><textarea name="deskripsi" rows="2">' + h(p ? p.deskripsi : '') + '</textarea></div></div><label class="cek"><input type="checkbox" name="status_aktif" ' + (!p || p.status_aktif ? 'checked' : '') + '> Produk aktif (tampil di kasir & katalog)</label>' +
    '<div class="bagian-judul" style="margin:8px 0 0"><h2 style="font-size:17px">Satuan bertingkat &amp; harga</h2>' + (owner ? '<button type="button" class="tbl tbl-aksen mini" data-tambah-sat>' + ikon('tambah', 'ik-xs') + 'Satuan</button>' : '<span class="b-sm redup">Harga diatur Owner</span>') + '</div><div id="pr-sat" class="daftar" style="gap:10px">' + sat.map(barisSat).join('') + '</div></form>',
    kaki: '<button class="tbl tbl-garis" data-tutup>Batal</button><button class="tbl tbl-primer" data-ok>' + ikon('simpan', 'ik-s') + 'Simpan Produk</button>',
    onBuka: function (el, api) {
      var baca = function () { return $$('[data-sat]', el).map(function (r) { var o = {}; $$('[data-k]', r).forEach(function (i) { o[i.getAttribute('data-k')] = i.getAttribute('data-k') === 'nama_satuan' ? i.value.trim() : keAngka(i.value); }); return o; }); };
      el.addEventListener('click', function (e) {
        if (e.target.closest('[data-foto]')) pilihBerkas('image/*').then(function (f) { if (!f) return; return kompresGambar(f, 900, .8).then(function (d) { foto = d; el.querySelector('#pr-foto').innerHTML = '<img src="' + d + '" alt="" style="width:100%;height:100%;object-fit:cover">'; }); }).catch(galatKeToast);
        if (e.target.closest('[data-tambah-sat]')) { sat = baca(); sat.push({ nama_satuan: '', isi_per_satuan: 1, harga_eceran: '' }); el.querySelector('#pr-sat').innerHTML = sat.map(barisSat).join(''); }
        var hs = e.target.closest('[data-hapus-sat]'); if (hs) { sat = baca(); sat.splice(+hs.getAttribute('data-hapus-sat'), 1); el.querySelector('#pr-sat').innerHTML = sat.map(barisSat).join(''); }
        var ok = e.target.closest('[data-ok]'); if (!ok) return;
        var f = bacaForm(el.querySelector('#f-pr')), payload = { id: p ? p.id : '', nama: f.nama, kode: f.kode, kategori: f.kategori, merek: f.merek, satuan_dasar: f.satuan_dasar, stok_minimum: keAngka(f.stok_minimum), deskripsi: f.deskripsi, status_aktif: f.status_aktif ? 1 : 0, satuan: baca(), foto_data: foto };
        sibuk(ok, T('produk.simpan', payload, { sesudah: [['produk.list', {}]] })).then(function () { api.tutup(); Toast.tampil('Produk disimpan'); ctx.muatUlang(); }).catch(function (er) { tandaiGalat(el.querySelector('#f-pr'), er); });
      });
    } });
}

/* ================================================================
 * TUTUP SHIFT (F-24)
 * ================================================================ */
Router.daftar('shift', {
  judul: 'Tutup Shift', peran: ['OWNER', 'KASIR'], nav: 'profil', navD: 'shift',
  muat: function () { return [['shift.aktif', {}]]; },
  render: function (ctx) {
    var owner = Sesi.peran() === 'OWNER';
    return Promise.all([Q('shift.aktif', {}, { ttl: 5000 }), owner ? Q('shift.list', {}) : Promise.resolve([])]).then(function (res) {
      if (ctx.basi()) return;
      var d = res[0], riwayat = res[1], t = toko();
      var kepala = '<header class="kepala"><button class="tbl-ikon polos" aria-label="Lokasi toko">' + ikon('pin') + '</button><div class="judul tengah">' + h(t.app_nama || 'TaniKasir') + '</div><button class="tbl-ikon polos" data-notif aria-label="Notifikasi">' + ikon('lonceng') + '<span class="titik"></span></button></header>';
      var tabelRiwayat = owner && riwayat.length ? '<div class="bagian"><div class="bagian-judul"><h2>Riwayat Shift</h2></div><div class="kartu" style="padding:0;overflow:hidden"><div class="tabel-wadah"><table class="tabel"><thead><tr><th>Shift</th><th>Kasir</th><th>Buka</th><th>Tutup</th><th class="kanan">Tunai</th><th class="kanan">Non-tunai</th><th class="kanan">Selisih</th></tr></thead><tbody>' + riwayat.map(function (s) { return '<tr><td class="tebal">' + h(s.id) + '</td><td>' + h(s.kasir) + '</td><td>' + h(relatif(s.waktu_buka)) + '</td><td>' + (s.status === 'Buka' ? '<span class="stat stat-lime-l">Aktif</span>' : h(relatif(s.waktu_tutup))) + '</td><td class="kanan">' + rp(s.total_tunai) + '</td><td class="kanan">' + rp(s.total_nontunai) + '</td><td class="kanan tebal ' + (s.selisih ? 'merah' : 'hijau') + '">' + (s.status === 'Buka' ? '-' : rp(s.selisih)) + '</td></tr>'; }).join('') + '</tbody></table></div></div></div>' : '';
      if (!d.shift) {
        ctx.el.innerHTML = kepala + '<div class="isi-hal" style="padding-top:18px"><div class="judul-hal hanya-desktop" style="padding-top:22px"><div><h1>Tutup Shift Kasir</h1><p>Buka shift dengan saldo awal laci, tutup dengan hitung kas fisik.</p></div></div><h1 class="h-md hanya-mobile" style="margin-bottom:14px">Shift Kasir</h1>' +
          '<div class="kartu" style="display:grid;gap:14px;max-width:560px"><div class="kartu-judul" style="margin:0"><h3>Belum ada shift aktif</h3><div class="ikon-kotak">' + ikon('kunciBuka') + '</div></div><p class="redup-3">Hitung uang modal di laci kasir lalu buka shift. Setiap transaksi tunai akan tercatat ke shift ini.</p><div class="medan"><label>Saldo Awal Laci (Rp)</label><div class="masukan besar"><span class="awalan">Rp</span><input id="sh-awal" inputmode="numeric" placeholder="0"></div></div><button class="tbl tbl-primer besar" data-buka>' + ikon('kunciBuka', 'ik-s') + 'Buka Shift</button></div>' + tabelRiwayat + '</div>';
        var inp = $('#sh-awal', ctx.el); inp.oninput = function () { var n = keAngka(inp.value); inp.value = n ? rp(n, true) : ''; };
        ctx.on('click', '[data-buka]', function (e, b) { sibuk(b, T('shift.buka', { saldo_awal: keAngka(inp.value) })).then(function (r) { Sesi.boot.shift = { id: r.id, waktu_buka: r.waktu_buka, saldo_awal: r.saldo_awal }; simpanSesiS('boot_' + Sesi.uid(), Sesi.boot); Toast.tampil('Shift ' + r.id + ' dibuka'); ctx.muatUlang(); }).catch(galatKeToast); });
        return;
      }
      var s = d.shift, r = d.rekap, nonTrx = r.nontunai.reduce(function (a, x) { return a + x.jumlah; }, 0);
      ctx.el.innerHTML = kepala + '<div class="isi-hal" style="padding-top:18px;padding-bottom:20px"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><h1 class="h-md" style="font-size:26px">Tutup Shift Kasir</h1><span class="stat stat-lime-l">● Aktif</span></div>' +
        '<div class="kartu rapat" style="background:var(--abu-2);margin-top:14px;display:flex;gap:10px;align-items:flex-start">' + ikon('kasir', 'ik-s') + '<span class="b-sm" style="font-size:13.5px">Shift #' + h(s.id) + ' • Kasir: ' + h(s.kasir) + ' • Buka: ' + jamID(s.waktu_buka) + ' WIB</span></div>' +
        '<div class="kartu" style="margin-top:14px;display:flex;align-items:center;gap:12px"><div style="flex:1"><small class="redup-3">Saldo Awal Laci</small><div class="h-sm angka">' + rp(s.saldo_awal) + '</div><small class="redup">Modal kas awal shift</small></div><div class="ikon-kotak" style="width:48px;height:48px;border-radius:14px;background:var(--abu);display:grid;place-items:center">' + ikon('dompet') + '</div></div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px"><div class="kartu rapat" style="display:grid;gap:6px"><div class="ikon-kotak" style="width:40px;height:40px;border-radius:12px;background:var(--mint-2);display:grid;place-items:center;color:var(--primer)">' + ikon('uang', 'ik-s') + '</div><small class="redup-3">Total Penjualan Tunai</small><b class="h-sm angka" style="font-size:19px">' + rp(r.tunai) + '</b><small class="redup">' + r.trx_tunai + ' transaksi tunai</small></div>' +
        '<div class="kartu rapat" style="display:grid;gap:6px"><div class="ikon-kotak" style="width:40px;height:40px;border-radius:12px;background:var(--aksen-lembut);display:grid;place-items:center;color:var(--aksen-teks)">' + ikon('qr', 'ik-s') + '</div><small class="redup-3">Total Non-Tunai</small><b class="h-sm angka" style="font-size:19px">' + rp(r.total_nontunai) + '</b><small class="redup">QRIS, E-Wallet, Transfer</small></div></div>' +
        '<div class="kartu" style="margin-top:14px"><div class="kartu-judul"><h3>Rincian Metode Pembayaran</h3>' + ikon('daftar') + '</div><span class="l-md redup-3">Kas Tunai</span><div style="background:var(--abu);border-radius:14px;padding:14px;margin:8px 0 14px"><div class="baris-info"><span class="redup-3">Saldo Awal Laci</span><b class="angka">' + rp(r.saldo_awal) + '</b></div><div class="baris-info"><span class="redup-3">Penjualan Tunai (' + r.trx_tunai + ' Transaksi)</span><b class="angka">' + rp(r.tunai) + '</b></div>' + (r.cicilan_tunai ? '<div class="baris-info"><span class="redup-3">Cicilan Piutang Tunai</span><b class="angka">' + rp(r.cicilan_tunai) + '</b></div>' : '') + (r.retur_tunai ? '<div class="baris-info"><span class="redup-3">Uang Retur Dikembalikan</span><b class="angka merah">− ' + rp(r.retur_tunai) + '</b></div>' : '') + '<div class="sekat" style="margin:8px 0"></div><div class="baris-info besar"><span>Total Tunai Seharusnya</span><span class="angka" id="sh-hrs">' + rp(r.seharusnya) + '</span></div></div>' +
        '<span class="l-md redup-3">Pembayaran Non-Tunai &amp; Lainnya</span>' + r.nontunai.map(function (x) { return '<div class="baris-info" style="border-bottom:1px solid var(--garis);padding:12px 0"><span>' + h(x.label === 'QRIS' ? 'QRIS Statis' : x.label === 'Transfer' ? 'Transfer Bank' : x.label) + '<small class="redup" style="display:block">' + x.jumlah + ' transaksi</small></span><b class="angka">' + rp(x.total) + '</b></div>'; }).join('') + '<div class="baris-info" style="padding:12px 0"><span>Piutang</span>' + (r.piutang ? '<b class="angka">' + rp(r.piutang) + '</b>' : '<span class="stat stat-abu">Tercatat terpisah</span>') + '</div></div>' +
        '<div class="kartu" style="margin-top:14px;display:grid;gap:14px"><div class="kartu-judul" style="margin:0"><h3>Hitung Kas Fisik &amp; Tutup Shift</h3>' + ikon('kasir') + '</div><div class="medan"><label>Uang Tunai Fisik di Laci (Rp)</label><div class="masukan besar"><span class="awalan">Rp</span><input id="sh-fisik" inputmode="numeric" value="' + rp(r.seharusnya, true) + '"></div></div>' +
        '<div id="sh-sel"></div><div class="medan"><label>Catatan Shift (Opsional)</label><div class="masukan area"><textarea id="sh-cat" rows="3" placeholder="Tambahkan catatan jika ada selisih atau kejadian khusus..."></textarea></div></div><button class="tbl tbl-primer besar" data-tutup-shift>' + ikon('printer', 'ik-s') + 'Tutup Shift &amp; Cetak Rekap</button></div>' + tabelRiwayat + '</div>';
      var sel = function () { var f = keAngka($('#sh-fisik', ctx.el).value), x = f - r.seharusnya, ok = x === 0;
        $('#sh-sel', ctx.el).innerHTML = '<div class="kembalian" style="' + (ok ? 'background:var(--mint-3);border:1px solid var(--mint)' : 'background:var(--bahaya-bg2);color:var(--bahaya-tua);border:1px solid #F3B4B4') + '"><span style="display:flex;gap:10px;align-items:center;font-weight:600;font-size:16px">' + ikon(ok ? 'cekBulat' : 'awas', 'ik-s') + 'Selisih Kas: ' + rp(x) + '</span><span class="stat ' + (ok ? 'stat-garis' : 'stat-merah') + '" style="height:30px">' + (ok ? 'Sesuai / Klop' : x > 0 ? 'Lebih' : 'Kurang') + '</span></div>'; };
      sel(); var fi = $('#sh-fisik', ctx.el); fi.oninput = function () { var n = keAngka(fi.value); fi.value = n || fi.value === '0' ? rp(n, true) : ''; sel(); };
      ctx.on('click', '[data-tutup-shift]', function (e, b) {
        konfirmasi('Tutup shift ' + s.id + '?', 'Kas fisik ' + rp(keAngka(fi.value)) + ', selisih ' + rp(keAngka(fi.value) - r.seharusnya) + '. Setelah ditutup, transaksi baru memerlukan shift baru.', { ya: 'Tutup Shift' }).then(function (ok) { if (!ok) return;
          sibuk(b, T('shift.tutup', { kas_fisik: keAngka(fi.value), catatan: $('#sh-cat', ctx.el).value })).then(function (h2) {
            Sesi.boot.shift = null; simpanSesiS('boot_' + Sesi.uid(), Sesi.boot);
            var rr = h2.rekap, data = { TOKO_NAMA: t.nama_toko, SHIFT: h2.id, KASIR: h2.kasir, BUKA: String(h2.waktu_buka).slice(0, 16), TUTUP: String(h2.waktu_tutup).slice(0, 16), SALDO_AWAL: rr.saldo_awal, RETUR_TUNAI: rr.retur_tunai || 0, TUNAI: rr.tunai, CICILAN_TUNAI: rr.cicilan_tunai, SEHARUSNYA: rr.seharusnya, FISIK: h2.kas_fisik, SELISIH: h2.selisih, NONTUNAI: rr.nontunai.map(function (x) { return { METODE: x.label, JUMLAH: x.jumlah, TOTAL: x.total }; }), PIUTANG: rr.piutang, CATATAN: h2.catatan };
            Struk.cetak(Struk.template('REKAP_SHIFT'), data, {}).catch(function () { });
            Toast.tampil('Shift ditutup. Selisih ' + rp(h2.selisih)); ctx.muatUlang();
          }).catch(galatKeToast); });
      });
    });
  }
});
