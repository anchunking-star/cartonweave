// Fold's local editor. Deliberately returns data only, never HTML or executable code.
(() => {
  'use strict';
  const palette = {
    墨蓝:'#15314b', 深蓝:'#163762', 藏青:'#172a47', 靛蓝:'#354379', 午夜蓝:'#14213d',
    海军蓝:'#13294b', 雾蓝:'#91adbe', 浅蓝:'#a4c9e9', 冰蓝:'#bce8f7', 天蓝:'#70c3ee',
    湖蓝:'#2a92aa', 蓝:'#3584de', 蓝灰:'#546c80', 青蓝:'#2086a6', 电光蓝:'#5188ff',
    深绿:'#184637', 墨绿:'#153e35', 松绿:'#276957', 青绿:'#269e85', 绿:'#37a36a', 浅绿:'#afe1ba',
    青:'#3fbccc', 薄荷绿:'#89d6b6', 深青:'#12484c', 青灰:'#697e82', 橄榄绿:'#738356',
    金:'#e8ba60', 金黄:'#f7c653', 淡金:'#f5dca3', 浅金:'#f7daa5', 暗金:'#b58b44',
    香槟金:'#ead2a2', 玫瑰金:'#da9b92', 黄铜:'#be914e', 古铜:'#b67b49', 琥珀:'#e99c35',
    红:'#df4a46', 深红:'#9d312e', 朱红:'#ce4733', 朱砂:'#cc4d38', 砖红:'#ab513a',
    酒红:'#812c40', 暗红:'#862e32', 珊瑚红:'#ec7066', 橙:'#ed8a37', 橘:'#ef8732', 暖橙:'#e3904a',
    黄:'#f3ce51', 浅黄:'#ffe7a8', 鹅黄:'#f7dc88', 明黄:'#f9d641', 米黄:'#eee0ba',
    黑:'#000000', 白:'#ffffff', 纯黑:'#000000', 纯白:'#ffffff', 灰:'#8b929c', 深灰:'#343a42',
    浅灰:'#d1d6dc', 银:'#cad1dc', 银白:'#e5ebf3', 象牙白:'#fff9e8', 米白:'#f8f2e5',
    奶白:'#fff7e8', 奶油白:'#fffaeb', 暖白:'#fff3de', 月白:'#e1eef3', 米:'#e8d9bd',
    棕:'#855739', 咖啡:'#79513a', 深棕:'#4d3226', 浅棕:'#bb926f', 褐:'#835e45',
    紫:'#9166d1', 深紫:'#482e69', 淡紫:'#c5a6ef', 浅紫:'#cebcf7', 薰衣草紫:'#bfabe3',
    粉:'#f3a1ba', 粉红:'#f797b5', 浅粉:'#ffd5df', 玫红:'#e24981', 桃红:'#e66e8c',
    white:'#ffffff', black:'#000000', navy:'#13294b', red:'#df4a46', gold:'#e8ba60',
    blue:'#3584de', green:'#37a36a', orange:'#ed8a37', purple:'#9166d1', cyan:'#3fbccc'
  };
  const rules = {
    title:   {color:'titleColor', size:'titleSize', pos:'titlePos', visible:'showTitle', value:'title'},
    stats:   {color:'statColor', size:'statSize', pos:'statPos', visible:'showStats'},
    choices: {color:'choiceColor', size:'choiceSize', pos:'choicePos', visible:'showChoices'},
    box:     {color:'dialogColor', size:'dialogSize', pos:'align', value:'dialog'},
    text:    {color:'textColor', size:'dialogSize', pos:'align', value:'dialog'},
    accent:  {color:'accent'},
    speaker: {value:'speaker'},
    location:{value:'location', visible:'showLocation'},
    time:    {value:'time', visible:'showClock'},
    avatar:  {visible:'showAvatar'},
    art:     {},
    font:    {}
  };
  const names = {
    title:'主标题|大标题|作品标题|标题栏|标题|作品名|书名|剧名|故事名|篇名',
    stats:'角色状态栏|状态面板|状态卡片|状态信息|状态数据|状态栏|状态条|状态区|状态框|状态卡|状态|属性面板|属性栏|属性条|属性区|数值栏|数据栏|信息栏|仪表盘',
    choices:'行动选项|行动按钮|选择按钮|选项按钮|行动选择|互动选项|选择项|行动栏|选项卡|选项栏|选项区|选项组|选项框|选项|按钮组|按钮|选单|操作栏|行动区',
    box:'对话框|对白框|对话卡片|对话面板|对话气泡|对话区|对白区|文本框|文字框|聊天框|气泡|对话|对白',
    text:'正文文字|正文|对白文字|对话文字|台词|旁白|文案|文字|文本|字幕',
    accent:'主题颜色|主题色|主色调|强调色|主色|点缀色|高亮色|配色|重点色',
    speaker:'发言人|说话人|对话人|说话者|角色名称|角色名|姓名|人名|名字|讲述者|发言者',
    location:'所在地点|地点栏|地点名|地点|位置名|地名|场景名|地址',
    time:'时间栏|时钟|时间|钟表|日期',
    avatar:'人物头像|角色头像|头像|头图',
    art:'场景插画|背景插画|背景图片|背景图|主视觉|背景画|立绘|插画|画面|配图|图片|背景|封面|底图',
    font:'字体|字型|字形'
  };
  const targets = Object.entries(names).flatMap(([id,words]) =>
    words.split('|').map(word=>[word,id])).sort((a,b)=>b[0].length-a[0].length);
  const idByName = new Map(targets);
  const ordinal = '(?:第?[一二三123][个条项]?(?:行动选项|选项|按钮|选择|行动)|第[一二三123][个条项]|(?:选项|按钮|行动)[一二三123])';
  const subject = new RegExp(ordinal+'|'+targets.map(([word])=>word).join('|'));
  const subjectStart = new RegExp('^(?:'+subject.source+')');
  const openVerb = '(?:修改(?:为|成)?|替换(?:为|成)?|设置(?:为|成)?|调整(?:为|成)?|更改(?:为|成)?|改(?:成|为|到|用|作)?|变(?:成|为)?|换(?:成|为|作|到)?|设(?:成|为)?|调(?:成|为|到)?|写(?:成|为|作)|叫做|叫|使用|用|[:：=])';
  const valuePattern = new RegExp('^(?:的)?(?:内容|名称|文字|文本|文案|台词)?(?:请|再)?'+openVerb+'(.+)$');
  const choiceNumber = token=>'一二三'.indexOf(token)>=0?'一二三'.indexOf(token):Number(token)-1;
  const visibleNo = /取消显示|不再显示|不要显示|不显示|别显示|关闭|关掉|移除|拿掉|去掉|藏起|收起|隐藏|隐去|删掉|删除|不需要|不要了/;
  const visibleYes = /取消隐藏|解除隐藏|重新显示|恢复显示|不要隐藏|别隐藏|不隐藏|显示出来|显示|打开|展开|露出|开启|恢复|加回|放回|调出/;
  const locationValues = {顶部:'top',顶端:'top',上方:'top',上面:'top',上边:'top',上侧:'top',顶上:'top',顶:'top',上:'top',
    底部:'bottom',下方:'bottom',下边:'bottom',下侧:'bottom',底端:'bottom',下面:'bottom',底下:'bottom',底:'bottom',下:'bottom',
    左侧:'left',左方:'left',左边:'left',左:'left',右侧:'right',右方:'right',右边:'right',右:'right',
    中间:'center',中部:'center',中央:'center',中:'center'};
  const position = new RegExp('(?:靠|居|对齐到|挪到|挪至|移到|移至|放在|放到|放至|移动到|移动至|调至|调整到|设为|改为|改成|切到|排在|在)?(?:屏幕|页面|界面|最)?('+Object.keys(locationValues).join('|')+')(?:对齐|显示|排列|放置|挪|挪动|移|移动|放)?$');
  const positions = {statPos:['top','bottom','left','right'],choicePos:['bottom','left','right'],titlePos:['left','right','center'],align:['left','center']};
  const keySubject = {dialogOpacity:'box', radius:'box', artBrightness:'art', textStyle:'font'};
  for(const [id,fields] of Object.entries(rules))for(const key of Object.values(fields))keySubject[key]=id;
  const clamp=(value,min,max)=>Math.min(Math.max(value,min),max);
  const ratio=match=>{
    const num=Number(match[1]);
    return match[2]||num>2?num/100:num;
  };
  function readColor(value) {
    const hex=value.match(/#([a-f0-9]{6}|[a-f0-9]{3})$/i);
    if(hex)return '#'+(hex[1].length===3?hex[1].replace(/./g,'$&$&'):hex[1]).toLowerCase();
    const rgb=value.match(/rgb\((\d{1,3}),(\d{1,3}),(\d{1,3})\)$/i);
    if(rgb&&rgb.slice(1).every(n=>+n<256))return '#'+rgb.slice(1).map(n=>(+n).toString(16).padStart(2,'0')).join('');
    const name=value.replace(/色$/,'').toLowerCase();
    return Object.hasOwn(palette,name)?palette[name]:null;
  }
  const assign=(patch,key,value)=>{ if(key && value!=null)patch[key]=value; };
  const choiceField=/^choice[012]$/;
  function apply(input, previous) {
    if(typeof input!=='string'||!input.trim()||input.length>4096||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ue000\ue001]/.test(input))return null;
    // Preserve punctuation, spaces and command words inside a replacement.
    const quotes=[];
    const protectedInput=input.replace(/“[^”]*”|‘[^’]*’|「[^」]*」|『[^』]*』|《[^》]*》|"[^"]*"|'[^']*'/gu,s=>{
      quotes.push(s.slice(1,-1));return '\ue000'+(quotes.length-1)+'\ue001';
    });
    if(/[“”‘「」『』《》"]/.test(protectedInput))return null;
    const unquote=s=>s.replace(/\ue000(\d+)\ue001/g,(_,i)=>quotes[+i]);
    const patch={};
    const lastKey=previous && typeof previous==='object'?Object.keys(previous).at(-1):null;
    let context=Object.hasOwn(keySubject,lastKey)?keySubject[lastKey]:null;
    // A comma inside rgb() is not a clause boundary.
    const clauses=protectedInput.replace(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/gi,'rgb($1，$2，$3)')
      .replace(/rgb\(\d+，\d+，\d+\)/g,v=>v.replaceAll('，','∣'))
      .split(/[,，。！？!?；;\n]|然后|接着|并且|同时|再把|并将|并把|并(?=改|调|设|移|放|隐|显|换|让)/u);
    function parseOne(raw) {
      raw=raw.trim().replaceAll('∣',',').replace(/[０-９％＃]/g,ch=>String.fromCharCode(ch.charCodeAt(0)-0xfee0));
      if(!raw)return;
      const s=raw.replace(/\s+/g,'').replace(/^(?:(?:麻烦|帮我|请你|请|还要|我想|能不能|可以|希望|把|将|让|再|给我|一下|接下来|顺便|这个|所有|全部|全部的|整个|那个|都|也))+/,'').replace(/(?:吧|谢谢|一下|可以吗|就好|就行|即可|好吗|嘛|呢)$/,'');
      if(!s||/(?:不|别|不用|不要|无需|禁止|不能|不想)(?:再)?(?:改|换|动|调|碰|挪|移|变|设置|更改|修改|调整)|保持不变|维持原样|照旧/.test(s))return;
      let found=subject.exec(s),id=context,word='',prefix='',rest=s;
      if(found){
        word=found[0];
        prefix=s.slice(0,found.index);
        rest=s.slice(found.index+word.length).replace(/^的/,'').replace(/^(?:也|都|再|一起)/,'');
        id=idByName.get(word)??('choice'+choiceNumber(word.match(/[一二三123]/)[0]));
        // Handle "隐藏时间和地点", "标题和选项都大一点".
        const subjects=[word];
        let tail=rest;
        while(/^(?:和|与|及|、|跟|还有)/.test(tail)){
          const reason=tail.replace(/^(?:和|与|及|、|跟|还有)/,'');
          const next=subjectStart.exec(reason);
          if(!next)break;
          subjects.push(next[0]);
          tail=reason.slice(next[0].length);
        }
        if(subjects.length>1){
          for(const noun of subjects)parseOne(prefix+noun+tail);
          return;
        }
      }
      if(!id){
        if(/亮度|调亮|调暗/.test(s))id='art';
        else if(/圆角|透明度|半透明/.test(s))id='box';
        else if(/字号|字大|字小|字色/.test(s))id='text';
        else if(/衬线|黑体|宋体|楷体/.test(s))id='font';
        else return;
      }
      if(found&&prefix&&!/^(?:请|再|也|把|将|给|让|调整|切换|修改|放大|变大|变小|缩小|调大|调小|加大|减小|增大|调高|调低|增加|减少|降低|提高|更改|设置|改|换|设|修改一下|居中|靠左|靠右|隐藏|显示|打开|关闭|删掉|删除|取消隐藏|重新显示|恢复显示|不要隐藏|别隐藏|不要显示|不显示|不再显示|别显示|关掉|移除|拿掉|去掉|藏起|收起|隐去|展开|露出|开启|恢复|加回|放回|调出|不需要|不想看到|取消|只|换个|放在|移到|挪到){1,3}$/.test(prefix))return;
      const fields=choiceField.test(id)?{value:id}:rules[id];
      if(!fields)return;
      const startCount=Object.keys(patch).length;
      const spec=prefix+rest;
      const valueMatch=rest.match(valuePattern);
      if(fields.value && valueMatch && valueMatch[1].includes('\ue000')){
        const text=unquote(valueMatch[1]).trim();
        if(text && !/[<>]/.test(text))assign(patch,fields.value,text);
        context=id;return;
      }
      const command=spec.replace(/^(?:内容|文字|字体|文本|背景|前景|底|字号|大小|文字大小|尺寸|字号大小|字体大小|边框|填充|主题|字|文字颜|字体颜|颜色|色彩|颜色值|色调|色|配色|的|设定|改为|改成|调整为|调整到|设为|设置为|设置成|设成|换成|换为|变成|改|调整|切换成|用|改用|调成|调为|调到|换|变为|为|是|=|:|：)+/,'');
      const named=readColor(unquote(command));
      if(named&&fields.color){
        const key=id==='box'&&/文字|文本|字体|字色|正文|台词/.test(spec)?'textColor':fields.color;
        assign(patch,key,named);context=key==='textColor'?'text':id;
        return;
      }
      const pos=/^(?:的|位置|放|对齐|文字|标题|改为|改成|换到|向|布局|移|置|改到|显示|调整|调到|往|挪|最|设置|设|到|栏|为|放在|屏幕|页面|界面|靠|居|上|下|左|右|中|底|顶|排在|固定)/.test(spec)?position.exec(spec):null;
      const style=/无衬线|黑体|苹方|雅黑|sans/i.test(spec)?'sans':/衬线|宋体|楷体|明体|serif/i.test(spec)?'serif':null;
      const visible=/取消隐藏|不要隐藏|别隐藏|不隐藏/.test(spec)?true:visibleNo.test(spec)?false:visibleYes.test(spec)?true:null;
      const sizeSpec=spec.replace(/([一二两三四五六七八九十])(?=号|像素|磅|级|px)/gi,
        digit=>String('零一二三四五六七八九十'.indexOf(digit==='两'?'二':digit)));
      const explicitSize=sizeSpec.match(/(\d{1,3})(?:px|像素|号|磅|点|级)?$/i);
      const sizeIntent=sizeSpec.replace(/大小/g,'');
      const more=/(?:放大|调大|增大|加大|增加|增高|提高|变大|大)(?:到|为|至)?(?:一点点|一点|一些|一号|点|些|\d+(?:号|px|像素|点|级)?)?$/i.test(sizeIntent);
      const less=/(?:缩小|调小|减小|缩减|减少|降低|变小|小)(?:到|为|至)?(?:一点点|一点|一些|一号|点|些|\d+(?:号|px|像素|点|级)?)?$/i.test(sizeIntent);
      if(/透明|不透明度|圆角|直角|亮度|明度|调亮|调暗/.test(spec)||id==='art'){
        const n=spec.match(/(\d+(?:\.\d+)?|\.\d+)(%?)(?:px|像素)?$/i);
        if(/圆角|直角/.test(spec)){
          if(n)patch.radius=clamp(Math.round(Number(n[1])),0,40);
          else if(/直角|取消圆角|去掉圆角|不要圆角/.test(spec))patch.radius=0;
          else if(/圆角/.test(spec))patch.radius=less?6:more?24:16;
        }else if(/透明/.test(spec)){
          if(n)patch.dialogOpacity=clamp(ratio(n),.3,1);
          else if(/半透明/.test(spec))patch.dialogOpacity=.5;
          else if(/不透明/.test(spec))patch.dialogOpacity=1;
          else if(/透明些|透明一?点|更透明/.test(spec))patch.dialogOpacity=.6;
        }else if(id==='art'||/亮度|明度/.test(spec)){
          if(n)patch.artBrightness=clamp(ratio(n),.45,1.3);
          else if(/暗|降低|调低|变黑/.test(spec))patch.artBrightness=.75;
          else if(/亮|提高|调高/.test(spec))patch.artBrightness=1.15;
        }
      }else if(pos&&fields.pos&&positions[fields.pos].includes(locationValues[pos[1]])){
        assign(patch,fields.pos,locationValues[pos[1]]);
      }else if(style && (id==='font'||id==='text'||id==='box'))patch.textStyle=style;
      else if(visible!==null&&fields.visible)assign(patch,fields.visible,visible);
      else if(fields.size && (more||less||explicitSize) && !/颜色|配色|背景色|字体颜色/.test(spec)) {
        const relative=(more||less)&&!/(?:到|为|至)\d/.test(spec);
        const amount=explicitSize?Number(explicitSize[1]):2;
        if(relative&&amount)assign(patch,fields.size,(less?'-':'+')+clamp(amount,1,100));
        else if(explicitSize&&!relative)assign(patch,fields.size,clamp(amount,1,128));
      }else if(fields.value&&valueMatch&&!pos&&!style&&!/颜色|字色|配色|字号|字体|字型|尺寸|大小|色调|透明|底色|背景|布局|位置|圆角|靠左|靠右|靠上|靠下|居中|对齐|左侧|右侧|底部|顶部/.test(spec)){
        const text=unquote(valueMatch[1]);
        if(text&&!/^(成|为|用|到|作)$/.test(text)&&!/[<>]/.test(text))assign(patch,fields.value,text);
      }
      if(Object.keys(patch).length!==startCount)context=id;
    }
    for(const clause of clauses)parseOne(clause);
    return Object.keys(patch).length?patch:null;
  }
  window.parseEdit=apply;
})();
