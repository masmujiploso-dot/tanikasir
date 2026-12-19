/* =====================================================================
 * staf-plus.js — Fitur staf v1.1
 * Pesanan online (verifikasi bukti bayar, antar), Retur pelanggan offline,
 * Stiker barcode harga, Kasir instan & offline (antrean sinkron + nomor nota
 * per kasir), Pengaturan baru: Studio Onboarding, Pembayaran & Ongkir,
 * CS AI (+ Penyedia AI), Nota & Retur, persetujuan akun pelanggan.
 * ===================================================================== */

/* ================================================================
 * 1. NOMOR NOTA DI PERANGKAT + ANTREAN SINKRON (kasir instan & offline)
 * ================================================================ */
function waktuLokal(d) { var z = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()) + ':' + z(d.getSeconds()); }
var NotaKlien = {
  kunci: function () { return 'tk_nota_' + Sesi.uid(); },
  cfg: function () { return Sesi.boot && Sesi.boot.nota; },
  terima: function (seq) {
    if (!seq) return; var b = Sesi.boot;
    if (b && b.nota) { if (seq.cfg) Object.assign(b.nota, seq.cfg); b.nota.kode = seq.kode || b.nota.kode; b.nota.periode = seq.periode; b.nota.terakhir = seq.n; simpanSesiS('boot_' + Sesi.uid(), b); }
    var s = bacaLokal(this.kunci(), null); if (!s || s.periode !== seq.periode || s.n < seq.n) simpanLokal(this.kunci(), { periode: seq.periode, n: seq.n });
  },
  berikut: function (d) {
    var c = this.cfg(); if (!c || c.mode !== 'per_kasir') return null;
    var per = Hitung.periodeNota(c.reset, d, c.ulang), s = bacaLokal(this.kunci(), null) || {}, n = s.periode === per ? s.n : 0;
    if (c.periode === per && c.terakhir > n) n = c.terakhir;
    n++; simpanLokal(this.kunci(), { periode: per, n: n });
    return { no: Hitung.nomorNota(c, c.kode, d, n), periode: per, n: n };
  }
};
/* turbo2 §4.4: setelah antrean tersinkron, menu utama peran diambil ulang saat idle → pindah menu & F5 tanpa menunggu */
var segarkanSetelahSinkron = debounce(function () {
  try { Data.prefetch(App.menu().slice(0, 6).reduce(function (a, id) { var d = Halaman[id]; return d && d.muat ? a.concat(d.muat({})) : a; }, [])); } catch (e) { }
}, 300);
var Outbox = {
  jalan: false, t: null,
  kunci: function () { return 'tk_outbox_' + Sesi.uid(); },
  daftar: function () { return bacaLokal(this.kunci(), []); },
  simpan: function (a) { simpanLokal(this.kunci(), a); this.pil(); },
  tertunda: function () { return this.daftar().length; },
  cari: function (no) { return this.daftar().filter(function (x) { return x.no === no; })[0] || null; },
  tambah: function (it) { var a = this.daftar(); a.push(it); this.simpan(a); this.kirim(); },
  hapus: function (id) { this.simpan(this.daftar().filter(function (x) { return x.id !== id; })); },
  tandai: function (id, galat) { this.simpan(this.daftar().map(function (x) { if (x.id === id) { x.status = 'gagal'; x.galat = galat; } return x; })); },
  jadwal: function (ms) { var self = this; clearTimeout(this.t); this.t = setTimeout(function () { self.kirim(); }, ms || 15000); },
  kirim: function (paksa) {
    if (this.jalan || !Sesi.me) return; var a = this.daftar(), it = a.filter(function (x) { return paksa ? true : x.status !== 'gagal'; })[0]; if (!it) return this.pil();
    var self = this; this.jalan = true; this.pil();
    API.panggil('transaksi.simpan', it.payload, { diam: true, latar: true, sesudah: [['produk.list', {}]] }).then(function (r) {
      self.jalan = false; NotaKlien.terima(r.nota_seq); self.hapus(it.id);
      if (r.no_nota !== it.no) Toast.tampil('Nota ' + it.no + ' tersimpan dengan nomor ' + r.no_nota, 'info');
      if (!self.daftar().length) segarkanSetelahSinkron();
      self.kirim();
    }, function (e) {
      self.jalan = false;
      if (e.code === 'JARINGAN' || e.code === 'SERVER_BUSY' || e.code === 'SIBUK') { self.pil(); self.jadwal(15000); return; }
      if (e.code === 'AUTH_REQUIRED') return;
      self.tandai(it.id, e.message); Toast.tampil('Nota ' + it.no + ' gagal disinkron: ' + e.message, 'galat'); self.kirim();
    });
  },
  pil: function () {
    var n = this.tertunda(), el = document.getElementById('outbox-pil'), luring = !navigator.onLine || API.putus;
    if (!Sesi.me || (!n && !luring)) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('button'); el.id = 'outbox-pil'; el.className = 'outbox-pil'; el.onclick = function () { Outbox.lembar(); }; document.body.appendChild(el); }
    var gagal = this.daftar().filter(function (x) { return x.status === 'gagal'; }).length;
    el.className = 'outbox-pil' + (gagal ? ' gagal' : luring ? ' luring' : '');
    el.innerHTML = ikon(luring ? 'wifiMati' : this.jalan ? 'sinkron' : gagal ? 'awas' : 'sinkron', 'ik-s') + '<span>' + (luring ? 'Offline' + (n ? ' · ' + n + ' nota menunggu' : ' · kasir tetap jalan') : gagal ? gagal + ' nota gagal sinkron' : n + ' nota disinkronkan…') + '</span>';
  },
  lembar: function () {
    var a = this.daftar();
    Lembar.buka({ judul: 'Antrean sinkron nota', isi: (a.length ? '<div class="daftar">' + a.map(function (x) { return '<div class="kartu rapat" style="display:grid;gap:4px"><div class="baris-info"><b>#' + h(x.no) + '</b><span class="stat ' + (x.status === 'gagal' ? 'stat-merah' : 'stat-kuning') + '">' + (x.status === 'gagal' ? 'Gagal' : 'Menunggu') + '</span></div><span class="b-sm redup-3">' + h(relatif(x.dibuat)) + ' · ' + rp(x.nota.total) + '</span>' + (x.galat ? '<span class="b-sm merah">' + h(x.galat) + '</span>' : '') + '<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="tbl tbl-garis mini" href="#/nota/' + encodeURIComponent(x.no) + '">Lihat nota</a>' + (x.status === 'gagal' && Sesi.peran() === 'OWNER' ? '<button class="tbl tbl-bahaya mini" data-buang="' + h(x.id) + '">Buang</button>' : '') + '</div></div>'; }).join('') + '</div>' : '<div class="kosong">' + ikon('cekBulat') + '<b>Semua nota sudah tersinkron</b></div>') +
      '<p class="b-sm redup-3">Nota disimpan di perangkat ini dulu lalu dikirim otomatis ke server. Jangan hapus data peramban sebelum antrean kosong.</p>',
      kaki: '<button class="tbl tbl-primer penuh" data-ulang>' + ikon('sinkron', 'ik-s') + 'Kirim ulang sekarang</button>',
      onBuka: function (el, api) {
        el.addEventListener('click', function (e) {
          if (e.target.closest('[data-ulang]')) { Outbox.simpan(Outbox.daftar().map(function (x) { x.status = 'antre'; x.galat = ''; return x; })); Outbox.kirim(); api.tutup(); }
          var b = e.target.closest('[data-buang]'); if (b) konfirmasi('Buang nota gagal?', 'Nota tidak akan tercatat di server. Pastikan sudah dicatat ulang secara manual.', { bahaya: true, ya: 'Buang' }).then(function (ok) { if (ok) { Outbox.hapus(b.getAttribute('data-buang')); api.tutup(); } });
        });
      } });
  }
};
window.addEventListener('online', function () { API.putus = false; Outbox.pil(); Outbox.kirim(); });
window.addEventListener('offline', function () { Outbox.pil(); });
setInterval(function () { if (Sesi.me && Outbox.tertunda() && navigator.onLine) Outbox.kirim(); }, 30000);
(function () {                                                        // tangkap info nomor nota dari server & cegah tutup shift saat antrean belum kosong
  var Tasli = T;
  T = function (a, p, o) {
    if (a === 'shift.tutup' && Outbox.tertunda()) return Promise.reject(new ApiError('ANTREAN', 'Masih ada ' + Outbox.tertunda() + ' nota belum tersinkron. Sambungkan internet dan tunggu antrean kosong sebelum tutup shift.'));
    var pr = Tasli(a, p, o); if (a === 'transaksi.simpan') pr = pr.then(function (r) { NotaKlien.terima(r && r.nota_seq); return r; });
    return pr;
  };
  var masukAsli = App.setelahMasuk;
  App.setelahMasuk = function () { masukAsli.apply(App, arguments); setTimeout(function () { Outbox.pil(); Outbox.kirim(); }, 1500); };
})();
function kurangiStokLokal(baris) {
  var d = Data.intip('produk.list', {}); if (!d || !d.produk) return;
  baris.forEach(function (b) { var p = d.produk.filter(function (x) { return x.id === b.kode_produk; })[0]; if (!p) return; p.stok = Math.round((p.stok - b.qty * b.isi) * 1000) / 1000; p.status_stok = p.stok <= 0 ? 'Habis' : p.stok <= p.stok_minimum ? 'Menipis' : 'Aman'; });
}
var prosesBayarAsli = prosesBayar;
prosesBayar = function (btn, pin) {
  var c = Sesi.boot && Sesi.boot.nota, luring = !navigator.onLine || API.putus;
  if (!c || pin || (!Number(c.instan) && !luring)) return prosesBayarAsli(btn, pin);
  if (luring && !Number(c.offline)) { Toast.tampil('Sedang offline dan mode offline dimatikan admin. Sambungkan internet.', 'galat'); return; }
  if (c.mode === 'bersama' && !luring) return prosesBayarAsli(btn, pin);
  var st = Keranjang.st, hh = Keranjang.hitung();
  if (!hh.baris.length) { Toast.tampil('Keranjang kosong.', 'galat'); return; }
  if (hh.galat.length) { Toast.tampil(hh.galat[0], 'galat'); return; }
  var kurang = Keranjang.stokCukup(); if (kurang.length) { Toast.tampil('Stok tidak cukup: ' + kurang.join(', '), 'galat'); return; }
  if (Bayar.metode === 'piutang') { if (!luring) return prosesBayarAsli(btn, pin); Toast.tampil('Penjualan piutang perlu koneksi internet (cek batas piutang).', 'galat'); return; }
  var perluPin = Sesi.peran() === 'KASIR' && hh.persen_manual > ((Sesi.boot && Sesi.boot.batas_diskon) || 0) + 1e-9;
  if (perluPin && !luring) return prosesBayarAsli(btn, pin);
  var bayar;
  if (Bayar.metode === 'tunai') { var dt = keAngka(Bayar.tunai) || hh.total; if (dt < hh.total) { Toast.tampil('Uang diterima kurang ' + rp(hh.total - dt) + '.', 'galat'); return; } bayar = [{ metode: 'tunai', nominal: dt }]; }
  else { if (Bayar.metode === 'ewallet' && !Bayar.ewallet) { Toast.tampil('Pilih jenis e-wallet.', 'galat'); return; } bayar = [{ metode: Bayar.metode, nominal: hh.total, no_referensi: (Bayar.ewallet ? Bayar.ewallet + ' ' : '') + Bayar.ref, bukti: Bayar.bukti }]; }
  var lanjut = function (pinO) {
    if (Sesi.peran() === 'KASIR' && !(Sesi.boot && Sesi.boot.shift)) { if (luring) { Toast.tampil('Shift belum dibuka. Buka shift saat online.', 'galat'); return; } return pastikanShift().then(function (ok) { if (ok) lanjut(pinO); }); }
    var d = new Date(), wkt = waktuLokal(d), nk = c.mode === 'per_kasir' ? NotaKlien.berikut(d) : { no: 'OFF-' + (c.kode || 'K') + '-' + Date.now().toString(36).toUpperCase(), n: 0, periode: '' };
    var payload = { items: st.items, diskon_nota: st.diskon_nota, id_pelanggan: st.id_pelanggan, pembayaran: bayar, jatuh_tempo: '', catatan: st.catatan, hold_id: st.hold_id, klien_id: Bayar.klien, pin_owner: pinO || '', instan: 1, offline: luring ? 1 : 0, nota_klien: nk, waktu_klien: wkt };
    var tunai = bayar[0].metode === 'tunai', diterima = bayar[0].nominal;
    var nota = { no_nota: nk.no, tanggal: wkt, kasir: Sesi.me.nama, tipe: 'offline', status: 'Lunas', pelanggan: { id: st.id_pelanggan || '', nama: st.pelanggan ? st.pelanggan.nama : 'Umum', hp: st.pelanggan ? (st.pelanggan.no_hp || '') : '' },
      items: hh.baris.map(function (b) { return { kode_produk: b.kode_produk, nama: b.nama, satuan: b.satuan, qty: b.qty, harga: b.harga, diskon_item: b.diskon_item, subtotal: b.subtotal }; }),
      subtotal: hh.bruto, diskon: hh.total_diskon, total: hh.total, dibayar: diterima, kembalian: tunai ? diterima - hh.total : 0, diskon_info: { promo_nota: hh.promo_nota },
      pembayaran: [{ metode: bayar[0].metode, nominal: tunai ? hh.total : diterima, no_referensi: bayar[0].no_referensi || '' }], piutang: null, kode_verifikasi: '', url_verifikasi: '', catatan: st.catatan || '', lokal: true, sementara: c.mode === 'bersama' };
    kurangiStokLokal(hh.baris); Keranjang.kosongkan(); resetBayar();
    Outbox.tambah({ id: payload.klien_id, no: nk.no, payload: payload, nota: nota, status: 'antre', dibuat: wkt });
    lembarSukses(nota);                                           // layar sukses tampil seketika, cetak menyusul
    setTimeout(function () {
      var prefs = Perangkat.ambil();
      try { if (prefs.kertas === 'A4' || prefs.kertas === 'A5') Struk.cetak('', {}, { kertas: prefs.kertas, htmlA4: Struk.htmlA4(nota, toko()) }); else Struk.cetak(Struk.template('STRUK'), Struk.dataNota(nota, toko()), {}).catch(function () { }); } catch (e) { }
      Router.segarkanDiam();
    }, 30);
  };
  if (perluPin) return mintaPIN('Diskon ' + hh.persen_manual + '% melebihi batas kasir. Masukkan PIN Owner (diverifikasi server saat sinkron).').then(function (p) { if (p) lanjut(p); });
  lanjut('');
};
var lembarSuksesAsli = lembarSukses;
lembarSukses = function (n) {
  lembarSuksesAsli(n);
  if (n.lokal) { var t = Lembar.tumpuk[Lembar.tumpuk.length - 1]; if (t) { var k = t.el.querySelector('.kosong span'); if (k) k.insertAdjacentHTML('afterend', '<span class="stat ' + (navigator.onLine ? 'stat-mint' : 'stat-kuning') + '">' + ikon(navigator.onLine ? 'sinkron' : 'wifiMati', 'ik-xs') + (navigator.onLine ? 'Tersimpan · sinkron otomatis' : 'Offline · disimpan di perangkat') + (n.sementara ? ' (nomor sementara)' : '') + '</span>'); } }
};
/* Kode barcode stiker: KODE = satuan pertama, KODE.2 = satuan kedua, dst. */
var cariKodeAsli = cariKode;
cariKode = function (kode, list) {
  var p = cariKodeAsli(kode, list); if (p) return p;
  var m = String(kode || '').trim().toUpperCase().match(/^(.+)\.(\d{1,2})$/); if (!m) return null;
  var q = cariKodeAsli(m[1], list); if (!q) return null; var s = q.satuan[+m[2] - 1]; if (!s) return q;
  return Object.assign({}, q, { _satuan: s.nama_satuan });
};
(function () { var tambahAsli = Keranjang.tambah; Keranjang.tambah = function (p, satuan, qty, diskon) { if (!satuan && p && p._satuan) satuan = p._satuan; return tambahAsli.call(Keranjang, p, satuan, qty, diskon); }; })();

/* Halaman nota: nota yang belum tersinkron ditampilkan dari perangkat; tombol Retur untuk nota kasir */
(function () {
  var asli = Halaman.nota.render;
  Halaman.nota.render = function (ctx) {
    var it = Outbox.cari(ctx.param);
    if (it) {
      var pref = Perangkat.ambil(), data = Struk.dataNota(it.nota, toko());
      ctx.el.innerHTML = kepalaHal('Nota #' + it.no, '#/pesanan?tab=riwayat') + '<div class="isi-hal" style="max-width:560px;display:grid;gap:16px;padding-top:16px"><div class="kartu rapat pl-info kuning">' + ikon('sinkron', 'ik-s') + '<span>Nota ini masih di antrean perangkat dan akan dikirim otomatis ke server.' + (it.galat ? ' <b class="merah">Gagal: ' + h(it.galat) + '</b>' : '') + '</span></div>' +
        '<div class="kartu" style="display:grid;place-items:center">' + Struk.html(Struk.render(Struk.template('STRUK'), data, { kertas: pref.kertas === '58' ? '58' : '80', logo: pref.logo, qr: false }), { kertas: pref.kertas === '58' ? '58' : '80', fs: 12 }) + '</div><button class="tbl tbl-primer besar" data-cetak>' + ikon('printer', 'ik-s') + 'Cetak Ulang</button></div>';
      ctx.on('click', '[data-cetak]', function () { Struk.cetak(Struk.template('STRUK'), data, {}); });
      return;
    }
    return Promise.resolve(asli(ctx)).then(function () {
      var n = Data.intip('transaksi.detail', { no_nota: ctx.param }), rc = Sesi.boot && Sesi.boot.plus && Sesi.boot.plus.retur;
      if (!n || !rc || !Number(rc.aktif) || n.tipe === 'online' || n.status === 'Batal' || n.status === 'Dibatalkan' || ['OWNER', 'KASIR'].indexOf(Sesi.peran()) < 0) return;
      var isi = ctx.el.querySelector('.isi-hal:not(.hanya-desktop)') || ctx.el.querySelector('.isi-hal');
      if (isi) isi.insertAdjacentHTML('afterbegin', '<div class="pl-nota-aksi">' + (n.total_retur ? '<span class="stat stat-kuning">' + ikon('urungkan', 'ik-xs') + 'Sudah diretur ' + rp(n.total_retur) + '</span>' : '') + (n.no_offline ? '<span class="stat stat-abu">Nomor offline: ' + h(n.no_offline) + '</span>' : '') + '<a class="tbl tbl-garis mini" href="#/retur?nota=' + encodeURIComponent(n.no_nota) + '">' + ikon('urungkan', 'ik-xs') + 'Retur barang</a></div>');
    });
  };
})();

/* ================================================================
 * 2. PESANAN ONLINE: verifikasi bukti bayar, antar, selesai
 * ================================================================ */
function infoPesananPlus(x) {
  if (!x.metode_bayar && !x.pengiriman) return '';
  return '<div class="pl-info-pes">' + (x.metode_nama ? '<span class="label-sku">' + ikon('dompet', 'ik-xs') + h(x.metode_nama) + '</span>' : '') + '<span class="label-sku">' + ikon(x.pengiriman === 'antar' ? 'kurir' : 'toko', 'ik-xs') + (x.pengiriman === 'antar' ? 'Antar' + (x.jarak_km ? ' ' + h(String(x.jarak_km).replace('.', ',')) + ' km' : '') : 'Ambil') + '</span>' +
    (x.status === 'Menunggu Verifikasi' ? '<span class="stat stat-oranye">' + ikon('gambar', 'ik-xs') + 'Bukti masuk</span>' : '') + (x.kadaluarsa ? '<span class="stat stat-abu">Lewat batas bayar</span>' : '') + '</div>';
}
function lembarPesanan(x, ctx) {
  var peran = Sesi.peran(), kurang = Math.max(0, x.total - x.dibayar), metode = { qris: 'qris', transfer: 'transfer', ewallet: 'ewallet', tunai: 'tunai' }[x.metode_jenis] || 'transfer', s = x.status;
  var bisaKelola = peran !== 'GUDANG', total = rp(x.total);
  var formBayar = function (judul) { return '<div class="kartu rapat" style="display:grid;gap:10px"><b class="t-md">' + judul + ' ' + rp(kurang) + '</b><div class="chips">' + ['transfer', 'qris', 'tunai', 'ewallet'].map(function (k) { return '<button class="chip kecil' + (k === metode ? ' aktif' : '') + '" data-pm="' + k + '">' + LABEL_METODE[k] + '</button>'; }).join('') + '</div><div class="masukan kecil">' + ikon('pagar', 'ik-s') + '<input id="lp-ref" placeholder="No. referensi (opsional)"></div><label class="cek"><input type="checkbox" id="lp-bayar"> Uang sudah diterima toko</label></div>'; };
  var isi = '<div class="baris-info"><span class="id redup-3">#' + h(x.id) + '</span>' + chipStatusPesanan(s) + '</div>' +
    '<div class="kartu rapat"><b class="t-md">' + h(x.pembeli) + '</b><div class="redup-3 b-sm" style="margin-top:4px">' + h(x.no_hp) + (x.alamat ? ' · ' + h(x.alamat) : '') + '</div>' + (x.catatan ? '<div class="b-sm" style="margin-top:6px">Catatan: ' + h(x.catatan) + '</div>' : '') + infoPesananPlus(x) +
    '<div class="tbl-row" style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><a class="tbl tbl-garis mini" target="_blank" rel="noopener" href="https://wa.me/' + h(String(x.no_hp).replace(/^0/, '62')) + '?text=' + encodeURIComponent('Halo ' + x.pembeli + ', pesanan ' + x.id + ' (' + total + ') status: ' + s + '.') + '">' + ikon('whatsapp', 'ik-xs') + 'WhatsApp</a>' +
    (x.lat && x.lng ? '<a class="tbl tbl-garis mini" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + h(x.lat) + ',' + h(x.lng) + '">' + ikon('peta', 'ik-xs') + 'Rute peta</a>' : '') + '<button class="tbl tbl-garis mini" data-slip>' + ikon('printer', 'ik-xs') + 'Cetak Slip</button></div></div>' +
    '<div class="daftar" style="gap:6px">' + x.items.map(function (i) { return '<div class="baris-info"><span>' + h(i.nama) + ' <span class="redup">× ' + angkaID(i.qty) + ' ' + h(i.satuan) + '</span></span><span class="angka">' + rp(i.subtotal) + '</span></div>'; }).join('') +
    '<div class="sekat"></div>' + (x.ongkir ? '<div class="baris-info"><span class="redup">Ongkir' + (x.jarak_km ? ' (' + h(String(x.jarak_km).replace('.', ',')) + ' km)' : '') + '</span><span class="angka">' + rp(x.ongkir) + '</span></div>' : '') + (x.biaya ? '<div class="baris-info"><span class="redup">Biaya penanganan ' + h(x.metode_nama) + '</span><span class="angka">' + rp(x.biaya) + '</span></div>' : '') +
    '<div class="baris-info besar"><span>Total</span><span>' + total.slice(0, -3) + '<mark>' + total.slice(-3) + '</mark></span></div><div class="baris-info"><span class="redup">Sudah dibayar</span><span class="angka">' + rp(x.dibayar) + '</span></div></div>' +
    (s === 'Menunggu Verifikasi' && x.bukti_url ? '<div class="kartu rapat" style="display:grid;gap:8px"><b class="t-md">' + ikon('gambar', 'ik-s') + ' Bukti bayar ' + h(x.metode_nama) + '</b><a href="' + h(x.bukti_url) + '" target="_blank" rel="noopener" class="pl-bukti"><img src="' + h(x.bukti_url) + '" alt="Bukti bayar" referrerpolicy="no-referrer"></a><span class="b-sm redup-3">Diunggah ' + h(relatif(x.bukti_waktu)) + '. Cocokkan nominal <b>' + total + '</b> (akhiran ' + String(Math.round(x.total)).slice(-3) + ') dengan mutasi ' + h(x.metode_nama) + '.</span></div>' : '') +
    (s === 'Menunggu Verifikasi' && x.pg_status === 'PAID' ? '<div class="kartu rapat pl-info hijau">' + ikon('cekBulat', 'ik-s') + '<span>Lunas otomatis lewat payment gateway.</span></div>' : '') +
    (s === 'Menunggu Pembayaran' ? '<div class="kartu rapat pl-info kuning">' + ikon('jamPasir', 'ik-s') + '<span>Menunggu pembeli membayar &amp; mengunggah bukti' + (x.batas_bayar ? ' sebelum ' + h(tglID(x.batas_bayar)) + ' ' + jamID(x.batas_bayar) : '') + '. Pesanan belum perlu diproses.</span></div>' + (bisaKelola ? formBayar('Catat pembayaran manual') : '') : '') +
    ((s === 'Menunggu Bayar' || ((s === 'Dikemas' || s === 'Dikirim') && kurang > 0)) && bisaKelola ? formBayar('Catat pembayaran') : '') +
    '<div><span class="l-md redup-3">Riwayat</span>' + x.riwayat.slice().reverse().map(function (r) { return '<div class="baris-info" style="font-size:13.5px"><span>' + h(r.status) + ' <span class="redup">· ' + h(r.oleh) + (r.catatan ? ' · ' + h(r.catatan) : '') + '</span></span><span class="redup">' + h(relatif(r.waktu)) + '</span></div>'; }).join('') + '</div>';
  var kaki = '';
  if (peran === 'GUDANG') kaki = s === 'Dikemas' ? '<button class="tbl tbl-aksen penuh" data-siap>' + ikon('cek', 'ik-s') + (x.siap ? 'Batalkan tanda siap' : 'Tandai siap diambil/dikirim') + '</button>' : '<button class="tbl tbl-garis penuh" data-tutup>Tutup</button>';
  else if (s === 'Menunggu Verifikasi') kaki = '<button class="tbl tbl-garis" data-tolak>' + ikon('tutup', 'ik-s') + 'Tolak bukti</button><button class="tbl tbl-primer" data-ke="Dikemas">' + ikon('cekBulat', 'ik-s') + 'Verifikasi &amp; Kemas</button>';
  else if (s === 'Menunggu Pembayaran' || s === 'Menunggu Bayar') kaki = '<button class="tbl tbl-bahaya" data-batal>Batalkan</button><button class="tbl tbl-primer" data-ke="Dikemas">' + ikon('paket', 'ik-s') + 'Konfirmasi &amp; Kemas</button>';
  else if (s === 'Dikemas') kaki = '<button class="tbl tbl-bahaya" data-batal>Batalkan</button>' + (x.pengiriman === 'antar' ? '<button class="tbl tbl-aksen" data-ke="Dikirim">' + ikon('kurir', 'ik-s') + 'Kirim</button>' : '') + '<button class="tbl tbl-primer" data-ke="Selesai">' + ikon('cekBulat', 'ik-s') + 'Selesai</button>';
  else if (s === 'Dikirim') kaki = '<button class="tbl tbl-primer penuh" data-ke="Selesai">' + ikon('cekBulat', 'ik-s') + 'Sudah diterima · Selesai</button>';
  else kaki = '<a class="tbl tbl-garis penuh" href="#/nota/' + encodeURIComponent(x.id) + '">' + ikon('dokumen', 'ik-s') + 'Lihat Nota</a>';
  if (s === 'Menunggu Verifikasi' && bisaKelola) kaki = '<button class="tbl tbl-bahaya mini" data-batal aria-label="Batalkan pesanan">' + ikon('hapus', 'ik-s') + '</button>' + kaki;
  Lembar.buka({ judul: 'Detail Pesanan', isi: isi, kaki: kaki, onBuka: function (el, api) {
    var ubah = function (btn, ke, extra) { return sibuk(btn, T('pesanan.status', Object.assign({ id: x.id, status: ke }, extra || {}))).then(function () { api.tutup(); Toast.tampil('Pesanan ' + x.id + ' → ' + ke); ctx.muatUlang(); }); };
    el.addEventListener('click', function (e) {
      var pm = e.target.closest('[data-pm]'); if (pm) { metode = pm.getAttribute('data-pm'); $$('[data-pm]', el).forEach(function (q) { q.classList.toggle('aktif', q === pm); }); }
      if (e.target.closest('[data-slip]')) { T('transaksi.detail', { no_nota: x.id }).then(function (n) { var d = Struk.dataNota(n, toko()); d.STATUS = x.status.toUpperCase(); d.CATATAN = x.catatan; d.KIRIM = x.pengiriman === 'antar' ? 'Diantar' + (x.jarak_km ? ' ' + x.jarak_km + ' km' : '') : 'Ambil di toko'; d.METODE = x.metode_nama || '-'; d.ONGKIR = x.ongkir; d.BIAYA = x.biaya; d.JARAK = x.jarak_km ? '(' + x.jarak_km + ' km)' : ''; Struk.cetak(Struk.template('PESANAN') || Struk.template('STRUK'), d, {}); }).catch(galatKeToast); }
      var sp = e.target.closest('[data-siap]'); if (sp) sibuk(sp, T('pesanan.siap', { id: x.id, siap: x.siap ? 0 : 1 })).then(function () { api.tutup(); Toast.tampil('Status siap diperbarui'); ctx.muatUlang(); }).catch(galatKeToast);
      var b = e.target.closest('[data-batal]'); if (b) konfirmasi('Batalkan pesanan ' + x.id + '?', 'Stok yang sudah dipotong dikembalikan.' + (x.dibayar ? ' Dana ' + rp(x.dibayar) + ' perlu dikembalikan ke pembeli.' : ''), { input: 'Alasan', ya: 'Batalkan', bahaya: true }).then(function (al) { if (al) ubah(b, 'Dibatalkan', { catatan: al }).catch(galatKeToast); });
      var tl = e.target.closest('[data-tolak]'); if (tl) konfirmasi('Tolak bukti bayar?', 'Pembeli diminta mengunggah ulang bukti yang benar. Tulis alasannya (dikirim ke pembeli).', { input: 'Alasan (mis. nominal kurang / bukti tidak terbaca)', ya: 'Tolak bukti', bahaya: true }).then(function (al) { if (al) ubah(tl, 'Menunggu Pembayaran', { catatan: al }).catch(galatKeToast); });
      var k = e.target.closest('[data-ke]'); if (k) {
        var ke = k.getAttribute('data-ke'), cb = el.querySelector('#lp-bayar'), bayar = cb && cb.checked ? [{ metode: metode, nominal: kurang, no_referensi: (el.querySelector('#lp-ref') || {}).value || '' }] : [];
        (bayar.some(function (q) { return q.metode === 'tunai'; }) ? pastikanShift() : Promise.resolve(true)).then(function (ok) { if (ok) ubah(k, ke, { pembayaran: bayar }).catch(galatKeToast); });
      }
    });
  } });
}

/* ================================================================
 * 3. RETUR PELANGGAN OFFLINE
 * ================================================================ */
Router.daftar('retur', {
  judul: 'Retur Barang', peran: ['OWNER', 'KASIR'], nav: 'pesanan', navD: 'retur',
  muat: function () { return [['retur.list', {}]]; },
  render: function (ctx) {
    var st = HST.retur = HST.retur || { no: '', cek: null, pilih: {}, kondisi: {}, metode: 'tunai', alasan: '' };
    if (ctx.q.nota && ctx.q.nota !== st.no) { st.no = ctx.q.nota; st.cek = null; st.pilih = {}; }
    return Q('retur.list', {}).then(function (riw) {
      if (ctx.basi()) return;
      var c = st.cek;
      var hitung = function () { var t = 0; if (!c) return { total: 0, potong: 0, kas: 0 }; c.items.forEach(function (i) { t += (st.pilih[i.id_item] || 0) * i.harga_bersih; }); var pot = Math.min(c.piutang_sisa || 0, t); return { total: t, potong: pot, kas: t - pot }; };
      var formHtml = function () {
        if (!c) return '<div class="kosong">' + ikon('urungkan') + '<b>Cari nota yang akan diretur</b><span>Ketik/scan nomor nota (barcode atau QR di struk). Retur khusus nota kasir (pelanggan offline).</span></div>';
        var r = hitung();
        return '<div class="kartu" style="display:grid;gap:14px"><div class="baris-info"><div><b class="t-md">#' + h(c.no_nota) + '</b><div class="b-sm redup-3">' + h(relatif(c.tanggal)) + ' · ' + h(c.pelanggan) + ' · kasir ' + h(c.kasir) + '</div></div>' + chipStatusNota(c.status) + '</div>' +
          (c.lewat_batas ? '<div class="pl-info kuning kartu rapat">' + ikon('awas', 'ik-s') + '<span>Nota berumur ' + c.umur_hari + ' hari (batas retur ' + c.maks_hari + ' hari) — perlu PIN Owner.</span></div>' : '') +
          '<div class="daftar" style="gap:10px">' + c.items.map(function (i) { var q = st.pilih[i.id_item] || 0, kd = st.kondisi[i.id_item] || 'layak'; return '<div class="rt-item' + (q ? ' aktif' : '') + '"><div style="min-width:0"><b>' + h(i.nama) + '</b><div class="b-sm redup-3">' + angkaID(i.qty) + ' ' + h(i.satuan) + ' × ' + rp(i.harga_bersih) + (i.sudah ? ' · sudah diretur ' + angkaID(i.sudah) : '') + '</div>' +
            (q ? '<div class="chips" style="margin-top:6px"><button class="chip kecil' + (kd === 'layak' ? ' aktif' : '') + '" data-kd="' + h(i.id_item) + '|layak">Layak jual (masuk stok)</button><button class="chip kecil' + (kd === 'rusak' ? ' aktif' : '') + '" data-kd="' + h(i.id_item) + '|rusak">Rusak</button></div>' : '') + '</div>' +
            (i.sisa > 0 ? '<div class="stepper"><button data-rq="' + h(i.id_item) + '|-1" aria-label="Kurangi">' + ikon('kurang') + '</button><span class="nilai">' + angkaID(q) + '</span><button class="plus-g" data-rq="' + h(i.id_item) + '|1" aria-label="Tambah">' + ikon('tambah') + '</button></div>' : '<span class="stat stat-abu">Habis diretur</span>') + '</div>'; }).join('') + '</div>' +
          '<div class="medan"><span class="lbl">Alasan retur</span><div class="chips bungkus">' + ['Rusak/cacat', 'Salah beli', 'Kedaluwarsa', 'Tidak sesuai'].map(function (a) { return '<button class="chip kecil' + (st.alasan === a ? ' aktif' : '') + '" data-al="' + a + '">' + a + '</button>'; }).join('') + '</div><div class="masukan kecil"><input id="rt-al" value="' + h(st.alasan) + '" placeholder="Tulis alasan"></div></div>' +
          '<div class="medan"><span class="lbl">Pengembalian dana</span><div class="chips bungkus">' + [['tunai', 'Tunai'], ['transfer', 'Transfer'], ['qris', 'QRIS'], ['ewallet', 'E-Wallet'], ['tukar', 'Tukar barang']].map(function (m) { return '<button class="chip kecil' + (st.metode === m[0] ? ' aktif' : '') + '" data-mr="' + m[0] + '">' + m[1] + '</button>'; }).join('') + '</div></div>' +
          '<div style="background:var(--abu);border-radius:14px;padding:14px;display:grid;gap:6px"><div class="baris-info"><span class="redup-3">Nilai retur</span><b class="angka">' + rp(r.total) + '</b></div>' + (r.potong ? '<div class="baris-info"><span class="redup-3">Memotong piutang nota ini</span><b class="angka">− ' + rp(r.potong) + '</b></div>' : '') + '<div class="baris-info besar"><span>' + (st.metode === 'tukar' ? 'Nilai tukar barang' : 'Dikembalikan ke pelanggan') + '</span><span class="hijau angka">' + rp(r.kas) + '</span></div></div>' +
          '<button class="tbl tbl-primer besar penuh" data-simpan-rt' + (r.total ? '' : ' disabled') + '>' + ikon('urungkan', 'ik-s') + 'Simpan Retur' + (c.butuh_pin ? ' (PIN Owner)' : '') + '</button></div>';
      };
      var riwHtml = function () { return riw.length ? '<div class="daftar">' + riw.slice(0, 30).map(function (r) { return '<div class="kartu-daftar" style="gap:6px"><div class="baris-atas"><span class="id">' + h(r.id) + '</span><span class="stat stat-kuning">' + rp(r.total) + '</span></div><div class="ringkas b-sm">' + h(relatif(r.tanggal)) + ' · nota <a class="tautan" href="#/nota/' + encodeURIComponent(r.no_nota) + '">' + h(r.no_nota) + '</a> · ' + h(r.pelanggan) + '</div><div class="b-sm redup-3">' + r.items.map(function (i) { return h(i.nama) + ' ×' + angkaID(i.qty) + ' (' + i.kondisi + ')'; }).join(', ') + ' · ' + h(r.alasan) + '</div></div>'; }).join('') + '</div>' : '<div class="kosong">' + ikon('riwayat') + '<b>Belum ada retur 30 hari terakhir</b></div>'; };
      ctx.el.innerHTML = kepalaHal('Retur Barang', '#/' + App.halamanAwal(), '', { judulD: 'Retur Barang', sub: 'Retur pelanggan offline: stok layak kembali ke batch asal, uang/piutang otomatis disesuaikan.' }) +
        '<div class="isi-hal">' + SubMenu.bar(SubMenu.dd('pesanan', 'retur', { label: 'Menu pesanan' })) + '<div class="grid-laporan dua" style="align-items:start"><div style="display:grid;gap:14px"><form class="kartu" id="f-rt" style="display:flex;gap:10px;flex-wrap:wrap"><label class="cari putih" style="flex:1;min-width:200px;height:52px">' + ikon('cari') + '<input id="rt-no" placeholder="Nomor nota (TRX-…)" value="' + h(st.no) + '" autocapitalize="characters"></label><button type="button" class="tbl tbl-garis" data-scan-rt>' + ikon('scan', 'ik-s') + 'Scan</button><button class="tbl tbl-primer">Cari</button></form><div id="rt-form">' + formHtml() + '</div></div>' +
        '<div style="display:grid;gap:12px"><div class="bagian-judul"><h2>Riwayat retur</h2><span class="redup">30 hari</span></div>' + riwHtml() + '</div></div></div>';
      var cari = function (btn) { var no = ($('#rt-no', ctx.el).value || '').trim().toUpperCase(); if (!no) return; st.no = no; return sibuk(btn, T('retur.cek', { no_nota: no })).then(function (r) { st.cek = c = r; st.pilih = {}; st.kondisi = {}; $('#rt-form', ctx.el).innerHTML = formHtml(); }).catch(galatKeToast); };
      var gambarUlang = function () { $('#rt-form', ctx.el).innerHTML = formHtml(); };
      ctx.on('submit', '#f-rt', function (e, f) { e.preventDefault(); cari(f.querySelector('.tbl-primer')); });
      ctx.on('click', '[data-scan-rt]', function () { lembarScan(function (kode) { var m = String(kode).match(/#\/v\/([^.]+)\./); $('#rt-no', ctx.el).value = m ? decodeURIComponent(m[1]) : kode; cari(null); }); });
      ctx.on('click', '[data-rq]', function (e, b) { var p = b.getAttribute('data-rq').split('|'), it = c.items.filter(function (i) { return i.id_item === p[0]; })[0]; var q = Math.min(it.sisa, Math.max(0, (st.pilih[p[0]] || 0) + +p[1])); st.pilih[p[0]] = q; gambarUlang(); });
      ctx.on('click', '[data-kd]', function (e, b) { var p = b.getAttribute('data-kd').split('|'); st.kondisi[p[0]] = p[1]; gambarUlang(); });
      ctx.on('click', '[data-al]', function (e, b) { st.alasan = b.getAttribute('data-al'); gambarUlang(); });
      ctx.on('input', '#rt-al', function (e, i) { st.alasan = i.value; });
      ctx.on('click', '[data-mr]', function (e, b) { st.metode = b.getAttribute('data-mr'); gambarUlang(); });
      if (st.no && !c) ctx.nanti(function () { cari(null); });
      ctx.on('click', '[data-simpan-rt]', function (e, b) {
        var items = Object.keys(st.pilih).filter(function (k) { return st.pilih[k] > 0; }).map(function (k) { return { id_item: k, qty: st.pilih[k], kondisi: st.kondisi[k] || 'layak' }; });
        if (!st.alasan.trim()) { Toast.tampil('Tulis alasan retur.', 'galat'); return; }
        var kirim = function (pin) {
          return sibuk(b, T('retur.simpan', { no_nota: c.no_nota, items: items, alasan: st.alasan, metode_refund: st.metode, pin_owner: pin || '' })).then(function (r) {
            HST.retur = null; var data = { TOKO_NAMA: toko().nama_toko, TOKO_ALAMAT: toko().alamat, RETUR: r.id, TANGGAL: String(r.tanggal).slice(0, 16), NOTA: r.no_nota, PELANGGAN: r.pelanggan || 'Umum', KASIR: r.kasir, ITEM: r.items.map(function (i) { return { NAMA: i.nama, QTY: i.qty, SATUAN: i.satuan, KONDISI: i.kondisi, SUB: i.subtotal }; }), TOTAL: r.total, POTONG: r.potong_piutang, KAS: r.refund_kas, METODE: LABEL_METODE[r.metode_refund] || 'Tukar barang', ALASAN: r.alasan };
            Lembar.buka({ judul: 'Retur tersimpan', isi: '<div class="kosong" style="padding:6px">' + ikon('cekBulat') + '<b>' + h(r.id) + '</b><span>Nilai retur ' + rp(r.total) + (r.potong_piutang ? ' · potong piutang ' + rp(r.potong_piutang) : '') + (r.refund_kas ? ' · dikembalikan ' + rp(r.refund_kas) + ' (' + (LABEL_METODE[r.metode_refund] || 'tukar barang') + ')' : '') + '</span></div>',
              kaki: '<button class="tbl tbl-garis" data-cetak-rt>' + ikon('printer', 'ik-s') + 'Cetak bukti retur</button><button class="tbl tbl-primer" data-tutup>Selesai</button>', onBuka: function (el) { el.querySelector('[data-cetak-rt]').onclick = function () { Struk.cetak(Struk.template('RETUR'), data, {}); }; }, onTutup: function () { ctx.muatUlang(); } });
          }).catch(function (er) {
            if (er.code === 'BUTUH_OTORISASI') return mintaPIN(er.message).then(function (p) { if (p) kirim(p); });
            if (er.code === 'SHIFT_TUTUP') { Sesi.boot.shift = null; return pastikanShift().then(function (ok) { if (ok) kirim(pin); }); }
            galatKeToast(er);
          });
        };
        if (c.butuh_pin) mintaPIN(c.lewat_batas ? 'Nota melewati batas hari retur.' : 'Retur oleh kasir perlu persetujuan Owner.').then(function (p) { if (p) kirim(p); }); else kirim('');
      });
    });
  }
});

/* ================================================================
 * 4. STIKER BARCODE HARGA
 * ================================================================ */
var UKURAN_LABEL = [['30x20', 'Label 30×20 mm'], ['40x30', 'Label 40×30 mm'], ['50x30', 'Label 50×30 mm'], ['58x40', 'Label 58×40 mm'], ['A4-3x8', 'A4 · 24 label (70×37)'], ['A4-4x10', 'A4 · 40 label (52×30)'], ['A4-5x13', 'A4 · 65 label (38×21)']];
function ukuranLabel(u) { var a = { 'A4-3x8': [70, 37.1, 3, 8], 'A4-4x10': [52.5, 29.7, 4, 10], 'A4-5x13': [38.1, 21.2, 5, 13] }[u]; if (a) return { w: a[0], h: a[1], kolom: a[2], baris: a[3], a4: true }; var m = String(u).match(/^(\d+)x(\d+)$/); return { w: m ? +m[1] : 40, h: m ? +m[2] : 30, a4: false }; }
function htmlLabel(x, c, t) {
  var u = ukuranLabel(c.ukuran), kecil = u.h < 25;
  return '<div class="lbl-stiker" style="width:' + u.w + 'mm;height:' + u.h + 'mm;font-size:' + (kecil ? 1.9 : 2.4) + 'mm">' + (Number(c.toko) && !kecil ? '<span class="lbl-toko">' + h(t.nama_toko || '') + '</span>' : '') + (Number(c.nama) ? '<b class="lbl-nama">' + h(x.nama) + '</b>' : '') +
    (Number(c.harga) ? '<span class="lbl-harga">' + rp(x.harga) + (Number(c.satuan) ? '<small>/' + h(x.satuan) + '</small>' : '') + '</span>' : '') + (Number(c.grosir) && x.grosir ? '<span class="lbl-grosir">Grosir ' + rp(x.grosir) + ' min ' + x.min + '</span>' : '') +
    (Number(c.barcode) ? '<span class="lbl-bar">' + Struk.code128Svg(x.kode).replace(/style="width:[^"]*"/, 'style="width:100%;height:100%"') + '</span>' : Number(c.kode) ? '<span class="lbl-kode">' + h(x.kode) + '</span>' : '') + (Number(c.tanggal) ? '<span class="lbl-tgl">' + tglID(tglISO()) + '</span>' : '') + '</div>';
}
function cetakLabel(daftar, c) {
  var u = ukuranLabel(c.ukuran), t = toko(), kolom = u.a4 ? u.kolom : Math.min(3, Math.max(1, Number(c.kolom) || 1)), isi = '';
  daftar.forEach(function (x) { for (var i = 0; i < x.n; i++) isi += htmlLabel(x, c, t); });
  var area = document.getElementById('cetak-area'), st = document.getElementById('gaya-cetak');
  if (!st) { st = document.createElement('style'); st.id = 'gaya-cetak'; document.head.appendChild(st); }
  st.textContent = u.a4 ? '@page{size:A4;margin:0}@media print{#cetak-area .lbl-lembar{display:grid;grid-template-columns:repeat(' + kolom + ',' + u.w + 'mm);grid-auto-rows:' + u.h + 'mm;padding:' + ((297 - u.h * u.baris) / 2).toFixed(1) + 'mm ' + ((210 - u.w * kolom) / 2).toFixed(1) + 'mm}}'
    : '@page{size:' + (u.w * kolom + (kolom - 1) * 2) + 'mm ' + u.h + 'mm;margin:0}@media print{#cetak-area .lbl-lembar{display:grid;grid-template-columns:repeat(' + kolom + ',' + u.w + 'mm);column-gap:2mm}#cetak-area .lbl-stiker{break-inside:avoid;page-break-inside:avoid}}';
  area.innerHTML = '<div class="lbl-lembar">' + isi + '</div>';
  setTimeout(function () { window.print(); }, 60);
}
Router.daftar('label', {
  judul: 'Stiker Barcode', peran: ['OWNER', 'GUDANG'], nav: function () { return Sesi.peran() === 'GUDANG' ? 'stok' : 'profil'; }, navD: 'label',
  muat: function () { return [['produk.list', {}]]; },
  render: function (ctx) {
    return Q('produk.list', {}).then(function (d) {
      if (ctx.basi()) return;
      var st = HST.label = HST.label || { pilih: {}, q: '', kat: '' }, cfg = Object.assign({}, (Sesi.boot.plus && Sesi.boot.plus.label) || {}, bacaLokal('tk_label', {}) || {}), t = toko();
      var baris = []; d.produk.forEach(function (p) { p.satuan.forEach(function (s, i) { baris.push({ key: p.id + '|' + i, p: p, nama: p.nama, satuan: s.nama_satuan, harga: s.harga_eceran, grosir: s.harga_grosir, min: s.min_qty_grosir, kode: i === 0 ? p.kode : p.kode + '.' + (i + 1), kategori: p.kategori }); }); });
      var terpilih = function () { return baris.filter(function (b) { return st.pilih[b.key] > 0; }).map(function (b) { return Object.assign({}, b, { n: st.pilih[b.key] }); }); };
      var daftarHtml = function () { var q = st.q.toLowerCase(); var l = baris.filter(function (b) { return (!st.kat || b.kategori === st.kat) && (!q || (b.nama + ' ' + b.kode).toLowerCase().indexOf(q) >= 0); });
        return l.length ? l.map(function (b) { var n = st.pilih[b.key] || 0; return '<div class="lbl-baris' + (n ? ' aktif' : '') + '"><label class="cek"><input type="checkbox" data-cek="' + h(b.key) + '"' + (n ? ' checked' : '') + '></label><div style="min-width:0;flex:1"><b>' + h(b.nama) + '</b><div class="b-sm redup-3"><span class="label-sku">' + h(b.kode) + '</span> ' + h(b.satuan) + ' · ' + rp(b.harga) + '</div></div><div class="stepper"><button data-lq="' + h(b.key) + '|-1" aria-label="Kurangi">' + ikon('kurang') + '</button><span class="nilai">' + n + '</span><button class="plus-g" data-lq="' + h(b.key) + '|1" aria-label="Tambah">' + ikon('tambah') + '</button></div></div>'; }).join('') : '<div class="kosong">' + ikon('cari') + '<b>Produk tidak ditemukan</b></div>'; };
      var pratinjau = function () { var p = terpilih(), total = p.reduce(function (a, x) { return a + x.n; }, 0), contoh = p.length ? p : baris.slice(0, 2).map(function (b) { return Object.assign({}, b, { n: 1 }); }); return '<div class="b-sm redup-3" style="margin-bottom:8px">' + (total ? total + ' stiker dari ' + p.length + ' produk' : 'Contoh tampilan (pilih produk di kiri)') + '</div><div class="lbl-pratinjau">' + contoh.slice(0, 6).map(function (x) { return htmlLabel(x, cfg, t); }).join('') + '</div>'; };
      var tog = function (k, l) { return '<label class="cek"><input type="checkbox" data-isi="' + k + '"' + (Number(cfg[k]) ? ' checked' : '') + '> ' + l + '</label>'; };
      ctx.el.innerHTML = kepalaHal('Stiker Barcode', Sesi.peran() === 'GUDANG' ? '#/stok' : '#/profil', '', { judulD: 'Cetak Stiker Barcode Harga', sub: 'Tempel di rak/kemasan. Scanner di kasir langsung mengenali produk & satuannya.' }) +
        '<div class="isi-hal">' + SubMenu.bar(SubMenu.dd('stok', 'label', { label: 'Menu stok & gudang' })) + '<div class="grid-laporan dua" style="align-items:start"><div class="kartu" style="display:grid;gap:12px"><label class="cari" style="height:50px">' + ikon('cari') + '<input id="lb-q" placeholder="Cari produk / kode" value="' + h(st.q) + '"></label><div class="chips no-scroll"><button class="chip kecil' + (st.kat ? '' : ' aktif') + '" data-kt="">Semua</button>' + d.kategori.map(function (k) { return '<button class="chip kecil' + (st.kat === k.nama ? ' aktif' : '') + '" data-kt="' + h(k.nama) + '">' + h(k.nama) + '</button>'; }).join('') + '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="tbl tbl-garis mini" data-semua>' + ikon('cek', 'ik-xs') + 'Pilih yang tampil</button><button class="tbl tbl-garis mini" data-kosong>Kosongkan</button></div><div class="daftar" id="lb-daftar" style="gap:8px;max-height:62vh;overflow:auto">' + daftarHtml() + '</div></div>' +
        '<div style="display:grid;gap:14px"><div class="kartu" style="display:grid;gap:12px"><h3>Ukuran &amp; isi stiker</h3><div class="medan"><label for="lb-uk">Ukuran kertas label</label><div class="masukan kecil"><select id="lb-uk">' + UKURAN_LABEL.map(function (u) { return '<option value="' + u[0] + '"' + (cfg.ukuran === u[0] ? ' selected' : '') + '>' + u[1] + '</option>'; }).join('') + '</select></div></div>' +
        (ukuranLabel(cfg.ukuran).a4 ? '' : '<div class="medan"><span class="lbl">Kolom per baris (rol label)</span><div class="chips">' + [1, 2, 3].map(function (n) { return '<button class="chip kecil' + (Number(cfg.kolom || 1) === n ? ' aktif' : '') + '" data-kol="' + n + '">' + n + ' kolom</button>'; }).join('') + '</div></div>') +
        '<div class="lbl-tog">' + tog('toko', 'Nama toko') + tog('nama', 'Nama produk') + tog('harga', 'Harga') + tog('satuan', 'Satuan') + tog('barcode', 'Barcode') + tog('kode', 'Kode (tanpa barcode)') + tog('grosir', 'Harga grosir') + tog('tanggal', 'Tanggal cetak') + '</div>' + (Sesi.peran() === 'OWNER' ? '<button class="tbl tbl-teks mini" data-bawaan>' + ikon('simpan', 'ik-xs') + 'Jadikan bawaan toko</button>' : '') + '</div>' +
        '<div class="kartu"><h3 style="margin-bottom:10px">Pratinjau</h3><div id="lb-pra">' + pratinjau() + '</div></div>' +
        '<div class="baris-tbl" style="display:flex;gap:10px;flex-wrap:wrap"><button class="tbl tbl-primer besar" data-cetak-lb>' + ikon('printer', 'ik-s') + 'Cetak (printer label / A4)</button><button class="tbl tbl-garis besar" data-cetak-th>' + ikon('bluetooth', 'ik-s') + 'Printer thermal kasir</button></div><p class="b-sm redup-3">Kode barcode: satuan pertama memakai kode produk (mis. <b>NPK-50</b>), satuan berikutnya diberi akhiran (<b>NPK-50.2</b>) sehingga scanner kasir langsung memilih satuan yang benar.</p></div></div></div>';
      var segar = function () { $('#lb-daftar', ctx.el).innerHTML = daftarHtml(); $('#lb-pra', ctx.el).innerHTML = pratinjau(); };
      var simpanCfg = function () { simpanLokal('tk_label', cfg); $('#lb-pra', ctx.el).innerHTML = pratinjau(); };
      ctx.on('input', '#lb-q', debounce(function (e) { st.q = e.target.value; segar(); }, 150));
      ctx.on('click', '[data-kt]', function (e, b) { st.kat = b.getAttribute('data-kt'); $$('[data-kt]', ctx.el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); segar(); });
      ctx.on('change', '[data-cek]', function (e, i) { st.pilih[i.getAttribute('data-cek')] = i.checked ? Math.max(1, st.pilih[i.getAttribute('data-cek')] || 0) : 0; segar(); });
      ctx.on('click', '[data-lq]', function (e, b) { var p = b.getAttribute('data-lq').split('|'); st.pilih[p[0]] = Math.max(0, Math.min(500, (st.pilih[p[0]] || 0) + +p[1])); segar(); });
      ctx.on('click', '[data-semua]', function () { $$('[data-cek]', ctx.el).forEach(function (i) { var k = i.getAttribute('data-cek'); st.pilih[k] = Math.max(1, st.pilih[k] || 0); }); segar(); });
      ctx.on('click', '[data-kosong]', function () { st.pilih = {}; segar(); });
      ctx.on('change', '#lb-uk', function (e, s) { cfg.ukuran = s.value; simpanCfg(); ctx.muatUlang(); });
      ctx.on('click', '[data-kol]', function (e, b) { cfg.kolom = +b.getAttribute('data-kol'); $$('[data-kol]', ctx.el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); simpanCfg(); });
      ctx.on('change', '[data-isi]', function (e, i) { cfg[i.getAttribute('data-isi')] = i.checked ? 1 : 0; simpanCfg(); });
      ctx.on('click', '[data-bawaan]', function (e, b) { sibuk(b, T('plus.simpan', { kunci: 'label', nilai: cfg })).then(function (r) { Sesi.boot.plus.label = r.nilai; Toast.tampil('Disimpan sebagai bawaan toko'); }).catch(galatKeToast); });
      ctx.on('click', '[data-cetak-lb]', function () { var p = terpilih(); if (!p.length) { Toast.tampil('Pilih produk & jumlah stiker dulu.', 'galat'); return; } cetakLabel(p, cfg); });
      ctx.on('click', '[data-cetak-th]', function () { var p = terpilih(); if (!p.length) { Toast.tampil('Pilih produk & jumlah stiker dulu.', 'galat'); return; } var item = []; p.forEach(function (x) { for (var i = 0; i < x.n; i++) item.push({ NAMA: Number(cfg.nama) ? x.nama : '', HARGA: x.harga, SATUAN: Number(cfg.satuan) ? x.satuan : '', KODE: x.kode, TOKO: Number(cfg.toko) ? t.nama_toko : '' }); }); Struk.cetak(Struk.template('LABEL'), { ITEM: item }, { logo: false, qr: false }); });
    });
  }
});

/* ================================================================
 * 5. PENGATURAN BARU
 * ================================================================ */
(function () {
  var i = TAB_SET.map(function (t) { return t[0]; }).indexOf('pelanggan');
  TAB_SET.splice(i + 1, 0, ['onboarding', 'Studio Onboarding', 'gambar'], ['pembayaran', 'Pembayaran & Ongkir', 'dompet']);
  var j = TAB_SET.map(function (t) { return t[0]; }).indexOf('struk');
  TAB_SET.splice(j + 1, 0, ['kasir', 'Nota & Retur', 'pagar']);
  var k = TAB_SET.map(function (t) { return t[0]; }).indexOf('notif');
  TAB_SET.splice(k + 1, 0, ['cs', 'CS AI', 'bot']);
})();
function tglBox(nama, label, nilai) { return '<label class="cek"><input type="checkbox" name="' + nama + '"' + (Number(nilai) ? ' checked' : '') + '> ' + label + '</label>'; }
function medanP(nama, label, nilai, opsi) { opsi = opsi || {}; return '<div class="medan"><label>' + label + '</label><div class="masukan' + (opsi.area ? ' area' : ' kecil') + '">' + (opsi.awal ? '<span class="awalan">' + opsi.awal + '</span>' : '') + (opsi.area ? '<textarea name="' + nama + '" rows="' + (opsi.baris || 2) + '">' + h(nilai) + '</textarea>' : '<input name="' + nama + '" value="' + h(nilai) + '"' + (opsi.tipe ? ' type="' + opsi.tipe + '"' : '') + (opsi.num ? ' inputmode="decimal"' : '') + (opsi.ph ? ' placeholder="' + h(opsi.ph) + '"' : '') + '>') + '</div>' + (opsi.bantu ? '<span class="bantuan">' + opsi.bantu + '</span>' : '') + '</div>'; }
function kartuSet(ikonN, judul, sub, isi) { return '<div class="kartu" style="display:grid;gap:14px;padding:24px"><div class="kartu-judul" style="margin:0;justify-content:flex-start;gap:14px"><div class="ikon-kotak">' + ikon(ikonN) + '</div><div><h3 style="font-size:20px">' + judul + '</h3>' + (sub ? '<p class="redup-3 b-sm">' + sub + '</p>' : '') + '</div></div>' + isi + '</div>'; }

/* ---------- Studio Onboarding ---------- */
function setTab_onboarding(ctx, kepala) {
  return Promise.all([Q('plus.get', {}), katalogCepat()]).then(function (res) {
    if (ctx.basi()) return;
    var plus = res[0], k = res[1], o = HST.studio || JSON.parse(JSON.stringify(plus.onboarding)), pd = HST.studioPd || JSON.parse(JSON.stringify(plus.panduan_pelanggan));
    HST.studio = o; HST.studioPd = pd;
    var produkOpsi = function (pilih) { return '<option value="">— pilih produk —</option>' + (k.produk || []).map(function (p) { return '<option value="' + h(p.id) + '"' + (p.id === pilih ? ' selected' : '') + '>' + h(p.nama) + '</option>'; }).join(''); };
    var chipPilih = function (path, nilai, daftar) { return '<div class="chips bungkus">' + daftar.map(function (x) { return '<button type="button" class="chip kecil' + (String(nilai) === String(x[0]) ? ' aktif' : '') + '" data-set="' + path + '" data-val="' + h(x[0]) + '">' + (x[2] ? ikon(x[2], 'ik-xs') : '') + h(x[1]) + '</button>'; }).join('') + '</div>'; };
    var slideHtml = function (s, i) {
      return '<div class="st-slide' + (Number(s.aktif) ? '' : ' mati') + '"><div class="st-slide-kepala"><b>Slide ' + (i + 1) + '</b><label class="cek"><input type="checkbox" data-set="slides.' + i + '.aktif"' + (Number(s.aktif) ? ' checked' : '') + '> Tampil</label><span style="flex:1"></span><button type="button" class="tbl-ikon polos" data-geser-s="' + i + '|-1" aria-label="Naikkan">' + ikon('naikP', 'ik-s') + '</button><button type="button" class="tbl-ikon polos" data-geser-s="' + i + '|1" aria-label="Turunkan">' + ikon('turunP', 'ik-s') + '</button><button type="button" class="tbl-ikon polos" data-hapus-s="' + i + '" aria-label="Hapus slide">' + ikon('hapus', 'ik-s') + '</button></div>' +
        chipPilih('slides.' + i + '.jenis', s.jenis, [['ilustrasi', 'Ilustrasi', 'kanvas'], ['gambar', 'Foto/gambar promo', 'gambar'], ['produk', 'Produk promo', 'paket']]) +
        (s.jenis === 'gambar' ? '<div class="st-gambar">' + (s.gambar_url || s.gambar ? '<img src="' + h(s.gambar_url || fotoPL(s.gambar)) + '" alt="" referrerpolicy="no-referrer">' : '<span class="redup-3 b-sm">Belum ada gambar</span>') + '<button type="button" class="tbl tbl-garis mini" data-unggah="slides.' + i + '">' + ikon('unggah', 'ik-xs') + 'Unggah gambar</button></div>'
          : s.jenis === 'produk' ? '<div class="medan"><label>Produk yang dipromosikan</label><div class="masukan kecil"><select data-set="slides.' + i + '.produk">' + produkOpsi(s.produk) + '</select></div></div>'
          : chipPilih('slides.' + i + '.ilustrasi', s.ilustrasi, [['sawah', 'Sawah & petani'], ['benih', 'Tunas & benih'], ['pupuk', 'Karung pupuk']])) +
        '<div class="st-2">' + ['judul_kecil|Judul kecil', 'judul_besar|Judul besar (kosong = nama toko/produk)', 'sub|Kalimat promosi', 'tombol|Teks tombol'].map(function (f) { var p = f.split('|'); return '<div class="medan"><label>' + p[1] + '</label><div class="masukan kecil"><input data-set="slides.' + i + '.' + p[0] + '" value="' + h(s[p[0]] || '') + '"></div></div>'; }).join('') + '</div>' +
        '<div class="st-2"><div class="medan"><label>Tombol menuju</label><div class="masukan kecil"><select data-set="slides.' + i + '.tautan">' + [['katalog', 'Katalog'], ['daftar', 'Daftar pelanggan'], ['masuk', 'Login pelanggan'], ['lacak', 'Lacak pesanan']].map(function (x) { return '<option value="' + x[0] + '"' + (s.tautan === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></div></div><div class="medan"><span class="lbl">Warna teks</span>' + chipPilih('slides.' + i + '.teks', s.teks, [['gelap', 'Gelap'], ['terang', 'Terang (untuk foto gelap)']]) + '</div></div></div>';
    };
    var latar = o.latar || {}, pr = o.promo || {};
    var editor = function () {
      return '<div class="st-edit">' +
        kartuSet('geser', 'Slideshow', 'Gambar bergeser ke samping otomatis.', '<div class="medan"><label>Waktu tiap slide: <b id="st-dur">' + o.durasi + ' detik</b></label><input type="range" min="2" max="20" step="1" value="' + o.durasi + '" data-set="durasi" data-num></div>' +
          tglBoxSet('otomatis', 'Geser otomatis', o.otomatis) + '<div class="medan"><span class="lbl">Ukuran / rasio gambar</span>' + chipPilih('rasio', o.rasio, [['21:9', 'Lebar 21:9'], ['2:1', 'Banner 2:1'], ['16:9', '16:9'], ['4:3', '4:3'], ['1:1', 'Kotak 1:1']]) + '</div>' +
          '<div class="medan"><span class="lbl">Penyesuaian gambar</span>' + chipPilih('ukuran_gambar', o.ukuran_gambar, [['penuh', 'Penuhi bingkai (dipotong)'], ['pas', 'Tampil utuh']]) + '</div>' +
          '<div class="medan"><span class="lbl">Model bingkai</span>' + chipPilih('bingkai', o.bingkai, [['gelombang', 'Gelombang', 'geser'], ['bulat', 'Sudut bulat', 'bingkai'], ['kartu', 'Kartu bayangan', 'bingkai'], ['kapsul', 'Kapsul', 'bingkai'], ['polaroid', 'Polaroid', 'gambar'], ['penuh', 'Penuh tanpa tepi', 'layar']]) + '</div>') +
        kartuSet('palet', 'Latar & warna', '', '<div class="medan"><span class="lbl">Latar halaman</span>' + chipPilih('latar.jenis', latar.jenis, [['warna', 'Warna polos'], ['gradien', 'Gradien'], ['gambar', 'Gambar']]) + '</div>' +
          '<div class="st-2"><div class="medan"><label>Warna 1</label><input type="color" data-set="latar.warna" value="' + h(latar.warna || '#FFFFFF') + '"></div>' + (latar.jenis === 'gradien' ? '<div class="medan"><label>Warna 2</label><input type="color" data-set="latar.warna2" value="' + h(latar.warna2 || '#E9F6E4') + '"></div>' : '') + '<div class="medan"><label>Warna tombol utama</label><input type="color" data-set="warna_tombol" value="' + h(o.warna_tombol || '#17803A') + '"></div></div>' +
          (latar.jenis === 'gambar' ? '<div class="st-gambar">' + (latar.gambar_url || latar.gambar ? '<img src="' + h(latar.gambar_url || fotoPL(latar.gambar)) + '" alt="" referrerpolicy="no-referrer">' : '') + '<button type="button" class="tbl tbl-garis mini" data-unggah="latar">' + ikon('unggah', 'ik-xs') + 'Unggah gambar latar</button></div>' : '')) +
        kartuSet('gambar', 'Slide promosi', 'Maks. 8 slide. Ganti gambar sesuai produk promosi.', '<div class="daftar" style="gap:12px">' + o.slides.map(slideHtml).join('') + '</div>' + (o.slides.length < 8 ? '<button type="button" class="tbl tbl-garis" data-tambah-s>' + ikon('tambah', 'ik-s') + 'Tambah slide</button>' : '')) +
        kartuSet('toko', 'Teks & tombol halaman', '', '<div class="st-2">' + ['tagline|Slogan di bawah nama toko', 'judul_bagian|Judul bagian kartu', 'sub_bagian|Keterangan bagian kartu', 'kaki|Teks kaki halaman'].map(function (f) { var p = f.split('|'); return '<div class="medan"><label>' + p[1] + '</label><div class="masukan kecil"><input data-set="' + p[0] + '" value="' + h(o[p[0]] || '') + '"></div></div>'; }).join('') + '</div>' +
          '<div class="lbl-tog">' + tglBoxSet('kartu.login', 'Kartu Login Pelanggan', o.kartu.login) + tglBoxSet('kartu.daftar', 'Kartu Daftar Pelanggan', o.kartu.daftar) + tglBoxSet('kartu.tamu', 'Kartu Belanja Tanpa Login', o.kartu.tamu) + '</div>') +
        kartuSet('megafon', 'Promo di halaman depan', '', tglBoxSet('promo.aktif', 'Tampilkan bagian promo', pr.aktif) + '<div class="medan"><label>Judul</label><div class="masukan kecil"><input data-set="promo.judul" value="' + h(pr.judul || '') + '"></div></div>' +
          '<div class="medan"><span class="lbl">Produk yang tampil</span>' + chipPilih('promo.sumber', pr.sumber, [['otomatis', 'Otomatis (diskon aktif dulu)'], ['pilih', 'Pilih sendiri']]) + '</div>' +
          '<div class="daftar st-produk" style="gap:6px;max-height:300px;overflow:auto">' + (k.produk || []).map(function (p) { var dipilih = (pr.produk || []).indexOf(p.id) >= 0; return '<div class="lbl-baris"><label class="cek"><input type="checkbox" data-promo-p="' + h(p.id) + '"' + (dipilih ? ' checked' : '') + (pr.sumber === 'pilih' ? '' : ' disabled') + '></label><span style="flex:1;min-width:0">' + h(p.nama) + '</span><select data-promo-l="' + h(p.id) + '" aria-label="Label"><option value="">tanpa label</option>' + ['Promo', 'Terlaris', 'Pilihan', 'Baru'].map(function (l) { return '<option' + ((pr.label || {})[p.id] === l ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select></div>'; }).join('') + '</div>') +
        kartuSet('buku', 'Panduan pelanggan baru', 'Muncul otomatis saat pelanggan pertama kali membuka toko.', '<div class="lbl-tog">' + tglBoxPd('aktif', 'Aktifkan panduan', pd.aktif) + tglBoxPd('otomatis', 'Tampil otomatis pada kunjungan pertama', pd.otomatis) + '</div><div class="medan"><label>Judul</label><div class="masukan kecil"><input data-pd="judul" value="' + h(pd.judul || '') + '"></div></div>' +
          '<div class="daftar" style="gap:10px">' + (pd.langkah || []).map(function (l, i) { return '<div class="st-slide"><div class="st-slide-kepala"><b>Langkah ' + (i + 1) + '</b><span style="flex:1"></span><button type="button" class="tbl-ikon polos" data-hapus-l="' + i + '" aria-label="Hapus langkah">' + ikon('hapus', 'ik-s') + '</button></div><div class="masukan kecil"><input data-pd="langkah.' + i + '.judul" value="' + h(l.judul) + '" placeholder="Judul langkah"></div><div class="masukan area"><textarea data-pd="langkah.' + i + '.isi" rows="2">' + h(l.isi) + '</textarea></div></div>'; }).join('') + '</div>' + ((pd.langkah || []).length < 10 ? '<button type="button" class="tbl tbl-garis" data-tambah-l>' + ikon('tambah', 'ik-s') + 'Tambah langkah</button>' : '') + '<button type="button" class="tbl tbl-teks mini" data-coba-pd>' + ikon('mata', 'ik-xs') + 'Coba tampilkan panduan</button>') + '</div>';
    };
    function tglBoxSet(path, label, nilai) { return '<label class="cek"><input type="checkbox" data-set="' + path + '"' + (Number(nilai) ? ' checked' : '') + '> ' + label + '</label>'; }
    function tglBoxPd(path, label, nilai) { return '<label class="cek"><input type="checkbox" data-pd="' + path + '"' + (Number(nilai) ? ' checked' : '') + '> ' + label + '</label>'; }
    var hp = null, simpanBtn = '<button class="tbl tbl-primer besar" data-simpan-st>' + ikon('simpan', 'ik-s') + 'Simpan &amp; Terbitkan</button>';
    var pratinjau = function () { var kk = Object.assign({}, k, { plus: Object.assign({}, plusDari(k), { onboarding: o, panduan: pd }) }); var w = $('#st-layar', ctx.el); if (!w) return; if (hp) hp.henti(); w.innerHTML = Onboarding.html(kk, o, { pratinjau: true }); hp = Onboarding.pasang(w, o, ctx.basi); };
    var pratinjauNanti = debounce(pratinjau, 250);
    ctx.el.innerHTML = kepala(simpanBtn) + '<div class="st-grid"><div id="st-editor">' + editor() + '<div class="hanya-mobile" style="margin-top:14px">' + simpanBtn.replace('besar"', 'besar penuh"') + '</div></div><div class="st-pratinjau"><div class="st-hp-label">' + ikon('hp', 'ik-xs') + 'Pratinjau langsung <a class="tautan" href="#/masuk" target="_blank">buka halaman ↗</a></div><div class="st-hp"><div class="st-layar" id="st-layar"></div></div></div></div>';
    var setPath = function (obj, path, val) { var p = path.split('.'), x = obj; for (var i = 0; i < p.length - 1; i++) { x = x[isNaN(p[i]) ? p[i] : +p[i]] = x[isNaN(p[i]) ? p[i] : +p[i]] || {}; } x[p[p.length - 1]] = val; };
    var gambarEditor = function () { var g = window.scrollY; $('#st-editor', ctx.el).innerHTML = editor() + '<div class="hanya-mobile" style="margin-top:14px">' + simpanBtn.replace('besar"', 'besar penuh"') + '</div>'; window.scrollTo(0, g); pratinjau(); };
    ctx.nanti(pratinjau);
    ctx.on('click', '[data-set][data-val]', function (e, b) { setPath(o, b.getAttribute('data-set'), b.getAttribute('data-val')); gambarEditor(); });
    ctx.on('input', 'input[data-set],select[data-set]', function (e, i) { if (i.type === 'checkbox') return; var v = i.hasAttribute('data-num') ? +i.value : i.value; setPath(o, i.getAttribute('data-set'), v); if (i.getAttribute('data-set') === 'durasi') $('#st-dur', ctx.el).textContent = v + ' detik'; pratinjauNanti(); });
    ctx.on('change', 'select[data-set]', function () { pratinjauNanti(); });
    ctx.on('change', 'input[type=checkbox][data-set]', function (e, i) { setPath(o, i.getAttribute('data-set'), i.checked ? 1 : 0); if (/^slides/.test(i.getAttribute('data-set'))) gambarEditor(); else pratinjauNanti(); });
    ctx.on('input', '[data-pd]', function (e, i) { if (i.type === 'checkbox') return; setPath(pd, i.getAttribute('data-pd'), i.value); });
    ctx.on('change', 'input[type=checkbox][data-pd]', function (e, i) { setPath(pd, i.getAttribute('data-pd'), i.checked ? 1 : 0); });
    ctx.on('change', '[data-promo-p]', function (e, i) { var id = i.getAttribute('data-promo-p'), a = (o.promo.produk || []).filter(function (x) { return x !== id; }); if (i.checked) a.push(id); o.promo.produk = a; pratinjauNanti(); });
    ctx.on('change', '[data-promo-l]', function (e, s) { o.promo.label = o.promo.label || {}; if (s.value) o.promo.label[s.getAttribute('data-promo-l')] = s.value; else delete o.promo.label[s.getAttribute('data-promo-l')]; pratinjauNanti(); });
    ctx.on('click', '[data-geser-s]', function (e, b) { var p = b.getAttribute('data-geser-s').split('|'), i = +p[0], j = i + +p[1]; if (j < 0 || j >= o.slides.length) return; var t = o.slides[i]; o.slides[i] = o.slides[j]; o.slides[j] = t; gambarEditor(); });
    ctx.on('click', '[data-hapus-s]', function (e, b) { if (o.slides.length <= 1) { Toast.tampil('Minimal satu slide.', 'galat'); return; } o.slides.splice(+b.getAttribute('data-hapus-s'), 1); gambarEditor(); });
    ctx.on('click', '[data-tambah-s]', function () { o.slides.push({ id: 's' + Date.now().toString(36), aktif: 1, jenis: 'gambar', ilustrasi: 'sawah', gambar: '', produk: '', judul_kecil: 'Promo', judul_besar: '', sub: '', tombol: 'Belanja Sekarang', tautan: 'katalog', teks: 'terang' }); gambarEditor(); });
    ctx.on('click', '[data-hapus-l]', function (e, b) { pd.langkah.splice(+b.getAttribute('data-hapus-l'), 1); gambarEditor(); });
    ctx.on('click', '[data-tambah-l]', function () { pd.langkah.push({ ikon: 'info', judul: 'Langkah baru', isi: '' }); gambarEditor(); });
    ctx.on('click', '[data-coba-pd]', function () { Panduan.buka(Object.assign({}, pd, { aktif: 1 })); });
    ctx.on('click', '[data-unggah]', function (e, b) {
      var path = b.getAttribute('data-unggah');
      pilihBerkas('image/png,image/jpeg,image/webp').then(function (f) { if (!f) return; return kompresGambar(f, 1600, .82).then(function (d) { return sibuk(b, T('plus.gambar', { jenis: 'slide', data: d, nama: path })); }).then(function (r) { setPath(o, path + '.gambar', r.id); setPath(o, path + '.gambar_url', r.url && r.url.indexOf('data:') !== 0 ? r.url.replace('sz=w600', 'sz=w1600') : r.url); if (path !== 'latar') setPath(o, path + '.jenis', 'gambar'); gambarEditor(); Toast.tampil('Gambar diunggah — tekan Simpan & Terbitkan'); }); }).catch(galatKeToast);
    });
    ctx.on('click', '[data-simpan-st]', function (e, b) {
      sibuk(b, T('plus.simpan', { kunci: 'onboarding', nilai: o }).then(function () { return T('plus.simpan', { kunci: 'panduan_pelanggan', nilai: pd }); })).then(function () { HST.studio = null; HST.studioPd = null; try { localStorage.removeItem('tk_katalog'); } catch (er) { } delete Data.c[Data.kunci('publik.katalog', {})]; Toast.tampil('Onboarding diterbitkan'); ctx.muatUlang(); }).catch(galatKeToast);
    });
  });
}

/* ---------- Pembayaran & Ongkir & Payment Gateway ---------- */
function setTab_pembayaran(ctx, kepala) {
  return Promise.all([Q('plus.get', {}), Q('pg.info', {})]).then(function (res) {
    if (ctx.basi()) return;
    var plus = res[0], pg = res[1], m = HST.metode || JSON.parse(JSON.stringify(plus.metode_online)), og = plus.ongkir, po = plus.pesanan_online; HST.metode = m;
    var JENIS = [['qris', 'QRIS'], ['transfer', 'Transfer bank'], ['ewallet', 'E-wallet'], ['tunai', 'Tunai di toko']];
    var ganda = function () { var lihat = {}, g = {}; m.forEach(function (x) { if (!Number(x.aktif)) return; if (lihat[x.biaya]) g[x.biaya] = 1; lihat[x.biaya] = 1; }); return g; };
    var metodeHtml = function () { var g = ganda(); return m.map(function (x, i) { return '<div class="st-slide' + (Number(x.aktif) ? '' : ' mati') + '"><div class="st-slide-kepala">' + GambarPL.metode({ nama: x.nama, jenis: x.jenis, logo: x.logo_url || (x.logo && fotoPL(x.logo)) }) + '<b style="flex:1">' + h(x.nama) + '</b><label class="cek"><input type="checkbox" data-m="' + i + '.aktif"' + (Number(x.aktif) ? ' checked' : '') + '> Aktif</label><button type="button" class="tbl-ikon polos" data-hapus-m="' + i + '" aria-label="Hapus metode">' + ikon('hapus', 'ik-s') + '</button></div>' +
      '<div class="st-2"><div class="medan"><label>Nama tampil</label><div class="masukan kecil"><input data-m="' + i + '.nama" value="' + h(x.nama) + '"></div></div><div class="medan"><label>Jenis</label><div class="masukan kecil"><select data-m="' + i + '.jenis">' + JENIS.map(function (j) { return '<option value="' + j[0] + '"' + (x.jenis === j[0] ? ' selected' : '') + '>' + j[1] + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="medan"><label>Biaya penanganan (akhiran unik)</label><div class="masukan kecil' + (g[x.biaya] ? ' galat' : '') + '"><span class="awalan">Rp</span><input data-m="' + i + '.biaya" inputmode="numeric" value="' + h(x.biaya) + '"></div>' + (g[x.biaya] ? '<span class="salah">Sama dengan metode lain</span>' : '') + '</div><div class="medan"><label>' + (x.jenis === 'qris' ? 'NMID (opsional)' : 'No. rekening / akun') + '</label><div class="masukan kecil"><input data-m="' + i + '.akun" value="' + h(x.akun) + '"></div></div>' +
      '<div class="medan"><label>Atas nama</label><div class="masukan kecil"><input data-m="' + i + '.atas_nama" value="' + h(x.atas_nama) + '"></div></div><div class="medan"><span class="lbl">Logo platform</span><button type="button" class="tbl tbl-garis mini" data-logo="' + i + '">' + ikon('unggah', 'ik-xs') + (x.logo ? 'Ganti logo' : 'Unggah logo resmi') + '</button></div></div>' +
      '<div class="medan"><label>Petunjuk untuk pembeli</label><div class="masukan area"><textarea data-m="' + i + '.petunjuk" rows="2">' + h(x.petunjuk) + '</textarea></div></div>' + (x.jenis === 'qris' ? '<span class="bantuan">Gambar QRIS diambil dari Pengaturan → Toko &amp; QRIS.</span>' : '') + '</div>'; }).join(''); };
    var simOngkir = function (km) { var r = Hitung.ongkir(og, km, 0); return r.bisa ? rp(r.ongkir) : 'di luar jangkauan'; };
    ctx.el.innerHTML = kepala('') + '<div class="grid-laporan dua" style="align-items:start">' +
      kartuSet('dompet', 'Platform pembayaran online', 'Biaya penanganan dibuat berbeda di digit terakhir (contoh QRIS Rp3.001, Transfer Rp3.002) sebagai penanda platform yang dipakai pembeli.', '<div class="daftar" id="pb-metode" style="gap:12px">' + metodeHtml() + '</div><div style="display:flex;gap:10px;flex-wrap:wrap"><button type="button" class="tbl tbl-garis" data-tambah-m>' + ikon('tambah', 'ik-s') + 'Tambah platform</button><button type="button" class="tbl tbl-primer" data-simpan-m>' + ikon('simpan', 'ik-s') + 'Simpan platform</button></div><p class="b-sm redup-3">Logo resmi platform (QRIS, bank, DANA, ShopeePay, dll.) diunggah sendiri dari materi resmi masing-masing penyedia. Tanpa logo, aplikasi menampilkan ikon umum.</p>') +
      '<div style="display:grid;gap:22px">' + kartuSet('kurir', 'Ongkos kirim sesuai jarak', 'Dihitung server dari lokasi toko ke lokasi pembeli (rute jalan Google Maps, cadangan garis lurus).', '<form id="f-og" class="daftar" novalidate><div class="lbl-tog">' + tglBox('aktif', 'Layanan antar aktif', og.aktif) + tglBox('ambil', 'Boleh ambil di toko', og.ambil) + '</div>' +
        '<div class="st-2">' + medanP('lat', 'Lintang toko (latitude)', og.lat, { num: 1, ph: '-6.5714' }) + medanP('lng', 'Bujur toko (longitude)', og.lng, { num: 1, ph: '107.7587' }) + '</div><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="tbl tbl-garis mini" data-lok-toko>' + ikon('lokasi', 'ik-xs') + 'Pakai lokasi saya (di toko)</button>' + (og.lat ? '<a class="tbl tbl-garis mini" target="_blank" rel="noopener" href="https://www.google.com/maps?q=' + h(og.lat) + ',' + h(og.lng) + '">' + ikon('peta', 'ik-xs') + 'Cek di peta</a>' : '') + '</div>' +
        '<div class="medan"><span class="lbl">Cara hitung jarak</span><div class="chips"><label class="chip kecil' + (og.mode !== 'lurus' ? ' aktif' : '') + '"><input type="radio" name="mode" value="jalan"' + (og.mode !== 'lurus' ? ' checked' : '') + ' hidden>Rute jalan</label><label class="chip kecil' + (og.mode === 'lurus' ? ' aktif' : '') + '"><input type="radio" name="mode" value="lurus"' + (og.mode === 'lurus' ? ' checked' : '') + ' hidden>Garis lurus × faktor</label></div></div>' +
        '<div class="st-2">' + medanP('dasar', 'Tarif dasar', og.dasar, { awal: 'Rp', num: 1 }) + medanP('km_dasar', 'Untuk jarak (km) pertama', og.km_dasar, { num: 1 }) + medanP('per_km', 'Tarif per km berikutnya', og.per_km, { awal: 'Rp', num: 1 }) + medanP('maks_km', 'Jangkauan maksimal (km)', og.maks_km, { num: 1 }) + medanP('gratis_min', 'Gratis ongkir mulai belanja', og.gratis_min, { awal: 'Rp', num: 1, bantu: '0 = tidak ada' }) + medanP('faktor', 'Faktor garis lurus', og.faktor, { num: 1, bantu: 'Mis. 1,3 (jalan berkelok)' }) + '</div>' +
        medanP('catatan', 'Catatan pengiriman', og.catatan) + '<div class="pl-info kartu rapat">' + ikon('kalkulator', 'ik-s') + '<span>Simulasi: 2 km = <b>' + simOngkir(2) + '</b> · 5 km = <b>' + simOngkir(5) + '</b> · 10 km = <b>' + simOngkir(10) + '</b></span></div>' +
        medanP('batas_jam', 'Batas waktu bayar pesanan online (jam)', po.batas_jam, { num: 1, bantu: 'Lewat batas tanpa bukti bayar → pesanan dibatalkan otomatis.' }) + '<button class="tbl tbl-primer">' + ikon('simpan', 'ik-s') + 'Simpan ongkir</button></form>') +
      kartuSet('colokan', 'Payment gateway (persiapan)', 'Pembayaran otomatis (kartu, virtual account, e-wallet). Nonaktif sampai Anda siap.', '<form id="f-pg" class="daftar" novalidate>' + tglBox('aktif', 'Aktifkan payment gateway', pg.cfg.aktif) +
        '<div class="st-2"><div class="medan"><label>Penyedia</label><div class="masukan kecil"><select name="penyedia">' + [['midtrans', 'Midtrans (Snap)'], ['xendit', 'Xendit (Invoice)']].map(function (x) { return '<option value="' + x[0] + '"' + (pg.cfg.penyedia === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></div></div><div class="medan"><label>Mode</label><div class="masukan kecil"><select name="mode"><option value="sandbox"' + (pg.cfg.mode !== 'produksi' ? ' selected' : '') + '>Sandbox (uji coba)</option><option value="produksi"' + (pg.cfg.mode === 'produksi' ? ' selected' : '') + '>Produksi</option></select></div></div>' +
        medanP('nama', 'Nama di checkout', pg.cfg.nama) + medanP('biaya', 'Biaya penanganan', pg.cfg.biaya, { awal: 'Rp', num: 1 }) + medanP('client_key', 'Client key (publik)', pg.cfg.client_key) + medanP('server_key', 'Server/secret key', '', { tipe: 'password', ph: pg.server_key.ada ? pg.server_key.samaran + ' (isi untuk ganti)' : 'Disimpan di Script Properties' }) + '</div>' +
        (pg.webhook ? '<div class="medan"><span class="lbl">URL notifikasi (webhook) untuk dashboard penyedia</span><div class="masukan kecil"><input readonly value="' + h(pg.webhook) + '"><button type="button" class="tbl-ikon polos" data-salin-wh aria-label="Salin">' + ikon('salin', 'ik-s') + '</button></div></div>' : '') +
        '<p class="b-sm redup-3">Kunci rahasia hanya disimpan di Script Properties dan tidak pernah dikirim ke peramban. Status lunas selalu dicek ulang ke API penyedia.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="tbl tbl-garis" data-uji-pg>' + ikon('kilat', 'ik-s') + 'Uji koneksi</button><button class="tbl tbl-primer">' + ikon('simpan', 'ik-s') + 'Simpan gateway</button></div></form>') + '</div></div>';
    var gambarM = function () { $('#pb-metode', ctx.el).innerHTML = metodeHtml(); };
    var setM = function (path, v) { var p = path.split('.'); m[+p[0]][p[1]] = p[1] === 'biaya' ? keAngka(v) : v; };
    ctx.on('input', '[data-m]', function (e, i) { if (i.type === 'checkbox') return; setM(i.getAttribute('data-m'), i.value); if (/biaya$/.test(i.getAttribute('data-m'))) { var g = ganda(); $$('[data-m$=".biaya"]', ctx.el).forEach(function (x) { var idx = +x.getAttribute('data-m').split('.')[0]; x.closest('.masukan').classList.toggle('galat', !!(Number(m[idx].aktif) && g[m[idx].biaya])); }); } });
    ctx.on('change', 'select[data-m]', function (e, s) { setM(s.getAttribute('data-m'), s.value); gambarM(); });
    ctx.on('change', 'input[type=checkbox][data-m]', function (e, i) { setM(i.getAttribute('data-m'), i.checked ? 1 : 0); gambarM(); });
    ctx.on('click', '[data-hapus-m]', function (e, b) { m.splice(+b.getAttribute('data-hapus-m'), 1); gambarM(); });
    ctx.on('click', '[data-tambah-m]', function () { var max = m.reduce(function (a, x) { return Math.max(a, Number(x.biaya) || 0); }, 3000); m.push({ kode: 'metode' + (m.length + 1), nama: 'E-wallet baru', jenis: 'ewallet', biaya: max + 1, aktif: 1, bukti: 1, akun: '', atas_nama: (toko().nama_toko || ''), logo: '', petunjuk: '' }); gambarM(); });
    ctx.on('click', '[data-logo]', function (e, b) { var i = +b.getAttribute('data-logo'); pilihBerkas('image/png,image/jpeg,image/webp').then(function (f) { if (!f) return; return kompresGambar(f, 300, .9).then(function (d) { return sibuk(b, T('plus.gambar', { jenis: 'metode', data: d, nama: m[i].kode })); }).then(function (r) { m[i].logo = r.id; m[i].logo_url = r.url; gambarM(); Toast.tampil('Logo diunggah — tekan Simpan platform'); }); }).catch(galatKeToast); });
    ctx.on('click', '[data-simpan-m]', function (e, b) { m.forEach(function (x) { if (!/^[a-z0-9_]{2,20}$/.test(x.kode)) x.kode = String(x.nama).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 20) || 'metode'; }); sibuk(b, T('plus.simpan', { kunci: 'metode_online', nilai: m })).then(function () { HST.metode = null; Toast.tampil('Platform pembayaran disimpan'); ctx.muatUlang(); }).catch(galatKeToast); });
    ctx.on('click', '[data-lok-toko]', function (e, b) { ambilLokasi(b).then(function (l) { $('[name=lat]', ctx.el).value = l.lat.toFixed(6); $('[name=lng]', ctx.el).value = l.lng.toFixed(6); Toast.tampil('Lokasi toko terisi — tekan Simpan ongkir'); }).catch(galatKeToast); });
    ctx.on('change', '[name=mode]', function () { $$('[name=mode]', ctx.el).forEach(function (r) { r.parentNode.classList.toggle('aktif', r.checked); }); });
    ctx.on('submit', '#f-og', function (e, f) { e.preventDefault(); var v = bacaForm(f); ['dasar', 'per_km', 'gratis_min'].forEach(function (k2) { v[k2] = keAngka(v[k2]); }); ['km_dasar', 'maks_km', 'faktor', 'lat', 'lng'].forEach(function (k2) { v[k2] = String(v[k2]).replace(',', '.'); }); v.aktif = v.aktif ? 1 : 0; v.ambil = v.ambil ? 1 : 0; v.bulat = og.bulat;
      sibuk(f.querySelector('.tbl-primer'), T('plus.simpan', { kunci: 'ongkir', nilai: v }).then(function () { return T('plus.simpan', { kunci: 'pesanan_online', nilai: { batas_jam: v.batas_jam } }); })).then(function () { Toast.tampil('Ongkir disimpan'); ctx.muatUlang(); }).catch(function (er) { tandaiGalat(f, er); }); });
    ctx.on('click', '[data-salin-wh]', function () { salinTeks(pg.webhook, 'URL webhook'); });
    ctx.on('click', '[data-uji-pg]', function (e, b) { sibuk(b, T('pg.uji', {})).then(function (r) { Toast.tampil(r.pesan, r.ok ? 'ok' : 'galat'); }).catch(galatKeToast); });
    ctx.on('submit', '#f-pg', function (e, f) { e.preventDefault(); var v = bacaForm(f), sk = v.server_key; delete v.server_key; v.aktif = v.aktif ? 1 : 0; v.biaya = keAngka(v.biaya); sibuk(f.querySelector('.tbl-primer'), T('pg.atur', { cfg: v, server_key: sk })).then(function () { Toast.tampil('Payment gateway disimpan'); ctx.muatUlang(); }).catch(function (er) { tandaiGalat(f, er); }); });
  });
}

/* ---------- CS AI ---------- */
function setTab_cs(ctx, kepala) {
  return Promise.all([Q('cs.pengetahuan', {}), Q('pengaturan.get', {})]).then(function (res) {
    if (ctx.basi()) return;
    var kb = res[0], c = kb.cfg, s = res[1].nilai;
    ctx.el.innerHTML = kepala('') + '<div class="grid-laporan dua" style="align-items:start"><div style="display:grid;gap:22px">' +
      kartuSet('bot', 'Asisten CS', kb.ai_siap ? 'Dijawab penyedia AI (failover otomatis). Bila AI gagal, CS menjawab dari pengetahuan toko.' : '<b class="merah">Penyedia AI belum siap</b> — isi kunci API di bawah. Sementara CS menjawab dari pengetahuan toko.', '<form id="f-cs" class="daftar" novalidate>' + tglBox('aktif', 'Tampilkan tombol "Tanya CS" di halaman pelanggan', c.aktif) + '<div class="st-2">' + medanP('nama', 'Nama asisten', c.nama) + medanP('maks_harian', 'Batas tanya AI per hari', c.maks_harian, { num: 1 }) + '</div>' + medanP('salam', 'Salam pembuka', c.salam, { area: 1 }) + medanP('gaya', 'Gaya bahasa', c.gaya) + medanP('saran', 'Tombol saran pertanyaan (pisahkan dengan |)', c.saran) +
        '<div class="st-2">' + medanP('jam_buka', 'Jam buka toko', s.jam_buka) + medanP('kebijakan_retur', 'Kebijakan retur', s.kebijakan_retur, { area: 1 }) + '</div><button class="tbl tbl-primer">' + ikon('simpan', 'ik-s') + 'Simpan CS</button></form>') +
      kartuSet('buku', 'Pengetahuan dari Anda', 'Jawaban prioritas untuk AI: promo khusus, aturan toko, info layanan, dll.', '<div class="daftar" style="gap:10px">' + (kb.manual.length ? kb.manual.map(function (k) { return '<div class="st-slide' + (k.aktif ? '' : ' mati') + '"><div class="st-slide-kepala"><b style="flex:1">' + h(k.judul) + '</b><button class="tbl-ikon polos" data-ubah-kb="' + h(k.id) + '" aria-label="Ubah">' + ikon('pensil', 'ik-s') + '</button><button class="tbl-ikon polos" data-hapus-kb="' + h(k.id) + '" aria-label="Hapus">' + ikon('hapus', 'ik-s') + '</button></div><span class="b-sm redup-3">' + h(k.isi.slice(0, 180)) + (k.isi.length > 180 ? '…' : '') + '</span></div>'; }).join('') : '<div class="kosong">' + ikon('buku') + '<b>Belum ada pengetahuan manual</b></div>') + '</div><button class="tbl tbl-garis" data-tambah-kb>' + ikon('tambah', 'ik-s') + 'Tambah pengetahuan</button>' +
        '<details class="st-detail"><summary>Pengetahuan otomatis dari aplikasi (produk, harga, stok, promo, ongkir, cara bayar, panduan)</summary><pre>' + h(kb.otomatis) + '</pre></details>') + '</div>' +
      '<div style="display:grid;gap:22px">' + kartuSet('pesan', 'Coba tanya', 'Uji jawaban CS seperti pelanggan.', '<div class="cs-uji" id="cs-uji"></div><form id="f-uji" style="display:flex;gap:8px"><div class="masukan kecil" style="flex:1"><input name="q" placeholder="mis. berapa ongkir 5 km?"></div><button class="tbl tbl-primer">' + ikon('kirim', 'ik-s') + '</button></form>') +
      kartuSet('riwayat', 'Percakapan terakhir', '', '<div id="cs-log" class="daftar" style="gap:8px;max-height:360px;overflow:auto"><span class="redup-3 b-sm">Memuat…</span></div>') + '</div></div>' +
      '<div style="margin-top:22px">' + kartuSet('kilat', 'Penyedia AI', 'Isi kunci API, pilih model dari daftar, atur prioritas. Kunci tersimpan di Script Properties (tersamar).', '<div id="panelAi"></div>') + '</div>';
    ctx.nanti(function () {
      AiSetup.pasang($('#panelAi', ctx.el), {
        api: function (a, d) { return API.panggil(a, d || {}).catch(function (e) { return { success: false, message: e.message }; }); },
        toast: function (m, j) { Toast.tampil(m, j === 'bad' ? 'galat' : j === 'warn' ? 'info' : 'ok'); },
        konfirmasi: function (html, op) { return konfirmasi((op && op.judul) || 'Konfirmasi', html, { ya: (op && op.ok) || 'Ya', bahaya: op && op.bahaya }); },
        ikon: function (n) { return { naik: ikon('naikP', 'ik-xs'), turun: ikon('turunP', 'ik-xs'), uji: ikon('kilat', 'ik-xs'), ubah: ikon('pensil', 'ik-xs'), hapus: ikon('hapus', 'ik-xs'), tambah: ikon('tambah', 'ik-xs'), muat: ikon('segarkan', 'ik-xs'), tautan: ikon('tautan', 'ik-xs'), info: ikon('info', 'ik-s') }[n]; },
        saatBerubah: function () { delete Data.c[Data.kunci('cs.pengetahuan', {})]; }
      });
      Q('cs.log', {}).then(function (l) { var el = $('#cs-log', ctx.el); if (!el) return; el.innerHTML = l.length ? l.slice(0, 40).map(function (x) { return '<div class="kartu rapat" style="display:grid;gap:4px"><span class="b-sm redup">' + h(relatif(x.waktu)) + ' · ' + (x.sumber === 'ai' ? h(x.penyedia) : 'tanpa AI') + ' · ' + x.ms + ' ms</span><b class="b-sm">' + h(x.pertanyaan) + '</b><span class="b-sm redup-3">' + h(x.jawaban.slice(0, 220)) + '</span></div>'; }).join('') : '<span class="redup-3 b-sm">Belum ada percakapan.</span>'; }).catch(function () { });
    });
    var lembarKb = function (k) {
      Lembar.buka({ judul: k ? 'Ubah pengetahuan' : 'Pengetahuan baru', isi: '<form id="f-kb" class="daftar">' + medanP('judul', 'Judul / topik', k ? k.judul : '') + medanP('isi', 'Isi jawaban', k ? k.isi : '', { area: 1, baris: 5 }) + medanP('kata_kunci', 'Kata kunci (untuk jawaban tanpa AI)', k ? k.kata_kunci : '', { ph: 'promo akhir tahun diskon' }) + tglBox('aktif', 'Aktif', k ? k.aktif : 1) + '</form>', kaki: '<button class="tbl tbl-primer penuh" data-ok>' + ikon('simpan', 'ik-s') + 'Simpan</button>',
        onBuka: function (el, api) { el.querySelector('[data-ok]').onclick = function () { var f = el.querySelector('#f-kb'), v = bacaForm(f); v.id = k ? k.id : ''; v.aktif = v.aktif ? 1 : 0; sibuk(this, T('cs.simpan', v)).then(function () { api.tutup(); Toast.tampil('Pengetahuan disimpan'); ctx.muatUlang(); }).catch(function (er) { tandaiGalat(f, er); }); }; } });
    };
    ctx.on('click', '[data-tambah-kb]', function () { lembarKb(null); });
    ctx.on('click', '[data-ubah-kb]', function (e, b) { lembarKb(kb.manual.filter(function (k) { return k.id === b.getAttribute('data-ubah-kb'); })[0]); });
    ctx.on('click', '[data-hapus-kb]', function (e, b) { konfirmasi('Hapus pengetahuan?', 'CS tidak lagi memakai jawaban ini.', { bahaya: true, ya: 'Hapus' }).then(function (ok) { if (ok) sibuk(b, T('cs.hapus', { id: b.getAttribute('data-hapus-kb') })).then(function () { ctx.muatUlang(); }).catch(galatKeToast); }); });
    ctx.on('submit', '#f-cs', function (e, f) { e.preventDefault(); var v = bacaForm(f); v.aktif = v.aktif ? 1 : 0;
      sibuk(f.querySelector('.tbl-primer'), T('plus.simpan', { kunci: 'cs', nilai: v }).then(function () { return T('pengaturan.simpan', { nilai: { jam_buka: v.jam_buka, kebijakan_retur: v.kebijakan_retur } }); })).then(function () { Toast.tampil('CS disimpan'); ctx.muatUlang(); }).catch(function (er) { tandaiGalat(f, er); }); });
    ctx.on('submit', '#f-uji', function (e, f) { e.preventDefault(); var q = f.q.value.trim(); if (!q) return; var w = $('#cs-uji', ctx.el); w.insertAdjacentHTML('beforeend', '<div class="cs-msg saya">' + h(q) + '</div>'); f.q.value = '';
      sibuk(f.querySelector('.tbl-primer'), API.panggil('cs.tanya', { pesan: q, sesi: 'admin-uji' })).then(function (r) { w.insertAdjacentHTML('beforeend', '<div class="cs-msg cs">' + h(r.jawaban).replace(/\n/g, '<br>') + '<small>' + (r.sumber === 'ai' ? 'dijawab AI' : 'tanpa AI (pengetahuan toko)') + '</small></div>'); w.scrollTop = w.scrollHeight; }).catch(galatKeToast); });
  });
}

/* ---------- Nota & Retur ---------- */
function setTab_kasir(ctx, kepala) {
  return Promise.all([Q('nota.info', {}), Q('plus.get', {})]).then(function (res) {
    if (ctx.basi()) return;
    var ni = res[0], c = ni.cfg, rt = res[1].retur;
    var contoh = function (f) { var d = new Date(), n = Math.max(1, (ni.kasir[0] || {}).terakhir + 1); return Hitung.nomorNota(f, (ni.kasir[0] || {}).kode || 'K1', d, n); };
    ctx.el.innerHTML = kepala('') + '<div class="grid-laporan dua" style="align-items:start">' +
      kartuSet('pagar', 'Nomor nota otomatis', 'Nomor berurutan untuk Kasir 1, 2, 3 tanpa bentrok — juga saat offline.', '<form id="f-nt" class="daftar" novalidate><div class="medan"><span class="lbl">Mode penomoran</span><div class="daftar" style="gap:10px">' +
        '<label class="radio-kartu' + (c.mode !== 'bersama' ? ' aktif' : '') + '"><input type="radio" name="mode" value="per_kasir"' + (c.mode !== 'bersama' ? ' checked' : '') + '><span style="flex:1"><b>Per kasir (disarankan)</b><small class="redup" style="display:block">Tiap kasir punya urutan sendiri (K1-001, K2-001…). Bisa dipakai offline; tidak ada nomor ganda.</small></span><span class="tanda">' + ikon('cek', 'ik-xs') + '</span></label>' +
        '<label class="radio-kartu' + (c.mode === 'bersama' ? ' aktif' : '') + '"><input type="radio" name="mode" value="bersama"' + (c.mode === 'bersama' ? ' checked' : '') + '><span style="flex:1"><b>Satu urutan bersama</b><small class="redup" style="display:block">Semua kasir berbagi urutan dari server. Saat offline memakai nomor sementara yang diganti nomor resmi saat sinkron.</small></span><span class="tanda">' + ikon('cek', 'ik-xs') + '</span></label></div></div>' +
        medanP('format', 'Format nomor', c.format, { bantu: 'Kode: {TGL} tanggal, {THN} tahun, {BLN} bulan, {HR} hari, {KASIR} kode kasir, {NO} nomor urut' }) + '<div class="st-2"><div class="medan"><label>Jumlah digit nomor</label><div class="masukan kecil"><select name="lebar">' + [2, 3, 4, 5, 6].map(function (n) { return '<option' + (Number(c.lebar) === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></div></div>' +
        '<div class="medan"><label>Urutan diulang dari awal</label><div class="masukan kecil"><select name="reset">' + [['harian', 'Setiap hari'], ['bulanan', 'Setiap bulan'], ['tahunan', 'Setiap tahun'], ['tidak', 'Tidak pernah']].map(function (x) { return '<option value="' + x[0] + '"' + (c.reset === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></div></div></div>' +
        '<div class="lbl-tog">' + tglBox('instan', 'Kasir instan (struk tercetak tanpa menunggu server)', c.instan) + tglBox('offline', 'Izinkan transaksi saat offline', c.offline) + '</div><div class="pl-info kartu rapat">' + ikon('info', 'ik-s') + '<span>Contoh nomor berikutnya: <b id="nt-contoh">' + h(contoh(c)) + '</b></span></div>' +
        '<div class="tabel-wadah"><table class="tabel"><thead><tr><th>Kasir</th><th>Kode</th><th class="kanan">Nomor terakhir hari ini</th></tr></thead><tbody>' + ni.kasir.map(function (k) { return '<tr><td>' + h(k.nama) + ' <span class="redup b-sm">' + h(LABEL_PERAN[k.peran] || '') + '</span></td><td><div class="masukan kecil" style="width:90px"><input data-kode="' + h(k.id) + '" value="' + h(k.kode) + '" maxlength="4"></div></td><td class="kanan">' + (k.terakhir || 0) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="tbl tbl-primer">' + ikon('simpan', 'ik-s') + 'Simpan penomoran</button><button type="button" class="tbl tbl-bahaya" data-reset-nt>' + ikon('ulang', 'ik-s') + 'Reset nomor…</button></div></form>') +
      kartuSet('urungkan', 'Retur pelanggan offline', 'Barang layak kembali ke batch asal; uang tunai mengurangi kas shift; piutang otomatis dipotong.', '<form id="f-rt2" class="daftar" novalidate>' + tglBox('aktif', 'Fitur retur aktif', rt.aktif) + medanP('maks_hari', 'Batas umur nota (hari)', rt.maks_hari, { num: 1, bantu: 'Lewat batas tetap bisa dengan PIN Owner.' }) + tglBox('butuh_pin', 'Retur oleh kasir wajib PIN Owner', rt.butuh_pin) + '<button class="tbl tbl-primer">' + ikon('simpan', 'ik-s') + 'Simpan retur</button></form>') + '</div>';
    var baca = function () { var v = bacaForm($('#f-nt', ctx.el)); v.instan = v.instan ? 1 : 0; v.offline = v.offline ? 1 : 0; return v; };
    ctx.on('input', '#f-nt', debounce(function () { var v = Object.assign({}, c, baca()); $('#nt-contoh', ctx.el).textContent = contoh(v); }, 200));
    ctx.on('change', '[name=mode]', function () { $$('[name=mode]', ctx.el).forEach(function (r) { r.closest('.radio-kartu').classList.toggle('aktif', r.checked); }); var v = baca(); if (v.mode === 'per_kasir' && v.format.indexOf('{KASIR}') < 0) $('[name=format]', ctx.el).value = 'TRX-{TGL}-{KASIR}-{NO}'; });
    ctx.on('submit', '#f-nt', function (e, f) { e.preventDefault(); var v = baca(), kode = $$('[data-kode]', ctx.el).map(function (i) { return { id: i.getAttribute('data-kode'), kode: i.value }; });
      sibuk(f.querySelector('.tbl-primer'), T('nota.atur', { cfg: v, kode: kode }, { sesudah: [['auth.boot', {}]] })).then(function () { segarkanBoot(); Toast.tampil('Penomoran disimpan. Perangkat kasir memakai format baru setelah sinkron berikutnya.'); ctx.muatUlang(); }).catch(function (er) { tandaiGalat(f, er); }); });
    ctx.on('click', '[data-reset-nt]', function (e, b) {
      Lembar.buka({ judul: 'Reset nomor nota', isi: '<p class="redup-3">Urutan semua kasir dimulai lagi dari nomor yang Anda tentukan. Nomor yang sudah dipakai tidak akan terpakai ulang.</p>' + medanP('mulai', 'Mulai dari nomor', '1', { num: 1 }) + medanP('konfirmasi', 'Ketik RESET untuk konfirmasi', '', { ph: 'RESET' }), kaki: '<button class="tbl tbl-garis" data-tutup>Batal</button><button class="tbl tbl-bahaya-penuh" data-ya>Reset</button>',
        onBuka: function (el, api) { el.querySelector('[data-ya]').onclick = function () { sibuk(this, T('nota.reset', { mulai: keAngka(el.querySelector('[name=mulai]').value), konfirmasi: el.querySelector('[name=konfirmasi]').value.trim() }, { sesudah: [['auth.boot', {}]] })).then(function (r) { api.tutup(); segarkanBoot(); Toast.tampil('Nomor direset. Berikutnya: ' + r.contoh); ctx.muatUlang(); }).catch(galatKeToast); }; } });
    });
    ctx.on('submit', '#f-rt2', function (e, f) { e.preventDefault(); var v = bacaForm(f); v.aktif = v.aktif ? 1 : 0; v.butuh_pin = v.butuh_pin ? 1 : 0; sibuk(f.querySelector('.tbl-primer'), T('plus.simpan', { kunci: 'retur', nilai: v }, { sesudah: [['auth.boot', {}]] })).then(function () { segarkanBoot(); Toast.tampil('Pengaturan retur disimpan'); }).catch(function (er) { tandaiGalat(f, er); }); });
  });
}

/* ---------- Pelanggan: persetujuan akun ---------- */
(function () {
  var asli = setPelanggan;
  setPelanggan = function (ctx, kepala) {
    return Promise.all([asli(ctx, kepala), Q('plus.get', {})]).then(function (res) {
      if (ctx.basi()) return;
      var list = Data.intip('pelanggan.list', {}) || [], ak = res[1].akun_pelanggan, st = HST.akunPel = HST.akunPel || { f: 'MENUNGGU' };
      var akun = list.filter(function (c) { return c.akun_status; }), n = function (s) { return akun.filter(function (c) { return c.akun_status === s; }).length; };
      var baris = function () { var l = akun.filter(function (c) { return st.f === 'LAIN' ? (c.akun_status === 'DITOLAK' || c.akun_status === 'NONAKTIF') : c.akun_status === st.f; });
        return l.length ? l.map(function (c) { return '<div class="ak-baris"><div class="pl-av kecil">' + h(inisial(c.nama)) + '</div><div style="flex:1;min-width:0"><b>' + h(c.nama) + '</b><div class="b-sm redup-3">' + h(c.no_hp) + (c.email ? ' · ' + h(c.email) : '') + ' · daftar ' + h(relatif(c.akun_dibuat)) + (c.alasan_akun ? ' · ' + h(c.alasan_akun) : '') + '</div></div><div class="ak-aksi">' +
          (c.akun_status === 'MENUNGGU' ? '<button class="tbl tbl-garis mini" data-ak="' + h(c.id) + '|tolak">Tolak</button><button class="tbl tbl-primer mini" data-ak="' + h(c.id) + '|setujui">' + ikon('cek', 'ik-xs') + 'Setujui</button>' : c.akun_status === 'AKTIF' ? '<button class="tbl tbl-garis mini" data-ak="' + h(c.id) + '|nonaktifkan">Nonaktifkan</button>' : '<button class="tbl tbl-garis mini" data-ak="' + h(c.id) + '|aktifkan">Aktifkan</button>') + '</div></div>'; }).join('') : '<div class="kosong" style="padding:16px">' + ikon('pengguna') + '<b>Tidak ada data</b></div>'; };
      var html = '<div class="kartu" id="ak-kartu" style="margin-bottom:18px;display:grid;gap:12px"><div class="kartu-judul" style="margin:0"><div style="display:flex;gap:14px;align-items:center"><div class="ikon-kotak">' + ikon('tambahPengguna') + '</div><div><h3 style="font-size:20px">Akun pelanggan</h3><p class="redup-3 b-sm">Pendaftar baru disetujui di sini; pelanggan otomatis diberi tahu lewat WhatsApp/email.</p></div></div></div>' +
        '<div class="lbl-tog"><label class="cek"><input type="checkbox" data-akset="aktif"' + (Number(ak.aktif) ? ' checked' : '') + '> Pendaftaran akun dibuka</label><label class="cek"><input type="checkbox" data-akset="persetujuan"' + (Number(ak.persetujuan) ? ' checked' : '') + '> Pendaftar wajib disetujui admin</label></div>' +
        '<div class="segmen" style="margin:0">' + [['MENUNGGU', 'Menunggu', n('MENUNGGU')], ['AKTIF', 'Aktif', n('AKTIF')], ['LAIN', 'Ditolak/nonaktif', n('DITOLAK') + n('NONAKTIF')]].map(function (x) { return '<button class="' + (st.f === x[0] ? 'aktif' : '') + '" data-akf="' + x[0] + '">' + x[1] + (x[2] ? ' · ' + x[2] : '') + '</button>'; }).join('') + '</div><div class="daftar" id="ak-isi" style="gap:8px">' + baris() + '</div></div>';
      var bar = ctx.el.querySelector('.chips.no-scroll'); if (bar) bar.insertAdjacentHTML('afterend', html); else ctx.el.insertAdjacentHTML('afterbegin', html);
      ctx.on('click', '[data-akf]', function (e, b) { st.f = b.getAttribute('data-akf'); $$('[data-akf]', ctx.el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); $('#ak-isi', ctx.el).innerHTML = baris(); });
      ctx.on('click', '[data-ak]', function (e, b) {
        var p = b.getAttribute('data-ak').split('|'), jalan = function (alasan) { sibuk(b, T('pelanggan.akun', { id: p[0], aksi: p[1], alasan: alasan || '' })).then(function () { Toast.tampil(p[1] === 'setujui' ? 'Akun disetujui · notifikasi dikirim' : 'Status akun diperbarui'); ctx.muatUlang(); }).catch(galatKeToast); };
        if (p[1] === 'tolak' || p[1] === 'nonaktifkan') konfirmasi(p[1] === 'tolak' ? 'Tolak pendaftaran?' : 'Nonaktifkan akun?', 'Pelanggan tetap bisa belanja tanpa login.', { input: 'Alasan (dikirim ke pelanggan)', bahaya: true, ya: p[1] === 'tolak' ? 'Tolak' : 'Nonaktifkan' }).then(function (al) { if (al) jalan(al); }); else jalan('');
      });
      ctx.on('change', '[data-akset]', function () { var v = { aktif: $('[data-akset=aktif]', ctx.el).checked ? 1 : 0, persetujuan: $('[data-akset=persetujuan]', ctx.el).checked ? 1 : 0 }; T('plus.simpan', { kunci: 'akun_pelanggan', nilai: v }).then(function () { Toast.tampil('Pengaturan akun disimpan'); }).catch(galatKeToast); });
    });
  };
})();
