(() => {
  'use strict';
  let lang=document.documentElement.lang.startsWith('zh')?'zh':'en';
  let zh=lang==='zh';
  const hosted=typeof CWService!=='undefined';
  const t=(a,b)=>zh?a:b;
  const {btn,icon,select,esc,dialog,textTable}=CWView;
  const el=id=>document.getElementById(id);
  const config=()=>({qtyMode:'each',orderMode:'each',literal:false,ignorePO:false});
  const state={pack:null,order:null,opts:config(),demo:false};
  let screen='input',result=null,tables=[],tab='',page=0,query='',diffOnly=false,selection=null,pasteKind=null,timer;
  let pending=0;
  const workbookBytes=new WeakMap();
  function sameFile(book,bytes){
    const old=book&&workbookBytes.get(book);
    if(!old||old.byteLength!==bytes.byteLength)return false;
    const next=new Uint8Array(bytes);
    for(let i=0;i<next.length;i++)if(old[i]!==next[i])return false;
    return true;
  }
  const orderTab=/订单|order|计划|采购单|采购明细|应发明细|出货计划|^po(?:[ _-]?(?:lines?|items?|明细))?$/i;
  const nf=n=>n==null?'—':typeof n==='number'?n.toLocaleString(zh?'zh-CN':'en-US',{maximumFractionDigits:12}):esc(n);
  const name=kind=>kind==='pack'?t('装箱明细','Packing list'):t('订单或装箱计划','Order or box plan');
  const hint=kind=>kind==='pack'?t('箱号、SKU、数量','Carton, SKU and quantity'):t('SKU、应发数量','SKU and quantity');
  const optsFooter=()=>btn('close',t('关闭','Close'),'','outline');
  function download(data,file,type) {
    const url=URL.createObjectURL(new Blob([data],{type}));
    const a=document.createElement('a');a.href=url;a.download=file;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),25000);
  }
  const xlsxType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  function toast(msg) {
    clearTimeout(timer);
    const node=el('toast');node.textContent=msg;node.hidden=false;
    timer=setTimeout(()=>node.hidden=true,5200);
  }
  function error(msg) {
    const d=el('dialog');
    const target=d.open?el('d-error'):el('in-error');
    if(!target||(!d.open&&screen==='results')){toast(msg);return}
    target.textContent=msg;target.hidden=false;target.scrollIntoView({block:'nearest'});
  }
  function modal(title,body,actions=optsFooter(),wide=false) {
    const d=el('dialog');
    d.innerHTML=dialog(title,body+'<div id="d-error" class="err" role="alert" hidden></div>',actions,zh,wide?'wide':'');
    if(!d.open)d.showModal();
    const focus=d.querySelector('[autofocus]')||d.querySelector('button');
    focus?.focus({preventScroll:true});
  }
  function close(){el('dialog').close()}
  function top() {
    window.scrollTo({top:0,behavior:'instant'});
    el('headline').focus({preventScroll:true});
  }
  function blank(){
    state.pack=state.order=null;state.demo=false;state.opts=config();
    result=null;tables=[];query='';selection=null;pasteKind=null;pending++;
    el('results').innerHTML='';el('print').innerHTML='';
    if(el('dialog').open)close();
    el('dialog').innerHTML='';
    el('in-error').textContent='';el('in-error').hidden=true;
  }
  const missing=(kind,data)=>CWImport.mandatory(kind).filter(f=>!(data.map[f]>=0));
  function info(kind) {
    const data=state[kind];
    if(!data) return cwEmpty(kind,zh);
    const {rows,head,map}=data;
    const needs=missing(kind,data);
    const bound=CWImport.fields(kind).filter(f=>map[f]>=0);
    const view=bound.map(f=>CWImport.label(f,lang)).join(zh?'、':', ');
    return `<div class="loaded" data-drop="${kind}">
      <div class="file-head"><div class="fileinfo">${icon('file',26)}<div class="file-name"><strong>${esc(data.title)}</strong>
        <div class="meta">${esc(data.book?.sheets[data.index]?.name||'')} ${nf(rows.length-head-1)} ${t('行','rows')} / ${bound.length} ${t('列已匹配','mapped')}</div></div></div>
        ${btn('remove-'+kind,'','x','icon-only',`aria-label="${t('移除','Remove')} ${name(kind)}"`)}
      </div>
      <div class="mini ${needs.length||data.notes.length?'bad':'good'}">${icon(needs.length||data.notes.length?'warning':'circle',17)}<span>${needs.length?t('请指定','Map ')+needs.map(k=>CWImport.label(k,lang)).join(', '):esc(view)}
        ${data.notes.length?`<br>${t('导入提示','Import notes')} (${data.notes.length})`:''}</span></div>
      <div class="group">${btn('map-'+kind,t('核对列名','Review columns'),'settings','outline small')}
        ${data.raw!==undefined?btn('edit-'+kind,t('编辑','Edit'),'edit','flat green'):''}
        <span class="grow"></span>${btn('file-'+kind,t('换文件','Replace'),'','flat soft')}</div>
      </div>`;
  }
  function inputs(scroll=false){
    screen='input';el('results').hidden=true;el('inputs').hidden=false;el('results').innerHTML='';
    el('headline').textContent=t('混装箱核对','Packing list checker');
    for(const k of ['pack','order'])el('area-'+k).innerHTML=info(k);
    if(state.pack?.book&&!state.order)otherTab();
    el('clear').hidden=!(state.pack||state.order);
    el('in-error').hidden=true;
    el('demo').hidden=!!(state.pack||state.order);
    el('quick-demo').hidden=el('demo').hidden;
    document.querySelector('.secondary-example').hidden=el('demo').hidden;
    for(const mode of ['each','total']){
      document.querySelector('#inputs [data-act="'+mode+'"]').setAttribute('aria-pressed',String(state.opts.qtyMode===mode));
    }
    const rules=document.querySelector('#inputs [data-act="rules"]');
    rules.classList.toggle('active-set',Boolean(state.opts.literal||state.opts.ignorePO||state.opts.orderMode==='total'));
    el('qty-example').textContent=state.opts.literal?
      t('已按原样读取箱号。C001~C003 算一箱。','Literal carton IDs are on. C001~C003 counts as one box.'):
      state.opts.qtyMode==='total'?
      t('例如，C001~C003 填 12，三箱共 12 件，每箱 4 件。','For C001~C003, a total of 12 means 4 units in each carton.'):
      t('例如，C001~C003 填 12，每箱 12 件，共 36 件。','For C001~C003, 12 per carton means 36 units in all.');
    if(scroll)top();
  }
  function pasted(kind,raw='',start=false) {
    pasteKind=kind;
    const demo=CWDemo.sample(lang)[kind];
    modal(t('粘贴','Paste ')+name(kind),`<p>${t('从 Excel 或 WPS 复制表头和明细，至少包含','Copy the header and rows from your sheet. Include ')}${hint(kind)}${t('。也支持 CSV 和制表符文本。','. CSV and tab-separated text are also supported.')}</p>
      <textarea autofocus id="paste" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="${name(kind)}" placeholder="${esc(demo.slice(0,3).map(r=>r.slice(0,kind==='pack'?4:3).join('\t')).join('\n'))}">${esc(raw)}</textarea>
      <small>${t('含逗号的 CSV 字段请使用双引号。请移除合计行。','Quote fields containing commas in CSV. Remove total rows.')}</small>`,
      btn('close',t('取消','Cancel'),'','outline')+btn('import-paste',t('读取数据','Read rows'),'','primary'));
    if(!start && raw)el('paste').setSelectionRange(0,0);
  }
  const field=(title,control,extra='')=>`<label class="entry ${extra}"><span>${title}</span>${control}</label>`;
  function mapping(kind,data=state[kind]) {
    const {head,rows,book,index,map}=data;
    const must=CWImport.mandatory(kind);
    const needs=missing(kind,data);
    const cols=rows[head]||[];
    const maps=CWImport.fields(kind).map(f=>{
      const values=[[-1,t('不使用','Skip')],...Array.from(cols,(v,i)=>[i,CWImport.col(i)+' · '+String(v??'').slice(0,55)])];
      const title=CWImport.label(f,lang)+(must.includes(f)?'<span class="required"> *</span>':'');
      return field(title,select('map-'+f,values,map[f]??-1));
    }).join('');
    const note=data.notes.map(x=>`<div class="notice">${icon('info')}<span>${esc(x)}</span></div>`).join('');
    const tabs=book?field(t('工作表','Worksheet'),select('sheet',book.sheets.map((s,i)=>[i,s.name+(s.hidden?t(' (隐藏)',' (hidden)'):'')]),index)):'';
    const count=field(t('表头行号','Header row'),`<input type="number" id="head" min="1" max="${rows.length||1}" value="${head+1}">`);
    selection={kind,data};
    modal(t('核对列名','Review columns')+' / '+name(kind),
      `<p><b>${esc(data.title)}</b></p><p>${t('核对下方预览。多张采购单一起查时，两份表都要选采购单号。','Check the preview below. For multiple orders, select the PO column on both sheets.')}</p>
      <div class="form-grid">${tabs}${count}</div>
      ${textTable(rows.slice(head,head+4),4)}
      ${needs.length||!cols.length?`<div class="notice">${t('请选择正确的表头，并指定星号标出的列。','Select the header row and map the required fields.')}</div>`:''}
      <div class="form-grid map-grid">${maps}</div>
      <p>${kind==='pack'?t('重量按单箱千克，长宽高按厘米。请勿选整行合计重量。','Use kg per carton and dimensions in cm. Exclude aggregate weights.'):t('订单有箱号时将逐箱核对。留空则按采购单和 SKU 汇总。','A mapped carton ID enables box-level checks. Skip it for PO and SKU totals.')}</p>
      ${note}`,
      btn('close',t('取消','Cancel'),'','outline')+btn('save-map',t('确认列名','Apply mapping'),'check','primary'),true);
  }
  function block(rows,additional,kind){
    return {rows,notes:[],...CWImport.detect(rows,kind),...additional};
  }
  async function changeMap(id){
    const {data,kind}=selection;
    if(id==='sheet'){
      const index=Number(el('sheet').value), ticket=++pending;
      let stateBefore=selection;
      const apply=el('dialog').querySelector('[data-act="save-map"]');apply.disabled=true;
      try{
        const {rows,notes}=await data.book.read(index);
        if(ticket!==pending||!el('dialog').open||selection!==stateBefore)return;
        mapping(kind,block(rows,{title:data.title,book:data.book,index,notes},kind));
      }catch(e){ if(ticket===pending&&el('dialog').open){el('sheet').value=data.index;error(e.message);apply.disabled=false} }
    }else if(id==='head'){
      const head=Number(el('head').value)-1;
      if(!Number.isInteger(head)||head<0||head>=data.rows.length)return error(t('表头行号超出范围。','Header row is out of range.'));
      mapping(kind,{...data,...CWImport.detect(data.rows,kind,head)});
    }
  }
  function saveMap(){
    const {kind,data}=selection;
    const map={}, assigned=new Set();
    if(Number(el('head').value)!==data.head+1)return error(t('请重新选择表头行。','Select a valid header row.'));
    for(const f of CWImport.fields(kind)){
      const ix=+el('map-'+f).value;
      if(ix>=0 && assigned.has(ix))return error(t('同一列只能指定一次。','Use each column once.'));
      if(ix>=0)assigned.add(ix);
      map[f]=ix;
    }
    const required=missing(kind,{map}).map(key=>CWImport.label(key,lang)).join(t('、',', '));
    if(required)return error(t('还缺'+required+'。请在带星号的下拉框里选对应的列。','Select the columns for '+required+' in the required fields above.'));
    if(data.head>=data.rows.length-1)return error(t('表头下面没有数据。请改选表头行，或检查工作表。','There are no rows below this header. Check the header row and worksheet.'));
    if(data.book && state[kind==='pack'?'order':'pack']?.book===data.book && state[kind==='pack'?'order':'pack']?.index===data.index)
      return error(t('同一工作簿的两份明细请使用不同工作表。','Choose different worksheets for packing and order data.'));
    setData(kind,{...data,map});
    close();inputs();
  }
  function setData(kind,data) {
    if(state.demo && state[kind]?.rows!==data?.rows)blank();
    const previous=state[kind];
    const unchanged=previous && previous.head===data.head && previous.map.qty===data.map.qty &&
      (previous.rows===data.rows || (previous.raw!==undefined && data.raw!==undefined &&
        JSON.stringify(previous.rows[previous.head])===JSON.stringify(data.rows[data.head])));
    state[kind]=data;
    if(!unchanged)state.opts[kind==='pack'?'qtyMode':'orderMode']=CWImport.isTotal(data.rows[data.head]?.[data.map.qty])?'total':'each';
  }
  function ingestText(kind,raw,filename,notes=[]){
    const rows=CWImport.parseText(raw,lang);
    const data=block(rows,{title:filename||t('粘贴的表格','Pasted rows'),raw,notes},kind);
    if(el('dialog').open)close();
    if(missing(kind,data).length||data.conflicts.length||data.head>0||notes.length||state[kind]) mapping(kind,data);
    else {setData(kind,data);inputs()}
  }
  async function file(kind,f){
    if(!f)return;
    const ticket=++pending;
    try{
      if(f.size>CWImport.limits.bytes)throw Error(t('文件超过 10 MB，请分批核对。','File exceeds 10 MB. Split the shipment.'));
      if(!/\.(xlsx|csv|txt|tsv)$/i.test(f.name))throw Error(t('请将文件另存为 .xlsx 或 UTF-8 CSV。','Save the file as .xlsx or UTF-8 CSV.'));
      toast(t('正在本机读取…','Reading locally…'));
      const bytes=await f.arrayBuffer();if(ticket!==pending)return;
      if(!/\.xlsx$/i.test(f.name)){
        const {text,notes}=CWImport.decode(bytes,lang);
        ingestText(kind,text,f.name,notes);
      }else{
        const peer=state[kind==='pack'?'order':'pack'];
        const reused=sameFile(peer?.book,bytes);
        const book=reused?peer.book:await CWReader.open(bytes,lang);
        if(!reused)workbookBytes.set(book,new Uint8Array(bytes));
        const find=kind==='order'?orderTab:/^(装箱|装箱明细|装箱单|pack|packing|packing list|packing lines)$/i;
        const available=(s,i)=>!s.hidden&&(!reused||i!==peer.index);
        let index=book.sheets.findIndex((s,i)=>available(s,i)&&find.test(s.name.trim()));
        if(index<0)index=book.sheets.findIndex(available);
        if(index<0)index=Math.max(0,book.sheets.findIndex(s=>!s.hidden));
        const {rows,notes}=await book.read(index);
        if(ticket!==pending)return;
        const data=block(rows,{title:f.name,index,book,notes},kind);
        mapping(kind,data);
      }
    }catch(e){ if(ticket===pending)error(e.message) }
    finally{if(ticket===pending)el('toast').hidden=true}
  }
  function rules(){
    modal(t('核对设置','Check settings'),`<h3>${t('连号箱','Carton ranges')}</h3>
    <p>${t('箱号 1~3 填写 12。按每箱件数时合计 36 件，按整行均分时每箱 4 件。','For cartons 1~3 with 12 units, Per carton yields 36 units. Split total gives 4 units in each carton.')}</p>
    <div class="form-grid">${['qtyMode','orderMode'].map((k,i)=>field(i?t('计划表数量','Box plan basis'):t('装箱明细数量','Packing list basis'),select(k,[['each',t('每箱件数','Per carton')],['total',t('整行均分','Split total')]],state.opts[k]))).join('')}</div>
    <label class="checkfield"><input type="checkbox" id="literal" ${state.opts.literal?'checked':''}><span>${t('原样读取箱号','Use literal carton IDs')}<small>${t('例如 1-3 只代表一箱，不会展开为三箱。','Treat 1-3 as one ID instead of three cartons.')}</small></span></label>
    <label class="checkfield"><input type="checkbox" id="ignorePO" ${state.opts.ignorePO?'checked':''}><span>${t('跨采购单汇总','Combine purchase orders')}<small>${t('不同订单的差异可能互相抵消。只在确有需要时使用。','Differences across POs may cancel out. Use when comparing combined totals.')}</small></span></label>`,
    btn('close',t('取消','Cancel'),'','outline')+btn('save-rules',t('应用设置','Apply settings'),'check','primary'));
  }
  function runCheck(scroll=true) {
    if(!state.pack)return error(t('请先选择或粘贴装箱明细，至少要有箱号、货号和实装件数。','Choose a file or paste a packing list with carton ID, SKU and units packed.'));
    for(const k of ['pack','order'])if(state[k]&&missing(k,state[k]).length)return mapping(k);
    result=CWCore.run({pack:state.pack,order:state.order,lang,...state.opts});
    for(const [kind,src] of [['pack',state.pack],['order',state.order]]) {
      for(const note of src?.notes||[]){result.issues.push({level:'warn',row:'',box:'',sku:'',source:kind,text:note});result.stat.warnings++}
    }
    tables=CWReport.split(result,lang,state.opts);query='';page=0;
    tab=result.stat.errors?'issues':result.expected?'audit':result.stat.warnings?'issues':'cartons';
    diffOnly=Boolean(result.stat.diffs);screen='results';
    drawReport();if(scroll)top();
  }
  function drawReport() {
    const s=result.stat;
    const status=s.errors?'error':s.diffs?'diff':s.warnings?'review':result.expected?'good':'summary';
    const title={
      error:t('请先修正源表','Fix the input before comparing'),
      diff:t('有 '+s.diffs+' 处数量差异',s.diffs+(s.diffs>1?' discrepancies':' discrepancy')),
      review:t('有待确认项','Review the input checks'),
      good:t('核对数量相符','Quantities match'),
      summary:t('已汇总装箱明细','Packing summary ready')
    }[status];
    const key=[...result.byPO?[t('采购单','PO')]:[],...result.byBox?[t('箱号','Carton')]:[],'SKU'].join(' + ');
    const context=s.errors?t('数据不完整，暂不显示合计。修改后请重新核对。','Totals withheld until the input is corrected.'):
      !result.expected?t('未导入订单或计划表，仅检查了装箱明细。','Packing list only. No order was provided.'):
      (state.demo==='boxes'&&s.diffs&&result.byBox?t('两箱各 75 件。把 C02 的 5 件 CAP-01 和 C01 的 5 件 BAG-02 对调，两箱就都对了。','Both boxes have 75 units. Swap 5 CAP-01 in C02 for 5 BAG-02 in C01 to match the plan. '):
      s.diffs&&s.units===s.ordered?t('总数相同，多装和少装刚好抵消。请按下表行号复查。','The extra units offset the shortages. Check the source rows below. '):'')+
      t('按 '+key+' 比对。差额为实装减应发。','Checked by '+key+'. Variance is packed minus ordered.');
    const stat=(label,n,k='')=>`<div class="bigstat ${k}"><div>${label}</div><strong>${nf(n)}</strong></div>`;
    const metric=(label,n,unit='')=>`<span class="met">${label}<b>${nf(n)}${n==null?'':' '+unit}</b></span>`;
    const block=`<div class="result-warning ${status}">${icon(['error','diff','review'].includes(status)?'warning':'circle',24)}
        <div><h2>${title}</h2><p>${esc(context)}</p></div></div>`;
    const banner=state.demo?`<div class="demo-tag">${t('虚构样例','Sample data')}${btn('new',t('查我的装箱单','Check my shipment'),'','flat green')}</div>`:'';
    el('inputs').hidden=true;el('results').hidden=false;
    el('headline').textContent=t('核对报告','Packing report');
    el('results').innerHTML=`<div class="results-head"><div class="group filetitles">${banner}
       ${state.demo?'':`<span>${esc(state.pack.title)}${state.order?' / '+esc(state.order.title):''}</span>`}</div>
       <div class="tools">${btn('back',t('修改数据','Edit inputs'),'edit','outline')}
        ${!s.errors?btn('print',t('打印','Print'),'print','outline'):''}
        ${btn('export',s.errors?t('导出错误清单','Export errors'):t('完整报告 Excel','Full report (Excel)'),'download',s.diffs&&!s.errors?'outline':'primary')}
        ${s.diffs&&!s.errors?btn('export-diffs',t('导出全部差异','Export all differences'),'download','primary'):''}</div></div>
      <section class="report-card">${block}
      ${s.errors?'':`<div class="statgrid">${result.expected?
          stat(t('订单应发','Ordered units'),s.ordered)+stat(t('实际装箱','Packed units'),s.units)+stat(t('少装件数','Short units'),s.short,s.short?'short':'')+stat(t('多装件数','Over units'),s.over,s.over?'over':''):
          stat(t('实际装箱','Packed units'),s.units)+stat(t('箱数','Cartons'),s.cartons)+stat(t('混装箱','Mixed cartons'),s.mixed)+stat(t('SKU 数','SKUs'),s.skus)}</div>
          <div class="metr">${result.expected?metric(t('总箱数','Cartons'),s.cartons)+metric(t('混装箱','Mixed'),s.mixed)+metric('SKU',s.skus):''}
          ${metric(t('毛重','Gross'),s.gross,'kg')+metric(t('净重','Net'),s.net,'kg')+metric(t('体积','Volume'),s.volume,'m³')}</div>`}</section>
      ${s.warnings&&!s.errors?`<div class="notice">${icon('info')}${t('有 '+s.warnings+' 条源表提示，请复核后再使用报告。','Review '+s.warnings+' input note(s) before using this report.')} ${btn('warnings',t('查看','View'),'','flat green')}</div>`:''}
      <div class="report-card report-table"><div id="tablist" class="tablist"></div>
        <div class="result-toolbar"><label class="search">${icon('find',17)}<input type="search" id="search" autocomplete="off" placeholder="${t('查找 SKU、采购单或箱号','Find SKU, PO or carton')}" aria-label="${t('查找','Search')}"></label><div id="filters" class="group"></div></div>
        <div class="tbl-wrap" id="table" tabindex="0"></div><div class="pages" id="pages"></div>
      </div><div class="under">
        ${btn(state.demo?'new':'restart',t('开始新核对','Start over'),'reset','flat soft')}
        <span class="grow"></span>${state.demo&&s.diffs?btn('balanced',t('看改好后的报告','See corrected example'),'circle','flat green'):''}
        ${!s.errors && !tables.find(v=>v.id==='matrix')?`<span class="meta">${t('矩阵超过上限，请使用装箱展开。','Matrix too large. Use Packing lines.')}</span>`:''}
      </div>`;
    if(hosted && !s.errors)el('results').insertAdjacentHTML('beforeend',`<div id="feedback">${t('这份报告有帮助吗？','Was this report useful?')}${btn('useful',t('有帮助','Useful'),'','outline small')}${btn('unclear',t('还看不懂','Unclear'),'','outline small')}</div>`);
    drawTabs();drawTable();
  }
  function drawTabs() {
    el('tablist').innerHTML=tables.filter(v=>v.id!=='summary').map(v=>btn('tab-'+v.id,esc(v.name)+(v.id==='issues'?' ('+(result.stat.warnings+result.stat.errors)+')':''),'','tab',`aria-pressed="${v.id===tab}"`)).join('');
    const filters=tab==='audit'?`<label class="checkfield"><input type="checkbox" id="diffOnly" ${diffOnly?'checked':''}>${t('只看差异','Differences only')}</label>`:
      tab==='matrix'?btn('copy-grid',t('复制数量区','Copy quantities'),'copy','flat green'): '';
    el('filters').innerHTML=filters;
  }
  function activeRows() {
    const active=tables.find(v=>v.id===tab);
    let data=active.rows.slice(1);
    if(tab==='audit'&&diffOnly)data=data.filter(row=>row[active.delta]!==0);
    if(query.trim()){
      const q=query.trim().toLowerCase();
      data=data.filter(row=>row.some(v=>v!=null&&String(v).toLowerCase().includes(q)));
    }
    return {active,data};
  }
  function renderTable(active,rows) {
    const cell=(value,i,row)=>{
      const delta=active.id==='audit'&&i===active.delta;
      const klass=delta&&value?(value<0?'short':'over'):'';
      const status=active.id==='audit'&&!i;
      const tag=status?(row[active.delta]<0?'short':row[active.delta]>0?'over':'matched'):'';
      return `<td ${active.id==='audit'?`data-label="${esc(active.rows[0][i])}"`:''} class="${typeof value==='number'?'num ':''}${klass}${active.id==='issues'&&i===5?' long':''}">${status?`<span class="pill ${tag}">${esc(value)}</span>`:(delta&&value>0?'+':'')+(value==null||value===''?'—':nf(value))}</td>`;
    };
    return `<table><thead><tr>${active.rows[0].map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map((v,i)=>cell(v,i,row)).join('')}</tr>`).join('')}</tbody></table>`;
  }
  function drawTable(){
    const {active,data}=activeRows();
    const count=data.length,total=Math.max(1,Math.ceil(count/40));
    page=Math.max(0,Math.min(page,total-1));
    const start=page*40, end=Math.min(start+40,count);
    el('table').classList.toggle('audit-preview',active.id==='audit');
    el('table').innerHTML=count?renderTable(active,data.slice(start,end)):
      `<p class="no-data">${t('没有符合条件的记录','No rows match your filters')}</p>`;
    const nav=total>1?`<div class="tools">${btn('prev',t('上一页','Previous'),'','outline small',page?'':'disabled')}${btn('next',t('下一页','Next'),'','outline small',page+1===total?'disabled':'')}</div>`:'';
    el('pages').innerHTML=`<span>${count?nf(start+1)+'–'+nf(end)+' / ':''}${nf(count)} ${t('行','rows')}${tab==='matrix'?t('，按明细首次出现的箱号排序',' in carton appearance order'):''}</span>${nav}`;
  }
  function exportReport(differences=false){
    try{
      const audit=tables.find(sheet=>sheet.id==='audit');
      if(differences&&(!audit||!result.stat.diffs||result.stat.errors))return;
      const output=differences?[{...audit,name:t('全部数量差异','All differences'),
        rows:audit.rows.filter((row,i)=>i===0||row[audit.delta]!==0)}]:tables;
      const bytes=CWWriter.write(output);
      download(bytes,'CartonWeave-'+(differences?'differences':result.stat.errors?'errors':'report')+(state.demo?'-demo':'')+'.xlsx',xlsxType);
      toast(differences?t('已导出全部 '+result.stat.diffs+' 处差异，含原表行号。完整报告另存。','Exported all '+result.stat.diffs+' differences with source rows. Download the full report separately.'):
        t('已导出完整报告。网页筛选不会删减导出内容。','Exported the full report, including rows hidden by filters.'));
    }catch{
      error(t('导出失败。请检查单元格内容或拆分货件，每表不超过 5 万条、整份不超过 100 万格。','Check cell contents or split the data. Limit each output sheet to 50,000 rows and the workbook to one million cells.'));
    }
  }
  async function copy(text,success) {
    try {await navigator.clipboard.writeText(text);toast(success)}
    catch{
      modal(t('手动复制','Copy manually'),`<textarea id="copybox" spellcheck="false" readonly>${esc(text)}</textarea>`);
      el('copybox').select();
    }
  }
  function printReport(){
    const {active,data}=activeRows();
    if(!data.length)return error(t('没有可打印的数据。','No rows to print.'));
    if(data.length>500||active.rows[0].length>13)return error(t('打印最多支持 500 行和 13 列。请缩小范围或导出 Excel。','Print up to 500 rows and 13 columns. Filter or export to Excel.'));
    el('print').innerHTML=`<h1>CartonWeave / ${active.name} ${state.demo?t('（示例）','(example)'):''}</h1>
      <p>${t('当前筛选范围，完整汇总见 Excel。','Current selection. See the Excel report for totals.')} ${esc(el('results').querySelector('.result-warning h2').textContent)}</p>${renderTable(active,data)}`;
    document.body.classList.add('print-mode');
    window.print();
  }
  function demo(balanced,kindOfExample='po'){
    blank();const src=kindOfExample==='boxes'?CWDemo.boxSample(lang,balanced):CWDemo.sample(lang,balanced);
    for(const kind of ['pack','order']){
      const rows=src[kind];
      state[kind]=block(rows,{title:name(kind),raw:rows.map(row=>row.join('\t')).join('\n')},kind);
    }
    state.demo=kindOfExample;runCheck();
  }
  function privacy(){
    const core=`<h3>${t('文件留在本机','Your spreadsheet stays here')}</h3>
      <p>${t('在当前浏览器内读取、核对和生成 Excel。应用不发送文件内容或文件名，不在本地存储表格。清空或关闭页面后，应用不再保留已读数据。自行下载、打印或复制的内容需另行保管。','CartonWeave reads and compares files in this tab. It does not transmit file names or contents or save workbooks in browser storage. Clearing the form or closing the tab discards in-memory data. Keep downloaded, printed and copied data safe.')}</p>`;
    const foot=`<h3>${t('公开反馈','Public feedback')}</h3><p>${t('GitHub 上的反馈公开可见，请只使用模拟数据，不要发送订单、地址或联系方式。','GitHub feedback is public. Use fictional data only. Do not post real orders, addresses or contact details.')}</p>`;
    modal(t('隐私说明','Privacy'),core+(hosted?CWService.privacy(zh):`<h3>${t('离线文件','Offline file')}</h3><p>${t('本文件可断网运行。只有主动打开外部链接才会前往其他网站。','The downloaded file works offline. External links open only when selected.')}</p>`)+foot);
  }
  function otherTab(){
    const data=state.pack;
    const idx=data.book.sheets.findIndex((s,i)=>!s.hidden&&i!==data.index&&orderTab.test(s.name));
    if(idx<0||state.order)return;
    const trigger=btn('other-sheet',t('使用同文件的订单表','Use order tab from this workbook'),'sheet','outline small');
    el('area-order').insertAdjacentHTML('afterbegin',`<div class="other-tab">${trigger}</div>`);
    el('area-order').dataset.index=String(idx);
  }
  async function action(act){
    if(act.startsWith('tab-')||act==='warnings'){
      tab=act==='warnings'?'issues':act.slice(4);page=0;query='';el('search').value='';
      drawTabs();drawTable();return;
    }
    const [op,k]=act.split('-');
    if(['pack','order'].includes(k)){
      if(op==='file'){el('file-'+k).click();return}
      if(op==='paste'){pasted(k,'',true);return}
      if(op==='edit'){pasted(k,state[k].raw);return}
      if(op==='map'){mapping(k);return}
      if(op==='remove'){
        if(state.demo||!state[k==='pack'?'order':'pack'])blank();
        else {
          state[k]=null;state.opts[k==='pack'?'qtyMode':'orderMode']='each';
          state.opts.ignorePO=false;result=null;tables=[];selection=null;
          el('print').innerHTML='';el('dialog').innerHTML='';pending++;
        }
        inputs();return;
      }
    }
    switch(act){
      case 'top': if(screen==='results')inputs(true);else top();break;
      case 'help':modal(t('使用说明','How to use'),cwHelp(zh),btn('sample-file',t('下载 Excel 样表','Sample XLSX'),'download','flat green')+optsFooter());break;
      case 'privacy':privacy();break;
      case 'close':close();break;
      case 'language':{
        lang=zh?'en':'zh';zh=lang==='zh';
        document.documentElement.lang=zh?'zh-CN':'en';
        document.title=t('混装箱核对与装箱矩阵','Mixed carton packing list checker')+' | CartonWeave';
        document.body.innerHTML=cwShell(lang,hosted);
        if(state.demo)for(const k of ['pack','order'])state[k].title=name(k);
        if(screen==='results')runCheck(false);else inputs();
        if(hosted)history.replaceState(null,'',(zh?'/zh':'/en')+location.search+location.hash);
        break;
      }
      case 'sample-file':{
        const bin=atob(CWSamples[lang]);
        download(Uint8Array.from(bin,ch=>ch.charCodeAt(0)),`CartonWeave-sample-${lang}.xlsx`,xlsxType);break;
      }
      case 'other-sheet':{
        const {book,title}=state.pack;
        const index=Number(el('area-order').dataset.index),ticket=++pending;
        const {rows,notes}=await book.read(index);
        if(ticket===pending)mapping('order',block(rows,{title,index,book,notes},'order'));
        break;
      }
      case 'import-paste':ingestText(pasteKind,el('paste').value);break;
      case 'save-map':saveMap();break;
      case 'each':case 'total':state.opts.qtyMode=act;inputs();break;
      case 'rules':rules();break;
      case 'save-rules':
        state.opts={literal:el('literal').checked,ignorePO:el('ignorePO').checked,qtyMode:el('qtyMode').value,orderMode:el('orderMode').value};
        close();inputs();break;
      case 'run':runCheck();break;
      case 'back':inputs(true);break;
      case 'restart':case 'clear':
        if(!state.demo){modal(t('清空本次核对？','Clear this check?'),`<p>${t('将移除页面中的数据和结果，电脑上的原始文件不会改变。','This will clear the inputs and current report. Original files are unchanged.')}</p>`,btn('close',t('取消','Cancel'),'','outline')+btn('new',t('确定清空','Clear all'),'trash','primary'));break}
      case 'new':blank();inputs(true);break;
      case 'demo':demo(false);break;
      case 'demo-boxes':demo(false,'boxes');break;
      case 'balanced':demo(true,state.demo);break;
      case 'prev':case 'next':page+=act==='next'?1:-1;drawTable();el('table').scrollTop=0;el('tablist').scrollIntoView({block:'nearest'});break;
      case 'copy-grid':{
        const {data}=activeRows();
        if(!data.length)return error(t('没有可复制的数量。','No quantities to copy.'));
        await copy(data.map(r=>r.slice(3).join('\t')).join('\n'),t('已复制当前筛选结果的数量区。请确认 SKU 和箱号顺序。','Copied filtered quantities. Verify SKU and carton order before pasting.'));break;
      }
      case 'print':printReport();break;
      case 'export':exportReport();break;
      case 'export-diffs':exportReport(true);break;
      default:if(hosted)await CWService.action(act,{zh,lang,t,modal,close,toast,error,el,field});
    }
  }
  document.addEventListener('click',async event=>{
    const button=event.target.closest('[data-act]');
    if(!button)return;
    const act=button.dataset.act;
    if(act==='offline')return;
    event.preventDefault();
    try{await action(act)}catch(e){error(e.message||t('操作失败，请重试。','Try again.'))}
  });
  document.addEventListener('change',async event=>{
    const target=event.target, id=target.id;
    if(id==='sheet'||id==='head')await changeMap(id);
    if(id==='diffOnly'){diffOnly=target.checked;page=0;drawTable()}
    if(id==='file-pack'||id==='file-order'){
      const f=target.files[0];target.value='';
      await file(id.slice(5),f);
    }
  });
  document.addEventListener('input',event=>{
    if(event.target.id==='search'){query=event.target.value;page=0;drawTable()}
  });
  document.addEventListener('close',event=>{
    if(event.target.id==='dialog'&&!event.target.open){selection=null;event.target.innerHTML=''}
  },true);
  for(const ev of ['dragover','dragleave','drop']) document.addEventListener(ev,event=>{
    if(el('dialog').open||screen!=='input'){if(ev==='drop'||ev==='dragover')event.preventDefault();return}
    const area=event.target.closest('.data-area');
    if(ev==='dragleave'){if(area&&!area.contains(event.relatedTarget))area.classList.remove('hover');return}
    event.preventDefault();if(!area)return;
    if(ev==='dragover'){area.classList.add('hover');return}
    area.classList.remove('hover');
    if(event.dataTransfer.files.length!==1){error(t('一次拖入一个文件。','Drop one file at a time.'));return}
    file(area.id.slice(5),event.dataTransfer.files[0]);
  });
  document.addEventListener('paste',event=>{
    if(el('dialog').open||screen!=='input'||event.target.closest('input,textarea,[contenteditable]'))return;
    const target=event.target.closest('.data-area');
    const kind=target?target.id.slice(5):!state.pack?'pack':!state.order?'order':'';
    if(!kind)return;
    const raw=event.clipboardData?.getData('text/plain');
    if(raw&&/[\n\t]/.test(raw)){
      event.preventDefault();pasted(kind,raw,true);
    }
  });
  window.addEventListener('afterprint',()=>{document.body.classList.remove('print-mode');el('print').innerHTML=''});
  if(location.hash==='#demo')demo(false);
  else if(location.hash==='#boxes')demo(false,'boxes');
  else if(hosted&&(location.hash==='#quote'||location.hash==='#lookup'))action(location.hash.slice(1));
})();
