/* =====================================================================
 * logika-plus.js — Modul upgrade TaniKasir v1.1 (dibagi server & mode demo)
 * Akun pelanggan + persetujuan admin, belanja tanpa login dengan ongkir
 * sesuai jarak & biaya penanganan unik per platform, unggah bukti bayar,
 * retur pelanggan offline, nomor nota otomatis per kasir (bisa offline),
 * Studio Onboarding, panduan pelanggan, CS berbasis AI, payment gateway.
 * Ditambahkan TANPA mengubah aksi lama: memakai titik sambung CC._x/HOOK.
 * ===================================================================== */
(function (CC) {
  'use strict';
  var X = CC._x, A = X.A, aksi = X.aksi, galat = X.galat, num = X.num, str = X.str, jsonP = X.jsonP, pad = X.pad, waktu = X.waktu, hari = X.hari,
    tambahHari = X.tambahHari, keDate = X.keDate, selisihHari = X.selisihHari, rp = X.rp, uid = X.uid, hp08 = X.hp08, hpValid = X.hpValid, samaAman = X.samaAman,
    wajib = X.wajib, db = X.db, semua = X.semua, satu = X.satu, log = X.log, setelan = X.setelan, fotoUrl = X.fotoUrl, kirimNotif = X.kirimNotif,
    penerimaOwner = X.penerimaOwner, E = X.E, HOOK = X.HOOK, SEMUA = X.SEMUA;

  /* ------------------------------------------------------------------
   * 1. SKEMA TAMBAHAN (aditif — perbaruiSkema menambah kolom/tab tanpa menyentuh data)
   * ------------------------------------------------------------------ */
  function tambahKolom(t, kol) { var s = X.SKEMA[t]; kol.forEach(function (k) { if (s.indexOf(k) < 0) s.push(k); }); }
  tambahKolom('Pelanggan', ['email', 'akun_status', 'sandi_hash', 'sandi_salt', 'akun_dibuat', 'akun_diputus', 'diputus_oleh', 'alasan_akun', 'lat', 'lng']);
  tambahKolom('Pesanan_Online', ['id_pelanggan', 'pengiriman', 'jarak_km', 'ongkir', 'metode_bayar', 'biaya_layanan', 'subtotal', 'bukti_bayar', 'bukti_waktu', 'batas_bayar', 'lat', 'lng', 'dibayar', 'items_json', 'pg_ref', 'pg_status', 'pg_url']);
  tambahKolom('Transaksi', ['ongkir', 'biaya_layanan', 'total_retur', 'no_offline']);
  tambahKolom('Pengguna', ['kode_kasir']);
  X.SKEMA.Retur = ['id', 'no_nota', 'tanggal', 'kasir', 'nama_kasir', 'id_pelanggan', 'nama_pelanggan', 'total', 'potong_piutang', 'refund_kas', 'metode_refund', 'alasan', 'catatan', 'status', 'shift_id', 'otorisasi'];
  X.SKEMA.Retur_Item = ['id', 'id_retur', 'no_nota', 'id_item', 'kode_produk', 'nama_produk', 'satuan', 'isi', 'qty', 'harga', 'subtotal', 'kondisi', 'hpp'];
  X.SKEMA.CS_Pengetahuan = ['id', 'judul', 'isi', 'kata_kunci', 'aktif', 'urut', 'diubah'];
  X.SKEMA.CS_Log = ['id', 'waktu', 'sesi', 'pertanyaan', 'jawaban', 'sumber', 'penyedia', 'ms'];
  ['email', 'akun_dibuat', 'akun_diputus', 'batas_bayar', 'bukti_waktu', 'id_retur', 'id_item', 'pg_ref', 'kode_kasir', 'no_offline', 'sesi', 'lat', 'lng', 'bukti_bayar']
    .forEach(function (k) { if (X.KOLOM_TEKS.indexOf(k) < 0) X.KOLOM_TEKS.push(k); });
  X.TAB_TAMBAH.CS_Log = 1;
  X.LABEL_METODE.gateway = 'Payment Gateway';

  /* ------------------------------------------------------------------
   * 2. PENGATURAN BARU (JSON di sheet Pengaturan; nilai bawaan di bawah)
   * ------------------------------------------------------------------ */
  var DEF = {
    onboarding: {
      tagline: 'Sahabat Petani Indonesia', kaki: 'Solusi Pertanian Terbaik', durasi: 5, rasio: '2:1', ukuran_gambar: 'penuh', bingkai: 'gelombang', otomatis: 1,
      latar: { jenis: 'warna', warna: '#FFFFFF', warna2: '#E9F6E4', gambar: '' }, warna_tombol: '#17803A',
      judul_bagian: 'Mulai Belanja Sekarang', sub_bagian: 'Pilih cara berbelanja sesuai kebutuhan Anda.',
      slides: [
        { id: 's1', aktif: 1, jenis: 'ilustrasi', ilustrasi: 'sawah', gambar: '', produk: '', judul_kecil: 'Selamat Datang di', judul_besar: '', sub: 'Kebutuhan pertanian lengkap, harga bersahabat, dan terpercaya.', tombol: 'Belanja Sekarang', tautan: 'katalog', teks: 'gelap' },
        { id: 's2', aktif: 1, jenis: 'produk', ilustrasi: '', gambar: '', produk: 'P-0001', judul_kecil: 'Promo Musim Tanam', judul_besar: '', sub: 'Pupuk pilihan dengan harga spesial minggu ini.', tombol: 'Lihat Promo', tautan: 'katalog', teks: 'gelap' },
        { id: 's3', aktif: 1, jenis: 'ilustrasi', ilustrasi: 'benih', gambar: '', produk: '', judul_kecil: 'Antar sampai sawah', judul_besar: 'Pesan dari Rumah', sub: 'Ongkir dihitung otomatis sesuai jarak lokasi Anda.', tombol: 'Mulai Belanja', tautan: 'katalog', teks: 'gelap' }
      ],
      promo: { aktif: 1, judul: 'Promo Spesial Musim Tanam', sumber: 'otomatis', produk: [], label: {} },
      kartu: { login: 1, daftar: 1, tamu: 1 }
    },
    panduan_pelanggan: {
      aktif: 1, otomatis: 1, judul: 'Panduan Belanja',
      langkah: [
        { ikon: 'keranjang', judul: 'Pilih produk', isi: 'Cari produk atau pilih kategori, lalu tekan tombol + untuk memasukkannya ke keranjang.' },
        { ikon: 'truk', judul: 'Ambil di toko atau diantar', isi: 'Pilih Diantar bila ingin dikirim. Ongkir dihitung otomatis sesuai jarak lokasi Anda.' },
        { ikon: 'dompet', judul: 'Pilih cara bayar', isi: 'Pilih QRIS, transfer, atau e-wallet. Biaya penanganan tiap platform berbeda di 1–2 digit terakhir sebagai penanda.' },
        { ikon: 'unggah', judul: 'Bayar & unggah bukti', isi: 'Bayar TEPAT sesuai total, lalu unggah foto/tangkapan layar bukti bayar. Pesanan tidak diproses sebelum bukti diunggah.' },
        { ikon: 'pesan', judul: 'Tunggu notifikasi', isi: 'Kasir memverifikasi pembayaran. Anda mendapat pesan WhatsApp/email dan bisa melacak pesanan kapan saja.' },
        { ikon: 'tambahPengguna', judul: 'Daftar akun (opsional)', isi: 'Dengan akun, data alamat tersimpan dan riwayat pesanan mudah dilihat. Akun aktif setelah disetujui admin.' }
      ]
    },
    metode_online: [
      { kode: 'tunai', nama: 'Tunai (bayar di toko)', jenis: 'tunai', biaya: 3000, aktif: 0, bukti: 0, akun: '', atas_nama: '', logo: '', petunjuk: 'Bayar tunai saat mengambil pesanan di toko. Pesanan disiapkan setelah dikonfirmasi kasir.' },
      { kode: 'qris', nama: 'QRIS', jenis: 'qris', biaya: 3001, aktif: 1, bukti: 1, akun: '', atas_nama: '', logo: '', petunjuk: 'Pindai kode QRIS toko dengan aplikasi bank atau e-wallet apa pun, lalu masukkan nominal TEPAT.' },
      { kode: 'transfer', nama: 'Transfer Bank', jenis: 'transfer', biaya: 3002, aktif: 1, bukti: 1, akun: 'BRI 1234-01-000123-50-1', atas_nama: 'Toko Tani Makmur Jaya', logo: '', petunjuk: 'Transfer TEPAT sesuai total (termasuk 3 digit terakhir) agar pembayaran mudah dikenali.' },
      { kode: 'dana', nama: 'DANA', jenis: 'ewallet', biaya: 3003, aktif: 1, bukti: 1, akun: '081234567890', atas_nama: 'Toko Tani Makmur Jaya', logo: '', petunjuk: 'Kirim ke nomor DANA toko sesuai total.' },
      { kode: 'shopeepay', nama: 'ShopeePay', jenis: 'ewallet', biaya: 3004, aktif: 1, bukti: 1, akun: '081234567890', atas_nama: 'Toko Tani Makmur Jaya', logo: '', petunjuk: 'Kirim ke nomor ShopeePay toko sesuai total.' }
    ],
    ongkir: { aktif: 1, ambil: 1, lat: '', lng: '', mode: 'jalan', faktor: 1.3, dasar: 5000, km_dasar: 2, per_km: 2500, maks_km: 25, gratis_min: 0, bulat: 500, catatan: 'Pengiriman setiap hari 08.00–16.00.' },
    akun_pelanggan: { aktif: 1, persetujuan: 1 },
    pesanan_online: { batas_jam: 24 },
    cs: { aktif: 1, nama: 'Asisten Tani', salam: 'Halo! Saya asisten toko. Mau tanya harga, stok, ongkir, atau cara bayar?', gaya: 'ramah, singkat, bahasa Indonesia sederhana', maks_harian: 400, saran: 'Cara bayar|Ongkir ke desa saya|Pupuk untuk padi|Jam buka toko' },
    retur: { aktif: 1, maks_hari: 7, butuh_pin: 1 },
    nota: { mode: 'per_kasir', format: 'TRX-{TGL}-{KASIR}-{NO}', lebar: 3, reset: 'harian', mulai: 1, ulang: 0, offline: 1, instan: 1 },
    pg: { aktif: 0, penyedia: 'midtrans', mode: 'sandbox', nama: 'Bayar Online Otomatis', biaya: 0, client_key: '' },
    label: { ukuran: '40x30', kolom: 1, toko: 1, nama: 1, harga: 1, satuan: 1, barcode: 1, kode: 1, tanggal: 0, grosir: 0 }
  };
  var KET = { onboarding: 'Studio onboarding (slide, bingkai, latar)', panduan_pelanggan: 'Panduan pelanggan baru', metode_online: 'Metode bayar online + biaya penanganan unik',
    ongkir: 'Ongkos kirim sesuai jarak', akun_pelanggan: 'Akun pelanggan & persetujuan admin', pesanan_online: 'Batas waktu bayar pesanan online', cs: 'CS AI',
    retur: 'Retur pelanggan offline', nota: 'Nomor nota otomatis', pg: 'Payment gateway (non-rahasia)', label: 'Stiker barcode harga' };
  Object.keys(DEF).forEach(function (k) { X.PENGATURAN_BAWAAN[k] = [JSON.stringify(DEF[k]), KET[k]]; });
  X.PENGATURAN_BAWAAN.jam_buka = ['Senin–Sabtu 07.00–17.00, Minggu 08.00–12.00', 'Jam buka toko (untuk CS & pelanggan)'];
  X.PENGATURAN_BAWAAN.kebijakan_retur = ['Retur maksimal 7 hari dengan nota asli. Barang belum dibuka atau rusak bukan karena pemakaian.', 'Kebijakan retur (untuk CS & pelanggan)'];
  function konf(k) {
    var v = jsonP(setelan()[k], null);
    if (Array.isArray(DEF[k])) return Array.isArray(v) && v.length ? v : JSON.parse(JSON.stringify(DEF[k]));
    var o = JSON.parse(JSON.stringify(DEF[k])); if (v && typeof v === 'object') Object.keys(v).forEach(function (x) { o[x] = v[x]; });
    return o;
  }
  function simpanSetelan(ctx, k, nilai) {
    var v = typeof nilai === 'string' ? nilai : JSON.stringify(nilai);
    if (satu('Pengaturan', k)) db().update('Pengaturan', k, { nilai: v }); else db().insert('Pengaturan', [{ id: k, nilai: v, keterangan: (X.PENGATURAN_BAWAAN[k] || ['', ''])[1] }]);
  }

  /* ------------------------------------------------------------------
   * 3. NOTIFIKASI BARU (bisa dinyalakan/dimatikan per kejadian di Pengaturan → Notifikasi)
   * ------------------------------------------------------------------ */
  var EV = X.EVENTS;
  EV.PESANAN_BARU.label = 'Pesanan online baru / bukti bayar masuk (ke Owner)';
  EV.MENUNGGU_PEMBAYARAN = { label: 'Pesanan dibuat, menunggu pembayaran (ke pembeli)', wa: false, email: false, subjek: 'Selesaikan pembayaran {nota}',
    pesan: 'Halo {nama},\nPesanan *{nota}* berhasil dibuat. Total *{total}* via *{metode}*.\nBayar & unggah bukti sebelum {batas}: {link}\n— {toko}' };
  EV.PEMBAYARAN_DITERIMA = { label: 'Bukti bayar diterima (ke pembeli)', wa: true, email: true, subjek: 'Pembayaran {nota} diterima',
    pesan: 'Halo {nama},\nBukti pembayaran pesanan *{nota}* ({total}) sudah kami terima dan sedang diverifikasi kasir. Pesanan segera diproses.\nLacak: {link}\n— {toko}' };
  EV.PELANGGAN_DAFTAR = { label: 'Pendaftaran akun diterima (ke pelanggan)', wa: true, email: true, subjek: 'Pendaftaran akun {toko}',
    pesan: 'Halo {nama},\nPendaftaran akun pelanggan di *{toko}* sudah kami terima dan menunggu persetujuan admin. Kami kabari lagi setelah disetujui.' };
  EV.PELANGGAN_DAFTAR_ADMIN = { label: 'Pendaftar pelanggan baru (ke Owner)', wa: true, email: true, subjek: 'Pendaftar pelanggan baru: {nama}',
    pesan: 'Pendaftar pelanggan baru: *{nama}* ({hp}).\nBuka Pengaturan → Pelanggan untuk menyetujui: {link}' };
  EV.PELANGGAN_DISETUJUI = { label: 'Akun pelanggan disetujui (ke pelanggan)', wa: true, email: true, subjek: 'Akun {toko} aktif',
    pesan: 'Halo {nama},\nAkun pelanggan Anda di *{toko}* sudah AKTIF. Masuk dengan nomor HP {hp} di {link}\nSelamat berbelanja!' };
  EV.PELANGGAN_DITOLAK = { label: 'Pendaftaran akun ditolak (ke pelanggan)', wa: true, email: false, subjek: 'Pendaftaran akun {toko}',
    pesan: 'Halo {nama},\nMaaf, pendaftaran akun pelanggan belum dapat kami setujui. {alasan}\nAnda tetap bisa belanja tanpa login di {link}' };
  EV.RETUR_DICATAT = { label: 'Retur dicatat (ke pelanggan)', wa: false, email: false, subjek: 'Retur nota {nota}',
    pesan: 'Halo {nama},\nRetur nota *{nota}* senilai *{total}* sudah dicatat ({metode}).\nTerima kasih. — {toko}' };

  /* ------------------------------------------------------------------
   * 4. TEMPLATE STRUK BARU (retur, slip pesanan online, stiker harga)
   * ------------------------------------------------------------------ */
  var SB = X.STRUK_BAWAAN;
  SB.STRUK.isi = SB.STRUK.isi.replace('[=]\n[LR][B]TOTAL', '{{?ONGKIR}}[LR]Ongkos kirim||{{ONGKIR|rp}}{{/ONGKIR}}\n{{?BIAYA}}[LR]Biaya penanganan||{{BIAYA|rp}}{{/BIAYA}}\n[=]\n[LR][B]TOTAL');
  SB.PESANAN.isi = SB.PESANAN.isi.replace('[-]\n[LR][B]TOTAL', '[-]\n{{?ONGKIR}}[LR]Ongkir {{JARAK}}||{{ONGKIR|rp}}{{/ONGKIR}}\n{{?BIAYA}}[LR]Biaya penanganan||{{BIAYA|rp}}{{/BIAYA}}\n[LR][B]TOTAL').replace('[C][BOX]{{STATUS}}', '[C][BOX]{{STATUS}}\n[LR]Pengiriman||{{KIRIM}}\n[LR]Bayar via||{{METODE}}');
  SB.REKAP_SHIFT.isi = SB.REKAP_SHIFT.isi.replace('[LR][B]Tunai Seharusnya', '{{?RETUR_TUNAI}}[LR]Retur Tunai||-{{RETUR_TUNAI|rp}}{{/RETUR_TUNAI}}\n[LR][B]Tunai Seharusnya');
  SB.RETUR = { nama: 'Struk Retur', jenis: 'RETUR', isi: ['[C][B]{{TOKO_NAMA|kapital}}', '[C]{{TOKO_ALAMAT}}', '[=]', '[C][B]BUKTI RETUR', '[C]{{RETUR}}', '[-]',
    '[LR]Tanggal||{{TANGGAL}}', '[LR]Nota asal||{{NOTA}}', '[LR]Pelanggan||{{PELANGGAN}}', '[LR]Kasir||{{KASIR}}', '[-]',
    '{{#ITEM}}', '[B]{{NAMA}}', '[LR]{{QTY|angka}} {{SATUAN}} ({{KONDISI}})||{{SUB|rp}}', '{{/ITEM}}', '[-]',
    '[LR][B]TOTAL RETUR||{{TOTAL|rp}}', '{{?POTONG}}[LR]Potong piutang||{{POTONG|rp}}{{/POTONG}}', '{{?KAS}}[LR]Dikembalikan ({{METODE}})||{{KAS|rp}}{{/KAS}}',
    '[-]', '[L]Alasan: {{ALASAN}}', '[FEED]', '[C]Tanda tangan pelanggan', '[FEED]', '[FEED]', '[C]( {{PELANGGAN}} )', '[FEED]', '[CUT]'].join('\n') };
  SB.LABEL = { nama: 'Stiker Harga (printer thermal)', jenis: 'LABEL', isi: ['// Satu stiker. {{#ITEM}} diulang sebanyak jumlah stiker.', '{{#ITEM}}',
    '{{?TOKO}}[C]{{TOKO}}{{/TOKO}}', '[C][B]{{NAMA}}', '[C][2]{{HARGA|rp}}', '{{?SATUAN}}[C]per {{SATUAN}}{{/SATUAN}}', '[BAR]{{KODE}}', '[FEED]', '{{/ITEM}}', '[CUT]'].join('\n') };

  /* ------------------------------------------------------------------
   * 5. NOMOR NOTA OTOMATIS — per kasir (K1/K2/K3, bisa offline) atau bersama
   * ------------------------------------------------------------------ */
  function seqBaca(seri, per) { var v = String(E().prop('SEQ_' + seri, '')).split(':'); return v[0] === per ? num(v[1]) : 0; }
  function seqSet(seri, per, n) { E().setProp('SEQ_' + seri, per + ':' + n); }
  function kodeKasir(u) {
    if (!u) return 'K0'; if (u.darurat || u.id === 'darurat') return 'KD';
    var semuaU = semua('Pengguna'), us = semuaU.filter(function (x) { return x.peran === 'KASIR'; }).concat(semuaU.filter(function (x) { return x.peran === 'OWNER'; }));   // urutan baris: kasir dulu (K1, K2, K3), lalu owner
    var pakai = {}, peta = {}; us.forEach(function (x) { if (str(x.kode_kasir)) { pakai[str(x.kode_kasir).toUpperCase()] = 1; peta[x.id] = str(x.kode_kasir).toUpperCase(); } });
    var n = 1; us.forEach(function (x) { if (peta[x.id]) return; while (pakai['K' + n]) n++; peta[x.id] = 'K' + n; pakai['K' + n] = 1; });
    return peta[u.id] || 'K9';
  }
  function cfgNota() { var c = konf('nota'); c.mode = c.mode === 'bersama' ? 'bersama' : 'per_kasir'; if (String(c.format).indexOf('{NO}') < 0) c.format = DEF.nota.format; return c; }
  function seriNota(c, kode) { return c.mode === 'bersama' ? 'NOTA_ALL' : 'NOTA_' + kode; }
  function cfgNotaPerangkat(c) { return { mode: c.mode, format: c.format, lebar: num(c.lebar), mulai: num(c.mulai) || 1, reset: c.reset, ulang: num(c.ulang), offline: num(c.offline), instan: num(c.instan) }; }
  HOOK.waktuNota = function (ctx, p) {                                  // penjualan offline memakai waktu saat terjadi (maks. 7 hari ke belakang)
    var d = p.waktu_klien ? keDate(p.waktu_klien) : null, kini = ctx.now.getTime();
    if (!d || isNaN(d.getTime()) || d.getTime() > kini + 3e5 || d.getTime() < kini - 7 * 864e5) return waktu(ctx.now);
    return waktu(d);
  };
  HOOK.nomorNota = function (ctx, p) {
    var c = cfgNota(), kode = kodeKasir(ctx.u), seri = seriNota(c, kode), d = keDate(HOOK.waktuNota(ctx, p)), per = Hitung.periodeNota(c.reset, d, c.ulang), nk = p.nota_klien || null;
    if (nk && c.mode === 'per_kasir') {                                 // nomor dari perangkat kasir (instan/offline): diterima bila cocok & belum dipakai
      var n = num(nk.n), calon = Hitung.nomorNota(c, kode, d, n);
      if (n > 0 && str(nk.no) === calon && str(nk.periode) === per && !satu('Transaksi', calon)) {
        if (seqBaca(seri, per) < n) seqSet(seri, per, n);
        return { no: calon, seq: { periode: per, n: seqBaca(seri, per), kode: kode, cfg: cfgNotaPerangkat(c) } };
      }
    }
    var n2 = seqBaca(seri, per), no2;
    do { n2++; no2 = Hitung.nomorNota(c, kode, d, n2); } while (satu('Transaksi', no2) && n2 < 999999);
    seqSet(seri, per, n2);
    return { no: no2, seq: { periode: per, n: n2, kode: kode, cfg: cfgNotaPerangkat(c) }, diganti: !!nk && c.mode === 'per_kasir', sementara: nk && c.mode === 'bersama' ? str(nk.no) : '' };
  };
  aksi('nota.info', { roles: ['OWNER'], fn: function (ctx) {
    var c = cfgNota(), now = ctx.now, per = Hitung.periodeNota(c.reset, now, c.ulang);
    var kasir = semua('Pengguna').filter(function (u) { return u.peran !== 'GUDANG'; }).map(function (u) { var k = kodeKasir(u); return { id: u.id, nama: str(u.nama), peran: u.peran, kode: k, kode_tetap: str(u.kode_kasir), aktif: num(u.status_aktif), terakhir: seqBaca(seriNota(c, k), per) }; });
    return { cfg: c, periode: per, kasir: kasir, bersama: seqBaca('NOTA_ALL', per), contoh: Hitung.nomorNota(c, kasir[0] ? kasir[0].kode : 'K1', now, 1) };
  } });
  aksi('nota.atur', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    var c = cfgNota(), v = p.cfg || {};
    var fmt = str(v.format || c.format).replace(/[^A-Za-z0-9{}\/._-]/g, '');
    if (fmt.indexOf('{NO}') < 0) throw galat('VALIDATION', 'Format nomor wajib memuat {NO}.', { format: 'Harus ada {NO}' });
    if (v.mode === 'per_kasir' && fmt.indexOf('{KASIR}') < 0) throw galat('VALIDATION', 'Mode per kasir wajib memuat {KASIR} agar nomor antar kasir tidak bentrok.', { format: 'Tambahkan {KASIR}' });
    c.format = fmt.slice(0, 60); c.mode = v.mode === 'bersama' ? 'bersama' : 'per_kasir';
    c.lebar = Math.min(8, Math.max(2, num(v.lebar) || 3)); c.reset = ['harian', 'bulanan', 'tahunan', 'tidak'].indexOf(v.reset) >= 0 ? v.reset : 'harian';
    c.offline = num(v.offline) ? 1 : 0; c.instan = num(v.instan) ? 1 : 0;
    simpanSetelan(ctx, 'nota', c);
    var kodeBaru = {}; (p.kode || []).forEach(function (x) {
      var k = str(x.kode).toUpperCase(); if (!k) return;
      if (!/^[A-Z0-9]{1,4}$/.test(k)) throw galat('VALIDATION', 'Kode kasir 1–4 huruf/angka (contoh K1).');
      if (kodeBaru[k]) throw galat('VALIDATION', 'Kode kasir ' + k + ' dipakai dua kali.'); kodeBaru[k] = 1;
      if (satu('Pengguna', x.id)) db().update('Pengguna', x.id, { kode_kasir: k });
    });
    log(ctx, 'nota.atur', c); return { cfg: c };
  } });
  aksi('nota.reset', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    if (str(p.konfirmasi) !== 'RESET') throw galat('VALIDATION', 'Ketik RESET untuk mengonfirmasi.');
    var c = cfgNota(); c.ulang = num(c.ulang) + 1; c.mulai = Math.max(1, Math.round(num(p.mulai) || 1));
    simpanSetelan(ctx, 'nota', c); log(ctx, 'nota.reset', { ulang: c.ulang, mulai: c.mulai });
    return { cfg: c, contoh: Hitung.nomorNota(c, 'K1', ctx.now, 1) };
  } });
  var simpanTrxAsli = A['transaksi.simpan'].fn;
  A['transaksi.simpan'].fn = function (ctx, p) {
    if (p.offline && !num(cfgNota().offline)) throw galat('VALIDATION', 'Mode offline dimatikan admin. Sambungkan internet lalu kirim ulang.');
    var r = simpanTrxAsli(ctx, p);
    if (r.ulang) { var c = cfgNota(), kode = kodeKasir(ctx.u), per = Hitung.periodeNota(c.reset, ctx.now, c.ulang); r.nota_seq = { periode: per, n: seqBaca(seriNota(c, kode), per), kode: kode, cfg: cfgNotaPerangkat(c) }; }
    return r;
  };

  /* ------------------------------------------------------------------
   * 6. BOOT & MENU (menambah menu Retur & Stiker, info nomor nota perangkat)
   * ------------------------------------------------------------------ */
  var bootAsli = A['auth.boot'].fn;
  A['auth.boot'].fn = function (ctx, p) {
    var b = bootAsli(ctx, p), u = ctx.u, rc = konf('retur');
    var m = b.menu.slice(), sisip = function (setelah, id) { var i = m.indexOf(setelah); if (m.indexOf(id) < 0) m.splice(i < 0 ? m.length - 1 : i + 1, 0, id); };
    if ((u.peran === 'OWNER' || u.peran === 'KASIR') && num(rc.aktif)) sisip('pesanan', 'retur');
    if (u.peran === 'OWNER' || u.peran === 'GUDANG') sisip(u.peran === 'OWNER' ? 'stok' : 'kategori', 'label');
    b.menu = m;
    var ada = {}; b.struk.templates.forEach(function (t) { ada[t.kode] = 1; });
    Object.keys(SB).forEach(function (k) { if (!ada[k]) b.struk.templates.push({ kode: k, nama: SB[k].nama, jenis: k, isi: SB[k].isi }); });
    if (u.peran !== 'GUDANG') { var c = cfgNota(), kode = kodeKasir(u), per = Hitung.periodeNota(c.reset, ctx.now, c.ulang); b.nota = cfgNotaPerangkat(c); b.nota.kode = kode; b.nota.periode = per; b.nota.terakhir = seqBaca(seriNota(c, kode), per); }
    b.plus = { retur: { aktif: num(rc.aktif), maks_hari: num(rc.maks_hari), butuh_pin: num(rc.butuh_pin) }, label: konf('label'), cs_aktif: num(konf('cs').aktif), pg_aktif: num(konf('pg').aktif) };
    return b;
  };
  HOOK.lencana = function (u, b) {
    b.verifikasi = semua('Pesanan_Online').filter(function (x) { return x.status === 'Menunggu Verifikasi'; }).length;
    if (u.peran === 'OWNER') {
      b.pendaftar = semua('Pelanggan').filter(function (c) { return c.akun_status === 'MENUNGGU'; }).length;
      if (b.pendaftar) b.notif.push({ jenis: 'pelanggan', judul: b.pendaftar + ' pendaftar pelanggan baru', isi: 'Menunggu persetujuan Anda', link: '#/pengaturan?tab=pelanggan' });
    }
    if (b.verifikasi && b.notif[0] && b.notif[0].jenis === 'pesanan') b.notif[0].isi = b.verifikasi + ' bukti bayar perlu diverifikasi · ' + b.pesanan + ' pesanan diproses';
  };

  /* ------------------------------------------------------------------
   * 7. KATALOG PUBLIK + KONFIGURASI ONBOARDING (1 panggilan untuk halaman sambutan)
   * ------------------------------------------------------------------ */
  function metodePublik(m, s) {
    return { kode: m.kode, nama: str(m.nama), jenis: m.jenis, biaya: num(m.biaya), bukti: num(m.bukti), akun: str(m.akun), atas_nama: str(m.atas_nama), logo: fotoUrl(m.logo),
      petunjuk: str(m.petunjuk), qris: m.jenis === 'qris' ? str(s.qris_url) : '' };
  }
  function metodeAktif(s, termasukPg) {
    var l = konf('metode_online').filter(function (m) { return num(m.aktif); }).map(function (m) { return metodePublik(m, s); }), pg = konf('pg');
    if (termasukPg !== false && num(pg.aktif) && E().pg) l.push({ kode: 'gateway', nama: str(pg.nama) || 'Bayar Online Otomatis', jenis: 'gateway', biaya: num(pg.biaya), bukti: 0, akun: '', atas_nama: '', logo: '', petunjuk: 'Bayar lewat halaman pembayaran resmi (kartu, virtual account, e-wallet). Status lunas tercatat otomatis.', qris: '' });
    return l;
  }
  function plusPublik(s) {
    var og = konf('ongkir'), cs = konf('cs'), ak = konf('akun_pelanggan');
    return { onboarding: konf('onboarding'), panduan: konf('panduan_pelanggan'), metode: metodeAktif(s),
      ongkir: { aktif: num(og.aktif), ambil: num(og.ambil), dasar: num(og.dasar), km_dasar: num(og.km_dasar), per_km: num(og.per_km), maks_km: num(og.maks_km), gratis_min: num(og.gratis_min), bulat: num(og.bulat), catatan: str(og.catatan), lokasi_toko: !!(str(og.lat) && str(og.lng)) },
      akun: { aktif: num(ak.aktif), persetujuan: num(ak.persetujuan) }, cs: { aktif: num(cs.aktif), nama: str(cs.nama), salam: str(cs.salam), saran: str(cs.saran).split('|').map(str).filter(Boolean).slice(0, 6), ai: (function () { try { return E().ai && E().ai.siap && E().ai.siap() ? 1 : 0; } catch (e) { return 0; } })() },
      batas_jam: num(konf('pesanan_online').batas_jam) || 24, jam_buka: str(s.jam_buka), kebijakan_retur: str(s.kebijakan_retur) };
  }
  var katalogAsli = A['publik.katalog'].fn;
  A['publik.katalog'].fn = function (ctx, p) {
    var r = katalogAsli(ctx, p); r.plus = plusPublik(setelan());
    if (r.produk) { var lb = r.plus.onboarding.promo.label || {}; r.produk.forEach(function (x) { if (lb[x.id]) x.label = lb[x.id]; }); }
    return r;
  };

  /* ------------------------------------------------------------------
   * 8. ONGKOS KIRIM SESUAI JARAK
   * ------------------------------------------------------------------ */
  function koordinat(l) { if (!l) return null; var a = Number(l.lat), b = Number(l.lng); return isFinite(a) && isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180 && (a || b) ? { lat: Math.round(a * 1e6) / 1e6, lng: Math.round(b * 1e6) / 1e6 } : null; }
  function hitungOngkir(lokasi, alamat) {
    var o = konf('ongkir'); if (!num(o.aktif)) throw galat('VALIDATION', 'Layanan antar sedang tidak tersedia. Pilih ambil di toko.');
    var tujuan = koordinat(lokasi), sumber = tujuan ? 'gps' : '';
    if (!tujuan && str(alamat).length >= 8 && E().geocode) { tujuan = koordinat(E().geocode(str(alamat))); if (tujuan) sumber = 'alamat'; }
    if (!tujuan) throw galat('VALIDATION', 'Lokasi pengiriman belum diketahui. Tekan "Pakai lokasi saya" atau tulis alamat lengkap (desa, kecamatan, kabupaten).', { alamat_antar: 'Lokasi belum ditemukan' });
    var toko = koordinat({ lat: o.lat, lng: o.lng });
    if (!toko) return { jarak_km: null, km: 0, metode: 'tetap', lat: tujuan.lat, lng: tujuan.lng, sumber: sumber, catatan: 'Ongkir tarif dasar (lokasi toko belum diatur admin).' };
    var km = null, metode = 'garis';
    if (o.mode !== 'lurus' && E().jarakRute) { try { km = E().jarakRute(toko, tujuan); if (km !== null && km !== undefined) metode = 'rute'; } catch (e) { km = null; } }
    if (km === null || km === undefined) km = Hitung.jarakLurusKm(toko, tujuan) * (Number(o.faktor) || 1.3);
    km = Math.round(km * 10) / 10;
    return { jarak_km: km, km: km, metode: metode, lat: tujuan.lat, lng: tujuan.lng, sumber: sumber, maks_km: num(o.maks_km) };
  }
  aksi('publik.ongkir', { publik: true, fn: function (ctx, p) {
    var j = hitungOngkir(p.lokasi, p.alamat), o = konf('ongkir'), h = Hitung.ongkir(o, j.km, num(p.subtotal));
    return { jarak_km: j.jarak_km, ongkir: h.ongkir, bisa: h.bisa, metode: j.metode, lat: j.lat, lng: j.lng, sumber: j.sumber, maks_km: num(o.maks_km), catatan: j.catatan || '' };
  } });

  /* ------------------------------------------------------------------
   * 9. AKUN PELANGGAN (daftar → disetujui admin → notifikasi otomatis)
   * ------------------------------------------------------------------ */
  function cariPelangganAkun(id) { var c = satu('Pelanggan', id); if (!c || c.akun_status !== 'AKTIF') throw galat('AUTH_REQUIRED', 'Akun tidak aktif. Silakan masuk kembali.'); return c; }
  function linkApp(s, hash) { return str((s || setelan()).app_url).replace(/#.*$/, '') + (hash || '#/masuk'); }
  function emailValid(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(str(v)); }
  aksi('publik.daftar', { publik: true, tulis: true, fn: function (ctx, p) {
    var ak = konf('akun_pelanggan'), s = setelan();
    if (!num(ak.aktif)) throw galat('VALIDATION', 'Pendaftaran akun pelanggan sedang ditutup. Anda tetap bisa belanja tanpa login.');
    if (str(p.situs)) throw galat('VALIDATION', 'Permintaan ditolak.');
    wajib(p, ['nama', 'no_hp', 'sandi']);
    if (!hpValid(p.no_hp)) throw galat('VALIDATION', 'Nomor HP/WA tidak valid.', { no_hp: 'Contoh 081234567890' });
    if (str(p.email) && !emailValid(p.email)) throw galat('VALIDATION', 'Email tidak valid.', { email: 'Contoh nama@email.com' });
    if (String(p.sandi).length < 6) throw galat('VALIDATION', 'Kata sandi minimal 6 karakter.', { sandi: 'Min. 6 karakter' });
    var hp = hp08(p.no_hp), kb = 'daftar_' + hp, n = num(E().cacheGet(kb)); if (n >= 3) throw galat('VALIDATION', 'Terlalu banyak percobaan daftar. Coba lagi 1 jam lagi.'); E().cachePut(kb, String(n + 1), 3600);
    var c = semua('Pelanggan').filter(function (x) { return hp08(x.no_hp) === hp; })[0];
    if (c && c.akun_status === 'AKTIF') throw galat('VALIDATION', 'Nomor ini sudah punya akun. Silakan masuk sebagai pelanggan.', { no_hp: 'Sudah terdaftar' });
    if (c && c.akun_status === 'MENUNGGU') throw galat('VALIDATION', 'Pendaftaran nomor ini masih menunggu persetujuan admin.', { no_hp: 'Menunggu persetujuan' });
    var salt = E().uuid(), status = num(ak.persetujuan) ? 'MENUNGGU' : 'AKTIF', tgl = waktu(ctx.now);
    var akun = { email: str(p.email).toLowerCase(), akun_status: status, sandi_salt: salt, sandi_hash: E().hashSandi(String(p.sandi), salt), akun_dibuat: tgl, akun_diputus: status === 'AKTIF' ? tgl : '', diputus_oleh: status === 'AKTIF' ? 'otomatis' : '', alasan_akun: '' };
    var id;
    if (c) { id = c.id; if (!str(c.alamat) && str(p.alamat)) akun.alamat = str(p.alamat).slice(0, 300); db().update('Pelanggan', id, akun); }
    else { id = uid('PLG'); db().insert('Pelanggan', [Object.assign({ id: id, nama: str(p.nama).slice(0, 80), no_hp: hp, alamat: str(p.alamat).slice(0, 300), batas_piutang: 0, kelompok: '', tag: 'akun', opt_out: 0, status_wa: '', catatan: '', dibuat: tgl, lat: '', lng: '' }, akun)]); }
    var nama = c ? str(c.nama) : str(p.nama);
    if (status === 'MENUNGGU') {
      kirimNotif(ctx, 'PELANGGAN_DAFTAR', { nama: nama, hp: hp, email: akun.email }, {}, id);
      kirimNotif(ctx, 'PELANGGAN_DAFTAR_ADMIN', penerimaOwner(), { nama: nama, hp: hp, link: linkApp(s, '#/pengaturan?tab=pelanggan') }, id);
    } else kirimNotif(ctx, 'PELANGGAN_DISETUJUI', { nama: nama, hp: hp, email: akun.email }, { hp: hp, link: linkApp(s) }, id);
    log(ctx, 'publik.daftar', { id: id, status: status });
    return { id: id, status: status };
  } });
  aksi('auth.pelanggan', { publik: true, fn: function (ctx, p) {
    var idf = str(p.no_hp || p.email).toLowerCase(), sandi = String(p.sandi || '');
    if (!idf || !sandi) throw galat('VALIDATION', 'Isi nomor HP/email dan kata sandi.');
    var kunci = 'gagalp_' + idf.replace(/[^\w@.]/g, ''), n = num(E().cacheGet(kunci));
    if (n >= 5) throw galat('TERKUNCI', 'Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit.');
    var hp = /@/.test(idf) ? '' : hp08(idf);
    var c = semua('Pelanggan').filter(function (x) { return x.sandi_hash && ((hp && hp08(x.no_hp) === hp) || (!hp && str(x.email).toLowerCase() === idf)); })[0];
    if (c && c.akun_status === 'MENUNGGU' && samaAman(E().hashSandi(sandi, c.sandi_salt), c.sandi_hash)) throw galat('MENUNGGU', 'Akun Anda masih menunggu persetujuan admin. Kami kabari lewat WhatsApp/email.');
    if (c && c.akun_status === 'DITOLAK') throw galat('VALIDATION', 'Pendaftaran akun ini tidak disetujui. Silakan daftar ulang atau belanja tanpa login.');
    if (!c || c.akun_status !== 'AKTIF' || !samaAman(E().hashSandi(sandi, c.sandi_salt), c.sandi_hash)) { E().cachePut(kunci, String(n + 1), 900); throw galat('AUTH_GAGAL', 'Nomor HP/email atau kata sandi salah.'); }
    E().cachePut(kunci, '0', 1);
    var me = { id: c.id, nama: str(c.nama), peran: 'PELANGGAN' }; ctx.u = me; log(ctx, 'auth.pelanggan', {});
    return { token: X.terbitkanToken(me), me: profilSaya(c) };
  } });
  function profilSaya(c) { return { id: c.id, nama: str(c.nama), no_hp: hp08(c.no_hp), email: str(c.email), alamat: str(c.alamat), lat: str(c.lat), lng: str(c.lng), peran: 'PELANGGAN' }; }
  function ringkasPesanan(x) {
    return { no: x.id, tanggal: str(x.tanggal), status: x.status, total: num(x.total), items: jsonP(x.items_json, []), pengiriman: str(x.pengiriman) || 'ambil', metode: str(x.metode_bayar),
      batas_bayar: str(x.batas_bayar), bukti: !!str(x.bukti_bayar), ongkir: num(x.ongkir), biaya: num(x.biaya_layanan) };
  }
  aksi('pelanggan.saya', { roles: ['PELANGGAN'], fn: function (ctx) {
    var c = cariPelangganAkun(ctx.u.id), hp = hp08(c.no_hp);
    var pes = semua('Pesanan_Online').filter(function (x) { return x.id_pelanggan === c.id || hp08(x.no_hp) === hp; }).sort(function (a, b) { return str(a.tanggal) < str(b.tanggal) ? 1 : -1; }).slice(0, 50).map(ringkasPesanan);
    return { profil: profilSaya(c), pesanan: pes, piutang: X.sisaPiutangPelanggan(c.id) };
  } });
  aksi('pelanggan.ubahsaya', { roles: ['PELANGGAN'], tulis: true, fn: function (ctx, p) {
    var c = cariPelangganAkun(ctx.u.id); wajib(p, ['nama']);
    if (str(p.email) && !emailValid(p.email)) throw galat('VALIDATION', 'Email tidak valid.', { email: 'Format salah' });
    var k = koordinat(p.lokasi), patch = { nama: str(p.nama).slice(0, 80), email: str(p.email).toLowerCase(), alamat: str(p.alamat).slice(0, 300) };
    if (k) { patch.lat = String(k.lat); patch.lng = String(k.lng); }
    db().update('Pelanggan', c.id, patch); log(ctx, 'pelanggan.ubahsaya', {}); return { profil: profilSaya(Object.assign({}, c, patch)) };
  } });
  aksi('pelanggan.sandisaya', { roles: ['PELANGGAN'], tulis: true, fn: function (ctx, p) {
    var c = cariPelangganAkun(ctx.u.id);
    if (!samaAman(E().hashSandi(String(p.lama || ''), c.sandi_salt), c.sandi_hash)) throw galat('VALIDATION', 'Kata sandi lama salah.', { lama: 'Salah' });
    if (String(p.baru || '').length < 6) throw galat('VALIDATION', 'Kata sandi baru minimal 6 karakter.', { baru: 'Min. 6 karakter' });
    var salt = E().uuid(); db().update('Pelanggan', c.id, { sandi_salt: salt, sandi_hash: E().hashSandi(String(p.baru), salt) }); X.cabutSesi(c.id);
    log(ctx, 'pelanggan.sandisaya', {}); return { ok: true };
  } });
  aksi('pelanggan.akun', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    var c = satu('Pelanggan', p.id); if (!c) throw galat('NOT_FOUND', 'Pelanggan tidak ditemukan.');
    var a = str(p.aksi), s = setelan(), tgl = waktu(ctx.now), pen = { nama: str(c.nama), hp: c.no_hp, email: str(c.email) }, patch;
    if (a === 'setujui' || a === 'aktifkan') { if (!c.sandi_hash) throw galat('VALIDATION', 'Pelanggan ini belum mendaftar akun.'); patch = { akun_status: 'AKTIF', akun_diputus: tgl, diputus_oleh: ctx.u.nama, alasan_akun: '' }; }
    else if (a === 'tolak') patch = { akun_status: 'DITOLAK', akun_diputus: tgl, diputus_oleh: ctx.u.nama, alasan_akun: str(p.alasan).slice(0, 200) };
    else if (a === 'nonaktifkan') patch = { akun_status: 'NONAKTIF', akun_diputus: tgl, diputus_oleh: ctx.u.nama, alasan_akun: str(p.alasan).slice(0, 200) };
    else throw galat('VALIDATION', 'Aksi tidak dikenal.');
    db().update('Pelanggan', c.id, patch);
    if (a === 'setujui') kirimNotif(ctx, 'PELANGGAN_DISETUJUI', pen, { hp: hp08(c.no_hp), link: linkApp(s) }, c.id);
    if (a === 'tolak') kirimNotif(ctx, 'PELANGGAN_DITOLAK', pen, { alasan: patch.alasan_akun, link: linkApp(s, '#/katalog') }, c.id);
    if (a === 'nonaktifkan' || a === 'tolak') X.cabutSesi(c.id);
    log(ctx, 'pelanggan.akun', { id: c.id, aksi: a }); return { id: c.id, akun_status: patch.akun_status };
  } });
  var pelListAsli = A['pelanggan.list'].fn;
  A['pelanggan.list'].fn = function (ctx, p) {
    var m = {}; semua('Pelanggan').forEach(function (c) { m[c.id] = c; });
    return pelListAsli(ctx, p).map(function (x) { var c = m[x.id] || {}; x.email = str(c.email); x.akun_status = str(c.akun_status); x.akun_dibuat = str(c.akun_dibuat); x.alasan_akun = str(c.alasan_akun); return x; });
  };

  /* ------------------------------------------------------------------
   * 10. PESANAN ONLINE: ongkir + biaya penanganan unik + bukti bayar
   * Alur: Menunggu Pembayaran → (unggah bukti) Menunggu Verifikasi → Dikemas → Dikirim → Selesai
   * ------------------------------------------------------------------ */
  function itemRingkas(baris) { return baris.map(function (x) { return { nama: x.nama, qty: x.qty, satuan: x.satuan, subtotal: x.subtotal }; }); }
  function labelKirim(x) { return str(x.pengiriman) === 'antar' ? 'Diantar' + (num(x.jarak_km) ? ' (' + String(x.jarak_km).replace('.', ',') + ' km)' : '') : 'Ambil di toko'; }
  aksi('publik.order', { publik: true, tulis: true,
    sebelum: function (ctx, p) { delete p._ongkir; delete p._pg; if (p.pengiriman === 'antar') p._ongkir = hitungOngkir(p.lokasi, p.alamat_antar || (p.pembeli || {}).alamat); },
    fn: function (ctx, p) {
      var s = setelan(); if (!num(s.katalog_aktif)) throw galat('VALIDATION', 'Pemesanan online sedang ditutup.');
      if (str(p.situs)) throw galat('VALIDATION', 'Permintaan ditolak.');
      var b = p.pembeli || {}, akun = null;
      if (ctx.u && ctx.u.peran === 'PELANGGAN') { akun = cariPelangganAkun(ctx.u.id); b.no_hp = akun.no_hp; b.nama = str(b.nama) || str(akun.nama); }
      wajib(b, ['nama', 'no_hp']);
      if (!hpValid(b.no_hp)) throw galat('VALIDATION', 'Nomor HP/WA tidak valid.', { no_hp: 'Contoh 081234567890' });
      if (str(b.email) && !emailValid(b.email)) throw galat('VALIDATION', 'Email tidak valid.', { email: 'Format salah' });
      var hp = hp08(b.no_hp), sejamLalu = waktu(new Date(ctx.now.getTime() - 36e5));
      if (semua('Pesanan_Online').filter(function (x) { return hp08(x.no_hp) === hp && str(x.tanggal) >= sejamLalu; }).length >= (akun ? 6 : 3)) throw galat('VALIDATION', 'Terlalu banyak pesanan dari nomor ini. Coba lagi nanti atau hubungi toko.');
      if (!p.items || !p.items.length || p.items.length > 40) throw galat('VALIDATION', 'Keranjang kosong.');
      var pm = X.petaProdukHitung(), h = Hitung.keranjang(p.items.map(function (i) { return { kode_produk: i.kode_produk, satuan: i.satuan, qty: i.qty }; }), pm, semua('Diskon'), { tanggal: hari(ctx.now) });
      if (h.galat.length) throw galat('VALIDATION', h.galat.join(' '));
      h.baris.forEach(function (x) { if (!pm[x.kode_produk].status_aktif) throw galat('VALIDATION', x.nama + ' tidak tersedia.'); if (X.stokProduk(x.kode_produk) + 1e-9 < x.qty * x.isi) throw galat('STOK', 'Stok ' + x.nama + ' tidak mencukupi.'); });
      // pengiriman & ongkir (dihitung ulang di server, nilai dari klien diabaikan)
      var og = konf('ongkir'), kirim = p.pengiriman === 'antar' ? 'antar' : 'ambil', ongkir = 0, jarak = '', lok = { lat: '', lng: '' }, alamat = str(b.alamat);
      if (kirim === 'antar') {
        if (!num(og.aktif) || !p._ongkir) throw galat('VALIDATION', 'Layanan antar tidak tersedia.');
        alamat = str(p.alamat_antar || b.alamat); if (alamat.length < 8) throw galat('VALIDATION', 'Tulis alamat pengiriman lengkap.', { alamat_antar: 'Wajib untuk diantar' });
        var ho = Hitung.ongkir(og, p._ongkir.km, h.total); if (!ho.bisa) throw galat('VALIDATION', 'Lokasi di luar jangkauan antar (maks. ' + num(og.maks_km) + ' km). Pilih ambil di toko.');
        ongkir = ho.ongkir; jarak = p._ongkir.jarak_km === null ? '' : p._ongkir.jarak_km; lok = { lat: String(p._ongkir.lat), lng: String(p._ongkir.lng) };
      } else if (!num(og.ambil)) throw galat('VALIDATION', 'Ambil di toko sedang tidak tersedia. Pilih diantar.');
      // metode bayar + biaya penanganan unik
      var m = metodeAktif(s).filter(function (x) { return x.kode === str(p.metode); })[0];
      if (!m) throw galat('VALIDATION', 'Pilih platform pembayaran yang tersedia.', { metode: 'Wajib' });
      var biaya = num(m.biaya), total = h.total + ongkir + biaya;
      var status = m.jenis === 'gateway' || num(m.bukti) ? 'Menunggu Pembayaran' : 'Menunggu Bayar';
      var th = E().fmt(ctx.now, 'yyyy'), no = 'ORD-' + th + '-' + pad(X.nomorBaru('ORD', th), 3), tgl = waktu(ctx.now), kode = X.kodeVerifikasi(no, total);
      var batas = waktu(new Date(ctx.now.getTime() + (num(konf('pesanan_online').batas_jam) || 24) * 36e5));
      var pel = akun || semua('Pelanggan').filter(function (c) { return hp08(c.no_hp) === hp; })[0], idPel;
      if (pel) { idPel = pel.id; if (str(b.email) && !str(pel.email)) db().update('Pelanggan', pel.id, { email: str(b.email).toLowerCase() }); }
      else { idPel = uid('PLG'); db().insert('Pelanggan', [{ id: idPel, nama: str(b.nama).slice(0, 80), no_hp: hp, alamat: alamat.slice(0, 300), batas_piutang: 0, kelompok: '', tag: 'online', opt_out: 0, status_wa: '', catatan: '', dibuat: tgl, email: str(b.email).toLowerCase(), akun_status: '', lat: lok.lat, lng: lok.lng }]); }
      var catatan = str(p.catatan).slice(0, 300);
      db().insert('Transaksi', [{ id: no, no_nota: no, tanggal: tgl, kasir: '', nama_kasir: 'Online', id_pelanggan: idPel, nama_pelanggan: str(b.nama).slice(0, 80), tipe: 'online', subtotal: h.bruto, diskon: h.total_diskon, total: total, dibayar: 0, kembalian: 0, status: 'Pesanan', shift_id: '', catatan: catatan, kode_verifikasi: kode, diskon_info: JSON.stringify({ auto: h.diskon_auto, nota_auto: h.diskon_nota_auto, promo_nota: h.promo_nota }), klien_id: str(p.klien_id), alasan_batal: '', ongkir: ongkir, biaya_layanan: biaya, total_retur: 0, no_offline: '' }]);
      db().insert('Transaksi_Item', h.baris.map(function (x) { return { id: uid('ITM'), no_nota: no, kode_produk: x.kode_produk, nama_produk: x.nama, satuan: x.satuan, isi: x.isi, qty: x.qty, harga: x.harga, diskon_item: x.diskon_item, subtotal: x.subtotal, hpp: 0 }; }));
      var row = { id: no, no_nota: no, tanggal: tgl, pembeli: str(b.nama).slice(0, 80), no_hp: hp, alamat: alamat.slice(0, 300), status: status, catatan: catatan, total: total, siap: 0, stok_dipotong: 0,
        riwayat: JSON.stringify([{ status: 'Pesanan dibuat', waktu: tgl, oleh: 'Pembeli' }].concat(status === 'Menunggu Bayar' ? [{ status: 'Menunggu Bayar', waktu: tgl, oleh: 'Pembeli' }] : [])), diubah: tgl,
        id_pelanggan: idPel, pengiriman: kirim, jarak_km: jarak, ongkir: ongkir, metode_bayar: m.kode, biaya_layanan: biaya, subtotal: h.total, bukti_bayar: '', bukti_waktu: '', batas_bayar: batas,
        lat: lok.lat, lng: lok.lng, dibayar: 0, items_json: JSON.stringify(itemRingkas(h.baris)), pg_ref: '', pg_status: '', pg_url: '' };
      db().insert('Pesanan_Online', [row]);
      var link = linkApp(s, '#/lacak/' + no), pen = { nama: b.nama, hp: hp, email: str(b.email) || (pel && str(pel.email)) };
      if (status === 'Menunggu Bayar') {
        kirimNotif(ctx, 'PESANAN_BARU', penerimaOwner(), { nota: no, nama: b.nama, hp: hp, total: rp(total), items: h.baris.map(function (x) { return '• ' + x.nama + ' ' + x.qty + ' ' + x.satuan; }).join('\n') + '\nBayar: ' + m.nama + ' · ' + labelKirim(row) }, no);
        kirimNotif(ctx, 'PESANAN_STATUS', pen, { nota: no, status: 'Menunggu Bayar (' + m.nama + ')', link: link }, no);
      } else kirimNotif(ctx, 'MENUNGGU_PEMBAYARAN', pen, { nota: no, total: rp(total), metode: m.nama, batas: batas.slice(0, 16), link: link }, no);
      log(ctx, 'publik.order', { no: no, total: total, metode: m.kode, kirim: kirim });
      return { no_pesanan: no, status: status, total: total, rincian: { subtotal: h.bruto, diskon: h.total_diskon, belanja: h.total, ongkir: ongkir, biaya: biaya, total: total },
        metode: m, batas_bayar: batas, pengiriman: kirim, jarak_km: jarak, no_hp: hp, pg_perlu: m.jenis === 'gateway', wa_toko: s.wa_toko };
    },
    setelah: function (ctx, p, r) { if (r.pg_perlu) Object.assign(r, buatTagihanPg(ctx, r.no_pesanan)); return r; }
  });
  aksi('publik.bukti', { publik: true, tulis: true,
    sebelum: function (ctx, p) {
      delete p._bukti;
      var x = satu('Pesanan_Online', str(p.no).toUpperCase());
      if (!x || hp08(x.no_hp) !== hp08(p.no_hp)) throw galat('NOT_FOUND', 'Pesanan tidak ditemukan. Periksa nomor pesanan dan nomor HP.');
      if (x.status !== 'Menunggu Pembayaran') throw galat('VALIDATION', x.status === 'Menunggu Verifikasi' ? 'Bukti bayar sudah diterima dan sedang diverifikasi kasir.' : 'Pesanan ini tidak sedang menunggu pembayaran (status: ' + x.status + ').');
      if (!/^data:image\//.test(String(p.bukti || ''))) throw galat('VALIDATION', 'Unggah foto atau tangkapan layar bukti bayar (JPG/PNG).', { bukti: 'Wajib' });
      var k = 'bukti_' + x.id, n = num(E().cacheGet(k)); if (n >= 5) throw galat('VALIDATION', 'Terlalu banyak unggahan. Hubungi toko lewat WhatsApp.'); E().cachePut(k, String(n + 1), 3600);
      p._bukti = E().simpanBerkas('BUKTI', p.bukti, 'bukti-' + x.id).id; delete p.bukti;
    },
    fn: function (ctx, p) {
      var x = satu('Pesanan_Online', str(p.no).toUpperCase()); if (!x || x.status !== 'Menunggu Pembayaran' || !p._bukti) throw galat('VALIDATION', 'Pesanan tidak sedang menunggu pembayaran.');
      var tgl = waktu(ctx.now), riw = jsonP(x.riwayat, []), s = setelan(), m = konf('metode_online').filter(function (z) { return z.kode === x.metode_bayar; })[0] || { nama: x.metode_bayar };
      riw.push({ status: 'Bukti bayar diunggah', waktu: tgl, oleh: 'Pembeli', catatan: str(p.catatan).slice(0, 200) });
      db().update('Pesanan_Online', x.id, { bukti_bayar: p._bukti, bukti_waktu: tgl, status: 'Menunggu Verifikasi', riwayat: JSON.stringify(riw), diubah: tgl });
      var pel = x.id_pelanggan ? satu('Pelanggan', x.id_pelanggan) : null;
      kirimNotif(ctx, 'PESANAN_BARU', penerimaOwner(), { nota: x.id, nama: x.pembeli, hp: x.no_hp, total: rp(x.total), items: jsonP(x.items_json, []).map(function (i) { return '• ' + i.nama + ' ' + i.qty + ' ' + i.satuan; }).join('\n') + '\nBukti bayar ' + m.nama + ' masuk — verifikasi di menu Pesanan.' }, x.id);
      kirimNotif(ctx, 'PEMBAYARAN_DITERIMA', { nama: x.pembeli, hp: x.no_hp, email: pel ? str(pel.email) : '' }, { nota: x.id, total: rp(x.total), link: linkApp(s, '#/lacak/' + x.id) }, x.id);
      log(ctx, 'publik.bukti', { no: x.id }); return { no: x.id, status: 'Menunggu Verifikasi' };
    } });
  aksi('publik.lacak', { publik: true, fn: function (ctx, p) {
    var x = satu('Pesanan_Online', str(p.no).toUpperCase());
    var milik = x && ((ctx.u && ctx.u.peran === 'PELANGGAN' && x.id_pelanggan === ctx.u.id) || hp08(x.no_hp) === hp08(p.no_hp));
    if (!milik) throw galat('NOT_FOUND', 'Pesanan tidak ditemukan. Periksa nomor pesanan dan nomor HP.');
    var items = str(x.items_json) ? jsonP(x.items_json, []) : semua('Transaksi_Item').filter(function (i) { return i.no_nota === x.no_nota; }).map(function (i) { return { nama: str(i.nama_produk), qty: num(i.qty), satuan: str(i.satuan), subtotal: num(i.subtotal) }; });
    var s = setelan(), m = metodeAktif(s).concat(konf('metode_online').map(function (z) { return metodePublik(z, s); })).filter(function (z) { return z.kode === x.metode_bayar; })[0] || null;
    var kadaluarsa = x.status === 'Menunggu Pembayaran' && str(x.batas_bayar) && str(x.batas_bayar) < waktu(ctx.now);
    return { no: x.id, tanggal: str(x.tanggal), status: x.status, total: num(x.total), items: items, riwayat: jsonP(x.riwayat, []), siap: num(x.siap), pembeli: str(x.pembeli), no_hp: hp08(x.no_hp),
      pengiriman: str(x.pengiriman) || 'ambil', alamat: str(x.alamat), jarak_km: str(x.jarak_km), ongkir: num(x.ongkir), biaya: num(x.biaya_layanan), subtotal: num(x.subtotal) || (num(x.total) - num(x.ongkir) - num(x.biaya_layanan)),
      metode: m, batas_bayar: str(x.batas_bayar), bukti: !!str(x.bukti_bayar), kadaluarsa: !!kadaluarsa, pg_url: str(x.pg_url), pg_status: str(x.pg_status), wa_toko: s.wa_toko };
  } });
  function pesananLama(rows) {
    var items = {}, bayar = {}, perlu = rows.some(function (x) { return !str(x.items_json); });
    if (!perlu) return { items: items, bayar: bayar };
    semua('Transaksi_Item').forEach(function (i) { if (String(i.no_nota).indexOf('ORD-') === 0) (items[i.no_nota] = items[i.no_nota] || []).push({ nama: str(i.nama_produk), qty: num(i.qty), satuan: str(i.satuan), subtotal: num(i.subtotal) }); });
    semua('Pembayaran').forEach(function (b) { if (String(b.no_nota).indexOf('ORD-') === 0) bayar[b.no_nota] = (bayar[b.no_nota] || 0) + num(b.nominal); });
    return { items: items, bayar: bayar };
  }
  aksi('pesanan.list', { roles: SEMUA, fn: function (ctx, p) {
    var rows = semua('Pesanan_Online').filter(function (x) { return !p.status || x.status === p.status; }).sort(function (a, b) { return str(a.tanggal) < str(b.tanggal) ? 1 : -1; }).slice(0, 300);
    var lama = pesananLama(rows), s = setelan(), mm = {}, kini = waktu(ctx.now);
    konf('metode_online').forEach(function (m) { mm[m.kode] = m; }); mm.gateway = { nama: str(konf('pg').nama) || 'Payment Gateway', jenis: 'gateway' };
    return rows.map(function (x) {
      var baru = !!str(x.items_json), m = mm[x.metode_bayar] || null;
      return { id: x.id, no_nota: x.no_nota, tanggal: str(x.tanggal), pembeli: str(x.pembeli), no_hp: hp08(x.no_hp), alamat: str(x.alamat), status: x.status, catatan: str(x.catatan), total: num(x.total),
        dibayar: baru ? num(x.dibayar) : (lama.bayar[x.no_nota] || 0), siap: num(x.siap), items: baru ? jsonP(x.items_json, []) : (lama.items[x.no_nota] || []), riwayat: jsonP(x.riwayat, []),
        pengiriman: str(x.pengiriman) || 'ambil', jarak_km: str(x.jarak_km), ongkir: num(x.ongkir), biaya: num(x.biaya_layanan), subtotal: num(x.subtotal), metode_bayar: str(x.metode_bayar),
        metode_nama: m ? str(m.nama) : '', metode_jenis: m ? m.jenis : '', bukti_url: fotoUrl(x.bukti_bayar) ? fotoUrl(x.bukti_bayar).replace('sz=w600', 'sz=w1200') : '', bukti_waktu: str(x.bukti_waktu),
        batas_bayar: str(x.batas_bayar), kadaluarsa: x.status === 'Menunggu Pembayaran' && !!str(x.batas_bayar) && str(x.batas_bayar) < kini, lat: str(x.lat), lng: str(x.lng), pg_status: str(x.pg_status) };
    });
  } });
  var ALUR = { 'Menunggu Pembayaran': ['Dikemas', 'Dibatalkan'], 'Menunggu Verifikasi': ['Dikemas', 'Menunggu Pembayaran', 'Dibatalkan'], 'Menunggu Bayar': ['Dikemas', 'Dibatalkan'],
    'Dikemas': ['Dikirim', 'Selesai', 'Dibatalkan'], 'Dikirim': ['Selesai', 'Dibatalkan'] };
  function metodeDasar(kode) { if (kode === 'gateway') return 'gateway'; var m = konf('metode_online').filter(function (x) { return x.kode === kode; })[0]; return m ? ({ qris: 'qris', transfer: 'transfer', ewallet: 'ewallet', tunai: 'tunai' }[m.jenis] || 'transfer') : 'transfer'; }
  aksi('pesanan.status', { roles: ['OWNER', 'KASIR'], tulis: true, fn: function (ctx, p) {
    var x = satu('Pesanan_Online', p.id); if (!x) throw galat('NOT_FOUND', 'Pesanan tidak ditemukan.');
    var ke = str(p.status), dari = x.status;
    if (!ALUR[dari] || ALUR[dari].indexOf(ke) < 0) throw galat('VALIDATION', 'Status tidak bisa diubah dari ' + dari + ' ke ' + ke + '.');
    var t = satu('Transaksi', x.no_nota), sh = X.shiftAktif(ctx.u), tgl = waktu(ctx.now), patch = { status: ke, diubah: tgl }, baru = !!str(x.items_json), s = setelan();
    var terbayar = 0; if (baru) terbayar = num(x.dibayar); else semua('Pembayaran').forEach(function (b) { if (b.no_nota === x.no_nota) terbayar += num(b.nominal); });
    var kurang = Math.max(0, num(t.total) - terbayar), bayar = (p.pembayaran || []).filter(function (b) { return num(b.nominal) > 0; });
    if (!bayar.length && ke === 'Dikemas' && dari === 'Menunggu Verifikasi' && kurang > 0)                     // verifikasi bukti → pembayaran tercatat otomatis
      bayar = [{ metode: metodeDasar(x.metode_bayar), nominal: kurang, no_referensi: 'Bukti online ' + str(x.metode_bayar).toUpperCase(), link_bukti: str(x.bukti_bayar) }];
    if (dari === 'Menunggu Pembayaran' && ke === 'Dikemas' && !bayar.length && kurang > 0) throw galat('VALIDATION', 'Belum ada bukti bayar. Catat pembayaran yang sudah diterima terlebih dahulu.');
    if (bayar.length) {
      var pb = Hitung.pembayaran(kurang, bayar); if (pb.galat.length) throw galat('VALIDATION', pb.galat.join(' '));
      if (ctx.u.peran === 'KASIR' && !sh && bayar.some(function (b) { return b.metode === 'tunai'; })) throw galat('SHIFT_TUTUP', 'Buka shift dahulu untuk menerima pembayaran tunai.');
      db().insert('Pembayaran', bayar.map(function (b) { return { id: uid('PAY'), no_nota: x.no_nota, tanggal: tgl, metode: b.metode, nominal: b.metode === 'tunai' ? pb.tunai_dipakai : Math.round(num(b.nominal)), no_referensi: str(b.no_referensi), link_bukti_drive: str(b.link_bukti), kasir: ctx.u.id, shift_id: sh && b.metode === 'tunai' ? sh.id : '', jenis: 'penjualan' }; }).filter(function (r) { return r.nominal > 0; }));
      terbayar += pb.terbayar;
    }
    if (ke === 'Dikemas' && !num(x.stok_dipotong)) {
      semua('Transaksi_Item').forEach(function (i) { if (i.no_nota === x.no_nota) { var hh = X.potongStok(ctx, i.kode_produk, num(i.qty) * (num(i.isi) || 1), x.no_nota, i.nama_produk); db().update('Transaksi_Item', i.id, { hpp: hh }); } });
      patch.stok_dipotong = 1;
    }
    if ((ke === 'Selesai' || ke === 'Dikirim') && terbayar + 1e-9 < num(t.total) && metodeDasar(x.metode_bayar) !== 'tunai') throw galat('VALIDATION', 'Pesanan belum lunas. Kurang ' + rp(num(t.total) - terbayar) + '.');
    if (ke === 'Selesai' && terbayar + 1e-9 < num(t.total)) throw galat('VALIDATION', 'Pesanan belum lunas. Kurang ' + rp(num(t.total) - terbayar) + '. Catat pembayaran terlebih dahulu.');
    var catatan = str(p.catatan).slice(0, 200);
    if (ke === 'Dibatalkan') { if (num(x.stok_dipotong)) X.kembalikanStok(ctx, x.no_nota, 'Pesanan dibatalkan'); patch.stok_dipotong = 0; if (terbayar > 0) catatan = (catatan ? catatan + ' · ' : '') + 'Dana ' + rp(terbayar) + ' perlu dikembalikan ke pembeli.'; }
    if (ke === 'Menunggu Pembayaran') { if (!catatan) throw galat('VALIDATION', 'Tulis alasan bukti ditolak agar pembeli bisa memperbaiki.', { catatan: 'Wajib' }); patch.bukti_bayar = ''; patch.batas_bayar = waktu(new Date(ctx.now.getTime() + (num(konf('pesanan_online').batas_jam) || 24) * 36e5)); }
    var riw = jsonP(x.riwayat, []); riw.push({ status: ke === 'Menunggu Pembayaran' ? 'Bukti ditolak' : ke, waktu: tgl, oleh: ctx.u.nama, catatan: catatan }); patch.riwayat = JSON.stringify(riw); patch.dibayar = terbayar;
    db().update('Pesanan_Online', x.id, patch);
    db().update('Transaksi', t.id, { status: ke === 'Selesai' ? 'Lunas' : ke === 'Dibatalkan' ? 'Dibatalkan' : ke === 'Menunggu Pembayaran' || ke === 'Menunggu Verifikasi' ? 'Pesanan' : ke, dibayar: terbayar, kasir: t.kasir || ctx.u.id, nama_kasir: ke === 'Selesai' ? ctx.u.nama : t.nama_kasir, shift_id: t.shift_id || (sh ? sh.id : ''), alasan_batal: ke === 'Dibatalkan' ? catatan : '' });
    var pel = x.id_pelanggan ? satu('Pelanggan', x.id_pelanggan) : null;
    kirimNotif(ctx, 'PESANAN_STATUS', { nama: x.pembeli, hp: x.no_hp, email: pel ? str(pel.email) : '' }, { nota: x.id, status: ke === 'Menunggu Pembayaran' ? 'Bukti bayar ditolak: ' + catatan + '. Silakan unggah ulang' : ke, link: linkApp(s, '#/lacak/' + x.id) }, x.id);
    log(ctx, 'pesanan.status', { id: x.id, dari: dari, ke: ke }); return { id: x.id, status: ke, dibayar: terbayar };
  } });
  aksi('sistem.sapu', { roles: ['SISTEM'], tulis: true, fn: function (ctx) {
    var kini = waktu(ctx.now), n = 0;
    semua('Pesanan_Online').forEach(function (x) {
      if (x.status !== 'Menunggu Pembayaran' || !str(x.batas_bayar) || str(x.batas_bayar) >= kini) return;
      var riw = jsonP(x.riwayat, []); riw.push({ status: 'Dibatalkan', waktu: kini, oleh: 'Sistem', catatan: 'Tidak dibayar sampai batas waktu' });
      db().update('Pesanan_Online', x.id, { status: 'Dibatalkan', riwayat: JSON.stringify(riw), diubah: kini });
      if (satu('Transaksi', x.no_nota)) db().update('Transaksi', x.no_nota, { status: 'Dibatalkan', alasan_batal: 'Kedaluwarsa (tidak dibayar)' });
      n++;
    });
    return { dibatalkan: n };
  } });

  /* ------------------------------------------------------------------
   * 11. PAYMENT GATEWAY (disiapkan; nonaktif bawaan). Server memakai adaptor E().pg
   * ------------------------------------------------------------------ */
  function buatTagihanPg(ctx, no) {
    var x = satu('Pesanan_Online', no), pg = konf('pg');
    if (!x || !E().pg || !num(pg.aktif)) return { pg_galat: 'Payment gateway belum aktif.' };
    try {
      var hasil = E().pg.buat({ id: x.id, total: num(x.total), nama: str(x.pembeli), hp: hp08(x.no_hp), items: jsonP(x.items_json, []), ongkir: num(x.ongkir), biaya: num(x.biaya_layanan), kembali: linkApp(setelan(), '#/lacak/' + x.id) }, pg);
      E().lock(function () { db().update('Pesanan_Online', x.id, { pg_ref: str(hasil.ref), pg_url: str(hasil.url), pg_status: 'PENDING' }); });
      return { pg_url: str(hasil.url), pg_ref: str(hasil.ref) };
    } catch (e) { return { pg_galat: 'Halaman pembayaran belum bisa dibuat: ' + (e.message || e) }; }
  }
  /* Dipanggil webhook & tombol "Cek pembayaran": status SELALU dicek ulang ke API penyedia (isi webhook tidak dipercaya) */
  function terapkanStatusPg(ctx, no) {
    var x = satu('Pesanan_Online', no); if (!x || !str(x.pg_ref) || !E().pg) return x ? x.status : '';
    var info = E().pg.cek(str(x.pg_ref), konf('pg'));
    return E().lock(function () {
      var y = satu('Pesanan_Online', no); if (!y) return '';
      if (info.status === 'PAID' && y.status === 'Menunggu Pembayaran') {
        if (Math.round(num(info.jumlah)) && Math.round(num(info.jumlah)) < Math.round(num(y.total))) { db().update('Pesanan_Online', no, { pg_status: 'KURANG' }); return y.status; }
        var tgl = waktu(E().now()), riw = jsonP(y.riwayat, []); riw.push({ status: 'Dibayar via payment gateway', waktu: tgl, oleh: 'Sistem', catatan: str(info.kanal) });
        db().insert('Pembayaran', [{ id: uid('PAY'), no_nota: y.no_nota, tanggal: tgl, metode: 'gateway', nominal: num(y.total), no_referensi: str(y.pg_ref) + (info.kanal ? ' ' + info.kanal : ''), link_bukti_drive: '', kasir: '', shift_id: '', jenis: 'penjualan' }]);
        db().update('Pesanan_Online', no, { status: 'Menunggu Verifikasi', pg_status: 'PAID', dibayar: num(y.total), bukti_waktu: tgl, riwayat: JSON.stringify(riw), diubah: tgl });
        db().update('Transaksi', y.no_nota, { dibayar: num(y.total) });
        kirimNotif(ctx, 'PESANAN_BARU', penerimaOwner(), { nota: y.id, nama: y.pembeli, hp: y.no_hp, total: rp(y.total), items: 'Lunas via payment gateway — siap dikemas.' }, y.id);
        kirimNotif(ctx, 'PEMBAYARAN_DITERIMA', { nama: y.pembeli, hp: y.no_hp }, { nota: y.id, total: rp(y.total), link: linkApp(setelan(), '#/lacak/' + y.id) }, y.id);
        return 'Menunggu Verifikasi';
      }
      if (info.status && info.status !== str(y.pg_status) && info.status !== 'PAID') db().update('Pesanan_Online', no, { pg_status: info.status });
      return y.status;
    });
  }
  CC.pgWebhook = function (ref) {                                       // dipanggil Gateway.gs (doPost ?pg=1)
    var x = semua('Pesanan_Online').filter(function (y) { return str(y.pg_ref) === str(ref) || y.id === str(ref); })[0];
    if (!x) return { ok: false, pesan: 'ref tidak dikenal' };
    return { ok: true, status: terapkanStatusPg({ u: null, now: E().now() }, x.id) };
  };
  aksi('publik.pg', { publik: true, fn: function (ctx, p) {
    var x = satu('Pesanan_Online', str(p.no).toUpperCase());
    if (!x || hp08(x.no_hp) !== hp08(p.no_hp)) throw galat('NOT_FOUND', 'Pesanan tidak ditemukan.');
    if (x.metode_bayar !== 'gateway') throw galat('VALIDATION', 'Pesanan ini tidak memakai payment gateway.');
    if (x.status === 'Menunggu Pembayaran' && !str(x.pg_url)) { var b = buatTagihanPg(ctx, x.id); if (b.pg_galat) throw galat('PG', b.pg_galat); return { status: x.status, pg_url: b.pg_url }; }
    var st = terapkanStatusPg(ctx, x.id), y = satu('Pesanan_Online', x.id);
    return { status: st, pg_url: str(y.pg_url), pg_status: str(y.pg_status) };
  } });
  aksi('pg.info', { roles: ['OWNER'], fn: function () {
    var pg = konf('pg'), k = E().prop('PG_SERVER_KEY');
    return { cfg: pg, server_key: { ada: !!k, samaran: k ? k.slice(0, 4) + '••••••' + k.slice(-3) : '' }, tersedia: !!E().pg, penyedia: ['midtrans', 'xendit'], webhook: E().urlWebhook ? E().urlWebhook() : '' };
  } });
  aksi('pg.atur', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    var pg = konf('pg'), v = p.cfg || {};
    pg.aktif = num(v.aktif) ? 1 : 0; pg.penyedia = ['midtrans', 'xendit'].indexOf(v.penyedia) >= 0 ? v.penyedia : 'midtrans'; pg.mode = v.mode === 'produksi' ? 'produksi' : 'sandbox';
    pg.nama = str(v.nama).slice(0, 40) || DEF.pg.nama; pg.biaya = Math.max(0, Math.round(num(v.biaya))); pg.client_key = str(v.client_key).slice(0, 120);
    var sk = str(p.server_key);
    if (sk === '__HAPUS__') E().delProp('PG_SERVER_KEY'); else if (sk) { if (sk.length > 200 || /\s/.test(sk)) throw galat('VALIDATION', 'Server key tidak valid.'); E().setProp('PG_SERVER_KEY', sk); }
    if (pg.aktif && !E().prop('PG_SERVER_KEY')) throw galat('VALIDATION', 'Isi server key/secret key penyedia sebelum mengaktifkan payment gateway.', { server_key: 'Wajib' });
    var biayaLain = konf('metode_online').filter(function (m) { return num(m.aktif); }).map(function (m) { return num(m.biaya); });
    if (pg.aktif && pg.biaya && biayaLain.indexOf(pg.biaya) >= 0) throw galat('VALIDATION', 'Biaya penanganan gateway sama dengan metode lain. Buat berbeda.');
    simpanSetelan(ctx, 'pg', pg); log(ctx, 'pg.atur', { aktif: pg.aktif, penyedia: pg.penyedia, mode: pg.mode, kunci: sk ? 'diubah' : 'tetap' });
    return { cfg: pg };
  } });
  aksi('pg.uji', { roles: ['OWNER'], fn: function () {
    if (!E().pg) throw galat('VALIDATION', 'Adaptor payment gateway tidak tersedia di mode ini.');
    return E().pg.uji(konf('pg'));
  } });

  /* ------------------------------------------------------------------
   * 12. RETUR PELANGGAN OFFLINE
   * ------------------------------------------------------------------ */
  function dataRetur(no) {
    var t = satu('Transaksi', no); if (!t) throw galat('NOT_FOUND', 'Nota ' + no + ' tidak ditemukan.');
    var batal = {}; semua('Retur').forEach(function (r) { if (r.status === 'Batal') batal[r.id] = 1; });
    var sudah = {}; semua('Retur_Item').forEach(function (r) { if (r.no_nota === no && !batal[r.id_retur]) sudah[r.id_item] = (sudah[r.id_item] || 0) + num(r.qty); });
    var items = semua('Transaksi_Item').filter(function (i) { return i.no_nota === no; }), jumlah = 0;
    items.forEach(function (i) { jumlah += num(i.subtotal); });
    var barang = num(t.total) - num(t.ongkir) - num(t.biaya_layanan), faktor = jumlah > 0 ? barang / jumlah : 1;
    return { t: t, faktor: faktor, items: items.map(function (i) { var q = num(i.qty); return { id_item: i.id, kode_produk: i.kode_produk, nama: str(i.nama_produk), satuan: str(i.satuan), isi: num(i.isi) || 1, qty: q, sudah: sudah[i.id] || 0, sisa: Math.round((q - (sudah[i.id] || 0)) * 1000) / 1000, harga_bersih: q ? Math.round(num(i.subtotal) / q * faktor) : 0, hpp_satuan: q ? num(i.hpp) / q : 0 }; }) };
  }
  aksi('retur.cek', { roles: ['OWNER', 'KASIR'], fn: function (ctx, p) {
    var c = konf('retur'); if (!num(c.aktif)) throw galat('VALIDATION', 'Fitur retur dimatikan admin.');
    var no = str(p.no_nota).toUpperCase(), d = dataRetur(no), t = d.t;
    if (t.tipe === 'online') throw galat('VALIDATION', 'Retur di menu ini khusus nota kasir (pelanggan offline). Pesanan online dibatalkan dari menu Pesanan.');
    if (t.status === 'Batal' || t.status === 'Dibatalkan') throw galat('VALIDATION', 'Nota sudah dibatalkan.');
    var umur = X.selisihHari(hari(ctx.now), str(t.tanggal).slice(0, 10)), lewat = umur > num(c.maks_hari);
    var piu = semua('Piutang').filter(function (x) { return x.no_nota === no && (x.status === 'Belum Lunas' || x.status === 'Sebagian'); })[0];
    var riwayat = semua('Retur').filter(function (r) { return r.no_nota === no; }).map(function (r) { return { id: r.id, tanggal: str(r.tanggal), total: num(r.total), status: r.status, kasir: str(r.nama_kasir) }; });
    return { no_nota: no, tanggal: str(t.tanggal), pelanggan: str(t.nama_pelanggan), kasir: str(t.nama_kasir), total: num(t.total), status: t.status, items: d.items, piutang_sisa: piu ? num(piu.sisa) : 0,
      umur_hari: umur, maks_hari: num(c.maks_hari), lewat_batas: lewat, butuh_pin: lewat || (ctx.u.peran === 'KASIR' && !!num(c.butuh_pin)), riwayat: riwayat };
  } });
  function kembalikanKeBatch(ctx, no, kodeProduk, qtyDasar, hppSatuanDasar, idRetur) {
    var keluar = semua('Mutasi_Stok').filter(function (m) { return m.ref === no && m.kode_produk === kodeProduk && m.jenis === 'keluar' && str(m.kode_batch); }).reverse();
    var pernah = {}; semua('Mutasi_Stok').forEach(function (m) { if (m.jenis === 'retur' && m.kode_produk === kodeProduk && str(m.catatan).indexOf(no) >= 0) pernah[m.kode_batch] = (pernah[m.kode_batch] || 0) + num(m.jumlah); });
    var sisa = qtyDasar, mut = [];
    keluar.forEach(function (m) {
      if (sisa <= 1e-9) return; var b = satu('Batch_Stok', m.kode_batch); if (!b) return;
      var bisa = Math.abs(num(m.jumlah)) - (pernah[m.kode_batch] || 0); if (bisa <= 1e-9) return;
      var q = Math.min(bisa, sisa); pernah[m.kode_batch] = (pernah[m.kode_batch] || 0) + q; sisa -= q;
      db().update('Batch_Stok', b.id, { jumlah_sisa: Math.round((num(b.jumlah_sisa) + q) * 1000) / 1000 });
      mut.push({ id: uid('MUT'), tanggal: waktu(ctx.now), kode_produk: kodeProduk, kode_batch: b.id, jenis: 'retur', jumlah: Math.round(q * 1000) / 1000, ref: idRetur, catatan: 'Retur nota ' + no, user: ctx.u.nama });
    });
    if (sisa > 1e-9) {                                                   // batch asal tidak ditemukan: buat batch retur baru
      var bid = uid('BAT'); db().insert('Batch_Stok', [{ id: bid, kode_batch: idRetur, kode_produk: kodeProduk, tgl_masuk: waktu(ctx.now), tgl_kedaluwarsa: '', jumlah_awal: Math.round(sisa * 1000) / 1000, jumlah_sisa: Math.round(sisa * 1000) / 1000, harga_beli: Math.round(hppSatuanDasar), supplier: 'Retur pelanggan', user: ctx.u.nama }]);
      mut.push({ id: uid('MUT'), tanggal: waktu(ctx.now), kode_produk: kodeProduk, kode_batch: bid, jenis: 'retur', jumlah: Math.round(sisa * 1000) / 1000, ref: idRetur, catatan: 'Retur nota ' + no, user: ctx.u.nama });
    }
    if (mut.length) db().insert('Mutasi_Stok', mut);
  }
  aksi('retur.simpan', { roles: ['OWNER', 'KASIR'], tulis: true, fn: function (ctx, p) {
    var c = konf('retur'); if (!num(c.aktif)) throw galat('VALIDATION', 'Fitur retur dimatikan admin.');
    var no = str(p.no_nota).toUpperCase(), d = dataRetur(no), t = d.t;
    if (t.tipe === 'online' || t.status === 'Batal' || t.status === 'Dibatalkan') throw galat('VALIDATION', 'Nota ini tidak bisa diretur.');
    if (!str(p.alasan)) throw galat('VALIDATION', 'Tulis alasan retur.', { alasan: 'Wajib' });
    var peta = {}; d.items.forEach(function (i) { peta[i.id_item] = i; });
    var pilih = (p.items || []).filter(function (x) { return num(x.qty) > 0; });
    if (!pilih.length) throw galat('VALIDATION', 'Pilih barang dan jumlah yang diretur.');
    var umur = X.selisihHari(hari(ctx.now), str(t.tanggal).slice(0, 10)), lewat = umur > num(c.maks_hari), otor = null;
    if (lewat || (ctx.u.peran === 'KASIR' && num(c.butuh_pin))) {
      otor = X.cekPinOwner(p.pin_owner);
      if (!otor) throw galat('BUTUH_OTORISASI', lewat ? 'Nota berumur ' + umur + ' hari, melewati batas retur ' + num(c.maks_hari) + ' hari. Masukkan PIN Owner.' : 'Retur oleh kasir perlu persetujuan PIN Owner.');
    }
    var total = 0, rows = [], id = 'RTR-' + E().fmt(ctx.now, 'yyyy') + '-' + pad(X.nomorBaru('RTR', E().fmt(ctx.now, 'yyyy')), 4);
    pilih.forEach(function (x) {
      var it = peta[x.id_item]; if (!it) throw galat('VALIDATION', 'Barang tidak ada di nota.');
      var q = Math.round(num(x.qty) * 1000) / 1000; if (q > it.sisa + 1e-9) throw galat('VALIDATION', it.nama + ': maksimal ' + it.sisa + ' ' + it.satuan + ' bisa diretur.');
      var sub = Math.round(it.harga_bersih * q), kondisi = x.kondisi === 'rusak' ? 'rusak' : 'layak'; total += sub;
      rows.push({ id: uid('RTI'), id_retur: id, no_nota: no, id_item: it.id_item, kode_produk: it.kode_produk, nama_produk: it.nama, satuan: it.satuan, isi: it.isi, qty: q, harga: it.harga_bersih, subtotal: sub, kondisi: kondisi, hpp: Math.round(it.hpp_satuan * q) });
    });
    var piu = semua('Piutang').filter(function (x) { return x.no_nota === no && (x.status === 'Belum Lunas' || x.status === 'Sebagian'); })[0];
    var potong = piu ? Math.min(num(piu.sisa), total) : 0, kas = total - potong;
    var metode = ['tunai', 'qris', 'transfer', 'ewallet', 'tukar'].indexOf(p.metode_refund) >= 0 ? p.metode_refund : 'tunai';
    var sh = X.shiftAktif(ctx.u);
    if (kas > 0 && metode === 'tunai' && ctx.u.peran === 'KASIR' && !sh) throw galat('SHIFT_TUTUP', 'Buka shift dahulu untuk mengembalikan uang tunai.');
    if (piu && potong > 0) { var sisaP = Math.round(num(piu.sisa) - potong); db().update('Piutang', piu.id, { sisa: sisaP, status: sisaP <= 0 ? 'Lunas' : piu.status, catatan: (str(piu.catatan) ? str(piu.catatan) + ' · ' : '') + 'Retur ' + id + ' -' + rp(potong) }); }
    rows.forEach(function (r) {
      var qd = r.qty * r.isi;
      if (r.kondisi === 'layak') kembalikanKeBatch(ctx, no, r.kode_produk, qd, qd ? r.hpp / qd : 0, id);
      else db().insert('Mutasi_Stok', [{ id: uid('MUT'), tanggal: waktu(ctx.now), kode_produk: r.kode_produk, kode_batch: '', jenis: 'retur_rusak', jumlah: 0, ref: id, catatan: 'Retur rusak ' + r.qty + ' ' + r.satuan + ' (nota ' + no + '), tidak masuk stok', user: ctx.u.nama }]);
    });
    db().insert('Retur', [{ id: id, no_nota: no, tanggal: waktu(ctx.now), kasir: ctx.u.id, nama_kasir: ctx.u.nama, id_pelanggan: str(t.id_pelanggan), nama_pelanggan: str(t.nama_pelanggan), total: total, potong_piutang: potong, refund_kas: kas,
      metode_refund: metode, alasan: str(p.alasan).slice(0, 200), catatan: str(p.catatan).slice(0, 200), status: 'Selesai', shift_id: sh ? sh.id : '', otorisasi: otor ? otor.nama : '' }]);
    db().insert('Retur_Item', rows);
    db().update('Transaksi', t.id, { total_retur: num(t.total_retur) + total });
    var pel = t.id_pelanggan ? satu('Pelanggan', t.id_pelanggan) : null;
    if (pel && pel.no_hp) kirimNotif(ctx, 'RETUR_DICATAT', { nama: pel.nama, hp: pel.no_hp, email: str(pel.email) }, { nota: no, total: rp(total), metode: potong ? 'potong piutang ' + rp(potong) + (kas ? ' + ' + X.LABEL_METODE[metode] : '') : (X.LABEL_METODE[metode] || 'Tukar barang') }, id);
    log(ctx, 'retur.simpan', { id: id, nota: no, total: total, potong: potong, kas: kas, otorisasi: otor ? otor.nama : '' });
    return { id: id, no_nota: no, tanggal: waktu(ctx.now), kasir: ctx.u.nama, pelanggan: str(t.nama_pelanggan), total: total, potong_piutang: potong, refund_kas: kas, metode_refund: metode, alasan: str(p.alasan),
      items: rows.map(function (r) { return { nama: r.nama_produk, qty: r.qty, satuan: r.satuan, subtotal: r.subtotal, kondisi: r.kondisi }; }) };
  } });
  aksi('retur.list', { roles: ['OWNER', 'KASIR'], fn: function (ctx, p) {
    var dari = str(p.dari) || tambahHari(hari(), -30), sampai = str(p.sampai) || hari(), items = {};
    semua('Retur_Item').forEach(function (r) { (items[r.id_retur] = items[r.id_retur] || []).push({ nama: str(r.nama_produk), qty: num(r.qty), satuan: str(r.satuan), subtotal: num(r.subtotal), kondisi: r.kondisi }); });
    return semua('Retur').filter(function (r) { var d = str(r.tanggal).slice(0, 10); return d >= dari && d <= sampai && (ctx.u.peran !== 'KASIR' || r.kasir === ctx.u.id); })
      .sort(function (a, b) { return str(a.tanggal) < str(b.tanggal) ? 1 : -1; }).slice(0, 300)
      .map(function (r) { return { id: r.id, no_nota: r.no_nota, tanggal: str(r.tanggal), kasir: str(r.nama_kasir), pelanggan: str(r.nama_pelanggan), total: num(r.total), potong_piutang: num(r.potong_piutang), refund_kas: num(r.refund_kas), metode_refund: r.metode_refund, alasan: str(r.alasan), status: r.status, items: items[r.id] || [] }; });
  } });
  var lapAsli = A['laporan.dashboard'].fn;
  A['laporan.dashboard'].fn = function (ctx, p) {
    var r = lapAsli(ctx, p), dari = r.periode.dari, sampai = r.periode.sampai, owner = ctx.u.peran === 'OWNER', tot = 0, n = 0, hppR = 0, idSah = {};
    semua('Retur').forEach(function (x) { var d = str(x.tanggal).slice(0, 10); if (x.status !== 'Batal' && d >= dari && d <= sampai && (owner || x.kasir === ctx.u.id)) { tot += num(x.total); n++; idSah[x.id] = 1; } });
    semua('Retur_Item').forEach(function (x) { if (idSah[x.id_retur] && x.kondisi === 'layak') hppR += num(x.hpp); });
    r.retur = { total: tot, jumlah: n, omzet_bersih: r.ringkasan.omzet - tot };
    if (r.laba) { r.laba.retur = tot; r.laba.hpp_retur = hppR; r.laba.laba_bersih_retur = r.laba.laba_kotor - tot + hppR; }
    return r;
  };

  /* ------------------------------------------------------------------
   * 13. STUDIO ONBOARDING & PENGATURAN JSON (Owner)
   * ------------------------------------------------------------------ */
  var KUNCI_PLUS = ['onboarding', 'panduan_pelanggan', 'metode_online', 'ongkir', 'akun_pelanggan', 'pesanan_online', 'cs', 'retur', 'label'];
  function warna(v, d) { v = str(v); return /^#[0-9a-fA-F]{6}$/.test(v) ? v : d; }
  function teks(v, n) { return str(v).replace(/[<>]/g, '').slice(0, n || 120); }
  function bersihkan(k, v) {
    if (k === 'onboarding') {
      var o = konf('onboarding'), s = v || {};
      ['tagline', 'kaki', 'judul_bagian', 'sub_bagian'].forEach(function (x) { if (s[x] !== undefined) o[x] = teks(s[x], 120); });
      o.durasi = Math.min(20, Math.max(2, num(s.durasi) || o.durasi)); o.rasio = ['21:9', '2:1', '16:9', '4:3', '1:1'].indexOf(s.rasio) >= 0 ? s.rasio : o.rasio;
      o.ukuran_gambar = s.ukuran_gambar === 'pas' ? 'pas' : 'penuh'; o.bingkai = ['gelombang', 'bulat', 'kartu', 'penuh', 'kapsul', 'polaroid'].indexOf(s.bingkai) >= 0 ? s.bingkai : o.bingkai;
      o.otomatis = num(s.otomatis) ? 1 : 0; o.warna_tombol = warna(s.warna_tombol, o.warna_tombol);
      var l = s.latar || {}; o.latar = { jenis: ['warna', 'gradien', 'gambar'].indexOf(l.jenis) >= 0 ? l.jenis : 'warna', warna: warna(l.warna, '#FFFFFF'), warna2: warna(l.warna2, '#E9F6E4'), gambar: teks(l.gambar, 200) };
      o.slides = (s.slides || o.slides).slice(0, 8).map(function (x, i) {
        return { id: teks(x.id, 12) || 's' + (i + 1), aktif: num(x.aktif) ? 1 : 0, jenis: ['ilustrasi', 'gambar', 'produk'].indexOf(x.jenis) >= 0 ? x.jenis : 'ilustrasi', ilustrasi: ['sawah', 'pupuk', 'benih', 'semprot'].indexOf(x.ilustrasi) >= 0 ? x.ilustrasi : 'sawah',
          gambar: teks(x.gambar, 200), produk: teks(x.produk, 30), judul_kecil: teks(x.judul_kecil, 60), judul_besar: teks(x.judul_besar, 40), sub: teks(x.sub, 140), tombol: teks(x.tombol, 30),
          tautan: ['katalog', 'daftar', 'masuk', 'produk', 'lacak'].indexOf(x.tautan) >= 0 ? x.tautan : 'katalog', teks: x.teks === 'terang' ? 'terang' : 'gelap' };
      });
      var pr = s.promo || {}; o.promo = { aktif: num(pr.aktif) ? 1 : 0, judul: teks(pr.judul, 60) || DEF.onboarding.promo.judul, sumber: pr.sumber === 'pilih' ? 'pilih' : 'otomatis', produk: (pr.produk || []).slice(0, 20).map(function (x) { return teks(x, 30); }), label: {} };
      Object.keys(pr.label || {}).slice(0, 40).forEach(function (id) { var t = teks(pr.label[id], 14); if (t) o.promo.label[teks(id, 30)] = t; });
      var kt = s.kartu || {}; o.kartu = { login: num(kt.login) ? 1 : 0, daftar: num(kt.daftar) ? 1 : 0, tamu: num(kt.tamu) ? 1 : 0 };
      return o;
    }
    if (k === 'panduan_pelanggan') {
      var g = v || {}; return { aktif: num(g.aktif) ? 1 : 0, otomatis: num(g.otomatis) ? 1 : 0, judul: teks(g.judul, 40) || 'Panduan Belanja',
        langkah: (g.langkah || []).slice(0, 10).filter(function (x) { return str(x.judul); }).map(function (x) { return { ikon: teks(x.ikon, 20) || 'info', judul: teks(x.judul, 50), isi: teks(x.isi, 300) }; }) };
    }
    if (k === 'metode_online') {
      var kode = {}, biaya = {};
      var l2 = (v || []).slice(0, 12).map(function (m) {
        var kd = str(m.kode).toLowerCase(); if (!/^[a-z0-9_]{2,20}$/.test(kd) || kd === 'gateway') throw galat('VALIDATION', 'Kode metode 2–20 huruf kecil/angka (contoh: dana).');
        if (kode[kd]) throw galat('VALIDATION', 'Kode metode ' + kd + ' ganda.'); kode[kd] = 1;
        var o2 = { kode: kd, nama: teks(m.nama, 40) || kd, jenis: ['tunai', 'qris', 'transfer', 'ewallet'].indexOf(m.jenis) >= 0 ? m.jenis : 'transfer', biaya: Math.max(0, Math.min(1e6, Math.round(num(m.biaya)))),
          aktif: num(m.aktif) ? 1 : 0, bukti: m.jenis === 'tunai' ? 0 : 1, akun: teks(m.akun, 60), atas_nama: teks(m.atas_nama, 60), logo: teks(m.logo, 200), petunjuk: teks(m.petunjuk, 300) };
        if (o2.aktif) { if (biaya[o2.biaya] !== undefined) throw galat('VALIDATION', 'Biaya penanganan ' + rp(o2.biaya) + ' dipakai ' + biaya[o2.biaya] + ' dan ' + o2.nama + '. Buat akhiran nominal yang berbeda agar platform bisa dikenali.'); biaya[o2.biaya] = o2.nama; }
        return o2;
      });
      if (!l2.some(function (m) { return m.aktif; })) throw galat('VALIDATION', 'Aktifkan minimal satu metode pembayaran.');
      return l2;
    }
    if (k === 'ongkir') {
      var g2 = v || {}, lok = koordinat({ lat: g2.lat, lng: g2.lng });
      return { aktif: num(g2.aktif) ? 1 : 0, ambil: num(g2.ambil) ? 1 : 0, lat: lok ? String(lok.lat) : '', lng: lok ? String(lok.lng) : '', mode: g2.mode === 'lurus' ? 'lurus' : 'jalan', faktor: Math.min(2, Math.max(1, num(g2.faktor) || 1.3)),
        dasar: Math.max(0, Math.round(num(g2.dasar))), km_dasar: Math.max(0, num(g2.km_dasar)), per_km: Math.max(0, Math.round(num(g2.per_km))), maks_km: Math.max(0, num(g2.maks_km)), gratis_min: Math.max(0, Math.round(num(g2.gratis_min))),
        bulat: [0, 100, 500, 1000].indexOf(num(g2.bulat)) >= 0 ? num(g2.bulat) : 500, catatan: teks(g2.catatan, 160) };
    }
    if (k === 'akun_pelanggan') return { aktif: num((v || {}).aktif) ? 1 : 0, persetujuan: num((v || {}).persetujuan) ? 1 : 0 };
    if (k === 'pesanan_online') return { batas_jam: Math.min(168, Math.max(1, num((v || {}).batas_jam) || 24)) };
    if (k === 'cs') { var c = v || {}; return { aktif: num(c.aktif) ? 1 : 0, nama: teks(c.nama, 30) || 'Asisten Tani', salam: teks(c.salam, 200), gaya: teks(c.gaya, 120), maks_harian: Math.min(5000, Math.max(10, num(c.maks_harian) || 400)), saran: teks(c.saran, 300) }; }
    if (k === 'retur') { var r2 = v || {}; return { aktif: num(r2.aktif) ? 1 : 0, maks_hari: Math.min(365, Math.max(0, Math.round(num(r2.maks_hari)))), butuh_pin: num(r2.butuh_pin) ? 1 : 0 }; }
    if (k === 'label') { var b2 = v || {}, o3 = {}; Object.keys(DEF.label).forEach(function (x) { o3[x] = x === 'ukuran' ? (/^\d{2,3}x\d{2,3}$/.test(str(b2.ukuran)) || ['A4-3x8', 'A4-4x10', 'A4-5x13'].indexOf(str(b2.ukuran)) >= 0 ? str(b2.ukuran) : '40x30') : x === 'kolom' ? Math.min(3, Math.max(1, num(b2.kolom) || 1)) : (num(b2[x]) ? 1 : 0); }); return o3; }
    throw galat('VALIDATION', 'Kunci pengaturan tidak dikenal.');
  }
  aksi('plus.get', { roles: ['OWNER'], fn: function () {
    var o = {}; KUNCI_PLUS.forEach(function (k) { o[k] = konf(k); });
    o.metode_online.forEach(function (m) { m.logo_url = fotoUrl(m.logo); });
    o.onboarding.slides.forEach(function (x) { x.gambar_url = fotoUrl(x.gambar); }); o.onboarding.latar.gambar_url = fotoUrl(o.onboarding.latar.gambar);
    var s = setelan(); o.jam_buka = s.jam_buka; o.kebijakan_retur = s.kebijakan_retur; o.qris_url = s.qris_url;
    return o;
  } });
  aksi('plus.simpan', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    var k = str(p.kunci); if (KUNCI_PLUS.indexOf(k) < 0) throw galat('VALIDATION', 'Kunci pengaturan tidak dikenal.');
    var v = bersihkan(k, p.nilai); simpanSetelan(ctx, k, v); log(ctx, 'plus.simpan', { kunci: k }); return { kunci: k, nilai: v };
  } });
  aksi('plus.gambar', { roles: ['OWNER'], tulis: true,
    sebelum: function (ctx, p) { delete p._f; if (!/^data:image\//.test(String(p.data || ''))) throw galat('VALIDATION', 'Berkas harus gambar (PNG/JPG/WEBP).'); p._f = E().simpanBerkas(p.jenis === 'metode' ? 'LOGO' : 'SLIDE', p.data, (p.jenis || 'gambar') + '-' + str(p.nama).replace(/[^\w-]/g, '').slice(0, 20)); delete p.data; },
    fn: function (ctx, p) { log(ctx, 'plus.gambar', { jenis: p.jenis }); return { id: p._f.id, url: fotoUrl(p._f.id) }; } });

  /* ------------------------------------------------------------------
   * 14. CS BERBASIS AI (pengetahuan otomatis dari data aplikasi + input manual Owner)
   * ------------------------------------------------------------------ */
  /* Harga setelah promo otomatis per satuan (0 bila tidak ada promo) — dipakai CS AI & jawaban cadangan */
  function hargaPromo(x, u, pm, dk, hr) {
    try { var b = Hitung.keranjang([{ kode_produk: x.id, satuan: u.nama_satuan, qty: 1 }], pm, dk, { tanggal: hr }).baris[0]; return b && b.diskon_auto && b.subtotal < num(u.harga_eceran) ? b.subtotal : 0; } catch (e) { return 0; }
  }
  function teksHarga(x, u, pm, dk, hr) { var hp = hargaPromo(x, u, pm, dk, hr); return u.nama_satuan + ' ' + (hp ? rp(hp) + ' (promo, normal ' + rp(u.harga_eceran) + ')' : rp(u.harga_eceran)); }
  function pengetahuanOtomatis() {
    var hit = E().cacheGet('cs_auto'); if (hit) return hit;
    var s = setelan(), og = konf('ongkir'), mo = metodeAktif(s), pd = konf('panduan_pelanggan'), ak = konf('akun_pelanggan'), hr = hari(), bag = [];
    bag.push('# TOKO\nNama: ' + s.nama_toko + (s.cabang ? ' (' + s.cabang + ')' : '') + '\nAlamat: ' + s.alamat + '\nTelepon: ' + s.telp + ' · WhatsApp: ' + s.wa_toko + '\nJam buka: ' + str(s.jam_buka) + '\nDeskripsi: ' + s.kop_nota);
    var dk = semua('Diskon').filter(function (d) { return num(d.otomatis) && Hitung.diskonBerlaku(d, hr); });
    bag.push('# PROMO AKTIF\n' + (dk.length ? dk.map(function (d) { return '- ' + d.nama + ': ' + (d.jenis === 'persen' ? num(d.nilai) + '%' : rp(d.nilai)) + (d.berlaku_untuk === 'nota' ? ' (min. belanja ' + rp(d.min_belanja) + ')' : '') + (d.tgl_akhir ? ' s.d. ' + d.tgl_akhir : ''); }).join('\n') : '- Tidak ada promo saat ini.'));
    var pl = X.produkLengkap().slice(0, 160), pmA = X.petaProdukHitung(), dkA = semua('Diskon');
    bag.push('# PRODUK (harga eceran, sudah termasuk promo otomatis bila ada; stok: tersedia/terbatas/habis)\n' + pl.map(function (x) {
      return '- ' + x.nama + ' [' + x.kategori + (x.merek ? ', ' + x.merek : '') + ']: ' + x.satuan.map(function (u) { return teksHarga(x, u, pmA, dkA, hr) + (u.harga_grosir > 0 ? ' (grosir ' + rp(u.harga_grosir) + ' min ' + u.min_qty_grosir + ')' : ''); }).join('; ') +
        ' · stok ' + (x.stok <= 0 ? 'habis' : x.status_stok === 'Menipis' ? 'terbatas' : 'tersedia') + (x.deskripsi ? ' · ' + x.deskripsi.slice(0, 120) : '');
    }).join('\n'));
    bag.push('# CARA BAYAR PESANAN ONLINE (biaya penanganan unik per platform ditambahkan ke total)\n' + mo.map(function (m) { return '- ' + m.nama + ': biaya penanganan ' + rp(m.biaya) + (m.akun ? ' · ' + m.akun + (m.atas_nama ? ' a.n. ' + m.atas_nama : '') : '') + (m.bukti ? ' · wajib unggah bukti bayar' : '') + '. ' + m.petunjuk; }).join('\n') +
      '\nPesanan tidak diproses sebelum bukti bayar diunggah. Batas waktu bayar ' + (num(konf('pesanan_online').batas_jam) || 24) + ' jam.');
    bag.push('# PENGIRIMAN\n' + (num(og.aktif) ? 'Bisa diantar. Ongkir = ' + rp(og.dasar) + ' untuk ' + num(og.km_dasar) + ' km pertama, lalu ' + rp(og.per_km) + '/km' + (num(og.maks_km) ? ', jangkauan maks. ' + num(og.maks_km) + ' km' : '') + (num(og.gratis_min) ? ', gratis ongkir belanja ≥ ' + rp(og.gratis_min) : '') + '. Ongkir pasti muncul saat checkout setelah lokasi dibagikan. ' + str(og.catatan) : 'Saat ini tidak melayani antar.') + (num(og.ambil) ? '\nBisa ambil sendiri di toko.' : ''));
    bag.push('# PANDUAN BELANJA ONLINE\n' + (pd.langkah || []).map(function (l, i) { return (i + 1) + '. ' + l.judul + ': ' + l.isi; }).join('\n'));
    bag.push('# AKUN PELANGGAN\n' + (num(ak.aktif) ? 'Daftar lewat tombol "Daftar Pelanggan" di halaman depan dengan nama, nomor HP/WA, dan kata sandi.' + (num(ak.persetujuan) ? ' Akun aktif setelah disetujui admin; pemberitahuan dikirim lewat WhatsApp/email.' : '') : 'Pendaftaran akun sedang ditutup; belanja bisa tanpa login.') +
      '\nLacak pesanan: menu Lacak Pesanan dengan nomor pesanan (ORD-…) dan nomor HP.');
    bag.push('# RETUR\n' + str(s.kebijakan_retur));
    var teksAll = bag.join('\n\n').slice(0, 14000);
    try { E().cachePut('cs_auto', teksAll, 600); } catch (e) { }
    return teksAll;
  }
  function pengetahuanManual() { return semua('CS_Pengetahuan').filter(function (k) { return num(k.aktif); }).sort(function (a, b) { return num(a.urut) - num(b.urut); }).slice(0, 80); }
  function kata(s) { return str(s).toLowerCase().replace(/[^a-z0-9\u00C0-\u024F ]+/g, ' ').split(/\s+/).filter(function (w) { return w.length > 2 && ['yang', 'dan', 'atau', 'untuk', 'apa', 'ada', 'bisa', 'saya', 'mau', 'berapa', 'kak', 'min', 'gan', 'dong', 'nya', 'ini', 'itu', 'dengan', 'kalau', 'bagaimana', 'gimana'].indexOf(w) < 0; }); }
  function jawabCadangan(q, s) {
    var kq = kata(q), skor = function (t) { var w = kata(t), n = 0; kq.forEach(function (k) { if (w.indexOf(k) >= 0) n += 2; else if (w.some(function (x) { return x.indexOf(k) === 0 || k.indexOf(x) === 0; })) n += 1; }); return n; };
    var terbaik = null, nilai = 0;
    pengetahuanManual().forEach(function (k) { var n = skor(k.judul + ' ' + k.kata_kunci) * 2 + skor(k.isi); if (n > nilai) { nilai = n; terbaik = k.isi; } });
    var pl = X.produkLengkap(), cocok = pl.map(function (x) { return { x: x, n: skor(x.nama + ' ' + x.kategori + ' ' + x.merek) * 2 + skor(x.deskripsi) }; }).filter(function (z) { return z.n >= 4; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 4);
    var nilaiProduk = cocok.length ? cocok[0].n : 0;
    var topik = [
      [/ongkir|antar|kirim|jarak|ongkos/, function () { var o = konf('ongkir'); return num(o.aktif) ? 'Ongkir dihitung otomatis sesuai jarak: ' + rp(o.dasar) + ' untuk ' + num(o.km_dasar) + ' km pertama, lalu ' + rp(o.per_km) + '/km' + (num(o.maks_km) ? ' (maks. ' + num(o.maks_km) + ' km)' : '') + '. Nilai pastinya muncul saat checkout setelah Anda membagikan lokasi.' : 'Maaf, saat ini toko belum melayani antar. Pesanan bisa diambil di toko.'; }],
      [/bayar|transfer|qris|dana|shopee|ewallet|rekening|biaya/, function () { return 'Pembayaran online: ' + metodeAktif(s).map(function (m) { return m.nama + ' (+' + rp(m.biaya) + ')'; }).join(', ') + '. Bayar TEPAT sesuai total lalu unggah bukti bayar; pesanan diproses setelah bukti diterima.'; }],
      [/daftar|akun|login|masuk/, function () { return 'Daftar akun lewat tombol "Daftar Pelanggan" di halaman depan. ' + (num(konf('akun_pelanggan').persetujuan) ? 'Akun aktif setelah disetujui admin, nanti dikabari lewat WhatsApp/email.' : ''); }],
      [/lacak|status|pesanan saya|resi/, function () { return 'Lacak pesanan di menu Lacak Pesanan dengan nomor pesanan (ORD-…) dan nomor HP yang dipakai saat memesan.'; }],
      [/jam|buka|tutup|alamat|lokasi toko|dimana|di mana/, function () { return s.nama_toko + ' di ' + s.alamat + '. Jam buka: ' + str(s.jam_buka) + '.'; }],
      [/retur|tukar|kembali/, function () { return str(s.kebijakan_retur); }]
    ], ql = q.toLowerCase();
    for (var i = 0; i < topik.length; i++) if (topik[i][0].test(ql) && nilai < 6 && nilaiProduk < 6) return topik[i][1]();
    if (cocok.length && nilaiProduk >= nilai) { var pmC = X.petaProdukHitung(), dkC = semua('Diskon'), hrC = hari(); return 'Produk yang cocok:\n' + cocok.map(function (z) { var x = z.x; return '• ' + x.nama + ' — ' + x.satuan.map(function (u) { return teksHarga(x, u, pmC, dkC, hrC); }).join(' / ') + (x.stok <= 0 ? ' (stok habis)' : ''); }).join('\n'); }
    if (terbaik) return terbaik;
    return 'Maaf, saya belum menemukan jawabannya. Silakan tanya langsung ke admin lewat WhatsApp ' + s.wa_toko + '.';
  }
  aksi('cs.tanya', { publik: true, fn: function (ctx, p) {
    var c = konf('cs'), s = setelan(); if (!num(c.aktif)) throw galat('VALIDATION', 'Layanan CS sedang tidak aktif. Hubungi WhatsApp toko.');
    if (str(p.situs)) throw galat('VALIDATION', 'Permintaan ditolak.');
    var q = str(p.pesan).slice(0, 500); if (q.length < 2) throw galat('VALIDATION', 'Tulis pertanyaan Anda.');
    var sesi = str(p.sesi).replace(/[^\w-]/g, '').slice(0, 40) || 'anon', ks = 'cs_' + sesi, n = num(E().cacheGet(ks));
    if (n >= 40) throw galat('VALIDATION', 'Batas pertanyaan per jam tercapai. Silakan hubungi WhatsApp toko.'); E().cachePut(ks, String(n + 1), 3600);
    var kh = 'csH_' + hari(), harian = num(E().cacheGet(kh)), t0 = Date.now(), jawab = '', sumber = 'cadangan', penyedia = '';
    if (harian < num(c.maks_harian) && E().ai && E().ai.siap && E().ai.siap()) {
      E().cachePut(kh, String(harian + 1), 21600);
      var manual = pengetahuanManual().map(function (k) { return '- ' + k.judul + ': ' + k.isi; }).join('\n');
      var riw = (p.riwayat || []).slice(-6).map(function (m) { return (m.peran === 'saya' ? 'Pelanggan: ' : 'CS: ') + str(m.teks).slice(0, 400); }).join('\n');
      var prompt = 'Anda adalah ' + c.nama + ', customer service toko pertanian "' + s.nama_toko + '". Gaya: ' + c.gaya + '.\n' +
        'ATURAN: Jawab HANYA berdasarkan PENGETAHUAN di bawah. Jangan mengarang harga, stok, promo, atau kebijakan. Bila tidak tahu, katakan belum tahu dan sarankan hubungi WhatsApp ' + s.wa_toko + '. ' +
        'Jangan memberi saran dosis pestisida di luar label kemasan. Jangan meminta data pribadi selain yang perlu untuk pesanan. Maksimal 6 kalimat, boleh pakai daftar singkat. Jangan gunakan markdown tebal.\n\n' +
        '=== PENGETAHUAN DARI ADMIN (prioritas utama) ===\n' + (manual || '-') + '\n\n=== DATA TOKO SAAT INI ===\n' + pengetahuanOtomatis() +
        '\n\n=== PERCAKAPAN SEBELUMNYA ===\n' + (riw || '-') + '\n\nPertanyaan pelanggan: ' + q + '\nJawaban:';
      try { var r = E().ai.tanya(prompt); jawab = str(r.teks).replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/\*\*/g, '').trim(); sumber = 'ai'; penyedia = r.penyedia + ' · ' + r.model; } catch (e) { jawab = ''; }
    }
    if (!jawab) jawab = jawabCadangan(q, s);
    jawab = jawab.slice(0, 1600); var ms = Date.now() - t0;
    db().append('CS_Log', [{ id: uid('CSL'), waktu: waktu(ctx.now), sesi: sesi, pertanyaan: q, jawaban: jawab.slice(0, 1000), sumber: sumber, penyedia: penyedia, ms: ms }]);
    return { jawaban: jawab, sumber: sumber, wa: s.wa_toko };
  } });
  aksi('cs.pengetahuan', { roles: ['OWNER'], fn: function () {
    return { manual: semua('CS_Pengetahuan').filter(function (k) { return num(k.aktif) >= 0 && str(k.judul) !== '(dihapus)'; }).sort(function (a, b) { return num(a.urut) - num(b.urut); }).map(function (k) { return { id: k.id, judul: str(k.judul), isi: str(k.isi), kata_kunci: str(k.kata_kunci), aktif: num(k.aktif), urut: num(k.urut), diubah: str(k.diubah) }; }),
      otomatis: pengetahuanOtomatis(), cfg: konf('cs'), ai_siap: !!(E().ai && E().ai.siap && E().ai.siap()) };
  } });
  aksi('cs.simpan', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    wajib(p, ['judul', 'isi']);
    var row = { judul: teks(p.judul, 100), isi: str(p.isi).slice(0, 3000), kata_kunci: teks(p.kata_kunci, 200), aktif: p.aktif === undefined || num(p.aktif) ? 1 : 0, urut: Math.round(num(p.urut)), diubah: waktu(ctx.now) };
    if (p.id && satu('CS_Pengetahuan', p.id)) db().update('CS_Pengetahuan', p.id, row); else { row.id = uid('KB'); db().insert('CS_Pengetahuan', [row]); }
    E().cachePut('cs_auto', '', 1); log(ctx, 'cs.simpan', { judul: row.judul }); return { id: p.id || row.id };
  } });
  aksi('cs.hapus', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) { if (!satu('CS_Pengetahuan', p.id)) throw galat('NOT_FOUND', 'Data tidak ditemukan.'); db().update('CS_Pengetahuan', p.id, { judul: '(dihapus)', aktif: 0, isi: '' }); log(ctx, 'cs.hapus', { id: p.id }); return { id: p.id }; } });
  aksi('cs.log', { roles: ['OWNER'], fn: function () { return semua('CS_Log').slice(-200).reverse().map(function (l) { return { waktu: str(l.waktu), sesi: str(l.sesi), pertanyaan: str(l.pertanyaan), jawaban: str(l.jawaban), sumber: str(l.sumber), penyedia: str(l.penyedia), ms: num(l.ms) }; }); } });
  /* Aksi modul Penyedia AI (setup-ai-api): khusus Owner; diteruskan ke AI.gs di server, simulasi di mode demo */
  ['ai.list', 'ai.katalog', 'ai.model', 'ai.simpan', 'ai.kunci', 'ai.hapus', 'ai.uji'].forEach(function (n) {
    aksi(n, { roles: ['OWNER'], fn: function (ctx, p) { if (!E().ai || !E().ai.rute) throw galat('VALIDATION', 'Modul Penyedia AI belum terpasang.'); return E().ai.rute(n, ctx, p); } });
  });

  /* ------------------------------------------------------------------
   * 15. DATA AWAL TAMBAHAN (pengetahuan CS contoh)
   * ------------------------------------------------------------------ */
  var seedAsli = CC.seed;
  CC.seed = function (now, opsi) {
    var out = seedAsli(now, opsi), t = E().fmt(now, 'yyyy-MM-dd HH:mm:ss');
    out.CS_Pengetahuan = [
      ['Pupuk untuk padi', 'Untuk padi umumnya dipakai Urea (N) dan NPK/Phonska. Dosis mengikuti anjuran PPL setempat dan label kemasan. Tanyakan stok & harga terbaru ke kami.', 'pupuk padi urea npk phonska dosis'],
      ['Pembelian grosir', 'Harga grosir otomatis berlaku bila jumlah memenuhi minimal pembelian di tiap produk. Untuk kelompok tani silakan hubungi WhatsApp toko.', 'grosir kelompok tani borongan banyak'],
      ['Pembayaran tempo', 'Pembayaran tempo/piutang hanya untuk pelanggan terdaftar dan disetujui pemilik toko, dilakukan langsung di toko.', 'tempo hutang piutang cicil kredit']
    ].map(function (r, i) { return { id: 'KB-' + pad(i + 1, 3), judul: r[0], isi: r[1], kata_kunci: r[2], aktif: 1, urut: i + 1, diubah: t }; });
    if (opsi && opsi.tanpaContoh) out.CS_Pengetahuan = out.CS_Pengetahuan.slice(0, 0);
    return out;
  };
  CC.konf = konf; CC.kodeKasir = kodeKasir; CC.plusPublik = plusPublik; CC.pengetahuanOtomatis = pengetahuanOtomatis;
})(CC);
