// Icons, controls and reusable presentation helpers. No remote assets.
const CWView = (()=>{
  const paths={
    sheet:'M6 3h8l5 5v13H5V3h1 M14 3v6h5 M8 13h8M8 17h8 M12 13v4',
    file:'M5 3h9l5 5v13H5z M14 3v5h5 M9 14l2 2 4-4',
    download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
    copy:'M9 9h11v12H9zM6 16H4V3h11v3',
    paste:'M9 5H5v16h14V5h-4 M9 3h6v5H9zM9 12h6m-6 4h4',
    lock:'M6 10h12a1 1 0 0 1 1 1v9H5v-9a1 1 0 0 1 1-1M8 10V7a4 4 0 0 1 8 0v3M12 14v2',
    check:'M5 12l4 4L19 6',
    circle:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
    x:'M6 6l12 12 M18 6 6 18',
    edit:'M4 20l4-1L20 7l-3-3L5 16z M14 7l3 3',
    box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
    order:'M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21zM9 8h6M9 12h6M9 16h3',
    settings:'M4 6h3m4 0h9M4 12h10m4 0h2M4 18h5m4 0h7M7 4h4v4H7zM14 10h4v4h-4zM9 16h4v4H9z',
    warning:'M11.1 4.1a1 1 0 0 1 1.8 0L22 20H2zM12 10v4m0 3h.01',
    info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.4',
    globe:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M3 12h18 M12 3Q5 12 12 21Q19 12 12 3',
    find:'M16.5 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0M15.5 15.5L21 21',
    print:'M7 8V3h10v5M7 17H3V8h18v9h-4M7 14h10v7H7zM17 11h.2',
    help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M9 9a3 3 0 1 1 5 2c-1.4 1.2-2 1.2-2 3m0 3h.05',
    down:'M6 9l6 6 6-6',
    play:'M7 4l12 8-12 8z',
    chat:'M4 4h16v13h-9l-5 4v-4H4zM8 9h8M8 13h5',
    grid:'M3 4h18v16H3z M3 9h18 M3 14h18 M9 4v16 M15 4v16',
    scan:'M3 8V4h4M17 4h4v4M3 16v4h4m10 0h4v-4M7 8v8M10 8v8M14 8v8M17 8v8',
    reset:'M4 11a8 8 0 1 1 2 6M4 5v6h6',
    plus:'M12 5v14M5 12h14',
    trash:'M5 7h14M10 4h4M7 7l1 13h8l1-13M10 10v7M14 10v7'
  };
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" class="ico" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8"><path d="${paths[name]||''}"/></svg>`;
  const mark=`<svg xmlns="http://www.w3.org/2000/svg" width="36" height="38" viewBox="0 0 36 38" fill="none" aria-hidden="true"><path d="M18 1 34 9.6 18 18 2 9.6z" fill="#11ab87"/><path d="M2 12.5 16.6 20v16.8L2 28.5z" fill="#103f3d"/><path d="M19.4 20 34 12.5v6l-14.6 7.8z" fill="#19c79b"/><path d="M19.4 29.5 34 21.7v6.8l-14.6 8.3z" fill="#087e6b"/><path d="M9.3 5.7 25 14" stroke="#f7fffd" stroke-width="2.2"/></svg>`;
  const artwork=`<svg viewBox="0 0 204 128" fill="none" aria-hidden="true" class="parcel-art">
    <path d="M8 85 110 41 196 86 92 127Z" fill="#ceebe5"/><path d="M18 92 101 58 177 91 96 125Z" fill="#b7dfd6"/>
    <g stroke="#8fc3b9" stroke-linejoin="round"><path d="M5 59 59 34 102 54M122 115l72-30-21-10M32 110l23 11" stroke-dasharray="4 5"/></g>
    <path d="M46 45 100 20 151 43 96 70z" fill="#f4c584"/><path d="M46 45 96 69v49L46 93z" fill="#d79750"/><path d="M96 69 151 43v50l-55 25z" fill="#e6aa64"/>
    <path d="M68 34.8 79 29.7 130 53l-11 5.4Z" fill="#fff0d2"/><path d="M119 58.2 130 53v15l-11 5.4z" fill="#ffe1af"/><path d="M51 74l17 8v11l-17-8z" fill="#fbebd5"/>
    <path d="M55 79v5m3-3v5m3-4v5m3-3v5" stroke="#815b35" stroke-width="1.8"/>
    <path d="M17 62 45 49 74 63 46 77z" fill="#5dceac"/><path d="M17 62 46 76v28L17 90z" fill="#118c79"/><path d="M46 76 74 63v27l-28 14z" fill="#20ab90"/>
    <path d="M28 57 34 54 63 68l-6 3z" fill="#c9fae9"/><path d="M57 71 63 68v8l-6 3z" fill="#b4eddc"/>
    <g transform="translate(133 12) rotate(9 22 31)"><rect width="49" height="63" rx="5" x="1" y="4" fill="#004939" opacity=".19"/><rect width="49" height="63" rx="5" fill="white" stroke="#95cec0"/><path d="M10 15h18" stroke="#174744" stroke-width="3" stroke-linecap="round"/><path stroke="#a9d3c7" stroke-width="3" stroke-linecap="round" d="M20 26h18m-18 10h12m-12 10h16"/><path d="m9 26 2 2 4-5m-6 13 2 2 4-5" stroke="#079679" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="m10 45 4 4m0-4-4 4" stroke="#df6835" stroke-width="2" stroke-linecap="round"/></g>
    <circle cx="148" cy="84" r="19" fill="#064d43" stroke="#e7faf4" stroke-width="3"/><path d="m140 84 5 5 10-11" stroke="#fff" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M52 18v13M45.5 24.5h13M185 97v9m-4.5-4.5h9" stroke="#25aa90" stroke-width="2.4" stroke-linecap="round"/></svg>`;
  function btn(action,text,ico='',classes='',attrs=''){
    return `<button type="button" data-act="${action}" class="btn ${classes}" ${attrs}>${ico?icon(ico):''}${text}</button>`;
  }
  const opt=(value,label,selected)=>`<option value="${esc(value)}"${selected?' selected':''}>${esc(label)}</option>`;
  const select=(name,options,value,attrs='')=>`<span class="selector"><select id="${name}" ${attrs}>${options.map(([v,t])=>opt(v,t,String(value)===String(v))).join('')}</select>${icon('down',16)}</span>`;
  const repo='https://github.com/anchunking-star/cartonweave';
  function dialog(title,body,footer,zh,wide='') {
    return `<div class="dialog-card ${wide}"><div class="dialog-top"><h2 id="d-title">${esc(title)}</h2>${btn('close','','x','icon-only',`aria-label="${zh?'关闭':'Close'}"`)}</div><div class="dialog-body">${body}</div><div class="dialog-actions">${footer}</div></div>`;
  }
  function textTable(rows,n=5){
    if(!rows.length)return '';
    return `<div class="tbl-wrap small-table" tabindex="0"><table>${rows.slice(0,n).map((r,i)=>`<tr>${Array.from(r).slice(0,15).map(c=>`<${i===0?'th':'td'}>${esc(String(c??'').slice(0,80))}</${i===0?'th':'td'}>`).join('')}</tr>`).join('')}</table></div>`;
  }
  return {esc,icon,mark,artwork,btn,select,repo,dialog,textTable};
})();
