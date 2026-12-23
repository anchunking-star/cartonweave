// Text import, header recognition and column mapping. No files leave the page.
const CWImport = (() => {
  const labels = {
    po: ['采购单号','PO'], box: ['箱号','Carton ID'], sku:['商品编码','SKU'],
    qty:['数量','Quantity'], unit:['计量单位','Unit / UOM'],
    gross:['单箱毛重 kg','Gross kg / box'], net:['单箱净重 kg','Net kg / box'],
    l:['长 cm','Length cm'], w:['宽 cm','Width cm'], h:['高 cm','Height cm'],
  };
  const aliases = {
    po:'po|po no|po number|PO#|p/o|p.o. no.|po id|po ref|po num|po nbr|customer po|customer po no|customer po number|buyer po|order|order id|order no|order number|purchase order|purchase order id|purchase order number|purchase order no|客户订单|客户订单号|客户订单编号|客户单号|客户PO|客户PO号|客户PO编号|客户采购单号|客户采购订单号|买方PO|单号|订单|订单编号|订单号|订单号码|采购单|采购单号|采购单编号|采购订单号|采购订单|采购订单编号|合同号|po号|po编号|po单号|pi no|採購單號|採購訂單號|訂單號',
    box:'箱号|外箱号|箱号范围|箱子编号|箱编号|箱序号|箱码|箱号ctnno|箱唛号|箱序|箱子号|箱号段|箱號|外箱號|箱號範圍|箱号区间|纸箱号|箱号编号|carton|carton number|carton no|ctn no|ctn nos|carton nos|carton id|ctn|box|box id|box no|box number|package no|carton range|case no|package id|carton no range|box label|ctn id|ctn number|ctn range|box range',
    unit:'单位|计量单位|单元单位|计数单位|数量单位|产品单位|包装单位|货品单位|商品单位|装箱单位|出货单位|單位|計量單位|unit|unit of measure|units of measure|unit of measurement|uom|u/m|uom code|qty unit|quantity unit|order unit|product unit|packing unit|unit uom',
    sku:'sku|sku id|sku no|sku code|merchant sku|seller sku|product code|part no|part number|item|item code|item no|item number|item sku|product sku|sellerSKU|product id|article no|product no|model no|barcode|upc|ean|条形码|条码|产品编码|产品代码|货品编码|商品编码|货号|品号|商品号|卖家sku|商家编码|型号|款号|料号|货品编号|产品编号|商品sku|商品代码|产品sku|sku编码|编码|库存单位',
    qty:'qty|quantity|数量|件数|产品数量|units|pcs|quantity pcs|qty pcs|qty per carton|pcs per box|pieces per box|units per box|qty box|qty per box|units per carton|qty/ctn|qty/ctn pcs|pcs per carton|pcs ctn|units ctn|pcs carton|pcs box|qty carton|units carton|qty per ctn|装箱数量|装箱数|实发数量|装箱件数|单箱件数|单箱数量|每箱件数|每箱数量|每箱装量|实装数量|实装件数|每箱装数|装箱量|每箱数量pcs|数量pcs|装箱数pcs|每箱|packed|packed units|packed qty|packed quantity|shipped|shipped qty|shipped units|pieces|qty shipped|expected quantity|ordered units|expected units|expected qty|qty ordered|ordered|order qty|ordered qty|order quantity|ordered quantity|expected|po qty|应发|应装|应发数量|应发件数|需求数量|应装数量|应装件数|订单件数|订单数量|下单数量|订购数量|采购数量|出货数量|发货数量|实发件数|计划数量|行合计件数|总数|总件数|总数量|合计数量|total qty|total units|total quantity|total pcs',
    gross:'毛重|毛重量|毛重kg|毛重kgs|毛重千克|每箱毛重|每箱毛重kg|整箱毛重|整箱毛重kg|单箱毛重|单箱毛重kg|单箱毛重kgs|单箱毛重千克|箱重|箱重kg|gross|gross kg|gross kgs|gw|gw kg|gw kgs|gw ctn|gw kg ctn|gw ctn kg|g w per ctn kg|gross weight|gross weight kg|gross kg box|gross weight kgs|gross weight kg per carton|gross weight per carton kg|box weight kg|carton weight kg',
    net:'净重|净重量|净重kg|净重kgs|净重千克|每箱净重|每箱净重kg|整箱净重|整箱净重kg|单箱净重|单箱净重kg|单箱净重kgs|单箱净重千克|net|net kg|net kgs|nw|nw kg|nw kgs|nw ctn|nw kg ctn|nw ctn kg|n w per ctn kg|net weight|net weight kg|net kg box|net weight kgs|net weight kg per carton|net weight per carton kg',
    l:'l|长|长度|箱长|长cm|长厘米|长度cm|箱长cm|l cm|length|length cm|carton length cm|box length cm',
    w:'w|宽|宽度|箱宽|宽cm|宽厘米|宽度cm|箱宽cm|w cm|width|width cm|carton width cm|box width cm',
    h:'h|高|高度|箱高|高cm|高厘米|高度cm|箱高cm|h cm|height|height cm|carton height cm|box height cm'
  };
  const norm = v => String(v ?? '').normalize('NFKC').toLowerCase().replace(/[\s.,:()_/#\\\-\[\]*]+/g,'');
  const lists = Object.fromEntries(Object.entries(aliases).map(([k,v])=>[k,new Set(v.split('|').map(norm))]));
  for(const s of ['总计数量','数量合计','行总件数','行总数量','行合计','合计件数','合计数量','数量（行合计）','每箱装箱数','line total','line qty','qty total','quantity total','total pieces','数量(件)','件数(PCS)','units per ctn','qty units','quantity units','units per case','qty per case']) lists.qty.add(norm(s));
  for(const [field,name] of [['gross','毛重'],['net','净重']]) {
    for(const prefix of ['','每箱','单箱','整箱']) {
      for(const unit of ['公斤','千克']) lists[field].add(prefix+name+unit);
    }
  }
  // Only join equivalent labels. A bilingual heading like "箱号 (CTN)"
  // is not a reason to match an unrelated heading like "箱数 (CTN)".
  function matches(field, key) {
    const list=lists[field];
    if(list.has(key)) return true;
    if(field==='unit' && /^(?:计量单位|单位|unit|uom)(?:件|个|箱|kg|pcs?|ea|ctns?|cartons?)$/.test(key)) return true;
    const parts=key.match(/^([\u3400-\u9fff]+)([a-z]+)$/) || key.match(/^([a-z]+)([\u3400-\u9fff]+)$/);
    return !!(parts && list.has(parts[1]) && list.has(parts[2]));
  }
  for(const heading of ['C/NO.', 'C Nos', 'C/No. range', 'Carton #', 'Carton label', 'Case number', '箱号起止', '外箱编号']) lists.box.add(norm(heading));
  for(const heading of ['客户PO号码','客户采购号','客户采购单号码','采购单号码','采购订单号码','买家PO号','客户订单号码','客户订单编号','客户 PO No.','Cust PO','Cust PO #','Client PO','Buyer PO No.']) lists.po.add(norm(heading));
  for(const heading of ['PO# (Customer)','PO (buyer)','采购PO','采购PO号','客户采购明细号','客户采购编号','客户PO编号','客户 PO number','Customer Order Number','Customer Order ID','客户PO号码']) lists.po.add(norm(heading));
  for(const heading of ['出库单位','入库单位','基本单位','基础单位','销售单位','发货单位','采购单位','订货单位','下单单位','订单单位','装运单位','数量计量单位','UOM Qty','UOM (quantity)','Qty UOM','Quantity UOM','Sales UOM','Order UOM','Sales Unit','Unit of Qty','Unit of Quantity','Measure Unit','Base Unit','Base UOM','Units of Measurement','Order Unit of Measure','Unit of Measurement (UOM)']) lists.unit.add(norm(heading));
  lists.sku.add(norm('商品SKU（请输入已通过审核的商品SKU）'));
  for(const heading of ['Total of line','Line total units','Total quantity (pcs)','Total qty (pcs)','行总件数','行合计数量','行合计件数','合计数量(件)','每箱件数(件)','每箱数量(件)','件数/箱','每箱件数(PCS)','QTY per carton (pcs)']) lists.qty.add(norm(heading));
  // These columns constrain the measurements. Never treat a row with 3
  // cartons, or with grams instead of kg, as one carton measured in kg.
  function supplementary(headers) {
    const columns=[];
    headers.forEach((value,i)=>{
      const h=norm(value);
      const mark=(kind,targets=[])=>columns.push({i,kind,targets});
      if(matches('qty',h) && isEach(h))return mark('each');
      if(matches('qty',h) && isTotal(h))return mark('total');
      if(/^(?:总?箱数|总?箱數|箱数量|箱子数量|箱数合计|包装箱数|外箱数|箱数ctns?|(?:noof|numberof|total)?(?:cartons|boxes|ctns|cases)|(?:carton|box|ctn|case)s?(?:amount|count|qty|quantity))$/.test(h))return mark('count');
      const short=h.replace(/(?:计量单位|計量單位|计重单位|单位|單位|unitsofmeasure|unitofmeasure|uom|units?)/g,'');
      if(short===h)return;
      const key=short.replace(/^(?:carton|package|box|ctn|外箱|单箱|整箱|包装)/,'');
      if(/^(?:净重|淨重|net(?:weight|wt)?|nw)$/.test(key))return mark('kg',['net']);
      if(/^(?:毛重|gross(?:weight|wt)?|gw)$/.test(key))return mark('kg',['gross']);
      if(/^(?:重量|计重|质量|称重|重|毛净重|weight|weights|wt|mass|weight重量|重量weight)$/.test(key)||/^(?:计重单位|重量单位|重量單位)/.test(h))return mark('kg',['gross','net']);
      if(/^(?:长宽高|长|宽|高|长度|宽度|高度|尺寸|长度尺寸|规格|長度|體積尺寸|尺寸dimension|dimension尺寸|dimensions?|dims?|size|length|width|height|lwh|lxwxh|measurement|distance)$/.test(key)||/^(?:尺寸单位|尺寸單位)/.test(h))return mark('cm',['l','w','h']);
    });
    return columns;
  }
  const limits = { rows:25000, cols:300, filled:300000, bytes:10*1024*1024 };
  function fields(kind) { return kind==='pack'?Object.keys(labels):['po','box','sku','qty','unit']; }
  function mandatory(kind) { return kind==='pack'?['box','sku','qty']:['sku','qty']; }
  function label(f,lang) { return f==='sku'?'SKU':labels[f][lang==='zh'?0:1]; }
  function col(i) {
    let s=''; for(++i;i;i=Math.floor((i-1)/26)) s=String.fromCharCode(65+(i-1)%26)+s;
    return s;
  }
  function identify(row,kind) {
    const keys = row.map(norm);
    const map = {}, conflicts=[];
    // "Units" can be the count by itself, or the unit of measure beside Qty.
    const unitsAreUOM=keys.includes('units') && keys.some(k=>k!=='units' && matches('qty',k))
      && !keys.some(k=>matches('unit',k));
    for(const f of fields(kind)) {
      let candidates=[];
      keys.forEach((key,i)=>{
        const candidate=(key==='units' && unitsAreUOM) ? f==='unit' : matches(f,key);
        if(candidate) candidates.push(i);
      });
      if (f==='sku' && candidates.length>1) {
        const direct=candidates.filter(i=>keys[i]==='sku');
        if(direct.length===1) candidates=direct;
      }
      map[f]= candidates.length===1?candidates[0]:-1;
      if(candidates.length>1) conflicts.push(f);
    }
    return {map,conflicts};
  }
  function detect(rows,kind,head) {
    let best;
    const must=mandatory(kind);
    for (let i=head??0;i<Math.min(rows.length,(head??99)+1);i++){
      const row=rows[i]||[], guess=identify(row,kind);
      const score=fields(kind).reduce((sum,f)=>sum+((guess.map[f]>=0||guess.conflicts.includes(f))?(must.includes(f)?10:1):0),0);
      if(!best || score>best.score) best={head:i,...guess,score};
      if(score>=30 && kind==='pack') break;
    }
    return best||{head:0,...identify([],kind),score:0};
  }
  const isEach = s=>/每箱|单箱|每外箱|^件数箱$|(?:per|pcs|pieces|units|quantity|qty)(?:carton|ctn|box|case)/.test(norm(s));
  const isTotal = s=>!isEach(s) && /total|合计|总计|总数|总件数|总数量|行总|lineqty|linequantity/.test(norm(s));
  function delimiterOf(s) {
    const hits={'\t':0,',':0,';':0}; let quote=false,lines=0;
    for(let i=0;i<Math.min(s.length,60000) && lines<24;i++){
      const c=s[i];
      if(c==='"') quote=!quote;
      if(quote) continue;
      if(c==='\n') lines++;
      if(Object.hasOwn(hits,c)) hits[c]++;
    }
    if(hits['\t'])return '\t';
    return hits[';']>hits[',']?';':',';
  }
  function parseText(raw,lang='en',delim) {
    const tr=(zh,en)=>lang==='zh'?zh:en;
    if(raw.length>limits.bytes) throw Error(tr('文本太长，请分批检查。','Split the text into smaller batches.'));
    const text = raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
    if(!text.trim()) throw Error(tr('未找到表格，请粘贴含表头的数据。','Paste data including a header row.'));
    if(/[\u0000\ufffd]/u.test(text)) throw Error(tr('无法正确读取文本。请另存为 UTF-8 CSV。','Save a fresh copy as UTF-8 CSV.'));
    const sep=delim || delimiterOf(text);
    let quote=false, ended=false, token='', row=[], rows=[], filled=0;
    const bad=()=>Error(tr('引号未配对或分隔符异常，请检查第 ', 'Check quotes or delimiters in record ')+(rows.length+1));
    const big=()=>Error(tr('最多 25,000 行、300 列、30 万个非空单元格。','Limit: 25,000 rows, 300 columns and 300,000 nonempty cells.'));
    function put() {
      if(row.length>=limits.cols || (token && ++filled>limits.filled)) throw big();
      if(token.length>32767) throw Error(tr('单元格超过 32,767 个字符。','A cell exceeds 32,767 characters.'));
      row.push(token);token='';ended=false;
    }
    function endRow() {
      if(rows.length>=limits.rows) throw big();
      put();rows.push(row);row=[];
    }
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(quote) {
        if(c==='"') {
          if(text[i+1]==='"'){token+='"';i++}
          else {quote=false;ended=true}
        } else token+=c;
      } else if(c===sep) put();
      else if(c==='\n') endRow();
      else if(ended) { if(!/\s/.test(c)) throw bad() }
      else if(c==='"' && !token) quote=true;
      else token+=c;
    }
    if(quote)throw bad();
    if(token || ended || row.length) endRow();
    // The selected header can come after title rows. Check row widths against
    // that header in the reconciler, not here. Sparse XLSX rows need no mark.
    Object.defineProperty(rows,'textDelimiter',{value:sep});
    return rows;
  }
  function decode(bytes,lang) {
    const data=new Uint8Array(bytes);
    let enc=data[0]===0xff && data[1]===0xfe?'utf-16le':data[0]===0xfe && data[1]===0xff?'utf-16be':'utf-8';
    try { return {text:new TextDecoder(enc,{fatal:true}).decode(data),notes:[]}; }
    catch {
      try {
        return {text:new TextDecoder('gb18030',{fatal:true}).decode(data),
                notes:[lang==='zh'?'已按 GB18030 读取，请确认中文和编码。':'Decoded as GB18030. Check text and identifiers.']};
      } catch {throw Error(lang==='zh'?'请用 Excel 另存为 UTF-8 CSV。':'Save a copy as UTF-8 CSV in Excel.')}
    }
  }
  return { norm, fields, mandatory, label, col, identify, detect, supplementary, parseText, decode, isTotal, isEach, limits };
})();
