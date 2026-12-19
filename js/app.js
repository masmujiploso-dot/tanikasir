/* =====================================================================
 * app.js — Shell aplikasi (menu samping desktop / bilah bawah mobile),
 * boot satu panggilan, keranjang, polling adaptif, PWA, dan start.
 * ===================================================================== */
var MENU = {
  beranda: { label: 'Beranda/POS', mob: 'Beranda', ikon: 'kalkulator', ikonMob: 'beranda', href: '#/beranda' },
  kategori: { label: 'Kategori', ikon: 'kategori', href: '#/kategori' },
  pesanan: { label: 'Pesanan', ikon: 'pesanan', href: '#/pesanan' },
  piutang: { label: 'Piutang', ikon: 'dompet', href: '#/piutang' },
  stok: { label: 'Stok & Gudang', ikon: 'arsip', href: '#/stok' },
  laporan: { label: 'Laporan', ikon: 'grafik', href: '#/laporan' },
  shift: { label: 'Tutup Shift', ikon: 'kunciToko', href: '#/shift' },
  retur: { label: 'Retur', ikon: 'urungkan', href: '#/retur' },
  label: { label: 'Stiker Barcode', ikon: 'barcode', href: '#/label' },
  pengaturan: { label: 'Pengaturan', ikon: 'pengaturan', href: '#/pengaturan' },
  profil: { label: 'Profil', ikon: 'profil', href: '#/profil' }
};

/* ---------------- keranjang (state lokal, instan tanpa jaringan) ---------------- */
var Keranjang = {
  st: null, pendengar: [],
  kosong: function () { return { items: [], id_pelanggan: '', pelanggan: null, diskon_nota: null, hold_id: '', hold_nama: '', catatan: '', jatuh_tempo: '' }; },
  muat: function () { this.st = bacaSesiS('krj_' + Sesi.uid(), null) || this.kosong(); },
  simpan: function () { simpanSesiS('krj_' + Sesi.uid(), this.st); this.pendengar.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); App.perbaruiLencana(); },
  dengar: function (f) { this.pendengar = f ? [f] : []; },          // satu pendengar: halaman aktif
  produkMap: function () { var d = Data.intip('produk.list', {}), m = {}; ((d && d.produk) || []).forEach(function (p) { m[p.id] = p; }); return m; },
  produk: function (id) { return this.produkMap()[id]; },
  diskonList: function () { var d = Data.intip('produk.list', {}); return (d && d.diskon) || []; },
  tambah: function (p, satuan, qty, diskon) {
    if (!this.st) this.muat();
    if (!satuan) {                                                  // + cepat: satuan pertama yang stoknya cukup
      var dipakai = 0; this.st.items.forEach(function (i) { if (i.kode_produk === p.id) { var s0 = Hitung.cariSatuan(p, i.satuan); dipakai += i.qty * (s0 ? s0.isi_per_satuan : 1); } });
      var cocok = p.satuan.filter(function (s) { return s.isi_per_satuan <= p.stok - dipakai + 1e-9; })[0];
      if (!cocok) { Toast.tampil('Stok ' + p.nama + ' tidak mencukupi (sisa ' + angkaID(Math.max(0, p.stok - dipakai)) + ' ' + p.satuan_dasar + ').', 'galat'); return false; }
      satuan = cocok.nama_satuan;
    }
    qty = Number(qty) || 1;
    var ada = this.st.items.filter(function (i) { return i.kode_produk === p.id && i.satuan === satuan && !i.diskon && !diskon; })[0];
    if (ada) ada.qty = Math.round((ada.qty + qty) * 1000) / 1000; else this.st.items.push({ kode_produk: p.id, satuan: satuan, qty: qty, diskon: diskon || null });
    this.simpan(); return satuan;
  },
  ubahQty: function (i, q) { var it = this.st.items[i]; if (!it) return; q = Math.round(Number(q) * 1000) / 1000; if (!(q > 0)) this.st.items.splice(i, 1); else it.qty = q; this.simpan(); },
  hapus: function (i) { this.st.items.splice(i, 1); this.simpan(); },
  kosongkan: function () { this.st = this.kosong(); this.simpan(); },
  hitung: function () { if (!this.st) this.muat(); return Hitung.keranjang(this.st.items, this.produkMap(), this.diskonList(), { tanggal: tglISO(), diskon_nota: this.st.diskon_nota }); },
  jumlah: function () { if (!this.st) this.muat(); return this.st.items.length; },
  stokCukup: function () {                                          // cek stok lokal sebelum kirim (server tetap memvalidasi)
    var pm = this.produkMap(), butuh = {}, galat = [];
    this.st.items.forEach(function (it) { var p = pm[it.kode_produk]; if (!p) return; var s = Hitung.cariSatuan(p, it.satuan) || { isi_per_satuan: 1 }; butuh[p.id] = (butuh[p.id] || 0) + it.qty * s.isi_per_satuan; });
    Object.keys(butuh).forEach(function (id) { var p = pm[id]; if (p && butuh[id] > p.stok + 1e-9) galat.push(p.nama + ' (tersedia ' + angkaID(p.stok) + ' ' + p.satuan_dasar + ')'); });
    return galat;
  }
};

/* ---------------- shell ---------------- */
var App = {
  shellUntuk: null, installPrompt: null, polling: null, terakhirAktif: Date.now(), lencanaLama: null,
  halamanAwal: function () { if (!Sesi.me) return 'masuk'; return Sesi.peran() === 'GUDANG' ? 'stok' : 'beranda'; },
  menu: function () { return (Sesi.boot && Sesi.boot.menu) || []; },
  navMobile: function () {
    if (Sesi.peran() === 'GUDANG') return [['stok', 'Stok', 'arsip', '#/stok'], ['kategori', 'Kategori', 'kategori', '#/kategori'], ['masuk', 'Masuk', 'masuk', '#/stok?tab=masuk'], ['pesanan', 'Pesanan', 'pesanan', '#/pesanan'], ['profil', 'Profil', 'profil', '#/profil']];
    return [['beranda', 'Beranda', 'beranda', '#/beranda'], ['kategori', 'Kategori', 'kategori', '#/kategori'], ['keranjang', 'Keranjang', 'keranjang', '#/keranjang'], ['pesanan', 'Pesanan', 'pesanan', '#/pesanan'], ['profil', 'Profil', 'profil', '#/profil']];
  },
  pasangLayout: function (def, r) {
    var app = document.getElementById('app');
    if (def.layout === 'polos') { this.shellUntuk = null; document.body.classList.remove('ber-shell'); return; }
    var kunci = Sesi.uid() + '|' + Sesi.peran();
    if (this.shellUntuk !== kunci || !document.getElementById('isi')) { app.innerHTML = this.shellHtml(); this.shellUntuk = kunci; document.body.classList.add('ber-shell'); }
    var nav = typeof def.nav === 'function' ? def.nav(r) : (def.nav || r.id);
    $$('[data-nav]').forEach(function (a) { a.classList.toggle('aktif', a.getAttribute('data-nav') === nav); });
    $$('[data-nav-d]').forEach(function (a) { a.classList.toggle('aktif', a.getAttribute('data-nav-d') === (def.navD || nav)); });
    this.perbaruiLencana();
  },
  shellHtml: function () {
    var b = Sesi.boot || { toko: {} }, t = b.toko || {}, me = Sesi.me || {};
    var sisi = this.menu().map(function (id) { var m = MENU[id]; if (!m) return ''; return '<a href="' + m.href + '" data-nav-d="' + id + '">' + ikon(m.ikon) + '<span>' + m.label + '</span><span class="lencana gelap" data-lencana="' + id + '" hidden></span></a>'; }).join('');
    var bawah = this.navMobile().map(function (n) { return '<a href="' + n[3] + '" data-nav="' + n[0] + '">' + ikon(n[2]) + '<span>' + n[1] + '</span><span class="lencana" data-lencana="' + n[0] + '" hidden></span></a>'; }).join('');
    return '<div class="shell"><aside class="sisi"><div><div class="merek"><div class="logo-kotak">' + (t.logo_url ? '<img src="' + h(t.logo_url) + '" alt="" referrerpolicy="no-referrer">' : ikon('daun')) + '</div><div><b>' + h(t.app_nama || 'TaniKasir') + '</b><small>POS &amp; Inventaris</small></div></div><nav aria-label="Menu utama">' + sisi + '</nav></div>' +
      '<a class="kaki-toko" href="#/profil"><div class="av">' + h(inisial(t.nama_toko)) + '</div><div style="min-width:0"><b>' + h(t.nama_toko || '') + '</b><small>' + h(t.cabang || '') + '</small></div></a></aside>' +
      '<main class="konten" id="isi" tabindex="-1"></main><nav class="navbawah" aria-label="Navigasi bawah">' + bawah + '</nav></div>' + (DEMO ? '<div class="pita-demo" title="Data disimpan di peramban ini saja">Mode demo</div>' : '');
  },
  perbaruiLencana: function () {
    var l = (Sesi.boot && Sesi.boot.lencana) || {}, n = Keranjang.st ? Keranjang.st.items.length : 0;
    var set = function (k, v) { $$('[data-lencana="' + k + '"]').forEach(function (e) { e.textContent = v > 99 ? '99+' : v; e.hidden = !v; }); };
    set('keranjang', n); set('pesanan', l.pesanan || 0); set('piutang', l.piutang_tempo || 0); set('stok', Sesi.peran() === 'KASIR' ? 0 : l.stok_menipis || 0);
    $$('[data-notif-n]').forEach(function (e) { var c = (l.notif || []).length; e.textContent = c; e.hidden = !c; });
  },
  /* polling adaptif: hanya saat tab terlihat; 60 dtk aktif, 180 dtk bila diam > 2 menit */
  mulaiPolling: function () {
    var self = this; clearTimeout(this.polling);
    var jalan = function () {
      var jeda = Date.now() - self.terakhirAktif > 120000 ? 180000 : 60000;
      self.polling = setTimeout(function () {
        if (Sesi.me && document.visibilityState === 'visible') API.panggil('notif.cek', {}, { diam: true }).then(function (l) {
          var lama = Sesi.boot.lencana || {}; Sesi.boot.lencana = l; simpanSesiS('boot_' + Sesi.uid(), Sesi.boot); self.perbaruiLencana();
          if ((l.pesanan || 0) > (lama.pesanan || 0)) { sessionStorage.removeItem('toast_tutup'); self.toastLime(); }
        }).catch(function () { });
        jalan();
      }, jeda);
    };
    jalan();
  },
  /* toast lime melayang di atas bilah navigasi (pesanan online / pengingat piutang) */
  toastLime: function () {
    var lama = document.querySelector('.toast-lime'); if (lama) lama.remove();
    if (!Sesi.boot || bacaSesiS('toast_tutup', false)) return;
    var l = Sesi.boot.lencana || {}, isi = null;
    if (l.pesanan) isi = { ikon: 'arsip', judul: 'Pesanan online baru', teks: l.pesanan + ' pesanan menunggu diproses', href: '#/pesanan', tbl: 'Lihat' };
    else if (l.piutang_tempo && Sesi.peran() !== 'GUDANG') isi = { ikon: 'kalender', judul: 'Piutang jatuh tempo', teks: l.piutang_tempo + ' tagihan perlu ditagih', href: '#/piutang?f=tempo', tbl: 'Track' };
    if (!isi || !document.getElementById('isi')) return;
    var d = document.createElement('div'); d.className = 'toast-lime'; d.setAttribute('role', 'status');
    d.innerHTML = '<div class="ikon">' + ikon(isi.ikon) + '</div><div style="flex:1;min-width:0"><b>' + h(isi.judul) + '</b><small>' + h(isi.teks) + '</small></div><a class="tbl" href="' + isi.href + '">' + isi.tbl + '</a><button class="x" aria-label="Tutup">' + ikon('tutup') + '</button>';
    d.querySelector('.x').onclick = function () { simpanSesiS('toast_tutup', true); d.remove(); };
    d.querySelector('a').onclick = function () { simpanSesiS('toast_tutup', true); d.remove(); };
    document.body.appendChild(d);
  },
  bukaNotif: function () {
    var l = (Sesi.boot && Sesi.boot.lencana) || {}, n = l.notif || [];
    Lembar.buka({ judul: 'Notifikasi', isi: n.length ? '<div class="daftar">' + n.map(function (x) { var ik = { pesanan: 'arsip', piutang: 'kalender', stok: 'awas', exp: 'jamPasir' }[x.jenis] || 'info'; return '<a href="' + x.link + '" class="kartu rapat" style="display:flex;gap:14px;align-items:center"><div class="kartu-judul" style="margin:0"><div class="ikon-kotak">' + ikon(ik) + '</div></div><div style="flex:1"><b class="t-md">' + h(x.judul) + '</b><div class="redup b-sm">' + h(x.isi) + '</div></div>' + ikon('kanan', 'ik-s') + '</a>'; }).join('') + '</div>' : '<div class="kosong">' + ikon('lonceng') + '<b>Tidak ada notifikasi</b><span>Semua aman untuk saat ini.</span></div>' });
  },
  bukaPromo: function () {
    var d = Data.intip('produk.list', {}), ds = (d && d.diskon) || [], pm = Keranjang.produkMap();
    var sasaran = function (x) { return x.berlaku_untuk === 'nota' ? 'Min. belanja ' + rp(x.min_belanja) : x.berlaku_untuk === 'kategori' ? 'Kategori ' + x.target : (pm[x.target] ? pm[x.target].nama : 'Produk'); };
    Lembar.buka({ judul: 'Promo & Diskon Aktif', isi: ds.length ? '<div class="daftar">' + ds.map(function (x) { return '<div class="kartu rapat" style="display:flex;gap:14px;align-items:center"><span class="stat stat-lime" style="height:30px">' + ikon('label', 'ik-xs') + (x.jenis === 'persen' ? x.nilai + '%' : rp(x.nilai)) + '</span><div style="flex:1"><b class="t-md">' + h(x.nama) + '</b><div class="redup b-sm">' + h(sasaran(x)) + (x.tgl_akhir ? ' · s.d. ' + tglID(x.tgl_akhir) : '') + '</div></div></div>'; }).join('') + '</div>' : '<div class="kosong">' + ikon('hadiah') + '<b>Belum ada promo aktif</b></div>' });
  },
  tombolKepala: function () { return '<button class="tbl-ikon" data-promo aria-label="Promo & diskon">' + ikon('hadiah') + '</button><button class="tbl-ikon" data-notif aria-label="Notifikasi">' + ikon('lonceng') + '<span class="lencana" data-notif-n hidden></span></button>'; },
  terapkanBootBaru: function (b) { var lama = Sesi.boot; Sesi.terapkanBoot(b); if (!lama || hashData(lama.menu) !== hashData(b.menu) || hashData(lama.toko) !== hashData(b.toko)) { this.shellUntuk = null; Router.tampilkan({ diam: true }); } else this.perbaruiLencana(); },
  masuk: function (username, sandi) {
    Data.hapusSemua();
    return T('auth.login', { username: username, sandi: sandi }, { lengkap: true, sesudah: [['auth.boot', {}], ['produk.list', {}]] }).then(function (res) {
      Sesi.simpan(res.data.token, res.data.me);
      var boot = res.sesudah && res.sesudah[0];
      var lanjut = boot && boot.ok ? Promise.resolve(boot.data) : Sesi.muatBoot();
      return lanjut.then(function (b) { Sesi.terapkanBoot(b); Keranjang.muat(); App.setelahMasuk(); return b; });
    });
  },
  setelahMasuk: function () {
    this.mulaiPolling();
    var m = this.menu();                                             // prefetch saat idle: 3–5 menu teratas milik peran
    Data.prefetch(m.slice(0, 5).reduce(function (a, id) { var d = Halaman[id]; return d && d.muat ? a.concat(d.muat({})) : a; }, []));
    setTimeout(function () { App.toastLime(); }, 900);
  },
  keluar: function () { clearTimeout(this.polling); Sesi.hapus(); this.shellUntuk = null; location.hash = '#/staf'; },
  mulai: function () {
    var self = this;
    document.addEventListener('pointerdown', function () { self.terakhirAktif = Date.now(); }, { passive: true });
    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-notif]')) App.bukaNotif();
      else if (e.target.closest('[data-promo]')) App.bukaPromo();
    });
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); self.installPrompt = e; });
    if ('serviceWorker' in navigator && location.protocol === 'https:') window.addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () { }); });
    var siapDemo = DEMO ? muatSkrip(['js/logika.js?v=' + (CFG.VERSI || ''), 'js/logika-plus.js?v=' + (CFG.VERSI || ''), 'js/demo.js?v=' + (CFG.VERSI || '')]).then(function () { Demo.muat(); }) : Promise.resolve();
    siapDemo.then(function () {
      var r = Router.parse(), def = Halaman[r.id];
      if (def && def.publik) { if (Sesi.muat()) { var b0 = Sesi.bootTersimpan(); if (b0) Sesi.terapkanBoot(b0); } return Router.tampilkan(); }
      if (!Sesi.muat()) { location.replace(r.id ? '#/staf' : '#/masuk'); return Router.tampilkan(); }
      var bootLama = Sesi.bootTersimpan();
      if (bootLama) {                                               // F5 tanpa menunggu: gambar dari boot tersimpan, segarkan diam-diam
        Sesi.terapkanBoot(bootLama); Data.pulihkanSesi(); Keranjang.muat(); Router.tampilkan(); self.setelahMasuk();
        API.panggil('auth.boot', {}, { diam: true }).then(function (b) { if (hashData(b) !== hashData(bootLama)) self.terapkanBootBaru(b); }).catch(function (er) { if (er.code === 'AUTH_REQUIRED') Sesi.berakhir(er.message); });
      } else {
        Sesi.muatBoot().then(function () { Keranjang.muat(); Router.tampilkan(); self.setelahMasuk(); }).catch(function (e) {
          if (e.code === 'AUTH_REQUIRED') return;
          document.getElementById('app').innerHTML = '<div class="kosong" style="min-height:90vh;align-content:center">' + ikon('wifiMati') + '<b>Tidak dapat terhubung ke server</b><span>' + h(e.message) + '</span><button class="tbl tbl-primer" onclick="location.reload()">Coba lagi</button><button class="tbl tbl-teks" onclick="App.keluar()">Keluar</button></div>';
        });
      }
    });
  }
};
function muatSkrip(daftar) { return daftar.reduce(function (p, src) { return p.then(function () { return new Promise(function (ok, gagal) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { gagal(new Error('Gagal memuat ' + src)); }; document.head.appendChild(s); }); }); }, Promise.resolve()); }

document.addEventListener('DOMContentLoaded', function () { App.mulai(); });
