'use strict';
(()=>{
const by=id=>document.getElementById(id);
const path=[],seen=new Set();
const scenes={
 first:{who:'阿蘅',line:'“哥，帮我瞧瞧，娘的面摊收了没有？”\n我回过头。七年前我亲手放进妹妹棺里的那支竹笛，正别在她腰间。',to:[['回头看一眼城里','rule']]},
 rule:{who:'守门人 · 我',image:'book',line:'上元，亡人能在城门外停一炷香。想进城看一夜花灯，须有至亲在《夜归簿》上作保。\n落笔那一刻，作保的人便永远忘了她。',to:[['把簿子翻到最后一页','ask']]},
 ask:{who:'阿蘅',line:'“先别写。我问你，等会儿我要是走过去，喊你一声哥，你拿什么认我？”',to:[['给自己留张字条','letter'],['跟她再合一遍旧曲','tune']]},
 letter:{who:'守门人 · 我',image:'book',line:'我写下“阿蘅是我妹妹”，想了想，又添了一句。\n“进家门，记得背她过门槛。她小时候摔伤过腿。”',to:[['等她看完','letter2']]},
 letter2:{who:'阿蘅',line:'“哥，你记性真好。”\n她笑了一声，把纸折了两折，塞进我袖口。',to:[['接过她递来的笔','sign']]},
 tune:{who:'守门人 · 我',line:'她吹了上半句，我照例用口哨接下半句。试了三回，第二个音回回走调。',to:[['再试一次','tune2']]},
 tune2:{who:'阿蘅',line:'“别练了。你一吹准，娘就不知道是咱俩回来了。”\n她把笛子收好，替我把墨磨开。',to:[['看一眼香炉','sign']]},
 sign:{who:'阿蘅',image:'book',line:'“还有半炷香。你想带我回家，我就跟你走。可你要是舍不得忘，咱们在这儿再坐会儿也好。”\n来换班的老贺把灯挑亮，等我交钥匙。',to:[['签下我的名字','entered'],['合上夜归簿','outside']]},
 entered:{who:'陌生姑娘',image:'gate',line:'“劳驾，青石巷怎么走？”\n笔尖洇出一团黑。我正要给她指路，她已经替我把围巾往上拉了拉，刚好盖住耳朵。',to:[['摸一摸袖口','followNote'],['问她会吹什么曲子','followSong']]},
 followNote:{who:'守门人 · 我',image:'book',line:'纸条上的字是我写的。我照着念了两遍，还是想不起她的脸。\n“姑娘，纸上说，过门槛得背你。你腿上有伤？”',to:[['蹲下来，等她上来','back']]},
 followSong:{who:'守门人 · 我',line:'她吹一截便停了。我不知怎么，竟也跟着吹了一声口哨。\n“怪了，吹到这儿，我怎么就停了？”',to:[['等她把曲子接完','music']]},
 outside:{who:'守门人 · 我',line:'我把钥匙交给老贺。阿蘅说不冷，两只手却都缩进了袖子里。\n隔着一道城门，娘正往锅里下面。她腿脚不好，走到这儿得费些工夫。',to:[['请老贺把娘接到门外','mother'],['不惊动娘，陪她坐到香尽','alone']]},
 mother:{who:'阿蘅',line:'“把纸翻过来。给娘写几个字，叫她带三双筷子。”\n她看着我写下那个‘三’字，才松开我的手。',to:[['把字条递给老贺','noodles']]},
 whistle:{who:'阿蘅',line:'“别叫老贺跑了。只消吹两声，娘就知道是咱俩。”\n第二个音还没吹完，城门里就响起了勺背敲锅沿的声音。',to:[['往城门口挪挪，给娘让个座','noodles']]},
 alone:{who:'守门人 · 我',line:'她借了我的炭笔，在纸背画了个缺牙的小丫头。\n“怕你哪天连我缺的是哪颗牙也记不清。”',to:[['收好这张画','sketch']]},
 lastTune:{who:'守门人 · 我',line:'后半炷香，我们把那首曲子一遍一遍地吹。她吹得越来越慢。最后一遍，才吹到一半，笛声就断了。',to:[['把下半句吹完','finishTune']]},
 back:{end:'门槛',who:'陌生姑娘',line:'“早好了。后来那两年，我没告诉你。”\n她伏在我背上，很轻。进门时，娘问我在笑什么。我也说不上来。'},
 music:{end:'下半句',who:'陌生姑娘',line:'“该我吹了。你歇口气。”\n那一晚，娘坐在炉边听了十七遍。每一遍，我都在同一个地方让出了半拍。'},
 noodles:{end:'三双筷子',image:'home',who:'娘',line:'“老贺扶我过来时，你们两个又在嘀咕什么？”\n我们只吃了两口。香灰落下来，妹妹坐的地方空了。娘把剩下半个荷包蛋夹给我。'},
 sketch:{end:'左边第二颗',image:'book',who:'守门人 · 我',line:'我把画夹进夜归簿的空白页。\n第二天一早，娘收拾桌子，隔着窗户纠正我：“你妹妹缺的那颗牙，在左边。”'},
 finishTune:{end:'收摊',image:'book',who:'娘',line:'我回到面摊。娘一手盖上锅盖，一手把勺背敲在锅沿上。\n“她吹得比小时候好了。你怎么还跑调？”'}
};
const has=k=>path.includes(k);
const route=()=>path[path.length-1]||'first';
const pick=()=>has('letter')?'字条':has('tune')?'旧曲':'';
function node(){
 const id=route(),s=scenes[id],paper=has('letter');
 if(id==='entered')return {...s,to:[s.to[paper?0:1]]};
 if(id==='outside'&&!paper)return {...s,to:[['用旧曲叫娘来门外','whistle'],['不惊动娘，陪她坐到香尽','lastTune']]};
 return s;
}
const number=['壹','贰','叁','肆','伍'];
function draw(){
 const s=node(),end=s.end;
 if(end)seen.add(end);
 by('page').dataset.scene=s.image||'gate';by('actor').textContent=s.who;by('line').textContent=s.line;
 by('rewind').disabled=!path.length;
 by('time').textContent=end?'终折　·　'+end:has('entered')?'亥时　·　城内':has('sign')?'余香半炷':has('ask')?'长明香已燃':'上元　·　亥初';
 by('place').textContent=has('entered')&&end?'青石巷':has('entered')?'望春门内':has('outside')?'望春门外':'长安 · 望春门';
 by('flag').textContent=(pick()?pick()+'　/　':'')+(has('entered')?'已落印':has('outside')?'未落印':'今夜当值');
 by('progress').textContent='已读结局　'+seen.size+' / 5';
 const buttons=end?[['回到落笔前','sign'],['从头再读','first']]:s.to;
 by('actions').replaceChildren();
 for(const [i,[txt,dest]] of buttons.entries()){
   const b=document.createElement('button');
   const n=document.createElement('span');n.className='num';n.textContent=buttons.length>1?number[i]:'◇';
   const label=document.createElement('span');label.textContent=txt;b.append(n,label);
   b.addEventListener('click',()=>{if(end)backTo(dest);else{path.push(dest);draw()}});
   by('actions').append(b)
 }
 by('reading').classList.remove('arrive');void by('reading').offsetHeight;by('reading').classList.add('arrive');by('line').scrollTop=0;
}
function backTo(id){if(id==='first')path.length=0;else{const i=path.indexOf(id);if(i!==-1)path.length=i+1}draw()}
function panel(title){by('label').textContent=title;by('inside').replaceChildren();by('sheet').showModal();by('sheet').scrollTop=0}
by('rewind').onclick=()=>{if(path.length){path.pop();draw()}};
by('log').onclick=()=>{
 panel('回看前情');
 let tip=document.createElement('p');tip.textContent='点任意一句回到当时。已经读到的结局会保留到关闭页面。';by('inside').append(tip);
 for(const id of ['first',...path]){
  const s=scenes[id],t=document.createElement('button'),lab=document.createElement('b'),v=document.createElement('span');
  t.className='entry';lab.textContent=s.who+(route()===id?'　·　此刻':'');v.textContent=s.line;t.append(lab,v);
  t.onclick=()=>{by('sheet').close();backTo(id)};by('inside').append(t);
 }
};
by('info').onclick=()=>{
 panel('夜归簿');
 by('inside').innerHTML='<p>上元的一炷香里，守门人要决定，是否拿自己的记忆换妹妹回家一夜。</p><p>带在身上的字条或记在心里的半支曲子，会改变后来的话。可以回退、翻看前情，或从头走另一条路。键盘 1 和 2 可选行动。</p><h3>读过的结局</h3><p id="ends"></p><p>本篇为独立虚构故事。文字、代码与插画由 CartonWeave 使用 AI 创作。阅读进度只保留在当前页面。</p><a href="../fold/" rel="noreferrer" target="_blank">看看《折景》的其他故事</a>';
 by('ends').textContent=seen.size?[...seen].join('　·　'):'还没读到结局。';
};
by('close').onclick=()=>by('sheet').close();
document.addEventListener('keydown',e=>{if(e.repeat||by('sheet').open||e.metaKey||e.ctrlKey||e.altKey)return;if(['1','2'].includes(e.key))by('actions').children[+e.key-1]?.click()});
draw();
})();
