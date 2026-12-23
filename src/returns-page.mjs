// The workbook and the page are fictional exercises. No inputs, shipments or credentials.
import {writeFileSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {Script} from 'node:vm';
import {favicon} from '../build.mjs';

const css=readFileSync(new URL('returns.css',import.meta.url),'utf8');
const behavior=readFileSync(new URL('returns.js',import.meta.url),'utf8');
const symbols={
 down:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
 lang:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-6 6-6 12 0 18 6-6 6-12 0-18Z"/>'
};
const icon=type=>'<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none">'+symbols[type]+'</svg>';
const defaults={origin:'https://anchunking-star.github.io/cartonweave',page:lang=>'/warehouse-returns-'+lang+'.html',home:lang=>'index.html#'+lang,other:lang=>'warehouse-returns-'+lang+'.html',base:'',aside:'',foot:'',addon:'',self:false};

export function returnsPage(lang,parts={}){
  const zh=lang==='zh',t=(c,e)=>zh?c:e,other=zh?'en':'zh';
  const opts={...defaults,...parts};
  const {origin,page,home,base,aside,foot,addon,self}=opts;
  const title=t('FBA 移除订单怎么核对海外仓实收与换标费？附 Excel 练习','FBA removal reconciliation | Warehouse receipts and relabeling fees');
  const desc=t('申请移除 120 件，实收 108 件。用退仓实例核对已发、实收和换标作业，找到合计数隐藏的四处差异。附 Excel 和 WPS 样表。','Compare removal shipments with warehouse receipts and relabeling counts. Find four discrepancies hidden by matching totals. Free Excel and WPS exercise.');
  const workbook='CartonWeave-removals-'+lang+'.xlsx';
  // Standalone practice pages carry their own workbook, even with JavaScript disabled.
  const download=self?base+workbook:'data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,'+
    readFileSync(new URL('../docs/'+workbook,import.meta.url),'base64');
  const localHint=self?'':t('本页已含 Excel，打开后可断网取表。','The workbook is built into this page. Save it offline.')+
    ' <a class="fallback" href="'+workbook+'" download>'+t('备用直链','Separate file')+'</a>';
  const data={lines:[['RM-101','FX01',36,34],['RM-101','FX02',28,30],['RM-102','FX01',30,32],['RM-102','FX02',14,12]],
    services:[[t('清点','Counting'),8,108,108],[t('上架','Putaway'),15,96,96],[t('换标','Relabeling'),35,84,108]],
    verified:[20,16,28,30,6,8],
    inputs:[[108,96,108],[108,96,84],[123,88,84]]};
  const tables=head=>'<thead><tr>'+head.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead>';
  const stockRows=data.lines.map(([a,b,c,d])=>`<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td><td>${d}</td><td>${c<d?'+2':'−2'}</td></tr>`).join('');
  const serviceRows=data.services.map(([a,b,c,d])=>`<tr><th scope="row">${a}</th><td>$${(b/100).toFixed(2)}</td><td>${c}</td><td>${d}</td><td>$${((d-c)*b/100).toFixed(2)}</td></tr>`).join('');
  const script='const demo='+JSON.stringify(data)+';\n'+behavior+'\n'+addon;
  new Script(script);
  return `<!doctype html>
<html lang="${zh?'zh-CN':'en'}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src ${self?"'self'":"'none'"}">
<title>${title} | CartonWeave</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${origin+page(lang)}"><link rel="alternate" hreflang="zh-Hans" href="${origin+page('zh')}"><link rel="alternate" hreflang="en" href="${origin+page('en')}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:url" content="${origin+page(lang)}"><meta property="og:type" content="website">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(favicon)}">
<style>${css}</style>
</head><body>
<header><nav><a class="brand" data-home href="${home(lang)}">${favicon}CartonWeave</a>
<div class="links"><a class="back" data-home href="${home(lang)}">${t('装箱单核对','Packing lists')}</a><a class="locale" lang="${other}" data-other href="${opts.other(other)}">${icon('lang')}${t('EN','中文')}</a></div></nav></header>
<main>
<section class="lead">
 <div>
  <p class="tag">${t('海外仓退仓练习','Warehouse returns')} <i></i> ${t('虚构数据','Fictional example')}</p>
  <h1>${t('申请移除 120 件，<br>只收到 108 件。<br>少了 12 件吗？','120 units requested.<br>108 received.<br>Are 12 missing?')}</h1>
  <p>${t('8 件已取消，4 件仍在处理。发运和收货都是 108 件。但两张移除单的货号明细对不上，换标费还得另查。','Eight units were canceled and four are pending. Shipped and received totals both read 108. Four item lines still disagree, and the label bill needs a separate check.')}</p>
  <div class="actions"><a id="workbook" class="primary" download="${workbook}" href="${download}">${icon('down')}${t('下载 Excel 练习','Get the Excel exercise')}</a><a class="jump" href="#intake">${t('网页试算','Try it here')}</a></div>
  <small>${localHint||t('无需注册。中英文样表已在 Excel 16 和 WPS 12 桌面版复测。','No sign-in. Samples tested in desktop Excel 16 and WPS 12.')}</small>
 </div>
 <figure>
  <figcaption>${t('移除申请去向','Removal status')}<strong>120 <em>${t('件','units')}</em></strong></figcaption>
  <div class="bar" aria-hidden="true"><i></i><i></i><i></i></div>
  <div class="legend">
  ${[[t('已发','Shipped'),108],[t('取消','Canceled'),8],[t('处理中','Pending'),4]].map(([l,n])=>'<div><span>'+l+'</span><b>'+n+'</b></div>').join('')}
  </div>
  <div class="track"><span>${t('已发','Shipped')}<b>108</b></span><svg aria-hidden="true" viewBox="0 0 135 42" fill="none"><path d="M1 22h132" stroke="#82bcae" stroke-width="1.6" stroke-dasharray="3 4"/><rect x="49" y="2" width="37" height="37" rx="12" fill="#bbeedc"/><path d="M56 15 67.5 9 79 15v12l-11.5 6L56 27ZM56 15l11.5 6L79 15M67.5 21v12M62 12l11 6v6" stroke="#105646" stroke-linejoin="round" stroke-width="1.65"/><path d="m127 17 6 5-6 5" stroke="#82bcae" stroke-width="1.6"/></svg><span>${t('仓库实收','Received')}<b id="hero-total">108</b></span></div>
  <div class="reading"><span>${t('收货差异行数','Intake gaps')}<b id="hero-count">4</b></span><span>${t('账单净差额','Net bill gap')}<b id="hero-bill">$8.40</b></span></div>
 </figure>
</section>
<section id="intake" class="block">
 <div class="intro">
 <h2>${t('总数对，货号也对吗？','Right total, right items?')}</h2>
 <p>${t('这两张单来自同一家店铺，收货仓和库存状态相同。只按移除单或货品汇总，件数都对。把移除单号和货品编码（FNSKU）一起看，才能发现错位。','One shop, receiving warehouse and stock condition. Totals by order or item alone agree. Pair each removal ID with the FNSKU to see the four gaps.')}</p>
 <p class="hint">${t('对照表格的「收货作业」页。六次复点件数依次为 20、16、28、30、6、8。','See Intake in the workbook. Six verified counts are 20, 16, 28, 30, 6 and 8 units.')}</p>
 </div>
 <div class="calc">
 <div class="modes" role="group" aria-label="${t('切换收货记录','Intake records')}"><button data-receive="0" aria-pressed="true">${t('原始录入','First entry')}</button><button data-receive="1" aria-pressed="false">${t('按回执复点','After recount')}</button></div>
 <table id="receipts" aria-label="${t('按移除单及货号核对','Compare by removal and item')}">${tables(t(['移除单','FNSKU','已发','实收','差额'],['Order','FNSKU','Sent','In','Gap']))}<tbody>${stockRows}</tbody>
 <tfoot><tr><th colspan="2" scope="row">${t('合计','Total')}</th><td>108</td><td id="in-total">108</td><td id="in-diff">0</td></tr></tfoot></table>
 <p class="result" id="receipt-result" role="status">${t('4 处差异互相抵消。先查同一单上的两个货号。','Four gaps cancel out. Check both items on each removal.')}</p>
 </div>
</section>
<section class="block" id="services">
 <div class="intro">
 <h2>${t('收了 108 件，就换 108 张标？','Did all 108 units need labels?')}</h2>
 <p>${t('作业单记了 84 件，原账单写了 108 件。样例每件 0.35 美元，要核实的是 24 件对应的作业凭据。','The work log shows 84 labels. The original bill shows 108. At a fictional $0.35 each, check the records for the other 24 units.')}</p>
 <p class="hint">${t('试试「两项相抵」。即使账单和记录总金额相等，清点和上架也可能分别出现差异。','Try “Offsetting”. Counting and putaway can disagree even when both totals are identical.')}</p>
 </div>
 <div class="calc">
 <div class="modes" role="group" aria-label="${t('切换作业账单','Service bill scenarios')}">${t(['原账单','核实更正','两项相抵'],['Original','Corrected','Offsetting']).map((x,i)=>'<button data-bill="'+i+'" aria-pressed="'+(i===0)+'">'+x+'</button>').join('')}</div>
 <table id="charges" aria-label="${t('按项目对比记录与账单','Compare billed and recorded services')}">${tables(t(['作业','单价','记录','计费','金额差'],['Service','Rate','Log','Bill','Gap']))}<tbody>${serviceRows}</tbody>
 <tfoot><tr><th colspan="4" scope="row">${t('账单减作业记录','Bill less recorded work')}</th><td id="fee-gap">$8.40</td></tr></tfoot></table>
 <p class="result" id="bill-result" role="status">${t('计费比记录多 24 件，差额 8.40 美元。先核对凭据。','24 more labels billed than recorded. Check the $8.40 gap.')}</p>
 </div>
</section>
<noscript>${t('可在上方下载练习表，直接查看公式。网页切换示例需要 JavaScript。','Download the workbook to see the formulas. The scenario buttons need JavaScript.')}</noscript>
${aside}
<section class="steps">
 <h2>${t('怎样用表格复核','Check the workbook yourself')}</h2>
 <ol>
 <li>${t('先看「发运记录」。申请数减去取消和处理中，得到本例的已发数。这里没有弃置项。实际核对要统一店铺、站点、库存状态和截止时间，单列弃置。','Open Dispatch. Subtract canceled and pending units from requests in this example. It has no disposals. In real work, separate disposals and align shop, market, stock condition and cutoff.')}</li>
 <li>${t('按同一移除单和 FNSKU 累加发运明细。追踪号可能对应多种货品，缺少逐箱对应关系时，保留发运行，不据此判断哪一箱少货。','Sum shipped items by removal and FNSKU. A tracking ID may cover several products. Keep each shipment line. Without a carton map, the data cannot locate a discrepancy in a specific box.')}</li>
 <li>${t('在「收货作业」页按第 15 行复点结果填 D4 至 D9。假设双方确认实际换标 84 件，把「作业账单」的 D6 改成 84。两组差异均归零。','Enter the six counts from row 15 into D4:D9 on Intake. Assuming both sides confirmed 84 labels, enter 84 in D6 on Service bill. Both gap counts should be zero.')}</li>
 <li>${t('再在「作业账单」将 D4 与 D5 分别改为 123 和 88。清点和上架的差额恰好是正负 1.20 美元。合计为 0，仍有两项待查。','Now set D4 and D5 on Service bill to 123 and 88. The counting and putaway gaps are +$1.20 and −$1.20. Two lines still need review despite a zero net gap.')}</li>
 </ol>
 <p>${t('字段参考','Report fields')} · <a href="https://developer-docs.amazon/sp-api/docs/report-type-values-fba" rel="noreferrer">${t('Amazon 移除订单明细与发运明细','Amazon FBA removal order and shipment detail reports')}</a></p>
 <p>${t('独立教学实例。所有数字和费率均为虚构。样表只适用于给出的四组明细，不连接卖家账号。差异不能证明丢件或多收。请核对原始凭证、计费条件和时间范围。','Independent exercise with invented rates and records. Only the four example pairs are covered. No seller account connection. Gaps do not establish a loss or overcharge. Check evidence, billing terms and dates.')}</p>
 ${self?'':`<p><a href="https://github.com/anchunking-star/cartonweave/issues/new?template=layout.yml" rel="noreferrer">${t('在 GitHub 建议一种退仓表格格式','Suggest a returns layout on GitHub')}</a> · ${t('留言需登录且公开可见。只用虚构的表头和数字，勿贴文件、真实单号、客户资料或联系方式。','Signing in is required to post publicly. Use invented headers and quantities only. Do not share files, real identifiers, customer details or contact information.')}</p>`}
</section></main>
<footer><div><span>CartonWeave</span><small>${foot||t('本页练习仅在浏览器内运行。表格可下载后断网使用。','This exercise runs in your browser. Use the downloaded workbook offline.')}</small></div></footer>
<script>${script.replace(/<\/script/gi,'<\\/script')}</script>
</body></html>`;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 for(const lang of ['zh','en']){
  const dest=new URL('../docs/warehouse-returns-'+lang+'.html',import.meta.url);
  writeFileSync(dest,returnsPage(lang));console.log('Built warehouse-returns-'+lang+'.html');
 }
}
