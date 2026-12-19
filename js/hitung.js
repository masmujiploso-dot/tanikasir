/* hitung.js — Perhitungan harga keranjang TaniKasir (murni, tanpa DOM/GAS).
 * Dipakai frontend (tampilan keranjang) dan server (Logika.gs) agar angka di layar = angka di nota.
 * Harga selalu dihitung ulang di server dari data master; angka dari klien tidak dipercaya. */
var Hitung = (function () {
  function bulat(n) { return Math.round(Number(n) || 0); }
  function angka(n) { n = Number(n); return isFinite(n) ? n : 0; }

  /* Harga eceran atau grosir otomatis sesuai jumlah (F-02). */
  function hargaSatuan(s, qty) {
    var g = angka(s.harga_grosir), m = angka(s.min_qty_grosir);
    if (g > 0 && m > 0 && angka(qty) >= m) return { harga: g, jenis: 'grosir' };
    return { harga: angka(s.harga_eceran), jenis: 'eceran' };
  }

  function diskonBerlaku(d, tgl) {
    if (!angka(d.status_aktif)) return false;
    var t = String(tgl || '').slice(0, 10);
    if (d.tgl_mulai && t < String(d.tgl_mulai).slice(0, 10)) return false;
    if (d.tgl_akhir && t > String(d.tgl_akhir).slice(0, 10)) return false;
    return true;
  }

  function nilaiDiskon(jenis, nilai, dasar) {
    dasar = Math.max(0, angka(dasar));
    var v = jenis === 'persen' ? dasar * Math.min(100, Math.max(0, angka(nilai))) / 100 : Math.max(0, angka(nilai));
    return bulat(Math.min(v, dasar));
  }

  function cariSatuan(prod, nama) {
    var s = prod && prod.satuan || [];
    for (var i = 0; i < s.length; i++) if (String(s[i].nama_satuan).toLowerCase() === String(nama).toLowerCase()) return s[i];
    return null;
  }

  /* items: [{kode_produk, satuan, qty, diskon:{jenis,nilai}}]
   * produkMap: {id: {id, nama, kategori, satuan:[{nama_satuan,isi_per_satuan,harga_eceran,harga_grosir,min_qty_grosir}]}}
   * diskonList: baris sheet Diskon. opsi: {tanggal:'yyyy-MM-dd', diskon_nota:{jenis,nilai}} */
  function keranjang(items, produkMap, diskonList, opsi) {
    opsi = opsi || {};
    var tgl = opsi.tanggal || '', aktif = (diskonList || []).filter(function (d) { return angka(d.otomatis) && diskonBerlaku(d, tgl); });
    var hasil = { baris: [], bruto: 0, diskon_auto: 0, diskon_manual: 0, subtotal: 0, diskon_nota_auto: 0, diskon_nota_manual: 0, promo_nota: '', total_diskon: 0, total: 0, galat: [] };
    (items || []).forEach(function (it, idx) {
      var p = produkMap[it.kode_produk], qty = angka(it.qty);
      if (!p) { hasil.galat.push('Produk baris ' + (idx + 1) + ' tidak ditemukan.'); return; }
      var s = cariSatuan(p, it.satuan);
      if (!s) { hasil.galat.push('Satuan "' + it.satuan + '" untuk ' + p.nama + ' tidak ada.'); return; }
      if (!(qty > 0)) { hasil.galat.push('Jumlah ' + p.nama + ' harus lebih dari 0.'); return; }
      var h = hargaSatuan(s, qty), bruto = bulat(h.harga * qty);
      // promo otomatis terbaik untuk baris ini (produk atau kategori)
      var auto = 0, promo = '';
      aktif.forEach(function (d) {
        var cocok = (d.berlaku_untuk === 'produk' && String(d.target) === String(p.id)) ||
          (d.berlaku_untuk === 'kategori' && String(d.target).toLowerCase() === String(p.kategori).toLowerCase());
        if (!cocok) return;
        var v = nilaiDiskon(d.jenis, d.nilai, bruto);
        if (v > auto) { auto = v; promo = d.nama; }
      });
      var manual = it.diskon ? nilaiDiskon(it.diskon.jenis, it.diskon.nilai, bruto - auto) : 0;
      var b = {
        kode_produk: p.id, nama: p.nama, kategori: p.kategori, satuan: s.nama_satuan, isi: angka(s.isi_per_satuan) || 1,
        qty: qty, harga: h.harga, jenis_harga: h.jenis, harga_eceran: angka(s.harga_eceran), bruto: bruto,
        diskon_auto: auto, promo: promo, diskon_manual: manual, diskon_item: auto + manual, subtotal: bruto - auto - manual
      };
      hasil.baris.push(b);
      hasil.bruto += bruto; hasil.diskon_auto += auto; hasil.diskon_manual += manual; hasil.subtotal += b.subtotal;
    });
    // promo tingkat nota (min belanja) — ambil yang terbesar
    aktif.forEach(function (d) {
      if (d.berlaku_untuk !== 'nota') return;
      if (angka(d.min_belanja) > hasil.subtotal) return;
      var v = nilaiDiskon(d.jenis, d.nilai, hasil.subtotal);
      if (v > hasil.diskon_nota_auto) { hasil.diskon_nota_auto = v; hasil.promo_nota = d.nama; }
    });
    var sisa = hasil.subtotal - hasil.diskon_nota_auto;
    if (opsi.diskon_nota && angka(opsi.diskon_nota.nilai) > 0) hasil.diskon_nota_manual = nilaiDiskon(opsi.diskon_nota.jenis, opsi.diskon_nota.nilai, sisa);
    hasil.total = sisa - hasil.diskon_nota_manual;
    hasil.total_diskon = hasil.diskon_auto + hasil.diskon_manual + hasil.diskon_nota_auto + hasil.diskon_nota_manual;
    var manualTotal = hasil.diskon_manual + hasil.diskon_nota_manual;
    hasil.persen_manual = hasil.bruto > 0 ? Math.round(manualTotal / hasil.bruto * 10000) / 100 : 0;
    hasil.jumlah_item = hasil.baris.length;
    return hasil;
  }

  /* Pembagian pembayaran: tunai boleh lebih (kembalian), non-tunai tidak boleh melebihi sisa tagihan. */
  function pembayaran(total, bayar) {
    var nonTunai = 0, tunai = 0, galat = [];
    (bayar || []).forEach(function (b) {
      var n = bulat(b.nominal);
      if (n < 0) galat.push('Nominal tidak boleh negatif.');
      if (b.metode === 'tunai') tunai += n; else if (b.metode !== 'piutang') nonTunai += n;
    });
    if (nonTunai > total) galat.push('Pembayaran non-tunai melebihi total tagihan.');
    var sisaSetelahNon = Math.max(0, total - nonTunai);
    var tunaiDipakai = Math.min(tunai, sisaSetelahNon);
    var kembalian = Math.max(0, tunai - sisaSetelahNon);
    var terbayar = nonTunai + tunaiDipakai;
    return { tunai: tunai, tunai_dipakai: tunaiDipakai, non_tunai: nonTunai, kembalian: kembalian, terbayar: terbayar, kurang: Math.max(0, total - terbayar), galat: galat };
  }

  /* Terbilang bahasa Indonesia: 1500000 -> "satu juta lima ratus ribu" */
  function terbilang(n) {
    n = Math.floor(Math.abs(angka(n)));
    var s = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
    function t(x) {
      if (x < 12) return s[x];
      if (x < 20) return t(x - 10) + ' belas';
      if (x < 100) return t(Math.floor(x / 10)) + ' puluh' + (x % 10 ? ' ' + t(x % 10) : '');
      if (x < 200) return 'seratus' + (x - 100 ? ' ' + t(x - 100) : '');
      if (x < 1000) return t(Math.floor(x / 100)) + ' ratus' + (x % 100 ? ' ' + t(x % 100) : '');
      if (x < 2000) return 'seribu' + (x - 1000 ? ' ' + t(x - 1000) : '');
      if (x < 1e6) return t(Math.floor(x / 1000)) + ' ribu' + (x % 1000 ? ' ' + t(x % 1000) : '');
      if (x < 1e9) return t(Math.floor(x / 1e6)) + ' juta' + (x % 1e6 ? ' ' + t(x % 1e6) : '');
      if (x < 1e12) return t(Math.floor(x / 1e9)) + ' miliar' + (x % 1e9 ? ' ' + t(x % 1e9) : '');
      return t(Math.floor(x / 1e12)) + ' triliun' + (x % 1e12 ? ' ' + t(x % 1e12) : '');
    }
    return n === 0 ? 'nol' : t(n).replace(/\s+/g, ' ').trim();
  }

  /* ---------- Nomor nota otomatis (dipakai server & perangkat kasir offline; harus identik) ---------- */
  function duaDigit(n) { return (n < 10 ? '0' : '') + n; }
  function periodeNota(reset, d, ulang) {
    var y = d.getFullYear(), m = duaDigit(d.getMonth() + 1), t = duaDigit(d.getDate());
    var p = reset === 'tidak' ? 'all' : reset === 'tahunan' ? String(y) : reset === 'bulanan' ? y + m : y + m + t;
    return p + '#' + (Number(ulang) || 0);
  }
  /* cfg: { format, lebar, mulai }, kode: kode kasir (K1), d: Date, n: urutan dalam periode (1, 2, …) */
  function nomorNota(cfg, kode, d, n) {
    var lebar = Math.min(8, Math.max(2, Number(cfg.lebar) || 3)), no = String((Number(cfg.mulai) || 1) + n - 1);
    while (no.length < lebar) no = '0' + no;
    var y = d.getFullYear(), m = duaDigit(d.getMonth() + 1), t = duaDigit(d.getDate());
    return String(cfg.format || 'TRX-{TGL}-{KASIR}-{NO}').replace(/\{TGL\}/g, y + m + t).replace(/\{THN\}/g, y).replace(/\{BLN\}/g, m).replace(/\{HR\}/g, t)
      .replace(/\{KASIR\}/g, kode || 'K0').replace(/\{NO\}/g, no).replace(/[^A-Za-z0-9\/._-]/g, '');
  }
  /* ---------- Ongkos kirim sesuai jarak (server menghitung ulang; klien hanya pratinjau) ---------- */
  function jarakLurusKm(a, b) {
    var R = 6371, rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  }
  /* o: { dasar, km_dasar, per_km, maks_km, gratis_min, bulat } → { ongkir, bisa } */
  function ongkir(o, km, subtotal) {
    km = Math.max(0, Number(km) || 0);
    var maks = Number(o.maks_km) || 0; if (maks && km > maks) return { ongkir: 0, bisa: false };
    var biaya = Number(o.dasar) || 0, lebih = km - (Number(o.km_dasar) || 0);
    if (lebih > 0) biaya += Math.ceil(lebih) * (Number(o.per_km) || 0);
    var b = Number(o.bulat) || 0; if (b > 0) biaya = Math.ceil(biaya / b) * b;
    if (Number(o.gratis_min) > 0 && Number(subtotal) >= Number(o.gratis_min)) biaya = 0;
    return { ongkir: Math.round(biaya), bisa: true };
  }

  return { terbilang: terbilang, bulat: bulat, hargaSatuan: hargaSatuan, diskonBerlaku: diskonBerlaku, nilaiDiskon: nilaiDiskon, cariSatuan: cariSatuan, keranjang: keranjang, pembayaran: pembayaran,
    periodeNota: periodeNota, nomorNota: nomorNota, jarakLurusKm: jarakLurusKm, ongkir: ongkir };
})();
