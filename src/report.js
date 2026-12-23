// One set of report tables backs the preview, printout and XLSX export.
const CWReport=(()=>{
  function titles(lang){
    const zh=lang==='zh';
    return zh?{packed:'已装',ok:'相符',over:'多装',short:'少装',missing:'未装',extra:'计划外'}:
              {packed:'Packed',ok:'Match',over:'Over',short:'Short',missing:'Missing',extra:'Unplanned'};
  }
  function split(result,lang,settings={}) {
    const t=(a,b)=>lang==='zh'?a:b, st=result.stat, label=titles(lang);
    const po=t('采购单号','PO'), box=t('箱号','Carton'), qty=t('实装件数','Packed units'), source=t('明细行号','Packing rows'), per=t('每箱件数','Per carton');
    const order=t('应发件数','Ordered units'), basis=t('整行均分','Split total');
    const gross=t('毛重 (kg)','Gross (kg)'), net=t('净重 (kg)','Net (kg)'), cbm=t('体积 (m³)','Volume (m³)');
    const state=st.errors?t('数据有误','Invalid data'):st.diffs?t('存在差异','Differences found'):st.warnings?t('有待确认项','Review needed'):result.expected?t('数量相符','Matched counts'):t('仅汇总装箱','Packing summary only');
    const summary={id:'summary',name:t('核对摘要','Summary'),filter:false,widths:[32,54],rows:[
      [t('项目','Metric'),t('核对结果快照','Report snapshot')],[t('结果','Status'),state],
      [t('匹配字段','Comparison key'),[...(result.byPO?[po]:[]),...(result.byBox?[box]:[]),'SKU'].join(' + ')],
      [t('连号箱件数','Packing range basis'),settings.qtyMode==='total'?basis:per],
      [t('箱号处理','Carton interpretation'),settings.literal?t('原样读取','Literal IDs'):t('展开连续箱号','Expand ranges')],
      [t('错误','Errors'),st.errors],[t('待确认','Review items'),st.warnings]
    ]};
    if(result.byBox)summary.rows.push([t('计划表连号件数','Plan range basis'),settings.orderMode==='total'?basis:per]);
    const issues={id:'issues',name:t('源表检查','Input checks'),widths:[17,17,17,23,24,88],freeze:1,rows:[
      [t('级别','Level'),t('来源','Source'),t('行号','Row'),box,'SKU',t('提示','Review note')],
      ...result.issues.map(x=>[x.level==='error'?t('错误','Error'):t('待确认','Review'),x.source==='order'?t('计划','Order'):t('装箱','Packing'),x.row,x.box,x.sku,x.text])
    ]};
    if(st.extra)summary.rows.push([t('未列出的提示数','Additional checks not shown'),st.extra]);
    if(st.errors)return [summary,issues];
    const list=v=>{const a=[...v];return a.length>60?a.slice(0,60).join(', ')+' … ('+a.length+')':a.join(', ')};
    const audit={id:'audit',name:t('数量核对','Reconciliation'),widths:[16,...result.byPO?[20]:[],...result.byBox?[18]:[],24,16,16,17,32,23,23],freeze:2,delta:4+Number(result.byPO)+Number(result.byBox),rows:[
      [t('状态','Status'),...result.byPO?[po]:[],...result.byBox?[box]:[],'SKU',order,qty,t('差额','Variance'),t('实装箱号','Packed in'),source,t('订单行号','Order rows')],
      ...result.groups.map(g=>[label[g.state],...result.byPO?[g.po]:[],...result.byBox?[g.box]:[],g.sku,g.ordered,g.packed,g.delta,list(g.boxes),list(g.packRows),list(g.orderRows)])
    ]};
    const pack={id:'cartons',name:t('逐箱汇总','Cartons'),widths:[22,25,36,14,16,16,16,16,16,18,23],rows:[
      [box,po,'SKU',qty,gross,net,t('长 (cm)','Length cm'),t('宽 (cm)','Width cm'),t('高 (cm)','Height cm'),cbm,source],
      ...result.cartons.map(c=>[c.id,list(c.pos),list(c.skus),c.units,c.gross??null,c.net??null,c.l??null,c.w??null,c.h??null,c.cbm??null,list(c.lines.map(x=>x.row))])
    ]};
    const lines={id:'lines',name:t('装箱展开','Packing lines'),widths:[21,22,30,18,22],rows:[
      [box,po,'SKU',qty,source],...result.actual.map(a=>[a.box,a.po,a.sku,a.qty,a.row])
    ]};
    const matrixAvailable=st.cartons<=290 && result.matrix.length*st.cartons<=180000 && result.actual.length<=40000;
    const matrix=matrixAvailable?{id:'matrix',name:t('装箱矩阵','Box matrix'),widths:[20,22,14,...Array(st.cartons).fill(15)],freeze:3,filter:false,rows:[
      [po,'SKU',qty,...result.cartons.map(b=>b.id)],
      ...result.matrix.map(row=>[row.po,row.sku,row.units,...result.cartons.map(b=>row.cells.get(b.id)??null)])
    ]}:null;
    const missing=t('未提供完整数值','Incomplete or absent');
    summary.rows.push([t('实装箱数','Cartons'),st.cartons],[t('其中混装箱','Mixed cartons'),st.mixed],[t('实装 SKU 数','Distinct packed SKUs'),st.skus],[qty,st.units]);
    if(result.expected)summary.rows.push([order,st.ordered],[t('差异项数','Discrepancies'),st.diffs],[t('少装件数','Short units'),st.short],[t('多装件数','Over units'),st.over],[t('差额口径','Variance basis'),t('实装件数减应发件数','Packed minus ordered')]);
    summary.rows.push([gross,st.gross??missing],[net,st.net??missing],[cbm,st.volume??missing]);
    if(!matrix)summary.rows.push([t('矩阵未导出','Matrix omitted'),t('超过矩阵上限，请使用装箱展开。','Matrix limit reached. Use Packing lines.')]);
    if(st.cartons>60 || result.actual.length>60)summary.rows.push([t('较长明细','Long lists'),t('摘要字段只显示前 60 项，请以装箱展开为准。','List cells show up to 60 entries. See Packing lines.')]);
    return [summary,result.expected?audit:null,st.warnings?issues:null,pack,matrix,lines].filter(Boolean);
  }
  return {split,titles};
})();
