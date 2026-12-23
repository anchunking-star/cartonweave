// node --test tests/matching.test.cjs
// Exercises the browser scripts together without a DOM, browser or packages.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const source = ['import','core','demo'].map(f =>
  readFileSync(join(__dirname,'../src',f+'.js'),'utf8')
).join('\n');
const { CWImport: I, CWCore: C, CWDemo: D } =
  runInNewContext(source+'\n;({CWImport,CWCore,CWDemo})',{TextDecoder});

function table(input, kind, override) {
  const rows = typeof input==='string' ? I.parseText(input) : input;
  const detected = I.detect(rows,kind);
  return {...detected, rows, map:{...detected.map,...override}};
}
function check(pack, order, {pmap, omap, ...options} = {}) {
  return C.run({...options, pack:table(pack,'pack',pmap),
    order:order ? table(order,'order',omap) : null});
}
const p = '箱号,SKU,数量\n', o = 'SKU,数量\n';
const pp = '采购单号,箱号,SKU,数量\n', po = '采购单号,SKU,数量\n';

for (const lang of ['zh','en']) for (const balanced of [false,true]) {
  test(lang+' demo, balanced='+balanced, () => {
    const data = D.sample(lang,balanced);
    const r = check(data.pack,data.order,{lang});
    assert.deepEqual({...r.stat},{
      units:192,cartons:8,mixed:6,skus:3,gross:62,net:57.4,volume:0.4176,
      ordered:192,short:balanced?0:4,over:balanced?0:4,diffs:balanced?0:4,
      errors:0,warnings:0,extra:0,rangeRows:5
    });
    assert.ok(r.byPO && !r.byBox);
    assert.ok(r.groups.some(g=>g.sku==='00104' && g.ordered===48));
    assert.equal(r.issues.length,0);
  });
}

test('CSV rejects extra fields that would silently shift or truncate quantities', () => {
  for (const input of [
    p+'C1,S,1,000',
    '箱号,SKU,品名,数量\nC1,S,Card,1,12',
    'Company\n箱号;SKU;数量\nC1;S;1;2',
    '箱号\tSKU\t数量\nC1\tS\t1\t2'
  ]) {
    const r = check(input,o+'S,1');
    assert.ok(r.stat.errors>0,input);
    assert.equal(r.stat.units,0);
  }
  assert.ok(check(p+'C1,S,1',o+'S,1,000').stat.errors>0);
  assert.ok(check(p+'C1,S,"1,000"').stat.errors>0);
  assert.throws(()=>I.parseText(p+'C1,"S,12'));
});

test('CSV handles title rows, quoted newlines, trailing blanks and optional fields', () => {
  const r = check('\ufeffTitle\r\nCarton,SKU,Name,Qty,Note\r\n'+
    'C1,"A,1","Large, ""blue""\nshirt",3\r\nC2,B,Cup,4,,', 'SKU,Units\n"A,1",3\nB,4');
  assert.equal(r.stat.errors,0);
  assert.equal(r.stat.diffs,0);
  assert.equal(r.stat.units,7);
  assert.equal(r.actual[0].row,3);
  // A spreadsheet can have extra populated columns with no header.
  assert.equal(check([['箱号','SKU','数量'],['C1','A',2,'']]).stat.units,2);
});

test('PO × SKU catches offsetting shortages and overages under common headings', () => {
  for (const heading of ['采购单编号','客户PO','采购单号(PO)','订单编号','採購單號','Customer PO #','P.O. No.']) {
    const r = check(heading+',箱号,SKU,数量\nA,C1,S,2\nB,C2,S,4',
      heading+',SKU,数量\nA,S,4\nB,S,2');
    assert.ok(r.byPO,heading);
    assert.equal(r.stat.errors,0,heading);
    assert.equal(r.stat.diffs,2,heading);
    assert.equal(r.stat.short,2);
    assert.equal(r.stat.over,2);
    assert.equal(r.groups[0].state,'short');
    assert.equal(r.groups[1].state,'over');
  }
});

test('PO × carton × SKU distinguishes a wrong carton even if totals match', () => {
  const pack = pp+'A,C1,S,2\nA,C2,S,4';
  const r = check(pack,'采购单号,箱号(CTN),SKU,数量\nA,C1,S,4\nA,C2,S,2');
  assert.ok(r.byPO && r.byBox);
  assert.equal(r.stat.diffs,2);
  assert.equal(r.stat.short,2);
  const wrong = check(pp+'A,C1,S,2','PO,CTN No.,SKU,Units\nA,C2,S,2');
  assert.deepEqual(Array.from(wrong.groups,g=>g.state),['extra','missing']);
  const combined = check(pack,po+'A,S,6');
  assert.ok(!combined.byBox);
  assert.equal(combined.stat.diffs,0);
});

test('PO omission, ambiguous links and multiple item codes never produce a quiet pass', () => {
  const pack = pp+'A,C1,S,2';
  assert.ok(check(pack,o+'S,2').stat.errors>0);
  const aggregate = check(pack,o+'S,2',{ignorePO:true});
  assert.equal(aggregate.stat.errors,0);
  assert.ok(aggregate.stat.warnings>0);
  const conflict = check('订单号,PO,箱号,SKU,数量\nA,F,C1,S,2',
    '订单号,PO,SKU,数量\nB,G,S,2');
  assert.ok(!conflict.byPO && conflict.stat.warnings>=2);
  assert.ok(check(p+'C1,S,2','箱号,Carton,SKU,数量\nC3,C4,S,2').stat.warnings>0);
  assert.ok(check(p+'C1,S,2','仓库箱号,SKU,数量\nC2,S,2').stat.warnings>0);
  assert.ok(check('CTN,SKU,Qty\n10,S,2',o+'S,2').stat.warnings>0);
  assert.ok(check('箱号,SKU,卖家SKU,数量\nC1,A,S1,2',
    'SKU,卖家SKU,数量\nA,S2,2').stat.warnings>0);
});

test('order duplicates remain visible when comparing across POs', () => {
  const r = check(pp+'A,C1,S,2\nB,C2,S,4',po+'A,S,4\nB,S,2',{ignorePO:true});
  assert.equal(r.groups.length,1);
  assert.equal(r.stat.diffs,0);
  assert.equal(r.stat.ordered,6);
  assert.ok(r.issues.some(i=>i.source==='order' && i.row==='2, 3'));
  assert.equal(r.matrix.length,2);
});

test('shared carton across POs counts once, with a notice and separate PO totals', () => {
  const r = check('PO,Carton,SKU,Qty,Gross kg\nA,C1,S,2,5\nB,C1,S,3,5',po+'A,S,2\nB,S,3');
  assert.equal(r.stat.cartons,1);
  assert.equal(r.stat.gross,5);
  assert.equal(r.stat.units,5);
  assert.equal(r.stat.diffs,0);
  assert.equal(r.groups.length,2);
  assert.ok(r.issues.some(i=>i.level==='warn' && i.box==='C1'));
});

test('unit mapping distinguishes counts from units of measure', () => {
  for (const kind of ['pack','order']) {
    assert.ok(I.fields(kind).includes('unit'));
    assert.equal(I.identify(['SKU','Units'],kind).map.qty,1);
    assert.equal(I.identify(['SKU','Qty','Units'],kind).map.unit,2);
  }
  assert.equal(I.label('unit','zh'),'计量单位');
  for (const name of ['单位','计量单位','单位(PCS)','UOM','Units','Unit of measure']) {
    const head = 'Carton,SKU,Qty,'+name+'\nC1,S,5,';
    for (const u of ['件','EA','pcs','Pieces','个']) {
      const r = check(head+u,'SKU,数量,单位\nS,5,件');
      assert.equal(r.stat.errors+r.stat.warnings+r.stat.diffs,0,name+' '+u);
    }
    for (const u of ['箱','CTN','kg','套','pair']) {
      const r = check(head+u,o+'S,5');
      assert.ok(r.stat.errors>0,u);
      assert.equal(r.stat.units,0);
    }
    assert.ok(check(head,o+'S,5').stat.warnings>0);
    assert.ok(check(head+'箱',o+'S,5',{pmap:{unit:-1}}).stat.warnings>0);
  }
  assert.ok(check(p+'C1,S,5','SKU,Qty,UOM\nS,5,CTN').stat.errors>0);
  assert.ok(check(p+'C1,S,5','SKU,Qty,单位(箱)\nS,5,件').stat.errors>0);
  assert.equal(check('箱号,SKU,Units/CTN\nC1-C2,S,5').stat.units,10);
});

test('carton ranges preserve prefixes, fullwidth labels and leading zeroes', () => {
  for (const id of ['C001-003','C001-C003','C001 ~ C003','C001至C003','C001 to C003','C001..003']) {
    assert.deepEqual([...C.cartons(id)],['C001','C002','C003'],id);
  }
  for (const id of ['C-001~003','C-001 - C-003','C-001～C-003']) {
    assert.deepEqual([...C.cartons(id)],['C-001','C-002','C-003'],id);
  }
  assert.deepEqual([...C.cartons('Ｃ０１－Ｃ０３')],['Ｃ０１','Ｃ０２','Ｃ０３']);
  assert.deepEqual([...C.cartons('001–003')],['001','002','003']);
  assert.deepEqual([...C.cartons('PK-003')],['PK-003']);
  assert.deepEqual([...C.cartons('A01-A03',true)],['A01-A03']);
});

test('malformed carton ranges and dates are not silently counted as one', () => {
  for (const id of ['C01-C03(3箱)','C01-C02-C03','C01-C03 / C07','A3-A1','A1-B2',
    'A01~A03B','A1, A2','A1/A3','C-01:C-03','C1-C03','1-20001','2026-12-23','12/23/26']) {
    assert.equal(C.cartons(id),null,id);
  }
});

test('range basis follows each sheet independently and rejects uneven totals', () => {
  const each = '箱号,SKU,每箱件数\nC1-C3,S,2';
  const total = '箱号,SKU,数量（行合计）\nC1-C3,S,6';
  const r = check(each,total,{orderMode:'total'});
  assert.equal(r.stat.errors+r.stat.warnings+r.stat.diffs,0);
  assert.equal(r.stat.units,6);
  assert.deepEqual(Array.from(r.orderItems,l=>l.qty),[2,2,2]);
  assert.ok(check(total).stat.errors>0);
  assert.ok(check(each,null,{qtyMode:'total'}).stat.errors>0);
  assert.ok(check(p+'C1-C3,S,7',null,{qtyMode:'total'}).stat.errors>0);
  const generic = check(p+'C1-C3,S,2',o+'S,6');
  assert.equal(generic.stat.units,6);
  assert.ok(generic.stat.warnings>0);
});

test('overlapping ranges, duplicate records and carton number gaps are flagged', () => {
  const r = check('箱号,SKU,每箱数量\nC1-C3,S,2\nC2,S,1',o+'S,7');
  assert.equal(r.stat.units,7);
  assert.equal(r.stat.cartons,3);
  assert.equal(r.matrix[0].cells.get('C2'),3);
  assert.ok(r.issues.some(i=>i.level==='warn' && i.row===3 && i.box==='C2'));
  const gaps = check(p+'C01,S,1\nC1,S,1\nC3,S,1');
  assert.equal(gaps.stat.cartons,3);
  assert.equal(gaps.stat.warnings,2);
});

test('manual metric mapping cannot multiply row totals or mislabel grams as kg', () => {
  for (const heading of ['毛重（克）','毛重合计（kg）','总毛重','Gross lb','Total GW kg']) {
    const r = check('箱号,SKU,每箱件数,'+heading+'\nC1-C3,S,6,12',null,{pmap:{gross:3}});
    assert.ok(r.stat.errors>0,heading);
    assert.equal(r.stat.gross,null);
  }
  for (const heading of ['长（米）','Length mm','Length (in)']) {
    assert.ok(check('箱号,SKU,数量,'+heading+'\nC1,S,2,61',null,{pmap:{l:3}}).stat.errors>0,heading);
  }
  assert.ok(check('箱号,SKU,数量（箱）\nC1,S,6',null,{pmap:{qty:2}}).stat.errors>0);
  const ok = check('箱号,SKU,数量,单箱毛重(公斤),Length in cm,宽厘米,高厘米\nC1,S,6,5,10,20,30',
    null,{pmap:{l:4}});
  assert.equal(ok.stat.errors,0);
  assert.equal(ok.stat.gross,5);
  assert.equal(ok.stat.volume,0.006);
});

test('missing and conflicting measurements withhold totals', () => {
  const head = '箱号,SKU,数量,单箱毛重(kg),净重(kg)\n';
  const missing = check(head+'C1,S,2,5,4\nC2,T,3,,4');
  assert.equal(missing.stat.gross,null);
  assert.equal(missing.stat.net,8);
  assert.ok(missing.stat.warnings>0);
  const conflict = check(head+'C1,S,2,5,4\nC1,T,3,6,4\nC1,U,2,5,4');
  assert.equal(conflict.stat.gross,null);
  assert.equal(conflict.stat.net,4);
  assert.ok(conflict.stat.errors>0);
  assert.ok(check(head+'C1,S,2,3,4').stat.errors>0);
});

test('subtotals, empty keys, reused columns and imprecise numeric IDs fail closed', () => {
  for (const row of ['合计,C1,S,2','A,Subtotal,S,2','A,C1,合计：,2',
    'A,C1,Grand total,2',',C1,S,2','A,,S,2','A,C1,,2','A,C1,#REF!,2']) {
    const r = check(pp+row);
    assert.ok(r.stat.errors>0,row);
    assert.equal(r.stat.units,0);
  }
  assert.ok(check(p+'C1,S,2',null,{pmap:{box:1}}).stat.errors>0);
  assert.ok(check([['Carton','SKU','Qty'],['C1',1e15,2]]).stat.errors>0);
  assert.ok(check('箱号,SKU,数量\n\n').stat.errors>0);
  assert.equal(check(p+'C1,001,1',o+'1,1').stat.diffs,2);
});

test('quantities require positive integer pieces and preserve decimal precision', () => {
  for (const q of ['2²','②','0','-1','1.2','1e3','1,000','100000001','2 pcs']) {
    assert.ok(Number.isNaN(C.decimal(q,'qty')),q);
  }
  assert.equal(C.decimal('２３．０','qty'),23);
  assert.equal(C.decimal(1+1e-15,'qty'),1);
  assert.equal(C.decimal('100000000','qty'),100000000);
  assert.equal(C.decimal('2.3000','gross'),2.3);
  assert.ok(Number.isNaN(C.decimal('2.3001','gross')));
  assert.ok(Number.isNaN(C.decimal('2.301','w')));
  assert.equal(C.decimal('','qty'),null);
});

test('control characters never appear in displayed issues', () => {
  for (const input of [
    p+'C\u00011,S,1',p+'C1,S\u202eX,1',p+'C1,"A\nB",1',
    '箱号,SKU,数量,毛重\u0002（克）\nC1,S,1,2'
  ]) {
    const r = check(input,null,input.includes('毛重')?{pmap:{gross:3}}:{});
    assert.ok(r.stat.errors>0,input);
    for (const issue of r.issues) {
      assert.doesNotMatch(Object.values(issue).join(''),/[\u0000-\u001f\u007f-\u009f\u202e]/);
    }
  }
});

test('a late error stays in the displayed list even when warnings fill the limit', () => {
  const r = check(p+'C1,S,1\n'.repeat(805)+'C1,S,0');
  assert.equal(r.stat.errors,1);
  assert.ok(r.stat.extra>0);
  assert.ok(r.issues.some(i=>i.level==='error' && i.row===807));
  assert.equal(r.issues.length+r.stat.extra,r.stat.errors+r.stat.warnings);
});

test('separate metric units never silently change scale', () => {
  for(const [weight,size] of [['重量单位','尺寸单位'],['Weight UOM','Dimension Unit'],['Weight Unit','Dimensions UOM'],['重量單位','長度單位']]){
    const header=['箱号','SKU','数量','毛重','净重',weight,'长','宽','高',size];
    for(const [u,v] of [['g','mm'],['lb','cm'],['kg','in']]){
      const r=check([header,['C1','X',2,4800,4600,u,500,400,300,v]],o+'X,2');
      assert.ok(r.stat.errors>0,header+' '+u+' '+v);
      assert.equal(r.stat.gross,null);
      assert.equal(r.stat.volume,null);
    }
    const ok=check([header,['C1','X',2,4.8,4.6,'kg',50,40,30,'cm']],o+'X,2');
    assert.equal(ok.stat.gross,4.8);
    assert.equal(ok.stat.volume,0.06);
    assert.equal(ok.stat.warnings+ok.stat.errors,0);
    const skip=check([header,['C1','X',2,4800,4600,'g',500,400,300,'mm']],null,{pmap:{gross:-1,net:-1,l:-1,w:-1,h:-1}});
    assert.equal(skip.stat.errors,0);
    assert.equal(skip.stat.volume,null);
  }
});

test('the physical count must agree with the carton IDs in each row', () => {
  for(const label of ['箱数','箱数(CTNS)','Carton Count','No. of cartons','CTNS','Boxes']){
    const head='箱号,SKU,每箱件数,'+label+',毛重\n';
    const r=check(head+'C001,A,12,3,10',o+'A,12');
    assert.ok(r.stat.errors>0,label);
    const good=check(head+'C001~C003,A,12,3,10',o+'A,36');
    assert.equal(good.stat.units,36);
    assert.equal(good.stat.gross,30);
    assert.equal(good.stat.diffs+good.stat.errors,0);
  }
});

test('more explicit carton, purchase order and product identifiers', () => {
  for(const col of ['C/No.','C NO','CTN ID','Case Number']){
    const r=check(p+'C1,A,2\nC2,B,4',col+',SKU,Qty\nC2,A,2\nC1,B,4');
    assert.ok(r.byBox,col);
    assert.equal(r.stat.diffs,4);
  }
  for(const col of ['PO# (Customer)','客户PO号码','PO (buyer)','采购PO']){
    const r=check(col+',箱号,SKU,数量\nA,C1,S,2\nB,C2,M,2',col+',SKU,数量\nB,S,2\nA,M,2');
    assert.ok(r.byPO,col);
    assert.equal(r.stat.diffs,4);
  }
  assert.ok(check(p+'C1,S,1','SKU,EAN,Qty\nS,000111,1').stat.warnings>0);
});

test('quantity unit columns and bracketed non-piece counts are checked', () => {
  for(const unit of ['Qty UOM','出库单位','基本单位','销售单位','Order UOM','Sales Unit','Unit of Qty','Measure Unit']){
    assert.ok(check('箱号,SKU,数量,'+unit+'\nC1,A,3,箱',o+'A,3').stat.errors>0,unit);
  }
  for(const header of ['Qty (cases)','Qty (DOZ)','Qty (packs)','数量[箱]','数量（箱/CTN）','数量(打)']){
    assert.ok(check('箱号,SKU,'+header+'\nC1,A,3',o+'A,3',{pmap:{qty:2}}).stat.errors>0,header);
  }
  assert.equal(check('箱号,SKU,Qty/CTN\nC1~C3,A,3',o+'A,9').stat.errors,0);
  assert.ok(check(p+'C1~C2,S,1',o+'S,1',{literal:true}).stat.warnings>0);
});

test('cross-check quantity per carton and total regardless of the chosen primary column', () => {
  for(const lang of ['zh','en']){
    const header=lang==='zh'?['箱号','SKU','每箱件数','行合计件数']:['Carton','SKU','Qty/CTN','Total Qty'];
    for(const qty of [2,3]){
      const qtyMode=qty===2?'each':'total';
      const selected={pmap:{qty},qtyMode,lang};
      const bad=check([header,['C001~C003','A',12,24]],o+'A,'+(qty===2?36:24),selected);
      assert.ok(bad.stat.errors>0);
      assert.equal(bad.stat.units,0);
      const good=check([header,['C001~C003','A',12,36]],o+'A,36',selected);
      assert.equal(good.stat.units,36);
      assert.equal(good.stat.errors+good.stat.warnings+good.stat.diffs,0);
      const order=check(p+'C1,S,3',[header,['C1','S',3,4]],{omap:{qty},orderMode:qtyMode});
      assert.ok(order.stat.errors>0);
      const blank=check([header,['C1','A',12,null]],o+'A,12',{pmap:{qty:2}});
      assert.ok(blank.stat.warnings>0);
    }
  }
});

test('box-level replenishment plan can expose four misallocations despite all totals matching',()=>{
  const header=['*箱号','*商品SKU（请输入已通过审核的商品SKU）','*数量','单价（未填写默认为0）'];
  const plan=[header,[1,'AA',50,1],[1,'BB',25,1],[2,'BB',25,1],[2,'CC',50,1]];
  const packed=[header,[1,'AA',45,1],[1,'BB',30,1],[2,'AA',5,1],[2,'BB',20,1],[2,'CC',50,1]];
  const r=check(packed,plan);
  assert.equal(r.stat.errors+r.stat.warnings,0);
  assert.equal(r.stat.units,150);
  assert.ok(r.cartons.every(b=>b.units===75));
  assert.equal(r.stat.diffs,4);
  assert.equal(r.stat.short,10);
  assert.equal(r.stat.over,10);
  const simple=check(packed,[['SKU','Quantity'],['AA',50],['BB',50],['CC',50]]);
  assert.equal(simple.stat.diffs,0);
});
