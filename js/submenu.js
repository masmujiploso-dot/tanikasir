/* =====================================================================
 * submenu.js — Sub menu bergaya DROPDOWN (v1.1)
 * - Menu samping (laptop): Kategori, Pesanan, Stok & Gudang, Pengaturan
 *   menjadi grup yang bisa dibuka-tutup; sub menu aktif ikut ditandai.
 * - Di halaman (HP & laptop): deretan tab/chip diganti satu tombol dropdown.
 * Tidak menambah panggilan server: data sub menu diambil dari cache halaman.
 * ===================================================================== */
var SubMenu = (function () {
  'use strict';
  var BUKA_KEY = 'tk_grup_buka';
  function peran() { return Sesi.peran(); }
  function punya(id) { return App.menu().indexOf(id) >= 0; }
  function lencana() { return (Sesi.boot && Sesi.boot.lencana) || {}; }

  /* ---------- daftar sub menu per grup: { k, l, href, ik, n, grup } ---------- */
  var KELOMPOK_SET = [['Toko', ['toko', 'pengguna', 'pelanggan']], ['Toko Online', ['onboarding', 'pembayaran']], ['Penjualan & Nota', ['promo', 'struk', 'kasir']],
    ['Komunikasi', ['notif', 'cs']], ['Sistem', ['dokumen', 'data']]];
  var DEF = {
    kategori: function () {
      var d = Data.intip('produk.list', {}), kat = d && d.kategori ? d.kategori : String(((Sesi.boot || {}).toko || {}).kategori_urut || '').split(',').filter(Boolean).map(function (n) { return { nama: n.trim() }; });
      return [{ k: '', l: 'Semua Kategori', href: '#/kategori', ik: 'kategori' }].concat(kat.map(function (c) { return { k: c.nama, l: c.nama, href: '#/kategori/' + encodeURIComponent(c.nama), ik: IKON_KAT[c.nama] || 'label', n: c.jumlah }; }));
    },
    pesanan: function () {
      var l = lencana(), a = [{ k: 'online', l: 'Pesanan Online', href: '#/pesanan?tab=online', ik: 'truk', n: l.pesanan }];
      if (peran() !== 'GUDANG') a.push({ k: 'riwayat', l: 'Riwayat Nota', href: '#/pesanan?tab=riwayat', ik: 'riwayat' });
      if (punya('retur')) a.push({ k: 'retur', l: 'Retur Barang', href: '#/retur', ik: 'urungkan' });
      return a;
    },
    stok: function () {
      var kelola = peran() !== 'KASIR', l = lencana();
      var a = [['stok', 'Stok', 'arsip', l.stok_menipis], ['masuk', 'Barang Masuk', 'masuk'], ['batch', 'Batch & Kedaluwarsa', 'batch', l.segera_exp], ['produk', 'Produk', 'paket'], ['mutasi', 'Mutasi', 'riwayat']]
        .filter(function (t) { return kelola || t[0] === 'stok' || t[0] === 'batch'; })
        .map(function (t) { return { k: t[0], l: t[1], href: '#/stok?tab=' + t[0], ik: t[2], n: t[3] }; });
      if (punya('label')) a.push({ k: 'label', l: 'Stiker Barcode', href: '#/label', ik: 'barcode' });
      return a;
    },
    pengaturan: function () {
      var semua = (typeof TAB_SET !== 'undefined' ? TAB_SET : []), dipakai = {}, out = [];
      KELOMPOK_SET.forEach(function (g) {
        g[1].forEach(function (k) { var t = semua.filter(function (x) { return x[0] === k; })[0]; if (t) { dipakai[k] = 1; out.push({ k: k, l: t[1], href: '#/pengaturan?tab=' + k, ik: t[2], grup: g[0] }); } });
      });
      semua.forEach(function (t) { if (!dipakai[t[0]]) out.push({ k: t[0], l: t[1], href: '#/pengaturan?tab=' + t[0], ik: t[2], grup: 'Lainnya' }); });
      return out;
    }
  };
  var IKON_KAT = { Benih: 'tunas', Pupuk: 'daun', Pestisida: 'hama', Herbisida: 'tetes', Fungisida: 'labu', 'Alat Tani': 'sekop', Pakan: 'gandum', Irigasi: 'tetes' };
  var GRUP_SISI = { kategori: 1, pesanan: 1, stok: 1, pengaturan: 1 };
  var ANAK = { retur: 'pesanan', label: 'stok' };                   // menu lama yang kini masuk sebagai sub menu

  /* ---------- sub menu yang sedang aktif berdasarkan rute ---------- */
  function aktif(r) {
    r = r || Router.parse();
    var q = r.q || {}, st = function (k) { return HST[k] || {}; };
    if (r.id === 'kategori') return { grup: 'kategori', k: r.param || '' };
    if (r.id === 'pesanan') return { grup: 'pesanan', k: peran() === 'GUDANG' ? 'online' : (q.tab || st('pesanan').tab || 'online') };
    if (r.id === 'retur') return { grup: 'pesanan', k: 'retur' };
    if (r.id === 'stok') return { grup: 'stok', k: q.tab || st('stok').tab || 'stok' };
    if (r.id === 'label') return { grup: 'stok', k: 'label' };
    if (r.id === 'pengaturan') return { grup: 'pengaturan', k: q.tab || st('pengaturan').tab || 'toko' };
    return { grup: '', k: '' };
  }

  /* ---------- dropdown di halaman ---------- */
  function angka(n) { return n ? '<span class="dd-n">' + (n > 99 ? '99+' : n) + '</span>' : ''; }
  function itemHtml(it, kini, tipe) {
    var on = String(it.k) === String(kini);
    var isi = ikon(it.ik || 'kanan', 'ik-s') + '<span class="dd-l">' + h(it.l) + '</span>' + angka(it.n) + (on ? ikon('cek', 'ik-s dd-cek') : '');
    if (tipe === 'tombol') return '<button type="button" role="menuitemradio" aria-checked="' + on + '" class="dd-item' + (on ? ' aktif' : '') + '" ' + it.attr + ' data-dd-label="' + h(it.l) + '">' + isi + '</button>';
    return '<a role="menuitem" class="dd-item' + (on ? ' aktif' : '') + '" href="' + it.href + '"' + (on ? ' aria-current="page"' : '') + '>' + isi + '</a>';
  }
  function panel(items, kini, tipe) {
    var g = '', out = '';
    items.forEach(function (it) { if (it.grup && it.grup !== g) { g = it.grup; out += '<div class="dd-kepala">' + h(g) + '</div>'; } out += itemHtml(it, kini, tipe); });
    return out;
  }
  /** Dropdown navigasi sub menu. opsi: { label: teks kecil di atas, kelas } */
  function dd(grup, kini, opsi) {
    opsi = opsi || {};
    var items = DEF[grup] ? DEF[grup]() : [], cur = items.filter(function (x) { return String(x.k) === String(kini); })[0] || items[0] || { l: '-', ik: 'menu' };
    return '<div class="dd ' + (opsi.kelas || '') + '" data-dd="' + grup + '"><button type="button" class="dd-tbl" aria-haspopup="true" aria-expanded="false">' +
      '<span class="dd-ikon">' + ikon(cur.ik || 'menu', 'ik-s') + '</span><span class="dd-teks"><small>' + h(opsi.label || 'Sub menu') + '</small><b>' + h(cur.l) + '</b></span>' + angka(cur.n) + ikon('bawah', 'ik-s dd-panah') + '</button>' +
      '<div class="dd-panel" role="menu">' + panel(items, kini) + '</div></div>';
  }
  /** Dropdown penyaring (tombol, bukan tautan). items: [{k, l, ik, n, attr:'data-status=".."'}] */
  function saring(items, kini, opsi) {
    opsi = opsi || {};
    var cur = items.filter(function (x) { return String(x.k) === String(kini); })[0] || items[0] || { l: '-' };
    return '<div class="dd dd-saring ' + (opsi.kelas || '') + '"><button type="button" class="dd-tbl" aria-haspopup="true" aria-expanded="false">' +
      '<span class="dd-ikon">' + ikon(opsi.ikon || 'filter', 'ik-s') + '</span><span class="dd-teks"><small>' + h(opsi.label || 'Tampilkan') + '</small><b data-dd-kini>' + h(cur.l) + '</b></span>' + ikon('bawah', 'ik-s dd-panah') + '</button>' +
      '<div class="dd-panel" role="menu">' + panel(items, kini, 'tombol') + '</div></div>';
  }
  function bar(isi) { return '<div class="bar-sub">' + isi + '</div>'; }

  function tutupSemua(kecuali) { $$('.dd.buka').forEach(function (d) { if (d !== kecuali) { d.classList.remove('buka'); var b = d.querySelector('.dd-tbl'); if (b) b.setAttribute('aria-expanded', 'false'); } }); }
  document.addEventListener('click', function (e) {
    var tbl = e.target.closest('.dd-tbl');
    if (tbl) {
      var d = tbl.parentNode, buka = !d.classList.contains('buka');
      tutupSemua(d); d.classList.toggle('buka', buka); tbl.setAttribute('aria-expanded', String(buka));
      if (buka) {
        var p = d.querySelector('.dd-panel'), r = p.getBoundingClientRect();
        d.classList.toggle('kanan', r.right > window.innerWidth - 8 && r.width < window.innerWidth - 24);
        var a = p.querySelector('.aktif'); if (a && a.scrollIntoView) a.scrollIntoView({ block: 'nearest' });
      }
      return;
    }
    var it = e.target.closest('.dd-item');
    if (it) {
      var dd2 = it.closest('.dd');
      if (dd2 && it.tagName === 'BUTTON') {                          // penyaring: perbarui label & tanda aktif, halaman yang menangani datanya
        $$('.dd-item', dd2).forEach(function (x) { var on = x === it; x.classList.toggle('aktif', on); x.setAttribute('aria-checked', String(on)); var c = x.querySelector('.dd-cek'); if (c && !on) c.remove(); });
        if (!it.querySelector('.dd-cek')) it.insertAdjacentHTML('beforeend', ikon('cek', 'ik-s dd-cek'));
        var k = dd2.querySelector('[data-dd-kini]'); if (k) k.textContent = it.getAttribute('data-dd-label');
      }
      tutupSemua(); return;
    }
    if (!e.target.closest('.dd-panel')) tutupSemua();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.querySelector('.dd.buka')) { var d = document.querySelector('.dd.buka'); tutupSemua(); var b = d.querySelector('.dd-tbl'); if (b) b.focus(); }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && document.activeElement && document.activeElement.closest('.dd.buka')) {
      e.preventDefault(); var l = $$('.dd.buka .dd-item'), i = l.indexOf(document.activeElement); var n = l[Math.max(0, Math.min(l.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]; if (n) n.focus();
    }
  });
  window.addEventListener('hashchange', function () { tutupSemua(); });

  /* ---------- menu samping (laptop): grup bisa dibuka-tutup ---------- */
  function terbuka() { return bacaLokal(BUKA_KEY, {}) || {}; }
  function subSisi(id) {
    return (DEF[id] ? DEF[id]() : []).map(function (it) { return '<a href="' + it.href + '" data-sub="' + id + ':' + h(it.k) + '">' + ikon(it.ik || 'kanan', 'ik-s') + '<span>' + h(it.l) + '</span>' + (it.n ? '<span class="sub-n">' + (it.n > 99 ? '99+' : it.n) + '</span>' : '') + '</a>'; }).join('');
  }
  function sisiHtml() {
    var menu = App.menu(), buka = terbuka();
    return menu.map(function (id) {
      var m = MENU[id]; if (!m) return '';
      if (ANAK[id] && menu.indexOf(ANAK[id]) >= 0) return '';    // sudah tampil sebagai sub menu
      var link = '<a href="' + m.href + '" data-nav-d="' + id + '">' + ikon(m.ikon) + '<span>' + m.label + '</span><span class="lencana gelap" data-lencana="' + id + '" hidden></span></a>';
      if (!GRUP_SISI[id]) return link;
      return '<div class="grup-nav' + (buka[id] ? ' buka' : '') + '" data-grup="' + id + '"><div class="grup-baris">' + link +
        '<button type="button" class="grup-tog" aria-expanded="' + !!buka[id] + '" aria-label="Sub menu ' + h(m.label) + '">' + ikon('bawah', 'ik-s') + '</button></div><div class="grup-sub" role="group" aria-label="' + h(m.label) + '">' + subSisi(id) + '</div></div>';
    }).join('');
  }
  function tandai(r) {
    var a = aktif(r), nav = document.querySelector('.sisi nav'); if (!nav) return;
    var kg = nav.querySelector('[data-grup="kategori"] .grup-sub');           // kategori menyusul setelah data produk termuat
    if (kg) { var baru = subSisi('kategori'); if (kg.getAttribute('data-h') !== String(hashData(baru))) { kg.innerHTML = baru; kg.setAttribute('data-h', String(hashData(baru))); } }
    $$('[data-sub]', nav).forEach(function (x) { x.classList.toggle('aktif', x.getAttribute('data-sub') === a.grup + ':' + a.k); });
    var pin = terbuka();                                              // grup aktif terbuka otomatis; grup lain hanya bila dibuka sendiri
    $$('.grup-nav', nav).forEach(function (g) {
      var id = g.getAttribute('data-grup'), ini = id === a.grup, on = ini || !!pin[id];
      g.classList.toggle('buka', on); var t = g.querySelector('.grup-tog'); if (t) t.setAttribute('aria-expanded', String(on));
      var induk = g.querySelector('[data-nav-d="' + id + '"]'); if (induk && ini) induk.classList.add('aktif');
    });
    var x = nav.querySelector('[data-sub].aktif') || nav.querySelector('a.aktif');   // pastikan menu aktif terlihat (gulir menu samping saja)
    if (x) { var nr = nav.getBoundingClientRect(), xr = x.getBoundingClientRect(); if (xr.bottom > nr.bottom - 4) nav.scrollTop += xr.bottom - nr.bottom + 40; else if (xr.top < nr.top) nav.scrollTop -= nr.top - xr.top + 40; }
  }
  function pasangSisi() {
    var nav = document.querySelector('.sisi nav'); if (!nav || nav.getAttribute('data-sub-siap')) return false;
    nav.setAttribute('data-sub-siap', '1'); nav.innerHTML = sisiHtml();
    nav.addEventListener('click', function (e) {
      var t = e.target.closest('.grup-tog'); if (!t) return;
      var g = t.closest('.grup-nav'), id = g.getAttribute('data-grup'), b = terbuka(), on = !g.classList.contains('buka');
      g.classList.toggle('buka', on); t.setAttribute('aria-expanded', String(on)); b[id] = on ? 1 : 0; simpanLokal(BUKA_KEY, b);
      if (on) setTimeout(function () {                                // grup yang dibuka di bagian bawah ikut digulir agar sub menunya terlihat
        var nr = nav.getBoundingClientRect(), gr = g.getBoundingClientRect();
        if (gr.bottom > nr.bottom) nav.scrollTop += Math.min(gr.bottom - nr.bottom + 8, gr.top - nr.top);
      }, 30);
    });
    return true;
  }
  /* sambung ke shell tanpa mengubah alur router */
  var asliLayout = App.pasangLayout;
  App.pasangLayout = function (def, r) {
    asliLayout.call(this, def, r);
    if (def.layout === 'polos') return;
    if (pasangSisi()) {                                               // nav baru digambar: tandai ulang menu aktif seperti router asli
      var nav = typeof def.nav === 'function' ? def.nav(r) : (def.nav || r.id);
      $$('[data-nav-d]').forEach(function (a) { a.classList.toggle('aktif', a.getAttribute('data-nav-d') === (def.navD || nav)); });
    }
    tandai(r); App.perbaruiLencana();
  };
  var asliLencana = App.perbaruiLencana;
  App.perbaruiLencana = function () {
    asliLencana.apply(this, arguments);
    var l = lencana();
    var set = function (sel, v) { $$(sel).forEach(function (e) { var s = e.querySelector('.sub-n'); if (!v) { if (s) s.remove(); return; } if (!s) { s = document.createElement('span'); s.className = 'sub-n'; e.appendChild(s); } s.textContent = v > 99 ? '99+' : v; }); };
    set('[data-sub="pesanan:online"]', l.pesanan); set('[data-sub="stok:stok"]', peran() === 'KASIR' ? 0 : l.stok_menipis); set('[data-sub="stok:batch"]', peran() === 'KASIR' ? 0 : l.segera_exp);
  };

  return { dd: dd, saring: saring, bar: bar, aktif: aktif, DEF: DEF, tutupSemua: tutupSemua };
})();
