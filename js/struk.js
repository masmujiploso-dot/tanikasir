/* =====================================================================
 * struk.js — Modul cetak struk thermal 58/80 mm & nota A4/A5 (pola gas-struk-resi-printer)
 * Satu render (baris) → pratinjau HTML, byte ESC/POS, PNG, teks WhatsApp.
 * Metode: Web Bluetooth (ESC/POS) · RawBT (Android) · dialog cetak browser (USB/AirPrint).
 * Bila Bluetooth/RawBT gagal → otomatis jatuh ke dialog cetak browser.
 * ===================================================================== */
var Struk = (function () {
  'use strict';
  var KOLOM = { '58': 32, '80': 48 };

  /* ---------- pengubah nilai ---------- */
  function fmtNilai(v, mods) {
    (mods || []).forEach(function (m) {
      var bag = m.split(':'), n = bag[0].trim(), arg = bag[1];
      if (n === 'kosong0') { if (!Number(v)) v = ''; return; }
      if (v === '' || v === undefined || v === null) return;
      if (n === 'rp') v = rp(v);
      else if (n === 'angka') v = angkaID(v);
      else if (n === 'kapital') v = String(v).toUpperCase();
      else if (n === 'kecil') v = String(v).toLowerCase();
      else if (n === 'judul') v = String(v).toLowerCase().replace(/\b\w/g, function (c) { return c.toUpperCase(); });
      else if (n === 'tgl') v = tglID(v);
      else if (n === 'terbilang') { var t = Hitung.terbilang(v); v = (arg === 'rupiah' ? t + ' rupiah' : t).replace(/^./, function (c) { return c.toUpperCase(); }); }
    });
    return v === undefined || v === null ? '' : String(v);
  }
  function benar(v) { return !(v === undefined || v === null || v === '' || v === 0 || v === '0' || v === false || (Array.isArray(v) && !v.length)); }

  /* ---------- ekspansi blok & variabel ---------- */
  function ekspan(tpl, d) {
    var t = String(tpl || '').replace(/\r/g, '');
    // blok perulangan (baris sendiri) {{#ITEM}} … {{/ITEM}}
    t = t.replace(/^[ \t]*\{\{#(\w+)\}\}[ \t]*\n([\s\S]*?)^[ \t]*\{\{\/\1\}\}[ \t]*(\n|$)/gm, function (m, k, isi) {
      return (d[k] || []).map(function (it) { var x = ekspan(isi, Object.assign({}, d, it)); return x ? x + '\n' : ''; }).join('');
    });
    // blok syarat (baris sendiri)
    t = t.replace(/^[ \t]*\{\{\?(\w+)\}\}[ \t]*\n([\s\S]*?)^[ \t]*\{\{\/\1\}\}[ \t]*(\n|$)/gm, function (m, k, isi) { return benar(d[k]) ? isi : ''; });
    // syarat sebaris
    var lama; do { lama = t; t = t.replace(/\{\{\?(\w+)\}\}([^\n]*?)\{\{\/\1\}\}/g, function (m, k, isi) { return benar(d[k]) ? isi : '\u0000'; }); } while (t !== lama);
    t = t.replace(/\{\{(\w+)((?:\|[\w:]+)*)\}\}/g, function (m, k, mods) { return fmtNilai(d[k], mods ? mods.slice(1).split('|') : []); });
    return t.split('\n').filter(function (l) { return l.indexOf('\u0000') < 0 && l.trim() !== '' && !/^\s*\/\//.test(l); }).join('\n');
  }

  /* ---------- pembungkus teks ---------- */
  function bungkus(s, w) {
    s = String(s); if (s.length <= w) return [s];
    var out = [], kata = s.split(' '), baris = '';
    kata.forEach(function (k) {
      while (k.length > w) { if (baris) { out.push(baris); baris = ''; } out.push(k.slice(0, w)); k = k.slice(w); }
      if (!baris) baris = k; else if ((baris + ' ' + k).length <= w) baris += ' ' + k; else { out.push(baris); baris = k; }
    });
    if (baris) out.push(baris); return out;
  }
  function rata(s, w, r) { s = String(s).slice(0, w); var sisa = w - s.length; return r === 'C' ? ' '.repeat(Math.floor(sisa / 2)) + s : r === 'R' ? ' '.repeat(sisa) + s : s; }
  function kiriKanan(a, b, w) {
    a = String(a); b = String(b);
    if (a.length + b.length + 1 <= w) return [a + ' '.repeat(w - a.length - b.length) + b];
    var ka = bungkus(a, w), akhir = ka[ka.length - 1];
    if (akhir.length + b.length + 1 <= w) { ka[ka.length - 1] = akhir + ' '.repeat(w - akhir.length - b.length) + b; return ka; }
    return ka.concat(bungkus(b, w).map(function (x) { return rata(x, w, 'R'); }));
  }

  /* ---------- render template → baris ---------- */
  function render(tpl, data, opsi) {
    opsi = opsi || {}; var kolom = KOLOM[opsi.kertas] || 48, hasil = [];
    ekspan(tpl, data).split('\n').forEach(function (l) {
      var d = { r: 'L', b: false, dua: false, tinggi: false, box: false }, m;
      while ((m = l.match(/^\[(C|L|R|B|2|H|BOX|LR|-|=|QR|BAR|LOGO|FEED|CUT)\]/))) {
        var k = m[1]; l = l.slice(m[0].length);
        if (k === 'C' || k === 'L' || k === 'R') d.r = k; else if (k === 'B') d.b = true; else if (k === '2') d.dua = true; else if (k === 'H') d.tinggi = true; else if (k === 'BOX') d.box = true; else if (k === 'LR') d.lr = true;
        else if (k === '-' || k === '=') { hasil.push({ j: 'garis', c: k }); return; }
        else if (k === 'QR') { if (opsi.qr !== false) hasil.push({ j: 'qr', isi: l.trim() || data.URL_VERIFIKASI || '' }); return; }
        else if (k === 'BAR') { hasil.push({ j: 'bar', isi: l.trim() }); return; }
        else if (k === 'LOGO') { if (opsi.logo !== false && data.LOGO_URL && !opsi.hemat) hasil.push({ j: 'logo', url: data.LOGO_URL }); return; }
        else if (k === 'FEED') { if (!opsi.hemat) hasil.push({ j: 'feed' }); return; }
        else if (k === 'CUT') { hasil.push({ j: 'cut' }); return; }
      }
      if (d.lr ? !l.replace('||', '').trim() : !l.trim()) return;      // baris direktif tanpa isi (mis. nilai kosong) tidak dicetak
      var w = d.dua ? Math.floor(kolom / 2) : kolom, teks;
      if (d.lr) { var p = l.split('||'); teks = kiriKanan(p[0] || '', p[1] || '', w); }
      else teks = bungkus(l, w).map(function (x) { return rata(x, w, d.box ? 'C' : d.r); });
      teks.forEach(function (t) { hasil.push({ j: 'teks', t: t, b: d.b, dua: d.dua, tinggi: d.tinggi, box: d.box, r: d.r }); });
    });
    if (hasil.length && hasil[hasil.length - 1].j === 'qr' && !hasil[hasil.length - 1].isi) hasil.pop();
    return { baris: hasil.filter(function (b) { return b.j !== 'qr' || b.isi; }), kolom: kolom };
  }

  /* ---------- keluaran HTML (pratinjau & dialog cetak) ---------- */
  function html(r, opsi) {
    opsi = opsi || {};
    var isi = r.baris.map(function (b) {
      if (b.j === 'garis') return '<div class="struk-baris">' + (b.c === '=' ? '='.repeat(r.kolom) : '-'.repeat(r.kolom)) + '</div>';
      if (b.j === 'qr') return '<div class="struk-qr">' + QRKode.svg(b.isi, { tepi: 1 }) + '</div>';
      if (b.j === 'bar') return '<div class="struk-bar">' + code128Svg(b.isi) + '</div>';
      if (b.j === 'logo') return '<div class="struk-logo"><img src="' + h(b.url) + '" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></div>';
      if (b.j === 'feed') return '<div class="struk-baris"> </div>';
      if (b.j === 'cut') return '';
      var t = h(b.t);
      if (b.box) { var s = b.t.trim(); t = h(b.t.slice(0, b.t.indexOf(s))) + '<span>' + h(s) + '</span>'; }
      return '<div class="struk-baris' + (b.b ? ' b' : '') + (b.dua ? ' d2' : '') + (b.tinggi ? ' h2' : '') + (b.box ? ' box' : '') + '">' + t + '</div>';
    }).join('');
    return '<div class="kertas thermal k' + (opsi.kertas || '80') + (opsi.zigzag !== false ? ' zigzag' : '') + (opsi.hemat ? ' hemat' : '') + '" style="width:calc(' + r.kolom + 'ch + 36px);font-size:' + (opsi.fs || 13) + 'px">' + isi + '</div>';
  }

  /* ---------- ESC/POS ---------- */
  function ascii(s) { return String(s).normalize ? String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[•·]/g, '-').replace(/[–—]/g, '-').replace(/[^\x20-\x7E]/g, '?') : String(s); }
  function escpos(r, opsi) {
    opsi = opsi || {}; var b = [], push = function () { for (var i = 0; i < arguments.length; i++) { var a = arguments[i]; if (typeof a === 'string') for (var j = 0; j < a.length; j++) b.push(a.charCodeAt(j) & 255); else if (Array.isArray(a)) b.push.apply(b, a); else b.push(a); } };
    var satu = function () {
      push([0x1B, 0x40]);                                            // init
      if (opsi.hemat) push([0x1B, 0x33, 24]);                        // spasi baris rapat
      r.baris.forEach(function (x) {
        if (x.j === 'garis') { push([0x1B, 0x61, 0], (x.c === '=' ? '=' : '-').repeat(r.kolom), 0x0A); return; }
        if (x.j === 'feed') { push(0x0A); return; }
        if (x.j === 'logo') return;
        if (x.j === 'cut') { if (opsi.potong !== false) push([0x1B, 0x64, 3, 0x1D, 0x56, 66, 0]); return; }
        if (x.j === 'qr') {
          var d = ascii(x.isi), n = d.length + 3;
          push([0x1B, 0x61, 1, 0x1D, 0x28, 0x6B, 4, 0, 0x31, 0x41, 0x32, 0x00, 0x1D, 0x28, 0x6B, 3, 0, 0x31, 0x43, opsi.kertas === '58' ? 5 : 6, 0x1D, 0x28, 0x6B, 3, 0, 0x31, 0x45, 0x31,
            0x1D, 0x28, 0x6B, n & 255, n >> 8, 0x31, 0x50, 0x30], d, [0x1D, 0x28, 0x6B, 3, 0, 0x31, 0x51, 0x30, 0x0A]); return;
        }
        if (x.j === 'bar') { var s = ascii(x.isi).slice(0, 40); push([0x1B, 0x61, 1, 0x1D, 0x68, 60, 0x1D, 0x77, 2, 0x1D, 0x48, 2, 0x1D, 0x6B, 73, s.length + 2, 0x7B, 0x42], s, 0x0A); return; }
        push([0x1B, 0x61, 0, 0x1B, 0x45, x.b || x.box ? 1 : 0, 0x1D, 0x21, x.dua ? 0x11 : x.tinggi ? 0x01 : 0x00]);
        if (x.box) { var tr = x.t.trim(), pre = x.t.slice(0, x.t.indexOf(tr)); push(ascii(pre), [0x1D, 0x42, 1], ascii(' ' + tr + ' '), [0x1D, 0x42, 0], 0x0A); }
        else push(ascii(x.t), 0x0A);
      });
      push([0x1B, 0x45, 0, 0x1D, 0x21, 0, 0x1B, 0x61, 0]);
    };
    for (var i = 0; i < (opsi.rangkap || 1); i++) satu();
    if (opsi.beep) push([0x1B, 0x42, 2, 2]);
    return new Uint8Array(b);
  }

  /* ---------- PNG (unduh / bagikan) ---------- */
  function png(r) {
    var cw = 12, lh = 24, pad = 22, w = r.kolom * cw + pad * 2, hgt = pad * 2;
    r.baris.forEach(function (x) { hgt += x.j === 'qr' ? 190 : x.j === 'bar' ? 80 : x.j === 'cut' || x.j === 'logo' ? 0 : x.dua ? lh * 1.8 : lh; });
    var c = document.createElement('canvas'); c.width = w; c.height = hgt; var g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, hgt); g.fillStyle = '#111'; g.textBaseline = 'top';
    var y = pad;
    r.baris.forEach(function (x) {
      if (x.j === 'teks' || x.j === 'garis') {
        var t = x.j === 'garis' ? (x.c === '=' ? '=' : '-').repeat(r.kolom) : x.t, sz = x.dua ? 34 : 20;
        g.font = (x.b || x.box ? 'bold ' : '') + sz + 'px ui-monospace, Menlo, Consolas, monospace';
        if (x.box) { var tr = t.trim(), off = t.indexOf(tr) * cw; g.fillRect(pad + off - 4, y - 1, tr.length * cw + 8, lh); g.fillStyle = '#fff'; g.fillText(tr, pad + off, y + 1); g.fillStyle = '#111'; }
        else { var sc = x.dua ? 2 : 1; for (var i = 0; i < t.length; i++) g.fillText(t[i], pad + i * cw * sc, y + 1); }
        y += x.dua ? lh * 1.8 : lh;
      } else if (x.j === 'feed') y += lh;
      else if (x.j === 'qr') { var m = QRKode.matriks(x.isi, 'M'), s = Math.floor(170 / m.length), x0 = (w - s * m.length) / 2; m.forEach(function (row, ri) { row.forEach(function (v, ci) { if (v) g.fillRect(x0 + ci * s, y + 8 + ri * s, s, s); }); }); y += 190; }
      else if (x.j === 'bar') { var mod = code128Modul(x.isi), mw = Math.min(2, Math.floor((w - pad * 2) / mod.length)) || 1, bx = (w - mod.length * mw) / 2; mod.forEach(function (v, i) { if (v) g.fillRect(bx + i * mw, y + 6, mw, 54); }); g.font = '14px monospace'; g.textAlign = 'center'; g.fillText(x.isi, w / 2, y + 62); g.textAlign = 'left'; y += 80; }
    });
    return c;
  }

  /* ---------- teks WhatsApp ---------- */
  function waTeks(r) {
    return r.baris.map(function (x) {
      if (x.j === 'garis') return '-'.repeat(Math.min(r.kolom, 28));
      if (x.j === 'qr') return 'Cek keaslian: ' + x.isi;
      if (x.j === 'teks') { var t = x.t.replace(/\s{2,}/g, function (s) { return s.length > 3 ? '  ' : s; }).trim(); return x.b || x.box || x.dua ? '*' + t + '*' : t; }
      return '';
    }).filter(Boolean).join('\n');
  }

  /* ---------- Code128 (set B) ---------- */
  var C128 = '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232'.split(' ');
  function code128Modul(s) {
    s = ascii(s); var kode = [104], cek = 104;
    for (var i = 0; i < s.length; i++) { var v = s.charCodeAt(i) - 32; kode.push(v); cek += v * (i + 1); }
    kode.push(cek % 103);
    var pola = kode.map(function (k) { return C128[k]; }).join('') + '2331112', mod = [];
    for (var j = 0; j < pola.length; j++) for (var n = 0; n < +pola[j]; n++) mod.push(j % 2 === 0 ? 1 : 0);
    return [0, 0, 0, 0, 0, 0, 0, 0, 0, 0].concat(mod, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  }
  function code128Svg(s) { var m = code128Modul(s), d = ''; m.forEach(function (v, i) { if (v) d += 'M' + i + ' 0h1v40h-1z'; }); return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + m.length + ' 52" preserveAspectRatio="none" style="width:' + Math.min(m.length * 2, 300) + 'px"><path d="' + d + '" fill="#111"/><text x="' + m.length / 2 + '" y="51" text-anchor="middle" font-size="9" font-family="monospace" fill="#111">' + h(s) + '</text></svg>'; }

  /* ---------- printer: Web Bluetooth / RawBT / dialog ---------- */
  var BT = { dev: null, ch: null };
  var LAYANAN = ['000018f0-0000-1000-8000-00805f9b34fb', 'e7810a71-73ae-499d-8c15-faa9aef0c3f2', '49535343-fe7d-4ae5-8fa9-9fafd205e455', '0000ff00-0000-1000-8000-00805f9b34fb', '0000ffe0-0000-1000-8000-00805f9b34fb', '0000fee7-0000-1000-8000-00805f9b34fb', '0000ae30-0000-1000-8000-00805f9b34fb'];
  function btDidukung() { return !!(navigator.bluetooth && navigator.bluetooth.requestDevice); }
  function btSambung() {
    if (BT.ch && BT.dev && BT.dev.gatt.connected) return Promise.resolve(BT.ch);
    var dev = BT.dev ? Promise.resolve(BT.dev) : navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: LAYANAN });
    return dev.then(function (d) { BT.dev = d; return d.gatt.connect(); }).then(function (srv) { return srv.getPrimaryServices(); }).then(function (ls) {
      var cari = function (i) {
        if (i >= ls.length) throw new Error('Karakteristik tulis tidak ditemukan pada printer ini.');
        return ls[i].getCharacteristics().then(function (cs) { var c = cs.filter(function (x) { return x.properties.write || x.properties.writeWithoutResponse; })[0]; return c || cari(i + 1); });
      };
      return cari(0);
    }).then(function (c) { BT.ch = c; return c; });
  }
  function btKirim(bytes) {
    return btSambung().then(function (c) {
      var i = 0, ukuran = 180;
      var lanjut = function () {
        if (i >= bytes.length) return Promise.resolve();
        var pot = bytes.slice(i, i + ukuran); i += ukuran;
        var p = c.properties.writeWithoutResponse && c.writeValueWithoutResponse ? c.writeValueWithoutResponse(pot) : c.writeValue(pot);
        return p.then(function () { return jeda(20); }, function (e) { if (ukuran > 20) { i -= ukuran; ukuran = 20; return jeda(30); } throw e; }).then(lanjut);
      };
      return lanjut();
    });
  }
  function rawbt(bytes) {
    var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    var b64 = btoa(s);
    location.href = 'intent:base64,' + b64 + '#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;S.browser_fallback_url=' + encodeURIComponent('https://play.google.com/store/apps/details?id=ru.a402d.rawbtprinter') + ';end;';
    return Promise.resolve();
  }
  function cetakDialog(isiHtml, kertas) {
    var area = document.getElementById('cetak-area'); if (!area) { area = document.createElement('div'); area.id = 'cetak-area'; document.body.appendChild(area); }
    var st = document.getElementById('gaya-cetak'); if (!st) { st = document.createElement('style'); st.id = 'gaya-cetak'; document.head.appendChild(st); }
    var thermal = kertas === '58' || kertas === '80';
    st.textContent = thermal
      ? '@page{size:' + kertas + 'mm auto;margin:0}@media print{#cetak-area .kertas{width:' + kertas + 'mm!important;padding:2mm ' + (kertas === '58' ? '3' : '4') + 'mm!important;font-size:' + (kertas === '58' ? '2.45mm' : '2.5mm') + '!important}#cetak-area .struk-baris{font-size:1em}#cetak-area .struk-qr svg{width:26mm;height:26mm}}'
      : '@page{size:' + kertas + ';margin:12mm}@media print{#cetak-area{font-size:' + (kertas === 'A5' ? '11px' : '12.5px') + '}}';
    area.innerHTML = isiHtml;
    var imgs = $$('img', area), siap = imgs.map(function (im) { return im.complete ? Promise.resolve() : new Promise(function (ok) { im.onload = im.onerror = ok; setTimeout(ok, 1500); }); });
    return Promise.all(siap).then(function () { window.print(); });
  }
  /* Cetak dengan metode perangkat + jatuh otomatis ke dialog browser */
  function cetak(tplIsi, data, opsi) {
    opsi = Object.assign(Perangkat.ambil(), opsi || {});
    if (opsi.kertas === 'A4' || opsi.kertas === 'A5') return cetakDialog(opsi.htmlA4 || '', opsi.kertas);
    var r = render(tplIsi, data, opsi), metode = opsi.metode;
    var dialog = function () { var isi = ''; for (var i = 0; i < (opsi.rangkap || 1); i++) isi += html(r, { kertas: opsi.kertas, zigzag: false, hemat: opsi.hemat }); return cetakDialog(isi, opsi.kertas); };
    if (metode === 'bluetooth') {
      if (!btDidukung()) { Toast.tampil('Web Bluetooth tidak didukung di peramban ini. Memakai dialog cetak.', 'info'); return dialog(); }
      return btKirim(escpos(r, opsi)).then(function () { Toast.tampil('Terkirim ke printer Bluetooth'); }, function (e) { Toast.tampil('Bluetooth gagal (' + (e.message || e) + '). Memakai dialog cetak.', 'info'); BT.ch = null; return dialog(); });
    }
    if (metode === 'rawbt') { if (!/Android/i.test(navigator.userAgent)) { Toast.tampil('RawBT hanya untuk Android. Memakai dialog cetak.', 'info'); return dialog(); } return rawbt(escpos(r, opsi)); }
    return dialog();
  }
  function lupakanBT() { if (BT.dev && BT.dev.gatt.connected) BT.dev.gatt.disconnect(); BT.dev = null; BT.ch = null; }

  /* ---------- kamus data struk dari nota ---------- */
  function dataNota(n, toko) {
    toko = toko || {}; var d = n.diskon_info || {}, tempo = n.piutang && n.piutang.sisa > 0;
    return {
      TOKO_NAMA: toko.nama_toko, TOKO_ALAMAT: toko.alamat, TOKO_TELP: toko.telp, TOKO_KOP: toko.kop_nota, TOKO_KAKI: toko.kaki_nota, LOGO_URL: toko.logo_url,
      NOTA: n.no_nota, TANGGAL: (n.tanggal || '').slice(0, 16).replace(/^(\d{4})-(\d{2})-(\d{2})/, '$3/$2/$1'), KASIR: n.kasir, PELANGGAN: n.pelanggan ? n.pelanggan.nama : 'Umum', HP: n.pelanggan ? n.pelanggan.hp : '', ALAMAT: n.pelanggan ? n.pelanggan.alamat : '',
      ITEM: (n.items || []).map(function (i) { return { NAMA: i.nama, QTY: i.qty, SATUAN: i.satuan, HARGA: i.harga, SUB: i.qty * i.harga, DISKON: i.diskon_item || 0, PROMO: '' }; }),
      JUMLAH_ITEM: (n.items || []).length, SUBTOTAL: n.subtotal, DISKON: n.diskon, TOTAL: n.total,
      BAYAR: (n.pembayaran || []).map(function (b) { return { METODE: LABEL_METODE[b.metode] || b.metode, NOMINAL: b.metode === 'tunai' ? b.nominal + (n.kembalian || 0) : b.nominal }; }),
      DITERIMA: n.dibayar, KEMBALI: n.kembalian || 0, SISA: tempo ? n.piutang.sisa : 0, JATUH_TEMPO: tempo ? n.piutang.jatuh_tempo : '',
      STATUS: n.status === 'Batal' || n.status === 'Dibatalkan' ? 'DIBATALKAN' : tempo ? 'TEMPO' : n.status === 'Lunas' ? 'LUNAS' : String(n.status || '').toUpperCase(),
      URL_VERIFIKASI: n.url_verifikasi && n.url_verifikasi.indexOf('#') === 0 ? location.origin + location.pathname + n.url_verifikasi : n.url_verifikasi, CATATAN: n.catatan || '', PROMO_NOTA: d.promo_nota || ''
    };
  }
  function template(kode) {
    var t = ((Sesi.boot && Sesi.boot.struk && Sesi.boot.struk.templates) || []).filter(function (x) { return x.kode === kode; })[0];
    return t ? t.isi : '';
  }

  /* ---------- nota formal A4/A5 ---------- */
  function htmlA4(n, toko, opsi) {
    opsi = opsi || {}; toko = toko || {};
    var bayar = (n.pembayaran || []).map(function (b) { return LABEL_METODE[b.metode]; }).join(', ') || (n.piutang ? 'Piutang' : '-');
    var status = n.status === 'Lunas' ? 'Lunas' : n.piutang ? 'Tempo s.d. ' + tglID(n.piutang.jatuh_tempo) : n.status;
    var url = dataNota(n, toko).URL_VERIFIKASI;
    return '<div class="nota-a4">' +
      '<div style="display:flex;gap:18px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap">' +
      '<div style="display:flex;gap:16px;align-items:flex-start;flex:1;min-width:260px"><div class="logo-kotak" style="width:60px;height:60px;border-radius:16px;background:var(--primer);color:#fff">' + (toko.logo_url ? '<img src="' + h(toko.logo_url) + '" alt="" referrerpolicy="no-referrer">' : ikon('daun')) + '</div>' +
      '<div><div style="font:700 24px/30px var(--f-judul);letter-spacing:-.02em;text-transform:uppercase">' + h(toko.nama_toko) + '</div><div class="redup-3" style="font-size:14px;line-height:22px">' + h(toko.kop_nota || '') + '<br>' + h(toko.alamat || '') + (toko.telp ? ' • Telp: ' + h(toko.telp) : '') + '</div></div></div>' +
      '<div style="text-align:right"><div style="display:inline-block;background:var(--mint);color:#0F4A3A;font-weight:600;padding:8px 16px;border-radius:12px;font-size:14px">' + (opsi.judul || 'NOTA PENJUALAN') + '</div><div style="font:700 18px var(--f-judul);margin-top:10px">#' + h(n.no_nota) + '</div><div class="redup-3" style="font-size:14px">' + h(tglID(n.tanggal)) + ', ' + jamID(n.tanggal) + '</div></div></div>' +
      '<div style="height:2px;background:var(--teks-3);margin:22px 0;opacity:.8"></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:22px">' +
      '<div style="background:var(--abu);border-radius:14px;padding:14px 16px"><div class="redup-3" style="font-size:12.5px">Ditujukan Kepada:</div><div style="font:600 19px var(--f-judul);margin-top:2px">' + h(n.pelanggan.nama) + '</div><div class="redup-3" style="font-size:13.5px">' + h(n.pelanggan.kelompok || n.pelanggan.alamat || '') + '</div></div>' +
      '<div style="background:var(--abu);border-radius:14px;padding:14px 16px;display:grid;gap:6px;font-size:14px"><div style="display:flex;justify-content:space-between;gap:8px"><span class="redup-3">Kasir Bertugas:</span><span>' + h(n.kasir) + '</span></div><div style="display:flex;justify-content:space-between;gap:8px"><span class="redup-3">Metode Pembayaran:</span><span class="hijau">' + h(bayar) + ' (' + h(status) + ')</span></div></div></div>' +
      '<table><thead><tr><th>No</th><th>Nama Barang</th><th>Satuan</th><th class="kanan">Qty</th><th class="kanan">Harga Satuan</th><th class="kanan">Diskon</th><th class="kanan">Subtotal</th></tr></thead><tbody>' +
      n.items.map(function (i, k) { return '<tr><td>' + (k + 1) + '</td><td>' + h(i.nama) + '</td><td>' + h(i.satuan) + '</td><td class="kanan">' + angkaID(i.qty) + '</td><td class="kanan">' + rp(i.harga) + '</td><td class="kanan">' + rp(i.diskon_item) + '</td><td class="kanan">' + rp(i.subtotal) + '</td></tr>'; }).join('') +
      '</tbody></table>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr minmax(240px,1.3fr) auto;gap:16px;align-items:end;margin-top:26px">' +
      '<div style="text-align:center;font-size:14px" class="redup-3">Penerima / Pembeli<div style="height:64px"></div><div style="border-top:1px solid var(--garis-2);padding-top:6px;color:var(--teks);font-weight:600">' + h(n.pelanggan.nama) + '</div></div>' +
      '<div style="text-align:center;font-size:14px" class="redup-3">Kasir / Hormat Kami<div style="height:64px"></div><div style="border-top:1px solid var(--garis-2);padding-top:6px;color:var(--teks);font-weight:600">' + h(n.kasir) + '</div></div>' +
      '<div style="background:var(--abu);border-radius:14px;padding:14px 18px;display:grid;gap:6px;font-size:14px"><div style="display:flex;justify-content:space-between"><span class="redup-3">Subtotal</span><span>' + rp(n.subtotal) + '</span></div>' +
      (n.diskon ? '<div style="display:flex;justify-content:space-between;color:var(--aksen-teks)"><span>Diskon</span><span>-' + rp(n.diskon) + '</span></div>' : '') +
      '<div style="display:flex;justify-content:space-between;border-top:1px solid var(--garis-2);padding-top:8px;font:700 18px var(--f-judul)"><span>Total</span><span>' + rp(n.total) + '</span></div>' +
      (n.piutang && n.piutang.sisa ? '<div style="display:flex;justify-content:space-between;color:var(--bahaya)"><span>Sisa Tagihan</span><span>' + rp(n.piutang.sisa) + '</span></div>' : '') + '</div>' +
      '<div style="border:1px solid var(--garis);border-radius:14px;padding:10px;text-align:center;font-size:12px" class="redup-3">' + (url ? '<div style="width:84px;height:84px;margin:0 auto 4px">' + QRKode.svg(url, { tepi: 0 }) + '</div>' : '') + 'Verifikasi Nota</div></div>' +
      (n.catatan ? '<p class="redup-3" style="margin-top:16px;font-size:13px">Catatan: ' + h(n.catatan) + '</p>' : '') +
      '<p class="redup" style="margin-top:14px;font-size:12.5px">' + h(toko.kaki_nota || '') + '</p></div>';
  }

  return { KOLOM: KOLOM, ekspan: ekspan, render: render, html: html, escpos: escpos, png: png, waTeks: waTeks, cetak: cetak, cetakDialog: cetakDialog, dataNota: dataNota, template: template, htmlA4: htmlA4, btDidukung: btDidukung, lupakanBT: lupakanBT, code128Svg: code128Svg };
})();
