// node --test tests/writer.test.cjs
// Set CWWRITER_STRESS=1 for the 25,000 × 300 sparse workbook (one million populated cells).
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const zlib = require('node:zlib');
const source = readFileSync(join(__dirname, '../src/xlsx-writer.js'), 'utf8');
const { write } = runInNewContext(source + '\n;CWWriter', { TextEncoder, Uint8Array });

function unzip(bytes) {
  assert.ok(bytes instanceof Uint8Array);
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = i => b.readUInt16LE(i), u32 = i => b.readUInt32LE(i);
  const end = b.length - 22, files = {};
  assert.equal(u32(end), 0x06054b50);
  let p = u32(end+16);
  assert.equal(p + u32(end+12), end);
  for (let i = 0; i < u16(end+10); i++) {
    assert.equal(u32(p), 0x02014b50);
    const off = u32(p+42), length = u32(p+20);
    const name = b.toString('utf8', p+46, p+46+u16(p+28));
    assert.equal(u32(off), 0x04034b50);
    assert.equal(u16(off+8), 0);
    assert.equal(b.toString('utf8', off+30, off+30+u16(off+26)), name);
    assert.equal(u32(off+18), length);
    assert.equal(u32(off+22), length);
    const start = off + 30 + u16(off+26) + u16(off+28);
    const data = b.subarray(start, start+length);
    const crc = zlib.crc32 ? zlib.crc32(data) : zlib.gzipSync(data, {level:0}).subarray(-8).readUInt32LE();
    assert.equal(crc, u32(p+16));
    assert.equal(crc, u32(off+14));
    assert.equal(files[name], undefined);
    files[name] = new TextDecoder('utf-8', {fatal:true}).decode(data);
    assert.match(files[name], /^<\?xml /);
    p += 46 + u16(p+28) + u16(p+30) + u16(p+32);
  }
  assert.equal(p, end);
  return files;
}

const rows = [['箱号', '货号', 'Qty', '备注'], ['C-01', '00104', 0.1 + 0.2, ' 📦 & <fragile> ']];
const first = 'xl/worksheets/sheet1.xml';

test('ZIP structure, workbook relationships, no personal metadata or external content', () => {
  const sheets = [{ name:"O'Neil", rows }, { name:'装箱汇总', rows }];
  const data = write(sheets), files = unzip(data);
  assert.deepEqual(data, write(sheets));
  assert.deepEqual(Object.keys(files).sort(), ['[Content_Types].xml','_rels/.rels','xl/_rels/workbook.xml.rels',
    'xl/styles.xml','xl/workbook.xml',first,'xl/worksheets/sheet2.xml'].sort());
  assert.match(files['[Content_Types].xml'], /spreadsheetml.sheet.main\+xml/);
  assert.match(files['_rels/.rels'], /officeDocument" Target="xl\/workbook.xml"/);
  assert.match(files['xl/_rels/workbook.xml.rels'], /worksheet" Target="worksheets\/sheet2.xml"/);
  assert.match(files['xl/workbook.xml'], /&apos;O&apos;&apos;Neil&apos;!\$1:\$1/);
  assert.match(files['xl/workbook.xml'], /name="装箱汇总" sheetId="2" r:id="rId2"/);
  assert.doesNotMatch(Object.values(files).join(''), /<f[ />]|<hyperlink|TargetMode="External"|docProps|macroEnabled/);
});

test('text stays text, including zeroes, XML, Unicode, escape sequences and formula-like inputs', () => {
  const values = ['=2+3','+4','-55','@SUM(A2)','\t=2', "'004", '_x000D_', '\x01\r\nA', '中文📦', '&<>"\'','_X0041_','_x0041\x01'];
  const xml = unzip(write([{ name:'货物', rows:[...rows, values] }]))[first];
  assert.match(xml, /<c r="B2" s="2" t="inlineStr"><is><t>00104<\/t>/);
  assert.match(xml, /<c r="C2" s="3"><v>0\.3<\/v>/);
  assert.match(xml, /xml:space="preserve"> 📦 &amp; &lt;fragile&gt; <\/t>/);
  assert.match(xml, /xml:space="preserve">\t=2/);
  assert.match(xml, /_x005F_x000D_/);
  assert.match(xml, /_x005F_X0041_/);
  assert.match(xml, /_x005F_x0041_x0001_/);
  assert.match(xml, /_x0001_&#13;\nA/);
  assert.match(xml, /中文📦/);
  assert.match(xml, /&amp;&lt;&gt;&quot;&apos;/);
  assert.equal((xml.match(/<row r="3">.*?<\/row>/s)[0].match(/t="inlineStr"/g) || []).length, values.length);
  assert.doesNotMatch(xml, /<f[ />]|[\x00-\x08\x0b-\x1f]/);
});

test('static numbers, missing values, long digit strings, dimensions, freeze, filters and print', () => {
  const wide = ['label', 'number', 'id', 'zero', null, 'fraction', 'negative'];
  const files = unzip(write([
    {name:'Wide', rows:[wide,['A',1234,1000000000000001,0,null,0.000156,-4]], widths:[15.5,18], freeze:2},
    {name:'Slim', rows:[['ID'],['01']], filter:false, freeze:0},
    {name:'Other', rows:[['ID','qty']]}
  ]));
  const a = files[first], b = files['xl/worksheets/sheet2.xml'], c = files['xl/worksheets/sheet3.xml'];
  assert.match(a, /<dimension ref="A1:G2"/);
  assert.match(a, /xSplit="2" ySplit="1" topLeftCell="C2"/);
  assert.match(a, /<autoFilter ref="A1:G2"/);
  assert.match(a, /width="15\.5"/);
  assert.match(a, /<v>1234<\/v>/);
  assert.match(a, /<t>1000000000000001<\/t>/);
  assert.match(a, /<v>0<\/v>/);
  assert.doesNotMatch(a, /r="E2"/);
  assert.match(a, /<v>0\.000156<\/v>/);
  assert.match(a, /<v>-4<\/v>/);
  assert.match(a, /orientation="landscape"/);
  assert.doesNotMatch(b, /xSplit|autoFilter/);
  assert.match(b, /ySplit="1" topLeftCell="A2"/);
  assert.match(b, /orientation="portrait"/);
  assert.match(c, /xSplit="1" ySplit="1" topLeftCell="B2"/);
  assert.match(files['xl/styles.xml'], /Helvetica Neue/);
  assert.match(files['xl/styles.xml'], /FF133E3D/);
});

test('sheet names are legal and unique, with Unicode-aware truncation', () => {
  const names = ['a','A', " '/?[]:*\\' ", 'History','箱'.repeat(30)+'📦', 'x & y'];
  const workbook = unzip(write(names.map(name => ({name, rows}))))['xl/workbook.xml'];
  const labels = [...workbook.matchAll(/<sheet name="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(labels, ['a', 'A (2)', 'Sheet', 'History (2)', '箱'.repeat(30), 'x &amp; y']);
});

test('invalid or oversized data fail before producing a partial export', () => {
  const save = rows => write([{name:'Sheet',rows}]);
  assert.throws(() => write([]), /at least one/);
  assert.throws(() => save([]), /header/);
  assert.throws(() => save([[]]), /header/);
  assert.throws(() => save([['h'],[NaN]]), /finite/);
  assert.throws(() => save([['h'],[Infinity]]), /finite/);
  assert.throws(() => save([['h'],[{formula:'1+1'}]]), /finite/);
  assert.throws(() => save([['h'],['\ud800']]), /Unicode/);
  assert.throws(() => save([['h'],['A'.repeat(32768)]]), /text limit/);
  assert.throws(() => save([Array(301).fill(1)]), /too large/);
  assert.throws(() => save(Array(50002).fill(['a'])), /too large/);
  assert.throws(() => save(Array(3334).fill(Array(300).fill(1))), /too large/);
  assert.match(unzip(save([['h'],['A'.repeat(32767)]]))[first], /A{32767}/);
});

test('300 columns and multi-chunk Unicode', () => {
  const row = Array(300).fill(null);
  row[0] = 'ID';
  row[299] = '说明';
  const last = row.slice();
  last[299] = '甲'.repeat(30000);
  const f = unzip(write([{ name:'Wide', rows:[row, last, last, last] }]));
  assert.match(f[first], /ref="A1:KN4"/);
  assert.match(f[first], /<c r="KN4" s="2" t="inlineStr"><is><t>甲{30000}<\/t>/);
});

test('25,000 rows of data, 300 columns, one million populated cells', {
  skip:process.env.CWWRITER_STRESS !== '1'
}, () => {
  const header = Array.from({length:300}, (_,i) => 'Column ' + (i+1));
  const row = Array(300).fill(null);
  for (let i=0; i<39; i++) row[i] = i % 2 ? '00104' : i;
  row[299] = '📦';
  const body = Array(25000).fill(row);
  const partial = row.slice();
  partial[0] = null;
  body.fill(partial, 0, 300);
  const output = write([{name:'Large', rows:[header,...body]}]);
  assert.ok(output.length > 30000000 && output.length < 96 * 1024 * 1024);
  assert.ok(Buffer.from(output.buffer).includes('r="KN25001"'));
});
