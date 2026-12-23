// Build entirely offline with Node 20+. No network, dependencies or minification.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {runInNewContext,Script} from 'node:vm';
const get=(file,enc='utf8')=>readFileSync(new URL(file,import.meta.url),enc);
const src=n=>get('src/'+n+'.js');
const head=['import','core','demo','xlsx-reader','xlsx-writer','report','view','shell'].map(src).join('\n');
const samples=Object.fromEntries(['zh','en'].map(k=>[k,get(`docs/CartonWeave-sample-${k}.xlsx`,'base64')]));
const css=get('src/style.css')+'\n'+get('src/layout.css');
const {cwShell,mark}=runInNewContext(src('view')+src('shell')+'\n;({cwShell,mark:CWView.mark})');
export const favicon=mark;
export function build(lang,service='',extra='',metadata=''){
  const hosted=!!service;
  const script=head+'\nconst CWSamples='+JSON.stringify(samples)+';\n'+service+'\n'+src('app');
  new Script(script);
  const zh=lang==='zh';
  const title=(zh?'混装箱核对与装箱矩阵 | 免费 Excel 装箱单检查':'Packing list checker for mixed cartons and POs')+' | CartonWeave';
  const desc=zh?'在本地按采购单、SKU 与箱号核对装箱单，找出少装、多装与错箱。混装箱毛重和体积只算一次，可导出 Excel 数量矩阵和差异报告。':'Compare a packing list to POs or a box plan. Catch shortages and misplaced SKUs, count each box once and export an Excel report. No file upload or login.';
  const csp=`default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src ${hosted?"'self'":"'none'"}; object-src 'none'; form-action 'none'; base-uri 'none';`;
  return `<!doctype html>
<html lang="${zh?'zh-CN':'en'}">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <meta name="theme-color" content="#00765f">
  <title>${title}</title>
  <meta name="description" content="${desc}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${desc}">
  <link rel="icon" href="data:image/svg+xml,${encodeURIComponent(favicon)}">
  ${metadata}
  <style>${css}\n${extra}</style>
</head>
<body id="top">
  <noscript>${zh?'请启用 JavaScript 以在本机核对表格。':'Enable JavaScript for local spreadsheet checks.'}</noscript>
  ${cwShell(lang,hosted)}
  <script>${script.replace(/<\/script/gi,'<\\/script')}</script>
</body>
</html>`.replace(/^[ \t]+$/gm, "");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  for (const lang of ['zh','en']){
    const dest=new URL('docs/CartonWeave-'+lang+'.html',import.meta.url);
    writeFileSync(dest,build(lang));
    console.log('Built '+fileURLToPath(dest));
  }
}
