/* =====================================================================
 * inti.js — Inti frontend TaniKasir (pola gas-scale-turbo2)
 * API (POST text/plain tanpa preflight, ulang otomatis baca & SERVER_BUSY),
 * Data (SWR 30 dtk + dedupe + epoch tulis + batcher per tik + prefetch + sessionStorage),
 * Sesi, Router instan (skeleton tertunda 90 ms, penjaga seq), dan komponen UI.
 * ===================================================================== */
var CFG = window.CONFIG || {};
var DEMO = (function () {
  var u = String(CFG.GAS_API_URL || '');
  if (/[?&]demo=0/.test(location.search)) return false;
  return /[?&]demo=1/.test(location.search) || !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u);
})();

/* ---------------- utilitas ---------------- */
function h(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function rp(n, tanpaRp) { n = Math.round(Number(n) || 0); var s = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (n < 0 ? '-' : '') + (tanpaRp ? '' : 'Rp ') + s; }
function angkaID(n) { n = Number(n) || 0; var bulat = Math.round(n * 100) / 100; var b = String(Math.trunc(Math.abs(bulat))).replace(/\B(?=(\d{3})+(?!\d))/g, '.'), d = Math.abs(bulat) % 1 ? ',' + String(Math.round(Math.abs(bulat) % 1 * 100)).padStart(2, '0').replace(/0$/, '') : ''; return (bulat < 0 ? '-' : '') + b + d; }
function keAngka(s) { return Number(String(s || '').replace(/[^\d,-]/g, '').replace(',', '.')) || 0; }
function ikon(n, c) { return '<svg class="ik ' + (c || '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
var BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
var BULAN_P = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
var HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
function keTgl(s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/); return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) : null; }
function tglID(s, panjang) { var d = keTgl(s); if (!d) return s || '-'; return d.getDate() + ' ' + (panjang ? BULAN_P : BULAN)[d.getMonth()] + ' ' + d.getFullYear(); }
function jamID(s) { var m = String(s || '').match(/(\d{2}):(\d{2})/); return m ? m[1] + ':' + m[2] : ''; }
function tglISO(d) { d = d || new Date(); var z = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }
function tambahHari(iso, n) { var d = keTgl(iso) || new Date(); d.setDate(d.getDate() + n); return tglISO(d); }
function relatif(s) { var d = keTgl(s); if (!d) return s || ''; var hari = Math.round((keTgl(tglISO()) - keTgl(tglISO(d))) / 864e5); var j = jamID(s); return hari === 0 ? 'Hari ini, ' + j : hari === 1 ? 'Kemarin, ' + j : tglID(s) + (j ? ', ' + j : ''); }
function inisial(n) { var w = String(n || '?').trim().split(/\s+/); return ((w[0] || '?').charAt(0) + (w[1] ? w[1].charAt(0) : (w[0] || '').charAt(1) || '')).toUpperCase(); }
function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
function hashData(d) { var s = JSON.stringify(d), x = 5381; for (var i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0; return x; }
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function uidKlien() { return 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
var LABEL_METODE = { tunai: 'Tunai', qris: 'QRIS', ewallet: 'E-Wallet', transfer: 'Transfer', piutang: 'Piutang' };
var LABEL_PERAN = { OWNER: 'Owner', KASIR: 'Kasir', GUDANG: 'Admin Gudang' };
function simpanLokal(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
function bacaLokal(k, def) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
function simpanSesiS(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
function bacaSesiS(k, def) { try { var v = sessionStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }

/* ---------------- bilah progres ---------------- */
var Muat = { n: 0, el: null, t: null,
  mulai: function () { if (!this.el) this.el = document.getElementById('progres'); this.n++; var el = this.el; if (!el) return; clearTimeout(this.t); el.classList.add('jalan'); el.style.width = '30%'; this.t = setTimeout(function () { el.style.width = '70%'; }, 400); },
  selesai: function () { var el = this.el, self = this; this.n = Math.max(0, this.n - 1); if (!el || this.n) return; clearTimeout(this.t); el.style.width = '100%'; setTimeout(function () { if (!self.n) { el.classList.remove('jalan'); el.style.width = '0'; } }, 260); } };

/* ---------------- klien API ---------------- */
var BACA = {};
function aksiBaca(daftar) { daftar.split(/\s+/).forEach(function (a) { if (a) BACA[a] = 1; }); }
aksiBaca('auth.boot notif.cek produk.list diskon.list pelanggan.list transaksi.detail transaksi.list hold.list piutang.list piutang.detail stok.list stok.mutasi ' +
  'publik.katalog publik.lacak publik.verifikasi pesanan.list shift.aktif shift.list laporan.dashboard pengguna.list pengaturan.get notif.daftar log.list struk.semua dok.templates dok.list');
function ApiError(code, message, fields) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; }
ApiError.prototype = Object.create(Error.prototype);

var API = {
  token: '', putus: false, lastMs: 0, versiServer: '',
  panggil: function (action, payload, o) {
    o = o || {};
    var self = this, akunLain = o.token !== undefined, req = { action: action, token: akunLain ? o.token : this.token, payload: payload || {} };   // o.token: sesi pelanggan
    if (o.sesudah) req.payload._sesudah = o.sesudah;
    if (!o.diam) Muat.mulai();
    return this._kirim(req, o, 0).then(function (res) {
      if (!o.diam) Muat.selesai();
      if (res.tokenBaru) { if (akunLain) { if (o.saatTokenBaru) o.saatTokenBaru(res.tokenBaru); } else { self.token = res.tokenBaru; Sesi.simpanToken(res.tokenBaru); } }
      if (res.ms != null) self.lastMs = res.ms;
      if (res.v) self.versiServer = res.v;
      if (res.nq > 0) kurasNotif();
      if (!res.ok) {
        var er = res.error || {};
        if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login' && !akunLain) Sesi.berakhir(er.message);
        throw new ApiError(er.code, er.message, er.fields);
      }
      if (!BACA[action] && action !== 'batch') Data.setelahTulis(o.sesudah, res.sesudah, o.latar);
      return o.lengkap ? res : res.data;
    }, function (err) {
      if (!o.diam) Muat.selesai();
      throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.');
    });
  },
  _kirim: function (req, o, coba) {
    var self = this;
    if (DEMO) return Demo.api(JSON.parse(JSON.stringify(req)));
    var ctrl = window.AbortController ? new AbortController() : null;
    var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 45000);
    var bolehUlang = BACA[req.action] || req.action === 'batch';
    return fetch(CFG.GAS_API_URL, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },        // simple request: TANPA preflight CORS
      body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new Error('Server membalas tidak valid. Periksa URL /exec dan akses "Siapa saja".'); } })
      .then(function (res) {
        self.putus = false; Status.daring(true);
        if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        return res;
      }, function (err) {
        clearTimeout(batas);
        if (bolehUlang && coba < 2) return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        self.putus = true; Status.daring(false);                        // TULIS tidak pernah diulang otomatis
        throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : (err && /tidak valid/.test(err.message) ? err.message : 'Tidak dapat terhubung ke server.'));
      });
  },
  hangatkan: function (lingkup) {
    if (DEMO) return;
    try { var k = 'warm_' + lingkup, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000) return; sessionStorage.setItem(k, Date.now());
      fetch(CFG.GAS_API_URL + '?w=' + lingkup, { mode: 'no-cors' }).catch(function () { }); } catch (e) { }
  }
};
var kurasNotif = debounce(function () { API.panggil('notif.kuras', {}, { diam: true }).catch(function () { }); }, 600);
var Status = { daring: function (ok) { document.documentElement.classList.toggle('luring', !ok); } };

/* ---------------- lapisan data: SWR + dedupe + epoch + batcher + prefetch ---------------- */
var Data = {
  c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000,
  kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
  ambil: function (a, p, o) {
    o = o || {}; var k = this.kunci(a, p), e = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl;
    this.dipakai[k] = 1;
    if (e && !o.paksa && !e.tulis) { if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true); return Promise.resolve(e.d); }
    return this._jaringan(a, p, k, false, o.paksa);
  },
  intip: function (a, p) { var e = this.c[this.kunci(a, p)]; return e ? e.d : undefined; },
  _jaringan: function (a, p, k, latar, segarkan) {
    var self = this, ep = this.epoch;
    if (this.inflight[k]) return this.inflight[k];
    var pl = segarkan ? Object.assign({}, p, { _fresh: true }) : p;
    var pr = this._antre(a, pl, latar).then(function (d) {
      delete self.inflight[k];
      if (ep !== self.epoch && latar) {                                 // hasil latar dari sebelum TULIS dibuang; bila data masih wajib-baru, ambil ulang sekali di latar
        var e0 = self.c[k]; if (e0 && e0.tulis && (self.ulang = self.ulang || {})[k] !== self.epoch) { self.ulang[k] = self.epoch; setTimeout(function () { if (!self.inflight[k]) self._jaringan(a, p, k, true); }, 0); }
        return d;
      }
      var lama = self.c[k], hh = hashData(d);
      self.c[k] = { d: d, t: Date.now(), h: hh };
      self.simpanSesi();
      if (latar && lama && lama.h !== hh && self.dipakai[k]) Router.segarkanDiam();
      return d;
    }, function (er) { delete self.inflight[k]; if (latar) return null; throw er; });
    this.inflight[k] = pr; return pr;
  },
  _antre: function (a, p, diam) {
    var self = this;
    return new Promise(function (ok, gagal) {
      if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
      self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
    });
  },
  _kirimAntre: function () {
    var q = this.antre; this.antre = null;
    while (q && q.length) {
      var paket = q.splice(0, 10);
      if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; }
      (function (paket) {
        API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) })
          .then(function (hasil) {
            paket.forEach(function (j, i) {
              var r = hasil[i] || {};
              if (r.tokenBaru) { API.token = r.tokenBaru; Sesi.simpanToken(r.tokenBaru); }
              if (r.ok) j.ok(r.data);
              else { if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message); j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message)); }
            });
          }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
      })(paket);
    }
  },
  setelahTulis: function (minta, hasil, latar) {                    // latar: tulis dari antrean/sinkron → cukup segarkan di belakang (SWR)
    this.epoch++; var c = this.c, self = this;
    Object.keys(c).forEach(function (k) { c[k].basi = true; if (!latar) c[k].tulis = true; });
    (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; });
    this.simpanSesi();
  },
  hapusSemua: function () { this.c = {}; this.inflight = {}; this.epoch++; try { sessionStorage.removeItem('swr_' + Sesi.uid()); } catch (e) { } },
  prefetch: function (daftar, segera) {
    var self = this, f = function () { daftar.forEach(function (x) { var k = self.kunci(x[0], x[1]); if ((!self.c[k] || self.c[k].tulis) && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true); }); };
    if (segera) f(); else if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900);
  },
  simpanSesi: debounce(function () { try { var o = {}; Object.keys(Data.c).sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 30).forEach(function (k) { o[k] = Data.c[k]; }); sessionStorage.setItem('swr_' + Sesi.uid(), JSON.stringify(o)); } catch (e) { } }, 1200),
  pulihkanSesi: function () { try { var o = JSON.parse(sessionStorage.getItem('swr_' + Sesi.uid()) || '{}'); Object.keys(o).forEach(function (k) { o[k].basi = true; delete o[k].tulis; Data.c[k] = o[k]; }); } catch (e) { } }   // F5: tampil seketika, disegarkan di latar
};
function Q(a, p, o) { return Data.ambil(a, p, o); }       // baca
function T(a, p, o) {                                       // tulis: data halaman aktif ikut dibaca di eksekusi yang sama (1 panggilan)
  o = o || {};
  if (o.sesudah === undefined && !BACA[a] && Router.kini) { var d = Halaman[Router.kini.id]; if (d && d.muat && !d.publik) o.sesudah = d.muat(Router.kini.q || {}).slice(0, 6); }
  return API.panggil(a, p, o);
}

/* ---------------- sesi ---------------- */
var Sesi = {
  me: null, boot: null,
  uid: function () { return this.me ? this.me.id : 'anon'; },
  muat: function () { var s = bacaLokal('tk_sesi', null); if (s && s.token && s.x > Date.now()) { API.token = s.token; this.me = s.me; return true; } return false; },
  simpan: function (token, me) { API.token = token; this.me = me; simpanLokal('tk_sesi', { token: token, me: me, x: Date.now() + 12 * 36e5 }); },
  simpanToken: function (t) { var s = bacaLokal('tk_sesi', null); if (s) { s.token = t; s.x = Date.now() + 12 * 36e5; simpanLokal('tk_sesi', s); } },
  terapkanBoot: function (b) { this.boot = b; this.me = Object.assign({}, this.me || {}, b.me); simpanSesiS('boot_' + this.uid(), b); Perangkat.dariServer(b.struk && b.struk.printer); },
  bootTersimpan: function () { return bacaSesiS('boot_' + this.uid(), null); },
  muatBoot: function () { return API.panggil('auth.boot', {}).then(function (b) { Sesi.terapkanBoot(b); return b; }); },
  hapus: function () { try { localStorage.removeItem('tk_sesi'); sessionStorage.removeItem('boot_' + this.uid()); } catch (e) { } Data.hapusSemua(); API.token = ''; this.me = null; this.boot = null; HST = {}; },
  berakhir: function (pesan) { if (!this.me) return; this.hapus(); Toast.tampil(pesan || 'Sesi berakhir. Silakan masuk kembali.', 'galat'); location.hash = '#/staf'; },
  peran: function () { return this.me ? this.me.peran : ''; },
  boleh: function (peran) { return !peran || peran.indexOf(this.peran()) >= 0; }
};
var HST = {};                                                       // state filter/tab per halaman

/* ---------------- preferensi perangkat (printer) ---------------- */
var Perangkat = {
  cfg: bacaLokal('tk_perangkat', null),
  dariServer: function (s) { if (!this.cfg && s) { this.cfg = Object.assign({ kertas: '80', metode: 'dialog', rangkap: 1, hemat: false, potong: true, logo: true, qr: true }, s); } },
  ambil: function () { return Object.assign({ kertas: '80', metode: 'dialog', rangkap: 1, hemat: false, potong: true, logo: true, qr: true }, this.cfg || {}); },
  simpan: function (c) { this.cfg = Object.assign(this.ambil(), c); simpanLokal('tk_perangkat', this.cfg); }
};

/* ---------------- toast & lembar & dialog ---------------- */
var Toast = {
  tampil: function (pesan, jenis) {
    var w = document.getElementById('toast-wadah'); if (!w) return;
    while (w.children.length >= 2) w.removeChild(w.firstChild);       // maksimal 2 toast sekaligus
    var t = document.createElement('div'); t.className = 'toast ' + (jenis || 'ok'); t.setAttribute('role', 'status');
    t.innerHTML = ikon(jenis === 'galat' ? 'awas' : jenis === 'info' ? 'info' : 'cekBulat', 'ik-s') + '<span>' + h(pesan) + '</span>';
    w.appendChild(t); setTimeout(function () { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(function () { t.remove(); }, 320); }, jenis === 'galat' ? 4200 : 2400);
  }
};
function galatKeToast(e) { Toast.tampil(e && e.message ? e.message : 'Terjadi kesalahan.', 'galat'); }

var Lembar = {
  tumpuk: [],
  buka: function (o) {
    var t = document.createElement('div'); t.className = 'tirai';
    t.innerHTML = '<div class="lembar ' + (o.lebar ? 'lebar' : '') + '" role="dialog" aria-modal="true" aria-label="' + h(o.judul || '') + '"><div class="pegangan"></div>' +
      '<div class="lembar-kepala">' + (o.kembali ? '<button class="tbl-ikon polos" data-tutup aria-label="Kembali">' + ikon('kembali') + '</button>' : '') + '<h3>' + h(o.judul || '') + '</h3>' + (o.kepalaKanan || '') + '<button class="tbl-ikon polos" data-tutup aria-label="Tutup">' + ikon('tutup') + '</button></div>' +
      '<div class="lembar-isi">' + (o.isi || '') + '</div>' + (o.kaki ? '<div class="lembar-kaki">' + o.kaki + '</div>' : '') + '</div>';
    document.body.appendChild(t); document.body.style.overflow = 'hidden';
    var api = { el: t.querySelector('.lembar'), tirai: t, tutup: function (nilai) { if (!t.parentNode) return; t.remove(); Lembar.tumpuk.pop(); if (!Lembar.tumpuk.length) document.body.style.overflow = ''; document.removeEventListener('keydown', esc); if (o.onTutup) o.onTutup(nilai); } };
    var esc = function (e) { if (e.key === 'Escape' && Lembar.tumpuk[Lembar.tumpuk.length - 1] === api) api.tutup(); };
    document.addEventListener('keydown', esc);
    t.addEventListener('click', function (e) { if (e.target === t || e.target.closest('[data-tutup]')) api.tutup(); });
    this.tumpuk.push(api);
    if (o.onBuka) o.onBuka(api.el, api);
    var f = api.el.querySelector('[autofocus]'); if (f) setTimeout(function () { f.focus(); }, 60);
    return api;
  },
  tutupSemua: function () { while (this.tumpuk.length) this.tumpuk[this.tumpuk.length - 1].tutup(); }
};
function konfirmasi(judul, pesan, opsi) {
  opsi = opsi || {};
  return new Promise(function (ok) {
    var l = Lembar.buka({ judul: judul, isi: '<p class="b-lg redup-3">' + pesan + '</p>' + (opsi.input ? '<div class="medan"><label>' + h(opsi.input) + '</label><div class="masukan area"><textarea id="kf-input" rows="3" autofocus></textarea></div></div>' : ''),
      kaki: '<button class="tbl tbl-garis" data-tutup>Batal</button><button class="tbl ' + (opsi.bahaya ? 'tbl-bahaya-penuh' : 'tbl-primer') + '" data-ya>' + h(opsi.ya || 'Ya, lanjutkan') + '</button>',
      onTutup: function (v) { ok(v === undefined ? false : v); },
      onBuka: function (el, api) { el.querySelector('[data-ya]').onclick = function () { var v = opsi.input ? el.querySelector('#kf-input').value.trim() : true; if (opsi.input && !v) { Toast.tampil('Isian wajib diisi.', 'galat'); return; } api.tutup(v); }; } });
  });
}
function mintaPIN(alasan) {
  return new Promise(function (ok) {
    Lembar.buka({ judul: 'Otorisasi Owner', isi: '<div class="kartu rapat" style="background:var(--waspada-bg);border-color:#F5D58A"><p style="color:var(--waspada)">' + h(alasan) + '</p></div>' +
      '<div class="medan"><label for="pin-o">PIN Owner</label><div class="masukan">' + ikon('kunci') + '<input id="pin-o" type="password" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="4–6 digit" autofocus></div><span class="bantuan">Minta Owner mengetik PIN di perangkat ini.</span></div>',
      kaki: '<button class="tbl tbl-garis" data-tutup>Batal</button><button class="tbl tbl-primer" data-ok>' + ikon('perisai', 'ik-s') + 'Setujui</button>',
      onTutup: function (v) { ok(v || null); },
      onBuka: function (el, api) { var f = function () { var v = el.querySelector('#pin-o').value.trim(); if (!/^\d{4,6}$/.test(v)) { Toast.tampil('PIN 4–6 digit.', 'galat'); return; } api.tutup(v); }; el.querySelector('[data-ok]').onclick = f; el.querySelector('#pin-o').onkeydown = function (e) { if (e.key === 'Enter') f(); }; } });
  });
}
/* Tombol sibuk: cegah klik ganda selama permintaan berjalan */
function sibuk(btn, janji) {
  if (!btn) return janji; if (btn.classList.contains('memuat-tbl')) return Promise.reject(new ApiError('SIBUK', 'Masih diproses…'));
  btn.classList.add('memuat-tbl'); btn.disabled = true;
  return janji.then(function (r) { btn.classList.remove('memuat-tbl'); btn.disabled = false; return r; }, function (e) { btn.classList.remove('memuat-tbl'); btn.disabled = false; throw e; });
}
/* Tampilkan galat field dari server di form */
function tandaiGalat(form, e) {
  $$('.salah', form).forEach(function (x) { x.remove(); }); $$('.masukan.galat', form).forEach(function (x) { x.classList.remove('galat'); });
  if (e && e.fields) Object.keys(e.fields).forEach(function (k) { var i = form.querySelector('[name="' + k + '"]'); if (!i) return; var m = i.closest('.masukan'); if (m) m.classList.add('galat'); var s = document.createElement('span'); s.className = 'salah'; s.textContent = e.fields[k]; (i.closest('.medan') || m || i).appendChild(s); });
  galatKeToast(e);
}
function bacaForm(form) { var o = {}; $$('[name]', form).forEach(function (i) { if (i.type === 'checkbox') o[i.name] = i.checked; else if (i.type === 'radio') { if (i.checked) o[i.name] = i.value; } else o[i.name] = i.value; }); return o; }
/* Kompres foto di peramban sebelum unggah (payload POST terbatas) */
function kompresGambar(file, maks, mutu) {
  maks = maks || 900; mutu = mutu || .82;
  return new Promise(function (ok, gagal) {
    if (!file || !/^image\/(png|jpe?g|webp)$/.test(file.type)) return gagal(new ApiError('VALIDATION', 'Pilih gambar PNG, JPG, atau WEBP.'));
    if (file.size > 12 * 1024 * 1024) return gagal(new ApiError('VALIDATION', 'Gambar terlalu besar (maks. 12 MB sebelum kompres).'));
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var s = Math.min(1, maks / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        var png = file.type === 'image/png' && c.width <= 600, d = c.toDataURL(png ? 'image/png' : 'image/jpeg', mutu);
        if (d.length > 1.9 * 1024 * 1024 * 1.37) return gagal(new ApiError('VALIDATION', 'Gambar masih terlalu besar setelah dikompres.'));
        ok(d);
      };
      img.onerror = function () { gagal(new ApiError('VALIDATION', 'Gambar tidak dapat dibaca.')); };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
function pilihBerkas(accept) { return new Promise(function (ok) { var i = document.createElement('input'); i.type = 'file'; i.accept = accept || 'image/*'; i.onchange = function () { ok(i.files[0] || null); }; i.click(); }); }
function unduhBlob(blob, nama) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }

/* ---------------- router instan ---------------- */
var Halaman = {};
var Router = {
  seq: 0, saatIni: null, kini: null,
  daftar: function (id, def) { Halaman[id] = def; },
  parse: function () {
    var raw = location.hash.replace(/^#\/?/, ''), q = {}, i = raw.indexOf('?');
    if (i >= 0) { raw.slice(i + 1).split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); }); raw = raw.slice(0, i); }
    var bag = raw.split('/'); return { id: bag[0] || '', param: bag.slice(1).map(decodeURIComponent).join('/'), q: q };
  },
  ke: function (hash) { if (location.hash === hash) this.tampilkan(); else location.hash = hash; },
  tampilkan: function (opsi) {
    opsi = opsi || {};
    var r = this.parse(), def = Halaman[r.id];
    if (!def) { location.replace('#/' + App.halamanAwal()); return; }
    if (!def.publik && !Sesi.me) { location.replace('#/staf'); return; }
    if (def.peran && !Sesi.boleh(def.peran)) { Toast.tampil('Menu ini tidak tersedia untuk peran Anda.', 'galat'); location.replace('#/' + App.halamanAwal()); return; }
    var my = ++this.seq, self = this;
    if (!opsi.diam && window.Keranjang) Keranjang.dengar(null);      // pendengar keranjang milik halaman lama dilepas
    this.kini = r;
    App.pasangLayout(def, r);
    var wadah = document.getElementById(def.layout === 'polos' ? 'app' : 'isi');
    if (!wadah) return;
    var gulir = opsi.diam ? window.scrollY : 0;
    var el = document.createElement('div'); el.className = opsi.diam ? '' : 'hal-masuk';
    var nanti = [];
    var ctx = {
      el: el, q: r.q, param: r.param, id: r.id,
      basi: function () { return my !== self.seq; },
      on: function (ev, sel, fn) { el.addEventListener(ev, function (e) { var t = e.target.closest(sel); if (t && el.contains(t)) fn(e, t); }); },
      nanti: function (fn) { nanti.push(fn); },
      muatUlang: function () { self.tampilkan({ diam: true }); }
    };
    var tKerangka = opsi.diam ? null : setTimeout(function () { if (my === self.seq && !el.parentNode) { wadah.innerHTML = kerangka(def.kerangka); } }, 90);
    Promise.resolve().then(function () { return def.render(ctx); }).then(function () {
      clearTimeout(tKerangka); if (my !== self.seq) return;
      wadah.innerHTML = ''; wadah.appendChild(el);
      document.title = (typeof def.judul === 'function' ? def.judul(r) : def.judul || 'TaniKasir') + ' · ' + ((Sesi.boot && Sesi.boot.toko.app_nama) || 'TaniKasir');
      if (opsi.diam) window.scrollTo(0, gulir); else if (!opsi.tetapGulir) window.scrollTo(0, 0);
      nanti.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
    }).catch(function (e) {
      clearTimeout(tKerangka); if (my !== self.seq) return;
      console.error(e);
      wadah.innerHTML = '<div class="isi-hal"><div class="kosong" style="padding-top:80px">' + ikon('wifiMati') + '<b>Gagal memuat halaman</b><span>' + h(e.message || e) + '</span><button class="tbl tbl-primer" onclick="Router.tampilkan()">' + ikon('segarkan', 'ik-s') + 'Coba lagi</button></div></div>';
    });
  },
  segarkanDiam: debounce(function () { Router.tampilkan({ diam: true }); }, 120)
};
function kerangka(jenis) {
  var k = function (w, hgt, r) { return '<div class="kerangka" style="width:' + w + ';height:' + hgt + 'px;border-radius:' + (r || 12) + 'px"></div>'; };
  if (jenis === 'polos') return '';
  var kartu = ''; for (var i = 0; i < 6; i++) kartu += '<div class="kartu" style="display:grid;gap:10px">' + k('100%', 120, 16) + k('80%', 16) + k('50%', 14) + '</div>';
  return '<div class="isi-hal" style="padding-top:24px;display:grid;gap:16px">' + k('40%', 34) + k('100%', 56, 16) + '<div class="grid-produk">' + kartu + '</div></div>';
}
window.addEventListener('hashchange', function () { Lembar.tutupSemua(); Router.tampilkan(); });

/* ---------------- prefetch niat (kursor/jari mendekati menu) ---------------- */
(function () {
  var niat = {};
  ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a || !Sesi.me) return;
      var id = a.getAttribute('href').slice(2).split(/[?\/]/)[0], d = Halaman[id];
      if (!d || !d.muat || Date.now() - (niat[id] || 0) < 30000) return;
      if (d.peran && !Sesi.boleh(d.peran)) return;
      niat[id] = Date.now(); Data.prefetch(d.muat({}), true);
    }, { passive: true });
  });
})();
