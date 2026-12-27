'use strict';
const Story=(()=>{
 const palettes={
  tide:{art:'tide',name:'海雾悬疑',badge:'TIDAL RECORDS',place:'北岬灯塔',clock:'18:47',status:['体力','信任','潮位'],tint:'#ffcc86',skin:'film'},
  tang:{art:'tang',name:'东方志怪',badge:'夜 行 手 记',place:'长安 · 东市',clock:'亥时',status:['气力','声望','警觉'],tint:'#ffba74',skin:'ink'},
  school:{art:'school',name:'盛夏校园',badge:'AFTER CLASS',place:'大学球场',clock:'17:56',status:['体力','默契','士气'],tint:'#bdfadd',skin:'film'},
  orbit:{art:'orbit',name:'星际科幻',badge:'DEEP SPACE',place:'远望站 · 观察舱',clock:'03:19',status:['氧气','通讯','电量'],tint:'#80ecff',skin:'hud'}
 };
 const beginnings=[
 {title:'潮汐档案',genre:'海岛悬疑',art:'tide',chapter:'第一章　逆流的信',speaker:'沈汐',location:'北岬灯塔',time:'18:47',status:{体力:86,信任:42,潮位:68},
 dialog:'灯塔熄灭的那一晚，我亲手把这封信扔进了海里。可你看，信封上的邮戳是明天。',choices:['拆开那封信','问她那晚发生了什么','沿礁石走向灯塔'],
 events:[
 ['信纸干得发脆。上面只有一句话，写的是你的笔迹。','“十八点五十分，别让沈汐看见灯亮。”远处的光束忽然扫过海面。','打开的信','信上的预警早了三分钟。','18:49',[0,6,8]],
 ['她掀起袖口，腕表的秒针正在倒着走。','我在塔里等了你七年。可半小时前，你才第一次告诉我你的名字。','倒走的腕表','上一次停摆是在七年前。','18:48',[-2,14,3]],
 ['你踩上最后一块礁石，海浪从脚下退开。','塔门是从外面锁的。可楼上一盏一盏亮起的灯，正跟着你的脚步往下走。','锈锁上的盐','锁孔朝着大海。','18:50',[-12,0,10]]],
 endings:['塔灯扫过邮戳，黑墨褪成了一张海图。图上那个本该是灯塔的地方，画着一艘船。','你握住她的手。秒针重新往前走，灯塔的影子却留在了七年前。','你敲了三下门。海面上所有浮标同时敲了三下，像在回答。'],
 follow:['把信举到灯下','握住她的手腕','敲响塔门']},
 {title:'长安夜行',genre:'唐风志怪',art:'tang',chapter:'卷一　无人吹笛',speaker:'裴照月',location:'长安 · 宣阳坊',time:'亥初',status:{轻功:77,声望:34,警觉:61},
 dialog:'今夜宵禁，坊门早就落了锁。你听，笛声从城墙外传进来，吹的是我昨日才写完的曲子。',choices:['借她的笛子一看','点亮巷尾的灯笼','翻上坊墙'],
 events:[
 ['你将笛管对着月亮，看见笛孔里藏着一行蝇头小字。','是我的生辰八字。最后那个字，墨还没干。','玉笛','小字遇光才显形。','亥正',[1,12,7]],
 ['灯芯刚亮，街上便多了一道没有主人的影子。','先别回头。它学得会我们的步子，未必学得会我们的曲子。','纸灯','影子少了一只手。','子初',[-4,7,18]],
 ['坊墙的另一头也有一座宣阳坊，千家窗户，齐齐亮着。','那家的窗纸上怎么印着我们两个？','倒映的坊门','门楣上的年号晚了十年。','子正',[-14,2,14]]],
 endings:['你堵住最后一孔。墙外的笛声戛然而止，坊门应声而开。','你吹错一音，地上的影子却把那支曲子奏完了。','你指向窗边。窗里的人也伸出手，将月亮从天上摘了下来。'],
 follow:['堵住笛尾','故意吹错一音','指向那扇窗']},
 {title:'远星回声',genre:'星际科幻',art:'orbit',chapter:'序章　失联航道',speaker:'陆遥',location:'远望站 · 观察舱',time:'03:19',status:{氧气:92,通讯:36,电量:68},
 dialog:'这段求救信号来自一百七十光年外。发信人是我。可这艘船上周才下水，连名字都还没取。',choices:['反向追踪信号','让他复述最后一句','关闭外部接收器'],
 events:[
 ['星图里的光点逐一熄灭，只剩一颗，与你的座位重合。','信号源在舱内。把座椅下面的黑盒递给我。','黑盒','记录开始于出发前。','03:24',[-3,23,-9]],
 ['陆遥念到一半，频道里那个声音比他早了半秒。','接下来这句话别出声。只要我们不说话，它就会把自己暴露出来。','声纹样本','两个声纹完全相同。','03:21',[-4,15,-3]],
 ['接收器指示灯熄灭，头盔里仍有微弱的敲击。','有人在用船壳传话，听见了吗？短、长、短。','敲击序列','三拍之间的间隔是舱外温度。','03:20',[-5,-20,9]]],
 endings:['黑盒投出一张旧合照。背面的题字，正是你刚刚想好的船名。','你们屏住呼吸。另一个声音开始倒数，计时器跳到了出发那天。','你敲出最后一个音节。星环外亮起一片灯火，一艘同样的船缓缓显形。'],
 follow:['打开黑盒','保持静默','敲回同样的节奏']},
 {title:'雨停以后',genre:'青春运动',art:'school',chapter:'第一节　最后一场',speaker:'陈野',location:'海滨大学 · 旧球场',time:'17:56',status:{体力:65,默契:82,士气:72},
 dialog:'你还记得去年那场决赛吗？最后五秒，你明明空位，我却自己投了。今天还剩五秒。你跑不跑？',choices:['往底角跑','伸手要球','给他做个掩护'],
 events:[
 ['他没有看你。球却早早落在了你跑向的地方。','五秒够了。你练了一整个夏天的，不就是这一球吗？','褪色的胶带','你练过一千次的落脚点。','17:57',[-5,10,8]],
 ['球落进你怀里，陈野往篮下冲。','我刚才没说完。那天我没传，是因为怕你也会觉得输球全怪自己。','记分员的纸条','离终场还有三秒。','17:57',[-2,7,5]],
 ['你挡住扑过来的后卫。陈野朝右迈了一步，又把球递还给你。','这回，最后一球咱俩一起打。','旧球衣','背后的签名已经洗不掉了。','17:57',[-7,12,11]]],
 endings:['篮球穿网时没有声响。远处海面上，校庆的第一朵烟花开了。','你把球高高抛向篮筐。陈野起跳，在哨响前轻轻一点。球落进了网里。','球在篮筐上颠了三下，掉了出来。你们对视了一眼，同时笑了。明天还来吗？'],
 follow:['起跳投篮','把球抛向篮筐','两人打个配合']}
 ];
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const text=(v,n=240)=>typeof v==='string'||typeof v==='number'?String(v).replace(/<[^>]{0,1000}>/g,'').replace(/[\u0000-\u0008\u000b-\u001f]/g,' ').trim().slice(0,n):'';
 function classify(s){
  const score={tide:0,tang:0,orbit:0,school:0};
  const groups={school:/校园|运动|篮球|社团|青春|体育|操场|大学|同桌|同学|school|campus|sports|basketball/gi,tide:/海|岛|港|潮|灯塔|现代|悬疑|推理|都市|医院|岸|侦探|ocean|city|coast|mystery|detective/gi,tang:/仙|古风|长安|武侠|江湖|朝堂|剑|玄幻|东方|妖|奇幻|宫|武林|古代|清朝|大唐|修真|fantasy|palace|dynasty|wuxia|ancient|medieval/gi,orbit:/太空|舱|星际|星舰|宇宙|行星|未来|科幻|赛博|机甲|飞船|空间站|末日|机器人|星球|space|cyber|sci.?fi|starship|galaxy/gi};
  for(const [k,rx] of Object.entries(groups))score[k]=(s.match(rx)||[]).length;
  return Object.keys(score).sort((a,b)=>score[b]-score[a])[0];
 }
 function number(v){let m=String(v).match(/-?\d+(?:\.\d+)?/);return m?+m[0]:null}
 function status(raw,profile){
  let entries=Array.isArray(raw)?raw.map((item,i)=>[item?.name??item?.key??item?.label??item?.名称??('状态'+(i+1)),item]):obj(raw)?Object.entries(raw):[];
  let result=entries.slice(0,12).map(([k,v])=>{
   let value=text(obj(v)?(v.value??v.current??v.now??v.值??v.当前值):v,96);
   let max=number(v?.max??v?.total??v?.上限??value.split('/')[1]??100);
   return {name:text(k,32),value,max:max>0&&max<=1000000000?max:100};
  }).filter(o=>o.name&&o.value);
  return result.length?result:profile.status.map((name,i)=>({name,value:String([82,48,70][i]),max:100}));
 }
 const cleanChoice=v=>text(obj(v)?v.text??v.label??v.name??v.title??v.文字??v.内容:v,140);
 function compile(input){
  if(!obj(input))throw Error('请提供一个 JSON 对象，例如 {"title":"雨夜","dialog":"你听见了吗？"}');
  const a=obj(input.data)?input.data:obj(input.作品)?input.作品:input;
  const scene=obj(a.scene)?a.scene:obj(a.opening)?a.opening:obj(a.scenes?.[0])?a.scenes[0]:obj(a.场景)?a.场景:{};
  const read=(...keys)=>{for(let o of [scene,a,input])for(let key of keys)if(Object.hasOwn(o,key)&&o[key]!=null&&o[key]!=='')return o[key]};
  const title=text(read('title','作品名','作品名称','标题','name','名称','worldName','book'),88);
  const actor=read('speaker','说话人','说话者','角色名','角色','character','cast','characters','角色列表','主角','npc')??a.name;
  const person=Array.isArray(actor)?actor[0]:actor;
  const speaker=text(obj(person)?person.name??person.姓名??person.名字:person,72);
  const intro=read('dialog','dialogue','first_mes','firstMessage','opening','开场白','开场','对白','对话','正文','开头','intro','text','message','prologue','content');
  const dialog=text(Array.isArray(intro)?intro[0]?.text??intro[0]?.content??intro[0]:intro,2200)||text(read('scenario','世界观','世界设定','背景','description','描述','summary','premise','setting','world'),2200);
  const genre=text(read('genre','题材','风格','类型','theme','tags','标签','style','type','tone')?.toString(),110);
  const location=text(read('location','地点','位置','场景名','place','场景','address'),86);
  const metrics=read('status','stats','meters','attributes','variables','resources','状态','状态栏','属性','数值','indicators','playerStats','indicators')??a.player?.stats??a.player?.status??person?.stats;
  const raw=read('choices','options','actions','行动选项','选项','行动','选择','回复选项');
  if(!title&&!speaker&&!dialog&&!genre&&!location&&!metrics&&!raw)throw Error('没找到作品内容。请加上 title、dialog 或 first_mes，也可以打开示例查看格式。');
  const tag=text(read('art'),10);
  const directive=/星际|太空|星舰|未来|赛博|机甲|科幻|飞船|行星|末日|宇宙|机器人|galaxy|space|sci.?fi|cyber/i.test(genre)?'orbit':/长安|唐朝|古代|古风|古典|武侠|仙侠|玄幻|权谋|修真|江湖|水墨|东方|神话|志怪|wuxia|fantasy|palace|dynasty/i.test(genre)?'tang':/青春|校园|体育|运动|篮球|球赛|校队|school|campus|basketball|sports/i.test(genre)?'school':null;
  const art=Object.hasOwn(palettes,tag)?tag:directive||classify([genre,title,location.slice(0,15),dialog.slice(0,250),JSON.stringify(a).slice(0,400)].join(' '));
  const profile=palettes[art];
  const chosen=(Array.isArray(raw)?raw:obj(raw)?Object.values(raw):[]).map(cleanChoice).filter(Boolean).slice(0,6);
  const choices=chosen.length?chosen:['继续听下去','看看周围','问个明白'];
  const events=Array.isArray(raw)?raw.filter(v=>cleanChoice(v)).slice(0,6).map(v=>text(v?.result??v?.response??v?.nextText??v?.结果??v?.reply,2200)):[];
  const t=title||speaker||'未命名作品';
  const seed=[...t].reduce((s,v)=>(s*31+v.codePointAt(0))>>>0,0);
  const script=beginnings.indexOf(input);
  return {title:t,genre:genre||profile.name,art,script,seed,speaker:speaker||'旁白',dialog:(dialog||'远处有人叫了你的名字。').replace(/\{\{char\}\}/gi,speaker||'对方').replace(/\{\{user\}\}/gi,'你'),
    location:location||(script<0?'序幕':profile.place),time:text(read('time','clock','时间','时刻','date'),44)||profile.clock,
    chapter:text(read('chapter','章节','章名','sceneTitle','subtitle'),60)||'序章',status:status(metrics,profile),choices,events};
 }
 function generate(spec,skin){
  const profile=palettes[spec.art],s=skin||profile.skin;
  const standard={skin:s,showTitle:true,showStats:true,showChoices:true,showAvatar:true,showLocation:true,showClock:true,titlePos:'left',align:'left',artBrightness:1,
   titleSize:49,dialogSize:19,statSize:14,choiceSize:16,dialogOpacity:.86,radius:5,textStyle:'serif',choicePos:'bottom',statPos:'top'};
  const skinAttrs={
   film:{accent:profile.tint,titleColor:'#fff8e8',dialogColor:'#0b1b24',textColor:'#fffaf0',statColor:'#fff8ee',choiceColor:'#fff9eb'},
   ink:{accent:'#ffd59b',titleColor:'#fff6da',dialogColor:'#f8efd9',textColor:'#37231d',statColor:'#ffedd1',choiceColor:'#ffefdd',choicePos:'right',statPos:'left',dialogOpacity:.96,radius:2,titleSize:45},
   hud:{accent:'#82fff9',titleColor:'#e2fcff',dialogColor:'#04172b',textColor:'#e4f6ff',statColor:'#b7fcff',choiceColor:'#ccfbff',choicePos:'left',statPos:'right',textStyle:'sans',radius:0,dialogOpacity:.92,titleSize:40}
  };
  const p={...standard,...skinAttrs[s]};
  if(spec.script<0){
    if(spec.status.length>=5)p.statPos='top';
    if(spec.choices.length>=4||spec.choices.join('').length>45)p.choicePos='right';
    if(spec.dialog.length>165)p.dialogSize=17;
    if(spec.title.length>=8)p.titleSize=36;
    if(/书信|档案|日记|手记|探案/.test(spec.genre))p.textStyle='serif';
    p.accent=({film:['#ffd291','#a8f3e0','#f6c2a9','#ffeeb2'],ink:['#ffdaa5','#ffc7a8','#f6e5b3','#fcbb96'],hud:['#88ffef','#9bdaff','#d4bbff','#ffacf3']})[s][spec.seed%4];
  }
  return p;
 }
 return {beginnings,compile,generate,number,palettes};
})();
