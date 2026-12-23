// Local-only, static OOXML snapshots. No formulas, hyperlinks or external relationships.
const CWWriter = (() => {
  'use strict';
  const NS = 'http://schemas.openxmlformats.org/';
  const MAIN = NS + 'spreadsheetml/2006/main';
  const REL = NS + 'officeDocument/2006/relationships';
  const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const encoder = new TextEncoder();
  const maxBytes = 96 * 1024 * 1024;
  const tooBig = () => { throw new RangeError('Workbook too large. Export smaller batches.'); };

  // ZIP method 0 (stored). Flush by chunk so even a large sheet never needs a giant JS string.
  const crcTable = Uint32Array.from({length:256}, (_, v) => {
    for (let bit = 0; bit < 8; bit++) v = (v >>> 1) ^ ((v & 1) ? 0xedb88320 : 0);
    return v;
  });
  function archive() {
    const parts = [], directory = [];
    let size = 0;
    function append(bytes) {
      size += bytes.length;
      if (size > maxBytes) tooBig();
      parts.push(bytes);
    }
    function add(path, render) {
      const offset = size, name = encoder.encode(path);
      const header = new Uint8Array(30 + name.length), h = new DataView(header.buffer);
      h.setUint32(0, 0x04034b50, true);
      h.setUint16(4, 20, true);
      h.setUint16(6, 0x800, true); // UTF-8
      h.setUint16(12, 33, true); // fixed DOS date, 1980-01-01
      h.setUint16(26, name.length, true);
      header.set(name, 30);
      append(header);
      let pending = XML, crc = -1;
      function flush() {
        const bytes = encoder.encode(pending);
        pending = '';
        append(bytes);
        for (let i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 255];
      }
      render(text => {
        pending += text;
        if (pending.length >= 65536) flush();
      });
      if (pending) flush();
      const length = size - offset - header.length;
      h.setUint32(14, ~crc, true);
      h.setUint32(18, length, true);
      h.setUint32(22, length, true);
      const record = new Uint8Array(46 + name.length), d = new DataView(record.buffer);
      d.setUint32(0, 0x02014b50, true);
      d.setUint16(4, 20, true);
      record.set(header.subarray(4, 30), 6);
      d.setUint32(42, offset, true);
      record.set(name, 46);
      directory.push(record);
    }
    function finish() {
      const start = size;
      for (const entry of directory) append(entry);
      const end = new Uint8Array(22), d = new DataView(end.buffer);
      d.setUint32(0, 0x06054b50, true);
      d.setUint16(8, directory.length, true);
      d.setUint16(10, directory.length, true);
      d.setUint32(12, size - start, true);
      d.setUint32(16, start, true);
      append(end);
      const output = new Uint8Array(size);
      let at = 0;
      for (const part of parts) { output.set(part, at); at += part.length; }
      return output;
    }
    return { add, finish };
  }

  // Protect literal SpreadsheetML escapes before encoding characters XML 1.0 cannot represent.
  const entities = { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;', '\r':'&#13;' };
  function xml(text) {
    if (/[\ud800-\udfff]/u.test(text)) throw new TypeError('Invalid Unicode in workbook text.');
    // Encoding a control character also introduces an underscore after a literal "_x1234".
    return text.replace(/_(?=[xX][\da-fA-F]{4}[_\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff])|[&<>"'\x00-\x08\x0b-\x1f\ufffe\uffff]/g,
      c => entities[c] || '_x' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0') + '_');
  }
  function sheetName(raw, names) {
    const base = String(raw ?? '').replace(/[\\/?*:[\]\x00-\x1f\ufffe\uffff]/g, ' ')
      .replace(/^[\s']+|[\s']+$/g, '') || 'Sheet';
    for (let i = 1; ; i++) {
      const suffix = i === 1 ? '' : ' (' + i + ')';
      const name = base.slice(0, 31 - suffix.length).replace(/[\ud800-\udbff]$/, '').replace(/[\s']+$/, '') + suffix;
      if (!names.has(name.toUpperCase())) {
        names.add(name.toUpperCase());
        return name;
      }
    }
  }
  const columns = Array.from({length:301}, (_, i) => {
    let name = '';
    for (++i; i; i = Math.floor((i - 1) / 26)) name = String.fromCharCode(65 + (i - 1) % 26) + name;
    return name;
  });
  function autoWidth(rows, col) {
    let width = 12;
    for (let i = 0; i < Math.min(rows.length, 40); i++) {
      let chars = i ? 2 : 5;
      for (const c of String(rows[i][col] ?? '').slice(0, 48)) chars += c.charCodeAt(0) > 255 ? 2 : 1;
      width = Math.max(width, chars);
    }
    return Math.min(44, width);
  }

  function prepare(sheets) {
    if (!Array.isArray(sheets) || !sheets.length) throw new TypeError('Expected at least one worksheet.');
    if (sheets.length > 32) tooBig();
    let filled = 0, positions = 0;
    const names = new Set(['HISTORY']); // reserved by Excel change tracking
    return sheets.map(({name, rows, widths = [], freeze = 1, filter = true}) => {
      if (!Array.isArray(rows) || !rows.length || !Array.isArray(rows[0]) || !rows[0].length)
        throw new TypeError('Each worksheet requires a header row.');
      if (rows.length > 50001) tooBig();
      let count = 0;
      for (const row of rows) {
        if (!Array.isArray(row)) throw new TypeError('Expected a worksheet row.');
        positions += row.length;
        if (row.length > 300 || positions > 48000000) tooBig();
        count = Math.max(count, row.length);
        for (const value of row) {
          if (value == null || value === '') continue;
          if (++filled > 1000000) tooBig();
          if (typeof value === 'string') {
            if (value.length > 32767) throw new RangeError('A cell exceeds the Excel text limit.');
          } else if (!Number.isFinite(value)) throw new TypeError('Expected text, a finite number or a blank.');
        }
      }
      const sizes = Array.from({length:count}, (_, i) => Number.isFinite(widths[i])
        ? Math.min(255, Math.max(1, widths[i])) : autoWidth(rows, i));
      return { name:sheetName(name, names), rows, sizes, filter,
        frozen:Number.isInteger(freeze) ? Math.min(count, Math.max(0, freeze)) : 1 };
    });
  }

  function cell(ref, value, head) {
    if (typeof value === 'number') {
      const magnitude = Math.abs(value);
      // Excel rounds long identifiers. Preserve the supplied digits as text in that case.
      if (magnitude < 1e15 && (!magnitude || magnitude >= 2.2250738585072014e-308)) {
        const n = Number.isInteger(value) ? value : Number(value.toPrecision(15));
        return '<c r="' + ref + '" s="' + (head ? 1 : 3) + '"><v>' + n + '</v></c>';
      }
    }
    const text = String(value ?? '');
    const space = /^\s|\s$/.test(text) ? ' xml:space="preserve"' : '';
    return '<c r="' + ref + '" s="' + (head ? 1 : 2) + '" t="inlineStr"><is><t' + space + '>' +
      xml(text) + '</t></is></c>';
  }
  function worksheet({rows, sizes, frozen, filter}, put) {
    const bounds = 'A1:' + columns[sizes.length - 1] + rows.length;
    const top = columns[frozen] + '2', pane = frozen ? 'bottomRight' : 'bottomLeft';
    put('<worksheet xmlns="' + MAIN + '"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
      '<dimension ref="' + bounds + '"/><sheetViews><sheetView workbookViewId="0" showGridLines="0">' +
      '<pane ' + (frozen ? 'xSplit="' + frozen + '" ' : '') + 'ySplit="1" topLeftCell="' + top +
      '" activePane="' + pane + '" state="frozen"/><selection pane="' + pane + '" activeCell="' +
      top + '" sqref="' + top + '"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="16"/><cols>');
    sizes.forEach((size, i) => put('<col min="' + (i+1) + '" max="' + (i+1) +
      '" width="' + size + '" customWidth="1"/>'));
    put('</cols><sheetData>');
    rows.forEach((row, i) => {
      const nr = i + 1;
      put('<row r="' + nr + '"' + (i ? '' : ' ht="30" customHeight="1"') + '>');
      for (let j = 0; j < (i ? row.length : sizes.length); j++) {
        if (i && (row[j] == null || row[j] === '')) continue;
        put(cell(columns[j] + nr, row[j], !i));
      }
      put('</row>');
    });
    put('</sheetData>');
    if (filter) put('<autoFilter ref="' + bounds + '"/>');
    const width = sizes.reduce((a,b) => a+b, 0);
    const landscape = width > 92 || sizes.length > 6;
    put('<pageMargins left="0.35" right="0.35" top="0.5" bottom="0.5" header="0.25" footer="0.25"/>' +
      '<pageSetup paperSize="9" orientation="' + (landscape ? 'landscape' : 'portrait') +
      '" fitToWidth="' + Math.ceil(width / 185) + '" fitToHeight="0"/></worksheet>');
  }

  const styles = '<styleSheet xmlns="' + MAIN + '">' +
    '<fonts count="2"><font><sz val="10"/><color rgb="FF183F3E"/><name val="Helvetica Neue"/></font>' +
    '<font><b/><sz val="10"/><color rgb="FFF5FFFC"/><name val="Helvetica Neue"/></font></fonts>' +
    '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FF133E3D"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="2"><border/><border><bottom style="thin"><color rgb="FFDFECE8"/></bottom></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1">' +
    '<alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="49" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyNumberFormat="1" applyAlignment="1">' +
    '<alignment vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1">' +
    '<alignment vertical="center"/></xf></cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

  function write(sheets) {
    const tabs = prepare(sheets), zip = archive();
    const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    const types = [], links = [], titles = [], entries = [];
    function part(path, type) {
      types.push('<Override PartName="/xl/' + path + '" ContentType="' + mime + type + '+xml"/>');
    }
    const rels = links => '<Relationships xmlns="' + NS + 'package/2006/relationships">' + links.join('') + '</Relationships>';
    const link = (id, kind, to) => '<Relationship Id="rId' + id + '" Type="' + REL + '/' + kind + '" Target="' + to + '"/>';
    part('workbook.xml', 'sheet.main');
    part('styles.xml', 'styles');
    links.push(link(0, 'styles', 'styles.xml'));
    tabs.forEach((tab, i) => {
      const id = i+1, path = 'worksheets/sheet' + id + '.xml';
      part(path, 'worksheet');
      links.push(link(id, 'worksheet', path));
      entries.push('<sheet name="' + xml(tab.name) + '" sheetId="' + id + '" r:id="rId' + id + '"/>');
      // Built-in print title repeats the header. Quote the tab name even if it looks numeric.
      titles.push('<definedName name="_xlnm.Print_Titles" localSheetId="' + i + '">&apos;' +
        xml(tab.name.replace(/'/g, "''")) + '&apos;!$1:$1</definedName>');
    });
    zip.add('[Content_Types].xml', put => put('<Types xmlns="' + NS + 'package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' + types.join('') + '</Types>'));
    zip.add('_rels/.rels', put => put(rels([link(1, 'officeDocument', 'xl/workbook.xml')])));
    zip.add('xl/workbook.xml', put => put('<workbook xmlns="' + MAIN + '" xmlns:r="' + REL +
      '"><bookViews><workbookView/></bookViews><sheets>' + entries.join('') +
      '</sheets><definedNames>' + titles.join('') + '</definedNames></workbook>'));
    zip.add('xl/_rels/workbook.xml.rels', put => put(rels(links)));
    zip.add('xl/styles.xml', put => put(styles));
    tabs.forEach((tab, i) => zip.add('xl/worksheets/sheet' + (i+1) + '.xml', put => worksheet(tab, put)));
    return zip.finish();
  }
  return { write };
})();
