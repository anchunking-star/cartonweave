// The static shell also serves as the accessible, pre-rendered first page.
function cwShell(lang, hosted=false){
  const zh=lang==='zh', t=(a,b)=>zh?a:b;
  const {esc,mark,icon,btn,artwork,repo}=CWView;
  const art=artwork;
  const template=btn('sample-file',t('Excel 样表','Sample XLSX'),'download','flat no-xs');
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
        <p>${t('对照订单，查出哪一单少装、多装或装错箱。只有装箱单也能算件数、重量和体积。','Compare packed units with each order or carton plan. A packing list alone gives you counts, weights and volume.')}</p>
        ${btn('demo',t('看一份差异报告','See a sample report'),'play','flat green quick-demo','id="quick-demo"')}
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
          ${btn('run',t('开始核对','Check packing list'),'check','primary start')}
          <p id="qty-example" role="status" class="qty-example">${t('例如，C001~C003 填 12，每箱 12 件，共 36 件。','For C001~C003, 12 per carton means 36 units in all.')}</p></div>
          <div id="in-error" class="err" role="alert" hidden></div>
        </div>
        <div class="under"><button type="button" class="text-link" data-act="privacy">${icon('lock',15)}${t('文件只在本机处理','Files stay on your device')}</button><span class="under-dot">/</span>
          ${btn('sample-file',t('下载 Excel 样表','Download sample workbook'),'download','flat green')}
          <span class="grow"></span>${btn('clear',t('清空','Clear all'),'trash','flat soft','hidden id="clear"')}
        </div>
        <aside class="sample" id="demo">
          ${art}
          <div class="sample-text"><h2>${t('装了 192 件，两张单的尺码却串了','192 units packed, two orders mixed up')}</h2>
          <p>${t('第一单少了两件 S 码，多了两件 M 码。第二单正好相反。打开样例，看看该复查装箱单的哪几行。','One order is short two small shirts and has two extra mediums. The other has the opposite problem. See which packing rows to check.')}</p></div>
          ${btn('demo',t('看 4 处差异','See all 4 differences'),'play','outline demo-btn')}
        </aside>
        <div class="secondary-example">${btn('demo-boxes',t('看逐箱核对样例，两箱各 75 件，10 件放错了箱','Check a carton plan with 10 items in the wrong boxes'),'play','flat green')}</div>
      </div>
      <section id="results" aria-label="${t('核对报告','Reconciliation report')}" hidden></section>
      <section id="service">
        <div class="service-bar"><div><strong>${t('每次交货都要按客户的格式重排 Excel？','Does your buyer need a different Excel layout?')}</strong>
        <p>${t('只需核对或导出差异，用上面的免费工具就够了。客户指定了列名、箱号顺序或分组时，可以用两箱虚构数据试排。','Use the free report for quantity checks. If your buyer requires a specific column order or grouping, try the layout with two sample cartons first.')}</p>
        </div>${hosted?btn('quote',t('查看参考价','See estimates'),'chat','outline'):`<a class="btn outline" href="https://cartonweave.anchunking.chatgpt.site/${lang}?src=offline&amp;job=cartons#quote" target="_blank" rel="noopener noreferrer">${t('联网查看定制参考价','See layout prices online')}</a>`}</div>
      </section>
      <details class="guide" id="guide">
        <summary>${t('表格怎么填？','What columns do I need?')}${icon('down')}</summary>
        <div class="guide-text">${cwHelp(zh)}</div>
      </details>
    </main>
    <footer class="frame"><div class="foot-name">CartonWeave <span>v1.0.3</span></div><div class="footlinks">
      ${hosted?`<a href="/CartonWeave-${lang}.html?v=1.0.3" download data-act="offline">${icon('download',15)}${t('离线版','Offline copy')}</a>`:''}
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
  const hint=pack?t('至少要有箱号、货号和实装件数','Include carton ID, SKU and units packed'):t('填货号和应发件数。加箱号可逐箱核对','Include SKU and units ordered. Add carton IDs to check each box.');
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
