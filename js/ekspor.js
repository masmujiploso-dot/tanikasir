/* ekspor.js — Unduh tabel laporan sebagai Excel (.xlsx asli) dan PDF, dibuat langsung di peramban
 * tanpa pustaka luar: XLSX = ZIP (stored) + SpreadsheetML; PDF = Helvetica standar, A4 mendatar, berhalaman. */
var Ekspor = (function () {
  'use strict';
  var enc = new TextEncoder();
  var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {                                              // files: [{nama, isi:string}]
    var bagian = [], pusat = [], off = 0;
    var u16 = function (v) { return [v & 255, (v >> 8) & 255]; }, u32 = function (v) { return [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255]; };
    files.forEach(function (f) {
      var nm = enc.encode(f.nama), data = enc.encode(f.isi), c = crc32(data);
      var lok = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(c), u32(data.length), u32(data.length), u16(nm.length), u16(0));
      bagian.push(new Uint8Array(lok), nm, data);
      pusat.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(c), u32(data.length), u32(data.length), u16(nm.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), nm);
      off += lok.length + nm.length + data.length;
    });
    var ukPusat = pusat.reduce(function (a, b) { return a + b.length; }, 0);
    var akhir = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(ukPusat), u32(off), u16(0)));
    return new Blob(bagian.concat(pusat, [akhir]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function x(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function kolomHuruf(i) { var s = ''; i++; while (i) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }

  /* kolom: [{judul, kunci, tipe:'teks'|'angka'|'rp', lebar}] ; baris: array objek */
  function xlsx(nama, judul, kolom, baris, info) {
    var rows = [], r = 1;
    var sel = function (ci, v, gaya, tipe) { var ref = kolomHuruf(ci) + r; if (tipe !== 'teks' && typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '" s="' + (gaya || (tipe === 'rp' ? 3 : 0)) + '"><v>' + v + '</v></c>'; return '<c r="' + ref + '" t="inlineStr" s="' + (gaya || 0) + '"><is><t xml:space="preserve">' + x(v) + '</t></is></c>'; };
    rows.push('<row r="' + r + '">' + sel(0, judul, 1, 'teks') + '</row>'); r++;
    if (info) { rows.push('<row r="' + r + '">' + sel(0, info, 0, 'teks') + '</row>'); r++; }
    r++;
    rows.push('<row r="' + r + '">' + kolom.map(function (k, i) { return sel(i, k.judul, 2, 'teks'); }).join('') + '</row>'); var rKepala = r; r++;
    baris.forEach(function (b) { rows.push('<row r="' + r + '">' + kolom.map(function (k, i) { var v = typeof k.kunci === 'function' ? k.kunci(b) : b[k.kunci]; return sel(i, k.tipe === 'teks' ? v : (typeof v === 'number' ? v : v), 0, k.tipe || 'teks'); }).join('') + '</row>'); r++; });
    var cols = '<cols>' + kolom.map(function (k, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + (k.lebar || 18) + '" customWidth="1"/>'; }).join('') + '</cols>';
    var sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0"><pane ySplit="' + rKepala + '" topLeftCell="A' + (rKepala + 1) + '" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' + cols + '<sheetData>' + rows.join('') + '</sheetData><autoFilter ref="A' + rKepala + ':' + kolomHuruf(kolom.length - 1) + (r - 1) + '"/></worksheet>';
    var gaya = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;Rp&quot; #,##0"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF1F4D3F"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F4D3F"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>';
    var files = [
      { nama: '[Content_Types].xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
      { nama: '_rels/.rels', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { nama: 'xl/workbook.xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + x(String(nama).slice(0, 31).replace(/[\\\/?*\[\]:]/g, ' ')) + '" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">\'' + x(String(nama).slice(0, 31).replace(/[\\\/?*\[\]:']/g, ' ')) + '\'!$A$' + rKepala + ':$' + kolomHuruf(kolom.length - 1) + '$' + (r - 1) + '</definedName></definedNames></workbook>' },
      { nama: 'xl/_rels/workbook.xml.rels', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { nama: 'xl/styles.xml', isi: gaya },
      { nama: 'xl/worksheets/sheet1.xml', isi: sheet }
    ];
    return zip(files);
  }

  /* PDF tabel sederhana (A4 mendatar), font Helvetica bawaan */
  function latin(s) { return String(s === null || s === undefined ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[•·]/g, '-').replace(/[–—]/g, '-').replace(/[^\x20-\x7E]/g, ''); }
  function escPdf(s) { return latin(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); }
  function pdf(judul, info, kolom, baris, total) {
    var W = 842, H = 595, M = 36, fs = 9, lh = 18, lebarTot = kolom.reduce(function (a, k) { return a + (k.lebar || 18); }, 0), skala = (W - M * 2) / lebarTot;
    var lbr = kolom.map(function (k) { return (k.lebar || 18) * skala; }), maksBaris = Math.floor((H - M * 2 - 70) / lh), halaman = [];
    for (var i = 0; i < Math.max(1, baris.length); i += maksBaris) halaman.push(baris.slice(i, i + maksBaris));
    var potong = function (s, w, f) { s = latin(s); var maks = Math.floor(w / (f * 0.52)) - 1; return s.length > maks ? s.slice(0, Math.max(1, maks - 1)) + '.' : s; };
    var stream = halaman.map(function (rows, pi) {
      var c = [], y = H - M;
      c.push('BT /F2 15 Tf 0.12 0.30 0.25 rg ' + M + ' ' + (y - 6) + ' Td (' + escPdf(judul) + ') Tj ET');
      c.push('BT /F1 9 Tf 0.3 0.33 0.32 rg ' + M + ' ' + (y - 22) + ' Td (' + escPdf(info) + ') Tj ET');
      y -= 46;
      c.push('0.12 0.30 0.25 rg ' + M + ' ' + (y - 6) + ' ' + (W - M * 2) + ' ' + lh + ' re f');
      var xx = M; kolom.forEach(function (k, ci) { var t = potong(k.judul, lbr[ci], fs), tx = k.tipe && k.tipe !== 'teks' ? xx + lbr[ci] - 6 - t.length * fs * 0.52 : xx + 6; c.push('BT /F2 ' + fs + ' Tf 1 1 1 rg ' + tx.toFixed(1) + ' ' + (y) + ' Td (' + escPdf(t) + ') Tj ET'); xx += lbr[ci]; });
      y -= lh;
      rows.forEach(function (b, ri) {
        if (ri % 2) c.push('0.957 0.961 0.957 rg ' + M + ' ' + (y - 6) + ' ' + (W - M * 2) + ' ' + lh + ' re f');
        var x0 = M; kolom.forEach(function (k, ci) {
          var v = typeof k.kunci === 'function' ? k.kunci(b) : b[k.kunci]; if (k.tipe === 'rp') v = rp(v); else if (k.tipe === 'angka') v = angkaID(v);
          var t = potong(v, lbr[ci], fs), tx = k.tipe && k.tipe !== 'teks' ? x0 + lbr[ci] - 6 - t.length * fs * 0.52 : x0 + 6;
          c.push('BT /F1 ' + fs + ' Tf 0.1 0.1 0.1 rg ' + tx.toFixed(1) + ' ' + y + ' Td (' + escPdf(t) + ') Tj ET'); x0 += lbr[ci];
        });
        y -= lh;
      });
      if (pi === halaman.length - 1 && total) { y -= 6; c.push('BT /F2 10 Tf 0.1 0.1 0.1 rg ' + M + ' ' + y + ' Td (' + escPdf(total) + ') Tj ET'); }
      c.push('BT /F1 8 Tf 0.45 0.47 0.46 rg ' + M + ' ' + (M - 14) + ' Td (' + escPdf('Dicetak ' + tglID(tglISO()) + ' - TaniKasir') + ') Tj ET');
      c.push('BT /F1 8 Tf 0.45 0.47 0.46 rg ' + (W - M - 70) + ' ' + (M - 14) + ' Td (' + escPdf('Halaman ' + (pi + 1) + ' / ' + halaman.length) + ') Tj ET');
      return c.join('\n');
    });
    var obj = [], n = halaman.length;
    obj.push('<< /Type /Catalog /Pages 2 0 R >>');
    obj.push('<< /Type /Pages /Kids [' + halaman.map(function (_, i) { return (5 + i * 2) + ' 0 R'; }).join(' ') + '] /Count ' + n + ' >>');
    obj.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    obj.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    stream.forEach(function (s, i) { obj.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + (6 + i * 2) + ' 0 R >>'); obj.push('<< /Length ' + s.length + ' >>\nstream\n' + s + '\nendstream'); });
    var out = '%PDF-1.4\n', offs = [];
    obj.forEach(function (o, i) { offs.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    var xref = out.length;
    out += 'xref\n0 ' + (obj.length + 1) + '\n0000000000 65535 f \n' + offs.map(function (o) { return String(o).padStart(10, '0') + ' 00000 n \n'; }).join('');
    out += 'trailer\n<< /Size ' + (obj.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
    var bytes = new Uint8Array(out.length); for (var j = 0; j < out.length; j++) bytes[j] = out.charCodeAt(j) & 255;
    return new Blob([bytes], { type: 'application/pdf' });
  }
  return { xlsx: xlsx, pdf: pdf };
})();
