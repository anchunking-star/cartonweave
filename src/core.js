// Reconciliation rules are independent of the UI and of spreadsheet file formats.
const CWCore = (() => {
  const MAX_LINES=50000, MAX_BOXES=20000, MAX_ISSUES=800;
  const trim=x=>String(x??'').trim();
  const key=(...fields)=>JSON.stringify(fields);
  const controls=/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/u;
  const visible = s => String(s??'').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/gu,'�');
  const badId = s => !s || s.length>128 || controls.test(s) ||
    /^⟦|^#(?:N\/A|REF!|DIV\/0!|VALUE!|NAME\?|NUM!|NULL!|SPILL!|CALC!)$|^\d+(\.\d+)?e[+\-]\d+$/i.test(s);
  const subtotal = s=>/^(?:总计|合计|小计|总合计|總計|合計|小計|subtotal|grandtotal|total|total合计|合计total)$/.test(CWImport.norm(s));
  const pieceUnit = s=>/^(?:件|个|個|支|只|片|张|張|台|枚|根|颗|顆|粒|块|塊|pc|pcs|pce|pieces?|ea|each|units?|件pcs|pcs件|个pcs|pcs个)$/.test(CWImport.norm(s));
  // Compatibility normalization would turn 2² into 22. Only width varies here.
  const narrowDigits = s=>s.replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xfee0));
  const isDateLike=s=>/^\d{4}[-./]\d{1,2}[-./]\d{1,2}$|^\d{1,2}[-./]\d{1,2}[-./]\d{2,4}$/.test(s);
  const precision={gross:3,net:3,l:2,w:2,h:2,qty:0};
  function decimal(raw,field) {
    let s=narrowDigits(trim(raw)).replace(/．/g,'.');
    if(!s) return null;
    if(typeof raw==='number' && Number.isFinite(raw)) {
      const rounded=Number(raw.toFixed(precision[field]));
      if(Math.abs(rounded-raw) < 1e-10) s=String(rounded);
    }
    if(!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(s))return NaN;
    const tail=(s.split('.')[1]||'').replace(/0+$/,'');
    const n=Number(s), limit=field==='qty'?100000000:field==='net'||field==='gross'?1000000:10000;
    return tail.length<=precision[field] && n>0 && n<=limit?n:NaN;
  }
  function cartons(id,literal=false) {
    if(badId(id) || isDateLike(narrowDigits(id))) return null;
    if(literal) return [id];
    if(/[,，、;；]/.test(id))return null;
    // Keep exact prefix and digit width, including fullwidth labels pasted
    // from Chinese worksheets. Never reduce a malformed range to a single box.
    const digits=narrowDigits(id);
    const m=digits.match(/^([^\d~～〜至]*?)(\d+)\s*(?:[-–—－~～〜至]|\.\.|\s+to\s+)\s*([^\d~～〜至]*?)(\d+)$/i);
    if(!m) {
      if(/[~～〜至]|\.\.|\s+to\s+|\d\s*[-–—－]\s*\d/i.test(digits))return null;
      const series=digits.match(/^(\D*?)\d+\s*[/／:：+＋&＆]\s*(\D*?)\d+/);
      if(series && (!series[2] || series[1]===series[2]))return null;
      const possible=digits.match(/^(\D*?)\d+\s*[-–—－]\s*(.*)$/);
      if(possible && (!possible[2] || (possible[2].startsWith(possible[1]) && /^\d/.test(possible[2].slice(possible[1].length)))))return null;
      return [id];
    }
    const [,left,from,right,to]=m;
    if(right && right!==left) return null;
    const wide=/[０-９]/.test(id);
    if(wide && /\d/.test(id))return null;
    const a=Number(from),b=Number(to);
    if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a>b||b-a>=MAX_BOXES)return null;
    const pad=(from.length>1 && from.startsWith('0'))?from.length:0;
    if(to !== String(b).padStart(pad,'0'))return null;
    return Array.from({length:b-a+1},(_,i)=>{
      const num=String(i+a).padStart(pad,'0');
      return left+(wide?num.replace(/\d/g,c=>String.fromCharCode(c.charCodeAt(0)+0xfee0)):num);
    });
  }
  function run({pack,order=null,lang='en',ignorePO=false,literal=false,qtyMode='each',orderMode='each'}) {
    const z=(a,b)=>lang==='zh'?a:b;
    const issues=[],warningSlots=[]; let errors=0,warnings=0,extra=0,expanded=0,rangeRows=0;
    const boxes=new Map(), totals=new Map(), actual=[], orderItems=[], matrixRows=new Map();
    const expected=Boolean(order), byBox=expected && order.map.box>=0;
    const poPack=pack.map.po>=0, poOrder=expected && order.map.po>=0;
    const byPO=poPack && !ignorePO && (!expected||poOrder);
    const props=['gross','net','l','w','h'];
    let metrics=props.filter(f=>pack.map[f]>=0);
    function add(level,source,row,box,sku,text) {
      if(level==='error')errors++;else warnings++;
      let slot=issues.length;
      if(slot>=MAX_ISSUES){
        extra++;
        // Long runs of duplicate lines must not hide a later blocking error.
        if(level!=='error'||!warningSlots.length)return;
        slot=warningSlots.pop();
      }else if(level==='warn')warningSlots.push(slot);
      issues[slot]={level,source,row,box:visible(box).slice(0,256),sku:visible(sku).slice(0,128),text:visible(text).slice(0,512)};
    }
    function tableCheck(block,kind) {
      const {map,rows,head}=block;
      const entries=CWImport.fields(kind).filter(f=>map[f]>=0);
      if(CWImport.mandatory(kind).some(f=>!(map[f]>=0)) || new Set(entries.map(f=>map[f])).size!==entries.length ||
         entries.some(f=>!Number.isInteger(map[f])))
        add('error',kind,head+1,'','',z('请映射所有必填列，且每列只使用一次。','Map all required fields to distinct columns.'));
      if(!Number.isInteger(head)||head<0||!Array.isArray(rows[head])||rows.length<=head+1) {
        add('error',kind,'','','',z('表头下没有明细。','No rows below the header.'));
        return;
      }
      const headers=rows[head],recognized=CWImport.identify(headers,kind);
      const skipped=headers.filter((_,i)=>!entries.some(f=>map[f]===i)).map(CWImport.norm);
      const looksLike={
        po:/订单(?:号|编号)|采购单|采购订单|销售订单|销售单号|訂單號|採購單|purchaseorder|salesorder|order(?:id|no|ref|number)|^(?:buyer|cust(?:omer)?|client|customer|客户|买方|采购|外部)?po(?:$|号|编号|客户|buyer|customer|no|id|ref|num|code)/,
        box:/箱(?:号|號|码|编号|序|唛)|^(?:ctn|carton|box|case|package)(?:no|id|num|range|code|ref|label)/,
        unit:/^(?:计量单位|数量单位|計量單位|單位|uom|unitofmeasure|qtyunit|qtyuom|salesunit|productunit|基本单位|出库单位)/
      };
      for(const [f,pattern] of Object.entries(looksLike)) {
        if(map[f]>=0 || (f==='po' && ignorePO && (poPack||poOrder)))continue;
        if(!(recognized.map[f]>=0 || recognized.conflicts.includes(f) || skipped.some(s=>pattern.test(s))))continue;
        const msg=f==='po'?z('疑似有采购单列未映射，跨单差异可能抵消。请核实匹配列。','A possible PO column is unmapped. Differences across orders may cancel out. Check the mapping.'):
          f==='box'?z('疑似有箱号列未映射，无法发现错箱。请核实匹配列。','A possible carton ID column is unmapped. Mispacked cartons may go undetected.'):
          z('疑似有计量单位列未映射。请先统一为件数。','A possible unit column is unmapped. Confirm that quantities are in pieces.');
        add('warn',kind,head+1,'','',msg);
      }
      if(map.sku>=0 && skipped.some(s=>/sku|^(?:货号|产品编码|商品编码|条码|条形码|partnumber|ean|barcode|upc|gtin|fnsku|asin)$/.test(s)))
        add('warn',kind,head+1,'','',z('存在多个可能的商品编码列，请确认所选 SKU 是两表共用的编码。','Several columns may identify the item. Verify that both sheets use the same SKU.'));
      if(map.box>=0 && /^ctn\.?$/i.test(trim(headers[map.box])))
        add('warn',kind,head+1,'','',z('已将 CTN 视为箱号。若该列是箱数，请改用逐箱编号。','CTN is mapped as a carton ID. If this is a count of cartons, use individual IDs.'));
      for(const f of entries){
        const header=trim(headers[map[f]]).normalize('NFKC').toLowerCase();
        if((['gross','net'].includes(f) && /磅|斤|克|盎司|吨|合计|总计|总重|总毛重|总净重|毛重总|净重总|\b(?:lbs?|pounds?|oz|g|grams?|gm|tonnes?)\b|total/.test(header.replace(/公斤|千克/g,'kg'))) ||
           (['l','w','h'].includes(f) && /毫米|英寸|英尺|米|\bin(ch(es)?)?\b|mm|\bft\b|\bm(?:eters?|etres?)?\b/.test(header.replace(/厘米/g,'cm').replace(/\bin\s+(?:cm|centimet(?:er|re)s?)\b/g,'cm'))))
          add('error',kind,head+1,'','',z('单位不匹配。请用单箱千克或厘米，或取消该列。','Use kg per carton and cm, or unmap this column.')+' '+header);
        const qtySuffix=header.replace(/\s/g,'').match(/[(\[【]([^()[\]【】]+)[)\]】]$/)?.[1];
        if((f==='qty'||f==='unit') && qtySuffix && !pieceUnit(qtySuffix) &&
          /^(?:箱|套|双|包|袋|打|盒|瓶|托|托盘|卷|千克|公斤|克|吨|米|kg|g|lbs?|cartons?|ctns?|boxes|box|sets?|pairs?|cases?|doz(?:ens?)?|packs?|pkgs?|pallets?|rolls?|bags?)(?:[/\\\-或].+)?$/.test(qtySuffix))
          add('error',kind,head+1,'','',z('数量列单位不是件，请先换算为件数。','Convert this quantity column to pieces before checking.'));
      }
    }
    function record(kind,row,po,box,sku,qty) {
      const id=key(byPO?po:'',byBox?box:'',sku);
      let group=totals.get(id);
      if(!group){
        group={po:byPO?po:'',box:byBox?box:'',sku,packed:0,ordered:0,packRows:new Set(),orderRows:new Set(),boxes:new Set()};
        totals.set(id,group);
      }
      if(kind==='pack') {
        group.packed+=qty;group.packRows.add(row);group.boxes.add(box);
      } else {group.ordered+=qty;group.orderRows.add(row)}
    }
    function read(block,kind) {
      const {rows,head,map}=block,packing=kind==='pack';
      const mode=packing?qtyMode:orderMode;
      const hasBox=packing||byBox, hasPO=map.po>=0;
      const qtyHeader=rows[head][map.qty];
      const supplements=CWImport.supplementary(rows[head]);
      const checks=supplements.filter(c=>c.kind==='count'
        ? hasBox && c.i!==map.box : packing && c.targets.some(k=>map[k]>=0));
      const sourceBasis=supplements.find(c=>c.i===map.qty)?.kind;
      const alternates=supplements.filter(c=>hasBox && (c.kind==='each'||c.kind==='total') && c.i!==map.qty);
      if(alternates.length && !['each','total'].includes(sourceBasis))
        add('warn',kind,head+1,'','',z('还检测到其他数量口径，请确认所选数量列的含义。','Other quantity columns are present. Confirm the basis of the selected column.'));
      const blanks=new Set();
      let inputCount=0,emptyUnit=false,ambiguousBasis=false,ambiguousLiteral=false;
      for(let i=head+1;i<rows.length;i++){
        const row=rows[i]||[], r=i+1, val=f=>row[map[f]], id=f=>trim(val(f));
        if(!row.some(v=>trim(v)!=='')) continue;
        inputCount++;
        const po=hasPO?id('po'):'', sku=id('sku'), box=hasBox?id('box'):'';
        const err=msg=>add('error',kind,r,box,sku,msg);
        if(rows.textDelimiter && row.length>rows[head].length && row.slice(rows[head].length).some(v=>trim(v)!=='')){
          err(z('此行比表头多出数据列。请检查未加引号的分隔符或千分位。','This row has extra columns. Check for unquoted delimiters or thousands separators.'));continue;
        }
        if(badId(sku)||(hasPO&&badId(po))||(hasBox&&badId(box))){
          err(z('请补齐箱号、SKU 或已映射的采购单号。请用文本存储编码，合并单元格需逐行填充。','Fill each mapped ID, including PO and carton when selected. Use text IDs and fill merged rows.'));continue;
        }
        if(['sku',...(hasPO?['po']:[]),...(hasBox?['box']:[])].some(f=>typeof val(f)==='number' && (!Number.isSafeInteger(val(f))||val(f)>=1e15||val(f)<0))){
          err(z('数字编码可能失真，请从原始系统导出文本编码。','Numeric ID may be inaccurate. Export IDs as text from the source.'));continue;
        }
        if([po,sku,box].some(subtotal)){
          err(z('疑似小计行。请先移除，避免重复计算。','Possible subtotal. Exclude it before checking.'));continue;
        }
        if(map.unit>=0) {
          const unit=id('unit');
          if(unit && !pieceUnit(unit)){
            err(z('计量单位不是可识别的件数单位。请统一换算为件数（PCS 或 EA）后重试。','Unrecognized piece unit. Convert quantities to pieces (PCS or EA) and try again.'));continue;
          }
          if(!unit && !emptyUnit) {
            emptyUnit=true;
            add('warn',kind,r,box,sku,z('计量单位列有空值。请确认所有数量均按件填写。','Some unit cells are blank. Check that all counts are in pieces.'));
          }
        }
        const list=hasBox?cartons(box,literal):[''];
        if(!list){
          err(z('箱号无效。请写 C001~C003 或单个箱号。含连字符的单号可启用原样读取。','Check the carton ID. Use C001~C003, individual IDs, or literal mode for hyphenated labels.')); continue;
        }
        if(literal && !ambiguousLiteral && /[~～〜至]|\.\.|\s+to\s+|\d\s*[-–—－]/i.test(narrowDigits(box))) {
          ambiguousLiteral=true;
          add('warn',kind,r,box,sku,z('按原样读取，形似区间的箱号只算一箱。若表示连续多箱，请关闭原样读取。','A range-like carton ID counts as one box in literal mode. Turn off literal mode to expand a range.'));
        }
        let invalidMeasure=false;
        for(const {i:column,kind:rule,targets} of checks){
          const value=trim(row[column]);
          const label=CWImport.col(column)+' · '+trim(rows[head][column]).slice(0,45);
          if(!value){
            if(!blanks.has(column) && (rule==='count'||targets.some(f=>map[f]>=0&&id(f)))){
              add('warn',kind,r,box,sku,label+z(' 有空值，请核对箱数及单位。',' has blank entries. Verify counts and units.'));
              blanks.add(column);
            }
            continue;
          }
          if(rule==='count'){
            if(decimal(row[column],'qty')!==list.length){
              err(label+z(' 和箱号表示的箱数不一致。多箱请写成 C001~C003 或逐箱分行。',' differs from the number of carton IDs. Use C001~C003 or one line per carton.'));
              invalidMeasure=true;
            }
            continue;
          }
          const allowed=rule==='kg'?/^(?:kg|kgs|kilogram|kilograms|千克|公斤|公斤kg|千克kg|kg公斤|kg千克)$/:/^(?:cm|cms|centimet(?:er|re)s?|厘米|公分|厘米cm|cm厘米|公分cm|cm公分)$/;
          if(!allowed.test(CWImport.norm(value))){
            err(label+' ('+value.slice(0,22)+') — '+(rule==='kg'
              ?z('请将重量和单位一起改为千克 (kg)，或取消对应重量列。','Convert weights and units to kg or unmap the weight fields.')
              :z('请将尺寸和单位一起改为厘米 (cm)，或取消尺寸列。','Convert dimensions and units to cm or unmap the dimension fields.')));
            invalidMeasure=true;
          }
        }
        if(invalidMeasure)continue;
        expanded+=list.length;
        if(expanded>MAX_LINES){err(z('明细展开后超过 50,000 行。请按货件拆分。','More than 50,000 expanded lines. Split by shipment.'));return}
        const units=decimal(val('qty'),'qty');
        if(!units){err(z('数量应为正整数，最多一亿，请去掉千分位和单位。','Use a positive whole quantity up to 100 million, without separators or units.'));continue}
        if(list.length>1) {
          rangeRows++;
          if(mode==='total' && units%list.length){
            err(z('行总件数无法均分到这些箱。请逐箱填写。','Line total does not divide evenly. Enter each carton separately.'));continue;
          }
          if(mode!=='total' && CWImport.isTotal(qtyHeader)){
            err(z('表头指向行合计。请选择按行总数均分，或将数量改成每箱件数。','This column looks like a line total. Select line totals or use units per carton.'));continue;
          }
          if(mode==='total' && CWImport.isEach(qtyHeader)){
            err(z('表头指向每箱数量，请核实数量口径或改用每箱件数。','This column looks like units per carton. Check the quantity basis.'));continue;
          }
          if(mode!=='total' && !CWImport.isEach(qtyHeader) && !ambiguousBasis){
            ambiguousBasis=true;
            add('warn',kind,r,box,sku,z('箱号含范围，已按每箱数量展开。若表内是行总数，请改用均分。','Carton ranges use units per carton. For line totals, select equal division.'));
          }
        }
        const qty=mode==='total'?units/list.length:units;
        let conflict=false;
        for(const col of alternates){
          const name=CWImport.col(col.i)+' · '+trim(rows[head][col.i]).slice(0,48);
          const expectedValue=col.kind==='each'?qty:qty*list.length;
          if(!trim(row[col.i])){
            if(!blanks.has(col.i)){
              add('warn',kind,r,box,sku,name+z(' 有空值，无法复核两列数量。',' has blanks. Cannot cross-check both quantity columns.'));
              blanks.add(col.i);
            }
          }else if(decimal(row[col.i],'qty')!==expectedValue){
            err(name+z(' 与所选数量列不一致。每箱件数 × 箱数应等于行总件数。',' conflicts with the selected quantity. Units per carton × cartons must equal the line total.')+
              ' '+qty+' × '+list.length+' = '+qty*list.length+z('。请复核源表。','. Check the source.'));
            conflict=true;
          }
        }
        if(conflict)continue;
        const readings={};
        if(packing) for(const f of metrics) {
          let n=decimal(val(f),f);
          if(Number.isNaN(n)){
            err(CWImport.label(f,lang)+' — '+z('请输入不含单位的正数，最多 ','Enter a positive value without units. Max decimal places ')+precision[f]);
            n=null;
          }
          readings[f]=n;
        }
        for(const b of list) {
          const line={po,box:b,sku,qty,row:r};
          record(kind,r,po,b,sku,qty);
          if(!packing){orderItems.push(line);continue}
          let entry=boxes.get(b);
          if(!entry){
            if(boxes.size>=MAX_BOXES){err(z('单批最多 20,000 箱。','Maximum 20,000 cartons per batch.'));return}
            entry={id:b,lines:[],items:new Map(),skus:new Set(),pos:new Set(),units:0,first:r,conflicts:new Set()};
            boxes.set(b,entry);
          }
          for(const [f,n] of Object.entries(readings)) {
            if(n===null||entry.conflicts.has(f)) continue;
            if(entry[f]==null)entry[f]=n;
            else if(entry[f]!==n){
              add('error',kind,r,b,sku,CWImport.label(f,lang)+' — '+z('同箱记录不一致。请填写整箱数值。','Conflicting values in one carton. Enter whole-carton measurements.')+' ('+entry[f]+' / '+n+')');
              entry[f]=null;entry.conflicts.add(f);
            }
          }
          const pair=key(po,sku);
          if(entry.items.has(pair)){
            add('warn',kind,r,b,sku,z('同一箱、采购单和 SKU 有多行，数量已累加。请排除重复。','Multiple lines for this carton, PO and SKU. Quantities added. Check for duplicates.'));
          }
          entry.items.set(pair,(entry.items.get(pair)||0)+qty);
          entry.skus.add(sku); if(po)entry.pos.add(po);
          entry.lines.push(line);entry.units+=qty;actual.push(line);
          let matrix=matrixRows.get(pair);
          if(!matrix){matrix={po,sku,units:0,cells:new Map()};matrixRows.set(pair,matrix)}
          matrix.units+=qty;matrix.cells.set(b,(matrix.cells.get(b)||0)+qty);
        }
      }
      if(!inputCount)add('error',kind,'','','',z('没有可核对的明细。','There are no data rows.'));
    }
    tableCheck(pack,'pack');
    if(expected) {
      tableCheck(order,'order');
      if(pack.raw!==undefined && order.raw!==undefined && pack.raw.trim()===order.raw.trim() && pack.head===order.head)
        add('warn','order',order.head+1,'','',z('两边输入完全相同，请确认没有误用同一份明细。','Identical input on both sides. Verify that the order and packing list are independent.'));
      if(!ignorePO&&poPack!==poOrder) add('error','order','','','',z('只有一张表映射了采购单。请补齐另一张表，或选择跨采购单汇总。','Only one sheet maps a PO. Map the other sheet or explicitly combine POs.'));
      if(ignorePO&&(poPack||poOrder)) add('warn','order','','','',z('已跨采购单汇总，采购单之间的错配可能互相抵消。','POs combined. Opposite differences across orders can cancel out.'));
    }
    if(!errors){read(pack,'pack');if(order)read(order,'order')}
    const cartonsList=[...boxes.values()];
    const shared=cartonsList.filter(b=>b.pos.size>1);
    if(shared.length) add('warn','pack',shared[0].first,shared.slice(0,3).map(b=>b.id).join(', '),'',
      z('多个采购单共用箱号，重量和箱数只计一次。若不同货件复用箱号，请加货件前缀。','Several POs share carton IDs. Each carton and weight counts once. Prefix IDs if separate shipments reuse numbers.'));
    let units=0, mixed=0;
    let gw=0,nw=0,volume=0;
    const missing={gross:0,net:0,size:0};
    const series=new Map();
    for(const b of cartonsList){
      units+=b.units;
      if(b.skus.size>1)mixed++;
      if(b.gross!=null)gw+=Math.round(b.gross*1000);else missing.gross++;
      if(b.net!=null)nw+=Math.round(b.net*1000);else missing.net++;
      if(b.gross!=null && b.net!=null && b.gross<b.net)
        add('error','pack',b.first,b.id,'',z('净重超过毛重。','Net weight exceeds gross weight.'));
      if([b.l,b.w,b.h].every(n=>n>0)){
        b.cbm=Number((b.l*b.w*b.h/1e6).toFixed(12));
        volume+=b.cbm;
      } else missing.size++;
      const m=b.id.match(/^(.*?)(\d+)$/);
      if(m && m[2].length<=12){
        const values=series.get(m[1])||[];
        values.push([Number(m[2]),b.id]);series.set(m[1],values);
      }
    }
    for(const [f,count] of Object.entries(missing)){
      if(!count||!(f==='size'?metrics.some(k=>['l','w','h'].includes(k)):metrics.includes(f))) continue;
      const names=f==='size'?z('外箱尺寸','Dimensions'):CWImport.label(f,lang);
      add('warn','pack','','','',names+' — '+count+z(' 箱缺值，未计算该项合计。',' carton(s) incomplete. Total withheld.'));
    }
    for(const list of series.values()) {
      list.sort((a,b)=>a[0]-b[0]);
      for(let i=1;i<list.length;i++){
        const [num,id]=list[i],[last, prev]=list[i-1];
        if(num-last!==1)add('warn','pack','',prev+' / '+id,'',num===last?
          z('箱号可能仅前导零不同，当前按两箱计算。','IDs differ by leading zeros. They count as separate cartons.'):
          z('箱号不连续。请核实是否跳号。','Gap in carton numbers. Verify the sequence.'));
      }
    }
    const groups=[...totals.values()];
    let ordered=0,short=0,over=0,diffs=0;
    for(const g of groups) {
      ordered+=g.ordered;
      g.delta=expected?g.packed-g.ordered:null;
      g.state=!expected?'packed':g.ordered===0?'extra':g.packed===0?'missing':g.delta>0?'over':g.delta<0?'short':'ok';
      if(g.delta) {
        diffs++;if(g.delta>0)over+=g.delta;else short-=g.delta;
      }
      if(g.orderRows.size>1){
        add('warn','order',[...g.orderRows].slice(0,10).join(', '),g.box,g.sku,z('订单同一匹配项有多行，已合并数量。','Multiple order lines for this key. Quantities added.'));
      }
    }
    const stat={
      units,cartons:boxes.size,mixed,skus:new Set(actual.map(a=>a.sku)).size,
      gross:!boxes.size||missing.gross?null:gw/1000,net:!boxes.size||missing.net?null:nw/1000,
      volume:!boxes.size||missing.size?null:Number(volume.toFixed(12)),
      ordered:expected?ordered:null,short,over,diffs,errors,warnings,extra,rangeRows
    };
    return {stat,issues,groups,actual,orderItems,cartons:cartonsList,matrix:[...matrixRows.values()],expected,byPO,byBox,poPack,poOrder};
  }
  return {cartons,decimal,run};
})();
