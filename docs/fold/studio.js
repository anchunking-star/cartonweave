'use strict';
(()=>{
const $=id=>document.getElementById(id), q=s=>document.querySelector(s);
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const symbols={
 down:'M6 9l6 6 6-6',file:'M6 3h8l5 5v13H6V3zm8 0v6h5M3 14h10m-4-4 4 4-4 4',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 desktop:'M2 4h20v13H2zM9 21h6m-3-4v4',phone:'M7 2h10q1 0 1 1v18q0 1-1 1H7q-1 0-1-1V3q0-1 1-1zm4 17h2',
 undo:'M4 10h11a6 6 0 0 1 0 12M4 10l6-6m-6 6 6 6',redo:'M20 10H9a6 6 0 0 0 0 12m11-12-6-6m6 6-6 6',
 history:'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l4 2',play:'M6 4v16l14-8Z',help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3h.01',
 close:'M6 6l12 12M18 6 6 18',send:'M12 20V4M5 11l7-7 7 7',check:'M4 13l5 5L20 6',arrow:'M8 5l7 7-7 7',tune:'M3 7h5m4 0h9M3 17h10m4 0h4M8 5v4h4V5zm5 10v4h4v-4z',
 reset:'M3 11a9 9 0 1 1 2 7M3 5v6h6',layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',frame:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 pin:'M12 22S4 14 4 10a8 8 0 0 1 16 0c0 4-8 12-8 12zm3-12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 star:'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z',
 compass:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 0v5m0 14v5M0 12h5m14 0h5M8 16l3-6 6-3-3 6z',
 moon:'M19 15A9 9 0 0 1 9 4a8.5 8.5 0 1 0 10 11zm-2-12v8m-4-4h8',
 signal:'M2 20v-4m5 4v-8m5 8V8m5 12V4m5 16V2',
 wave:'M2 7q2-3 5 0t5 0 5 0 5 0M2 12q2-3 5 0t5 0 5 0 5 0M2 17q2-3 5 0t5 0 5 0 5 0',
 pulse:'M1 12h5l3-8 5 16 3-10 2 2h4',
 heart:'M12 21 4 13C-3 6 6 0 12 7c6-7 15-1 8 6Z',bolt:'M14 1 4 14h7l-1 9 10-13h-7z',
 eye:'M2 12Q12-2 22 12 12 26 2 12zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 bag:'M3 6h7l2 2h9v12H3zm0 4h18m-6 6h3',plus:'M12 5v14M5 12h14',photo:'M3 4h18v16H3zM3 16l6-6 6 6 3-3 3 3M17 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
};
function icon(key){return '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="'+symbols[key]+'"/></svg>'}
document.querySelectorAll('i[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
const skinInfo={film:['海岸放映厅','横向选项 · 电影字幕','暮色宽银幕'],ink:['旧笺私语','纸笺对白 · 侧边选项','旧笺私语'],hud:['夜航终端','仪表读数 · 双栏指令','夜航终端']};
const labels={title:'作品名',chapter:'章节',speaker:'说话人',location:'地点',time:'时间',dialog:'对白',titleSize:'标题字号',dialogSize:'对白字号',choiceSize:'选项字号',statSize:'状态字号',accent:'强调色',titleColor:'标题颜色',textColor:'对白颜色',dialogColor:'对话框颜色',choiceColor:'选项颜色',statColor:'状态颜色',dialogOpacity:'对话框不透明度',artBrightness:'画面亮度',radius:'圆角',statPos:'状态栏位置',choicePos:'行动选项',titlePos:'标题位置',align:'对白对齐',textStyle:'字体',showTitle:'标题',showStats:'状态栏',showChoices:'选项',showLocation:'地点',showClock:'时间',showAvatar:'头像',art:'场景插画',skin:'主题'};
const ranges={titleSize:[22,72],dialogSize:[14,32],choiceSize:[13,24],statSize:[12,20],radius:[0,40],dialogOpacity:[.3,1,.05],artBrightness:[.45,1.3,.05]};
const choices={statPos:{top:'上方',bottom:'下方',left:'左侧',right:'右侧'},choicePos:{bottom:'底部',left:'左栏',right:'右栏'},titlePos:{left:'居左',center:'居中',right:'居右'},align:{left:'居左',center:'居中'},textStyle:{serif:'书刊体',sans:'黑体'}};
const texts=['title','chapter','speaker','location','time','dialog'];
const maxText={title:88,chapter:60,speaker:72,location:86,time:44,dialog:2200};
const emptyRun=()=>({branch:-1,step:0});
let stack=[],at=-1,tab='theme',preview=false,playing=false,playState=null,toastTimer=0,tempURLs=[],editContext=null;
let data;
const current=()=>stack[at].data;
const small=matchMedia('(max-width:850px), (max-height:490px)');
const stage=$('scene');
const dock=document.createElement('div');dock.id='dock';dock.append($('caption'),$('choices'));stage.insertBefore(dock,$('bag'));
const shape=()=>{let c=$('canvas'),r=$('screen');if(preview&&!small.matches&&!playing)c.style.setProperty('--previewScale',Math.min(1,(c.clientWidth-14)/390,(c.clientHeight-14)/844));
 $('geometry').textContent=r.clientWidth+' × '+r.clientHeight+(preview&&!small.matches?' · 手机':' · 自适应')};
new ResizeObserver(shape).observe($('canvas'));
function toast(msg){clearTimeout(toastTimer);$('toast').hidden=false;$('toast').textContent=msg;toastTimer=setTimeout(()=>$('toast').hidden=true,2700)}
function modal(title,html){const m=$('modal');m.innerHTML='<div class="dialog-head"><h2 id="modalTitle">'+safe(title)+'</h2><button data-do="close" aria-label="关闭">'+icon('close')+'</button></div><div class="dialog-body">'+html+'</div>';if(!m.open)m.showModal();m.scrollTop=0}
const close=()=>$('modal').close();
function snapshots(name,value,fields=[],edit=null,redraw=true){
 if(stack[at]&&JSON.stringify(value)===JSON.stringify(stack[at].data)){if(edit)$('feedback').textContent='已经是这个设置了。';return}
 stack.splice(at+1);stack.push({name,data:value,fields,edit});if(stack.length>60)stack.shift();at=stack.length-1;
 editContext=edit;refresh(redraw);if(!redraw)suggestions();
}
function restore(to){if(!stack[to])return;at=to;editContext=stack[at].edit;refresh(true);$('feedback').textContent=at===0?'已回到初稿。':'当前版本 · '+stack[at].name}
function history(onlyChanges=false){
 modal(onlyChanges?'修改记录':'版本记录','<p>选一版查看，也可以前进到更新的版本。修改旧版本后，后续记录将被替换。当前标签页最多保留 60 版。</p>'+
 stack.map((x,i)=>({x,i})).reverse().filter(({x,i})=>!onlyChanges||x.fields.length||i===0).map(({x,i})=>'<button class="hist '+(i===at?'active':'')+'" data-version="'+i+'"><span class="tag">V'+(i+1)+'</span><span>'+safe(x.name)+'<small>'+safe(x.fields.map(k=>labels[k]||(/^choice\d+$/.test(k)?'选项 '+(+k.slice(6)+1):k)).join('、')||x.data.spec.title)+'</small></span>'+(i===at?icon('check'):'')+'</button>').join(''));
}
function background(d){return d.photo||d.spec.art+'.webp'}
function start(spec,idx,style){
 const seed=Story.compile(spec);let next={spec:seed,style:Story.generate(seed),run:emptyRun(),photo:null};
 if(idx!=null)next.spec.script=idx;
 if(style)next=apply(next,style);
 tab='theme';$('settings').scrollTop=0;$('feedback').textContent='';$('edit').value='';snapshots('载入《'+seed.title+'》',next);dismiss();
}
function apply(model,patch){
 const r=structuredClone(model);
 for(let [k,v] of Object.entries(patch)){
  if(Object.hasOwn(ranges,k)){
   const [lo,hi]=ranges[k];
   let raw=typeof v==='string'&&/^[+-]\d+(\.\d+)?$/.test(v)?r.style[k]+Number(v):Number(v);
   if(Number.isFinite(raw))r.style[k]=+clamp(raw,lo,hi).toFixed(2)
  }else if(Object.hasOwn(choices,k)&&typeof v==='string'&&Object.hasOwn(choices[k],v)){r.style[k]=v}
  else if(/^show/.test(k)&&typeof v==='boolean'&&Object.hasOwn(r.style,k)){r.style[k]=v}
  else if((/Color$/.test(k)||k==='accent')&&Object.hasOwn(r.style,k)&&typeof v==='string'&&/^#[\da-f]{6}$/i.test(v))r.style[k]=v;
  else if(texts.includes(k)&&typeof v==='string'&&v.trim()){r.spec[k]=v.trim().slice(0,maxText[k])}
  else if(/^choice[0-5]$/.test(k)&&typeof v==='string'&&v.trim()&&Number(k[6])<r.spec.choices.length)r.spec.choices[+k[6]]=v.trim().slice(0,140);
 }
 return r;
}
function metricIcon(n,i){return /潮|水|氧/.test(n)?'wave':/命|信任|爱/.test(n)?'heart':/力|电|能/.test(n)?'bolt':/警|视/.test(n)?'eye':/讯|信号/.test(n)?'signal':['pulse','star','wave'][i%3]}
function live(d){
 const s=d.spec,run=d.run,orig=Story.beginnings[s.script];
 if(!run.step)return {...s};
 if(!orig){return {...s,speaker:'旁白',dialog:s.events[run.branch]||'选择了「'+s.choices[run.branch]+'」。这份设定没有提供后续对白。',choices:['回到开场']}}
 const [note,msg,item,clue,time,delta]=orig.events[run.branch%3],end=run.step===2;
 const status=s.status.map((m,i)=>{const n=Number(m.value);return !Number.isFinite(n)||i>2?m:{...m,value:String(clamp(n+delta[i],0,Math.max(n,m.max)))}});
 return {...s,time,status,speaker:end?'尾声':s.speaker,dialog:end?orig.endings[run.branch%3]:note+'\n'+msg,
   choices:end?['重读这一章']:[orig.follow[run.branch%3],'回到开场'],item,clue};
}
function render(d){
 const s=live(d),p=d.style,skin=p.skin;
 const put=(el,html)=>{if(el._last!==html){el._last=html;el.innerHTML=html}};
 stage.dataset.skin=skin;stage.dataset.font=p.textStyle;stage.dataset.art=s.art;
 let vars={a:p.accent,ink:p.textColor,title:p.titleColor,stat:p.statColor,choice:p.choiceColor,panel:p.dialogColor,opacity:(p.dialogOpacity*100)+'%',rad:p.radius+'px',align:p.align,light:p.artBrightness,art:'url("'+background(d)+'")'};
 for(const size of ['title','dialog','choice','stat'])vars[size+'-size']=p[size+'Size']+'px';
 for(const [name,v] of Object.entries(vars))stage.style.setProperty('--'+name,v);
 let heading=$('heading');heading.className=p.titlePos;heading.dataset.id=Story.palettes[s.art].badge;
 heading.hidden=!p.showTitle;
 put(heading,'<div class="chapter">'+icon(skin==='ink'?'moon':skin==='hud'?'signal':'compass')+'<span>'+safe(s.chapter)+'</span></div><h2 title="'+safe(s.title)+'">'+safe(s.title)+'</h2><div class="where">'+
 (p.showLocation?icon('pin')+'<span title="'+safe(s.location)+'">'+safe(s.location)+'</span>':'')+(p.showClock?(p.showLocation?'<i></i>':'')+'<time>'+safe(s.time)+'</time>':'')+'</div>');
 const stats=$('meters');stats.className=p.statPos;stats.hidden=!p.showStats;
 put(stats,s.status.map((m,i)=>{
  const n=Story.number(m.value),pct=n==null?null:clamp(n/m.max*100,0,100);
  return '<button class="meter" data-do="stats" title="'+safe(m.name+' '+m.value)+'"><span class="meter-name">'+icon(metricIcon(m.name,i))+'<span>'+safe(m.name)+'</span><strong>'+safe(m.value)+'</strong></span><span class="meter-track"><i style="width:'+(pct??0)+'%"></i></span></button>';
 }).join(''));
 dock.dataset.pos=p.choicePos;
 put($('caption'),'<div class="who">'+(p.showAvatar?'<span class="portrait"></span>':'')+'<b title="'+safe(s.speaker)+'">'+safe(s.speaker)+'</b><i></i><span class="sig">'+icon('pulse')+' 0'+(d.run.step+1)+'</span></div><p tabindex="0" class="speech '+(s.dialog.length>88?'long':'')+'">'+safe(s.dialog)+'</p>');
 const opts=$('choices');opts.hidden=!p.showChoices&&!playing;opts.style.setProperty('--n',Math.min(3,s.choices.length));
 put(opts,s.choices.map((c,i)=>'<button data-choice="'+i+'" title="'+safe(c)+'"><span class="choice-num">0'+(i+1)+'</span><span class="answer">'+safe(c)+'</span>'+icon('star')+'</button>').join(''));
 $('bag').className=s.item?'has':'';put($('bag'),icon('bag')+(s.script<0?'设定':s.item?'线索 1':'线索 0'));
 $('current').textContent=s.title;
}
function refresh(drawPane){
 data=playing?playState:current();render(data);q('[data-do=undo]').disabled=at<=0;q('[data-do=redo]').disabled=at>=stack.length-1;
 $('count').textContent='版本 '+(at+1)+' / '+stack.length;
 if(drawPane)settings();
 shape();
}
function act(i){
 stage.classList.remove('reading');void stage.offsetWidth;stage.classList.add('reading');
 let d=structuredClone(data);let r=d.run;
 if(!r.step){r.branch=i;r.step=1}
 else if(r.step===1&&d.spec.script>=0&&!i)r.step=2;
 else d.run=emptyRun();
 if(playing){playState=d;refresh(false)}else snapshots('试读 · '+live(data).choices[i],d);
}
function reset(){
 if(playing){playState.run=emptyRun();refresh(false)}
 else snapshots('回到开场',{...data,run:emptyRun()});
}
function dismiss(){document.body.classList.remove('editing')}
function showWorks(){
 modal('选择作品',Story.beginnings.map((s,i)=>'<button class="storythumb" data-work="'+i+'"><img src="'+s.art+'.webp" alt=""><span><b>'+s.title+'</b><small>'+s.genre+'　'+s.speaker+'</small></span>'+icon('arrow')+'</button>').join('')+
 '<div class="actrow"><button class="ctl" data-do="import">'+icon('file')+'导入其他作品</button></div>');
}
function showStats(){
 const s=live(data);
 modal('当前状态',s.status.map(m=>'<p style="overflow-wrap:anywhere">'+safe(m.name)+'　<b>'+safe(m.value)+'</b></p>').join('')+(playing?'':'<div class="actrow"><button class="ctl" data-do="data">修改开场数据</button></div>'))
}
function showBag(){
 const s=live(data);
 modal(s.script<0?'作品设定':'线索簿','<p>'+safe(s.title)+' · '+safe(s.location)+' · '+safe(s.time)+'</p><p>'+safe(s.item?s.item+'。'+s.clue:s.script<0?s.genre+'。导入作品只播放提供的选项和后续文本。':'你还没有找到线索。选一个行动，看看会发生什么。')+'</p><div class="actrow"><button class="ctl" data-do="reset">回到开场</button><button class="primary" data-do="close">继续阅读</button></div>')
}
function field(k,title=labels[k]){
 const val=texts.includes(k)?data.spec[k]:/^choice\d+$/.test(k)?data.spec.choices[+k[6]]:data.style[k];
 const id='data-field="'+k+'"';
 if(typeof val==='boolean')return '<label class="tick"><input type="checkbox" '+id+(val?' checked':'')+'>'+safe(title)+'</label>';
 let ctrl='';
 if(Object.hasOwn(choices,k))ctrl='<select '+id+'>'+Object.entries(choices[k]).map(([key,value])=>'<option value="'+key+'" '+(key===val?'selected':'')+'>'+value+'</option>').join('')+'</select>';
 else if(Object.hasOwn(ranges,k)){let [a,b,step]=ranges[k];ctrl='<input '+id+' type="range" min="'+a+'" max="'+b+'" step="'+(step??1)+'" value="'+val+'">';title+=' · '+val}
 else if(k==='accent'||k.endsWith('Color'))ctrl='<input '+id+' type="color" value="'+val+'">';
 else ctrl=k==='dialog'?'<textarea '+id+' maxlength="2200" rows="4">'+safe(val)+'</textarea>':'<input '+id+' maxlength="'+(maxText[k]||140)+'" value="'+safe(val)+'">';
 return '<label class="field"><span>'+safe(title)+'</span>'+ctrl+'</label>';
}
const group=fields=>'<div class="formgroup">'+fields.map(k=>field(k)).join('')+'</div>';
function settings(){
 let el=$('settings'),scroll=el.scrollTop;
 document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===tab));
 let s=data.spec,p=data.style;
 if(tab==='theme'){
 const layout=Story.palettes[s.art].skin;
 const styles=[layout,...Object.keys(skinInfo).filter(k=>k!==layout)];
 el.innerHTML='<div class="rowhead"><h2>画面风格</h2><button data-do="explain">'+safe(Story.palettes[s.art].name)+' · 编排依据</button></div><div class="themes">'+styles.map(id=>{
  const info=skinInfo[id];
  const tone={film:'#142738',ink:'#60251e',hud:'#0c1551'}[id];
  const img=background(data);
  return '<button data-skin="'+id+'" class="theme '+id+'" aria-pressed="'+(p.skin===id)+'" style="background-image:linear-gradient(90deg,'+tone+'f2,'+tone+'8e 53%,transparent),url('+img+')"><b>'+(s.art==='tide'?info[0]:info[2])+'</b><small>'+info[1]+'</small>'+(p.skin===id?icon('check'):'')+'</button>';
 }).join('')+'</div><section><div class="rowhead"><h2>场景插画</h2><button data-do="upload">换本地图片</button></div><div class="arts">'+Object.values(Story.palettes).map(v=>'<button data-art="'+v.art+'" aria-pressed="'+(!data.photo&&s.art===v.art)+'" title="'+v.name+'"><img src="'+v.art+'.webp" alt="'+v.name+'"></button>').join('')+'</div></section>'+
 '<div class="row"><button class="ctl" data-do="works">'+icon('layers')+'换作品</button><button class="ctl" data-do="import">'+icon('file')+'导入 JSON</button></div>';
 }else if(tab==='data'){
 el.innerHTML='<div class="rowhead"><h2>开场内容</h2><button data-do="import">导入 JSON</button></div>'+
 (data.run.step?'<p>当前在试读分支。修改开场会回到第一幕。</p>':'')+field('title')+field('chapter')+field('speaker')+field('dialog')+
 '<div class="pair">'+field('location')+field('time')+'</div><section><div class="rowhead"><h2>状态数据</h2><button data-do="metricAdd" '+(s.status.length>=12?'disabled':'')+'>添加状态</button></div>'+
 s.status.map((v,i)=>'<div class="metric-row"><input aria-label="状态名 '+(i+1)+'" maxlength="32" value="'+safe(v.name)+'" data-metric="'+i+'" data-prop="name"><input aria-label="状态值 '+(i+1)+'" maxlength="96" value="'+safe(v.value)+'" data-metric="'+i+'" data-prop="value"><button data-drop="'+i+'" aria-label="删除状态" '+(s.status.length<=1?'disabled':'')+'>'+icon('close')+'</button></div>').join('')+'</section><section><h2>行动选项</h2>'+s.choices.map((v,i)=>field('choice'+i,'选项 '+(i+1))).join('')+'</section>';
 }else{
 el.innerHTML='<section><h2>布局</h2>'+group(['statPos','choicePos','titlePos','align'])+'<p class="sub">手机窄屏会将侧栏折到下方。</p></section><section><h2>颜色</h2>'+group(['accent','titleColor','dialogColor','textColor','choiceColor','statColor'])+'</section><section><h2>大小与质感</h2>'+field('textStyle')+group(Object.keys(ranges))+'</section><section><h2>显示内容</h2>'+group(Object.keys(p).filter(k=>k.startsWith('show')))+'</section>';
 }
 el.scrollTop=scroll;
 suggestions();
}
function suggestions(){
 const p=data.style;
 const list=[p.choicePos==='right'?'选项放底部':'选项放右边',p.dialogSize>=24?'对白缩小两号':'对白放大两号',p.showAvatar?'隐藏头像':'显示头像'];
 $('suggest').innerHTML=list.map(x=>'<button data-suggest="'+x+'">'+x+'</button>').join('')
}
function edit(input){
 const text=input.trim();if(!text)return;
 if(/^(撤[回销]|退回)(上一步|一次)?$/.test(text)){restore(at-1);return}
 if(/^重做|^恢复上一步/.test(text)){restore(at+1);return}
 const patch=window.parseEdit(text,editContext);
 if(!patch){$('feedback').textContent='没识别出要改的部位。试试“标题换成金色”，或用样式面板。';return}
 const r=apply(data,patch);
 if(Object.keys(patch).some(k=>texts.includes(k)||/^choice\d+$/.test(k)))r.run=emptyRun();
 if(JSON.stringify(r)===JSON.stringify(data)){$('feedback').textContent='当前已是该设置，或目标不在这一幕。';return}
 snapshots(text,r,Object.keys(patch),patch);
 $('feedback').textContent='已改 · '+Object.keys(patch).map(k=>labels[k]||'选项 '+(+k.slice(6)+1)).join('、');
 $('edit').value='';
}
function explain(){
 let s=data.spec;
 modal('编排依据','<p>本地识别到的场景方向为「'+safe(Story.palettes[s.art].name)+'」。读取作品标题、题材、地点和正文中的关键词，选择已有插画与配色。</p>'+
 '<p>开场有 '+s.status.length+' 项状态、'+s.choices.length+' 个行动和 '+s.dialog.length+' 字对白。状态多时可横向滚动，长对白可单独滚动。点击任一状态可读完整数值。</p>'+
 '<p>示例使用预先创作的插画。导入新故事会重新编排组件，不会联网生成新插画。可选择本地图片替换。</p><div class="actrow"><button class="primary" data-do="close">返回作品</button></div>')
}
function about(){
 modal('折景 · 互动叙事工作台','<p>点左上角的作品名可切换四段原创故事。点击选项就能试读。退出试玩会回到原版本。</p>'+
 '<p>可以在下方输入“选项放右边”“对白放大两号”“把标题改成「夜航」”，或打开样式面板精调。Ctrl + Z 撤回，Ctrl + Shift + Z 恢复。</p>'+
 '<p>本地原型支持常用 JSON 字段、内置主题和中文指令规则。未接入云端模型。支持 WebMCP 的浏览器可让外部助手在本页载入、修改或撤回一个版本。页面不会发送作品或编辑内容。离开前请导出 JSON，本地替换的图片需另存。</p><p><a class="prooflink" href="review.html" target="_blank" rel="noreferrer">查看八次局部修改的画面对照</a></p><p>有自己的作品格式？可以发几行虚构数据和想要的效果，先问能否适配。请勿发送未公开的稿件或人物资料。</p><p><a class="prooflink" href="mailto:cartonweave@gmail.com?subject=Fold%20editor">cartonweave@gmail.com</a></p><small>CartonWeave · 原创示例、代码及插画使用 AI 制作</small>');
}
function importer(){
 modal('导入作品','<p>粘贴作品设定，或选一个不超过 256 KB 的 JSON 文件。支持常用中英文字段、角色卡 data.first_mes 和下方示例格式。只用虚构内容。</p><textarea id="source" aria-label="作品 JSON" spellcheck="false"></textarea><div class="error" id="importErr" role="alert"></div><div class="actrow"><button class="ctl" data-do="loadFile">选文件</button><button class="ctl" data-do="example">填入示例</button><button class="primary" data-do="compile">生成场景</button></div>');
 $('source').placeholder='{"title":"作品名","speaker":"角色","dialog":"开场白","status":{"精力":80},"choices":["行动一","行动二"]}';
}
function openFile(accept,max,done){
 const input=document.createElement('input');input.type='file';input.accept=accept;
 input.onchange=async()=>{const f=input.files?.[0];if(!f)return;
 try{if(f.size>max)throw Error('文件过大。请选择 '+(max===262144?'256 KB':'4 MB')+' 以内的文件。');await done(f)}
 catch(e){if($('importErr'))$('importErr').textContent=e.message;else toast(e.message)}};input.click()
}
function importWork(){
 try{
 const text=$('source').value.trim();
 if(new Blob([text]).size>262144)throw Error('JSON 文件不能超过 256 KB。');
 const raw=JSON.parse(text);
 if(raw?.format==='fold/1'){
  const saved=raw.story;
  const idx=Number.isInteger(raw.sample)&&Story.beginnings[raw.sample]?raw.sample:-1;
  const base=Story.compile(saved);base.script=idx;
  let r={spec:base,style:Story.generate(base,Object.hasOwn(skinInfo,raw.look?.skin)?raw.look.skin:undefined),run:emptyRun(),photo:null};
  if(raw.look&&typeof raw.look==='object')r=apply(r,raw.look);
  if(Array.isArray(saved.events))r.spec.events=saved.events.slice(0,6).map(v=>typeof v==='string'?v.slice(0,2200):'');
  tab='theme';snapshots('导入《'+base.title+'》',r);dismiss();
 }else start(raw);
 close();toast('已按题材和内容生成场景，可换主题或直接试读。')
 }catch(e){$('importErr').textContent=e instanceof SyntaxError?'JSON 格式有误，请核对引号、逗号和括号。':e.message}
}
function save(){
 const copy={format:'fold/1',sample:data.spec.script,story:data.spec,look:data.style};
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(copy,null,2)],{type:'application/json'}));a.download='折景-'+data.spec.title.slice(0,28).replace(/[\\/:*?"<>|]/g,'_')+'.json';
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
 toast(data.photo?'已导出开场和样式。自选图片保留在本机，需另行选择。':'已导出开场和样式，可用“导入作品”重新打开。')
}
const demo={title:'长夜电台',genre:'深空科幻',speaker:'林深',chapter:'第九夜　陌生频道',time:'01:30',location:'行星环外',dialog:'飞船里只有我们两个。为什么生命探测器上，有三个呼吸频率？',status:{电量:37,航程:'142 光年',氧气:81,警报:'静默'},choices:[{text:'接入第三个频道',result:'耳机里传来一段干扰音。有人跟着你，哼起同一首歌。'},{text:'关闭探测器',result:'灯灭了，但屏幕上那第三个光点还在。'},{text:'检查舱门',result:'门上有三道划痕。都在外侧。'}]};
function tools(act){
 switch(act){
 case 'close':close();break;
 case 'desktop':case 'phone':preview=act==='phone';document.body.classList.toggle('phone',preview);for(let a of ['phone','desktop'])q('[data-do='+a+']').setAttribute('aria-pressed',act===a);shape();break;
 case 'panel':document.body.classList.add('editing');break;
 case 'dismiss':dismiss();break;
 case 'play':playing=!playing;document.body.classList.toggle('playing',playing);playState=playing?structuredClone(current()):null;dismiss();refresh(false);break;
 case 'reset':close();reset();break;
 case 'undo':restore(at-1);break;
 case 'redo':restore(at+1);break;
 case 'history':history();break;
 case 'changes':history(true);break;
 case 'explain':explain();break;
 case 'about':about();break;
 case 'works':showWorks();break;
 case 'bag':showBag();break;
 case 'stats':showStats();break;
 case 'data':close();tab='data';document.body.classList.add('editing');settings();q('[data-prop=name]').scrollIntoView({block:'center'});break;
 case 'import':importer();break;
 case 'example':$('source').value=JSON.stringify(demo,null,2);$('importErr').textContent='';break;
 case 'compile':importWork();break;
 case 'save':save();break;
 case 'loadFile':openFile('.json,application/json',262144,async f=>{$('source').value=await f.text();$('importErr').textContent=''});break;
 case 'upload':openFile('image/png,image/jpeg,image/webp',4194304,async f=>{
  if(!/^image\/(webp|jpeg|png)$/.test(f.type))throw Error('请选择 PNG、JPEG 或 WebP 图片。');
  const url=URL.createObjectURL(f),pic=new Image();pic.src=url;try{await pic.decode()}catch{URL.revokeObjectURL(url);throw Error('这张图片无法显示。')}
  if(pic.width*pic.height>24000000){URL.revokeObjectURL(url);throw Error('图片分辨率过大，请先缩小至 2400 万像素以内。')}
  tempURLs.push(url);snapshots('使用本地插画',{...data,photo:url},['art'])
 });break;
 case 'metricAdd':{let d=structuredClone(data);d.spec.status.push({name:'新状态',value:'50',max:100});d.run=emptyRun();snapshots('添加状态',d,['状态数据']);q('.metric-row:last-child input')?.focus();break}
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button');if(!el||el.disabled)return;
 const x=el.dataset;
 if(x.do)return tools(x.do);
 if(x.tab){tab=x.tab;$('settings').scrollTop=0;settings();return}
 if(x.suggest)return edit(x.suggest);
 if(x.version){close();restore(+x.version);dismiss();return}
 if(x.work){close();start(Story.beginnings[+x.work],+x.work);return}
 if(x.choice)return act(+x.choice);
 if(x.skin){if(data.style.skin===x.skin)return;const style=Story.generate(data.spec,x.skin);snapshots('换为'+skinInfo[x.skin][0],{...data,style},['skin']);$('feedback').textContent='已换主题，保留故事内容。';return}
 if(x.art){snapshots('替换场景插画',{...data,spec:{...data.spec,art:x.art},photo:null},['art']);return}
 if(x.drop){let next=structuredClone(data);next.spec.status.splice(+x.drop,1);next.run=emptyRun();snapshots('移除一项状态',next,['状态数据'])}
});
function update(el,commit){
 const {field:k,metric,prop}=el.dataset;
 if(!k&&metric==null)return;
 let r;
 if(k){r=apply(current(),{[k]:el.type==='checkbox'?el.checked:el.value});if(texts.includes(k)||/^choice\d+$/.test(k))r.run=emptyRun()}
 else{r=structuredClone(current());if(el.value.trim())r.spec.status[+metric][prop]=el.value.trim();r.run=emptyRun()}
 if(commit){
  const panel=$('settings'),y=panel.scrollTop;
  const name=k?labels[k]||'行动选项':'状态数据';
  if(JSON.stringify(r)===JSON.stringify(current())){refresh(true);return}
  snapshots('编辑'+name,r,[k||'状态数据'],null,false);panel.scrollTop=y;$('feedback').textContent='已改 · '+name;
 }else{render(r);if(el.type==='range')el.previousElementSibling.textContent=labels[k]+' · '+el.value}
}
$('settings').addEventListener('input',e=>update(e.target,false));
$('settings').addEventListener('change',e=>update(e.target,true));
$('command').onsubmit=e=>{e.preventDefault();edit($('edit').value)};
$('edit').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();edit(e.target.value)}};
$('modal').addEventListener('click',e=>{if(e.target===$('modal')){const {left,right,top,bottom}=e.target.getBoundingClientRect();if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)close()}});
document.addEventListener('keydown',e=>{
 if($('modal').open||e.isComposing)return;
 if(e.key==='Escape'){if(playing)tools('play');else dismiss();return}
 if(e.target.closest('input,textarea,select'))return;
 if(!playing&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();restore(at+(e.shiftKey?1:-1))}
 if(/^[1-6]$/.test(e.key))q('button[data-choice="'+(+e.key-1)+'"]')?.click();
});
small.addEventListener('change',()=>{dismiss();shape()});
start(Story.beginnings[0],0);
function canDirect(){
 return !playing&&!$('modal').open&&!document.activeElement?.matches('input,textarea,select');
}
if(window.enableFoldBridge){
 window.enableFoldBridge({
  open(obj){if(!canDirect())return false;start(obj);return at+1},
  patch(obj){
   if(!canDirect())return false;
   const key=Object.keys(obj)[0];
   let next=apply(data,obj);
   if(key==='art'){next.spec.art=obj.art;next.photo=null}
   if(key==='skin')next.style=Story.generate(next.spec,obj.skin);
   if(texts.includes(key)||/^choice\d+$/.test(key))next.run=emptyRun();
   if(/^choice\d+$/.test(key)&&Number(key[6])>=next.spec.choices.length)return false;
   snapshots('调整 · '+(labels[key]||'行动选项'),next,[key]);
   return at+1;
  },
  undo(){if(!canDirect()||at===0)return false;restore(at-1);return at+1}
 }).then(ok=>{if(ok)$('scene').dataset.bridge='ready'}).catch(()=>{});
}
})();
