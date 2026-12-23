// The static shell also serves as the accessible, pre-rendered first page.
function cwShell(lang, hosted=false){
  const zh=lang==='zh', t=(a,b)=>zh?a:b;
  const {esc,mark,icon,btn,artwork,repo}=CWView;
  const art=artwork;
  const template=btn('sample-file',t('下载模板','Sample XLSX'),'download','flat no-xs');
  const support=btn('help',t('使用说明','How to use'),'help','flat nav-help');
  const consult=hosted?btn('quote',t('定制询价','Custom templates'),'','small outline contact'):'';
  const buttonLang=btn('language',t('EN','中文'),'globe','flat language',`lang="${zh?'en':'zh'}"`);
  return `<a class="skip" href="#main">${t('跳到工作区','Skip to workspace')}</a>
    <header class="nav"><div class="frame navin">
      <a class="brand" href="#top" data-act="top">${mark}<span>CartonWeave</span></a>
      <nav aria-label="${t('导航','Main navigation')}">${support}${template}${buttonLang}${consult}</nav>
    </div></header>
    <main id="main" class="frame" tabindex="-1">
      <h1 id="headline" tabindex="-1">${t('混装箱核对','Packing list checker')}</h1>
      <div id="inputs">
        <div class="lead">
        <p>${t('按采购单和 SKU 核对装箱数量。同一箱有多款商品，重量和体积只算一次。','Match packed quantities to each PO and SKU. Count each carton’s weight and volume once.')}</p>
        ${btn('demo',t('试用示例','Try example'),'play','flat green quick-demo','id="quick-demo"')}
        </div>
        <div class="entry-panel">
          <div class="pair">
          ${['pack','order'].map((kind,i)=>`<section class="card" aria-labelledby="title-${kind}">
            <div class="card-head"><h2 id="title-${kind}">${icon(i?'order':'box',22)}${i?t('订单或装箱计划','Order or box plan'):t('装箱明细','Packing list')}${i?`<span class="opt">${t('选填','Optional')}</span>`:''}</h2>
              ${btn('paste-'+kind,t('粘贴数据','Paste data'),'paste','flat green paste')}
            </div>
            <div id="area-${kind}" class="data-area">${cwEmpty(kind,zh)}</div>
            <input type="file" id="file-${kind}" accept=".xlsx,.csv,.tsv,.txt" hidden>
          </section>`).join('')}
          </div>
          <div class="control-strip"><div class="qty"><span id="qtylabel">${t('连号箱数量','Range quantities')}</span>
          <div class="segment" role="group" aria-labelledby="qtylabel">${btn('each',t('每箱件数','Per carton'),'','seg','aria-pressed="true"')}${btn('total',t('整行均分','Split total'),'','seg','aria-pressed="false"')}</div>
          ${btn('rules',t('更多设置','Settings'),'settings','flat soft')}</div>
          ${btn('run',t('开始核对','Check packing list'),'check','primary start')}</div>
          <div id="in-error" class="err" role="alert" hidden></div>
        </div>
        <div class="under"><button type="button" class="text-link" data-act="privacy">${icon('lock',15)}${t('文件只在本机处理','Files stay on your device')}</button><span class="under-dot">/</span>
          ${btn('sample-file',t('下载 Excel 模板','Download sample workbook'),'download','flat green')}
          <span class="grow"></span>${btn('clear',t('清空','Clear all'),'trash','flat soft','hidden id="clear"')}
        </div>
        <aside class="sample" id="demo">
          ${art}
          <div class="sample-text"><h2>${t('都是 192 件，怎么还会发错？','192 ordered. 192 packed. What’s off?')}</h2>
          <p>${t('试试两张采购单、8 个箱子的示例，找出互相抵消的 4 处数量差异。','Try two purchase orders and eight cartons. Find four differences that cancel out in the totals.')}</p></div>
          ${btn('demo',t('查看示例','Try the example'),'play','outline demo-btn')}
        </aside>
        <div class="secondary-example">${btn('demo-boxes',t('再试一例 · 两箱各 75 件，货号总数都对，怎么还会装错箱？','Another example · Both cartons have 75 items. Which items are in the wrong box?'),'play','flat green')}</div>
      </div>
      <section id="results" aria-label="${t('核对报告','Reconciliation report')}" hidden></section>
      <section id="service">${hosted?`<div class="service-bar"><div><strong>${t('需要套用客户指定的 Excel 格式？','Need to match a buyer’s Excel format?')}</strong><p>${t('可先用模拟数据评估表头映射、混箱矩阵或固定版式。无需上传原表。','Explore column mapping, carton matrices or a fixed layout with sample data. Keep the original workbook private.')}</p></div>${btn('quote',t('查看参考价','See estimates'),'chat','outline')}</div>`:''}</section>
      <details class="guide" id="guide">
        <summary>${t('表格怎么填？','What columns do I need?')}${icon('down')}</summary>
        <div class="guide-text">${cwHelp(zh)}</div>
      </details>
    </main>
    <footer class="frame"><div class="foot-name">CartonWeave <span>v1.0.2</span></div><div class="footlinks">
      ${hosted?`<a href="/CartonWeave-${lang}.html?v=1.0.2" download data-act="offline">${icon('download',15)}${t('离线版','Offline copy')}</a>`:''}
      ${hosted?btn('lookup',t('查询询价','Check request'),'','flat'):''}
      ${btn('privacy',t('隐私说明','Privacy'),'','flat')}
      <a href="${repo}" target="_blank" rel="noopener noreferrer">GitHub</a>
      <a href="${repo}/issues/new/choose" target="_blank" rel="noopener noreferrer">${t('反馈','Feedback')}</a>
    </div></footer>
    <dialog id="dialog" aria-labelledby="d-title"></dialog>
    <div id="toast" class="toast" role="status" hidden></div><div id="print"></div>`;
}
function cwEmpty(kind,zh) {
  const t=(a,b)=>zh?a:b,pack=kind==='pack';
  const hint=pack?t('箱号、SKU、数量','Carton ID, SKU, quantity'):t('SKU、应发数量，可加采购单号或箱号','SKU, ordered quantity, optional PO or carton');
  return `<button type="button" class="drop" data-act="file-${kind}" data-drop="${kind}" aria-label="${pack?t('选择装箱明细','Select a packing list'):t('选择订单','Select an order')}">
    <span class="dropicon">${CWView.icon(pack?'upload':'sheet',25)}</span>
    <span class="drop-title"><b>${t('选择文件','Choose a file')}</b>${t(' 或拖入此处',' or drop it here')}</span>
    <span class="drop-hint">${hint}</span>
    <span class="drop-formats">XLSX, CSV, TSV <i></i> ${t('最大 10 MB','10 MB max')}</span>
  </button>`;
}
function cwHelp(zh){
  const rows=zh?[
    ['装箱明细','第一行放表头。每行写箱号、SKU 和正整数件数。若同箱混装多个 SKU，逐行重复箱号。可加采购单号、整箱毛重和净重（kg）、长宽高（cm）。'],
    ['连号箱','C001~C003 表示 3 箱。每箱 12 件时合计 36 件。若表里写的是 36 件，改选“整行均分”。分配不均要逐箱填写。箱号本身有连字符时，可在更多设置中按原样读取。'],
    ['订单或装箱计划','至少要有 SKU 和应发数量。两表都有采购单号时，按采购单与 SKU 配对。计划表有箱号时还会逐箱核对。未提供计划表时，只汇总实装并检查异常。'],
    ['混装与重号','一批内，每个箱号只代表一个实物箱。同箱毛重可重复填写或只填一行，数值冲突会提示。不同货件若复用箱号，请先加前缀。件数始终按明细累计。'],
    ['编码与范围','保留大小写和前导零，去掉编码两端空白。请把编码列设为文本，避免 Excel 将箱号转成日期。先去掉小计，补齐合并行。每表最多 25,000 行、300 列、30 万个非空单元格。展开后合计最多 50,000 行、20,000 箱。'],
    ['报告','Excel 报告是核对时的快照，不会改动源文件。报告按装箱数量减应发数量计算差额。正数为多装，负数为少装。请与实际货物和客户要求复核。']
  ]:[
    ['Packing list','Start with headers. Enter a carton ID, SKU and positive unit count per row. Repeat the carton ID for mixed SKUs. Optionally add a PO, gross and net kg per carton, length, width and height in cm.'],
    ['Carton ranges','C001~C003 means three cartons. At 12 units per carton the line holds 36 units. If the row says 36, choose Split total. Enter uneven splits separately. Use literal IDs in Settings for hyphenated labels.'],
    ['Order or box plan','Include SKU and ordered quantity. With PO on both sheets, checks use PO and SKU. Include carton IDs on the plan to compare individual boxes too. Without a plan, only the packing list is summarized and checked.'],
    ['Mixed cartons','Use a unique ID for each physical carton in a shipment. Enter the same gross weight on each line or enter it once. Conflicts are flagged. Add prefixes if different shipments reuse carton IDs. Quantities always add up across lines.'],
    ['Identifiers and limits','Matching trims outer spaces and preserves case and leading zeros. Store IDs as text in Excel. Remove subtotals and fill merged cells. Each input supports 25,000 rows, 300 columns and 300,000 nonempty cells. After expansion, the combined limit is 50,000 rows and 20,000 cartons.'],
    ['Report','The Excel report is a snapshot. Originals are unchanged. Variance equals packed minus ordered. A positive value is over, a negative value is short. Verify against physical goods and buyer requirements.']
  ];
  return rows.map(([k,v])=>`<h3>${k}</h3><p>${v}</p>`).join('');
}
