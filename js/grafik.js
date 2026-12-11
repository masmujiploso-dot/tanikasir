/* grafik.js — Grafik SVG buatan sendiri (tanpa pustaka): garis+area, batang berkelompok, donat.
 * Seri utama hijau tua, pembanding hijau limau (PRD §7.6). Palet 5 metode bayar sudah divalidasi
 * (CVD ΔE ≥ 15, lightness band lulus); label & tabel selalu menyertai warna. Hover = tooltip. */
var Grafik = (function () {
  'use strict';
  var WARNA = { utama: '#1F4D3F', banding: '#7AC31F', grid: '#E5E8E6' };
  var METODE = { tunai: '#1E8060', qris: '#76AE1E', ewallet: '#4A7FC1', transfer: '#D0861F', piutang: '#A45C9C' };
  var uid = 0;
  function singkat(n) { n = Number(n) || 0; var a = Math.abs(n); return a >= 1e9 ? (n / 1e9).toFixed(1).replace('.0', '') + 'M' : a >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + 'jt' : a >= 1e3 ? Math.round(n / 1e3) + 'rb' : String(Math.round(n)); }
  function skalaAtas(m) { if (m <= 0) return 1; var p = Math.pow(10, Math.floor(Math.log10(m))), x = m / p; return (x <= 1 ? 1 : x <= 2 ? 2 : x <= 2.5 ? 2.5 : x <= 5 ? 5 : 10) * p; }
  function labelX(lbl, bulanan) { var d = keTgl(bulanan ? lbl + '-01' : lbl); if (!d) return lbl; return bulanan ? BULAN[d.getMonth()] + ' ' + String(d.getFullYear()).slice(2) : HARI[d.getDay()]; }
  function labelPanjang(lbl, bulanan) { var d = keTgl(bulanan ? lbl + '-01' : lbl); if (!d) return lbl; return bulanan ? BULAN_P[d.getMonth()] + ' ' + d.getFullYear() : HARI[d.getDay()] + ', ' + tglID(lbl); }
  function tooltip(wadah) { var t = wadah.querySelector('.tt-grafik'); if (!t) { t = document.createElement('div'); t.className = 'tt-grafik'; t.setAttribute('role', 'status'); wadah.style.position = 'relative'; wadah.appendChild(t); } return t; }
  function posisiTT(t, wadah, x, y) { var w = wadah.clientWidth, tw = t.offsetWidth; t.style.left = Math.max(0, Math.min(w - tw, x - tw / 2)) + 'px'; t.style.top = Math.max(0, y - t.offsetHeight - 12) + 'px'; }

  /* Garis + area (tren omzet) */
  function garis(wadah, data, opsi) {
    opsi = opsi || {}; var id = 'g' + (++uid), W = 460, H = 270, pl = 8, pr = 14, pt = 18, pb = 30;
    var n = data.length, maks = skalaAtas(Math.max.apply(null, data.map(function (d) { return d.nilai; }).concat([1])));
    var x = function (i) { return pl + (n <= 1 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (n - 1)); }, y = function (v) { return pt + (H - pt - pb) * (1 - v / maks); };
    var titik = data.map(function (d, i) { return [x(i), y(d.nilai)]; });
    var jalur = titik.map(function (p, i) { if (!i) return 'M' + p[0] + ' ' + p[1]; var q = titik[i - 1], cx = (q[0] + p[0]) / 2; return 'C' + cx + ' ' + q[1] + ' ' + cx + ' ' + p[1] + ' ' + p[0] + ' ' + p[1]; }).join(' ');
    var area = jalur + ' L' + x(n - 1) + ' ' + (H - pb) + ' L' + x(0) + ' ' + (H - pb) + 'Z';
    var grid = [0.25, 0.5, 0.75].map(function (f) { var yy = pt + (H - pt - pb) * f; return '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + yy + '" y2="' + yy + '" stroke="' + WARNA.grid + '" stroke-dasharray="4 5"/>'; }).join('');
    var lompat = Math.ceil(n / 8);
    var lbl = data.map(function (d, i) { if (i % lompat && i !== n - 1) return ''; return '<text x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="middle"' + (i === n - 1 ? ' style="font-weight:700;fill:#1A1A1A"' : '') + '>' + h(labelX(d.label, opsi.bulanan)) + '</text>'; }).join('');
    var dot = titik.map(function (p, i) { var akhir = i === n - 1; return (n <= 14 || akhir) ? '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (akhir ? 6.5 : 5) + '" fill="' + (akhir ? '#A8F551' : '#fff') + '" stroke="' + WARNA.utama + '" stroke-width="2.2"/>' : ''; }).join('');
    wadah.innerHTML = '<svg class="grafik" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + h(opsi.label || 'Grafik tren') + '"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + WARNA.utama + '" stop-opacity=".22"/><stop offset="1" stop-color="' + WARNA.utama + '" stop-opacity="0"/></linearGradient></defs>' +
      grid + '<path d="' + area + '" fill="url(#' + id + ')"/><path d="' + jalur + '" fill="none" stroke="' + WARNA.utama + '" stroke-width="2.4" stroke-linecap="round"/>' +
      '<line class="kurs" x1="0" x2="0" y1="' + pt + '" y2="' + (H - pb) + '" stroke="#7A7F7C" stroke-dasharray="3 3" opacity="0"/>' + dot + lbl +
      '<rect class="area-hover" x="0" y="0" width="' + W + '" height="' + H + '" fill="transparent"/></svg>';
    var svg = wadah.querySelector('svg'), kurs = svg.querySelector('.kurs'), tt = tooltip(wadah);
    var gerak = function (e) {
      var r = svg.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W, i = Math.max(0, Math.min(n - 1, Math.round((px - pl) / ((W - pl - pr) / Math.max(1, n - 1)))));
      kurs.setAttribute('x1', x(i)); kurs.setAttribute('x2', x(i)); kurs.setAttribute('opacity', '1');
      tt.innerHTML = '<small>' + h(labelPanjang(data[i].label, opsi.bulanan)) + '</small><b>' + rp(data[i].nilai) + '</b>'; tt.style.opacity = 1;
      posisiTT(tt, wadah, x(i) / W * r.width, y(data[i].nilai) / H * r.height);
    };
    svg.addEventListener('pointermove', gerak); svg.addEventListener('pointerdown', gerak);
    svg.addEventListener('pointerleave', function () { kurs.setAttribute('opacity', '0'); tt.style.opacity = 0; });
  }

  /* Batang berkelompok 2 seri (tren piutang baru vs dibayar) */
  function batang(wadah, data, seri, opsi) {
    opsi = opsi || {}; var W = 460, H = 240, pl = 6, pr = 6, pt = 14, pb = 28, n = data.length || 1;
    var maks = skalaAtas(Math.max.apply(null, data.map(function (d) { return Math.max(d[seri[0].k], d[seri[1].k]); }).concat([1])));
    var lebarKel = (W - pl - pr) / n, bw = Math.max(3, Math.min(16, lebarKel / 2 - 3));
    var y = function (v) { return pt + (H - pt - pb) * (1 - v / maks); };
    var bar = function (x0, v, warna) { if (!v) return ''; var yy = y(v), hh = H - pb - yy, r = Math.min(4, bw / 2, hh); return '<path d="M' + x0 + ' ' + (H - pb) + 'V' + (yy + r) + 'Q' + x0 + ' ' + yy + ' ' + (x0 + r) + ' ' + yy + 'H' + (x0 + bw - r) + 'Q' + (x0 + bw) + ' ' + yy + ' ' + (x0 + bw) + ' ' + (yy + r) + 'V' + (H - pb) + 'Z" fill="' + warna + '"/>'; };
    var lompat = Math.ceil(n / 8), isi = '';
    data.forEach(function (d, i) {
      var cx = pl + lebarKel * i + lebarKel / 2;
      isi += bar(cx - bw - 1, d[seri[0].k], seri[0].warna) + bar(cx + 1, d[seri[1].k], seri[1].warna);
      if (!(i % lompat) || i === n - 1) isi += '<text x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle">' + h(labelX(d.label, opsi.bulanan)) + '</text>';
      isi += '<rect data-i="' + i + '" x="' + (pl + lebarKel * i) + '" y="0" width="' + lebarKel + '" height="' + H + '" fill="transparent"/>';
    });
    wadah.innerHTML = '<svg class="grafik" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + h(opsi.label || 'Grafik batang') + '"><line x1="0" x2="' + W + '" y1="' + (H - pb) + '" y2="' + (H - pb) + '" stroke="' + WARNA.grid + '"/>' + isi + '</svg>';
    var svg = wadah.querySelector('svg'), tt = tooltip(wadah);
    svg.addEventListener('pointermove', function (e) {
      var t = e.target.getAttribute && e.target.getAttribute('data-i'); if (t === null || t === undefined) return;
      var d = data[+t], r = svg.getBoundingClientRect();
      tt.innerHTML = '<small>' + h(labelPanjang(d.label, opsi.bulanan)) + '</small>' + seri.map(function (s) { return '<div><i style="background:' + s.warna + '"></i>' + h(s.label) + ': <b>' + rp(d[s.k]) + '</b></div>'; }).join(''); tt.style.opacity = 1;
      posisiTT(tt, wadah, (pl + lebarKel * (+t + .5)) / W * r.width, y(Math.max(d[seri[0].k], d[seri[1].k])) / H * r.height);
    });
    svg.addEventListener('pointerleave', function () { tt.style.opacity = 0; });
  }

  /* Donat (distribusi metode bayar) */
  function donat(wadah, seg, tengah) {
    var total = seg.reduce(function (a, s) { return a + s.nilai; }, 0), R = 80, r = 56, cx = 100, cy = 100, sudut = -Math.PI / 2, isi = '';
    var busur = function (a0, a1) { var gap = seg.filter(function (s) { return s.nilai > 0; }).length > 1 ? 0.025 : 0; a0 += gap / 2; a1 -= gap / 2; if (a1 <= a0) return ''; var b = a1 - a0 > Math.PI ? 1 : 0, p = function (rad, a) { return (cx + rad * Math.cos(a)) + ' ' + (cy + rad * Math.sin(a)); };
      return 'M' + p(R, a0) + ' A' + R + ' ' + R + ' 0 ' + b + ' 1 ' + p(R, a1) + ' L' + p(r, a1) + ' A' + r + ' ' + r + ' 0 ' + b + ' 0 ' + p(r, a0) + 'Z'; };
    seg.forEach(function (s, i) { if (!s.nilai) return; var a1 = sudut + (s.nilai / (total || 1)) * Math.PI * 2; if (s.nilai === total) a1 = sudut + Math.PI * 2 - 0.0001; isi += '<path data-i="' + i + '" d="' + busur(sudut, a1) + '" fill="' + s.warna + '"/>'; sudut = a1; });
    if (!total) isi = '<circle cx="100" cy="100" r="68" fill="none" stroke="' + WARNA.grid + '" stroke-width="24"/>';
    wadah.innerHTML = '<svg class="grafik" viewBox="0 0 200 200" style="max-width:210px;margin:0 auto" role="img" aria-label="Distribusi metode pembayaran">' + isi +
      '<text x="100" y="98" text-anchor="middle" style="font:700 26px var(--f-judul);fill:#1A1A1A">' + h(tengah[0]) + '</text><text x="100" y="120" text-anchor="middle" style="font-size:13px">' + h(tengah[1]) + '</text></svg>';
    var svg = wadah.querySelector('svg'), tt = tooltip(wadah);
    svg.addEventListener('pointermove', function (e) { var t = e.target.getAttribute && e.target.getAttribute('data-i'); if (t === null || t === undefined) { tt.style.opacity = 0; return; } var s = seg[+t], rr = wadah.getBoundingClientRect();
      tt.innerHTML = '<div><i style="background:' + s.warna + '"></i>' + h(s.label) + '</div><b>' + angkaID(s.nilai) + ' trx · ' + Math.round(s.nilai / (total || 1) * 100) + '%</b>' + (s.rp ? '<small>' + rp(s.rp) + '</small>' : ''); tt.style.opacity = 1; posisiTT(tt, wadah, e.clientX - rr.left, e.clientY - rr.top); });
    svg.addEventListener('pointerleave', function () { tt.style.opacity = 0; });
  }
  return { garis: garis, batang: batang, donat: donat, WARNA: WARNA, METODE: METODE, singkat: singkat };
})();
