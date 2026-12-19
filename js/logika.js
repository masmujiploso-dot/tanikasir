/* =====================================================================
 * logika.js — Logika bisnis murni TaniKasir Web
 * Satu sumber aturan untuk: server GAS (disalin menjadi Logika.gs) dan
 * mode demo di peramban. Tidak memanggil SpreadsheetApp/DOM secara langsung;
 * semua akses lewat adaptor CC.env (db, now, fmt, hmac, lock, seq, prop, ...).
 * ===================================================================== */
var CC = (function () {
  'use strict';
  var A = {};                                    // registry aksi: { roles, tulis, publik, fn, sebelum, setelah }
  var VERSI = '1.1.0';
  var HOOK = {};                                 // titik sambung modul tambahan (logika-plus.js)
  var PERAN = { OWNER: 'OWNER', KASIR: 'KASIR', GUDANG: 'GUDANG' };
  var SEMUA = ['OWNER', 'KASIR', 'GUDANG'];
  var SESI_JAM = 12;

  /* ------------------------------------------------------------------
   * SKEMA DATABASE (Google Sheets) — kolom pertama selalu `id`
   * ------------------------------------------------------------------ */
  var SKEMA = {
    Produk: ['id', 'kode', 'nama', 'kategori', 'merek', 'link_foto_drive', 'satuan_dasar', 'stok_minimum', 'status_aktif', 'deskripsi', 'dibuat', 'diubah'],
    Satuan_Harga: ['id', 'kode_produk', 'nama_satuan', 'isi_per_satuan', 'harga_eceran', 'harga_grosir', 'min_qty_grosir', 'urut'],
    Diskon: ['id', 'kode', 'nama', 'jenis', 'nilai', 'berlaku_untuk', 'target', 'min_belanja', 'tgl_mulai', 'tgl_akhir', 'status_aktif', 'otomatis'],
    Batch_Stok: ['id', 'kode_batch', 'kode_produk', 'tgl_masuk', 'tgl_kedaluwarsa', 'jumlah_awal', 'jumlah_sisa', 'harga_beli', 'supplier', 'user'],
    Mutasi_Stok: ['id', 'tanggal', 'kode_produk', 'kode_batch', 'jenis', 'jumlah', 'ref', 'catatan', 'user'],
    Transaksi: ['id', 'no_nota', 'tanggal', 'kasir', 'nama_kasir', 'id_pelanggan', 'nama_pelanggan', 'tipe', 'subtotal', 'diskon', 'total', 'dibayar', 'kembalian', 'status', 'shift_id', 'catatan', 'kode_verifikasi', 'diskon_info', 'klien_id', 'alasan_batal'],
    Transaksi_Item: ['id', 'no_nota', 'kode_produk', 'nama_produk', 'satuan', 'isi', 'qty', 'harga', 'diskon_item', 'subtotal', 'hpp'],
    Pembayaran: ['id', 'no_nota', 'tanggal', 'metode', 'nominal', 'no_referensi', 'link_bukti_drive', 'kasir', 'shift_id', 'jenis'],
    Pelanggan: ['id', 'nama', 'no_hp', 'alamat', 'batas_piutang', 'kelompok', 'tag', 'opt_out', 'status_wa', 'catatan', 'dibuat'],
    Piutang: ['id', 'no_nota', 'id_pelanggan', 'tgl', 'tgl_jatuh_tempo', 'total_tagihan', 'sudah_dibayar', 'sisa', 'status', 'catatan'],
    Pembayaran_Piutang: ['id', 'id_piutang', 'tanggal', 'nominal', 'metode', 'no_referensi', 'kasir', 'shift_id'],
    Shift_Kasir: ['id', 'kasir', 'nama_kasir', 'waktu_buka', 'waktu_tutup', 'saldo_awal', 'total_tunai', 'total_nontunai', 'rincian', 'kas_fisik', 'selisih', 'catatan', 'status'],
    Pesanan_Online: ['id', 'no_nota', 'tanggal', 'pembeli', 'no_hp', 'alamat', 'status', 'catatan', 'total', 'siap', 'stok_dipotong', 'riwayat', 'diubah'],
    Pengguna: ['id', 'username', 'nama', 'hash_sandi', 'salt', 'pin_hash', 'pin_salt', 'peran', 'status_aktif', 'no_hp', 'email', 'dibuat'],
    Pengaturan: ['id', 'nilai', 'keterangan'],
    Hold_Bill: ['id', 'nama', 'kasir', 'nama_kasir', 'data', 'total', 'waktu'],
    Log_Aktivitas: ['id', 'waktu', 'user', 'aksi', 'detail'],
    AntrianNotif: ['id', 'kanal', 'tujuan', 'nama_penerima', 'subjek', 'pesan', 'event', 'ref_id', 'blast_id', 'status', 'percobaan', 'respon', 'dibuat', 'dikirim'],
    BlastWA: ['id', 'judul', 'pesan', 'sasaran', 'total', 'terkirim', 'gagal', 'ukuran_batch', 'jeda_detik', 'status', 'dibuat_oleh', 'tanggal', 'selesai'],
    ST_Template: ['id', 'kode', 'nama', 'jenis', 'isi', 'versi', 'aktif', 'riwayat', 'diubah', 'oleh'],
    DE_Template: ['id', 'kode', 'nama', 'engine', 'file_id', 'bidang', 'versi', 'aktif', 'diperbarui'],
    DE_Dokumen: ['id', 'template_id', 'jenis', 'nomor', 'no_nota', 'status', 'data_isian', 'kode_verifikasi', 'hash_pdf', 'file_id', 'url', 'dibuat', 'oleh', 'terbit']
  };
  /* Kolom yang diformat teks (@) agar nol di depan & tanggal tidak berubah oleh Sheets */
  var KOLOM_TEKS = ['id', 'kode', 'no_nota', 'no_hp', 'tanggal', 'tgl', 'tgl_masuk', 'tgl_kedaluwarsa', 'tgl_jatuh_tempo', 'tgl_mulai', 'tgl_akhir',
    'waktu', 'waktu_buka', 'waktu_tutup', 'dibuat', 'diubah', 'kode_batch', 'kode_produk', 'no_referensi', 'tujuan', 'username', 'id_pelanggan',
    'id_piutang', 'shift_id', 'ref', 'ref_id', 'dikirim', 'selesai', 'terbit', 'diperbarui', 'kode_verifikasi', 'nomor', 'salt', 'pin_salt',
    'hash_sandi', 'pin_hash', 'nilai', 'target', 'kasir', 'klien_id', 'blast_id', 'template_id', 'file_id'];
  /* Tabel yang hanya ditambah (log): ditulis tanpa memuat seluruh isi tab */
  var TAB_TAMBAH = { Log_Aktivitas: 1, AntrianNotif: 1 };

  /* ------------------------------------------------------------------
   * PENGATURAN BAWAAN (sheet Pengaturan, kelas C — boleh dilihat Owner)
   * ------------------------------------------------------------------ */
  var PENGATURAN_BAWAAN = {
    app_nama: ['TaniKasir', 'Nama aplikasi di header'],
    nama_toko: ['Toko Tani Makmur Jaya', 'Nama toko di header & nota'],
    cabang: ['Cabang Utama', 'Nama cabang'],
    alamat: ['Jl. Raya Pertanian No. 45, Kab. Subang', 'Alamat toko'],
    telp: ['0812-3456-7890', 'Telepon toko'],
    wa_toko: ['081234567890', 'Nomor WhatsApp toko (untuk pembeli)'],
    kop_nota: ['Penyedia Benih, Pupuk, Pestisida & Alat Pertanian', 'Baris di bawah nama toko pada nota'],
    kaki_nota: ['Terima kasih telah berbelanja! Barang yang sudah dibeli tidak dapat ditukar kecuali ada perjanjian.', 'Catatan kaki nota'],
    logo_url: ['', 'Logo toko (Drive)'],
    qris_url: ['', 'Gambar QRIS statis (Drive)'],
    qris_nmid: ['', 'NMID QRIS'],
    ukuran_kertas_default: ['80', 'Kertas default: 58, 80, A4, A5'],
    batas_diskon_kasir: ['15', 'Batas diskon manual kasir (%)'],
    batas_piutang_default: ['2000000', 'Batas piutang pelanggan baru (Rp)'],
    jatuh_tempo_hari: ['30', 'Jatuh tempo piutang bawaan (hari)'],
    promo_judul: ['Promo Pekan Ini', 'Judul banner beranda'],
    promo_sub: ['Diskon pupuk dan benih pilihan', 'Subjudul banner'],
    metode_aktif: ['tunai,qris,ewallet,transfer,piutang', 'Metode bayar yang aktif'],
    ewallet_list: ['OVO,GoPay,DANA,ShopeePay', 'Pilihan e-wallet'],
    rekening: ['BRI 1234-01-000123-50-1 a.n. Toko Tani Makmur Jaya', 'Rekening transfer (tampil di katalog & nota)'],
    katalog_aktif: ['1', 'Katalog publik & pesanan online (1/0)'],
    printer_default: ['{"kertas":"80","metode":"dialog","rangkap":1,"hemat":false,"potong":true,"logo":true,"qr":true}', 'Setelan printer bawaan toko'],
    kategori_urut: ['Benih,Pupuk,Pestisida,Herbisida,Fungisida,Alat Tani,Pakan,Irigasi', 'Urutan kategori'],
    app_url: ['', 'Alamat frontend (untuk tautan WA & QR verifikasi)']
  };
  var PENGATURAN_PUBLIK = ['app_nama', 'nama_toko', 'cabang', 'alamat', 'telp', 'wa_toko', 'kop_nota', 'kaki_nota', 'logo_url', 'qris_url', 'qris_nmid',
    'ukuran_kertas_default', 'promo_judul', 'promo_sub', 'metode_aktif', 'ewallet_list', 'rekening', 'katalog_aktif', 'kategori_urut', 'app_url'];

  /* ------------------------------------------------------------------
   * REGISTRY NOTIFIKASI (gas-notifikasi-wa-crm) — pesan bisa diubah Owner
   * ------------------------------------------------------------------ */
  var EVENTS = {
    TRANSAKSI_SELESAI: { label: 'Nota penjualan ke pelanggan', wa: false, email: false, subjek: 'Nota {nota}',
      pesan: 'Halo {nama},\nTerima kasih telah berbelanja di *{toko}*.\nNota *{nota}* · Total *{total}*.\nCek nota: {link}' },
    PIUTANG_BARU: { label: 'Piutang tercatat', wa: true, email: false, subjek: 'Piutang {nota}',
      pesan: 'Halo {nama},\nPembelian nota *{nota}* tercatat sebagai piutang *{sisa}*, jatuh tempo *{jatuhTempo}*.\n— {toko}' },
    CICILAN_DITERIMA: { label: 'Cicilan piutang diterima', wa: true, email: false, subjek: 'Cicilan diterima',
      pesan: 'Halo {nama},\nCicilan *{nominal}* untuk nota {nota} sudah kami terima. Sisa tagihan: *{sisa}*.\n— {toko}' },
    PIUTANG_JATUH_TEMPO: { label: 'Pengingat piutang jatuh tempo (H-3 & H-0)', wa: true, email: false, subjek: 'Pengingat jatuh tempo',
      pesan: 'Halo {nama},\nPengingat: tagihan nota *{nota}* sebesar *{sisa}* jatuh tempo *{jatuhTempo}*.\nTerima kasih. — {toko}' },
    PESANAN_BARU: { label: 'Pesanan online baru (ke Owner)', wa: true, email: true, subjek: 'Pesanan online baru {nota}',
      pesan: 'Pesanan online baru *{nota}* dari {nama} ({hp}).\nTotal: *{total}*\n{items}' },
    PESANAN_STATUS: { label: 'Status pesanan (ke pembeli)', wa: true, email: false, subjek: 'Status pesanan {nota}',
      pesan: 'Halo {nama},\nPesanan *{nota}* sekarang berstatus *{status}*.\nLacak: {link}\n— {toko}' },
    TUTUP_SHIFT: { label: 'Laporan tutup shift (ke Owner)', wa: false, email: true, subjek: 'Tutup shift {shift} — {kasir}',
      pesan: 'Shift {shift} ditutup oleh {kasir}.\nTunai seharusnya: {seharusnya}\nKas fisik: {fisik}\nSelisih: {selisih}\nNon-tunai: {nontunai}' }
  };

  /* ------------------------------------------------------------------
   * TEMPLATE STRUK BAWAAN (gas-struk-resi-printer) — bahasa direktif
   * ------------------------------------------------------------------ */
  var STRUK_BAWAAN = {
    STRUK: { nama: 'Struk Penjualan', jenis: 'STRUK', isi: [
      '// Struk penjualan. Lebar mengikuti kertas: 58 mm = 32 kolom, 80 mm = 48 kolom',
      '[LOGO]', '[C][B]{{TOKO_NAMA|kapital}}', '{{?TOKO_KOP}}[C]{{TOKO_KOP}}{{/TOKO_KOP}}', '[C]{{TOKO_ALAMAT}}', '{{?TOKO_TELP}}[C]Telp: {{TOKO_TELP}}{{/TOKO_TELP}}', '[-]',
      '[LR]No. Nota||{{NOTA}}', '[LR]Tanggal||{{TANGGAL}}', '[LR]Kasir||{{KASIR}}', '[LR]Pelanggan||{{PELANGGAN}}', '[-]',
      '{{#ITEM}}', '[B]{{NAMA}}', '[LR]{{QTY|angka}} {{SATUAN}} x {{HARGA|rp}}||{{SUB|rp}}', '{{?DISKON}}[LR]  Diskon {{PROMO}}||-{{DISKON|rp}}{{/DISKON}}', '{{/ITEM}}',
      '[-]', '[LR]Subtotal||{{SUBTOTAL|rp}}', '{{?DISKON}}[LR]Diskon||-{{DISKON|rp}}{{/DISKON}}', '[=]', '[LR][B]TOTAL||{{TOTAL|rp}}',
      '{{#BAYAR}}', '[LR]{{METODE}}||{{NOMINAL|rp}}', '{{/BAYAR}}', '[LR]Kembali||{{KEMBALI|rp}}',
      '{{?SISA}}[LR][B]Sisa Piutang||{{SISA|rp}}{{/SISA}}', '{{?JATUH_TEMPO}}[LR]Jatuh Tempo||{{JATUH_TEMPO|tgl}}{{/JATUH_TEMPO}}',
      '[C][BOX]{{STATUS}}', '[-]', '[C]{{TOKO_KAKI}}', '[QR]', '[C]Pindai untuk cek keaslian nota', '[FEED]', '[CUT]'].join('\n') },
    CICILAN: { nama: 'Kwitansi Cicilan Piutang', jenis: 'CICILAN', isi: [
      '[C][B]{{TOKO_NAMA|kapital}}', '[C]{{TOKO_ALAMAT}}', '[=]', '[C][B]KWITANSI CICILAN', '[-]',
      '[LR]Tanggal||{{TANGGAL}}', '[LR]Pelanggan||{{PELANGGAN}}', '[LR]Nota Asal||{{NOTA}}', '[LR]Kasir||{{KASIR}}', '[-]',
      '[LR]Total Tagihan||{{TAGIHAN|rp}}', '[LR]Dibayar Sekarang||{{NOMINAL|rp}}', '[LR]Metode||{{METODE}}', '[LR]Total Terbayar||{{TERBAYAR|rp}}',
      '[=]', '[LR][B]SISA||{{SISA|rp}}', '[C][BOX]{{STATUS}}', '[-]', '[C]{{NOMINAL|terbilang:rupiah}}', '[FEED]', '[CUT]'].join('\n') },
    REKAP_SHIFT: { nama: 'Rekap Tutup Shift', jenis: 'REKAP_SHIFT', isi: [
      '[C][B]{{TOKO_NAMA|kapital}}', '[C][B]REKAP TUTUP SHIFT', '[-]',
      '[LR]Shift||{{SHIFT}}', '[LR]Kasir||{{KASIR}}', '[LR]Buka||{{BUKA}}', '[LR]Tutup||{{TUTUP}}', '[-]',
      '[LR]Saldo Awal||{{SALDO_AWAL|rp}}', '[LR]Penjualan Tunai||{{TUNAI|rp}}', '[LR]Cicilan Tunai||{{CICILAN_TUNAI|rp}}', '[LR][B]Tunai Seharusnya||{{SEHARUSNYA|rp}}',
      '[LR]Kas Fisik||{{FISIK|rp}}', '[LR][B]Selisih||{{SELISIH|rp}}', '[-]',
      '{{#NONTUNAI}}', '[LR]{{METODE}} ({{JUMLAH}} trx)||{{TOTAL|rp}}', '{{/NONTUNAI}}', '[LR]Piutang Dicatat||{{PIUTANG|rp}}', '[-]',
      '{{?CATATAN}}[L]Catatan: {{CATATAN}}{{/CATATAN}}', '[FEED]', '[C]Tanda tangan kasir', '[FEED]', '[FEED]', '[C]( {{KASIR}} )', '[FEED]', '[CUT]'].join('\n') },
    PESANAN: { nama: 'Slip Pesanan Online', jenis: 'PESANAN', isi: [
      '[C][B]{{TOKO_NAMA|kapital}}', '[C][B]SLIP PESANAN', '[C][2]{{NOTA}}', '[-]',
      '[LR]Tanggal||{{TANGGAL}}', '[LR]Pembeli||{{PELANGGAN}}', '[LR]HP||{{HP}}', '{{?ALAMAT}}[L]Alamat: {{ALAMAT}}{{/ALAMAT}}', '[-]',
      '{{#ITEM}}', '[LR][B]{{QTY|angka}} {{SATUAN}}||{{NAMA}}', '{{/ITEM}}', '[-]', '[LR][B]TOTAL||{{TOTAL|rp}}', '[C][BOX]{{STATUS}}',
      '{{?CATATAN}}[L]Catatan: {{CATATAN}}{{/CATATAN}}', '[BAR]{{NOTA}}', '[FEED]', '[CUT]'].join('\n') }
  };

  /* ------------------------------------------------------------------
   * UTILITAS
   * ------------------------------------------------------------------ */
  function E() { return CC.env; }
  function galat(code, message, fields) { var e = new Error(message); e.code = code; if (fields) e.fields = fields; return e; }
  function gagal(code, message, fields) { var r = { ok: false, error: { code: code, message: message } }; if (fields) r.error.fields = fields; return r; }
  function num(v) { if (typeof v === 'string') v = v.replace(/[^\d.\-]/g, ''); var n = Number(v); return isFinite(n) ? n : 0; }
  function str(v) { return v === null || v === undefined ? '' : String(v).trim(); }
  function jsonP(v, def) { if (v && typeof v === 'object') return v; try { return v ? JSON.parse(v) : def; } catch (e) { return def; } }
  function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }
  function waktu(d) { return E().fmt(d || E().now(), 'yyyy-MM-dd HH:mm:ss'); }
  function hari(d) { return E().fmt(d || E().now(), 'yyyy-MM-dd'); }
  function tambahHari(tglStr, n) { var d = keDate(tglStr); d.setDate(d.getDate() + n); return hari(d); }
  function keDate(s) { s = String(s || ''); var m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/); return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) : new Date(s); }
  function selisihHari(a, b) { return Math.round((keDate(String(a).slice(0, 10)) - keDate(String(b).slice(0, 10))) / 864e5); }
  function rp(n) { n = Math.round(num(n)); var s = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (n < 0 ? '-Rp ' : 'Rp ') + s; }
  function uid(prefix) { return (prefix ? prefix + '-' : '') + E().uuid().replace(/-/g, '').slice(0, 10).toUpperCase(); }
  function hp08(v) { var s = String(v || '').replace(/[^\d+]/g, ''); if (s.indexOf('+62') === 0) s = '0' + s.slice(3); else if (s.indexOf('62') === 0) s = '0' + s.slice(2); else if (s.charAt(0) === '8') s = '0' + s; return s; }
  function hpValid(v) { return /^08\d{7,12}$/.test(hp08(v)); }
  function samaAman(a, b) { a = String(a); b = String(b); if (a.length !== b.length) return false; var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
  function wajib(p, daftar) { var f = {}; daftar.forEach(function (k) { if (str(p[k]) === '') f[k] = 'Wajib diisi.'; }); if (Object.keys(f).length) throw galat('VALIDATION', 'Lengkapi isian yang wajib.', f); }
  function db() { return E().db; }
  function semua(t) { return db().all(t); }
  function satu(t, id) { return db().get(t, id); }
  function log(ctx, aksi, detail) {
    db().append('Log_Aktivitas', [{ id: uid('LOG'), waktu: waktu(ctx.now), user: ctx.u ? ctx.u.nama + ' (' + ctx.u.id + ')' : 'publik', aksi: aksi, detail: typeof detail === 'string' ? detail : JSON.stringify(redaksi(detail || {})) }]);
  }
  var POLA_RAHASIA = /(token|password|sandi|secret|rahasia|api[_-]?key|hash|salt|pin)/i;
  function redaksi(o, d) { d = d || 0; if (o === null || typeof o !== 'object' || d > 4) return o; if (Array.isArray(o)) return o.slice(0, 30).map(function (x) { return redaksi(x, d + 1); });
    var r = {}; Object.keys(o).forEach(function (k) { r[k] = POLA_RAHASIA.test(k) ? '[DISAMARKAN]' : (typeof o[k] === 'string' && o[k].indexOf('data:') === 0 ? '[berkas]' : redaksi(o[k], d + 1)); }); return r; }

  /* Pengaturan (sheet) dengan nilai bawaan */
  function setelan() {
    var s = {}; Object.keys(PENGATURAN_BAWAAN).forEach(function (k) { s[k] = PENGATURAN_BAWAAN[k][0]; });
    semua('Pengaturan').forEach(function (r) { s[r.id] = r.nilai === undefined || r.nilai === null ? '' : String(r.nilai); });
    return s;
  }
  function setelanPublik(s) { s = s || setelan(); var o = {}; PENGATURAN_PUBLIK.forEach(function (k) { o[k] = s[k]; }); o.versi = VERSI; return o; }
  function fotoUrl(v) { v = str(v); if (!v) return ''; var m = v.match(/[-\w]{25,}/); return /^https?:|^data:/.test(v) && !/drive\.google\.com/.test(v) ? v : (m ? 'https://drive.google.com/thumbnail?id=' + m[0] + '&sz=w600' : v); }

  /* ------------------------------------------------------------------
   * AUTENTIKASI — token HMAC stateless (gas-rahasia-script-properties R8)
   * ------------------------------------------------------------------ */
  function tandaTangan(payload) { var b = E().b64e(JSON.stringify(payload)); return b + '.' + E().hmac(b); }
  function terbitkanToken(u) { var now = E().now().getTime(); return tandaTangan({ u: u.id, r: u.peran, n: u.nama, i: now, x: now + SESI_JAM * 36e5, d: u.darurat ? 1 : 0 }); }
  function verifikasiToken(t, sesi) {
    try {
      var bag = String(t || '').split('.'); if (bag.length !== 2) return null;
      if (!samaAman(E().hmac(bag[0]), bag[1])) return null;
      var p = JSON.parse(E().b64d(bag[0])), now = E().now().getTime();
      if (!p.x || p.x < now) return null;
      var rev = num(E().prop('REV_' + p.u, '0')); if (p.i < rev) return null;          // sesi dicabut
      if (sesi && now - p.i > SESI_JAM * 36e5 / 2) sesi.tokenBaru = tandaTangan({ u: p.u, r: p.r, n: p.n, i: now, x: now + SESI_JAM * 36e5, d: p.d });
      return { id: p.u, peran: p.r, nama: p.n, darurat: !!p.d };
    } catch (e) { return null; }
  }
  function cabutSesi(uidP) { E().setProp('REV_' + uidP, String(E().now().getTime())); }
  function cekPinOwner(pin) {
    pin = str(pin); if (!pin) return false;
    var owners = semua('Pengguna').filter(function (u) { return u.peran === 'OWNER' && num(u.status_aktif) && u.pin_hash; });
    for (var i = 0; i < owners.length; i++) if (samaAman(E().hashSandi(pin, owners[i].pin_salt), owners[i].pin_hash)) return owners[i];
    if (E().prop('EMERGENCY_PIN_HASH') && samaAman(E().hashSandi(pin, E().prop('EMERGENCY_SALT')), E().prop('EMERGENCY_PIN_HASH'))) return { id: 'darurat', nama: 'Owner (darurat)' };
    return false;
  }

  /* ------------------------------------------------------------------
   * PINTU MASUK LOGIKA
   * ------------------------------------------------------------------ */
  function handle(req) {
    var a = A[req.action];
    if (!a) return gagal('NOT_FOUND', 'Aksi tidak dikenal: ' + req.action);
    var p = req.payload || {}, sesi = {}, u = null;
    try {
      if (a.publik) { if (req.token) u = verifikasiToken(req.token, sesi); }
      else {
        u = verifikasiToken(req.token, sesi);
        if (!u) return gagal('AUTH_REQUIRED', 'Sesi berakhir. Silakan masuk kembali.');
        if (a.roles && a.roles.indexOf(u.peran) < 0) return gagal('FORBIDDEN', 'Peran Anda tidak memiliki akses untuk aksi ini.');
      }
      var ctx = { u: u, aksi: req.action, now: E().now() };
      if (a.sebelum) a.sebelum(ctx, p);                                   // unggah berkas dsb. — DI LUAR lock
      var data = a.tulis ? E().lock(function () { ctx.now = E().now(); return a.fn(ctx, p); }) : a.fn(ctx, p);
      if (a.setelah) data = a.setelah(ctx, p, data);                    // kerja lambat setelah lock dilepas
      var res = { ok: true, data: data };
      if (sesi.tokenBaru) res.tokenBaru = sesi.tokenBaru;
      return res;
    } catch (e) {
      if (e && e.code) return gagal(e.code, e.message, e.fields);
      if (E().logGalat) E().logGalat(req.action, e);
      return gagal('SERVER', 'Terjadi kesalahan di server: ' + (e && e.message ? e.message : e));
    }
  }
  function aksi(nama, def) { A[nama] = def; }

  /* ------------------------------------------------------------------
   * DATA PRODUK & STOK (dipakai banyak aksi)
   * ------------------------------------------------------------------ */
  function petaSatuan() {
    var m = {};
    semua('Satuan_Harga').forEach(function (s) { (m[s.kode_produk] = m[s.kode_produk] || []).push({ id: s.id, nama_satuan: str(s.nama_satuan), isi_per_satuan: num(s.isi_per_satuan) || 1, harga_eceran: num(s.harga_eceran), harga_grosir: num(s.harga_grosir), min_qty_grosir: num(s.min_qty_grosir), urut: num(s.urut) }); });
    Object.keys(m).forEach(function (k) { m[k].sort(function (a, b) { return a.urut - b.urut || b.isi_per_satuan - a.isi_per_satuan; }); });
    return m;
  }
  function petaBatch() {
    var m = {};
    semua('Batch_Stok').forEach(function (b) { (m[b.kode_produk] = m[b.kode_produk] || []).push(b); });
    return m;
  }
  function urutFifo(batches) {   // kedaluwarsa terdekat dulu, lalu yang masuk lebih awal (F-09)
    return batches.slice().sort(function (a, b) {
      var ea = str(a.tgl_kedaluwarsa) || '9999-12-31', eb = str(b.tgl_kedaluwarsa) || '9999-12-31';
      return ea < eb ? -1 : ea > eb ? 1 : (str(a.tgl_masuk) < str(b.tgl_masuk) ? -1 : str(a.tgl_masuk) > str(b.tgl_masuk) ? 1 : 0);
    });
  }
  function produkLengkap(opsi) {
    opsi = opsi || {};
    var sat = petaSatuan(), bat = petaBatch(), today = hari();
    return semua('Produk').filter(function (p) { return opsi.semua || num(p.status_aktif); }).map(function (p) {
      var bs = (bat[p.id] || []).filter(function (b) { return num(b.jumlah_sisa) > 0; }), stok = 0, exp = '';
      bs.forEach(function (b) { stok += num(b.jumlah_sisa); var e = str(b.tgl_kedaluwarsa); if (e && (!exp || e < exp)) exp = e; });
      var o = { id: p.id, kode: str(p.kode), nama: str(p.nama), kategori: str(p.kategori), merek: str(p.merek), foto: fotoUrl(p.link_foto_drive),
        satuan_dasar: str(p.satuan_dasar) || 'pcs', stok_minimum: num(p.stok_minimum), status_aktif: num(p.status_aktif), deskripsi: str(p.deskripsi),
        satuan: sat[p.id] || [], stok: Math.round(stok * 1000) / 1000, exp_terdekat: exp, hari_exp: exp ? selisihHari(exp, today) : null };
      o.status_stok = o.stok <= 0 ? 'Habis' : o.stok <= o.stok_minimum ? 'Menipis' : 'Aman';
      return o;
    });
  }
  function petaProdukHitung(list) { var m = {}; (list || produkLengkap({ semua: true })).forEach(function (p) { m[p.id] = p; }); return m; }
  function stokProduk(id) { var t = 0; (petaBatch()[id] || []).forEach(function (b) { t += num(b.jumlah_sisa); }); return t; }

  /* Potong stok FIFO; mengembalikan HPP total. Melempar galat bila stok kurang. */
  function potongStok(ctx, kodeProduk, jumlahDasar, ref, namaProduk, paksa) {
    var bs = urutFifo((petaBatch()[kodeProduk] || []).filter(function (b) { return num(b.jumlah_sisa) > 0; }));
    var ada = 0; bs.forEach(function (b) { ada += num(b.jumlah_sisa); });
    if (paksa && ada + 1e-9 < jumlahDasar) {                       // catat kekurangan; jumlah yang tersedia tetap dipotong
      var kurangQ = Math.round((jumlahDasar - ada) * 1000) / 1000;
      db().insert('Mutasi_Stok', [{ id: uid('MUT'), tanggal: waktu(ctx.now), kode_produk: kodeProduk, kode_batch: '', jenis: 'kurang', jumlah: -kurangQ, ref: ref, catatan: 'Terjual melebihi stok tercatat (nota offline/instan). Cek & opname.', user: ctx.u ? ctx.u.nama : '' }]);
      jumlahDasar = ada;
    }
    if (ada + 1e-9 < jumlahDasar) throw galat('STOK', 'Stok ' + (namaProduk || kodeProduk) + ' tidak cukup. Tersedia ' + (Math.round(ada * 100) / 100) + ', dibutuhkan ' + (Math.round(jumlahDasar * 100) / 100) + ' (satuan dasar).');
    var sisa = jumlahDasar, hpp = 0, mut = [];
    for (var i = 0; i < bs.length && sisa > 1e-9; i++) {
      var b = bs[i], ambil = Math.min(num(b.jumlah_sisa), sisa);
      db().update('Batch_Stok', b.id, { jumlah_sisa: Math.round((num(b.jumlah_sisa) - ambil) * 1000) / 1000 });
      hpp += ambil * num(b.harga_beli); sisa -= ambil;
      mut.push({ id: uid('MUT'), tanggal: waktu(ctx.now), kode_produk: kodeProduk, kode_batch: b.id, jenis: 'keluar', jumlah: -Math.round(ambil * 1000) / 1000, ref: ref, catatan: '', user: ctx.u ? ctx.u.nama : 'publik' });
    }
    db().insert('Mutasi_Stok', mut);
    return Math.round(hpp);
  }
  /* Kembalikan stok ke batch asal berdasarkan mutasi keluar ber-ref */
  function kembalikanStok(ctx, ref, alasan) {
    var keluar = semua('Mutasi_Stok').filter(function (m) { return m.ref === ref && m.jenis === 'keluar'; }), mut = [];
    keluar.forEach(function (m) {
      var b = satu('Batch_Stok', m.kode_batch), q = Math.abs(num(m.jumlah));
      if (b) db().update('Batch_Stok', b.id, { jumlah_sisa: Math.round((num(b.jumlah_sisa) + q) * 1000) / 1000 });
      mut.push({ id: uid('MUT'), tanggal: waktu(ctx.now), kode_produk: m.kode_produk, kode_batch: m.kode_batch, jenis: 'batal', jumlah: q, ref: ref, catatan: alasan || 'Pengembalian stok', user: ctx.u ? ctx.u.nama : '' });
    });
    if (mut.length) db().insert('Mutasi_Stok', mut);
    return mut.length;
  }

  function nomorBaru(seri, periode, lebar) { return E().seq(seri, periode, lebar || 3); }
  function kodeVerifikasi(no, total) { return E().hmac('nota|' + no + '|' + Math.round(num(total))).replace(/[-_]/g, '').slice(0, 10); }
  function urlVerifikasi(s, no, kode) { var base = str(s.app_url).replace(/#.*$/, '').replace(/\/+$/, ''); return (base ? base + '/' : '') + '#/v/' + encodeURIComponent(no) + '.' + kode; }

  /* ------------------------------------------------------------------
   * NOTIFIKASI — hanya menulis antrean (non-blocking), dikirim pemicu
   * ------------------------------------------------------------------ */
  function matriksNotif() {
    var m = jsonP(E().prop('NOTIF_MATRIKS'), {}) || {}, out = {};
    Object.keys(EVENTS).forEach(function (k) { var d = EVENTS[k], x = m[k] || {}; out[k] = { label: d.label, wa: x.wa === undefined ? d.wa : !!x.wa, email: x.email === undefined ? d.email : !!x.email, subjek: x.subjek || d.subjek, pesan: x.pesan || d.pesan }; });
    return out;
  }
  function isiPesan(t, v) { return String(t || '').replace(/\{(\w+)\}/g, function (m, k) { return v[k] === undefined || v[k] === null ? '' : String(v[k]); }); }
  function kirimNotif(ctx, event, penerima, vars, ref) {
    try {
      var waOn = E().prop('NOTIF_WA_AKTIF', '0') === '1', emOn = E().prop('NOTIF_EMAIL_AKTIF', '0') === '1';
      if (!waOn && !emOn) return 0;
      var m = matriksNotif()[event]; if (!m) return 0;
      var s = setelan(), v = Object.assign({ toko: s.nama_toko, nama: penerima.nama || 'Bapak/Ibu' }, vars || {}), rows = [];
      if (waOn && m.wa && hpValid(penerima.hp)) rows.push({ kanal: 'WA', tujuan: hp08(penerima.hp), subjek: '', pesan: isiPesan(m.pesan, v) });
      if (emOn && m.email && /.+@.+\..+/.test(str(penerima.email))) rows.push({ kanal: 'EMAIL', tujuan: str(penerima.email), subjek: isiPesan(m.subjek, v), pesan: isiPesan(m.pesan, v) });
      if (!rows.length) return 0;
      db().append('AntrianNotif', rows.map(function (r) { return { id: uid('ANT'), kanal: r.kanal, tujuan: r.tujuan, nama_penerima: penerima.nama || '', subjek: r.subjek, pesan: r.pesan, event: event, ref_id: ref || '', blast_id: '', status: 'Antri', percobaan: 0, respon: '', dibuat: waktu(ctx.now), dikirim: '' }; }));
      E().antreanAda(rows.length);
      return rows.length;
    } catch (e) { return 0; }
  }
  function penerimaOwner() { return { nama: 'Owner', hp: E().prop('OWNER_WA'), email: E().prop('OWNER_EMAIL') }; }

  /* ------------------------------------------------------------------
   * NOTA (dipakai simpan, detail, cetak ulang, verifikasi)
   * ------------------------------------------------------------------ */
  function bangunNota(noNota) {
    var t = satu('Transaksi', noNota); if (!t) throw galat('NOT_FOUND', 'Nota ' + noNota + ' tidak ditemukan.');
    var items = semua('Transaksi_Item').filter(function (i) { return i.no_nota === noNota; });
    var bayar = semua('Pembayaran').filter(function (b) { return b.no_nota === noNota && b.jenis !== 'cicilan'; });
    var piu = semua('Piutang').filter(function (x) { return x.no_nota === noNota; })[0];
    var pel = t.id_pelanggan ? satu('Pelanggan', t.id_pelanggan) : null, s = setelan(), dinfo = jsonP(t.diskon_info, {});
    return {
      no_nota: t.no_nota, tanggal: str(t.tanggal), kasir: str(t.nama_kasir) || str(t.kasir), tipe: t.tipe, status: t.status,
      pelanggan: { id: t.id_pelanggan || '', nama: str(t.nama_pelanggan) || 'Umum', hp: pel ? str(pel.no_hp) : '', alamat: pel ? str(pel.alamat) : '', kelompok: pel ? str(pel.kelompok) : '' },
      items: items.map(function (i) { return { kode_produk: i.kode_produk, nama: str(i.nama_produk), satuan: str(i.satuan), qty: num(i.qty), harga: num(i.harga), diskon_item: num(i.diskon_item), subtotal: num(i.subtotal) }; }),
      subtotal: num(t.subtotal), diskon: num(t.diskon), total: num(t.total), dibayar: num(t.dibayar), kembalian: num(t.kembalian), diskon_info: dinfo,
      ongkir: num(t.ongkir), biaya_layanan: num(t.biaya_layanan), total_retur: num(t.total_retur), no_offline: str(t.no_offline),
      pembayaran: bayar.map(function (b) { return { metode: b.metode, nominal: num(b.nominal), no_referensi: str(b.no_referensi), bukti: str(b.link_bukti_drive) }; }),
      piutang: piu ? { id: piu.id, sisa: num(piu.sisa), total: num(piu.total_tagihan), jatuh_tempo: str(piu.tgl_jatuh_tempo), status: piu.status } : null,
      kode_verifikasi: str(t.kode_verifikasi), url_verifikasi: urlVerifikasi(s, t.no_nota, t.kode_verifikasi), catatan: str(t.catatan), alasan_batal: str(t.alasan_batal)
    };
  }
  var LABEL_METODE = { tunai: 'Tunai', qris: 'QRIS', ewallet: 'E-Wallet', transfer: 'Transfer', piutang: 'Piutang' };

  /* ==================================================================
   * AKSI: AUTENTIKASI & BOOT
   * ================================================================== */
  aksi('auth.login', { publik: true, fn: function (ctx, p) {
    var un = str(p.username).toLowerCase(), sandi = String(p.sandi || '');
    if (!un || !sandi) throw galat('VALIDATION', 'Nama pengguna dan kata sandi wajib diisi.');
    var kunciGagal = 'gagal_' + un, n = num(E().cacheGet(kunciGagal));
    if (n >= 5) throw galat('TERKUNCI', 'Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit.');
    var me = null;
    if (un === str(E().prop('EMERGENCY_USER')).toLowerCase() && E().prop('EMERGENCY_PASS_HASH')) {
      if (samaAman(E().hashSandi(sandi, E().prop('EMERGENCY_SALT')), E().prop('EMERGENCY_PASS_HASH'))) me = { id: 'darurat', nama: 'Akses Darurat', peran: 'OWNER', username: un, darurat: true };
    } else {
      var u = semua('Pengguna').filter(function (x) { return str(x.username).toLowerCase() === un; })[0];
      if (u && num(u.status_aktif) && samaAman(E().hashSandi(sandi, u.salt), u.hash_sandi)) me = { id: u.id, nama: str(u.nama), peran: u.peran, username: str(u.username) };
    }
    if (!me) { E().cachePut(kunciGagal, String(n + 1), 900); throw galat('AUTH_GAGAL', 'Nama pengguna atau kata sandi salah.'); }
    E().cachePut(kunciGagal, '0', 1);
    ctx.u = me; log(ctx, 'auth.login', { peran: me.peran });
    return { token: terbitkanToken(me), me: me };
  } });

  function menuPeran(peran) {
    var M = {
      OWNER: ['beranda', 'kategori', 'pesanan', 'piutang', 'stok', 'laporan', 'shift', 'pengaturan', 'profil'],
      KASIR: ['beranda', 'kategori', 'pesanan', 'piutang', 'laporan', 'shift', 'profil'],
      GUDANG: ['stok', 'kategori', 'pesanan', 'profil']
    };
    return M[peran] || ['profil'];
  }
  function shiftAktif(u) { return semua('Shift_Kasir').filter(function (s) { return s.kasir === u.id && s.status === 'Buka'; })[0] || null; }
  function lencana(u) {
    var today = hari(), b = { pesanan: 0, piutang_tempo: 0, stok_menipis: 0, segera_exp: 0, notif: [] };
    b.pesanan = semua('Pesanan_Online').filter(function (x) { return x.status === 'Menunggu Verifikasi' || x.status === 'Menunggu Bayar' || x.status === 'Dikemas'; }).length;
    if (u.peran !== 'GUDANG') {
      var pt = semua('Piutang').filter(function (x) { return (x.status === 'Belum Lunas' || x.status === 'Sebagian') && str(x.tgl_jatuh_tempo) && selisihHari(x.tgl_jatuh_tempo, today) <= 3; });
      b.piutang_tempo = pt.length;
      if (pt.length) b.notif.push({ jenis: 'piutang', judul: pt.length + ' piutang jatuh tempo', isi: 'Dalam 3 hari atau sudah lewat', link: '#/piutang?f=tempo' });
    }
    if (u.peran !== 'KASIR') {
      var pl = produkLengkap();
      b.stok_menipis = pl.filter(function (x) { return x.status_stok !== 'Aman'; }).length;
      b.segera_exp = pl.filter(function (x) { return x.hari_exp !== null && x.hari_exp <= 30; }).length;
      if (b.stok_menipis) b.notif.push({ jenis: 'stok', judul: b.stok_menipis + ' produk stok menipis/habis', isi: 'Perlu restok', link: '#/stok?f=menipis' });
      if (b.segera_exp) b.notif.push({ jenis: 'exp', judul: b.segera_exp + ' produk segera kedaluwarsa', isi: '≤ 30 hari lagi', link: '#/stok?tab=batch' });
    }
    if (b.pesanan) b.notif.unshift({ jenis: 'pesanan', judul: 'Pesanan online baru', isi: b.pesanan + ' pesanan menunggu diproses', link: '#/pesanan' });
    if (HOOK.lencana) HOOK.lencana(u, b);
    return b;
  }
  aksi('auth.boot', { roles: SEMUA, fn: function (ctx) {
    var u = ctx.u, s = setelan(), sh = u.peran !== 'GUDANG' ? shiftAktif(u) : null;
    var tpl = semua('ST_Template').filter(function (t) { return num(t.aktif); }).map(function (t) { return { kode: t.kode, nama: t.nama, jenis: t.jenis, isi: t.isi }; });
    if (!tpl.length) tpl = Object.keys(STRUK_BAWAAN).map(function (k) { return { kode: k, nama: STRUK_BAWAAN[k].nama, jenis: k, isi: STRUK_BAWAAN[k].isi }; });
    var pengguna = u.darurat ? null : satu('Pengguna', u.id);
    return {
      me: { id: u.id, nama: u.nama, peran: u.peran, darurat: u.darurat, username: pengguna ? pengguna.username : 'darurat', punya_pin: !!(pengguna && pengguna.pin_hash) },
      menu: menuPeran(u.peran), toko: setelanPublik(s), batas_diskon: num(s.batas_diskon_kasir), batas_piutang_default: num(s.batas_piutang_default),
      jatuh_tempo_hari: num(s.jatuh_tempo_hari) || 30, shift: sh ? { id: sh.id, waktu_buka: sh.waktu_buka, saldo_awal: num(sh.saldo_awal) } : null,
      lencana: lencana(u), struk: { templates: tpl, printer: jsonP(s.printer_default, {}) }, versi: VERSI, demo: !!E().demo
    };
  } });
  aksi('notif.cek', { roles: SEMUA, fn: function (ctx) { return lencana(ctx.u); } });

  /* ==================================================================
   * AKSI: PRODUK, SATUAN, DISKON
   * ================================================================== */
  aksi('produk.list', { roles: SEMUA, fn: function (ctx, p) {
    var list = produkLengkap({ semua: ctx.u.peran !== 'KASIR' && p.semua });
    var batas = hari(), dari = tambahHari(batas, -30), laku = {}, kunciLaku = 'laku30_' + batas, jual = jsonP(E().cacheGet(kunciLaku), null);
    if (!jual) {                                                       // agregat harian: dihitung sekali per hari, bukan setiap permintaan
      jual = {};
      semua('Transaksi').forEach(function (t) { if (t.status !== 'Batal' && t.status !== 'Dibatalkan' && str(t.tanggal).slice(0, 10) >= dari) laku[t.id] = 1; });
      semua('Transaksi_Item').forEach(function (i) { if (laku[i.no_nota]) jual[i.kode_produk] = (jual[i.kode_produk] || 0) + num(i.qty) * (num(i.isi) || 1); });
      try { E().cachePut(kunciLaku, JSON.stringify(jual), 21600); } catch (e) { }
    }
    list.forEach(function (x) { x.terjual_30h = Math.round((jual[x.id] || 0) * 100) / 100; });
    var s = setelan(), urut = str(s.kategori_urut).split(',').map(str).filter(Boolean), kat = {};
    list.forEach(function (x) { if (x.kategori) kat[x.kategori] = (kat[x.kategori] || 0) + 1; });
    var kategori = urut.filter(function (k) { return kat[k]; }).concat(Object.keys(kat).filter(function (k) { return urut.indexOf(k) < 0; }).sort())
      .map(function (k) { return { nama: k, jumlah: kat[k] || 0 }; });
    var diskon = semua('Diskon').filter(function (d) { return Hitung.diskonBerlaku(d, hari()); }).map(function (d) {
      return { id: d.id, kode: d.kode, nama: d.nama, jenis: d.jenis, nilai: num(d.nilai), berlaku_untuk: d.berlaku_untuk, target: str(d.target), min_belanja: num(d.min_belanja), tgl_mulai: str(d.tgl_mulai), tgl_akhir: str(d.tgl_akhir), status_aktif: 1, otomatis: num(d.otomatis) };
    });
    return { produk: list, kategori: kategori, diskon: diskon, tanggal: hari() };
  } });

  aksi('produk.simpan', { roles: ['OWNER', 'GUDANG'], tulis: true,
    sebelum: function (ctx, p) { if (p.foto_data && String(p.foto_data).indexOf('data:image/') === 0) { p._foto = E().simpanBerkas('FOTO', p.foto_data, 'produk-' + (p.kode || 'baru')); } delete p.foto_data; },
    fn: function (ctx, p) {
      wajib(p, ['nama', 'kategori', 'satuan_dasar']);
      var owner = ctx.u.peran === 'OWNER', semuaP = semua('Produk'), lama = p.id ? satu('Produk', p.id) : null;
      if (p.id && !lama) throw galat('NOT_FOUND', 'Produk tidak ditemukan.');
      var kode = str(p.kode).toUpperCase() || ('PRD-' + pad(nomorBaru('PRD', 'all', 4), 4));
      if (semuaP.some(function (x) { return str(x.kode).toUpperCase() === kode && x.id !== p.id; })) throw galat('VALIDATION', 'Kode/barcode ' + kode + ' sudah dipakai produk lain.', { kode: 'Kode sudah dipakai.' });
      var data = { kode: kode, nama: str(p.nama), kategori: str(p.kategori), merek: str(p.merek), satuan_dasar: str(p.satuan_dasar), stok_minimum: Math.max(0, num(p.stok_minimum)),
        status_aktif: p.status_aktif === undefined ? 1 : (num(p.status_aktif) ? 1 : 0), deskripsi: str(p.deskripsi).slice(0, 500), diubah: waktu(ctx.now) };
      if (p._foto) data.link_foto_drive = p._foto.id;
      var id;
      if (lama) { id = lama.id; db().update('Produk', id, data); }
      else { id = uid('P'); data.id = id; data.dibuat = waktu(ctx.now); data.link_foto_drive = data.link_foto_drive || ''; db().insert('Produk', [data]); }
      // Satuan & harga: hanya Owner yang boleh mengubah (RBAC matriks)
      var lamaSat = semua('Satuan_Harga').filter(function (s) { return s.kode_produk === id; });
      if (owner || !lama) {
        var sat = (p.satuan || []).filter(function (s) { return str(s.nama_satuan); });
        if (!sat.length) sat = [{ nama_satuan: data.satuan_dasar, isi_per_satuan: 1, harga_eceran: 0 }];
        var nama = {};
        sat.forEach(function (s, i) {
          var nm = str(s.nama_satuan).toLowerCase(); if (nama[nm]) throw galat('VALIDATION', 'Nama satuan "' + s.nama_satuan + '" ganda.'); nama[nm] = 1;
          if (!(num(s.isi_per_satuan) > 0)) throw galat('VALIDATION', 'Isi per satuan "' + s.nama_satuan + '" harus lebih dari 0.');
          if (num(s.harga_eceran) < 0 || num(s.harga_grosir) < 0) throw galat('VALIDATION', 'Harga tidak boleh negatif.');
          if (!owner) { s.harga_eceran = 0; s.harga_grosir = 0; }
        });
        var pakaiId = {};
        sat.forEach(function (s, i) {
          var cocok = lamaSat.filter(function (l) { return !pakaiId[l.id] && (l.id === s.id || str(l.nama_satuan).toLowerCase() === str(s.nama_satuan).toLowerCase()); })[0];
          var row = { kode_produk: id, nama_satuan: str(s.nama_satuan), isi_per_satuan: num(s.isi_per_satuan), harga_eceran: Math.round(num(s.harga_eceran)), harga_grosir: Math.round(num(s.harga_grosir)), min_qty_grosir: num(s.min_qty_grosir), urut: i };
          if (cocok) { pakaiId[cocok.id] = 1; db().update('Satuan_Harga', cocok.id, row); } else { row.id = uid('SAT'); db().insert('Satuan_Harga', [row]); }
        });
        lamaSat.forEach(function (l) { if (!pakaiId[l.id]) db().update('Satuan_Harga', l.id, { kode_produk: '_hapus_' + id, urut: 99 }); });
      }
      log(ctx, lama ? 'produk.ubah' : 'produk.tambah', { id: id, nama: data.nama });
      return { id: id, kode: kode };
    } });

  aksi('produk.status', { roles: ['OWNER', 'GUDANG'], tulis: true, fn: function (ctx, p) {
    var x = satu('Produk', p.id); if (!x) throw galat('NOT_FOUND', 'Produk tidak ditemukan.');
    db().update('Produk', p.id, { status_aktif: num(p.status_aktif) ? 1 : 0, diubah: waktu(ctx.now) });
    log(ctx, 'produk.status', { id: p.id, aktif: num(p.status_aktif) }); return { id: p.id };
  } });

  aksi('diskon.list', { roles: SEMUA, fn: function () {
    return semua('Diskon').map(function (d) { return { id: d.id, kode: d.kode, nama: d.nama, jenis: d.jenis, nilai: num(d.nilai), berlaku_untuk: d.berlaku_untuk, target: str(d.target), min_belanja: num(d.min_belanja), tgl_mulai: str(d.tgl_mulai), tgl_akhir: str(d.tgl_akhir), status_aktif: num(d.status_aktif), otomatis: num(d.otomatis), berlaku: Hitung.diskonBerlaku(d, hari()) }; });
  } });
  aksi('diskon.simpan', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    wajib(p, ['nama', 'jenis', 'nilai', 'berlaku_untuk']);
    if (['persen', 'nominal'].indexOf(p.jenis) < 0) throw galat('VALIDATION', 'Jenis diskon harus persen atau nominal.');
    if (['produk', 'kategori', 'nota'].indexOf(p.berlaku_untuk) < 0) throw galat('VALIDATION', 'Cakupan diskon tidak dikenal.');
    if (p.jenis === 'persen' && (num(p.nilai) <= 0 || num(p.nilai) > 100)) throw galat('VALIDATION', 'Persen diskon 1–100.');
    if (p.berlaku_untuk !== 'nota' && !str(p.target)) throw galat('VALIDATION', 'Pilih produk/kategori sasaran.');
    if (p.tgl_mulai && p.tgl_akhir && str(p.tgl_akhir) < str(p.tgl_mulai)) throw galat('VALIDATION', 'Tanggal akhir sebelum tanggal mulai.');
    var row = { kode: str(p.kode).toUpperCase() || 'PROMO' + pad(nomorBaru('DSK', 'all', 3), 3), nama: str(p.nama), jenis: p.jenis, nilai: num(p.nilai), berlaku_untuk: p.berlaku_untuk,
      target: str(p.target), min_belanja: num(p.min_belanja), tgl_mulai: str(p.tgl_mulai), tgl_akhir: str(p.tgl_akhir), status_aktif: num(p.status_aktif === undefined ? 1 : p.status_aktif) ? 1 : 0, otomatis: num(p.otomatis === undefined ? 1 : p.otomatis) ? 1 : 0 };
    if (p.id && satu('Diskon', p.id)) db().update('Diskon', p.id, row); else { row.id = uid('DSK'); db().insert('Diskon', [row]); }
    log(ctx, 'diskon.simpan', row); return { id: p.id || row.id };
  } });
  aksi('diskon.hapus', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    if (!satu('Diskon', p.id)) throw galat('NOT_FOUND', 'Diskon tidak ditemukan.');
    db().update('Diskon', p.id, { status_aktif: 0, tgl_akhir: tambahHari(hari(), -1) }); log(ctx, 'diskon.hapus', { id: p.id }); return { id: p.id };
  } });

  /* ==================================================================
   * AKSI: PELANGGAN
   * ================================================================== */
  function sisaPiutangPelanggan(idPel, kecuali) {
    var t = 0; semua('Piutang').forEach(function (x) { if (x.id_pelanggan === idPel && (x.status === 'Belum Lunas' || x.status === 'Sebagian') && x.id !== kecuali) t += num(x.sisa); }); return t;
  }
  aksi('pelanggan.list', { roles: ['OWNER', 'KASIR'], fn: function () {
    var sisa = {}; semua('Piutang').forEach(function (x) { if (x.status === 'Belum Lunas' || x.status === 'Sebagian') sisa[x.id_pelanggan] = (sisa[x.id_pelanggan] || 0) + num(x.sisa); });
    return semua('Pelanggan').map(function (c) { return { id: c.id, nama: str(c.nama), no_hp: hp08(c.no_hp), alamat: str(c.alamat), batas_piutang: num(c.batas_piutang), kelompok: str(c.kelompok), tag: str(c.tag), opt_out: num(c.opt_out), status_wa: str(c.status_wa), catatan: str(c.catatan), sisa_piutang: sisa[c.id] || 0 }; })
      .sort(function (a, b) { return a.nama.localeCompare(b.nama); });
  } });
  function simpanPelanggan(ctx, p, owner) {
    wajib(p, ['nama']);
    if (str(p.no_hp) && !hpValid(p.no_hp)) throw galat('VALIDATION', 'Nomor HP tidak valid (contoh 081234567890).', { no_hp: 'Format 08xxxxxxxxxx' });
    var hp = str(p.no_hp) ? hp08(p.no_hp) : '';
    if (hp && semua('Pelanggan').some(function (c) { return hp08(c.no_hp) === hp && c.id !== p.id; })) throw galat('VALIDATION', 'Nomor HP sudah terdaftar untuk pelanggan lain.', { no_hp: 'Sudah terdaftar' });
    var row = { nama: str(p.nama), no_hp: hp, alamat: str(p.alamat), kelompok: str(p.kelompok), tag: str(p.tag), catatan: str(p.catatan) };
    if (owner) { row.batas_piutang = Math.max(0, num(p.batas_piutang)); row.opt_out = num(p.opt_out) ? 1 : 0; }
    if (p.id) {
      if (!owner) throw galat('FORBIDDEN', 'Hanya Owner yang dapat mengubah data pelanggan.');
      if (!satu('Pelanggan', p.id)) throw galat('NOT_FOUND', 'Pelanggan tidak ditemukan.');
      db().update('Pelanggan', p.id, row); return p.id;
    }
    row.id = uid('PLG'); row.dibuat = waktu(ctx.now); row.status_wa = ''; if (!owner) { row.batas_piutang = num(setelan().batas_piutang_default); row.opt_out = 0; }
    if (row.batas_piutang === undefined) row.batas_piutang = num(setelan().batas_piutang_default);
    db().insert('Pelanggan', [row]); return row.id;
  }
  aksi('pelanggan.simpan', { roles: ['OWNER', 'KASIR'], tulis: true, fn: function (ctx, p) {
    var id = simpanPelanggan(ctx, p, ctx.u.peran === 'OWNER'); log(ctx, 'pelanggan.simpan', { id: id, nama: p.nama }); return { id: id };
  } });
  aksi('pelanggan.hapus', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    var c = satu('Pelanggan', p.id); if (!c) throw galat('NOT_FOUND', 'Pelanggan tidak ditemukan.');
    if (sisaPiutangPelanggan(p.id) > 0) throw galat('VALIDATION', 'Pelanggan masih memiliki piutang.');
    db().update('Pelanggan', p.id, { nama: str(c.nama) + ' (dihapus)', no_hp: '', opt_out: 1, tag: 'dihapus' }); log(ctx, 'pelanggan.hapus', { id: p.id }); return { id: p.id };
  } });

  /* ==================================================================
   * AKSI: TRANSAKSI POS (F-01 … F-12)
   * ================================================================== */
  aksi('transaksi.simpan', { roles: ['OWNER', 'KASIR'], tulis: true,
    sebelum: function (ctx, p) {                         // unggah bukti bayar non-tunai ke Drive (di luar lock)
      (p.pembayaran || []).forEach(function (b, i) { if (b.bukti && String(b.bukti).indexOf('data:image/') === 0) { b.link_bukti = E().simpanBerkas('BUKTI', b.bukti, 'bukti-' + (b.metode || '') + '-' + i).id; } delete b.bukti; });
    },
    fn: function (ctx, p) {
      var u = ctx.u, s = setelan();
      if (p.klien_id) { var ada = semua('Transaksi').filter(function (t) { return t.klien_id === p.klien_id; })[0]; if (ada) return { no_nota: ada.no_nota, nota: bangunNota(ada.no_nota), ulang: true }; }
      if (!p.items || !p.items.length) throw galat('VALIDATION', 'Keranjang masih kosong.');
      var sh = shiftAktif(u);
      if (!sh && u.peran === 'KASIR') throw galat('SHIFT_TUTUP', 'Buka shift terlebih dahulu sebelum menerima pembayaran.');
      var pm = petaProdukHitung(), diskonList = semua('Diskon');
      p.items.forEach(function (it) { var pr = pm[it.kode_produk]; if (!pr || !pr.status_aktif) throw galat('VALIDATION', 'Produk tidak aktif/tidak ditemukan: ' + (it.nama || it.kode_produk)); });
      var h = Hitung.keranjang(p.items, pm, diskonList, { tanggal: hari(ctx.now), diskon_nota: p.diskon_nota });
      if (h.galat.length) throw galat('VALIDATION', h.galat.join(' '));
      var otorisasi = null;
      if (u.peran === 'KASIR' && h.persen_manual > num(s.batas_diskon_kasir) + 1e-9) {
        otorisasi = cekPinOwner(p.pin_owner);
        if (!otorisasi) throw galat('BUTUH_OTORISASI', 'Diskon manual ' + h.persen_manual + '% melebihi batas kasir ' + num(s.batas_diskon_kasir) + '%. Masukkan PIN Owner.');
      }
      // pembayaran
      var bayar = (p.pembayaran || []).filter(function (b) { return num(b.nominal) > 0 && b.metode !== 'piutang'; });
      bayar.forEach(function (b) { if (['tunai', 'qris', 'ewallet', 'transfer'].indexOf(b.metode) < 0) throw galat('VALIDATION', 'Metode bayar tidak dikenal: ' + b.metode); });
      var pb = Hitung.pembayaran(h.total, bayar);
      if (pb.galat.length) throw galat('VALIDATION', pb.galat.join(' '));
      // pelanggan (wajib untuk piutang)
      var idPel = str(p.id_pelanggan), pel = null;
      if (!idPel && p.pelanggan_baru && str(p.pelanggan_baru.nama)) idPel = simpanPelanggan(ctx, p.pelanggan_baru, u.peran === 'OWNER');
      if (idPel) { pel = satu('Pelanggan', idPel); if (!pel) throw galat('VALIDATION', 'Pelanggan tidak ditemukan.'); }
      var jt = '';
      if (pb.kurang > 0) {
        if (!pel) throw galat('VALIDATION', 'Pembayaran kurang ' + rp(pb.kurang) + '. Pilih pelanggan untuk mencatat piutang.', { pelanggan: 'Wajib untuk piutang' });
        jt = str(p.jatuh_tempo) || tambahHari(hari(ctx.now), num(s.jatuh_tempo_hari) || 30);
        if (jt < hari(ctx.now)) throw galat('VALIDATION', 'Tanggal jatuh tempo tidak boleh sebelum hari ini.');
        var total = sisaPiutangPelanggan(idPel) + pb.kurang, batas = num(pel.batas_piutang);
        if (total > batas && !otorisasi) {
          otorisasi = cekPinOwner(p.pin_owner);
          if (!otorisasi) throw galat('BUTUH_OTORISASI', 'Piutang ' + str(pel.nama) + ' menjadi ' + rp(total) + ', melebihi batas ' + rp(batas) + '. Masukkan PIN Owner untuk menyetujui.');
        }
      }
      // nomor nota unik (di dalam lock — F-08)
      var nn = HOOK.nomorNota ? HOOK.nomorNota(ctx, p) : { no: 'TRX-' + E().fmt(ctx.now, 'yyyyMMdd') + '-' + pad(nomorBaru('TRX', E().fmt(ctx.now, 'yyyyMMdd')), 3) }, no = nn.no;
      var tgl = HOOK.waktuNota ? HOOK.waktuNota(ctx, p) : waktu(ctx.now), hppTotal = 0, itemRows = [], paksa = !!(p.instan || p.offline);
      h.baris.forEach(function (b) {
        var hpp = potongStok(ctx, b.kode_produk, b.qty * b.isi, no, b.nama + ' (' + b.satuan + ')', paksa); hppTotal += hpp;
        itemRows.push({ id: uid('ITM'), no_nota: no, kode_produk: b.kode_produk, nama_produk: b.nama, satuan: b.satuan, isi: b.isi, qty: b.qty, harga: b.harga, diskon_item: b.diskon_item, subtotal: b.subtotal, hpp: hpp });
      });
      var status = pb.kurang > 0 ? (pb.terbayar > 0 ? 'Sebagian' : 'Piutang') : 'Lunas';
      var kode = kodeVerifikasi(no, h.total);
      var dinfo = { auto: h.diskon_auto, manual: h.diskon_manual, nota_auto: h.diskon_nota_auto, nota_manual: h.diskon_nota_manual, promo_nota: h.promo_nota, persen_manual: h.persen_manual, otorisasi: otorisasi ? otorisasi.nama : '' };
      db().insert('Transaksi', [{ id: no, no_nota: no, tanggal: tgl, kasir: u.id, nama_kasir: u.nama, id_pelanggan: idPel, nama_pelanggan: pel ? str(pel.nama) : 'Umum', tipe: 'offline',
        subtotal: h.bruto, diskon: h.total_diskon, total: h.total, dibayar: pb.tunai + pb.non_tunai, kembalian: pb.kembalian, status: status, shift_id: sh ? sh.id : '',
        catatan: str(p.catatan).slice(0, 300), kode_verifikasi: kode, diskon_info: JSON.stringify(dinfo), klien_id: str(p.klien_id), alasan_batal: '', no_offline: str(nn.sementara || ''), ongkir: 0, biaya_layanan: 0, total_retur: 0 }]);
      db().insert('Transaksi_Item', itemRows);
      var payRows = bayar.map(function (b) {
        var nominal = b.metode === 'tunai' ? pb.tunai_dipakai : Math.round(num(b.nominal));
        return { id: uid('PAY'), no_nota: no, tanggal: tgl, metode: b.metode, nominal: nominal, no_referensi: str(b.no_referensi), link_bukti_drive: str(b.link_bukti), kasir: u.id, shift_id: sh ? sh.id : '', jenis: 'penjualan' };
      }).filter(function (r) { return r.nominal > 0; });
      if (payRows.length) db().insert('Pembayaran', payRows);
      if (pb.kurang > 0) {
        db().insert('Piutang', [{ id: 'PIU-' + no.slice(4), no_nota: no, id_pelanggan: idPel, tgl: tgl, tgl_jatuh_tempo: jt, total_tagihan: pb.kurang, sudah_dibayar: 0, sisa: pb.kurang, status: 'Belum Lunas', catatan: otorisasi ? 'Disetujui ' + otorisasi.nama : '' }]);
        kirimNotif(ctx, 'PIUTANG_BARU', { nama: pel.nama, hp: pel.no_hp }, { nota: no, sisa: rp(pb.kurang), jatuhTempo: jt }, no);
      }
      if (p.hold_id && satu('Hold_Bill', p.hold_id)) db().update('Hold_Bill', p.hold_id, { data: '', nama: '_selesai_', total: 0 });
      if (pel && pel.no_hp) kirimNotif(ctx, 'TRANSAKSI_SELESAI', { nama: pel.nama, hp: pel.no_hp }, { nota: no, total: rp(h.total), link: urlVerifikasi(s, no, kode) }, no);
      log(ctx, 'transaksi.simpan', { no: no, total: h.total, status: status, otorisasi: otorisasi ? otorisasi.nama : '', hpp: hppTotal, instan: paksa ? 1 : 0 });
      return { no_nota: no, nota: bangunNota(no), nota_seq: nn.seq || null, diganti: !!nn.diganti };
    } });

  aksi('transaksi.detail', { roles: SEMUA, fn: function (ctx, p) {
    var n = bangunNota(str(p.no_nota));
    if (ctx.u.peran === 'GUDANG' && n.tipe !== 'online') throw galat('FORBIDDEN', 'Tidak ada akses.');
    n.dokumen = semua('DE_Dokumen').filter(function (d) { return d.no_nota === n.no_nota && d.status === 'TERBIT'; }).map(function (d) { return { id: d.id, jenis: d.jenis, nomor: d.nomor, url: d.url }; });
    return n;
  } });

  function filterTransaksi(ctx, p) {
    var dari = str(p.dari) || tambahHari(hari(), -6), sampai = str(p.sampai) || hari(), q = str(p.q).toLowerCase();
    var bayar = {}; semua('Pembayaran').forEach(function (b) { if (b.jenis !== 'cicilan') (bayar[b.no_nota] = bayar[b.no_nota] || []).push(b.metode); });
    return semua('Transaksi').filter(function (t) {
      var d = str(t.tanggal).slice(0, 10);
      if (d < dari || d > sampai) return false;
      if (ctx.u.peran === 'KASIR' && t.kasir !== ctx.u.id) return false;
      if (p.kasir && t.kasir !== p.kasir) return false;
      if (p.status && t.status !== p.status) return false;
      if (p.tipe && t.tipe !== p.tipe) return false;
      var m = bayar[t.no_nota] || []; if (t.status === 'Piutang' || t.status === 'Sebagian') m = m.concat(['piutang']);
      if (p.metode && m.indexOf(p.metode) < 0) return false;
      if (q && (str(t.no_nota) + ' ' + str(t.nama_pelanggan) + ' ' + str(t.nama_kasir)).toLowerCase().indexOf(q) < 0) return false;
      t._metode = m; return true;
    });
  }
  aksi('transaksi.list', { roles: ['OWNER', 'KASIR'], fn: function (ctx, p) {
    return filterTransaksi(ctx, p).sort(function (a, b) { return str(b.tanggal) < str(a.tanggal) ? -1 : 1; }).slice(0, num(p.batas) || 300).map(function (t) {
      return { no_nota: t.no_nota, tanggal: str(t.tanggal), kasir: str(t.nama_kasir), pelanggan: str(t.nama_pelanggan), tipe: t.tipe, total: num(t.total), status: t.status, metode: t._metode };
    });
  } });

  aksi('transaksi.batal', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    var t = satu('Transaksi', str(p.no_nota)); if (!t) throw galat('NOT_FOUND', 'Nota tidak ditemukan.');
    if (t.status === 'Batal' || t.status === 'Dibatalkan') throw galat('VALIDATION', 'Nota sudah dibatalkan.');
    if (!str(p.alasan)) throw galat('VALIDATION', 'Alasan pembatalan wajib diisi.', { alasan: 'Wajib' });
    var cicil = semua('Piutang').filter(function (x) { return x.no_nota === t.no_nota && num(x.sudah_dibayar) > 0; });
    if (cicil.length) throw galat('VALIDATION', 'Nota memiliki cicilan piutang. Hapuskan/selesaikan piutang terlebih dahulu.');
    kembalikanStok(ctx, t.no_nota, 'Batal: ' + str(p.alasan));
    db().update('Transaksi', t.id, { status: 'Batal', alasan_batal: str(p.alasan) + ' — ' + ctx.u.nama });
    semua('Piutang').forEach(function (x) { if (x.no_nota === t.no_nota) db().update('Piutang', x.id, { status: 'Dibatalkan', sisa: 0 }); });
    semua('Pesanan_Online').forEach(function (x) { if (x.no_nota === t.no_nota && x.status !== 'Dibatalkan') db().update('Pesanan_Online', x.id, { status: 'Dibatalkan', stok_dipotong: 0, diubah: waktu(ctx.now) }); });
    log(ctx, 'transaksi.batal', { no: t.no_nota, alasan: p.alasan }); return { no_nota: t.no_nota };
  } });

  /* Hold bill (F-05) — disimpan di server agar bisa dilanjutkan kasir lain */
  aksi('hold.list', { roles: ['OWNER', 'KASIR'], fn: function () {
    return semua('Hold_Bill').filter(function (h) { return h.nama !== '_selesai_' && str(h.data); }).map(function (h) { return { id: h.id, nama: str(h.nama), kasir: str(h.nama_kasir), total: num(h.total), waktu: str(h.waktu), data: jsonP(h.data, {}) }; })
      .sort(function (a, b) { return a.waktu < b.waktu ? 1 : -1; });
  } });
  aksi('hold.simpan', { roles: ['OWNER', 'KASIR'], tulis: true, fn: function (ctx, p) {
    if (!p.data || !p.data.items || !p.data.items.length) throw galat('VALIDATION', 'Keranjang kosong, tidak ada yang disimpan.');
    var row = { nama: str(p.nama) || 'Bill ' + E().fmt(ctx.now, 'HH:mm'), kasir: ctx.u.id, nama_kasir: ctx.u.nama, data: JSON.stringify(p.data), total: num(p.total), waktu: waktu(ctx.now) };
    if (p.id && satu('Hold_Bill', p.id)) db().update('Hold_Bill', p.id, row); else { row.id = uid('HLD'); db().insert('Hold_Bill', [row]); }
    return { id: p.id || row.id };
  } });
  aksi('hold.hapus', { roles: ['OWNER', 'KASIR'], tulis: true, fn: function (ctx, p) { if (satu('Hold_Bill', p.id)) db().update('Hold_Bill', p.id, { data: '', nama: '_selesai_' }); return { id: p.id }; } });

  /* ==================================================================
   * AKSI: PIUTANG (F-11 … F-16)
   * ================================================================== */
  function barisPiutang(x, pelMap, today) {
    var c = pelMap[x.id_pelanggan] || {}, h = str(x.tgl_jatuh_tempo) ? selisihHari(x.tgl_jatuh_tempo, today) : null, aktif = x.status === 'Belum Lunas' || x.status === 'Sebagian';
    return { id: x.id, no_nota: x.no_nota, id_pelanggan: x.id_pelanggan, pelanggan: str(c.nama) || '-', no_hp: hp08(c.no_hp), kelompok: str(c.kelompok), tgl: str(x.tgl), jatuh_tempo: str(x.tgl_jatuh_tempo),
      total: num(x.total_tagihan), dibayar: num(x.sudah_dibayar), sisa: num(x.sisa), status: x.status, catatan: str(x.catatan), hari_lagi: h, terlambat: aktif && h !== null && h < 0, tempo: aktif && h !== null && h <= 3 };
  }
  aksi('piutang.list', { roles: ['OWNER', 'KASIR'], fn: function (ctx, p) {
    var today = hari(), pelMap = {}; semua('Pelanggan').forEach(function (c) { pelMap[c.id] = c; });
    var all = semua('Piutang').map(function (x) { return barisPiutang(x, pelMap, today); });
    var aktif = all.filter(function (x) { return x.status === 'Belum Lunas' || x.status === 'Sebagian'; }), pel = {}, total = 0, tempo = 0;
    aktif.forEach(function (x) { total += x.sisa; if (x.tempo) tempo += x.sisa; pel[x.id_pelanggan] = 1; });
    var trenMap = {}, dari = tambahHari(today, -29);
    semua('Piutang').forEach(function (x) { var d = str(x.tgl).slice(0, 10); if (d >= dari && x.status !== 'Dibatalkan') trenMap[d] = (trenMap[d] || 0) + num(x.total_tagihan); });
    return { ringkasan: { total: total, jatuh_tempo: tempo, pelanggan: Object.keys(pel).length, jumlah: aktif.length },
      daftar: all.sort(function (a, b) { var ra = a.status === 'Lunas' || a.status === 'Dihapuskan' || a.status === 'Dibatalkan' ? 1 : 0, rb = b.status === 'Lunas' || b.status === 'Dihapuskan' || b.status === 'Dibatalkan' ? 1 : 0; return ra - rb || (a.jatuh_tempo < b.jatuh_tempo ? -1 : 1); }) };
  } });
  aksi('piutang.detail', { roles: ['OWNER', 'KASIR'], fn: function (ctx, p) {
    var x = satu('Piutang', p.id); if (!x) throw galat('NOT_FOUND', 'Piutang tidak ditemukan.');
    var pelMap = {}; semua('Pelanggan').forEach(function (c) { pelMap[c.id] = c; });
    var d = barisPiutang(x, pelMap, hari());
    d.cicilan = semua('Pembayaran_Piutang').filter(function (c) { return c.id_piutang === x.id; }).map(function (c) { return { id: c.id, tanggal: str(c.tanggal), nominal: num(c.nominal), metode: c.metode, no_referensi: str(c.no_referensi), kasir: str(c.kasir) }; });
    d.batas_piutang = num((pelMap[x.id_pelanggan] || {}).batas_piutang);
    return d;
  } });
  aksi('piutang.cicil', { roles: ['OWNER', 'KASIR'], tulis: true, fn: function (ctx, p) {
    var x = satu('Piutang', p.id); if (!x) throw galat('NOT_FOUND', 'Piutang tidak ditemukan.');
    if (x.status !== 'Belum Lunas' && x.status !== 'Sebagian') throw galat('VALIDATION', 'Piutang ini sudah ' + x.status + '.');
    var n = Math.round(num(p.nominal)), sisa = num(x.sisa);
    if (!(n > 0)) throw galat('VALIDATION', 'Nominal cicilan harus lebih dari 0.', { nominal: 'Isi nominal' });
    if (n > sisa) throw galat('VALIDATION', 'Nominal melebihi sisa tagihan ' + rp(sisa) + '.', { nominal: 'Maks ' + rp(sisa) });
    if (['tunai', 'qris', 'ewallet', 'transfer'].indexOf(p.metode) < 0) throw galat('VALIDATION', 'Pilih metode pembayaran.');
    var sh = shiftAktif(ctx.u); if (!sh && ctx.u.peran === 'KASIR' && p.metode === 'tunai') throw galat('SHIFT_TUTUP', 'Buka shift dahulu untuk menerima cicilan tunai.');
    var baruSisa = sisa - n, dibayar = num(x.sudah_dibayar) + n, status = baruSisa <= 0 ? 'Lunas' : 'Sebagian', tgl = waktu(ctx.now);
    db().update('Piutang', x.id, { sudah_dibayar: dibayar, sisa: baruSisa, status: status });
    var idc = uid('CCL');
    db().insert('Pembayaran_Piutang', [{ id: idc, id_piutang: x.id, tanggal: tgl, nominal: n, metode: p.metode, no_referensi: str(p.no_referensi), kasir: ctx.u.nama, shift_id: sh ? sh.id : '' }]);
    db().insert('Pembayaran', [{ id: uid('PAY'), no_nota: x.no_nota, tanggal: tgl, metode: p.metode, nominal: n, no_referensi: str(p.no_referensi), link_bukti_drive: '', kasir: ctx.u.id, shift_id: sh ? sh.id : '', jenis: 'cicilan' }]);
    var t = satu('Transaksi', x.no_nota); if (t && status === 'Lunas') db().update('Transaksi', t.id, { status: 'Lunas' });
    var pel = satu('Pelanggan', x.id_pelanggan) || {};
    kirimNotif(ctx, 'CICILAN_DITERIMA', { nama: pel.nama, hp: pel.no_hp }, { nota: x.no_nota, nominal: rp(n), sisa: rp(baruSisa) }, x.id);
    log(ctx, 'piutang.cicil', { id: x.id, nominal: n, metode: p.metode, sisa: baruSisa });
    return { id: x.id, id_cicilan: idc, sisa: baruSisa, status: status, kwitansi: { TANGGAL: tgl, PELANGGAN: str(pel.nama), NOTA: x.no_nota, KASIR: ctx.u.nama, TAGIHAN: num(x.total_tagihan), NOMINAL: n, METODE: LABEL_METODE[p.metode], TERBAYAR: dibayar, SISA: baruSisa, STATUS: status.toUpperCase() } };
  } });
  aksi('piutang.hapuskan', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    var x = satu('Piutang', p.id); if (!x) throw galat('NOT_FOUND', 'Piutang tidak ditemukan.');
    if (!str(p.alasan)) throw galat('VALIDATION', 'Alasan penghapusan wajib diisi.', { alasan: 'Wajib' });
    db().update('Piutang', x.id, { status: 'Dihapuskan', catatan: 'Dihapuskan ' + rp(x.sisa) + ': ' + str(p.alasan) + ' (' + ctx.u.nama + ')', sisa: 0 });
    log(ctx, 'piutang.hapuskan', { id: x.id, sisa: num(x.sisa), alasan: p.alasan }); return { id: x.id };
  } });
  aksi('piutang.ubah', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    var x = satu('Piutang', p.id); if (!x) throw galat('NOT_FOUND', 'Piutang tidak ditemukan.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(str(p.tgl_jatuh_tempo))) throw galat('VALIDATION', 'Tanggal jatuh tempo tidak valid.');
    db().update('Piutang', x.id, { tgl_jatuh_tempo: str(p.tgl_jatuh_tempo) });
    if (p.batas_piutang !== undefined && satu('Pelanggan', x.id_pelanggan)) db().update('Pelanggan', x.id_pelanggan, { batas_piutang: Math.max(0, num(p.batas_piutang)) });
    log(ctx, 'piutang.ubah', { id: x.id, jatuh_tempo: p.tgl_jatuh_tempo, batas: p.batas_piutang }); return { id: x.id };
  } });

  /* ==================================================================
   * AKSI: STOK & GUDANG (F-19 … F-21)
   * ================================================================== */
  aksi('stok.list', { roles: SEMUA, fn: function (ctx, p) {
    var today = hari(), bat = petaBatch(), list = produkLengkap({ semua: true }).filter(function (x) { return x.status_aktif || x.stok > 0; });
    list.forEach(function (x) {
      x.batch = urutFifo(bat[x.id] || []).map(function (b) { var e = str(b.tgl_kedaluwarsa); return { id: b.id, kode_batch: str(b.kode_batch), tgl_masuk: str(b.tgl_masuk).slice(0, 10), exp: e, hari_exp: e ? selisihHari(e, today) : null, awal: num(b.jumlah_awal), sisa: num(b.jumlah_sisa), harga_beli: ctx.u.peran === 'KASIR' ? undefined : num(b.harga_beli), supplier: str(b.supplier) }; });
      x.kapasitas = 0; x.batch.forEach(function (b) { if (b.sisa > 0) x.kapasitas += b.awal; });
      if (!x.kapasitas && x.batch.length) x.kapasitas = x.batch[x.batch.length - 1].awal;
    });
    var r = { menipis: 0, habis: 0, segera_exp: 0, total: list.length, nilai: 0 };
    list.forEach(function (x) { if (x.status_stok === 'Menipis') r.menipis++; if (x.status_stok === 'Habis') r.habis++; if (x.hari_exp !== null && x.hari_exp <= 30) r.segera_exp++; if (ctx.u.peran !== 'KASIR') x.batch.forEach(function (b) { r.nilai += b.sisa * (b.harga_beli || 0); }); });
    r.nilai = Math.round(r.nilai);
    return { ringkasan: r, produk: list };
  } });
  aksi('stok.mutasi', { roles: ['OWNER', 'GUDANG'], fn: function (ctx, p) {
    var dari = str(p.dari) || tambahHari(hari(), -30), sampai = str(p.sampai) || hari(), nama = {};
    semua('Produk').forEach(function (x) { nama[x.id] = { nama: str(x.nama), satuan: str(x.satuan_dasar) }; });
    var bt = {}; semua('Batch_Stok').forEach(function (b) { bt[b.id] = str(b.kode_batch); });
    return semua('Mutasi_Stok').filter(function (m) { var d = str(m.tanggal).slice(0, 10); return d >= dari && d <= sampai && (!p.kode_produk || m.kode_produk === p.kode_produk) && (!p.jenis || m.jenis === p.jenis); })
      .sort(function (a, b) { return str(a.tanggal) < str(b.tanggal) ? 1 : -1; }).slice(0, 500)
      .map(function (m) { var n = nama[m.kode_produk] || {}; return { id: m.id, tanggal: str(m.tanggal), produk: n.nama || m.kode_produk, satuan: n.satuan || '', kode_batch: bt[m.kode_batch] || str(m.kode_batch), jenis: m.jenis, jumlah: num(m.jumlah), ref: str(m.ref), catatan: str(m.catatan), user: str(m.user) }; });
  } });
  aksi('stok.masuk', { roles: ['OWNER', 'GUDANG'], tulis: true, fn: function (ctx, p) {
    var items = p.items || [p], sat = petaSatuan(), hasil = [];
    items.forEach(function (it, i) {
      var pr = satu('Produk', it.kode_produk); if (!pr) throw galat('VALIDATION', 'Produk baris ' + (i + 1) + ' tidak ditemukan.');
      var s = (sat[pr.id] || []).filter(function (x) { return str(x.nama_satuan).toLowerCase() === str(it.satuan || pr.satuan_dasar).toLowerCase(); })[0] || { isi_per_satuan: 1, nama_satuan: pr.satuan_dasar };
      var qty = num(it.qty); if (!(qty > 0)) throw galat('VALIDATION', 'Jumlah ' + pr.nama + ' harus lebih dari 0.');
      var exp = str(it.tgl_kedaluwarsa); if (exp && !/^\d{4}-\d{2}-\d{2}$/.test(exp)) throw galat('VALIDATION', 'Tanggal kedaluwarsa ' + pr.nama + ' tidak valid.');
      if (exp && exp <= hari(ctx.now)) throw galat('VALIDATION', 'Tanggal kedaluwarsa ' + pr.nama + ' sudah lewat.');
      var base = qty * num(s.isi_per_satuan), hb = num(it.harga_beli) / (num(s.isi_per_satuan) || 1);
      var kb = str(it.kode_batch).toUpperCase() || ('BTH-' + E().fmt(ctx.now, 'yyyy') + '-' + pad(nomorBaru('BTH', E().fmt(ctx.now, 'yyyy'), 3), 3));
      var id = uid('BAT');
      db().insert('Batch_Stok', [{ id: id, kode_batch: kb, kode_produk: pr.id, tgl_masuk: waktu(ctx.now), tgl_kedaluwarsa: exp, jumlah_awal: base, jumlah_sisa: base, harga_beli: Math.round(hb * 100) / 100, supplier: str(it.supplier || p.supplier), user: ctx.u.nama }]);
      db().insert('Mutasi_Stok', [{ id: uid('MUT'), tanggal: waktu(ctx.now), kode_produk: pr.id, kode_batch: id, jenis: 'masuk', jumlah: base, ref: str(p.ref || it.ref) || kb, catatan: str(it.catatan || p.catatan), user: ctx.u.nama }]);
      hasil.push({ id: id, kode_batch: kb, produk: pr.nama, jumlah: base });
    });
    log(ctx, 'stok.masuk', hasil); return { batch: hasil };
  } });
  aksi('stok.opname', { roles: ['OWNER', 'GUDANG'], tulis: true, fn: function (ctx, p) {
    var items = p.items || [p], hasil = [];
    items.forEach(function (it) {
      var fisik = num(it.jumlah_fisik); if (fisik < 0) throw galat('VALIDATION', 'Jumlah fisik tidak boleh negatif.');
      var b = it.id_batch ? satu('Batch_Stok', it.id_batch) : null;
      if (it.id_batch && !b) throw galat('NOT_FOUND', 'Batch tidak ditemukan.');
      if (!b) {
        var pr = satu('Produk', it.kode_produk); if (!pr) throw galat('NOT_FOUND', 'Produk tidak ditemukan.');
        if (fisik <= 0) return;
        var id = uid('BAT'); db().insert('Batch_Stok', [{ id: id, kode_batch: 'OPN-' + E().fmt(ctx.now, 'yyyyMMdd'), kode_produk: pr.id, tgl_masuk: waktu(ctx.now), tgl_kedaluwarsa: str(it.tgl_kedaluwarsa), jumlah_awal: fisik, jumlah_sisa: fisik, harga_beli: 0, supplier: 'Opname', user: ctx.u.nama }]);
        db().insert('Mutasi_Stok', [{ id: uid('MUT'), tanggal: waktu(ctx.now), kode_produk: pr.id, kode_batch: id, jenis: 'opname', jumlah: fisik, ref: 'OPNAME', catatan: str(it.catatan), user: ctx.u.nama }]);
        hasil.push({ produk: pr.nama, selisih: fisik }); return;
      }
      var selisih = Math.round((fisik - num(b.jumlah_sisa)) * 1000) / 1000; if (!selisih) return;
      db().update('Batch_Stok', b.id, { jumlah_sisa: fisik });
      db().insert('Mutasi_Stok', [{ id: uid('MUT'), tanggal: waktu(ctx.now), kode_produk: b.kode_produk, kode_batch: b.id, jenis: 'opname', jumlah: selisih, ref: 'OPNAME', catatan: str(it.catatan), user: ctx.u.nama }]);
      hasil.push({ batch: b.kode_batch, selisih: selisih });
    });
    log(ctx, 'stok.opname', hasil); return { hasil: hasil };
  } });
  aksi('stok.rusak', { roles: ['OWNER', 'GUDANG'], tulis: true, fn: function (ctx, p) {
    var b = satu('Batch_Stok', p.id_batch); if (!b) throw galat('NOT_FOUND', 'Batch tidak ditemukan.');
    var q = num(p.jumlah); if (!(q > 0)) throw galat('VALIDATION', 'Jumlah harus lebih dari 0.');
    if (q > num(b.jumlah_sisa) + 1e-9) throw galat('VALIDATION', 'Jumlah rusak melebihi sisa batch (' + num(b.jumlah_sisa) + ').');
    if (!str(p.catatan)) throw galat('VALIDATION', 'Isi keterangan kerusakan.', { catatan: 'Wajib' });
    db().update('Batch_Stok', b.id, { jumlah_sisa: Math.round((num(b.jumlah_sisa) - q) * 1000) / 1000 });
    db().insert('Mutasi_Stok', [{ id: uid('MUT'), tanggal: waktu(ctx.now), kode_produk: b.kode_produk, kode_batch: b.id, jenis: p.jenis === 'kedaluwarsa' ? 'kedaluwarsa' : 'rusak', jumlah: -q, ref: 'RUSAK', catatan: str(p.catatan), user: ctx.u.nama }]);
    log(ctx, 'stok.rusak', { batch: b.kode_batch, jumlah: q, catatan: p.catatan }); return { id: b.id };
  } });

  /* ==================================================================
   * AKSI: KATALOG PUBLIK & PESANAN ONLINE (F-22, F-23)
   * ================================================================== */
  aksi('publik.katalog', { publik: true, fn: function () {
    var s = setelan(); if (!num(s.katalog_aktif)) return { aktif: false, toko: setelanPublik(s) };
    var list = produkLengkap().filter(function (x) { return x.satuan.some(function (y) { return y.harga_eceran > 0; }); }).map(function (x) {
      return { id: x.id, kode: x.kode, nama: x.nama, kategori: x.kategori, merek: x.merek, foto: x.foto, deskripsi: x.deskripsi, satuan_dasar: x.satuan_dasar,
        satuan: x.satuan.map(function (y) { return { nama_satuan: y.nama_satuan, isi_per_satuan: y.isi_per_satuan, harga_eceran: y.harga_eceran, harga_grosir: y.harga_grosir, min_qty_grosir: y.min_qty_grosir }; }),
        stok: x.stok, tersedia: x.stok > 0 };
    });
    var kat = {}; list.forEach(function (x) { kat[x.kategori] = (kat[x.kategori] || 0) + 1; });
    var urut = str(s.kategori_urut).split(',').map(str);
    var diskon = semua('Diskon').filter(function (d) { return num(d.otomatis) && Hitung.diskonBerlaku(d, hari()); }).map(function (d) { return { nama: d.nama, jenis: d.jenis, nilai: num(d.nilai), berlaku_untuk: d.berlaku_untuk, target: str(d.target), min_belanja: num(d.min_belanja), tgl_mulai: str(d.tgl_mulai), tgl_akhir: str(d.tgl_akhir), status_aktif: 1, otomatis: 1 }; });
    return { aktif: true, toko: setelanPublik(s), produk: list, diskon: diskon, tanggal: hari(),
      kategori: Object.keys(kat).sort(function (a, b) { var ia = urut.indexOf(a), ib = urut.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); }).map(function (k) { return { nama: k, jumlah: kat[k] }; }) };
  } });
  aksi('publik.pesan', { publik: true, tulis: true, fn: function (ctx, p) {
    var s = setelan(); if (!num(s.katalog_aktif)) throw galat('VALIDATION', 'Pemesanan online sedang ditutup.');
    if (str(p.situs)) throw galat('VALIDATION', 'Permintaan ditolak.');                    // honeypot anti-bot
    var b = p.pembeli || {}; wajib(b, ['nama', 'no_hp']);
    if (!hpValid(b.no_hp)) throw galat('VALIDATION', 'Nomor HP/WA tidak valid.', { no_hp: 'Contoh 081234567890' });
    var hp = hp08(b.no_hp), sejamLalu = waktu(new Date(ctx.now.getTime() - 36e5));
    if (semua('Pesanan_Online').filter(function (x) { return hp08(x.no_hp) === hp && str(x.tanggal) >= sejamLalu; }).length >= 3) throw galat('VALIDATION', 'Terlalu banyak pesanan dari nomor ini. Coba lagi nanti atau hubungi toko.');
    if (!p.items || !p.items.length || p.items.length > 40) throw galat('VALIDATION', 'Keranjang kosong.');
    var pm = petaProdukHitung(), h = Hitung.keranjang(p.items.map(function (i) { return { kode_produk: i.kode_produk, satuan: i.satuan, qty: i.qty }; }), pm, semua('Diskon'), { tanggal: hari(ctx.now) });
    if (h.galat.length) throw galat('VALIDATION', h.galat.join(' '));
    h.baris.forEach(function (x) { if (!pm[x.kode_produk].status_aktif) throw galat('VALIDATION', x.nama + ' tidak tersedia.'); if (stokProduk(x.kode_produk) + 1e-9 < x.qty * x.isi) throw galat('STOK', 'Stok ' + x.nama + ' tidak mencukupi.'); });
    var pel = semua('Pelanggan').filter(function (c) { return hp08(c.no_hp) === hp; })[0], idPel;
    if (pel) idPel = pel.id; else { idPel = uid('PLG'); db().insert('Pelanggan', [{ id: idPel, nama: str(b.nama), no_hp: hp, alamat: str(b.alamat), batas_piutang: 0, kelompok: '', tag: 'online', opt_out: 0, status_wa: '', catatan: '', dibuat: waktu(ctx.now) }]); }
    var th = E().fmt(ctx.now, 'yyyy'), no = 'ORD-' + th + '-' + pad(nomorBaru('ORD', th), 3), tgl = waktu(ctx.now), kode = kodeVerifikasi(no, h.total);
    db().insert('Transaksi', [{ id: no, no_nota: no, tanggal: tgl, kasir: '', nama_kasir: 'Online', id_pelanggan: idPel, nama_pelanggan: str(b.nama), tipe: 'online', subtotal: h.bruto, diskon: h.total_diskon, total: h.total, dibayar: 0, kembalian: 0, status: 'Pesanan', shift_id: '', catatan: str(p.catatan).slice(0, 300), kode_verifikasi: kode, diskon_info: JSON.stringify({ auto: h.diskon_auto, nota_auto: h.diskon_nota_auto, promo_nota: h.promo_nota }), klien_id: '', alasan_batal: '' }]);
    db().insert('Transaksi_Item', h.baris.map(function (x) { return { id: uid('ITM'), no_nota: no, kode_produk: x.kode_produk, nama_produk: x.nama, satuan: x.satuan, isi: x.isi, qty: x.qty, harga: x.harga, diskon_item: x.diskon_item, subtotal: x.subtotal, hpp: 0 }; }));
    db().insert('Pesanan_Online', [{ id: no, no_nota: no, tanggal: tgl, pembeli: str(b.nama), no_hp: hp, alamat: str(b.alamat).slice(0, 300), status: 'Menunggu Bayar', catatan: str(p.catatan).slice(0, 300), total: h.total, siap: 0, stok_dipotong: 0, riwayat: JSON.stringify([{ status: 'Menunggu Bayar', waktu: tgl, oleh: 'Pembeli' }]), diubah: tgl }]);
    var ringkas = h.baris.map(function (x) { return '• ' + x.nama + ' ' + x.qty + ' ' + x.satuan; }).join('\n');
    kirimNotif(ctx, 'PESANAN_BARU', penerimaOwner(), { nota: no, nama: b.nama, hp: hp, total: rp(h.total), items: ringkas }, no);
    kirimNotif(ctx, 'PESANAN_STATUS', { nama: b.nama, hp: hp }, { nota: no, status: 'Menunggu Bayar', link: str(s.app_url).replace(/#.*$/, '') + '#/lacak/' + no }, no);
    log(ctx, 'publik.pesan', { no: no, total: h.total });
    return { no_pesanan: no, total: h.total, status: 'Menunggu Bayar', rekening: s.rekening, qris_url: s.qris_url, wa_toko: s.wa_toko };
  } });
  aksi('publik.lacak', { publik: true, fn: function (ctx, p) {
    var x = satu('Pesanan_Online', str(p.no).toUpperCase());
    if (!x || hp08(x.no_hp) !== hp08(p.no_hp)) throw galat('NOT_FOUND', 'Pesanan tidak ditemukan. Periksa nomor pesanan dan nomor HP.');
    var items = semua('Transaksi_Item').filter(function (i) { return i.no_nota === x.no_nota; }).map(function (i) { return { nama: str(i.nama_produk), qty: num(i.qty), satuan: str(i.satuan), subtotal: num(i.subtotal) }; });
    return { no: x.id, tanggal: str(x.tanggal), status: x.status, total: num(x.total), items: items, riwayat: jsonP(x.riwayat, []), siap: num(x.siap) };
  } });
  aksi('publik.verifikasi', { publik: true, fn: function (ctx, p) {
    var raw = str(p.kode), i = raw.lastIndexOf('.'), no = decodeURIComponent(raw.slice(0, i)), kode = raw.slice(i + 1);
    var t = satu('Transaksi', no), s = setelan();
    if (t && samaAman(str(t.kode_verifikasi), kode)) return { valid: true, jenis: 'Nota', no_nota: t.no_nota, tanggal: str(t.tanggal), total: num(t.total), status: t.status, pelanggan: str(t.nama_pelanggan), kasir: str(t.nama_kasir), toko: s.nama_toko };
    var d = semua('DE_Dokumen').filter(function (x) { return str(x.kode_verifikasi) === kode; })[0];
    if (d && samaAman(str(d.nomor), no)) return { valid: d.status === 'TERBIT', jenis: d.jenis === 'KWT' ? 'Kwitansi' : 'Invoice', no_nota: d.nomor, ref: d.no_nota, tanggal: str(d.terbit), status: d.status, hash: str(d.hash_pdf), toko: s.nama_toko };
    return { valid: false, toko: s.nama_toko };
  } });

  aksi('pesanan.list', { roles: SEMUA, fn: function (ctx, p) {
    var items = {}; semua('Transaksi_Item').forEach(function (i) { if (String(i.no_nota).indexOf('ORD-') === 0) (items[i.no_nota] = items[i.no_nota] || []).push({ nama: str(i.nama_produk), qty: num(i.qty), satuan: str(i.satuan), subtotal: num(i.subtotal) }); });
    var bayar = {}; semua('Pembayaran').forEach(function (b) { if (String(b.no_nota).indexOf('ORD-') === 0) bayar[b.no_nota] = (bayar[b.no_nota] || 0) + num(b.nominal); });
    return semua('Pesanan_Online').filter(function (x) { return !p.status || x.status === p.status; }).sort(function (a, b) { return str(a.tanggal) < str(b.tanggal) ? 1 : -1; }).slice(0, 300).map(function (x) {
      return { id: x.id, no_nota: x.no_nota, tanggal: str(x.tanggal), pembeli: str(x.pembeli), no_hp: hp08(x.no_hp), alamat: str(x.alamat), status: x.status, catatan: str(x.catatan), total: num(x.total), dibayar: bayar[x.no_nota] || 0, siap: num(x.siap), items: items[x.no_nota] || [], riwayat: jsonP(x.riwayat, []) };
    });
  } });
  aksi('pesanan.status', { roles: ['OWNER', 'KASIR'], tulis: true, fn: function (ctx, p) {
    var x = satu('Pesanan_Online', p.id); if (!x) throw galat('NOT_FOUND', 'Pesanan tidak ditemukan.');
    var ke = str(p.status), dari = x.status, ok = { 'Menunggu Bayar': ['Dikemas', 'Dibatalkan'], 'Dikemas': ['Selesai', 'Dibatalkan'] };
    if (!ok[dari] || ok[dari].indexOf(ke) < 0) throw galat('VALIDATION', 'Status tidak bisa diubah dari ' + dari + ' ke ' + ke + '.');
    var t = satu('Transaksi', x.no_nota), sh = shiftAktif(ctx.u), tgl = waktu(ctx.now), patch = { status: ke, diubah: tgl };
    var terbayar = 0; semua('Pembayaran').forEach(function (b) { if (b.no_nota === x.no_nota) terbayar += num(b.nominal); });
    var bayar = (p.pembayaran || []).filter(function (b) { return num(b.nominal) > 0; });
    if (bayar.length) {
      var kurang = num(t.total) - terbayar, pb = Hitung.pembayaran(kurang, bayar); if (pb.galat.length) throw galat('VALIDATION', pb.galat.join(' '));
      if (ctx.u.peran === 'KASIR' && !sh && bayar.some(function (b) { return b.metode === 'tunai'; })) throw galat('SHIFT_TUTUP', 'Buka shift dahulu untuk menerima pembayaran tunai.');
      db().insert('Pembayaran', bayar.map(function (b) { return { id: uid('PAY'), no_nota: x.no_nota, tanggal: tgl, metode: b.metode, nominal: b.metode === 'tunai' ? pb.tunai_dipakai : Math.round(num(b.nominal)), no_referensi: str(b.no_referensi), link_bukti_drive: '', kasir: ctx.u.id, shift_id: sh ? sh.id : '', jenis: 'penjualan' }; }).filter(function (r) { return r.nominal > 0; }));
      terbayar += pb.terbayar;
    }
    if (ke === 'Dikemas' && !num(x.stok_dipotong)) {                    // stok dipotong saat pesanan dikonfirmasi
      var hpp = 0; semua('Transaksi_Item').forEach(function (i) { if (i.no_nota === x.no_nota) { var hh = potongStok(ctx, i.kode_produk, num(i.qty) * (num(i.isi) || 1), x.no_nota, i.nama_produk); hpp += hh; db().update('Transaksi_Item', i.id, { hpp: hh }); } });
      patch.stok_dipotong = 1;
    }
    if (ke === 'Selesai' && terbayar + 1e-9 < num(t.total)) throw galat('VALIDATION', 'Pesanan belum lunas. Kurang ' + rp(num(t.total) - terbayar) + '. Catat pembayaran terlebih dahulu.');
    if (ke === 'Dibatalkan') { if (num(x.stok_dipotong)) kembalikanStok(ctx, x.no_nota, 'Pesanan dibatalkan'); patch.stok_dipotong = 0; }
    var riw = jsonP(x.riwayat, []); riw.push({ status: ke, waktu: tgl, oleh: ctx.u.nama, catatan: str(p.catatan) }); patch.riwayat = JSON.stringify(riw);
    db().update('Pesanan_Online', x.id, patch);
    db().update('Transaksi', t.id, { status: ke === 'Selesai' ? 'Lunas' : ke === 'Dibatalkan' ? 'Dibatalkan' : ke, dibayar: terbayar, kasir: t.kasir || ctx.u.id, nama_kasir: ke === 'Selesai' ? ctx.u.nama : t.nama_kasir, shift_id: t.shift_id || (sh ? sh.id : ''), alasan_batal: ke === 'Dibatalkan' ? str(p.catatan) : '' });
    kirimNotif(ctx, 'PESANAN_STATUS', { nama: x.pembeli, hp: x.no_hp }, { nota: x.id, status: ke, link: str(setelan().app_url).replace(/#.*$/, '') + '#/lacak/' + x.id }, x.id);
    log(ctx, 'pesanan.status', { id: x.id, dari: dari, ke: ke }); return { id: x.id, status: ke, dibayar: terbayar };
  } });
  aksi('pesanan.siap', { roles: SEMUA, tulis: true, fn: function (ctx, p) {
    var x = satu('Pesanan_Online', p.id); if (!x) throw galat('NOT_FOUND', 'Pesanan tidak ditemukan.');
    if (x.status !== 'Dikemas') throw galat('VALIDATION', 'Hanya pesanan berstatus Dikemas yang bisa ditandai siap.');
    var riw = jsonP(x.riwayat, []); riw.push({ status: num(p.siap) ? 'Siap diambil/dikirim' : 'Batal siap', waktu: waktu(ctx.now), oleh: ctx.u.nama });
    db().update('Pesanan_Online', x.id, { siap: num(p.siap) ? 1 : 0, riwayat: JSON.stringify(riw), diubah: waktu(ctx.now) }); log(ctx, 'pesanan.siap', { id: x.id }); return { id: x.id };
  } });

  /* ==================================================================
   * AKSI: SHIFT KASIR (F-24)
   * ================================================================== */
  function rekapShift(sh) {
    var r = { tunai: 0, trx_tunai: 0, cicilan_tunai: 0, nontunai: {}, total_nontunai: 0, piutang: 0, trx: 0 }, batal = {};
    semua('Transaksi').forEach(function (t) { if (t.shift_id === sh.id) { if (t.status === 'Batal' || t.status === 'Dibatalkan') batal[t.no_nota] = 1; else r.trx++; } });
    semua('Pembayaran').forEach(function (b) {
      if (b.shift_id !== sh.id || batal[b.no_nota]) return;
      if (b.metode === 'tunai') { if (b.jenis === 'cicilan') r.cicilan_tunai += num(b.nominal); else { r.tunai += num(b.nominal); r.trx_tunai++; } }
      else { var n = r.nontunai[b.metode] = r.nontunai[b.metode] || { metode: b.metode, label: LABEL_METODE[b.metode] || b.metode, jumlah: 0, total: 0 }; n.jumlah++; n.total += num(b.nominal); r.total_nontunai += num(b.nominal); }
    });
    semua('Piutang').forEach(function (x) { var t = satu('Transaksi', x.no_nota); if (t && t.shift_id === sh.id && !batal[t.no_nota]) r.piutang += num(x.total_tagihan); });
    r.retur_tunai = 0; (SKEMA.Retur ? semua('Retur') : []).forEach(function (x) { if (x.shift_id === sh.id && x.status !== 'Batal' && x.metode_refund === 'tunai') r.retur_tunai += num(x.refund_kas); });
    r.saldo_awal = num(sh.saldo_awal); r.seharusnya = r.saldo_awal + r.tunai + r.cicilan_tunai - r.retur_tunai;
    r.nontunai = ['qris', 'ewallet', 'transfer'].map(function (k) { return r.nontunai[k] || { metode: k, label: LABEL_METODE[k], jumlah: 0, total: 0 }; });
    return r;
  }
  aksi('shift.aktif', { roles: ['OWNER', 'KASIR'], fn: function (ctx) {
    var sh = shiftAktif(ctx.u); if (!sh) return { shift: null };
    return { shift: { id: sh.id, kasir: str(sh.nama_kasir), waktu_buka: str(sh.waktu_buka), saldo_awal: num(sh.saldo_awal) }, rekap: rekapShift(sh) };
  } });
  aksi('shift.buka', { roles: ['OWNER', 'KASIR'], tulis: true, fn: function (ctx, p) {
    var sh = shiftAktif(ctx.u); if (sh) return { id: sh.id, sudah: true };
    var saldo = num(p.saldo_awal); if (saldo < 0) throw galat('VALIDATION', 'Saldo awal tidak boleh negatif.');
    var th = E().fmt(ctx.now, 'yyyy'), id = 'SHF-' + th + '-' + pad(nomorBaru('SHF', th), 3);
    db().insert('Shift_Kasir', [{ id: id, kasir: ctx.u.id, nama_kasir: ctx.u.nama, waktu_buka: waktu(ctx.now), waktu_tutup: '', saldo_awal: saldo, total_tunai: 0, total_nontunai: 0, rincian: '', kas_fisik: '', selisih: '', catatan: '', status: 'Buka' }]);
    log(ctx, 'shift.buka', { id: id, saldo: saldo }); return { id: id, waktu_buka: waktu(ctx.now), saldo_awal: saldo };
  } });
  aksi('shift.tutup', { roles: ['OWNER', 'KASIR'], tulis: true, fn: function (ctx, p) {
    var sh = shiftAktif(ctx.u); if (!sh) throw galat('VALIDATION', 'Tidak ada shift yang sedang buka.');
    if (str(p.kas_fisik) === '') throw galat('VALIDATION', 'Isi jumlah uang tunai fisik di laci.', { kas_fisik: 'Wajib' });
    var r = rekapShift(sh), fisik = num(p.kas_fisik), selisih = fisik - r.seharusnya, tgl = waktu(ctx.now);
    db().update('Shift_Kasir', sh.id, { waktu_tutup: tgl, total_tunai: r.tunai + r.cicilan_tunai, total_nontunai: r.total_nontunai, rincian: JSON.stringify(r), kas_fisik: fisik, selisih: selisih, catatan: str(p.catatan).slice(0, 500), status: 'Tutup' });
    kirimNotif(ctx, 'TUTUP_SHIFT', penerimaOwner(), { shift: sh.id, kasir: ctx.u.nama, seharusnya: rp(r.seharusnya), fisik: rp(fisik), selisih: rp(selisih), nontunai: rp(r.total_nontunai) }, sh.id);
    log(ctx, 'shift.tutup', { id: sh.id, selisih: selisih });
    return { id: sh.id, rekap: r, kas_fisik: fisik, selisih: selisih, waktu_buka: str(sh.waktu_buka), waktu_tutup: tgl, kasir: ctx.u.nama, catatan: str(p.catatan) };
  } });
  aksi('shift.list', { roles: ['OWNER'], fn: function () {
    return semua('Shift_Kasir').sort(function (a, b) { return str(a.waktu_buka) < str(b.waktu_buka) ? 1 : -1; }).slice(0, 100).map(function (s) {
      return { id: s.id, kasir: str(s.nama_kasir), waktu_buka: str(s.waktu_buka), waktu_tutup: str(s.waktu_tutup), saldo_awal: num(s.saldo_awal), total_tunai: num(s.total_tunai), total_nontunai: num(s.total_nontunai), kas_fisik: num(s.kas_fisik), selisih: num(s.selisih), status: s.status, catatan: str(s.catatan) };
    });
  } });

  /* ==================================================================
   * AKSI: LAPORAN (grafik + tabel)
   * ================================================================== */
  aksi('laporan.dashboard', { roles: ['OWNER', 'KASIR'], fn: function (ctx, p) {
    var owner = ctx.u.peran === 'OWNER', sampai = str(p.sampai) || hari(), dari = str(p.dari) || tambahHari(sampai, -6);
    if (dari > sampai) { var tmp = dari; dari = sampai; sampai = tmp; }
    var n = selisihHari(sampai, dari) + 1, dariLalu = tambahHari(dari, -n), sampaiLalu = tambahHari(dari, -1);
    var sah = function (t) { return t.status !== 'Batal' && t.status !== 'Dibatalkan' && t.status !== 'Pesanan' && t.status !== 'Menunggu Bayar'; };
    var fil = { kasir: owner ? p.kasir : ctx.u.id, metode: p.metode, q: p.q };
    var kini = filterTransaksi({ u: owner ? ctx.u : ctx.u }, Object.assign({}, fil, { dari: dari, sampai: sampai })).filter(sah);
    var lalu = filterTransaksi({ u: ctx.u }, Object.assign({}, fil, { dari: dariLalu, sampai: sampaiLalu, q: '' })).filter(sah);
    function jml(a, f) { var t = 0; a.forEach(function (x) { t += num(x[f]); }); return t; }
    function pct(a, b) { return b ? Math.round((a - b) / b * 1000) / 10 : (a ? 100 : 0); }
    var omzet = jml(kini, 'total'), omzetL = jml(lalu, 'total');
    var nomor = {}; kini.forEach(function (t) { nomor[t.no_nota] = 1; }); var nomorL = {}; lalu.forEach(function (t) { nomorL[t.no_nota] = 1; });
    // tren harian (atau bulanan bila > 92 hari)
    var bulanan = n > 92, tren = {}, kunci = [];
    if (!bulanan) for (var i = 0; i < n; i++) { var d = tambahHari(dari, i); kunci.push(d); tren[d] = 0; }
    kini.forEach(function (t) { var k = bulanan ? str(t.tanggal).slice(0, 7) : str(t.tanggal).slice(0, 10); if (tren[k] === undefined) { tren[k] = 0; if (bulanan) kunci.push(k); } tren[k] += num(t.total); });
    if (bulanan) kunci.sort();
    // terlaris (kini vs lalu)
    var prodMap = {}; semua('Produk').forEach(function (x) { prodMap[x.id] = x; });
    var laris = {}, hpp = 0;
    semua('Transaksi_Item').forEach(function (it) {
      var q = num(it.qty) * (num(it.isi) || 1);
      if (nomor[it.no_nota]) { var l = laris[it.kode_produk] = laris[it.kode_produk] || { id: it.kode_produk, nama: str(it.nama_produk), kini: 0, lalu: 0, omzet: 0 }; l.kini += q; l.omzet += num(it.subtotal); hpp += num(it.hpp); }
      else if (nomorL[it.no_nota]) { var l2 = laris[it.kode_produk] = laris[it.kode_produk] || { id: it.kode_produk, nama: str(it.nama_produk), kini: 0, lalu: 0, omzet: 0 }; l2.lalu += q; }
    });
    var terlaris = Object.keys(laris).map(function (k) { var l = laris[k]; l.satuan = prodMap[k] ? str(prodMap[k].satuan_dasar) : ''; l.kini = Math.round(l.kini * 100) / 100; l.lalu = Math.round(l.lalu * 100) / 100; return l; })
      .filter(function (l) { return l.kini > 0; }).sort(function (a, b) { return b.omzet - a.omzet; }).slice(0, 5);
    // metode pembayaran
    var met = { tunai: { n: 0, total: 0 }, qris: { n: 0, total: 0 }, ewallet: { n: 0, total: 0 }, transfer: { n: 0, total: 0 }, piutang: { n: 0, total: 0 } };
    semua('Pembayaran').forEach(function (b) { if (nomor[b.no_nota] && b.jenis !== 'cicilan' && met[b.metode]) { met[b.metode].n++; met[b.metode].total += num(b.nominal); } });
    semua('Piutang').forEach(function (x) { if (nomor[x.no_nota]) { met.piutang.n++; met.piutang.total += num(x.total_tagihan); } });
    // tren piutang harian: baru vs dibayar
    var trenPiu = {}; kunci.forEach(function (k) { trenPiu[k] = { baru: 0, bayar: 0 }; });
    var kk = function (s) { return bulanan ? str(s).slice(0, 7) : str(s).slice(0, 10); };
    semua('Piutang').forEach(function (x) { var k = kk(x.tgl); if (trenPiu[k] && x.status !== 'Dibatalkan') trenPiu[k].baru += num(x.total_tagihan); });
    semua('Pembayaran_Piutang').forEach(function (c) { var k = kk(c.tanggal); if (trenPiu[k]) trenPiu[k].bayar += num(c.nominal); });
    var piu = { sisa: 0, pelanggan: {} }; semua('Piutang').forEach(function (x) { if (x.status === 'Belum Lunas' || x.status === 'Sebagian') { piu.sisa += num(x.sisa); piu.pelanggan[x.id_pelanggan] = 1; } });
    var pl = produkLengkap(), menipis = pl.filter(function (x) { return x.status_stok !== 'Aman'; });
    var kasirList = owner ? semua('Pengguna').filter(function (x) { return x.peran !== 'GUDANG'; }).map(function (x) { return { id: x.id, nama: str(x.nama) }; }) : [];
    var hasil = {
      periode: { dari: dari, sampai: sampai, hari: n, dari_lalu: dariLalu, sampai_lalu: sampaiLalu },
      ringkasan: { omzet: omzet, omzet_pct: pct(omzet, omzetL), transaksi: kini.length, transaksi_pct: pct(kini.length, lalu.length), rata: kini.length ? Math.round(omzet / kini.length) : 0,
        piutang: piu.sisa, piutang_pelanggan: Object.keys(piu.pelanggan).length, stok_menipis: menipis.length, stok_habis: menipis.filter(function (x) { return x.status_stok === 'Habis'; }).length,
        kategori_menipis: Object.keys(menipis.reduce(function (a, x) { a[x.kategori] = 1; return a; }, {})).slice(0, 2).join(' & ') },
      tren: kunci.map(function (k) { return { label: k, nilai: tren[k] || 0 }; }), bulanan: bulanan,
      terlaris: terlaris, metode: Object.keys(met).map(function (k) { return { metode: k, label: LABEL_METODE[k], jumlah: met[k].n, total: met[k].total }; }),
      tren_piutang: kunci.map(function (k) { return { label: k, baru: trenPiu[k].baru, bayar: trenPiu[k].bayar }; }),
      transaksi: kini.sort(function (a, b) { return str(a.tanggal) < str(b.tanggal) ? 1 : -1; }).slice(0, 1000).map(function (t) { return { no_nota: t.no_nota, tanggal: str(t.tanggal), kasir: str(t.nama_kasir), pelanggan: str(t.nama_pelanggan), tipe: t.tipe, metode: t._metode, total: num(t.total), diskon: num(t.diskon), status: t.status }; }),
      kasir: kasirList, owner: owner
    };
    if (owner) {
      var diskon = jml(kini, 'diskon');
      hasil.laba = { omzet: omzet, hpp: hpp, laba_kotor: omzet - hpp, margin: omzet ? Math.round((omzet - hpp) / omzet * 1000) / 10 : 0, diskon: diskon };
      hasil.stok_menipis = menipis.slice(0, 20).map(function (x) { return { nama: x.nama, stok: x.stok, satuan: x.satuan_dasar, minimum: x.stok_minimum, status: x.status_stok }; });
      hasil.segera_exp = pl.filter(function (x) { return x.hari_exp !== null && x.hari_exp <= 60; }).sort(function (a, b) { return a.hari_exp - b.hari_exp; }).slice(0, 20).map(function (x) { return { nama: x.nama, exp: x.exp_terdekat, hari: x.hari_exp, stok: x.stok, satuan: x.satuan_dasar }; });
    }
    return hasil;
  } });

  /* ==================================================================
   * AKSI: PENGGUNA & AKUN
   * ================================================================== */
  aksi('pengguna.list', { roles: ['OWNER'], fn: function () {
    return semua('Pengguna').map(function (u) { return { id: u.id, username: str(u.username), nama: str(u.nama), peran: u.peran, status_aktif: num(u.status_aktif), no_hp: str(u.no_hp), email: str(u.email), punya_pin: !!u.pin_hash }; });
  } });
  aksi('pengguna.simpan', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    wajib(p, ['nama', 'username', 'peran']);
    var un = str(p.username).toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(un)) throw galat('VALIDATION', 'Username 3–30 karakter: huruf kecil, angka, titik, garis.', { username: 'Format tidak valid' });
    if (un === str(E().prop('EMERGENCY_USER')).toLowerCase()) throw galat('VALIDATION', 'Username ini dicadangkan.');
    if (SEMUA.indexOf(p.peran) < 0) throw galat('VALIDATION', 'Peran tidak dikenal.');
    if (semua('Pengguna').some(function (u) { return str(u.username).toLowerCase() === un && u.id !== p.id; })) throw galat('VALIDATION', 'Username sudah dipakai.', { username: 'Sudah dipakai' });
    var row = { username: un, nama: str(p.nama), peran: p.peran, status_aktif: p.status_aktif === undefined ? 1 : (num(p.status_aktif) ? 1 : 0), no_hp: str(p.no_hp) ? hp08(p.no_hp) : '', email: str(p.email) };
    if (str(p.sandi)) { if (String(p.sandi).length < 6) throw galat('VALIDATION', 'Kata sandi minimal 6 karakter.', { sandi: 'Min. 6 karakter' }); row.salt = E().uuid(); row.hash_sandi = E().hashSandi(String(p.sandi), row.salt); }
    if (p.id) {
      var lama = satu('Pengguna', p.id); if (!lama) throw galat('NOT_FOUND', 'Pengguna tidak ditemukan.');
      if (lama.peran === 'OWNER' && (row.peran !== 'OWNER' || !row.status_aktif) && semua('Pengguna').filter(function (u) { return u.peran === 'OWNER' && num(u.status_aktif) && u.id !== p.id; }).length === 0) throw galat('VALIDATION', 'Minimal harus ada satu Owner aktif.');
      db().update('Pengguna', p.id, row);
      if (!row.status_aktif || row.hash_sandi || lama.peran !== row.peran) cabutSesi(p.id);
    } else {
      if (!row.hash_sandi) throw galat('VALIDATION', 'Isi kata sandi untuk pengguna baru.', { sandi: 'Wajib' });
      row.id = uid('USR'); row.dibuat = waktu(ctx.now); row.pin_hash = ''; row.pin_salt = ''; db().insert('Pengguna', [row]);
    }
    log(ctx, 'pengguna.simpan', { id: p.id || row.id, username: un, peran: p.peran, aktif: row.status_aktif }); return { id: p.id || row.id };
  } });
  aksi('akun.sandi', { roles: SEMUA, tulis: true, fn: function (ctx, p) {
    if (ctx.u.darurat) throw galat('VALIDATION', 'Sandi akses darurat diganti dari editor Apps Script: jalankan resetAksesDarurat.');
    var u = satu('Pengguna', ctx.u.id); if (!u) throw galat('NOT_FOUND', 'Akun tidak ditemukan.');
    if (!samaAman(E().hashSandi(String(p.lama || ''), u.salt), u.hash_sandi)) throw galat('VALIDATION', 'Kata sandi lama salah.', { lama: 'Salah' });
    if (String(p.baru || '').length < 6) throw galat('VALIDATION', 'Kata sandi baru minimal 6 karakter.', { baru: 'Min. 6 karakter' });
    var salt = E().uuid(); db().update('Pengguna', u.id, { salt: salt, hash_sandi: E().hashSandi(String(p.baru), salt) });
    log(ctx, 'akun.sandi', {}); return { ok: true };
  } });
  aksi('akun.pin', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    if (!/^\d{4,6}$/.test(str(p.pin))) throw galat('VALIDATION', 'PIN harus 4–6 digit angka.', { pin: '4–6 digit' });
    if (ctx.u.darurat) {
      if (!samaAman(E().hashSandi(String(p.sandi || ''), E().prop('EMERGENCY_SALT')), E().prop('EMERGENCY_PASS_HASH'))) throw galat('VALIDATION', 'Kata sandi salah.', { sandi: 'Salah' });
      E().setProp('EMERGENCY_PIN_HASH', E().hashSandi(str(p.pin), E().prop('EMERGENCY_SALT'))); log(ctx, 'akun.pin', {}); return { ok: true };
    }
    var u = satu('Pengguna', ctx.u.id); if (!u) throw galat('NOT_FOUND', 'Akun tidak ditemukan.');
    if (!samaAman(E().hashSandi(String(p.sandi || ''), u.salt), u.hash_sandi)) throw galat('VALIDATION', 'Kata sandi salah.', { sandi: 'Salah' });
    var salt = E().uuid(); db().update('Pengguna', u.id, { pin_salt: salt, pin_hash: E().hashSandi(str(p.pin), salt) });
    log(ctx, 'akun.pin', {}); return { ok: true };
  } });

  /* ==================================================================
   * AKSI: PENGATURAN, RAHASIA, NOTIFIKASI, DATA (Owner)
   * ================================================================== */
  var RAHASIA_DASHBOARD = ['FONNTE_TOKEN'];                       // allowlist (R5)
  function samarkan(v) { v = String(v || ''); return !v ? '' : v.length <= 8 ? '••••••' : v.slice(0, 4) + '••••••' + v.slice(-3); }
  aksi('pengaturan.get', { roles: ['OWNER'], fn: function () {
    var s = setelan(), r = {}; RAHASIA_DASHBOARD.forEach(function (k) { var v = E().prop(k); r[k] = { ada: !!v, samaran: samarkan(v) }; });
    return { nilai: s, keterangan: Object.keys(PENGATURAN_BAWAAN).reduce(function (a, k) { a[k] = PENGATURAN_BAWAAN[k][1]; return a; }, {}), rahasia: r,
      notif: { wa_aktif: E().prop('NOTIF_WA_AKTIF', '0') === '1', email_aktif: E().prop('NOTIF_EMAIL_AKTIF', '0') === '1', owner_wa: E().prop('OWNER_WA'), owner_email: E().prop('OWNER_EMAIL'), matriks: matriksNotif() },
      demo: !!E().demo };
  } });
  aksi('pengaturan.simpan', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    var v = p.nilai || {}, ada = {}, ubah = [];
    semua('Pengaturan').forEach(function (r) { ada[r.id] = r; });
    Object.keys(v).forEach(function (k) {
      if (!PENGATURAN_BAWAAN[k] || k === 'logo_url' || k === 'qris_url') return;          // allowlist kunci
      var val = typeof v[k] === 'object' ? JSON.stringify(v[k]) : str(v[k]);
      if (k === 'nama_toko' && !val) throw galat('VALIDATION', 'Nama toko wajib diisi.', { nama_toko: 'Wajib' });
      if ((k === 'batas_diskon_kasir') && (num(val) < 0 || num(val) > 100)) throw galat('VALIDATION', 'Batas diskon 0–100%.');
      if (k === 'wa_toko' && val && !hpValid(val)) throw galat('VALIDATION', 'Nomor WA toko tidak valid.', { wa_toko: 'Format 08…' });
      if (ada[k]) { if (str(ada[k].nilai) !== val) { db().update('Pengaturan', k, { nilai: val }); ubah.push(k); } }
      else { db().insert('Pengaturan', [{ id: k, nilai: val, keterangan: PENGATURAN_BAWAAN[k][1] }]); ubah.push(k); }
    });
    log(ctx, 'pengaturan.simpan', { kunci: ubah }); return { diubah: ubah };
  } });
  aksi('pengaturan.gambar', { roles: ['OWNER'], tulis: true,
    sebelum: function (ctx, p) { if (!/^data:image\//.test(String(p.data || ''))) throw galat('VALIDATION', 'Berkas harus gambar (PNG/JPG).'); p._f = E().simpanBerkas(p.jenis === 'qris' ? 'LOGO' : 'LOGO', p.data, p.jenis + '-toko'); delete p.data; },
    fn: function (ctx, p) {
      var k = p.jenis === 'qris' ? 'qris_url' : 'logo_url', url = fotoUrl(p._f.id);
      if (satu('Pengaturan', k)) db().update('Pengaturan', k, { nilai: url }); else db().insert('Pengaturan', [{ id: k, nilai: url, keterangan: PENGATURAN_BAWAAN[k][1] }]);
      log(ctx, 'pengaturan.gambar', { jenis: p.jenis }); return { url: url };
    } });
  aksi('rahasia.simpan', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    var hasil = {};
    Object.keys(p || {}).forEach(function (k) {
      if (RAHASIA_DASHBOARD.indexOf(k) < 0) return;                                // allowlist ketat
      var v = str(p[k]); if (!v) return;                                            // kosong = tidak berubah
      if (v === '__HAPUS__') { E().delProp(k); hasil[k] = 'dihapus'; } else { E().setProp(k, v); hasil[k] = 'disimpan'; }
    });
    log(ctx, 'rahasia.simpan', { kunci: Object.keys(hasil) }); return hasil;
  } });
  aksi('notif.atur', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    if (p.owner_wa && !hpValid(p.owner_wa)) throw galat('VALIDATION', 'Nomor WA Owner tidak valid.', { owner_wa: 'Format 08…' });
    E().setProp('NOTIF_WA_AKTIF', p.wa_aktif ? '1' : '0'); E().setProp('NOTIF_EMAIL_AKTIF', p.email_aktif ? '1' : '0');
    E().setProp('OWNER_WA', p.owner_wa ? hp08(p.owner_wa) : ''); E().setProp('OWNER_EMAIL', str(p.owner_email));
    if (p.matriks) { var m = {}; Object.keys(EVENTS).forEach(function (k) { var x = p.matriks[k]; if (x) m[k] = { wa: !!x.wa, email: !!x.email, subjek: str(x.subjek).slice(0, 200), pesan: str(x.pesan).slice(0, 1500) }; }); E().setProp('NOTIF_MATRIKS', JSON.stringify(m)); }
    log(ctx, 'notif.atur', { wa: !!p.wa_aktif, email: !!p.email_aktif }); return { ok: true };
  } });
  aksi('notif.tes', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    var kanal = p.kanal === 'EMAIL' ? 'EMAIL' : 'WA', tujuan = kanal === 'WA' ? hp08(p.tujuan) : str(p.tujuan);
    if (kanal === 'WA' && !hpValid(tujuan)) throw galat('VALIDATION', 'Nomor WA tidak valid.');
    if (kanal === 'EMAIL' && !/.+@.+\..+/.test(tujuan)) throw galat('VALIDATION', 'Email tidak valid.');
    db().append('AntrianNotif', [{ id: uid('ANT'), kanal: kanal, tujuan: tujuan, nama_penerima: 'Tes', subjek: 'Tes notifikasi ' + setelan().app_nama, pesan: 'Tes notifikasi dari ' + setelan().nama_toko + ' berhasil ✅', event: 'TES', ref_id: '', blast_id: '', status: 'Antri', percobaan: 0, respon: '', dibuat: waktu(ctx.now), dikirim: '' }]);
    E().antreanAda(1); return { ok: true };
  } });
  aksi('notif.daftar', { roles: ['OWNER'], fn: function () {
    var ant = semua('AntrianNotif').slice(-150).reverse().map(function (a) { return { id: a.id, kanal: a.kanal, tujuan: str(a.tujuan), nama: str(a.nama_penerima), event: a.event, status: a.status, respon: str(a.respon).slice(0, 120), dibuat: str(a.dibuat), dikirim: str(a.dikirim), pesan: str(a.pesan).slice(0, 200) }; });
    var blast = semua('BlastWA').slice(-30).reverse().map(function (b) { return { id: b.id, judul: str(b.judul), total: num(b.total), terkirim: num(b.terkirim), gagal: num(b.gagal), status: b.status, tanggal: str(b.tanggal) }; });
    var r = { antri: 0, terkirim: 0, gagal: 0 }; semua('AntrianNotif').forEach(function (a) { if (a.status === 'Antri') r.antri++; else if (a.status === 'Terkirim') r.terkirim++; else if (a.status === 'Gagal') r.gagal++; });
    return { antrean: ant, blast: blast, ringkasan: r, token_ada: !!E().prop('FONNTE_TOKEN') };
  } });
  aksi('notif.blast', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    wajib(p, ['judul', 'pesan']);
    var tag = str(p.tag).toLowerCase(), batch = [10, 20, 50].indexOf(num(p.ukuran_batch)) >= 0 ? num(p.ukuran_batch) : 20, jeda = Math.min(8, Math.max(3, num(p.jeda_detik) || 5));
    var sasaran = semua('Pelanggan').filter(function (c) { return !num(c.opt_out) && hpValid(c.no_hp) && c.status_wa !== 'Tidak Terdaftar' && (!tag || str(c.tag).toLowerCase().split(',').map(str).indexOf(tag) >= 0 || (tag === 'piutang' && sisaPiutangPelanggan(c.id) > 0)); });
    if (!sasaran.length) throw galat('VALIDATION', 'Tidak ada pelanggan sasaran (cek tag, nomor WA, dan opt-out).');
    var id = uid('BLW'), tgl = waktu(ctx.now), s = setelan();
    db().insert('BlastWA', [{ id: id, judul: str(p.judul), pesan: str(p.pesan), sasaran: tag || 'semua', total: sasaran.length, terkirim: 0, gagal: 0, ukuran_batch: batch, jeda_detik: jeda, status: 'Berjalan', dibuat_oleh: ctx.u.nama, tanggal: tgl, selesai: '' }]);
    db().append('AntrianNotif', sasaran.map(function (c) { return { id: uid('ANT'), kanal: 'WA', tujuan: hp08(c.no_hp), nama_penerima: str(c.nama), subjek: str(p.judul), pesan: isiPesan(str(p.pesan), { nama: str(c.nama), toko: s.nama_toko }), event: 'BLAST', ref_id: '', blast_id: id, status: 'Antri', percobaan: 0, respon: '', dibuat: tgl, dikirim: '' }; }));
    E().antreanAda(sasaran.length); log(ctx, 'notif.blast', { id: id, total: sasaran.length }); return { id: id, total: sasaran.length };
  } });
  aksi('notif.kuras', { roles: SEMUA, fn: function () { return E().prosesAntrean({ maks: 15 }); } });
  aksi('notif.cekwa', { roles: ['OWNER'], fn: function () { return E().cekNomorWA ? E().cekNomorWA() : { dicek: 0 }; } });

  /* Dipanggil pemicu harian (bukan lewat API): pengingat piutang H-3 dan H-0 */
  aksi('sistem.pengingat', { roles: ['SISTEM'], tulis: true, fn: function (ctx) {
    var today = hari(ctx.now), n = 0, pelMap = {}; semua('Pelanggan').forEach(function (c) { pelMap[c.id] = c; });
    semua('Piutang').forEach(function (x) {
      if (x.status !== 'Belum Lunas' && x.status !== 'Sebagian') return;
      var h = selisihHari(x.tgl_jatuh_tempo, today); if (h !== 3 && h !== 0) return;
      var c = pelMap[x.id_pelanggan] || {}; if (num(c.opt_out)) return;
      n += kirimNotif(ctx, 'PIUTANG_JATUH_TEMPO', { nama: c.nama, hp: c.no_hp }, { nota: x.no_nota, sisa: rp(x.sisa), jatuhTempo: x.tgl_jatuh_tempo }, x.id);
    });
    return { dikirim: n };
  } });

  aksi('log.list', { roles: ['OWNER'], fn: function (ctx, p) {
    var q = str(p.q).toLowerCase();
    return semua('Log_Aktivitas').slice(-1500).reverse().filter(function (l) { return !q || (str(l.aksi) + ' ' + str(l.user) + ' ' + str(l.detail)).toLowerCase().indexOf(q) >= 0; }).slice(0, 300)
      .map(function (l) { return { waktu: str(l.waktu), user: str(l.user), aksi: str(l.aksi), detail: str(l.detail).slice(0, 300) }; });
  } });
  aksi('data.segarkan', { roles: ['OWNER'], fn: function (ctx) { E().bersihkanCache(); log(ctx, 'data.segarkan', {}); return { ok: true }; } });
  aksi('data.migrasi', { roles: ['OWNER'], fn: function (ctx, p) {
    if (!E().migrasi) throw galat('VALIDATION', 'Migrasi hanya tersedia di server Apps Script.');
    var r = E().migrasi(str(p.sumber), !p.jalankan); log(ctx, 'data.migrasi', { sumber: '[id]', jalankan: !!p.jalankan }); return r;
  } });

  /* ==================================================================
   * AKSI: TEMPLATE STRUK & PRINTER (gas-struk-resi-printer)
   * ================================================================== */
  aksi('struk.semua', { roles: ['OWNER'], fn: function () {
    return semua('ST_Template').map(function (t) { var r = jsonP(t.riwayat, []); return { id: t.id, kode: t.kode, nama: str(t.nama), jenis: t.jenis, isi: str(t.isi), versi: num(t.versi), aktif: num(t.aktif), diubah: str(t.diubah), oleh: str(t.oleh), riwayat: r.map(function (x) { return { versi: x.versi, diubah: x.diubah, oleh: x.oleh }; }), bawaan: !!STRUK_BAWAAN[t.kode] }; });
  } });
  aksi('struk.simpan', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    var isi = String(p.isi || ''); if (!isi.trim()) throw galat('VALIDATION', 'Isi template kosong.'); if (isi.length > 20000) throw galat('VALIDATION', 'Template terlalu panjang.');
    var t = p.id ? satu('ST_Template', p.id) : null;
    if (!t) { var id = uid('ST'); db().insert('ST_Template', [{ id: id, kode: str(p.kode).toUpperCase() || id, nama: str(p.nama) || 'Template baru', jenis: str(p.jenis) || 'STRUK', isi: isi, versi: 1, aktif: 1, riwayat: '[]', diubah: waktu(ctx.now), oleh: ctx.u.nama }]); return { id: id }; }
    var r = jsonP(t.riwayat, []); r.unshift({ versi: num(t.versi), isi: str(t.isi), diubah: str(t.diubah), oleh: str(t.oleh) }); r = r.slice(0, 10);
    db().update('ST_Template', t.id, { isi: isi, nama: str(p.nama) || t.nama, versi: num(t.versi) + 1, riwayat: JSON.stringify(r), diubah: waktu(ctx.now), oleh: ctx.u.nama });
    log(ctx, 'struk.simpan', { id: t.id, versi: num(t.versi) + 1 }); return { id: t.id, versi: num(t.versi) + 1 };
  } });
  aksi('struk.pulihkan', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    var t = satu('ST_Template', p.id); if (!t) throw galat('NOT_FOUND', 'Template tidak ditemukan.');
    var isi = null;
    if (p.bawaan) { if (!STRUK_BAWAAN[t.kode]) throw galat('VALIDATION', 'Template ini tidak punya versi bawaan.'); isi = STRUK_BAWAAN[t.kode].isi; }
    else { var v = jsonP(t.riwayat, []).filter(function (x) { return num(x.versi) === num(p.versi); })[0]; if (!v) throw galat('NOT_FOUND', 'Versi tidak ditemukan.'); isi = v.isi; }
    var r = jsonP(t.riwayat, []); r.unshift({ versi: num(t.versi), isi: str(t.isi), diubah: str(t.diubah), oleh: str(t.oleh) });
    db().update('ST_Template', t.id, { isi: isi, versi: num(t.versi) + 1, riwayat: JSON.stringify(r.slice(0, 10)), diubah: waktu(ctx.now), oleh: ctx.u.nama });
    log(ctx, 'struk.pulihkan', { id: t.id, bawaan: !!p.bawaan, versi: p.versi }); return { id: t.id };
  } });
  aksi('printer.simpan', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    var c = { kertas: ['58', '80', 'A4', 'A5'].indexOf(str(p.kertas)) >= 0 ? str(p.kertas) : '80', metode: ['bluetooth', 'rawbt', 'dialog'].indexOf(p.metode) >= 0 ? p.metode : 'dialog', rangkap: Math.min(3, Math.max(1, num(p.rangkap) || 1)), hemat: !!p.hemat, potong: p.potong !== false, logo: p.logo !== false, qr: p.qr !== false };
    if (satu('Pengaturan', 'printer_default')) db().update('Pengaturan', 'printer_default', { nilai: JSON.stringify(c) }); else db().insert('Pengaturan', [{ id: 'printer_default', nilai: JSON.stringify(c), keterangan: PENGATURAN_BAWAAN.printer_default[1] }]);
    if (satu('Pengaturan', 'ukuran_kertas_default')) db().update('Pengaturan', 'ukuran_kertas_default', { nilai: c.kertas });
    log(ctx, 'printer.simpan', c); return c;
  } });

  /* ==================================================================
   * AKSI: DOKUMEN INVOICE & KWITANSI (gas-doc-engine)
   * ================================================================== */
  var BIDANG_SISTEM = ['NOMOR', 'TANGGAL', 'TAHUN', 'BULAN_ROMAWI', 'TOKO_NAMA', 'TOKO_ALAMAT', 'TOKO_TELP', 'TOKO_KOP', 'REKENING', 'PELANGGAN', 'PELANGGAN_ALAMAT', 'PELANGGAN_HP',
    'NOTA', 'TANGGAL_NOTA', 'SUBTOTAL', 'DISKON', 'TOTAL', 'DIBAYAR', 'SISA', 'JATUH_TEMPO', 'STATUS', 'METODE', 'KASIR', 'PENANDATANGAN', 'JABATAN', 'QR', 'KODE_VERIFIKASI', 'URL_VERIFIKASI',
    'ITEM', 'NO', 'NAMA', 'SATUAN', 'QTY', 'HARGA', 'DISKON_ITEM', 'SUB'];
  aksi('dok.templates', { roles: ['OWNER', 'KASIR'], fn: function () {
    return semua('DE_Template').filter(function (t) { return num(t.aktif); }).map(function (t) {
      var b = jsonP(t.bidang, []); return { id: t.id, kode: t.kode, nama: str(t.nama), engine: t.engine, file_id: str(t.file_id), versi: num(t.versi), diperbarui: str(t.diperbarui), bidang: b, kustom: b.filter(function (x) { return BIDANG_SISTEM.indexOf(x.kunci) < 0; }) };
    });
  } });
  aksi('dok.pindai', { roles: ['OWNER'], tulis: true,
    sebelum: function (ctx, p) { var t = satu('DE_Template', p.id); if (!t) throw galat('NOT_FOUND', 'Template tidak ditemukan.'); p._bidang = E().dokumen.pindai(str(t.file_id)); },
    fn: function (ctx, p) { var t = satu('DE_Template', p.id); db().update('DE_Template', t.id, { bidang: JSON.stringify(p._bidang), versi: num(t.versi) + 1, diperbarui: waktu(ctx.now) }); log(ctx, 'dok.pindai', { id: t.id, jumlah: p._bidang.length }); return { bidang: p._bidang }; } });
  aksi('dok.list', { roles: ['OWNER', 'KASIR'], fn: function (ctx, p) {
    return semua('DE_Dokumen').filter(function (d) { return !p.no_nota || d.no_nota === p.no_nota; }).slice(-200).reverse().map(function (d) { return { id: d.id, jenis: d.jenis, nomor: d.nomor, no_nota: d.no_nota, status: d.status, url: str(d.url), terbit: str(d.terbit), oleh: str(d.oleh) }; });
  } });
  aksi('dok.terbit', { roles: ['OWNER', 'KASIR'], tulis: true,
    fn: function (ctx, p) {                         // DI DALAM lock: nomor & kode (server authority), status PROSES
      var jenis = p.jenis === 'KWT' ? 'KWT' : 'INV', tpl = semua('DE_Template').filter(function (t) { return t.kode === jenis && num(t.aktif); })[0];
      if (!tpl) throw galat('VALIDATION', 'Template ' + jenis + ' belum dipasang. Jalankan setup dokumen.');
      var n = bangunNota(str(p.no_nota)), th = E().fmt(ctx.now, 'yyyy');
      var nomor = jenis + '/' + pad(nomorBaru('DOK_' + jenis, th, 4), 4) + '/' + ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][ctx.now.getMonth()] + '/' + th;
      var kode = E().hmac('dok|' + nomor + '|' + n.total).replace(/[-_]/g, '').slice(0, 20), id = uid('DOK');
      var isian = {}; Object.keys(p.isian || {}).forEach(function (k) { if (BIDANG_SISTEM.indexOf(k) < 0) isian[k] = str(p.isian[k]).slice(0, 1000); });
      db().insert('DE_Dokumen', [{ id: id, template_id: tpl.id, jenis: jenis, nomor: nomor, no_nota: n.no_nota, status: 'PROSES', data_isian: JSON.stringify(isian), kode_verifikasi: kode, hash_pdf: '', file_id: '', url: '', dibuat: waktu(ctx.now), oleh: ctx.u.nama, terbit: '' }]);
      return { id: id, nomor: nomor, kode: kode, nota: n, isian: isian, tpl: { id: tpl.id, file_id: str(tpl.file_id) } };
    },
    setelah: function (ctx, p, r) {                 // DI LUAR lock: render Google Docs → PDF (lambat)
      var s = setelan(), n = r.nota, terbayar = 0; n.pembayaran.forEach(function (b) { terbayar += b.nominal; });
      var bulanR = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
      var data = Object.assign({}, r.isian, {
        NOMOR: r.nomor, TANGGAL: hari(ctx.now), TAHUN: E().fmt(ctx.now, 'yyyy'), BULAN_ROMAWI: bulanR[ctx.now.getMonth()], TOKO_NAMA: s.nama_toko, TOKO_ALAMAT: s.alamat, TOKO_TELP: s.telp, TOKO_KOP: s.kop_nota, REKENING: s.rekening,
        PELANGGAN: n.pelanggan.nama, PELANGGAN_ALAMAT: n.pelanggan.alamat, PELANGGAN_HP: n.pelanggan.hp, NOTA: n.no_nota, TANGGAL_NOTA: n.tanggal.slice(0, 10), SUBTOTAL: n.subtotal, DISKON: n.diskon, TOTAL: n.total,
        DIBAYAR: r.isian.DIBAYAR ? num(r.isian.DIBAYAR) : terbayar, SISA: n.piutang ? n.piutang.sisa : 0, JATUH_TEMPO: n.piutang ? n.piutang.jatuh_tempo : '', STATUS: n.status, METODE: n.pembayaran.map(function (b) { return LABEL_METODE[b.metode]; }).join(', ') || (n.piutang ? 'Piutang' : '-'),
        KASIR: n.kasir, PENANDATANGAN: ctx.u.nama, JABATAN: ctx.u.peran === 'OWNER' ? 'Pemilik Toko' : 'Kasir', KODE_VERIFIKASI: r.kode, URL_VERIFIKASI: urlVerifikasi(s, r.nomor, r.kode).replace('#/v/', '#/v/'),
        ITEM: n.items.map(function (it, i) { return { NO: i + 1, NAMA: it.nama, SATUAN: it.satuan, QTY: it.qty, HARGA: it.harga, DISKON_ITEM: it.diskon_item, SUB: it.subtotal }; })
      });
      var out;
      try { out = E().dokumen.render(r.tpl.file_id, data, r.nomor.replace(/\//g, '-') + ' ' + n.pelanggan.nama); }
      catch (e) { E().lock(function () { db().update('DE_Dokumen', r.id, { status: 'GAGAL', data_isian: JSON.stringify({ galat: String(e.message || e) }) }); }); throw galat('DOKUMEN', 'Gagal membuat PDF: ' + (e.message || e)); }
      E().lock(function () { db().update('DE_Dokumen', r.id, { status: 'TERBIT', hash_pdf: out.hash || '', file_id: out.fileId || '', url: out.url || '', terbit: waktu(E().now()) }); log(ctx, 'dok.terbit', { id: r.id, nomor: r.nomor, nota: n.no_nota }); });
      return { id: r.id, nomor: r.nomor, url: out.url, kode: r.kode, demo: !!out.demo };
    } });
  aksi('dok.tarik', { roles: ['OWNER'], tulis: true, fn: function (ctx, p) {
    var d = satu('DE_Dokumen', p.id); if (!d) throw galat('NOT_FOUND', 'Dokumen tidak ditemukan.');
    db().update('DE_Dokumen', d.id, { status: 'DITARIK' }); log(ctx, 'dok.tarik', { id: d.id, nomor: d.nomor }); return { id: d.id };
  } });

  /* ------------------------------------------------------------------
   * DATA AWAL (dipakai setupAppEnvironment & mode demo)
   * ------------------------------------------------------------------ */
  function seed(now, opsi) {
    opsi = opsi || {};
    var tgl = function (dHari) { var d = new Date(now.getTime() + dHari * 864e5); return E().fmt(d, 'yyyy-MM-dd'); };
    var waktuS = E().fmt(now, 'yyyy-MM-dd HH:mm:ss');
    // [kode, nama, kategori, merek, satuan_dasar, stok_min, [[satuan, isi, eceran, grosir, minGrosir]...], [[batch, sisa, awal, expHari, hargaBeliPerDasar]...], deskripsi]
    var P = [
      ['NPK-50', 'Pupuk NPK Mutiara 16-16-16', 'Pupuk', 'Mutiara', 'kg', 100, [['Karung 50kg', 50, 850000, 822500, 5], ['Kg', 1, 18000, 0, 0]], [['BTH-2026-02', 1250, 1500, 540, 15200]], 'Pupuk majemuk NPK lengkap untuk padi, jagung, dan sayuran.'],
      ['URE-50', 'Pupuk Urea 50kg', 'Pupuk', 'Petrokimia', 'kg', 250, [['Karung 50kg', 50, 375000, 360000, 10], ['Kg', 1, 8000, 0, 0]], [['BTH-2026-04', 4200, 5000, 730, 6600]], 'Pupuk nitrogen 46% untuk pertumbuhan vegetatif.'],
      ['PHS-25', 'Pupuk NPK Phonska 25kg', 'Pupuk', 'Petrokimia', 'kg', 125, [['Karung 25kg', 25, 230000, 222000, 10], ['Kg', 1, 9800, 0, 0]], [['BTH-2026-03', 1550, 2500, 600, 8200]], 'NPK 15-15-15 + S untuk tanaman pangan.'],
      ['ORG-40', 'Pupuk Organik Petroganik 40kg', 'Pupuk', 'Petroganik', 'karung', 10, [['Karung 40kg', 1, 32000, 30000, 20]], [['BTH-2026-05', 85, 120, 900, 25000]], 'Pupuk organik granul untuk memperbaiki struktur tanah.'],
      ['BNH-INP32', 'Benih Padi Inpari 32', 'Benih', 'Balitbangtan', 'bungkus', 20, [['Bungkus 5kg', 1, 68000, 65000, 10]], [['BTH-2026-09', 18, 80, 25, 52000]], 'Benih padi unggul tahan blas, potensi hasil tinggi.'],
      ['BNH-CHR', 'Benih Padi Ciherang 5kg', 'Benih', 'Sang Hyang Seri', 'bungkus', 15, [['Bungkus 5kg', 1, 60000, 57500, 10]], [['BTH-2026-10', 64, 80, 160, 46000]], 'Varietas favorit petani, rasa nasi pulen.'],
      ['BNH-BISI18', 'Benih Jagung Hibrida Bisi-18', 'Benih', 'BISI', 'bungkus', 20, [['Bungkus 1kg', 1, 130000, 125000, 10]], [['BTH-2026-11', 75, 100, 210, 104000]], 'Jagung hibrida tongkol besar, tahan rebah.'],
      ['BNH-CBR', 'Benih Cabai Rawit Dewata 10g', 'Benih', 'Panah Merah', 'sachet', 10, [['Sachet 10g', 1, 35000, 0, 0]], [['BTH-2026-12', 42, 60, 280, 26000]], 'Cabai rawit produktif, cocok dataran rendah–menengah.'],
      ['INS-DCS', 'Insektisida Decis 25EC 100ml', 'Pestisida', 'Bayer', 'botol', 12, [['Botol 100ml', 1, 35000, 33000, 12]], [['BTH-2026-13', 48, 60, 400, 27500]], 'Insektisida kontak untuk wereng dan ulat.'],
      ['INS-BIO', 'Insektisida Organik BioMax 500ml', 'Pestisida', 'BioMax', 'botol', 10, [['Botol 500ml', 1, 95000, 0, 0]], [['BTH-2026-14', 7, 30, 120, 70000]], 'Pestisida nabati ramah lingkungan.'],
      ['FNG-ANT', 'Fungisida Antracol 70WP 500g', 'Fungisida', 'Bayer', 'bungkus', 10, [['Bungkus 500g', 1, 95000, 92000, 10]], [['BTH-2026-15', 0, 50, 330, 76000]], 'Fungisida protektif untuk bercak daun dan busuk buah.'],
      ['HRB-RND', 'Herbisida Roundup 486SL 1L', 'Herbisida', 'Bayer', 'botol', 10, [['Botol 1L', 1, 112000, 108000, 12]], [['BTH-2026-16', 36, 48, 500, 90000]], 'Herbisida sistemik purna tumbuh untuk gulma.'],
      ['ALT-SPR16', 'Sprayer Elektrik 16L', 'Alat Tani', 'Tani Pro', 'unit', 3, [['Unit', 1, 485000, 465000, 3]], [['BTH-2026-17', 6, 10, 0, 390000]], 'Sprayer baterai 12V, tekanan stabil.'],
      ['ALT-CGK', 'Cangkul Baja Tempa', 'Alat Tani', 'Garuda', 'unit', 5, [['Unit', 1, 85000, 80000, 6]], [['BTH-2026-18', 22, 30, 0, 62000]], 'Cangkul baja tempa dengan gagang kayu.'],
      ['PKN-BR1', 'Pakan Ayam Pedaging BR1', 'Pakan', 'Charoen Pokphand', 'kg', 100, [['Karung 50kg', 50, 475000, 465000, 5], ['Kg', 1, 10000, 0, 0]], [['BTH-2026-19', 900, 1000, 75, 8900]], 'Pakan starter broiler protein tinggi.'],
      ['IRG-SLG1', 'Selang Irigasi 1 inci', 'Irigasi', 'Toyoflex', 'meter', 50, [['Roll 50m', 50, 300000, 290000, 3], ['Meter', 1, 6500, 0, 0]], [['BTH-2026-20', 420, 500, 0, 5200]], 'Selang PVC lentur untuk irigasi kebun.']
    ];
    var out = { Produk: [], Satuan_Harga: [], Batch_Stok: [], Mutasi_Stok: [], Pelanggan: [], Diskon: [], Pengaturan: [], ST_Template: [] };
    P.forEach(function (r, i) {
      var id = 'P-' + pad(i + 1, 4);
      out.Produk.push({ id: id, kode: r[0], nama: r[1], kategori: r[2], merek: r[3], link_foto_drive: '', satuan_dasar: r[4], stok_minimum: r[5], status_aktif: 1, deskripsi: r[8], dibuat: waktuS, diubah: waktuS });
      r[6].forEach(function (s, j) { out.Satuan_Harga.push({ id: 'SAT-' + pad(i + 1, 3) + j, kode_produk: id, nama_satuan: s[0], isi_per_satuan: s[1], harga_eceran: s[2], harga_grosir: s[3], min_qty_grosir: s[4], urut: j }); });
      r[7].forEach(function (b, j) {
        var bid = 'BAT-' + pad(i + 1, 3) + j;
        out.Batch_Stok.push({ id: bid, kode_batch: b[0], kode_produk: id, tgl_masuk: tgl(-40) + ' 09:00:00', tgl_kedaluwarsa: b[3] ? tgl(b[3]) : '', jumlah_awal: b[2], jumlah_sisa: b[1], harga_beli: b[4], supplier: 'Distributor Utama', user: 'setup' });
        out.Mutasi_Stok.push({ id: 'MUT-AWAL-' + pad(i + 1, 3) + j, tanggal: tgl(-40) + ' 09:00:00', kode_produk: id, kode_batch: bid, jenis: 'masuk', jumlah: b[2], ref: b[0], catatan: 'Stok awal', user: 'setup' });
        if (b[2] !== b[1]) out.Mutasi_Stok.push({ id: 'MUT-ADJ-' + pad(i + 1, 3) + j, tanggal: tgl(-1) + ' 17:00:00', kode_produk: id, kode_batch: bid, jenis: 'opname', jumlah: b[1] - b[2], ref: 'OPNAME', catatan: 'Penyesuaian stok awal (penjualan sebelum aplikasi)', user: 'setup' });
      });
    });
    [['Budi Santoso', '081234560001', 'Desa Sukamaju RT 02', 5000000, '', 'petani,langganan'], ['Kelompok Tani Makmur', '081234560002', 'Desa Cibogo', 15000000, 'Kelompok Tani Makmur', 'kelompok'],
     ['Siti Aminah', '081234560003', 'Desa Pagaden', 3000000, '', 'petani'], ['UD Sumber Rejeki', '081234560004', 'Pasar Subang Blok C', 10000000, '', 'reseller'],
     ['CV Agro Mandiri', '081234560005', 'Jl. Otista 12, Subang', 20000000, '', 'proyek'], ['Pak Slamet', '081234560006', 'Desa Cijambe', 2000000, '', 'petani'],
     ['Ibu Ratna', '081234560007', 'Desa Kalijati', 2000000, '', 'petani'], ['Kelompok Tani Harapan', '081234560008', 'Desa Jalancagak', 12000000, 'Kelompok Tani Harapan', 'kelompok']
    ].forEach(function (c, i) { out.Pelanggan.push({ id: 'PLG-' + pad(i + 1, 4), nama: c[0], no_hp: c[1], alamat: c[2], batas_piutang: c[3], kelompok: c[4], tag: c[5], opt_out: 0, status_wa: '', catatan: '', dibuat: waktuS }); });
    out.Diskon.push({ id: 'DSK-0001', kode: 'NPK15', nama: 'Promo NPK Mutiara 15%', jenis: 'persen', nilai: 15, berlaku_untuk: 'produk', target: 'P-0001', min_belanja: 0, tgl_mulai: tgl(-3), tgl_akhir: tgl(11), status_aktif: 1, otomatis: 1 });
    out.Diskon.push({ id: 'DSK-0002', kode: 'BENIH10', nama: 'Diskon Benih 10%', jenis: 'persen', nilai: 10, berlaku_untuk: 'kategori', target: 'Benih', min_belanja: 0, tgl_mulai: tgl(-3), tgl_akhir: tgl(11), status_aktif: 1, otomatis: 1 });
    out.Diskon.push({ id: 'DSK-0003', kode: 'MEMBER', nama: 'Potongan Member Tani', jenis: 'nominal', nilai: 25000, berlaku_untuk: 'nota', target: '', min_belanja: 500000, tgl_mulai: tgl(-3), tgl_akhir: tgl(60), status_aktif: 1, otomatis: 1 });
    out.Diskon.push({ id: 'DSK-0004', kode: 'BIO20', nama: 'BioMax Hemat 20%', jenis: 'persen', nilai: 20, berlaku_untuk: 'produk', target: 'P-0010', min_belanja: 0, tgl_mulai: tgl(-3), tgl_akhir: tgl(11), status_aktif: 1, otomatis: 1 });
    Object.keys(PENGATURAN_BAWAAN).forEach(function (k) { out.Pengaturan.push({ id: k, nilai: (opsi.pengaturan && opsi.pengaturan[k] !== undefined) ? opsi.pengaturan[k] : PENGATURAN_BAWAAN[k][0], keterangan: PENGATURAN_BAWAAN[k][1] }); });
    Object.keys(STRUK_BAWAAN).forEach(function (k) { out.ST_Template.push({ id: 'ST-' + k, kode: k, nama: STRUK_BAWAAN[k].nama, jenis: k, isi: STRUK_BAWAAN[k].isi, versi: 1, aktif: 1, riwayat: '[]', diubah: waktuS, oleh: 'setup' }); });
    if (opsi.tanpaContoh) { out.Produk = []; out.Satuan_Harga = []; out.Batch_Stok = []; out.Mutasi_Stok = []; out.Pelanggan = []; out.Diskon = []; }
    return out;
  }

  return {
    A: A, handle: handle, verifikasiToken: verifikasiToken, terbitkanToken: terbitkanToken, SKEMA: SKEMA, KOLOM_TEKS: KOLOM_TEKS, TAB_TAMBAH: TAB_TAMBAH,
    EVENTS: EVENTS, STRUK_BAWAAN: STRUK_BAWAAN, PENGATURAN_BAWAAN: PENGATURAN_BAWAAN, seed: seed, versi: VERSI, rp: rp, hp08: hp08, hpValid: hpValid,
    isiPesan: isiPesan, matriksNotif: matriksNotif, samaAman: samaAman, setelan: setelan, BIDANG_SISTEM: BIDANG_SISTEM, env: null, HOOK: HOOK,
    _x: { A: A, aksi: aksi, galat: galat, gagal: gagal, num: num, str: str, jsonP: jsonP, pad: pad, waktu: waktu, hari: hari, tambahHari: tambahHari, keDate: keDate, selisihHari: selisihHari,
      rp: rp, uid: uid, hp08: hp08, hpValid: hpValid, samaAman: samaAman, wajib: wajib, db: db, semua: semua, satu: satu, log: log, setelan: setelan, setelanPublik: setelanPublik,
      fotoUrl: fotoUrl, terbitkanToken: terbitkanToken, verifikasiToken: verifikasiToken, cabutSesi: cabutSesi, cekPinOwner: cekPinOwner, produkLengkap: produkLengkap,
      petaProdukHitung: petaProdukHitung, stokProduk: stokProduk, petaBatch: petaBatch, potongStok: potongStok, kembalikanStok: kembalikanStok, nomorBaru: nomorBaru, kodeVerifikasi: kodeVerifikasi,
      urlVerifikasi: urlVerifikasi, kirimNotif: kirimNotif, penerimaOwner: penerimaOwner, bangunNota: bangunNota, shiftAktif: shiftAktif, lencana: lencana, menuPeran: menuPeran,
      sisaPiutangPelanggan: sisaPiutangPelanggan, simpanPelanggan: simpanPelanggan, rekapShift: rekapShift, matriksNotif: matriksNotif, isiPesan: isiPesan, redaksi: redaksi,
      SKEMA: SKEMA, KOLOM_TEKS: KOLOM_TEKS, TAB_TAMBAH: TAB_TAMBAH, PENGATURAN_BAWAAN: PENGATURAN_BAWAAN, PENGATURAN_PUBLIK: PENGATURAN_PUBLIK, EVENTS: EVENTS,
      STRUK_BAWAAN: STRUK_BAWAAN, LABEL_METODE: LABEL_METODE, SEMUA: SEMUA, PERAN: PERAN, E: E, HOOK: HOOK }
  };
})();
