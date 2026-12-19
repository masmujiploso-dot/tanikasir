/* =====================================================================
 * demo.js — Adaptor mode demo (tanpa server). Menjalankan logika.js yang
 * SAMA dengan server, memakai database di memori + localStorage peramban.
 * Dimuat hanya saat GAS_API_URL belum diisi atau ?demo=1.
 * Penulisan TIDAK pernah dialihkan diam-diam ke demo bila server asli aktif.
 * ===================================================================== */
var Demo = (function () {
  'use strict';
  var KUNCI = 'tanikasir_demo_v1', T = {}, IDX = {}, PROPS = {}, CACHE = {}, BERKAS = {}, waktuPalsu = null;

  /* ---------- SHA-256 & HMAC murni (untuk token & hash sandi demo) ---------- */
  var K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function utf8(s) { var b = [], e = unescape(encodeURIComponent(String(s))); for (var i = 0; i < e.length; i++) b.push(e.charCodeAt(i)); return b; }
  function sha256(m) {
    var h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], l = m.length * 8, b = m.slice(); b.push(0x80);
    while (b.length % 64 !== 56) b.push(0); for (var i = 7; i >= 0; i--) b.push(i > 3 ? 0 : (l >>> (i * 8)) & 255);
    var w = new Array(64);
    for (var o = 0; o < b.length; o += 64) {
      for (var t = 0; t < 16; t++) w[t] = (b[o + t * 4] << 24) | (b[o + t * 4 + 1] << 16) | (b[o + t * 4 + 2] << 8) | b[o + t * 4 + 3];
      for (t = 16; t < 64; t++) { var x = w[t - 15], y = w[t - 2]; w[t] = (((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ (x >>> 3)) + w[t - 16] + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ (y >>> 10)) + w[t - 7]) | 0; }
      var a = h[0], c = h[1], d = h[2], e = h[3], f = h[4], g = h[5], k = h[6], n = h[7];
      for (t = 0; t < 64; t++) {
        var t1 = (n + ((f >>> 6 | f << 26) ^ (f >>> 11 | f << 21) ^ (f >>> 25 | f << 7)) + ((f & g) ^ (~f & k)) + K[t] + w[t]) | 0;
        var t2 = (((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + ((a & c) ^ (a & d) ^ (c & d))) | 0;
        n = k; k = g; g = f; f = (e + t1) | 0; e = d; d = c; c = a; a = (t1 + t2) | 0;
      }
      h = [h[0] + a, h[1] + c, h[2] + d, h[3] + e, h[4] + f, h[5] + g, h[6] + k, h[7] + n].map(function (v) { return v | 0; });
    }
    var out = []; h.forEach(function (v) { out.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); }); return out;
  }
  function hmac(key, msg) {
    if (key.length > 64) key = sha256(key); var k = key.slice(); while (k.length < 64) k.push(0);
    return sha256(k.map(function (x) { return x ^ 0x5c; }).concat(sha256(k.map(function (x) { return x ^ 0x36; }).concat(msg))));
  }
  function b64url(bytes) { var s = ''; bytes.forEach(function (x) { s += String.fromCharCode(x); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function b64urlStr(str) { return b64url(utf8(str)); }
  function b64urlDec(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); }

  /* ---------- penyimpanan ---------- */
  function simpan() { try { if (typeof localStorage !== 'undefined') localStorage.setItem(KUNCI, JSON.stringify({ T: T, P: PROPS, B: BERKAS, v: CC.versi })); } catch (e) { } }
  var simpanTunda = (function () { var t; return function () { clearTimeout(t); t = setTimeout(simpan, 400); }; })();
  function idx(t) { if (!IDX[t] || IDX[t].n !== T[t].length) { var m = {}; T[t].forEach(function (r, i) { m[r.id] = i; }); IDX[t] = { m: m, n: T[t].length }; } return IDX[t].m; }
  function tab(t) { if (!T[t]) T[t] = []; return T[t]; }
  var db = {
    all: function (t) { return tab(t); },
    get: function (t, id) { var i = idx(t)[id]; return i === undefined ? null : tab(t)[i]; },
    insert: function (t, rows) { rows.forEach(function (r) { var o = {}; Object.keys(r).forEach(function (k) { o[k] = r[k]; }); tab(t).push(o); }); },
    update: function (t, id, patch) { var r = db.get(t, id); if (!r) throw new Error('Baris ' + id + ' tidak ada di ' + t); Object.keys(patch).forEach(function (k) { r[k] = patch[k]; }); },
    append: function (t, rows) { db.insert(t, rows); var a = tab(t); if (t === 'Log_Aktivitas' && a.length > 3000) T[t] = a.slice(-2000); }
  };
  function fmt(d, p) {
    var z = function (n) { return (n < 10 ? '0' : '') + n; };
    return p.replace('yyyy', d.getFullYear()).replace('MM', z(d.getMonth() + 1)).replace('dd', z(d.getDate())).replace('HH', z(d.getHours())).replace('mm', z(d.getMinutes())).replace('ss', z(d.getSeconds()));
  }
  var RAHASIA = 'demo-secret-' + 'tanikasir';
  var env = {
    demo: true,
    db: db,
    now: function () { return waktuPalsu ? new Date(waktuPalsu) : new Date(); },
    fmt: fmt,
    uuid: function () { var s = ''; for (var i = 0; i < 32; i++) s += Math.floor(Math.random() * 16).toString(16); return s.slice(0, 8) + '-' + s.slice(8, 12) + '-' + s.slice(12, 16) + '-' + s.slice(16, 20) + '-' + s.slice(20); },
    hmac: function (s) { return b64url(hmac(utf8(RAHASIA), utf8(s))); },
    b64e: b64urlStr, b64d: b64urlDec,
    hashSandi: function (p, salt) { var h = String(p); for (var i = 0; i < 20; i++) h = b64url(hmac(utf8(String(salt)), utf8(h + salt))); return h; },
    lock: function (fn) { var cadangan = JSON.stringify(T); try { var r = fn(); simpanTunda(); return r; } catch (e) { T = JSON.parse(cadangan); IDX = {}; throw e; } },
    seq: function (seri, periode, lebar) { var k = 'SEQ_' + seri, v = String(PROPS[k] || ''), bag = v.split(':'), n = bag[0] === String(periode) ? Number(bag[1]) + 1 : 1; PROPS[k] = periode + ':' + n; return n; },
    prop: function (k, def) { var v = PROPS[k]; return v === undefined || v === null || v === '' ? (def === undefined ? '' : def) : v; },
    setProp: function (k, v) { PROPS[k] = String(v); },
    delProp: function (k) { delete PROPS[k]; },
    cacheGet: function (k) { var c = CACHE[k]; return c && c.x > Date.now() ? c.v : null; },
    cachePut: function (k, v, ttl) { CACHE[k] = { v: v, x: Date.now() + ttl * 1000 }; },
    simpanBerkas: function (folder, dataUrl) { return { id: dataUrl, url: dataUrl }; },
    antreanAda: function () { },
    prosesAntrean: function () {
      var n = 0; tab('AntrianNotif').forEach(function (a) { if (a.status === 'Antri') { a.status = 'Terkirim'; a.respon = 'Mode demo: tidak benar-benar dikirim'; a.dikirim = fmt(new Date(), 'yyyy-MM-dd HH:mm:ss'); n++; } });
      tab('BlastWA').forEach(function (b) { if (b.status === 'Berjalan') { b.status = 'Selesai'; b.terkirim = b.total; } });
      if (n) simpanTunda(); return { dikirim: n, demo: true };
    },
    cekNomorWA: function () { return { dicek: 0, demo: true, pesan: 'Mode demo: cek nomor WA butuh token Fonnte di server.' }; },
    bersihkanCache: function () { },
    dokumen: {
      pindai: function () { return [{ kunci: 'PERIHAL', label: 'Perihal', tipe: 'teks' }, { kunci: 'CATATAN', label: 'Catatan', tipe: 'paragraf' }]; },
      render: function () { return { demo: true, url: '', fileId: '', hash: '' }; }
    },
    logGalat: function (a, e) { if (typeof console !== 'undefined') console.error('[demo]', a, e); },
    /* --- modul v1.1 (simulasi peramban) --- */
    geocode: function (alamat) {                                     // perkiraan lokasi dari teks alamat (demo, tanpa Google Maps)
      var x = 0, s = String(alamat).toLowerCase(); for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0;
      var km = 2 + Math.abs(x % 1300) / 100, sudut = (Math.abs(x) % 360) * Math.PI / 180;
      return { lat: -6.5714 + Math.sin(sudut) * km / 111, lng: 107.7587 + Math.cos(sudut) * km / 111 };
    },
    jarakRute: function () { return null; },
    ai: {
      siap: function () { return false; },                           // demo: CS menjawab dari pengetahuan toko (tanpa panggilan AI)
      tanya: function () { throw new Error('Mode demo tanpa AI'); },
      rute: function (n, ctx, p) { return aiDemo(n, p || {}); }
    },
    pg: {
      buat: function (o) { return { ref: 'DEMO-' + o.id, url: '#/bayar-demo/' + o.id }; },
      cek: function (ref) { return { status: PROPS['PGDEMO_' + ref] === 'PAID' ? 'PAID' : 'PENDING', jumlah: 0, kanal: 'simulasi' }; },
      uji: function (cfg) { return { ok: true, pesan: 'Mode demo: koneksi ' + cfg.penyedia + ' disimulasikan.' }; }
    },
    urlWebhook: function () { return 'https://script.google.com/macros/s/…/exec?pg=1'; }
  };
  /* Simulasi modul Penyedia AI untuk mode demo (kunci disimpan di peramban ini saja) */
  var AI_DEMO = { gemini: ['Google Gemini', 'gemini', 'https://generativelanguage.googleapis.com/v1beta', 'https://aistudio.google.com/apikey', [['gemini-flash-latest', 'Flash terbaru (alias)', true], ['gemini-flash-lite-latest', 'Flash-Lite terbaru (alias)', true], ['gemini-3.8-flash', 'Gemini 3.8 Flash', true]]],
    groq: ['Groq', 'openai', 'https://api.groq.com/openai/v1', 'https://console.groq.com/keys', [['openai/gpt-oss-120b', 'GPT-OSS 120B — teks saja', false], ['openai/gpt-oss-20b', 'GPT-OSS 20B — teks saja', false]]],
    openrouter: ['OpenRouter', 'openai', 'https://openrouter.ai/api/v1', 'https://openrouter.ai/settings/keys', [['openrouter/free', 'Router model gratis', true], ['openrouter/auto', 'Router otomatis (berbayar)', true]]],
    mistral: ['Mistral', 'openai', 'https://api.mistral.ai/v1', 'https://console.mistral.ai/api-keys', [['mistral-small-latest', 'Mistral Small terbaru', true], ['mistral-large-latest', 'Mistral Large terbaru', true]]] };
  function aiDemo(n, d) {
    var ok = function (data, pesan) { return { success: true, data: data === undefined ? null : data, message: pesan || '' }; }, fail = function (m) { return { success: false, data: null, message: m }; };
    var daftar = JSON.parse(PROPS.AI_DEMO_LIST || 'null') || Object.keys(AI_DEMO).map(function (k, i) { var p = AI_DEMO[k]; return { id: 'AI-00' + (i + 1), penyedia: p[0], model: p[4][0][0], urutan: i + 1, aktif: true, jenis: p[1], endpoint: p[2], preset: k, batas: 'Mode demo' }; });
    var simpanL = function () { PROPS.AI_DEMO_LIST = JSON.stringify(daftar); simpanTunda(); };
    var p = daftar.filter(function (x) { return x.id === d.id; })[0];
    var preset = {}; Object.keys(AI_DEMO).forEach(function (k) { var a = AI_DEMO[k]; preset[k] = { penyedia: a[0], jenis: a[1], endpoint: a[2], kunciUrl: a[3], batas: 'Cek di situs penyedia', model: a[4].map(function (m) { return { id: m[0], ket: m[1], gambar: m[2] }; }) }; });
    if (n === 'ai.katalog') return ok({ kebutuhan: 'teks', urutan: Object.keys(AI_DEMO), preset: preset });
    if (n === 'ai.list') return ok(daftar.map(function (x) { var k = PROPS['AI_KEY_' + x.id]; return Object.assign({}, x, { punyaKunci: !!k, kunci: k ? k.slice(0, 4) + '••••••' + k.slice(-3) : '', hariIni: 0, berhasil: 0, gagal: 0, rataMs: 0, errTerakhir: '', dingin: false, kunciUrl: (preset[x.preset] || {}).kunciUrl || '' }); }));
    if (n === 'ai.model') return p ? ok({ id: p.id, penyedia: p.penyedia, model: p.model, kebutuhan: 'teks', rekomendasi: (preset[p.preset] || { model: [] }).model, langsung: null, diambil: '', galat: d.muat || d.segar ? 'Mode demo: daftar model langsung dari penyedia hanya tersedia di server.' : '' }) : fail('Penyedia tidak ditemukan.');
    if (n === 'ai.kunci') { if (!p) return fail('Penyedia tidak ditemukan.'); var v = String(d.nilai || '').trim(); if (v === '__HAPUS__') delete PROPS['AI_KEY_' + p.id]; else { if (!v || /\s/.test(v)) return fail('Format kunci API tidak valid.'); PROPS['AI_KEY_' + p.id] = v; } simpanTunda(); return ok({ id: p.id, ada: !!PROPS['AI_KEY_' + p.id], samar: v.slice(0, 4) + '••••••' + v.slice(-3) }, 'Kunci API ' + p.penyedia + ' tersimpan (mode demo).'); }
    if (n === 'ai.simpan') {
      if (d.urutanIds) { daftar.sort(function (a, b) { return d.urutanIds.indexOf(a.id) - d.urutanIds.indexOf(b.id); }); daftar.forEach(function (x, i) { x.urutan = i + 1; }); simpanL(); return ok(null, 'Urutan prioritas disimpan.'); }
      if (d.id && d.hanyaModel) { if (!p) return fail('Penyedia tidak ditemukan.'); p.model = String(d.model || '').trim(); simpanL(); return ok({ id: p.id, model: p.model }, p.penyedia + ' sekarang memakai ' + p.model + '.'); }
      if (d.id && p) { p.aktif = d.aktif !== false; p.penyedia = d.penyedia || p.penyedia; p.model = d.model || p.model; simpanL(); return ok({ id: p.id }, 'Penyedia AI diperbarui.'); }
      var baru = { id: 'AI-0' + (daftar.length + 10), penyedia: d.penyedia || 'Penyedia lain', model: d.model || 'model', urutan: daftar.length + 1, aktif: true, jenis: d.jenis === 'gemini' ? 'gemini' : 'openai', endpoint: d.endpoint || '', preset: d.preset || 'lain', batas: '' };
      daftar.push(baru); simpanL(); return ok({ id: baru.id }, 'Penyedia AI ditambahkan.');
    }
    if (n === 'ai.hapus') { daftar = daftar.filter(function (x) { return x.id !== d.id; }); delete PROPS['AI_KEY_' + d.id]; simpanL(); return ok(null, 'Penyedia dihapus.'); }
    if (n === 'ai.uji') return p && PROPS['AI_KEY_' + p.id] ? fail('Mode demo: uji koneksi AI hanya bisa dari server Apps Script (kunci tersimpan di peramban ini saja).') : fail('Kunci API belum diisi.');
    return fail('Aksi tidak dikenal.');
  }
  /* Foto demo tersimpan sebagai data URL; produk.list memakai id → kembalikan URL aslinya */
  function urlBerkas(id) { return BERKAS[id] || ''; }

  /* ---------- data contoh ---------- */
  function acak(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function isiAwal() {
    T = {}; IDX = {}; PROPS = { NOTIF_WA_AKTIF: '1', NOTIF_EMAIL_AKTIF: '1', OWNER_WA: '081234567890', OWNER_EMAIL: 'owner@contoh.id' }; BERKAS = {};
    Object.keys(CC.SKEMA).forEach(function (t) { T[t] = []; });
    var now = new Date(), s = CC.seed(now, { pengaturan: { ongkir: JSON.stringify(Object.assign(JSON.parse(CC.PENGATURAN_BAWAAN.ongkir[0]), { lat: '-6.5714', lng: '107.7587' })), app_url: '' } });
    Object.keys(s).forEach(function (t) { db.insert(t, s[t]); });
    var U = [['USR-OWNER', 'budi.owner', 'Budi Santoso', 'OWNER', 'owner123', '1234'], ['USR-SITI', 'siti.kasir', 'Siti Aminah', 'KASIR', 'kasir123'],
      ['USR-ANDI', 'andi.kasir', 'Andi Wijaya', 'KASIR', 'kasir123'], ['USR-HENDRA', 'hendra.gudang', 'Hendra', 'GUDANG', 'gudang123']];
    U.forEach(function (u) { var salt = env.uuid(), ps = env.uuid(); db.insert('Pengguna', [{ id: u[0], username: u[1], nama: u[2], hash_sandi: env.hashSandi(u[4], salt), salt: salt, pin_hash: u[5] ? env.hashSandi(u[5], ps) : '', pin_salt: u[5] ? ps : '', peran: u[3], status_aktif: 1, no_hp: '', email: '', dibuat: fmt(now, 'yyyy-MM-dd HH:mm:ss') }]); });
    db.insert('DE_Template', [{ id: 'DET-INV', kode: 'INV', nama: 'Invoice Penjualan', engine: 'docs', file_id: '', bidang: JSON.stringify(env.dokumen.pindai()), versi: 1, aktif: 1, diperbarui: fmt(now, 'yyyy-MM-dd') },
      { id: 'DET-KWT', kode: 'KWT', nama: 'Kwitansi Pembayaran', engine: 'docs', file_id: '', bidang: JSON.stringify(env.dokumen.pindai()), versi: 1, aktif: 1, diperbarui: fmt(now, 'yyyy-MM-dd') }]);
    riwayatContoh(now);
    waktuPalsu = null; simpan();
  }
  function panggil(u, aksi, p) {
    var tok = CC.terbitkanToken(u), r = CC.handle({ action: aksi, token: tok, payload: p || {} });
    return r;
  }
  function riwayatContoh(now) {
    var r = acak(20261211), siti = { id: 'USR-SITI', nama: 'Siti Aminah', peran: 'KASIR' }, andi = { id: 'USR-ANDI', nama: 'Andi Wijaya', peran: 'KASIR' }, owner = { id: 'USR-OWNER', nama: 'Budi Santoso', peran: 'OWNER' };
    var prod = tab('Produk').map(function (p) { return p.id; }), satuan = {};
    tab('Satuan_Harga').forEach(function (s) { (satuan[s.kode_produk] = satuan[s.kode_produk] || []).push(s); });
    var pel = tab('Pelanggan').map(function (c) { return c.id; });
    for (var h = 13; h >= 0; h--) {
      var hariIni = new Date(now.getFullYear(), now.getMonth(), now.getDate() - h, 8, 0, 0), kasir = [siti];
      if (h % 2 === 0) kasir.push(andi);
      kasir.forEach(function (k, ki) {
        waktuPalsu = hariIni.getTime() + ki * 6e5;
        panggil(k, 'shift.buka', { saldo_awal: 500000 });
        var n = 3 + Math.floor(r() * (4 + (13 - h) / 3));
        for (var i = 0; i < n; i++) {
          waktuPalsu = hariIni.getTime() + (1 + i * (8 / n)) * 36e5 + Math.floor(r() * 30) * 6e4;
          if (h === 0 && waktuPalsu > Date.now() - 6e5) waktuPalsu = Date.now() - (n - i) * 6e5;
          var items = [], m = 1 + Math.floor(r() * 3);
          for (var j = 0; j < m; j++) { var pid = prod[Math.floor(r() * prod.length)], ss = satuan[pid] || []; if (!ss.length) continue; var s = ss[Math.floor(r() * ss.length)]; items.push({ kode_produk: pid, satuan: s.nama_satuan, qty: s.isi_per_satuan > 1 ? 1 + Math.floor(r() * 2) : 1 + Math.floor(r() * 4) }); }
          if (!items.length) continue;
          var hit = Hitung.keranjang(items, petaProduk(), tab('Diskon'), { tanggal: fmt(new Date(waktuPalsu), 'yyyy-MM-dd') }), total = hit.total, x = r(), bayar, idPel = '';
          if (x < 0.5) bayar = [{ metode: 'tunai', nominal: Math.ceil(total / 50000) * 50000 }];
          else if (x < 0.7) bayar = [{ metode: 'qris', nominal: total, no_referensi: 'QR' + Math.floor(r() * 1e8) }];
          else if (x < 0.8) bayar = [{ metode: 'ewallet', nominal: total, no_referensi: 'EW' + Math.floor(r() * 1e8) }];
          else if (x < 0.88) bayar = [{ metode: 'transfer', nominal: total, no_referensi: 'TRF' + Math.floor(r() * 1e8) }];
          else { idPel = pel[Math.floor(r() * pel.length)]; bayar = r() < 0.5 ? [{ metode: 'tunai', nominal: Math.round(total * 0.4 / 1000) * 1000 }] : []; }
          if (!idPel && r() < 0.3) idPel = pel[Math.floor(r() * pel.length)];
          var res = panggil(k, 'transaksi.simpan', { items: items, pembayaran: bayar, id_pelanggan: idPel, jatuh_tempo: fmt(new Date(waktuPalsu + (7 + Math.floor(r() * 30)) * 864e5), 'yyyy-MM-dd'), pin_owner: '1234' });
          if (!res.ok && res.error.code !== 'STOK') { if (typeof console !== 'undefined') console.warn('[demo seed]', res.error.message); }
        }
        if (h > 0) { waktuPalsu = hariIni.getTime() + 9.5 * 36e5; var a = panggil(k, 'shift.aktif', {}); if (a.ok && a.data.shift) panggil(k, 'shift.tutup', { kas_fisik: a.data.rekap.seharusnya + (r() < 0.2 ? -5000 : 0), catatan: '' }); }
      });
      // cicilan acak
      if (h % 3 === 1) { waktuPalsu = hariIni.getTime() + 5 * 36e5; var pl = panggil(owner, 'piutang.list', {}); if (pl.ok) pl.data.daftar.filter(function (x) { return x.status === 'Belum Lunas'; }).slice(0, 2).forEach(function (x) { panggil(owner, 'piutang.cicil', { id: x.id, nominal: Math.round(x.sisa / 2 / 1000) * 1000, metode: 'tunai' }); }); }
    }
    // pesanan online contoh
    var pembeli = [['Kelompok Tani Makmur', '081234560002', 'Desa Cibogo'], ['Budi Santoso', '081234560001', 'Desa Sukamaju'], ['Siti Aminah', '081234560003', 'Desa Pagaden'], ['CV Agro Sejahtera', '081298765432', 'Subang Kota']];
    var ord = [[['P-0002', 'Karung 50kg', 4], ['P-0006', 'Bungkus 5kg', 2]], [['P-0003', 'Karung 25kg', 2], ['P-0016', 'Meter', 20]], [['P-0007', 'Bungkus 1kg', 5], ['P-0003', 'Karung 25kg', 2]], [['P-0012', 'Botol 1L', 2]]];
    var akhir = ['Dikemas', 'Menunggu Bayar', 'Selesai', 'Dibatalkan'];
    ord.forEach(function (o, i) {
      waktuPalsu = now.getTime() - (4 - i) * 5 * 36e5;
      var res = CC.handle({ action: 'publik.pesan', payload: { pembeli: { nama: pembeli[i][0], no_hp: pembeli[i][1], alamat: pembeli[i][2] }, items: o.map(function (x) { return { kode_produk: x[0], satuan: x[1], qty: x[2] }; }), catatan: i === 0 ? 'Diambil sore hari' : '' } });
      if (!res.ok) { if (typeof console !== 'undefined') console.warn('[demo pesanan]', res.error.message); return; } var id = res.data.no_pesanan, tot = res.data.total;
      waktuPalsu += 36e5;
      if (akhir[i] === 'Dikemas') panggil(siti, 'pesanan.status', { id: id, status: 'Dikemas', pembayaran: [{ metode: 'transfer', nominal: tot, no_referensi: 'TRF88231' }] });
      if (akhir[i] === 'Selesai') { panggil(siti, 'pesanan.status', { id: id, status: 'Dikemas', pembayaran: [{ metode: 'qris', nominal: tot }] }); panggil(siti, 'pesanan.status', { id: id, status: 'Selesai' }); }
      if (akhir[i] === 'Dibatalkan') panggil(owner, 'pesanan.status', { id: id, status: 'Dibatalkan', catatan: 'Pembeli membatalkan' });
    });
    contohV11(now, siti, owner);
    tab('AntrianNotif').forEach(function (a) { a.status = 'Terkirim'; a.respon = 'Mode demo'; });
  }
  /* Data contoh modul v1.1: akun pelanggan, pesanan dengan bukti bayar, retur */
  var BUKTI_DEMO = 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="420" viewBox="0 0 300 420"><rect width="300" height="420" rx="18" fill="#fff"/><rect x="0" y="0" width="300" height="86" fill="#1F4D3F"/><text x="150" y="50" font-family="sans-serif" font-size="22" fill="#fff" text-anchor="middle">Transfer Berhasil</text><text x="150" y="150" font-family="sans-serif" font-size="15" fill="#555" text-anchor="middle">Nominal</text><text x="150" y="190" font-family="sans-serif" font-size="30" font-weight="bold" fill="#111" text-anchor="middle">CONTOH</text><text x="150" y="250" font-family="sans-serif" font-size="13" fill="#777" text-anchor="middle">Bukti bayar demo</text></svg>');
  function contohV11(now, siti, owner) {
    var budi = db.get('Pelanggan', 'PLG-0001'), salt = env.uuid();
    db.update('Pelanggan', 'PLG-0001', { email: 'budi@contoh.id', akun_status: 'AKTIF', sandi_salt: salt, sandi_hash: env.hashSandi('pelanggan123', salt), akun_dibuat: fmt(new Date(now.getTime() - 20 * 864e5), 'yyyy-MM-dd HH:mm:ss'), akun_diputus: fmt(new Date(now.getTime() - 19 * 864e5), 'yyyy-MM-dd HH:mm:ss'), diputus_oleh: 'Budi Santoso' });
    waktuPalsu = now.getTime() - 3 * 36e5;
    CC.handle({ action: 'publik.daftar', payload: { nama: 'Rahmat Hidayat', no_hp: '081311112222', email: 'rahmat@contoh.id', alamat: 'Desa Tambakan, Jalancagak', sandi: 'rahasia123' } });
    var tokBudi = CC.terbitkanToken({ id: 'PLG-0001', nama: budi.nama, peran: 'PELANGGAN' });
    var buat = function (pl, tok) { var r = CC.handle({ action: 'publik.order', token: tok, payload: pl }); if (!r.ok && typeof console !== 'undefined') console.warn('[demo v1.1]', r.error.message); return r.ok ? r.data : null; };
    waktuPalsu = now.getTime() - 2 * 36e5;
    var o1 = buat({ items: [{ kode_produk: 'P-0002', satuan: 'Karung 50kg', qty: 2 }, { kode_produk: 'P-0006', satuan: 'Bungkus 5kg', qty: 2 }], pengiriman: 'antar', alamat_antar: 'Desa Sukamaju RT 02, Subang', lokasi: { lat: -6.5402, lng: 107.7851 }, metode: 'transfer', catatan: 'Kirim pagi ya' }, tokBudi);
    if (o1) CC.handle({ action: 'publik.bukti', payload: { no: o1.no_pesanan, no_hp: '081234560001', bukti: BUKTI_DEMO } });
    waktuPalsu = now.getTime() - 50 * 6e4;
    buat({ pembeli: { nama: 'Agus Salim', no_hp: '085722223333', alamat: 'Kp. Cibeunying, Kasomalang' }, items: [{ kode_produk: 'P-0009', satuan: 'Botol 100ml', qty: 4 }], pengiriman: 'antar', alamat_antar: 'Kp. Cibeunying RT 01, Kasomalang, Subang', lokasi: { lat: -6.6105, lng: 107.7302 }, metode: 'qris' });
    waktuPalsu = now.getTime() - 5 * 36e5;
    var o3 = buat({ pembeli: { nama: 'Wati Lestari', no_hp: '081955554444' }, items: [{ kode_produk: 'P-0014', satuan: 'Unit', qty: 1 }, { kode_produk: 'P-0008', satuan: 'Sachet 10g', qty: 2 }], pengiriman: 'ambil', metode: 'dana' });
    if (o3) { CC.handle({ action: 'publik.bukti', payload: { no: o3.no_pesanan, no_hp: '081955554444', bukti: BUKTI_DEMO } }); waktuPalsu += 18e5; panggil(siti, 'pesanan.status', { id: o3.no_pesanan, status: 'Dikemas' }); }
    // retur contoh pada nota kemarin
    waktuPalsu = now.getTime() - 26 * 36e5;
    var kmr = fmt(new Date(now.getTime() - 864e5), 'yyyy-MM-dd'), t = tab('Transaksi').filter(function (x) { return x.tipe === 'offline' && x.status === 'Lunas' && String(x.tanggal).slice(0, 10) === kmr; })[0];
    if (t) { var it = tab('Transaksi_Item').filter(function (i) { return i.no_nota === t.no_nota; })[0]; waktuPalsu = now.getTime() - 20 * 36e5; var ow = { id: 'USR-OWNER', nama: 'Budi Santoso', peran: 'OWNER' }; panggil(ow, 'shift.aktif', {}); var rr = panggil(ow, 'retur.simpan', { no_nota: t.no_nota, items: [{ id_item: it.id, qty: 1, kondisi: 'layak' }], alasan: 'Salah pilih ukuran', metode_refund: 'tunai' }); if (!rr.ok && typeof console !== 'undefined') console.warn('[demo retur]', rr.error.message); }
    waktuPalsu = null;
  }
  function petaProduk() {
    var m = {}, sat = {}; tab('Satuan_Harga').forEach(function (s) { (sat[s.kode_produk] = sat[s.kode_produk] || []).push(s); });
    tab('Produk').forEach(function (p) { m[p.id] = { id: p.id, nama: p.nama, kategori: p.kategori, status_aktif: 1, satuan: sat[p.id] || [] }; }); return m;
  }

  function muat() {
    CC.env = env;
    try {
      var raw = typeof localStorage !== 'undefined' && localStorage.getItem(KUNCI);
      if (raw) { var o = JSON.parse(raw); if (o.v === CC.versi && o.T && o.T.Produk) { T = o.T; PROPS = o.P || {}; BERKAS = o.B || {}; IDX = {}; sapu(); return; } }
    } catch (e) { }
    isiAwal();
  }
  function sapu() { try { CC.handle({ action: 'sistem.sapu', token: CC.terbitkanToken({ id: 'sistem', nama: 'Sistem', peran: 'SISTEM' }), payload: {} }); } catch (e) { } }
  function bayarDemo(no) { PROPS['PGDEMO_DEMO-' + no] = 'PAID'; simpanTunda(); }
  function reset() { try { localStorage.removeItem(KUNCI); } catch (e) { } isiAwal(); }

  /* Panggilan API demo: latensi buatan 84–140 ms seperti GAS yang sudah hangat */
  function api(req) {
    if (!CC.env) muat();
    var lat = 84 + Math.random() * 56;
    return new Promise(function (ok) {
      setTimeout(function () {
        var t0 = Date.now(), res;
        if (req.action === 'batch') res = { ok: true, data: ((req.payload || {}).calls || []).slice(0, 10).map(function (c) { var a = CC.A[c.action]; if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya untuk aksi baca.' } }; return CC.handle({ action: c.action, token: req.token, payload: c.payload || {} }); }) };
        else {
          var p = req.payload || {}, sesudah = p._sesudah; delete p._sesudah; delete p._fresh;
          res = CC.handle(req);
          if (res.ok && sesudah) { var tok = res.tokenBaru || (res.data && res.data.token) || req.token; res.sesudah = sesudah.slice(0, 6).map(function (c) { return CC.handle({ action: c[0], token: tok, payload: c[1] || {} }); }); }
        }
        res.ms = Date.now() - t0; res.v = CC.versi + '-demo';
        ok(JSON.parse(JSON.stringify(res)));
      }, lat);
    });
  }
  return { muat: muat, reset: reset, api: api, env: env, urlBerkas: urlBerkas, bayarDemo: bayarDemo, _sha: function (s) { return b64url(sha256(utf8(s))); } };
})();
if (typeof module !== 'undefined') module.exports = Demo;
