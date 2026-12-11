/* gambar.js — Ilustrasi SVG buatan sendiri (pengganti foto bila produk belum punya foto Drive).
 * Karung untuk pupuk/pakan, botol untuk pestisida, kantong benih, alat & selang. Tanpa aset luar. */
var Gambar = (function () {
  'use strict';
  var cache = {};
  var PALET = [['#1F4D3F', '#7AC31F'], ['#2563EB', '#93C5FD'], ['#C2410C', '#FDBA74'], ['#7C3AED', '#C4B5FD'], ['#0F766E', '#5EEAD4'], ['#B91C1C', '#FCA5A5'], ['#A16207', '#FDE047']];
  function hash(s) { var h = 0; s = String(s || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function esc(s) { return String(s || '').replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function kata(nama) { var w = String(nama || '').replace(/^(pupuk|benih|insektisida|fungisida|herbisida|pestisida|pakan)\s+/i, '').split(/\s+/); return (w[0] || '').slice(0, 9).toUpperCase(); }
  function uri(svg) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }
  function daun(x, y, s, w) { return '<path transform="translate(' + x + ' ' + y + ') scale(' + s + ')" d="M0 10C0 3 6-2 14-2c0 8-5 14-12 14C1 12 0 11 0 10Z" fill="' + w + '"/><path transform="translate(' + x + ' ' + y + ') scale(' + s + ')" d="M2 10C5 7 8 4 12 1" stroke="#fff" stroke-width="1.2" fill="none"/>'; }

  function karung(nama, p) {
    var t = kata(nama);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160"><ellipse cx="100" cy="148" rx="54" ry="7" fill="#000" opacity=".08"/>' +
      '<path d="M58 30c10-6 74-6 84 0l6 108c-16 8-80 8-96 0z" fill="#FBFBF7" stroke="#E2E4DF" stroke-width="2"/>' +
      '<path d="M58 30c12 5 72 5 84 0" stroke="#D9DBD5" stroke-width="2" fill="none"/><path d="M62 24h76l-4 8H66z" fill="#ECEEE8"/>' +
      '<rect x="66" y="58" width="68" height="40" rx="6" fill="' + p[0] + '"/>' + daun(74, 66, .9, p[1]) +
      '<text x="100" y="86" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="11" font-weight="700" fill="#fff">' + esc(t) + '</text>' +
      '<rect x="72" y="106" width="56" height="5" rx="2.5" fill="' + p[1] + '"/><rect x="80" y="116" width="40" height="4" rx="2" fill="#D9DBD5"/></svg>';
  }
  function botol(nama, p) {
    var t = kata(nama);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160"><ellipse cx="100" cy="150" rx="36" ry="6" fill="#000" opacity=".08"/>' +
      '<rect x="86" y="14" width="28" height="18" rx="4" fill="' + p[1] + '"/><rect x="84" y="28" width="32" height="8" rx="3" fill="' + p[0] + '"/>' +
      '<path d="M84 36h32c0 8 18 14 18 30v74c0 6-4 9-10 9H76c-6 0-10-3-10-9V66c0-16 18-22 18-30z" fill="#FFFFFF" stroke="#E2E4DF" stroke-width="2"/>' +
      '<rect x="72" y="74" width="56" height="48" rx="6" fill="' + p[0] + '"/>' + daun(80, 80, .7, p[1]) +
      '<text x="100" y="106" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="10" font-weight="700" fill="#fff">' + esc(t) + '</text><rect x="80" y="112" width="40" height="4" rx="2" fill="' + p[1] + '"/></svg>';
  }
  function kantong(nama, p) {
    var t = kata(nama);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160"><ellipse cx="100" cy="148" rx="46" ry="6" fill="#000" opacity=".08"/>' +
      '<path d="M62 22h76l4 118c-20 7-64 7-84 0z" fill="' + p[0] + '"/><path d="M62 22h76v10H62z" fill="#000" opacity=".12"/>' +
      '<rect x="74" y="44" width="52" height="36" rx="18" fill="#FFF8E7"/>' +
      [[88, 56], [98, 62], [108, 54], [94, 70], [112, 68], [84, 66], [104, 72]].map(function (d) { return '<ellipse cx="' + d[0] + '" cy="' + d[1] + '" rx="3.5" ry="2.4" fill="#D4A54A"/>'; }).join('') +
      daun(80, 90, .9, p[1]) + '<text x="100" y="118" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="11" font-weight="700" fill="#fff">' + esc(t) + '</text>' +
      '<rect x="78" y="124" width="44" height="4" rx="2" fill="' + p[1] + '"/></svg>';
  }
  function alat(nama, p) {
    if (/cangkul|sekop|parang|arit/i.test(nama)) return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160"><ellipse cx="100" cy="150" rx="50" ry="5" fill="#000" opacity=".08"/><rect x="96" y="18" width="9" height="104" rx="4" fill="#B98B57" transform="rotate(-18 100 70)"/><path d="M70 110h62l-6 30H76z" fill="#9AA3A0" stroke="#7D8683" stroke-width="2" transform="rotate(-18 100 125)"/><rect x="86" y="104" width="30" height="10" rx="3" fill="' + p[0] + '" transform="rotate(-18 100 110)"/></svg>';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160"><ellipse cx="100" cy="150" rx="46" ry="6" fill="#000" opacity=".08"/><rect x="70" y="40" width="60" height="100" rx="16" fill="' + p[0] + '"/><rect x="78" y="30" width="44" height="14" rx="6" fill="#2E3131"/><rect x="80" y="62" width="40" height="30" rx="6" fill="#fff" opacity=".92"/><text x="100" y="82" text-anchor="middle" font-family="Arial" font-size="10" font-weight="700" fill="' + p[0] + '">' + esc(kata(nama)) + '</text><path d="M130 60c22 0 30 10 36-14" stroke="#2E3131" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M160 40l14-18" stroke="#9AA3A0" stroke-width="5" stroke-linecap="round"/><rect x="74" y="104" width="52" height="6" rx="3" fill="' + p[1] + '"/></svg>';
  }
  function selang(nama, p) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160"><ellipse cx="100" cy="146" rx="62" ry="7" fill="#000" opacity=".08"/>' +
      [52, 44, 36, 28].map(function (r, i) { return '<ellipse cx="100" cy="88" rx="' + (r + 18) + '" ry="' + r + '" fill="none" stroke="' + (i % 2 ? '#2E3131' : '#3B4140') + '" stroke-width="9"/>'; }).join('') +
      '<rect x="146" y="80" width="26" height="14" rx="4" fill="' + p[1] + '"/><rect x="168" y="83" width="10" height="8" rx="2" fill="' + p[0] + '"/></svg>';
  }
  function kotak(nama, p) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160"><ellipse cx="100" cy="148" rx="54" ry="6" fill="#000" opacity=".08"/><path d="M50 52l50-20 50 20v78l-50 16-50-16z" fill="#E9D9B8"/><path d="M50 52l50 16 50-16M100 68v78" stroke="#CDB98F" stroke-width="2" fill="none"/><rect x="62" y="78" width="30" height="20" rx="3" fill="' + p[0] + '"/>' + daun(66, 82, .6, p[1]) + '</svg>';
  }
  function pilihBentuk(kategori, nama) {
    var k = (String(kategori) + ' ' + String(nama)).toLowerCase();
    if (/benih|bibit/.test(k)) return kantong;
    if (/pestisida|herbisida|fungisida|insektisida|cair|botol|liter|ml/.test(k)) return botol;
    if (/selang|irigasi|pipa/.test(k)) return selang;
    if (/alat|sprayer|cangkul|sekop|unit/.test(k)) return alat;
    if (/pupuk|pakan|karung|urea|npk|organik/.test(k)) return karung;
    return kotak;
  }
  function ilustrasi(kategori, nama) {
    var key = kategori + '|' + nama; if (cache[key]) return cache[key];
    var p = PALET[hash(nama) % PALET.length]; if (/pupuk|benih/i.test(kategori) && hash(nama) % 3 === 0) p = PALET[0];
    return (cache[key] = uri(pilihBentuk(kategori, nama)(nama, p)));
  }
  /* <img> produk: foto Drive bila ada, ilustrasi bila tidak / gagal dimuat */
  function produk(p, alt) {
    var il = ilustrasi(p.kategori, p.nama);
    if (p.foto) return '<img src="' + esc(p.foto) + '" alt="' + esc(alt || p.nama) + '" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.onerror=null;this.className=\'ilus\';this.src=\'' + il + '\'">';
    return '<img class="ilus" src="' + il + '" alt="' + esc(alt || p.nama) + '" decoding="async">';
  }
  function kategori(nama, contoh) {
    if (contoh && contoh.foto) return '<img src="' + esc(contoh.foto) + '" alt="" loading="lazy" referrerpolicy="no-referrer">';
    var k = String(nama).toLowerCase(), p = PALET[0], s;
    if (/benih/.test(k)) s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160"><g transform="translate(-30 4) scale(.8)">' + kantong('Padi', PALET[0]).replace(/<\/?svg[^>]*>/g, '') + '</g><g transform="translate(60 8) scale(.8)">' + kantong('Jagung', PALET[6]).replace(/<\/?svg[^>]*>/g, '') + '</g></svg>';
    else if (/pestisida|herbisida|fungisida|insektisida/.test(k)) s = botol(nama, /herb/.test(k) ? PALET[6] : /fung/.test(k) ? PALET[3] : PALET[0]);
    else if (/pakan/.test(k)) s = karung('Pakan', PALET[2]);
    else if (/pupuk/.test(k)) s = karung('Urea', p);
    else if (/irigasi/.test(k)) s = selang(nama, p);
    else if (/alat/.test(k)) s = alat('Sprayer', p);
    else s = kotak(nama, p);
    return '<img src="' + uri(s) + '" alt="" decoding="async">';
  }
  /* Ilustrasi banner promo & layar sambutan */
  function promo() {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 180" preserveAspectRatio="xMidYMid slice"><rect width="220" height="180" fill="#EEF3EF"/><rect y="132" width="220" height="48" fill="#E3DAC8"/>' +
      '<g transform="translate(40 18) scale(.92)">' + karung('Tani Subur', PALET[0]).replace(/<\/?svg[^>]*>/g, '') + '</g>' +
      '<g transform="translate(-28 64) scale(.62)">' + kantong('Benih', PALET[6]).replace(/<\/?svg[^>]*>/g, '') + '</g>' +
      '<g transform="translate(118 62) scale(.62)">' + botol('Organik', PALET[4]).replace(/<\/?svg[^>]*>/g, '') + '</g>' +
      '<path d="M190 150c-6-22 0-40 12-52M196 150c4-18 14-28 22-30" stroke="#5B8C3A" stroke-width="3" fill="none"/><ellipse cx="204" cy="100" rx="8" ry="4" fill="#7AC31F" transform="rotate(-40 204 100)"/></svg>';
  }
  function hero() {
    var kartu = function (x, y, r, isi, w) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')"><rect x="-4" y="-4" width="' + (w + 8) + '" height="' + (w + 8) + '" rx="22" fill="#fff" opacity=".98"/><rect width="' + w + '" height="' + w + '" rx="18" fill="#F4F5F4"/><g transform="scale(' + (w / 200) + ') translate(0 20)">' + isi.replace(/<\/?svg[^>]*>/g, '') + '</g></g>'; };
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 470" preserveAspectRatio="xMidYMid meet">' +
      '<defs><linearGradient id="gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A5E4E"/><stop offset="1" stop-color="#173D32"/></linearGradient></defs>' +
      '<rect x="110" y="40" width="300" height="400" rx="36" fill="url(#gl)"/>' +
      '<g opacity=".55">' + [0, 1, 2].map(function (i) { return '<rect x="128" y="' + (92 + i * 92) + '" width="264" height="8" rx="4" fill="#0F2E25"/>' + [0, 1, 2, 3, 4, 5].map(function (j) { return '<rect x="' + (138 + j * 42) + '" y="' + (58 + i * 92) + '" width="30" height="34" rx="5" fill="' + ['#E9EFE9', '#CFE3C0', '#F2E6C9', '#DDEBF7'][(i + j) % 4] + '"/>'; }).join(''); }).join('') + '</g>' +
      '<circle cx="260" cy="250" r="54" fill="#E8C7A6"/><path d="M200 225c6-38 34-56 60-56s54 18 60 56c-30-12-90-12-120 0z" fill="#1F4D3F"/><rect x="214" y="214" width="92" height="14" rx="7" fill="#174034"/>' +
      '<circle cx="242" cy="252" r="4" fill="#2B2B2B"/><circle cx="278" cy="252" r="4" fill="#2B2B2B"/><path d="M246 272c8 8 20 8 28 0" stroke="#9C4A3A" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      '<path d="M170 440c0-70 40-120 90-120s90 50 90 120z" fill="#C9D8E6"/><path d="M215 330l45 40 45-40 15 110H200z" fill="#1F4D3F"/><rect x="236" y="380" width="48" height="22" rx="4" fill="#fff" opacity=".9"/>' +
      '<path d="M150 400c20-30 60-36 110-30s90 0 110 30l-10 40H160z" fill="#8B5E3C"/>' +
      '<g transform="translate(176 362)"><ellipse cx="20" cy="22" rx="20" ry="16" fill="#E23B2E"/><ellipse cx="62" cy="18" rx="18" ry="14" fill="#E23B2E"/><path d="M90 30c10-30 40-40 60-30-10 24-36 34-60 30z" fill="#4C9A3F"/><path d="M0 34c-6-26 10-44 34-46-2 22-16 40-34 46z" fill="#5FB04E"/><rect x="110" y="0" width="34" height="40" rx="5" fill="#F2E6C9"/><rect x="40" y="-10" width="34" height="42" rx="5" fill="#7AC31F"/></g>' +
      kartu(16, 66, -10, kantong('Tomat', PALET[5]), 106) + kartu(392, 54, 9, karung('Organik', PALET[0]), 106) + kartu(408, 270, 7, botol('Organik', PALET[4]), 92) +
      '<g transform="translate(46 300)"><circle cx="46" cy="46" r="50" fill="#fff"/><circle cx="46" cy="46" r="40" fill="#F7F3EE"/><ellipse cx="34" cy="40" rx="12" ry="9" fill="#E23B2E"/><ellipse cx="58" cy="48" rx="12" ry="9" fill="#D9342B"/><ellipse cx="44" cy="58" rx="11" ry="8" fill="#E23B2E"/><path d="M28 30l4 6M54 38l3 5" stroke="#3E7B33" stroke-width="3"/></g></svg>';
  }
  return { produk: produk, kategori: kategori, ilustrasi: ilustrasi, promo: promo, hero: hero, uri: uri };
})();
