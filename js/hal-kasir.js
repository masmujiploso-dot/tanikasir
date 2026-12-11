/* =====================================================================
 * hal-kasir.js — Beranda/Kasir POS (mobile & desktop), Kategori,
 * Keranjang & Pembayaran, Pratinjau & Cetak Nota.
 * ===================================================================== */
var LEBAR = window.matchMedia('(min-width: 1024px)');
LEBAR.addEventListener ? LEBAR.addEventListener('change', function () { Router.segarkanDiam(); }) : LEBAR.addListener(function () { Router.segarkanDiam(); });
var Bayar = { metode: 'tunai', tunai: '', ref: '', bukti: null, ewallet: '', dp: '', dpMetode: 'tunai', klien: uidKlien() };
function resetBayar() { Bayar = { metode: 'tunai', tunai: '', ref: '', bukti: null, ewallet: '', dp: '', dpMetode: 'tunai', klien: uidKlien() }; }
function toko() { return (Sesi.boot && Sesi.boot.toko) || {}; }
function bolehJual() { return Sesi.peran() === 'OWNER' || Sesi.peran() === 'KASIR'; }

/* ---------- kartu produk ---------- */
function infoHargaProduk(p, diskon) {
  var s = p.satuan[0] || { harga_eceran: 0 }, pm = {}; pm[p.id] = p;
  var b = Hitung.keranjang([{ kode_produk: p.id, satuan: s.nama_satuan, qty: 1 }], pm, diskon || Keranjang.diskonList(), { tanggal: tglISO() }).baris[0] || { bruto: s.harga_eceran, subtotal: s.harga_eceran, diskon_auto: 0 };
  return { s: s, bruto: b.bruto, harga: b.subtotal, pct: b.bruto ? Math.round(b.diskon_auto / b.bruto * 100) : 0 };
}
function kartuProduk(p, opsi) {
  opsi = opsi || {}; var i = infoHargaProduk(p), habis = p.stok <= 0, jual = bolehJual() && !opsi.lihat;
  var satuan = LEBAR.matches ? p.satuan.slice(0, 2).map(function (s, k) { return '<span class="label-satuan">' + h(k ? s.nama_satuan : s.nama_satuan) + '</span>'; }).join('') : '<span class="label-satuan">' + h(i.s.nama_satuan || p.satuan_dasar) + '</span>';
  return '<div class="kartu-produk" data-produk="' + p.id + '" tabindex="0" role="button" aria-label="' + h(p.nama) + '"><div class="foto">' + (i.pct ? '<span class="diskon-badge">-' + i.pct + '%</span>' : '') + Gambar.produk(p) + (habis ? '<div class="habis-tag">Habis</div>' : '') + '</div>' +
    '<div class="nama">' + h(p.nama) + '</div><div class="satuan-baris">' + satuan + '</div>' +
    '<div class="bawah"><div style="min-width:0">' + (i.pct ? '<div class="coret">' + rp(i.bruto) + '</div>' : (p.status_stok === 'Menipis' && !habis ? '<div class="stok-kecil tipis">Sisa ' + angkaID(p.stok) + ' ' + h(p.satuan_dasar) + '</div>' : '')) + '<div class="harga">' + rp(i.harga) + '</div></div>' +
    (jual ? '<button class="tbl-plus" data-tambah="' + p.id + '" aria-label="Tambah ' + h(p.nama) + '"' + (habis ? ' disabled' : '') + '>' + ikon('tambah') + '</button>' : '') + '</div></div>';
}
function catatBaruDilihat(id) { var a = bacaLokal('tk_baru', []).filter(function (x) { return x !== id; }); a.unshift(id); simpanLokal('tk_baru', a.slice(0, 10)); }

/* ---------- lembar detail produk: satuan, jumlah, diskon item ---------- */
function lembarProduk(p) {
  catatBaruDilihat(p.id);
  var s = p.satuan[0], qty = 1, diskon = null, jual = bolehJual() && p.stok > 0, batas = (Sesi.boot && Sesi.boot.batas_diskon) || 0;
  var isi = '<div style="display:grid;grid-template-columns:120px 1fr;gap:16px;align-items:center"><div class="kartu-produk" style="padding:0;border:0;cursor:default"><div class="foto" style="aspect-ratio:1">' + Gambar.produk(p) + '</div></div><div><div class="t-md" style="font-size:18px">' + h(p.nama) + '</div><div class="redup b-sm" style="margin:4px 0">' + h(p.kategori) + ' · ' + h(p.kode) + (p.merek ? ' · ' + h(p.merek) : '') + '</div>' + chipStok(p) + '</div></div>' +
    (p.deskripsi ? '<p class="redup-3">' + h(p.deskripsi) + '</p>' : '') +
    '<div class="medan"><span class="lbl">Satuan &amp; harga</span><div class="daftar" style="gap:8px" id="lp-s">' + p.satuan.map(function (x, k) { return '<label class="radio-kartu' + (k ? '' : ' aktif') + '" data-s="' + k + '"><div style="flex:1"><b>' + h(x.nama_satuan) + '</b><div class="b-sm redup">Isi ' + angkaID(x.isi_per_satuan) + ' ' + h(p.satuan_dasar) + (x.harga_grosir > 0 ? ' · Grosir ' + rp(x.harga_grosir) + ' (min ' + x.min_qty_grosir + ')' : '') + '</div></div><b class="angka">' + rp(x.harga_eceran) + '</b><span class="tanda">' + ikon('cek', 'ik-xs') + '</span></label>'; }).join('') + '</div></div>' +
    (jual ? '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><span class="t-md">Jumlah</span><div class="stepper pil"><button data-q="-1" aria-label="Kurangi">' + ikon('kurang') + '</button><input class="nilai" id="lp-q" value="1" inputmode="decimal" aria-label="Jumlah" style="width:56px"><button class="plus-g" data-q="1" aria-label="Tambah">' + ikon('tambah') + '</button></div></div>' +
      '<details class="kartu rapat"><summary class="t-md" style="cursor:pointer">Diskon item (manual)</summary><div style="display:grid;gap:10px;margin-top:12px"><div class="chips"><button class="chip kecil aktif" data-dj="persen">Persen %</button><button class="chip kecil" data-dj="nominal">Nominal Rp</button></div><div class="masukan kecil"><input id="lp-d" inputmode="numeric" placeholder="0"></div><span class="bantuan">' + (Sesi.peran() === 'KASIR' ? 'Batas diskon kasir ' + batas + '% dari total. Di atas itu perlu PIN Owner.' : 'Owner tidak dibatasi.') + '</span></div></details>' +
      '<div class="baris-info besar"><span>Subtotal</span><span class="hijau" id="lp-tot"></span></div>' : '');
  Lembar.buka({ judul: 'Detail Produk', isi: isi, kaki: jual ? '<button class="tbl tbl-primer penuh" data-ok>' + ikon('keranjang', 'ik-s') + 'Tambah ke Keranjang</button>' : '<button class="tbl tbl-garis penuh" data-tutup>Tutup</button>',
    onBuka: function (el, api) {
      var dj = 'persen', hitung = function () {
        if (!jual) return; qty = keAngka(el.querySelector('#lp-q').value) || 0; var dv = keAngka(el.querySelector('#lp-d').value);
        diskon = dv > 0 ? { jenis: dj, nilai: dv } : null; var pm = {}; pm[p.id] = p;
        var b = Hitung.keranjang([{ kode_produk: p.id, satuan: s.nama_satuan, qty: qty || 1, diskon: diskon }], pm, Keranjang.diskonList(), { tanggal: tglISO() }).baris[0];
        el.querySelector('#lp-tot').textContent = b ? rp(b.subtotal) + (b.jenis_harga === 'grosir' ? ' (grosir)' : '') : '-';
      };
      hitung();
      el.addEventListener('input', hitung);
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-s]'); if (b) { s = p.satuan[+b.getAttribute('data-s')]; $$('[data-s]', el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); hitung(); }
        var q = e.target.closest('[data-q]'); if (q) { var v = Math.max(1, (keAngka(el.querySelector('#lp-q').value) || 0) + +q.getAttribute('data-q')); el.querySelector('#lp-q').value = v; hitung(); }
        var d = e.target.closest('[data-dj]'); if (d) { dj = d.getAttribute('data-dj'); $$('[data-dj]', el).forEach(function (x) { x.classList.toggle('aktif', x === d); }); hitung(); }
        if (e.target.closest('[data-ok]')) { hitung(); if (!(qty > 0)) { Toast.tampil('Jumlah harus lebih dari 0.', 'galat'); return; } Keranjang.tambah(p, s.nama_satuan, qty, diskon); api.tutup(); Toast.tampil(p.nama + ' ditambahkan'); }
      });
    } });
}
function chipStok(p) { var k = p.status_stok === 'Habis' ? 'stat-merah' : p.status_stok === 'Menipis' ? 'stat-kuning' : 'stat-mint'; return '<span class="stat ' + k + '">' + (p.status_stok === 'Aman' ? 'Stok ' : '') + h(p.status_stok) + ' · ' + angkaID(p.stok) + ' ' + h(p.satuan_dasar) + '</span>'; }

/* ---------- pindai barcode (kamera) ---------- */
function lembarScan(onKode) {
  var stream = null, aktif = true;
  Lembar.buka({ judul: 'Scan Barcode', isi: '<div style="position:relative;border-radius:18px;overflow:hidden;background:#000;aspect-ratio:4/3"><video id="sc-v" playsinline muted style="width:100%;height:100%;object-fit:cover"></video><div style="position:absolute;inset:28% 12%;border:3px solid var(--aksen-cerah);border-radius:14px"></div></div><p class="redup b-sm" id="sc-i">Arahkan kamera ke barcode produk. Scanner USB juga bisa langsung dipakai di kolom pencarian.</p><div class="masukan kecil"><input id="sc-m" placeholder="Atau ketik kode/barcode lalu Enter" autofocus></div>',
    onTutup: function () { aktif = false; if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); },
    onBuka: function (el, api) {
      el.querySelector('#sc-m').onkeydown = function (e) { if (e.key === 'Enter' && this.value.trim()) { api.tutup(); onKode(this.value.trim()); } };
      if (!('BarcodeDetector' in window) || !navigator.mediaDevices) { el.querySelector('#sc-i').textContent = 'Kamera scan tidak didukung peramban ini (pakai Chrome Android). Ketik kode atau gunakan scanner USB.'; return; }
      var det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e', 'qr_code'] }), v = el.querySelector('#sc-v');
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (s) {
        stream = s; v.srcObject = s; v.play();
        var cek = function () { if (!aktif) return; det.detect(v).then(function (r) { if (r.length && aktif) { if (navigator.vibrate) navigator.vibrate(60); api.tutup(); onKode(r[0].rawValue); } else setTimeout(cek, 250); }).catch(function () { setTimeout(cek, 400); }); };
        cek();
      }).catch(function () { el.querySelector('#sc-i').textContent = 'Izin kamera ditolak. Ketik kode atau gunakan scanner USB.'; });
    } });
}
function cariKode(kode, list) { kode = String(kode).trim().toUpperCase(); return list.filter(function (p) { return p.kode.toUpperCase() === kode; })[0]; }

/* ---------- shift wajib untuk kasir ---------- */
function pastikanShift() {
  if (Sesi.peran() !== 'KASIR' || (Sesi.boot && Sesi.boot.shift)) return Promise.resolve(true);
  return new Promise(function (ok) {
    Lembar.buka({ judul: 'Buka Shift Kasir', isi: '<p class="redup-3">Shift belum dibuka. Hitung uang modal di laci kasir lalu isi saldo awal.</p><div class="medan"><label for="sa">Saldo awal laci (Rp)</label><div class="masukan besar"><span class="awalan">Rp</span><input id="sa" inputmode="numeric" placeholder="0" autofocus></div></div>',
      kaki: '<button class="tbl tbl-garis" data-tutup>Nanti</button><button class="tbl tbl-primer" data-buka>' + ikon('kunciBuka', 'ik-s') + 'Buka Shift</button>', onTutup: function (v) { ok(!!v); },
      onBuka: function (el, api) { var inp = el.querySelector('#sa'); inp.oninput = function () { var n = keAngka(inp.value); inp.value = n ? rp(n, true) : ''; };
        el.querySelector('[data-buka]').onclick = function () { sibuk(this, T('shift.buka', { saldo_awal: keAngka(inp.value) })).then(function (r) { Sesi.boot.shift = { id: r.id, waktu_buka: r.waktu_buka, saldo_awal: r.saldo_awal }; simpanSesiS('boot_' + Sesi.uid(), Sesi.boot); Toast.tampil('Shift ' + r.id + ' dibuka'); api.tutup(true); }).catch(galatKeToast); }; } });
  });
}

/* ---------- pelanggan ---------- */
function lembarPelanggan(onPilih) {
  Q('pelanggan.list').then(function (list) {
    var gambar = function (q) { q = (q || '').toLowerCase(); var l = list.filter(function (c) { return !q || (c.nama + ' ' + c.no_hp + ' ' + c.kelompok).toLowerCase().indexOf(q) >= 0; }).slice(0, 60);
      return '<button class="radio-kartu" data-pel=""><div style="flex:1"><b>Umum</b><div class="b-sm redup">Tanpa data pelanggan</div></div></button>' + l.map(function (c) { return '<button class="radio-kartu" data-pel="' + c.id + '" style="text-align:left"><div class="av-kecil">' + h(inisial(c.nama)) + '</div><div style="flex:1;min-width:0"><b>' + h(c.nama) + '</b><div class="b-sm redup">' + h(c.no_hp || '-') + (c.kelompok ? ' · ' + h(c.kelompok) : '') + '</div></div>' + (c.sisa_piutang ? '<span class="stat stat-merah">Piutang ' + rp(c.sisa_piutang) + '</span>' : '') + '</button>'; }).join(''); };
    Lembar.buka({ judul: 'Pilih Pelanggan', isi: '<label class="cari" style="height:52px">' + ikon('cari') + '<input id="pl-q" placeholder="Cari nama atau no HP" autofocus></label><div class="daftar" style="gap:8px" id="pl-l">' + gambar('') + '</div>',
      kaki: '<button class="tbl tbl-aksen penuh" data-baru>' + ikon('tambahPengguna', 'ik-s') + 'Pelanggan Baru</button>',
      onBuka: function (el, api) {
        el.querySelector('#pl-q').oninput = function () { el.querySelector('#pl-l').innerHTML = gambar(this.value); };
        el.addEventListener('click', function (e) {
          var b = e.target.closest('[data-pel]'); if (b) { var c = list.filter(function (x) { return x.id === b.getAttribute('data-pel'); })[0] || null; api.tutup(); onPilih(c); return; }
          if (e.target.closest('[data-baru]')) { api.tutup(); lembarPelangganBaru(onPilih); }
        });
      } });
  }).catch(galatKeToast);
}
function lembarPelangganBaru(onPilih) {
  Lembar.buka({ judul: 'Pelanggan Baru', isi: '<form id="f-pb" class="daftar" novalidate><div class="medan"><label>Nama</label><div class="masukan kecil"><input name="nama" required autofocus></div></div><div class="medan"><label>No. HP / WA</label><div class="masukan kecil"><input name="no_hp" inputmode="tel" placeholder="08xxxxxxxxxx"></div></div><div class="medan"><label>Kelompok tani (opsional)</label><div class="masukan kecil"><input name="kelompok"></div></div><div class="medan"><label>Alamat</label><div class="masukan kecil"><input name="alamat"></div></div>' +
    (Sesi.peran() === 'OWNER' ? '<div class="medan"><label>Batas piutang (Rp)</label><div class="masukan kecil"><input name="batas_piutang" inputmode="numeric" value="' + ((Sesi.boot && Sesi.boot.batas_piutang_default) || 0) + '"></div></div>' : '<span class="bantuan">Batas piutang awal ' + rp((Sesi.boot && Sesi.boot.batas_piutang_default) || 0) + ' (diatur Owner).</span>') + '</form>',
    kaki: '<button class="tbl tbl-primer penuh" data-ok>Simpan Pelanggan</button>',
    onBuka: function (el, api) { el.querySelector('[data-ok]').onclick = function () { var f = bacaForm(el.querySelector('#f-pb')); if (f.batas_piutang) f.batas_piutang = keAngka(f.batas_piutang); sibuk(this, T('pelanggan.simpan', f)).then(function (r) { api.tutup(); onPilih({ id: r.id, nama: f.nama, no_hp: f.no_hp, sisa_piutang: 0, batas_piutang: f.batas_piutang || (Sesi.boot && Sesi.boot.batas_piutang_default) }); Toast.tampil('Pelanggan disimpan'); }).catch(function (e) { tandaiGalat(el.querySelector('#f-pb'), e); }); }; } });
}

/* ---------- hold bill ---------- */
function holdSimpan(btn) {
  if (!Keranjang.st.items.length) { lembarHold(); return; }
  konfirmasi('Simpan Hold Bill', 'Transaksi disimpan sementara dan bisa dilanjutkan kasir mana pun.', { input: 'Nama / penanda (mis. Pak Slamet)', ya: 'Simpan Hold' }).then(function (nama) {
    if (!nama) return; var st = Keranjang.st, hh = Keranjang.hitung();
    sibuk(btn, T('hold.simpan', { id: st.hold_id, nama: nama, total: hh.total, data: { items: st.items, id_pelanggan: st.id_pelanggan, pelanggan: st.pelanggan, diskon_nota: st.diskon_nota, catatan: st.catatan } })).then(function () { Keranjang.kosongkan(); resetBayar(); Toast.tampil('Bill disimpan: ' + nama); }).catch(galatKeToast);
  });
}
function lembarHold() {
  Q('hold.list', {}, { ttl: 0 }).then(function (l) {
    Lembar.buka({ judul: 'Bill Tersimpan (Hold)', isi: l.length ? '<div class="daftar" style="gap:10px">' + l.map(function (x) { return '<div class="kartu rapat" style="display:flex;gap:12px;align-items:center"><div style="flex:1;min-width:0"><b class="t-md">' + h(x.nama) + '</b><div class="b-sm redup">' + (x.data.items || []).length + ' item · ' + h(x.kasir) + ' · ' + h(relatif(x.waktu)) + '</div></div><b class="angka">' + rp(x.total) + '</b><button class="tbl tbl-primer mini" data-lanjut="' + x.id + '">Lanjutkan</button><button class="tbl-ikon polos" data-hapus="' + x.id + '" aria-label="Hapus">' + ikon('hapus', 'ik-s') + '</button></div>'; }).join('') + '</div>' : '<div class="kosong">' + ikon('jeda') + '<b>Tidak ada bill tersimpan</b></div>',
      onBuka: function (el, api) {
        el.addEventListener('click', function (e) {
          var b = e.target.closest('[data-lanjut]'); if (b) { var x = l.filter(function (y) { return y.id === b.getAttribute('data-lanjut'); })[0]; if (Keranjang.st.items.length && !confirm('Keranjang saat ini akan diganti. Lanjutkan?')) return; Keranjang.st = Object.assign(Keranjang.kosong(), x.data, { hold_id: x.id, hold_nama: x.nama }); Keranjang.simpan(); resetBayar(); api.tutup(); Toast.tampil('Bill "' + x.nama + '" dilanjutkan'); if (!LEBAR.matches) location.hash = '#/keranjang'; return; }
          var d = e.target.closest('[data-hapus]'); if (d) sibuk(d, T('hold.hapus', { id: d.getAttribute('data-hapus') })).then(function () { api.tutup(); lembarHold(); }).catch(galatKeToast);
        });
      } });
  }).catch(galatKeToast);
}

/* ---------- item keranjang & pembayaran (dipakai desktop & mobile) ---------- */
function htmlItemKeranjang(hh, mobile) {
  var pm = Keranjang.produkMap();
  if (!hh.baris.length) return '<div class="panel-kosong">' + ikon('keranjang') + '<b class="t-md" style="color:var(--teks)">Keranjang masih kosong</b><span>Ketuk tombol + pada produk untuk menambah.</span></div>';
  return hh.baris.map(function (b, i) {
    var p = pm[b.kode_produk] || { nama: b.nama, kategori: b.kategori };
    var disk = b.diskon_item ? '<div class="b-sm lime-t">' + (b.promo ? h(b.promo) : 'Diskon') + ' −' + rp(b.diskon_item) + '</div>' : '';
    if (mobile) return '<div class="kartu rapat item-keranjang"><div class="thumb">' + Gambar.produk(p) + '</div><div style="min-width:0"><div class="nm">' + h(b.nama) + '</div><div class="meta"><span class="label-sku" style="background:var(--abu-2)">' + h(b.satuan) + '</span><span class="b-sm redup">SKU: ' + h(p.kode || '') + '</span></div>' + disk + '<div class="bawah"><span class="hrg">' + rp(b.subtotal) + '</span>' + stepperItem(i, b.qty) + '</div></div><button class="kanan-atas" data-hapus-i="' + i + '" aria-label="Hapus">' + ikon('hapus', 'ik-s') + '</button></div>';
    return '<div class="item-keranjang"><div class="thumb">' + Gambar.produk(p) + '</div><div style="min-width:0"><div class="nm">' + h(b.nama) + '</div><div class="b-sm redup-3" style="font-size:14px;margin:2px 0 8px">' + h(b.satuan) + ' • ' + rp(b.harga) + (b.jenis_harga === 'grosir' ? ' (grosir)' : '') + '</div>' + disk + stepperItem(i, b.qty) + '</div><button class="kanan-atas" data-hapus-i="' + i + '" aria-label="Hapus">' + ikon('hapus', 'ik-s') + '</button></div>';
  }).join('');
}
function stepperItem(i, q) { return '<div class="stepper"><button data-qi="' + i + '|-1" aria-label="Kurangi">' + ikon('kurang') + '</button><button class="nilai" data-qedit="' + i + '" aria-label="Ubah jumlah">' + angkaID(q) + '</button><button class="' + (LEBAR.matches ? '' : 'plus-g') + '" data-qi="' + i + '|1" aria-label="Tambah">' + ikon('tambah') + '</button></div>'; }
function pecahanTunai(total) { var a = [total], s = [10000, 20000, 50000, 100000]; s.forEach(function (x) { var v = Math.ceil(total / x) * x; if (v > total && a.indexOf(v) < 0) a.push(v); }); return a.slice(0, 3); }
function htmlPembayaran(hh, mobile) {
  var st = Keranjang.st, t = toko(), metodeAktif = String(t.metode_aktif || 'tunai,qris,ewallet,transfer,piutang').split(','), pel = st.pelanggan;
  var diskonBaris = '';
  if (hh.total_diskon) {
    var nama = hh.promo_nota || (hh.diskon_auto ? 'Promo produk' : 'Diskon manual'), ket = hh.promo_nota ? 'Otomatis aktif untuk pembelian ini' : (hh.diskon_manual + hh.diskon_nota_manual ? 'Termasuk diskon manual ' + hh.persen_manual + '%' : 'Promo otomatis');
    diskonBaris = mobile ? '<div class="kartu rapat ringkas-diskon"><span class="stat stat-lime">' + ikon('label', 'ik-xs') + 'Diskon</span><div style="flex:1;min-width:0"><b>' + h(nama) + '</b><div class="b-sm redup-3">' + h(ket) + '</div></div><b class="lime-t angka" style="font-size:17px">− ' + rp(hh.total_diskon) + '</b></div>'
      : '<div class="ringkas-diskon"><span class="stat stat-lime">Diskon</span><span style="flex:1" class="redup-3">' + h(nama) + '</span><b class="lime-t angka">− ' + rp(hh.total_diskon) + '</b></div>';
  }
  var pelBaris = '<button class="baris-pel" data-pilih-pel>' + ikon('profil', 'ik-s') + '<span style="flex:1;text-align:left"><small class="redup b-sm" style="display:block">Pelanggan</small><b>' + h(pel ? pel.nama : 'Umum') + '</b>' + (pel && pel.sisa_piutang ? ' <span class="stat stat-merah" style="height:20px">Piutang ' + rp(pel.sisa_piutang) + '</span>' : '') + '</span>' + ikon('kanan', 'ik-s') + '</button>';
  var ringkas = '<div class="baris-info"><span class="redup-3">Subtotal</span><span class="angka">' + rp(hh.bruto) + '</span></div>' + (hh.total_diskon ? '<div class="baris-info"><span class="redup-3">Diskon</span><span class="angka lime-t">− ' + rp(hh.total_diskon) + '</span></div>' : '') +
    '<div class="sekat" style="margin:6px 0"></div><div class="baris-info" style="align-items:center"><span class="t-lg">Total</span><span class="total-besar">' + rp(hh.total) + '</span></div>';
  var chip = function (k) { return metodeAktif.indexOf(k) < 0 ? '' : '<button class="chip kecil' + (Bayar.metode === k ? ' aktif' : '') + '" data-metode="' + k + '">' + LABEL_METODE[k] + '</button>'; };
  var detail = '', pb;
  if (Bayar.metode === 'tunai') {
    var diterima = keAngka(Bayar.tunai) || 0; pb = Hitung.pembayaran(hh.total, [{ metode: 'tunai', nominal: diterima || hh.total }]);
    detail = (mobile ? '<span class="l-md redup-3">Nominal Tunai Cepat</span>' : '') + '<div class="chips no-scroll">' + pecahanTunai(hh.total).map(function (v, i) { return '<button class="chip kecil lime' + ((diterima || hh.total) === v ? ' aktif' : '') + '" data-tunai="' + v + '">' + (i ? rp(v) : 'Uang Pas') + '</button>'; }).join('') + '</div>' +
      '<div class="masukan kecil putih"><span class="awalan">Rp</span><input data-input="tunai" inputmode="numeric" placeholder="Uang diterima (kosong = uang pas)" value="' + (diterima ? rp(diterima, true) : '') + '" aria-label="Uang diterima"></div>' +
      '<div class="kembalian' + (diterima && diterima < hh.total ? ' kurang' : '') + '"><span>' + (diterima && diterima < hh.total ? 'Kurang:' : 'Kembalian:') + '</span><b>' + rp(diterima && diterima < hh.total ? hh.total - diterima : pb.kembalian) + '</b></div>';
  } else if (Bayar.metode === 'qris' || Bayar.metode === 'ewallet' || Bayar.metode === 'transfer') {
    if (Bayar.metode === 'qris') detail += '<div class="qris-kartu"><div class="qimg">' + (t.qris_url ? '<img src="' + h(t.qris_url) + '" alt="QRIS toko" referrerpolicy="no-referrer" data-perbesar>' : ikon('qr', 'ik-l')) + '</div><div style="min-width:0"><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span class="stat stat-gelap" style="height:22px">QRIS Statis</span><span class="b-sm lime-t">' + (t.qris_url ? 'Siap Scan' : 'Gambar QRIS belum diunggah') + '</span></div><b class="t-md" style="display:block;margin-top:4px">' + h(t.nama_toko) + '</b><span class="b-sm redup-3">' + (t.qris_nmid ? 'NMID: ' + h(t.qris_nmid) : 'Minta pembeli memasukkan nominal ' + rp(hh.total)) + '</span></div></div>';
    if (Bayar.metode === 'ewallet') detail += '<div class="chips">' + String(t.ewallet_list || 'OVO,GoPay,DANA,ShopeePay').split(',').map(function (w) { w = w.trim(); return '<button class="chip kecil garis' + (Bayar.ewallet === w ? ' aktif' : '') + '" data-ewallet="' + h(w) + '">' + h(w) + '</button>'; }).join('') + '</div>';
    if (Bayar.metode === 'transfer') detail += '<div class="qris-kartu"><div class="qimg">' + ikon('bank', 'ik-l') + '</div><div><b class="t-md">Rekening Toko</b><div class="b-sm redup-3">' + h(t.rekening || '-') + '</div></div></div>';
    detail += '<div class="baris-info"><span class="redup-3">Nominal ' + LABEL_METODE[Bayar.metode] + '</span><b class="angka">' + rp(hh.total) + '</b></div><div class="masukan kecil putih">' + ikon('pagar', 'ik-s') + '<input data-input="ref" placeholder="No. referensi / ID transaksi" value="' + h(Bayar.ref) + '" aria-label="Nomor referensi"></div>' +
      '<button class="tbl tbl-abu kecil" data-bukti>' + ikon('kamera', 'ik-s') + (Bayar.bukti ? 'Bukti terlampir ✓ (ganti)' : 'Unggah bukti (opsional)') + '</button>';
  } else if (Bayar.metode === 'piutang') {
    var dp = keAngka(Bayar.dp), sisa = Math.max(0, hh.total - dp), jt = st.jatuh_tempo || tambahHari(tglISO(), (Sesi.boot && Sesi.boot.jatuh_tempo_hari) || 30);
    detail = (pel ? '' : '<div class="kembalian kurang"><span>Pilih pelanggan untuk mencatat piutang</span>' + ikon('awas', 'ik-s') + '</div>') +
      '<div class="medan"><span class="lbl l-md">Bayar sebagian / DP (opsional)</span><div class="masukan kecil putih"><span class="awalan">Rp</span><input data-input="dp" inputmode="numeric" placeholder="0" value="' + (dp ? rp(dp, true) : '') + '" aria-label="Uang muka"></div>' +
      (dp ? '<div class="chips">' + ['tunai', 'qris', 'transfer'].map(function (k) { return '<button class="chip kecil garis' + (Bayar.dpMetode === k ? ' aktif' : '') + '" data-dpm="' + k + '">DP ' + LABEL_METODE[k] + '</button>'; }).join('') + '</div>' : '') + '</div>' +
      '<div class="medan"><span class="lbl l-md">Jatuh tempo</span><div class="masukan kecil putih">' + ikon('kalender', 'ik-s') + '<input type="date" data-input="jt" value="' + jt + '" min="' + tglISO() + '" aria-label="Tanggal jatuh tempo"></div></div>' +
      '<div class="kembalian kurang"><span>Dicatat piutang:</span><b>' + rp(sisa) + '</b></div>' + (pel && pel.batas_piutang ? '<span class="bantuan">Batas piutang ' + h(pel.nama) + ': ' + rp(pel.batas_piutang) + ' (sisa berjalan ' + rp(pel.sisa_piutang || 0) + ').</span>' : '');
  }
  var metodeKartu = '<div class="metode-judul"><span class="' + (mobile ? 't-lg' : 'l-md redup-3') + '">' + (mobile ? 'Metode Pembayaran' : '') + '</span>' + (mobile ? '<span class="b-sm redup">Pilih 1</span>' : '') + '</div><div class="chips' + (mobile ? ' bungkus' : ' no-scroll') + '">' + ['tunai', 'qris', 'ewallet', 'transfer', 'piutang'].map(chip).join('') + '</div>' + (mobile ? '<div class="sekat"></div>' : '') + '<div class="daftar" style="gap:10px">' + detail + '</div>';
  var tombol = '<button class="tbl tbl-primer besar penuh" data-bayar' + (hh.baris.length ? '' : ' disabled') + '>' + ikon('printer', 'ik-s') + 'Bayar &amp; Cetak Nota</button><button class="tbl tbl-garis besar penuh" data-hold>' + ikon('bookmark', 'ik-s') + (hh.baris.length ? 'Simpan Hold' : 'Buka Bill Tersimpan') + '</button>';
  var ekstra = '<div class="chips no-scroll"><button class="chip kecil garis" data-diskon-nota>' + ikon('persen', 'ik-xs') + (st.diskon_nota ? 'Diskon nota: ' + (st.diskon_nota.jenis === 'persen' ? st.diskon_nota.nilai + '%' : rp(st.diskon_nota.nilai)) : 'Diskon nota') + '</button><button class="chip kecil garis" data-catatan>' + ikon('pensil', 'ik-xs') + (st.catatan ? 'Catatan ✓' : 'Catatan') + '</button>' + (st.hold_nama ? '<span class="stat stat-mint" style="height:34px">Hold: ' + h(st.hold_nama) + '</span>' : '') + '</div>';
  if (mobile) return diskonBaris + '<div class="kartu">' + pelBaris + '<div class="sekat"></div>' + ekstra + '</div><div class="kartu"><h3 class="t-lg" style="margin-bottom:14px">Ringkasan Pembayaran</h3>' + ringkas + '</div><div class="kartu">' + metodeKartu + '</div><div class="daftar" style="gap:12px">' + tombol + '</div>';
  return diskonBaris + (diskonBaris ? '<div class="sekat" style="margin:2px 0"></div>' : '') + pelBaris + ekstra + '<div>' + ringkas + '</div>' + metodeKartu + '<div class="pk-tombol">' + tombol + '</div>';
}

/* ---------- penanganan klik keranjang & bayar (terpasang pada elemen halaman) ---------- */
function pasangAksiKeranjang(ctx, gambarUlang) {
  var hitungUlang = function () { gambarUlang(); };
  ctx.on('click', '[data-qi]', function (e, b) { var p = b.getAttribute('data-qi').split('|'), it = Keranjang.st.items[+p[0]]; if (it) Keranjang.ubahQty(+p[0], it.qty + +p[1]); });
  ctx.on('click', '[data-qedit]', function (e, b) { var i = +b.getAttribute('data-qedit'), it = Keranjang.st.items[i], v = prompt('Jumlah', it ? it.qty : 1); if (v !== null) Keranjang.ubahQty(i, keAngka(v)); });
  ctx.on('click', '[data-hapus-i]', function (e, b) { Keranjang.hapus(+b.getAttribute('data-hapus-i')); });
  ctx.on('click', '[data-kosongkan]', function () { if (!Keranjang.st.items.length) return; konfirmasi('Kosongkan keranjang?', 'Semua item di keranjang akan dihapus.', { ya: 'Kosongkan', bahaya: true }).then(function (ok) { if (ok) { Keranjang.kosongkan(); resetBayar(); } }); });
  ctx.on('click', '[data-metode]', function (e, b) { Bayar.metode = b.getAttribute('data-metode'); hitungUlang(); });
  ctx.on('click', '[data-tunai]', function (e, b) { Bayar.tunai = b.getAttribute('data-tunai'); hitungUlang(); });
  ctx.on('click', '[data-ewallet]', function (e, b) { Bayar.ewallet = b.getAttribute('data-ewallet'); hitungUlang(); });
  ctx.on('click', '[data-dpm]', function (e, b) { Bayar.dpMetode = b.getAttribute('data-dpm'); hitungUlang(); });
  ctx.on('change', '[data-input="jt"]', function (e, i) { Keranjang.st.jatuh_tempo = i.value; Keranjang.simpan(); });
  ctx.on('input', '[data-input="ref"]', function (e, i) { Bayar.ref = i.value; });
  var formatRp = function (i, kunci) { var n = keAngka(i.value), pos = i.value.length - i.selectionStart; i.value = n ? rp(n, true) : ''; try { i.setSelectionRange(i.value.length - pos, i.value.length - pos); } catch (x) { } Bayar[kunci] = String(n || ''); };
  ctx.on('input', '[data-input="tunai"]', function (e, i) { formatRp(i, 'tunai'); perbaruiKembalian(ctx.el); });
  ctx.on('change', '[data-input="tunai"]', function () { hitungUlang(); });
  ctx.on('change', '[data-input="dp"]', function (e, i) { formatRp(i, 'dp'); hitungUlang(); });
  ctx.on('click', '[data-bukti]', function () { pilihBerkas('image/*').then(function (f) { if (!f) return; return kompresGambar(f, 1000, .75).then(function (d) { Bayar.bukti = d; hitungUlang(); Toast.tampil('Bukti dilampirkan'); }); }).catch(galatKeToast); });
  ctx.on('click', '[data-perbesar]', function (e, im) { Lembar.buka({ judul: 'QRIS ' + toko().nama_toko, isi: '<img src="' + h(im.src) + '" alt="QRIS" style="width:100%;max-width:420px;margin:0 auto;border-radius:16px">' }); });
  ctx.on('click', '[data-pilih-pel]', function () { lembarPelanggan(function (c) { Keranjang.st.id_pelanggan = c ? c.id : ''; Keranjang.st.pelanggan = c ? { id: c.id, nama: c.nama, no_hp: c.no_hp, sisa_piutang: c.sisa_piutang, batas_piutang: c.batas_piutang } : null; Keranjang.simpan(); }); });
  ctx.on('click', '[data-diskon-nota]', function () { lembarDiskonNota(); });
  ctx.on('click', '[data-catatan]', function () { konfirmasi('Catatan transaksi', 'Catatan tampil di nota.', { input: 'Catatan', ya: 'Simpan' }).then(function (v) { if (v) { Keranjang.st.catatan = v; Keranjang.simpan(); } }); });
  ctx.on('click', '[data-hold]', function (e, b) { holdSimpan(b); });
  ctx.on('click', '[data-bayar]', function (e, b) { prosesBayar(b); });
}
function perbaruiKembalian(root) {
  var k = $('.kembalian', root); if (!k || Bayar.metode !== 'tunai') return;
  var tot = Keranjang.hitung().total, d = keAngka(Bayar.tunai), kurang = d && d < tot;
  k.classList.toggle('kurang', !!kurang); k.querySelector('span').textContent = kurang ? 'Kurang:' : 'Kembalian:'; k.querySelector('b').textContent = rp(kurang ? tot - d : Math.max(0, (d || tot) - tot));
}
function lembarDiskonNota() {
  var d = Keranjang.st.diskon_nota || { jenis: 'persen', nilai: '' }, batas = (Sesi.boot && Sesi.boot.batas_diskon) || 0;
  Lembar.buka({ judul: 'Diskon per Nota', isi: '<div class="chips"><button class="chip' + (d.jenis === 'persen' ? ' aktif' : '') + '" data-j="persen">Persen %</button><button class="chip' + (d.jenis === 'nominal' ? ' aktif' : '') + '" data-j="nominal">Nominal Rp</button></div><div class="masukan"><input id="dn" inputmode="numeric" value="' + (d.nilai || '') + '" placeholder="0" autofocus></div><span class="bantuan">' + (Sesi.peran() === 'KASIR' ? 'Batas diskon manual kasir ' + batas + '% dari total belanja. Lebih dari itu perlu PIN Owner saat bayar.' : 'Diskon tambahan di luar promo otomatis.') + '</span>',
    kaki: '<button class="tbl tbl-garis" data-hapusd>Hapus diskon</button><button class="tbl tbl-primer" data-ok>Terapkan</button>',
    onBuka: function (el, api) { var j = d.jenis; el.addEventListener('click', function (e) { var b = e.target.closest('[data-j]'); if (b) { j = b.getAttribute('data-j'); $$('[data-j]', el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); }
      if (e.target.closest('[data-hapusd]')) { Keranjang.st.diskon_nota = null; Keranjang.simpan(); api.tutup(); }
      if (e.target.closest('[data-ok]')) { var v = keAngka(el.querySelector('#dn').value); if (j === 'persen' && v > 100) { Toast.tampil('Maksimal 100%.', 'galat'); return; } Keranjang.st.diskon_nota = v > 0 ? { jenis: j, nilai: v } : null; Keranjang.simpan(); api.tutup(); } }); } });
}

/* ---------- proses bayar (1 panggilan; otorisasi PIN bila perlu) ---------- */
function prosesBayar(btn, pin) {
  var st = Keranjang.st, hh = Keranjang.hitung();
  if (!hh.baris.length) { Toast.tampil('Keranjang kosong.', 'galat'); return; }
  if (hh.galat.length) { Toast.tampil(hh.galat[0], 'galat'); return; }
  var kurang = Keranjang.stokCukup(); if (kurang.length) { Toast.tampil('Stok tidak cukup: ' + kurang.join(', '), 'galat'); return; }
  var bayar = [];
  if (Bayar.metode === 'tunai') { var d = keAngka(Bayar.tunai) || hh.total; if (d < hh.total) { Toast.tampil('Uang diterima kurang ' + rp(hh.total - d) + '. Pilih Piutang untuk bayar sebagian.', 'galat'); return; } bayar = [{ metode: 'tunai', nominal: d }]; }
  else if (Bayar.metode === 'piutang') { if (!st.id_pelanggan) { Toast.tampil('Pilih pelanggan untuk piutang.', 'galat'); return; } var dp = keAngka(Bayar.dp); if (dp >= hh.total) { Toast.tampil('Uang muka sama dengan/melebihi total. Pilih metode lunas.', 'galat'); return; } if (dp > 0) bayar = [{ metode: Bayar.dpMetode, nominal: dp }]; }
  else { if (Bayar.metode === 'ewallet' && !Bayar.ewallet) { Toast.tampil('Pilih jenis e-wallet.', 'galat'); return; } bayar = [{ metode: Bayar.metode, nominal: hh.total, no_referensi: (Bayar.ewallet ? Bayar.ewallet + ' ' : '') + Bayar.ref, bukti: Bayar.bukti }]; }
  pastikanShift().then(function (ok) {
    if (!ok) return;
    var payload = { items: st.items, diskon_nota: st.diskon_nota, id_pelanggan: st.id_pelanggan, pembayaran: bayar, jatuh_tempo: Bayar.metode === 'piutang' ? (st.jatuh_tempo || '') : '', catatan: st.catatan, hold_id: st.hold_id, klien_id: Bayar.klien, pin_owner: pin || '' };
    return sibuk(btn, T('transaksi.simpan', payload, { sesudah: [['produk.list', {}]] })).then(function (r) {
      Keranjang.kosongkan(); resetBayar();
      var n = r.nota, prefs = Perangkat.ambil();
      if (prefs.kertas === 'A4' || prefs.kertas === 'A5') Struk.cetak('', {}, { kertas: prefs.kertas, htmlA4: Struk.htmlA4(n, toko()) });
      else Struk.cetak(Struk.template('STRUK'), Struk.dataNota(n, toko()), {}).catch(function () { });
      lembarSukses(n);
    }).catch(function (e) {
      if (e.code === 'BUTUH_OTORISASI') return mintaPIN(e.message).then(function (p) { if (p) prosesBayar(btn, p); });
      if (e.code === 'SHIFT_TUTUP') { Sesi.boot.shift = null; return prosesBayar(btn, pin); }
      galatKeToast(e);
    });
  });
}
function lembarSukses(n) {
  Lembar.buka({ judul: 'Transaksi Berhasil', isi: '<div class="kosong" style="padding:6px 0 0">' + '<div class="kpi-baris" style="padding:0"><div class="ikon-k" style="background:var(--aksen-cerah);color:var(--primer-tua)">' + ikon('cekBulat', 'ik-l') + '</div></div><b style="font-size:19px">' + h(n.no_nota) + '</b><span>' + h(n.pelanggan.nama) + ' · ' + h(n.status) + '</span></div>' +
    '<div class="kartu rapat"><div class="baris-info"><span class="redup-3">Total</span><b class="angka">' + rp(n.total) + '</b></div>' + (n.kembalian ? '<div class="kembalian" style="margin-top:8px"><span>Kembalian:</span><b>' + rp(n.kembalian) + '</b></div>' : '') + (n.piutang ? '<div class="kembalian kurang" style="margin-top:8px"><span>Piutang s.d. ' + h(tglID(n.piutang.jatuh_tempo)) + '</span><b>' + rp(n.piutang.sisa) + '</b></div>' : '') + '</div>',
    kaki: '<button class="tbl tbl-garis" data-cetak>' + ikon('printer', 'ik-s') + 'Cetak Ulang</button><a class="tbl tbl-garis" href="#/nota/' + encodeURIComponent(n.no_nota) + '">' + ikon('dokumen', 'ik-s') + 'Nota</a><button class="tbl tbl-primer" data-tutup>Transaksi Baru</button>',
    onBuka: function (el) { el.querySelector('[data-cetak]').onclick = function () { Struk.cetak(Struk.template('STRUK'), Struk.dataNota(n, toko()), {}); }; } });
}

/* ================================================================
 * BERANDA / KASIR POS
 * ================================================================ */
Router.daftar('beranda', {
  judul: 'Beranda', peran: ['OWNER', 'KASIR'], nav: 'beranda',
  muat: function () { return [['produk.list', {}]]; },
  render: function (ctx) {
    return Q('produk.list', {}).then(function (d) {
      if (ctx.basi()) return;
      if (!Keranjang.st) Keranjang.muat();
      return LEBAR.matches ? renderPOS(ctx, d) : renderBerandaMobile(ctx, d);
    });
  }
});
Router.daftar('keranjang', {
  judul: 'Keranjang', peran: ['OWNER', 'KASIR'], nav: 'keranjang', navD: 'beranda',
  muat: function () { return [['produk.list', {}]]; },
  render: function (ctx) {
    return Q('produk.list', {}).then(function (d) {
      if (ctx.basi()) return; if (!Keranjang.st) Keranjang.muat();
      if (LEBAR.matches) return renderPOS(ctx, d);
      var gambar = function () {
        var hh = Keranjang.hitung(), st = Keranjang.st;
        ctx.el.innerHTML = '<header class="kepala"><a class="tbl-ikon" href="#/beranda" aria-label="Kembali">' + ikon('kembali') + '</a><div class="judul tengah" style="font-size:19px;line-height:24px">Keranjang &amp;<br>Pembayaran</div><button class="tbl tbl-garis kecil" data-hold style="height:46px;padding:0 14px">' + ikon('jeda', 'ik-s') + '<span style="line-height:16px;text-align:left;font-size:13px">Hold<br>Bill</span></button></header>' +
          '<div class="isi-hal" style="padding-top:18px;display:grid;gap:16px"><div class="bagian-judul" style="margin:0"><h2 style="display:flex;gap:10px;align-items:center">Daftar Belanja <span class="stat stat-mint">' + hh.baris.length + ' Item</span></h2>' + (hh.baris.length ? '<button class="tbl-merah-teks" data-kosongkan>' + ikon('sapu', 'ik-xs') + 'Kosongkan</button>' : '') + '</div>' +
          '<div class="daftar">' + htmlItemKeranjang(hh, true) + '</div>' + (hh.baris.length ? htmlPembayaran(hh, true) : '<a class="tbl tbl-primer" href="#/beranda">' + ikon('toko', 'ik-s') + 'Mulai Belanja</a><button class="tbl tbl-garis" data-hold>' + ikon('jeda', 'ik-s') + 'Buka Bill Tersimpan</button>') + '</div>';
      };
      gambar(); Keranjang.dengar(gambar); pasangAksiKeranjang(ctx, gambar);
    });
  }
});

function renderBerandaMobile(ctx, d) {
  var t = toko(), list = d.produk, laris = list.slice().sort(function (a, b) { return b.terjual_30h - a.terjual_30h; });
  var st = HST.beranda = HST.beranda || { q: '' };
  var contohKat = {}; list.forEach(function (p) { if (p.foto && !contohKat[p.kategori]) contohKat[p.kategori] = p; });
  var promoProduk = list.filter(function (p) { return infoHargaProduk(p, d.diskon).pct > 0; });
  var gridHtml = function () {
    var q = st.q.toLowerCase(), l = q ? list.filter(function (p) { return (p.nama + ' ' + p.kode + ' ' + p.merek + ' ' + p.kategori).toLowerCase().indexOf(q) >= 0; }) : laris.slice(0, 12);
    return l.length ? l.map(function (p) { return kartuProduk(p); }).join('') : '<div class="kosong" style="grid-column:1/-1">' + ikon('cari') + '<b>Produk tidak ditemukan</b><span>Coba kata lain atau scan barcode.</span></div>';
  };
  ctx.el.innerHTML = '<header class="kepala"><div class="kepala-toko"><div class="pin">' + ikon('pin') + '</div><div style="min-width:0"><small>Toko</small><b>' + h(t.nama_toko) + '</b></div></div><div class="aksi">' + App.tombolKepala().replace(/tbl-ikon/g, 'tbl-ikon polos') + '</div></header>' +
    '<div class="isi-hal"><div style="padding-top:18px"><label class="cari"><span class="layar-pembaca">Cari produk</span>' + ikon('cari') + '<input id="b-q" placeholder="Cari produk, kode, atau scan barcode" value="' + h(st.q) + '" enterkeyhint="search" autocomplete="off"><button class="tbl-scan" type="button" data-scan aria-label="Scan barcode">' + ikon('scan') + '</button></label></div>' +
    '<div id="b-atas"' + (st.q ? ' hidden' : '') + '><div class="bagian"><div class="carousel"><div class="slider no-scroll" id="b-slider">' +
    '<div class="banner"><div class="daun-bg"></div><div class="teks"><h2>' + h(t.promo_judul || 'Promo Pekan Ini') + '</h2><p>' + h(t.promo_sub || '') + '</p><button class="tbl tbl-putih" data-promo>Lihat Promo</button></div><div class="gambar">' + Gambar.promo() + '</div></div>' +
    (promoProduk.slice(0, 2).map(function (p) { var i = infoHargaProduk(p, d.diskon); return '<div class="banner"><div class="daun-bg"></div><div class="teks"><h2>Hemat ' + i.pct + '%</h2><p>' + h(p.nama) + ' kini ' + rp(i.harga) + '</p><button class="tbl tbl-putih" data-produk="' + p.id + '">Lihat Produk</button></div><div class="gambar" style="background:#fff">' + Gambar.produk(p) + '</div></div>'; }).join('')) +
    '</div><div class="titik-nav" id="b-titik">' + [0].concat(promoProduk.slice(0, 2)).map(function (x, i) { return '<i class="' + (i ? '' : 'aktif') + '"></i>'; }).join('') + '</div></div></div>' +
    '<div class="bagian"><div class="bagian-judul"><h2>Belanja per Kategori</h2><a class="tautan" href="#/kategori">Lihat semua</a></div><div class="grid-kategori">' + d.kategori.slice(0, 4).map(function (k) { return '<a class="ubin-kat" href="#/kategori/' + encodeURIComponent(k.nama) + '"><div class="kotak">' + Gambar.kategori(k.nama, contohKat[k.nama]) + '</div><span>' + h(k.nama) + '</span></a>'; }).join('') + '</div></div></div>' +
    '<div class="bagian"><div class="bagian-judul"><h2 id="b-jdl">' + (st.q ? 'Hasil Pencarian' : 'Produk Terlaris') + '</h2><span class="redup" id="b-n"></span></div><div class="grid-produk" id="b-grid">' + gridHtml() + '</div></div></div>';
  var perbaruiN = function () { $('#b-n', ctx.el).textContent = $$('#b-grid .kartu-produk', ctx.el).length + ' produk'; }; perbaruiN();
  ctx.on('input', '#b-q', debounce(function (e) { st.q = e.target.value; $('#b-atas', ctx.el).hidden = !!st.q; $('#b-jdl', ctx.el).textContent = st.q ? 'Hasil Pencarian' : 'Produk Terlaris'; $('#b-grid', ctx.el).innerHTML = gridHtml(); perbaruiN(); }, 120));
  ctx.on('keydown', '#b-q', function (e, i) { if (e.key === 'Enter') { var p = cariKode(i.value, list); if (p) { if (Keranjang.tambah(p)) Toast.tampil(p.nama + ' ditambahkan'); i.value = ''; st.q = ''; i.dispatchEvent(new Event('input', { bubbles: true })); } } });
  pasangAksiKatalog(ctx, list);
  ctx.nanti(function () {
    var sl = $('#b-slider', ctx.el); if (!sl) return;
    sl.addEventListener('scroll', debounce(function () { var i = Math.round(sl.scrollLeft / sl.clientWidth); $$('#b-titik i', ctx.el).forEach(function (x, k) { x.classList.toggle('aktif', k === i); }); }, 60), { passive: true });
    App.toastLime(); App.perbaruiLencana();
  });
}
function pasangAksiKatalog(ctx, list) {
  var pm = {}; list.forEach(function (p) { pm[p.id] = p; });
  ctx.on('click', '[data-tambah]', function (e, b) { e.stopPropagation(); var p = pm[b.getAttribute('data-tambah')]; if (!p) return; var sat = Keranjang.tambah(p); if (!sat) return; if (b.animate) b.animate([{ transform: 'scale(.85)' }, { transform: 'scale(1)' }], { duration: 180 }); if (!LEBAR.matches) Toast.tampil(p.nama + ' (' + sat + ') ditambahkan'); });
  ctx.on('click', '[data-produk]', function (e, c) { if (e.target.closest('[data-tambah]')) return; var p = pm[c.getAttribute('data-produk')]; if (p) lembarProduk(p); });
  ctx.on('keydown', '.kartu-produk', function (e, c) { if (e.key === 'Enter' && e.target === c) { var p = pm[c.getAttribute('data-produk')]; if (p) lembarProduk(p); } });
  ctx.on('click', '[data-scan]', function () { lembarScan(function (kode) { var p = cariKode(kode, list); if (p) { if (bolehJual()) { Keranjang.tambah(p); Toast.tampil(p.nama + ' ditambahkan'); } else lembarProduk(p); } else Toast.tampil('Kode ' + kode + ' tidak ditemukan.', 'galat'); }); });
}

function renderPOS(ctx, d) {
  var t = toko(), list = d.produk, st = HST.pos = HST.pos || { kat: '', q: '' };
  var gridHtml = function () {
    var q = st.q.toLowerCase(), l = list.filter(function (p) { return (!st.kat || p.kategori === st.kat) && (!q || (p.nama + ' ' + p.kode + ' ' + p.merek).toLowerCase().indexOf(q) >= 0); });
    return l.length ? l.map(function (p) { return kartuProduk(p); }).join('') : '<div class="kosong" style="grid-column:1/-1">' + ikon('cari') + '<b>Produk tidak ditemukan</b></div>';
  };
  ctx.el.innerHTML = '<div class="pos"><section class="pos-kiri"><div class="pos-kepala"><div><h1>Kasir / POS</h1><small>' + h(t.nama_toko) + '</small></div>' +
    '<label class="cari"><span class="layar-pembaca">Cari produk</span>' + ikon('cari') + '<input id="p-q" placeholder="Cari produk, kode, atau scan barcode..." value="' + h(st.q) + '" autocomplete="off" autofocus><button class="tbl-scan" type="button" data-scan aria-label="Scan barcode">' + ikon('scan') + '</button></label>' + App.tombolKepala().replace(/class="tbl-ikon"/g, 'class="tbl-ikon bulat"') + '</div>' +
    '<div class="chips no-scroll" id="p-chips"><button class="chip' + (st.kat ? '' : ' aktif') + '" data-kat="">Semua Produk</button>' + d.kategori.map(function (k) { return '<button class="chip' + (st.kat === k.nama ? ' aktif' : '') + '" data-kat="' + h(k.nama) + '">' + h(k.nama) + '</button>'; }).join('') + '</div>' +
    '<div class="grid-produk" id="p-grid" style="margin-top:22px">' + gridHtml() + '</div></section>' +
    '<aside class="pos-kanan" id="p-kanan" aria-label="Keranjang"></aside></div>';
  var kanan = $('#p-kanan', ctx.el);
  var gambarKanan = function () {
    var hh = Keranjang.hitung(), gulir = kanan.querySelector('.pk-isi') ? kanan.querySelector('.pk-isi').scrollTop : 0, aktif = document.activeElement && document.activeElement.getAttribute('data-input');
    kanan.innerHTML = '<div class="pk-kepala"><h2>Keranjang</h2><span class="stat stat-mint">' + hh.baris.length + ' Item</span><span style="flex:1"></span><button class="tbl tbl-garis mini" data-hold>' + (hh.baris.length ? 'Hold Bill' : 'Bill Tersimpan') + '</button><button class="tbl-merah-teks" data-kosongkan style="font-size:13.5px">Kosongkan</button></div>' +
      '<div class="pk-isi">' + htmlItemKeranjang(hh, false) + '</div><div class="pk-kaki">' + htmlPembayaran(hh, false) + '</div>';
    var isi = kanan.querySelector('.pk-isi'); if (isi) isi.scrollTop = gulir;
    if (aktif) { var i = kanan.querySelector('[data-input="' + aktif + '"]'); if (i) { i.focus(); try { i.setSelectionRange(i.value.length, i.value.length); } catch (e) { } } }
  };
  gambarKanan(); Keranjang.dengar(gambarKanan); pasangAksiKeranjang(ctx, gambarKanan);
  ctx.on('input', '#p-q', debounce(function (e) { st.q = e.target.value; $('#p-grid', ctx.el).innerHTML = gridHtml(); }, 100));
  ctx.on('keydown', '#p-q', function (e, i) { if (e.key === 'Enter') { var p = cariKode(i.value, list) || (st.q && list.filter(function (x) { return (x.nama + ' ' + x.kode).toLowerCase().indexOf(st.q.toLowerCase()) >= 0; }).length === 1 ? list.filter(function (x) { return (x.nama + ' ' + x.kode).toLowerCase().indexOf(st.q.toLowerCase()) >= 0; })[0] : null); if (p) { Keranjang.tambah(p); i.value = ''; st.q = ''; $('#p-grid', ctx.el).innerHTML = gridHtml(); } } });
  ctx.on('click', '[data-kat]', function (e, b) { st.kat = b.getAttribute('data-kat'); $$('[data-kat]', ctx.el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); $('#p-grid', ctx.el).innerHTML = gridHtml(); });
  pasangAksiKatalog(ctx, list);
  ctx.nanti(function () { App.perbaruiLencana(); });
}

/* ================================================================
 * KATEGORI
 * ================================================================ */
Router.daftar('kategori', {
  judul: 'Kategori', nav: 'kategori',
  muat: function () { return [['produk.list', {}]]; },
  render: function (ctx) {
    return Q('produk.list', {}).then(function (d) {
      if (ctx.basi()) return;
      var kat = ctx.param || '', st = HST.kategori = HST.kategori || { q: '' }, list = d.produk;
      var contoh = {}; list.forEach(function (p) { if (p.foto && !contoh[p.kategori]) contoh[p.kategori] = p; });
      var baru = bacaLokal('tk_baru', []).map(function (id) { return list.filter(function (p) { return p.id === id; })[0]; }).filter(Boolean);
      var isiGrid = function () {
        var q = st.q.toLowerCase();
        if (!kat && !q) return '<div class="grid-kategori tiga">' + d.kategori.map(function (k) { return '<a class="ubin-kat" href="#/kategori/' + encodeURIComponent(k.nama) + '"><div class="kotak">' + Gambar.kategori(k.nama, contoh[k.nama]) + '</div><span>' + h(k.nama) + '</span><small>' + k.jumlah + ' produk</small></a>'; }).join('') + '</div>' +
          (baru.length ? '<div class="bagian"><div class="bagian-judul"><h2>Baru Dilihat</h2><a class="tautan" href="#/beranda">Lihat Semua</a></div><div class="slider no-scroll" style="gap:14px">' + baru.map(function (p) { var i = infoHargaProduk(p, d.diskon); return '<div class="kartu-produk" data-produk="' + p.id + '" style="flex:0 0 220px"><div class="foto">' + Gambar.produk(p) + '</div><div class="nama" style="min-height:auto;-webkit-line-clamp:1">' + h(p.nama) + '</div><div class="b-sm redup" style="font-size:14px">' + h(i.s.nama_satuan) + ' • ' + h(p.kode) + '</div><div class="harga hijau">' + rp(i.harga) + '</div></div>'; }).join('') + '</div></div>' : '');
        var l = list.filter(function (p) { return (!kat || p.kategori === kat) && (!q || (p.nama + ' ' + p.kode + ' ' + p.merek).toLowerCase().indexOf(q) >= 0); });
        return '<div class="bagian-judul"><h2>' + h(kat || 'Hasil pencarian') + '</h2><span class="redup">' + l.length + ' produk</span></div><div class="grid-produk">' + (l.length ? l.map(function (p) { return kartuProduk(p); }).join('') : '<div class="kosong" style="grid-column:1/-1">' + ikon('cari') + '<b>Produk tidak ditemukan</b></div>') + '</div>';
      };
      ctx.el.innerHTML = '<header class="kepala"><a class="tbl-ikon" href="' + (kat ? '#/kategori' : '#/' + App.halamanAwal()) + '" aria-label="Kembali">' + ikon('kembali') + '</a><div class="judul tengah">' + h(kat || 'Kategori') + '</div><div class="aksi">' + App.tombolKepala() + '</div></header>' +
        '<div class="isi-hal"><div class="judul-hal hanya-desktop"><div><h1>' + h(kat || 'Kategori') + '</h1><p>Telusuri produk per kategori, cek harga dan stok.</p></div></div>' +
        '<div style="padding-top:18px" class="hanya-mobile"></div><label class="cari"><span class="layar-pembaca">Cari</span>' + ikon('cari') + '<input id="k-q" placeholder="Cari produk, SKU, atau merek..." value="' + h(st.q) + '" autocomplete="off"><button class="tbl-scan" type="button" data-scan aria-label="Scan barcode">' + ikon('scan') + '</button></label>' +
        '<div class="chips no-scroll" style="margin-top:18px"><a class="chip garis' + (kat ? '' : ' aktif') + '" href="#/kategori">Semua Kategori</a>' + d.kategori.map(function (k) { return '<a class="chip garis' + (kat === k.nama ? ' aktif' : '') + '" href="#/kategori/' + encodeURIComponent(k.nama) + '">' + h(k.nama) + '</a>'; }).join('') + '</div>' +
        '<div class="bagian" id="k-isi">' + isiGrid() + '</div></div>';
      ctx.on('input', '#k-q', debounce(function (e) { st.q = e.target.value; $('#k-isi', ctx.el).innerHTML = isiGrid(); }, 120));
      pasangAksiKatalog(ctx, list);
      ctx.nanti(function () { App.perbaruiLencana(); var a = $('.chips .aktif', ctx.el); if (a && a.scrollIntoView) a.scrollIntoView({ inline: 'center', block: 'nearest' }); });
    });
  }
});

/* ================================================================
 * PRATINJAU & CETAK NOTA (thermal + A4/A5)
 * ================================================================ */
Router.daftar('nota', {
  judul: 'Pratinjau Nota', nav: 'pesanan', navD: 'pesanan',
  render: function (ctx) {
    var no = ctx.param;
    return Q('transaksi.detail', { no_nota: no }).then(function (n) {
      if (ctx.basi()) return;
      var t = toko(), pref = Perangkat.ambil(), st = HST.nota = HST.nota || { kertas: pref.kertas };
      var data = Struk.dataNota(n, t), tpl = Struk.template('STRUK') || '';
      var label = { bluetooth: 'Bluetooth Langsung (Web Bluetooth)', rawbt: 'RawBT (Android)', dialog: 'Dialog Cetak Browser / USB' };
      var desktop = LEBAR.matches, batal = n.status === 'Batal' || n.status === 'Dibatalkan';
      var thermal = function (k) { return Struk.html(Struk.render(tpl, data, { kertas: k, logo: pref.logo, qr: pref.qr, hemat: pref.hemat }), { kertas: k, fs: desktop ? 13 : (k === '58' ? 14 : 11) }); };
      var preview = function () {
        if (desktop) return '<div style="display:grid;grid-template-columns:minmax(0,' + (st.kertas === '58' ? '0.8' : '1') + 'fr) minmax(0,1.35fr);gap:28px;align-items:start;margin-top:26px">' +
          '<div><div class="bagian-judul"><h2 style="display:flex;align-items:center;gap:10px;font-size:20px"><i style="width:10px;height:10px;border-radius:50%;background:' + (st.kertas !== 'A4' ? 'var(--aksen)' : 'var(--garis-2)') + '"></i>Pratinjau Nota Thermal ' + (st.kertas === '58' ? '58' : '80') + 'mm</h2><span class="stat stat-mint">' + (batal ? 'Dibatalkan' : 'Siap Cetak') + '</span></div>' + thermal(st.kertas === '58' ? '58' : '80') + '</div>' +
          '<div><div class="bagian-judul"><h2 style="display:flex;align-items:center;gap:10px;font-size:20px"><i style="width:10px;height:10px;border-radius:50%;background:' + (st.kertas === 'A4' ? 'var(--aksen)' : 'var(--garis-2)') + '"></i>Pratinjau Nota Formal A4 / A5</h2><span class="stat stat-abu">Format Dokumen Resmi</span></div>' + Struk.htmlA4(n, t) + '</div></div>';
        return '<div style="background:var(--abu-2);border-radius:22px;padding:16px;margin-top:16px;overflow-x:auto">' + (st.kertas === 'A4' ? Struk.htmlA4(n, t) : thermal(st.kertas)) + '</div>';
      };
      var kartuMetode = '<div class="kartu rapat" style="display:flex;align-items:center;gap:14px;' + (desktop ? 'background:var(--abu);border-color:var(--garis)' : '') + '"><div class="ikon-b" style="width:46px;height:46px;border-radius:50%;background:var(--mint-2);display:grid;place-items:center;color:var(--primer)">' + ikon(pref.metode === 'bluetooth' ? 'bluetooth' : pref.metode === 'rawbt' ? 'hp' : 'usb') + '</div><div style="flex:1;min-width:0">' + (desktop ? '' : '<small class="redup b-sm">Metode Cetak Aktif</small>') + '<b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + h(label[pref.metode]) + (desktop ? ' (Aktif)' : '') + '</b></div><a class="tbl tbl-putih mini" href="#/profil" style="border:1px solid var(--garis)">Ubah</a></div>';
      var chips = '<div class="chips no-scroll">' + [['58', 'Thermal 58mm'], ['80', 'Thermal 80mm'], ['A4', 'Nota A4 / A5']].map(function (k) { return '<button class="chip' + (st.kertas === k[0] ? ' aktif' : '') + '" data-kertas="' + k[0] + '">' + k[1] + '</button>'; }).join('') + '</div>';
      var dok = '<div class="kartu" style="margin-top:22px;display:grid;gap:12px"><div class="kartu-judul" style="margin:0"><h3>Dokumen Resmi (PDF di Google Drive)</h3><div class="ikon-kotak">' + ikon('dokumen') + '</div></div><p class="redup-3 b-sm">Invoice & kwitansi dibuat dari template Google Docs milik toko, bernomor resmi, ber-QR verifikasi dan hash SHA-256.</p>' +
        (n.dokumen && n.dokumen.length ? '<div class="daftar" style="gap:8px">' + n.dokumen.map(function (x) { return '<a class="radio-kartu" href="' + h(x.url) + '" target="_blank" rel="noopener">' + ikon('pdf') + '<div style="flex:1"><b>' + h(x.nomor) + '</b><div class="b-sm redup">' + (x.jenis === 'KWT' ? 'Kwitansi' : 'Invoice') + '</div></div>' + ikon('tautan', 'ik-s') + '</a>'; }).join('') + '</div>' : '') +
        (bolehJual() && !batal ? '<div class="chips bungkus"><button class="tbl tbl-garis kecil" data-dok="INV">' + ikon('dokumen', 'ik-s') + 'Terbitkan Invoice</button><button class="tbl tbl-garis kecil" data-dok="KWT">' + ikon('koin', 'ik-s') + 'Terbitkan Kwitansi</button></div>' : '') +
        (Sesi.peran() === 'OWNER' && !batal ? '<div class="sekat"></div><button class="tbl tbl-bahaya kecil" data-batal style="justify-self:start">' + ikon('urungkan', 'ik-s') + 'Batalkan Transaksi</button>' : '') + (batal ? '<span class="stat stat-merah">Dibatalkan: ' + h(n.alasan_batal) + '</span>' : '') + '</div>';
      var meta = 'Nomor Nota: #' + h(n.no_nota) + ' • ' + h(tglID(n.tanggal)) + ', ' + jamID(n.tanggal) + ' WIB • Kasir: ' + h(n.kasir);
      ctx.el.innerHTML = desktop
        ? '<div class="isi-hal"><div class="judul-hal" style="padding-bottom:20px"><div><a class="redup-3" href="#/pesanan?tab=riwayat" style="display:inline-flex;gap:6px;align-items:center;font-weight:500;margin-bottom:8px">' + ikon('kembali', 'ik-xs') + 'Kembali ke Daftar Pesanan</a><h1 style="font-size:32px;line-height:40px">Pratinjau &amp; Cetak Nota</h1><p>' + meta + '</p></div><div style="display:flex;gap:12px;align-self:center"><button class="tbl tbl-garis besar" data-wa>' + ikon('bagikan', 'ik-s') + 'Bagikan WhatsApp</button><button class="tbl tbl-primer besar" data-cetak>' + ikon('printer', 'ik-s') + 'Cetak Nota Sekarang</button></div></div>' +
          '<div class="kartu" style="display:flex;align-items:center;gap:16px;justify-content:space-between;flex-wrap:wrap;padding:18px 20px"><div style="display:flex;align-items:center;gap:14px"><span class="redup-3" style="font-weight:500">Ukuran Kertas:</span>' + chips + '</div>' + kartuMetode + '</div><div id="n-prev">' + preview() + '</div>' + dok + '</div>'
        : '<header class="kepala"><a class="tbl-ikon polos" href="#/pesanan?tab=riwayat" aria-label="Kembali" style="width:auto;padding:0 8px;gap:6px;display:flex">' + ikon('kembali') + '<b style="font-size:15px">Kembali</b></a><div class="judul" style="font-size:19px">Pratinjau Nota<small>#' + h(n.no_nota) + ' • ' + h(tglID(n.tanggal)) + ', ' + jamID(n.tanggal) + ' WIB</small></div></header>' +
          '<div class="isi-hal" style="padding-top:16px;padding-bottom:110px;display:grid;gap:14px">' + chips + kartuMetode + '<div id="n-prev">' + preview() + '</div>' + dok + '</div>' +
          '<div style="position:fixed;left:0;right:0;bottom:calc(var(--nav-h) + var(--aman-b));padding:12px 16px;background:var(--putih);border-top:1px solid var(--garis);display:flex;gap:12px;z-index:35"><button class="tbl tbl-garis besar" style="flex:1" data-wa>' + ikon('bagikan', 'ik-s') + 'Bagikan WhatsApp</button><button class="tbl tbl-primer besar" style="flex:1" data-cetak>' + ikon('printer', 'ik-s') + 'Cetak Nota</button></div>';
      ctx.on('click', '[data-kertas]', function (e, b) { st.kertas = b.getAttribute('data-kertas'); $$('[data-kertas]', ctx.el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); $('#n-prev', ctx.el).innerHTML = preview(); });
      ctx.on('click', '[data-cetak]', function () { if (st.kertas === 'A4') Struk.cetak('', {}, { kertas: 'A4', htmlA4: Struk.htmlA4(n, t) }); else Struk.cetak(tpl, data, { kertas: st.kertas }); });
      ctx.on('click', '[data-wa]', function () {
        var teks = Struk.waTeks(Struk.render(tpl, data, { kertas: '58' })), hp = n.pelanggan.hp ? String(n.pelanggan.hp).replace(/^0/, '62') : '';
        if (navigator.share && !hp && LEBAR.matches === false) { navigator.share({ title: 'Nota ' + n.no_nota, text: teks }).catch(function () { }); return; }
        window.open('https://wa.me/' + hp + '?text=' + encodeURIComponent(teks), '_blank', 'noopener');
      });
      ctx.on('click', '[data-dok]', function (e, b) { var jenis = b.getAttribute('data-dok');
        konfirmasi(jenis === 'KWT' ? 'Terbitkan Kwitansi' : 'Terbitkan Invoice', 'Dokumen PDF bernomor resmi akan dibuat dari template Google Docs dan disimpan di folder Arsip_Nota_PDF. Proses ± 5–15 detik.', { input: 'Perihal (opsional)', ya: 'Terbitkan' }).then(function (perihal) {
          if (perihal === false) return;
          sibuk(b, T('dok.terbit', { no_nota: n.no_nota, jenis: jenis, isian: { PERIHAL: perihal === true ? '' : perihal } }, { batasMs: 90000 })).then(function (r) {
            if (r.demo) { Toast.tampil('Mode demo: nomor ' + r.nomor + ' tercatat. PDF dibuat di server Apps Script asli.', 'info'); ctx.muatUlang(); return; }
            Toast.tampil(r.nomor + ' terbit'); if (r.url) window.open(r.url, '_blank', 'noopener'); ctx.muatUlang();
          }).catch(galatKeToast);
        }); });
      ctx.on('click', '[data-batal]', function (e, b) { konfirmasi('Batalkan transaksi ' + n.no_nota + '?', 'Stok dikembalikan ke batch asal dan nota ditandai batal. Tindakan ini tercatat di log.', { input: 'Alasan pembatalan', ya: 'Batalkan Transaksi', bahaya: true }).then(function (alasan) { if (!alasan) return; sibuk(b, T('transaksi.batal', { no_nota: n.no_nota, alasan: alasan })).then(function () { Toast.tampil('Transaksi dibatalkan'); ctx.muatUlang(); }).catch(galatKeToast); }); });
    });
  }
});
