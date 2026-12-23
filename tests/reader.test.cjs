// node --test tests/reader.test.cjs
// Requires Playwright and Chrome for this test only. Runtime code has no dependencies.
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const zlib = require('node:zlib');
const {chromium} = require('playwright');

let browser, page;
const requests=[];
test.before(async()=>{
  browser=await chromium.launch({headless:true,channel:process.env.CW_BROWSER || 'chrome'});
  page=await browser.newPage();
  await page.route('**/*',r=>{requests.push(r.request().url());return r.abort();});
  for (const filename of ['xlsx-reader.js','xlsx-writer.js','demo.js'])
    await page.addScriptTag({path:join(__dirname,'../src',filename)});
});
test.after(async()=>{
  await browser?.close();
  assert.deepEqual(requests, [], 'Import must not initiate any network request');
});

// Hand-sized, deterministic fixtures. The ZIP writer here uses Node's native
// compression and checksum, independent from CWReader and CWWriter.
const path='xl/worksheets/pack.xml';
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pkg='http://schemas.openxmlformats.org/package/2006/';
const declaration='<?xml version="1.0" encoding="UTF-8"?>';
const worksheet=(data,before='',after='')=>'<worksheet xmlns="'+ns+'">'+before+'<sheetData>'+data+'</sheetData>'+after+'</worksheet>';
function fixture(data, opts={}) {
  const relationships=links=>'<Relationships xmlns="'+pkg+'relationships">'+links+'</Relationships>';
  const link=(id,kind,to,mode='')=>'<Relationship Id="'+id+'" Type="'+rel+'/'+kind+'" Target="'+to+'" '+mode+'/>';
  const result={
    '[Content_Types].xml':'<Types xmlns="'+pkg+'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels':relationships(link('rId1','officeDocument',opts.workbookTarget||'xl/workbook.xml')),
    'xl/workbook.xml':declaration+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="装箱 &amp; SKU" sheetId="5" r:id="x1"/>'+(opts.tabs||'')+'</sheets>'+(opts.ext||'')+'</workbook>',
    'xl/_rels/workbook.xml.rels':relationships(link('x1','worksheet',opts.target||'worksheets/pack.xml',opts.mode)+
      (opts.strings?link('s1','sharedStrings','sharedStrings.xml'):'')+
      (opts.styles?link('s2','styles','styles.xml'):'')+(opts.links||'')),
    [path]:opts.xml || worksheet(data,opts.before,opts.after)
  };
  if (opts.strings) result['xl/sharedStrings.xml']='<sst xmlns="'+ns+'">'+opts.strings+'</sst>';
  if (opts.styles) result['xl/styles.xml']='<styleSheet xmlns="'+ns+'">'+opts.styles+'</styleSheet>';
  return result;
}
function zip(entries, opts={}) {
  const local=[], central=[], offsets={}, comment=Buffer.from(opts.comment || '');
  const full64=opts.zip64==='full' || opts.zip64==='compatible';
  let at=0;
  for (const [name,content] of Object.entries(entries)) {
    const file=Buffer.from(name), raw=Buffer.from(content);
    const compressed=opts.stored?raw:zlib.deflateRawSync(raw);
    const method=opts.stored?0:8, flags=0x800|(opts.descriptor?8:0);
    const ck=zlib.crc32?zlib.crc32(raw):zlib.gzipSync(raw,{level:0}).subarray(-8).readUInt32LE();
    const header=Buffer.alloc(30), entry=Buffer.alloc(46);
    header.writeUInt32LE(0x04034b50);
    header.writeUInt16LE(opts.zip64?45:20,4);
    header.writeUInt16LE(flags,6);
    header.writeUInt16LE(method,8);
    header.writeUInt32LE(ck,14);
    header.writeUInt32LE(compressed.length,18);
    header.writeUInt32LE(raw.length,22);
    header.writeUInt16LE(file.length,26);
    entry.writeUInt32LE(0x02014b50);
    entry.writeUInt16LE(20,4);
    header.copy(entry,6,4,30);
    entry.writeUInt32LE(at,42);
    let descriptor=Buffer.alloc(0), localExtra=Buffer.alloc(0), dirExtra=Buffer.alloc(0);
    if (opts.descriptor) {
      descriptor=Buffer.alloc(opts.zip64?20:12);
      descriptor.writeUInt32LE(ck,0);
      descriptor.writeUInt32LE(compressed.length,4);
      descriptor.writeUInt32LE(raw.length,opts.zip64?12:8);
      if (opts.descriptor==='signed') descriptor=Buffer.concat([Buffer.from([80,75,7,8]),descriptor]);
      header.fill(0,14,26);
    }
    if (opts.zip64) {
      localExtra=Buffer.alloc(20);
      localExtra.writeUInt16LE(1,0); localExtra.writeUInt16LE(16,2);
      localExtra.writeBigUInt64LE(BigInt(opts.descriptor?0:raw.length),4);
      localExtra.writeBigUInt64LE(BigInt(opts.descriptor?0:compressed.length),12);
      header.fill(255,18,26);
      header.writeUInt16LE(localExtra.length,28);
      if (full64) {
        dirExtra=Buffer.alloc(32);
        dirExtra.writeUInt16LE(1,0); dirExtra.writeUInt16LE(28,2);
        dirExtra.writeBigUInt64LE(BigInt(raw.length),4);
        dirExtra.writeBigUInt64LE(BigInt(compressed.length),12);
        dirExtra.writeBigUInt64LE(BigInt(at),20);
        entry.fill(255,20,28); entry.fill(255,34,36); entry.fill(255,42,46);
        entry.writeUInt16LE(dirExtra.length,30);
      }
    }
    const start=at+30+file.length+localExtra.length;
    offsets[name]={local:at,data:start,descriptor:start+compressed.length};
    local.push(header,file,localExtra,compressed,descriptor);
    central.push(entry,file,dirExtra);
    at=start+compressed.length+descriptor.length;
  }
  const end=Buffer.alloc(22), directory=Buffer.concat(central), count=Object.keys(entries).length;
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(count,8);
  end.writeUInt16LE(count,10);
  end.writeUInt32LE(directory.length,12);
  end.writeUInt32LE(at,16);
  end.writeUInt16LE(comment.length,20);
  let cursor=at;
  for (const key of Object.keys(entries)) {
    offsets[key].central=cursor;
    cursor+=46+Buffer.byteLength(key)+(full64?32:0);
  }
  const suffix=Buffer.alloc(full64?76:0);
  if (full64) {
    suffix.writeUInt32LE(0x06064b50,0);
    suffix.writeBigUInt64LE(44n,4);
    suffix.writeUInt16LE(45,12); suffix.writeUInt16LE(45,14);
    suffix.writeBigUInt64LE(BigInt(count),24); suffix.writeBigUInt64LE(BigInt(count),32);
    suffix.writeBigUInt64LE(BigInt(directory.length),40); suffix.writeBigUInt64LE(BigInt(at),48);
    suffix.writeUInt32LE(0x07064b50,56); suffix.writeBigUInt64LE(BigInt(cursor),64);
    suffix.writeUInt32LE(1,72);
    if (opts.zip64==='full') end.fill(255,8,20);
  }
  const output=Buffer.concat([...local,directory,suffix,end,comment]);
  if (opts.edit) opts.edit(output,offsets,cursor+suffix.length);
  return output;
}
async function load(buffer, opts={}) {
  return page.evaluate(async({b64,index,lang,summary,mutate})=>{
    const raw=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const wb=await CWReader.open(raw.buffer,lang);
    if (mutate) raw.fill(0);
    const {rows,notes}=await wb.read(index);
    if (summary) return {length:rows.length,first:rows[0],last:rows.at(-1),notes};
    return {sheets:wb.sheets,rows,notes};
  },{b64:buffer.toString('base64'),index:0,lang:'en',...opts});
}
const read=(data,opts,zipOpts,loadOpts)=>load(zip(fixture(data,opts),zipOpts),loadOpts);
const one='<row r="1"><c r="A1"><v>42</v></c></row>';

test('both shipped XLSX workbooks match all demo cells, including text SKU 00104',async()=>{
  for (const lang of ['zh','en']) {
    const file=readFileSync(join(__dirname,'../docs/CartonWeave-sample-'+lang+'.xlsx'));
    const expected=await page.evaluate(lang=>CWDemo.sample(lang),lang);
    for (const [index,key] of ['pack','order'].entries()) {
      const result=await load(file,{lang,index});
      assert.equal(result.sheets.length,2);
      assert.equal(result.sheets[index].hidden,false);
      assert.deepEqual(result.rows,expected[key]);
      assert.deepEqual(result.notes,[]);
    }
  }
});

test('writer roundtrip preserves text, newlines, literal escapes and inert formula-like inputs',async()=>{
  const input=[['PO','SKU','Qty','Notes'],['0001','0000104',2,' 中文 & <tag> 📦 '],
    ['=2+3','_x000D_',0.3,'\r\nA\tB'],['@A1','+1',0,'-55']];
  const actual=await page.evaluate(async input=>{
    const file=CWWriter.write([{name:'Packing',rows:input}]);
    return (await CWReader.open(file.buffer,'en')).read(0);
  },input);
  assert.deepEqual(actual,{rows:input,notes:[]});
});

test('ZIP store/deflate, optional descriptors, comment, immutable input, valid package paths',async()=>{
  for (const options of [{stored:true},{descriptor:'unsigned'},{descriptor:'signed',comment:'Test PK\x05\x06 xlsx'}]) {
    const wb=await read(one,{target:'../xl/worksheets/pack.xml',workbookTarget:'/xl/workbook.xml'},options,{mutate:true});
    assert.deepEqual(wb,{sheets:[{name:'装箱 & SKU',hidden:false}],rows:[[42]],notes:[]});
  }
});

test('small ZIP64 exports read with either footer convention and bounded size fields',async()=>{
  for (const zip64 of ['local','compatible','full']) {
    for (const descriptor of [false,'unsigned','signed']) {
      const result=await read(one,{}, {zip64,descriptor});
      assert.deepEqual(result.rows,[[42]]);
    }
  }
  for (const edit of [
    (buf,pos,end)=>buf.writeUInt32LE(2,end-4),
    (buf,pos,end)=>buf.writeUInt32LE(1,end-8),
    (buf,pos,end)=>buf.writeUInt32LE(0xffffffff,end-76+52),
    (buf,pos)=>buf.writeUInt32LE(1,pos[path].central+46+path.length+8),
    (buf,pos)=>buf.writeUInt16LE(2,pos[path].central+46+path.length+2),
    (buf,pos)=>buf.writeUInt16LE(3,pos[path].local+30+path.length+2),
    (buf,pos)=>buf.writeUInt32LE(1,pos[path].descriptor+12)
  ]) await assert.rejects(read(one,{}, {zip64:'full',descriptor:'signed',edit}),/archive/);
});

test('strict OOXML, UTF-16LE, alternate sheet names, chart and hidden tabs',async()=>{
  const data=fixture('',{
    tabs:'<sheet name="Chart" sheetId="7" r:id="x2"/><sheet name="Raw" sheetId="10" r:id="x3" state="veryHidden"/>',
    links:'<Relationship Id="x2" Type="'+rel+'/chartsheet" Target="chartsheets/chart1.xml"/>'+
      '<Relationship Id="x3" Type="'+rel+'/worksheet" Target="/xl/worksheets/unusual%20title.xml"/>'
  });
  data['xl/worksheets/unusual title.xml']=declaration.replace('UTF-8','UTF-16')+worksheet(one);
  for (const name of Object.keys(data)) {
    data[name]=data[name].replaceAll(ns,'http://purl.oclc.org/ooxml/spreadsheetml/main')
      .replaceAll(rel,'http://purl.oclc.org/ooxml/officeDocument/relationships');
  }
  data['xl/worksheets/unusual title.xml']=Buffer.from('\ufeff'+data['xl/worksheets/unusual title.xml'],'utf16le');
  const file=zip(data);
  const result=await load(file,{index:1});
  assert.deepEqual(result.sheets,[{name:'装箱 & SKU',hidden:false},{name:'Raw',hidden:true}]);
  assert.deepEqual(result.rows,[[42]]);
  assert.match(result.notes.join(' '),/chart/i);
  await assert.rejects(load(file,{index:2,lang:'zh'}),/请选择有效的工作表/);
});

test('shared and inline rich text, sparse rows, hidden rows and merges',async()=>{
  const data='<row r="2"><c r="C2" t="s"><v>1</v></c><c t="s"><v>0</v></c></row>'+
    '<row hidden="1"><c r="B4" t="inlineStr"><is><r><t>CA</t></r><r><t>01</t></r></is></c>'+
    '<c t="inlineStr"><is><t xml:space="preserve">  001 &amp; 📦  </t></is></c><c/></row>'+
    '<row><c t="str"><v>_x005F_x000D_</v></c><c t="b"><v>0</v></c><c t="b"><v>true</v></c></row>';
  const strings='<si><t>00010</t></si><si><r><rPr><b/></rPr><t>货号</t></r><r><t>_x000D_01</t></r>'+
    '<rPh sb="0" eb="1"><t>phonetic</t></rPh></si>';
  const {rows,notes}=await read(data,{strings,before:'<dimension ref="A1:XFD1048576"/>',
    after:'<mergeCells><mergeCell ref="B4:B5"/></mergeCells>'});
  assert.deepEqual(rows,[[],['','','货号\r01','00010'],[],['','CA01','  001 & 📦  ',''],['_x000D_','FALSE','TRUE']]);
  assert.match(notes.join(' '),/Hidden.+Merged/);
});

const custom=['00000','&quot;CTN-&quot;000','yyyy-mm-dd','0.00&quot; kg&quot;', '000\\-000','[h]:mm:ss',
  '0.00E+00','[Red]0.00;[Blue]-0.00','000;[Red]-000','&quot;LOT;&quot;000;[Red]-000;0000;@',
  '[&gt;100]000;0','0.0;[Red]0.0;yyyy-mm-dd'];
const testStyles='<numFmts count="'+custom.length+'">'+custom.map((code,i)=>
  '<numFmt numFmtId="'+(164+i)+'" formatCode="'+code+'"/>').join('')+'</numFmts>'+
  '<cellXfs>'+[0,14,164,165,166,167,168,169,170,171,9,46,172,173,174,175].map(id=>'<xf numFmtId="'+id+'"/>').join('')+'</cellXfs>';
test('padding masks, date rejection, numeric precision and style inheritance',async()=>{
  const data='<row><c s="2"><v>104</v></c><c s="3"><v>1.0</v></c><c s="6"><v>24</v></c>'+
    '<c s="3"><v>1234</v></c><c s="5"><v>0.30000000000000004</v></c><c><v>00017</v></c>'+
    '<c s="8"><v>1.2e2</v></c><c s="9"><v>-8.2</v></c><c s="10"><v>0.1</v></c></row>'+
    '<row><c s="1"><v>45678</v></c><c s="4"><v>44433</v></c><c s="7"><v>0.5</v></c>'+
    '<c s="11"><v>0.25</v></c><c t="d"><v>2026-12-23</v></c><c t="str" s="1"><v>00104</v></c></row>'+
    '<row><c><v>1234567890123456</v></c><c t="str"><v>1234567890123456789</v></c>'+
    '<c><v>1e-900</v></c><c s="123"><v>1</v></c></row>'+
    '<row s="2" customFormat="1"><c><v>9</v></c></row><row><c><v>5</v></c></row>';
  const {rows,notes}=await read(data,{styles:testStyles,before:'<cols><col min="1" max="1" style="1"/></cols>'});
  assert.deepEqual(rows[0],['00104','CTN-001','000-024','CTN-1234',0.30000000000000004,'00017',120,-8.2,0.1]);
  assert.deepEqual(rows[1],['⟦DATE A2⟧','⟦DATE B2⟧','⟦DATE C2⟧','⟦DATE D2⟧','⟦DATE E2⟧','00104']);
  assert.deepEqual(rows[2],['⟦DATE A3⟧','1234567890123456789','⟦NUMBER C3⟧','⟦STYLE D3⟧']);
  assert.deepEqual(rows[3],['00009']);
  assert.deepEqual(rows[4],['⟦DATE A5⟧']);
  assert.match(notes.join(' '),/Percentages/);
  const other=await read('<row><c><v>1234567890123456</v></c><c><v>1.23456789012345E+16</v></c></row>');
  assert.deepEqual(other.rows,[['⟦PRECISION A1⟧','⟦PRECISION B1⟧']]);
  assert.match(other.notes.join(' '),/rounded/);
});

test('sectioned number masks preserve zeroes, quoted literals and date guards',async()=>{
  const {rows}=await read('<row><c s="12"><v>5</v></c><c s="12"><v>0</v></c>'+
    '<c s="13"><v>12</v></c><c s="13"><v>0</v></c><c s="14"><v>9</v></c>'+
    '<c s="15"><v>0</v></c><c s="15"><v>8.1</v></c></row>',{styles:testStyles});
  assert.deepEqual(rows,[['005','000','LOT;012','0000','⟦STYLE E1⟧','⟦DATE F1⟧',8.1]]);
});

test('formulas read cached values only, invalid values are flagged without dropping rows',async()=>{
  const data='<row><c><f>2+3</f><v>7</v></c><c t="str"><f>CONCAT("a","b")</f><v>0002</v></c>'+
    '<c><f>9</f><v/></c><c><f t="shared" si="0"/></c><c t="e"><v>#N/A</v></c>'+
    '<c t="s"><v>999</v></c><c t="z"><v>3</v></c><c t="b"><v>oops</v></c>'+
    '<c><v>1,234</v></c><c t="str"><v>=A1+1</v></c></row>';
  const opts={ext:'<externalReferences><externalReference r:id="e"/></externalReferences>',
    links:'<Relationship Id="e" Type="'+rel+'/externalLink" Target="https://example.invalid/never" TargetMode="External"/>'};
  for (const lang of ['en','zh']) {
    const {rows,notes}=await read(data,opts,{},{lang});
    assert.deepEqual(rows,[[7,'0002','⟦CACHE C1⟧','⟦CACHE D1⟧','⟦ERROR E1⟧','⟦STRING F1⟧','⟦TYPE G1⟧',
      '⟦BOOL H1⟧','⟦NUMBER I1⟧','=A1+1']]);
    assert.ok(notes.length<=4);
    assert.match(notes.join(' '),lang==='zh'?/缺少公式结果.+重算.+过期.+外部链接/:/missing formula results.+Recalculate.+stale values.+External/);
  }
});

test('paths, malformed XML and macros fail closed, including external sheet targets',async()=>{
  for (const [opts,re] of [
    [{target:'../../outside/pack.xml'},/archive/],
    [{target:'https://example.invalid/file',mode:'TargetMode="External"'},/External/],
    [{target:'missing.xml'},/XML/],
    [{xml:'<!DOCTYPE worksheet><worksheet/>'},/XML/],
    [{xml:'<?xml-stylesheet href="https://example.invalid/never"?>'+worksheet(one)},/XML/],
    [{xml:worksheet(one).slice(0,-3)},/XML/],
    [{xml:worksheet(one+one)},/XML/],
    [{xml:worksheet('<row r="2"><c r="A1"/></row>')},/XML/],
    [{xml:worksheet('<row><c r="A1"/><c r="A1"/></row>')},/XML/],
    [{xml:worksheet('<row><c><v>12</v><v>13</v></c></row>')},/XML/],
    [{xml:worksheet('<row><c xmlns="urn:wrong"><v>12</v></c></row>')},/XML/],
    [{xml:worksheet('<row>unstructured data</row>')},/XML/],
    [{strings:'<si xmlns="urn:wrong"><t>12</t></si>'},/XML/],
    [{xml:worksheet('<row><c t="inlineStr"><is><t><t>bad</t></t></is></c></row>')},/XML/],
    [{xml:worksheet(one,'','<sheetData/>')},/XML/],
    [{xml:Buffer.from([0xfe,0xfe,0xfd])},/XML/],
    [{xml:'<unknown xmlns="'+ns+'"/>'},/XML/],
  ]) await assert.rejects(read(one,opts),re);
  const data=fixture(one);
  await assert.rejects(load(zip({...data,'xl/vbaProject.bin':'dummy'})),/Macros/);
  await assert.rejects(load(zip({...data,'xl/macrosheets/tab.xml':'dummy'})),/Macros/);
  await assert.rejects(load(zip({...data,'xl/../test':'dummy'})),/archive/);
  await assert.rejects(load(zip({...data,'XL/WORKBOOK.xml':'duplicate'})),/archive/);
  data['[Content_Types].xml']=data['[Content_Types].xml'].replace('sheet.main','sheet.macroEnabled.main');
  await assert.rejects(load(zip(data)),/Macros/);
});

test('archive boundaries, checksum, stream length, encryption flags and truncation',async()=>{
  const data=fixture(one), file=zip(data);
  await assert.rejects(load(file.subarray(0,file.length-1)),/archive/);
  await assert.rejects(load(Buffer.alloc(10)),/archive/);
  await assert.rejects(load(Buffer.from([0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1])),/Encrypted/);
  for (const [edit,expected,kind] of [
    [(buf,s)=>{buf[s.data]^=1;},/CRC/,{stored:true}],
    [(buf,s)=>{buf[s.local+30]^=1;},/archive/],
    [(buf,s)=>{buf[s.central+8]|=1;},/Encrypted/],
    [(buf,s)=>{buf[s.local+14]^=1;},/archive/],
    [(buf,s)=>{buf[s.descriptor]^=1;},/archive/,{descriptor:'signed'}],
    [(buf,s,end)=>{buf.writeUInt16LE(50,end+10);},/archive/],
    [(buf,s,end)=>{buf.writeUInt32LE(0xfffffffe,end+16);},/archive/],
    [(buf,s)=>{buf.writeUInt32LE(0xfffffffe,s.central+42);},/archive/],
    [(buf,s)=>{buf.writeUInt16LE(65535,s.central+28);},/archive/],
    [(buf,s)=>{buf.writeUInt32LE(1,s.local+22);buf.writeUInt32LE(1,s.central+24);},/archive/],
    [(buf,s)=>{buf.writeUInt32LE(33*1024**2,s.local+22);buf.writeUInt32LE(33*1024**2,s.central+24);},/too large/],
    [(buf,s)=>{buf.writeUInt16LE(81,s.central+10);},/archive/]
  ]) {
    await assert.rejects(load(zip(data,{...kind,edit:(buf,offsets,end)=>edit(buf,offsets[path],end)})),expected);
  }
  const error=await page.evaluate(async()=>{
    try {await CWReader.open(new ArrayBuffer(10*1024*1024+1),'zh');} catch (e) {return e.message;}
  });
  assert.match(error,/10 MB/);
});

test('Excel escape sequences distinguish lowercase x from literal uppercase X',async()=>{
  for (const [raw,expected] of [['_X0041_','_X0041_'],['_x005F_X0041_','_X0041_'],
    ['_x005F_x0041_','_x0041_'],['_x0041_','A'],['_x005F_x005F_x005F_x000D_','_x005F_x000D_'],
    ['_x005F_x000D__X0041_','_x000D__X0041_']]) {
    const data=fixture('<row><c t="str"><v>'+raw+'</v></c><c t="s"><v>0</v></c>'+
      '<c t="inlineStr"><is><t>'+raw+'</t></is></c></row>',{strings:'<si><t>'+raw+'</t></si>'});
    data['xl/workbook.xml']=data['xl/workbook.xml'].replace('装箱 &amp; SKU',raw);
    const wb=await load(zip(data));
    assert.equal(wb.sheets[0].name,expected);
    assert.deepEqual(wb.rows,[[expected,expected,expected]]);
  }
});

test('sparse coordinates, cell and sheet limits, and large shared string tables',async()=>{
  const result=await read('<row r="25000"><c r="KN25000"><v>8</v></c></row>',{},{},{summary:true});
  assert.equal(result.length,25000);
  assert.deepEqual(result.first,[]);
  assert.equal(result.last.length,300);
  assert.equal(result.last.at(-1),8);
  await assert.rejects(read('<row r="25001"><c><v>1</v></c></row>'),/25,000/);
  await assert.rejects(read('<row><c r="KO1"><v>1</v></c></row>'),/300 columns/);
  await assert.rejects(read('<row><c t="str"><v>'+'A'.repeat(32768)+'</v></c></row>'),/32,767/);
  const strings='<si><t>sku</t></si>'.repeat(40000)+'<si><t>00017</t></si>';
  const large=await read('<row><c t="s"><v>40000</v></c></row>',{strings});
  assert.deepEqual(large.rows,[['00017']]);
});

test('25,000 rows with 300,000 cells import fully; no silent truncation above the limit',async()=>{
  const full='<row>'+'<c><v>17</v></c>'.repeat(12)+'</row>';
  const result=await read(full.repeat(25000),{},{},{summary:true});
  assert.equal(result.length,25000);
  assert.deepEqual(result.first,Array(12).fill(17));
  assert.deepEqual(result.last,Array(12).fill(17));
  assert.deepEqual(result.notes,[]);
  await assert.rejects(read(full.repeat(24999)+'<row>'+'<c><v>7</v></c>'.repeat(13)+'</row>'),/300,000/);
});
