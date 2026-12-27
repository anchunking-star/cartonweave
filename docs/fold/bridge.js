'use strict';
// Optional WebMCP commands for this document only. The editor owns all history and rendering.
(() => {
  const textLimit = {title:88, chapter:60, speaker:72, location:86, time:44, dialog:2200};
  const presets = {
    art:['tide','tang','orbit','school'], skin:['film','ink','hud'],
    statPos:['top','bottom','left','right'], choicePos:['bottom','left','right'],
    titlePos:['left','center','right'], align:['left','center'], textStyle:['serif','sans']
  };
  const numbers = {
    titleSize:[22,72], dialogSize:[14,32], choiceSize:[13,24], statSize:[12,20],
    radius:[0,40], dialogOpacity:[0.3,1,0.05], artBrightness:[0.45,1.3,0.05]
  };
  const fields = {};
  for (const [key,limit] of Object.entries(textLimit)) fields[key] = {type:'string', minLength:1, maxLength:limit};
  for (let i=0; i<6; i++) fields['choice'+i] = {type:'string', minLength:1, maxLength:140};
  for (const [key,values] of Object.entries(presets)) fields[key] = {type:'string', enum:values};
  for (const [key,[minimum,maximum,step]] of Object.entries(numbers)) {
    fields[key] = step ? {type:'number', minimum, maximum, multipleOf:step} : {type:'integer', minimum, maximum};
  }
  for (const key of ['accent','titleColor','textColor','dialogColor','choiceColor','statColor']) {
    fields[key] = {type:'string', pattern:'^#[0-9a-fA-F]{6}$'};
  }
  for (const key of ['showTitle','showStats','showChoices','showLocation','showClock','showAvatar']) {
    fields[key] = {type:'boolean'};
  }

  // Only accept ordinary, own JSON data. A schema is a description, not an enforcement boundary.
  function entries(input, max) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
    const proto = Object.getPrototypeOf(input);
    if (proto && Object.getPrototypeOf(proto) !== null) return null;
    const keys = Reflect.ownKeys(input);
    if (keys.length > max) return null;
    const pairs = [];
    for (const key of keys) {
      if (typeof key !== 'string' || ['__proto__','constructor','prototype'].includes(key)) return null;
      const property = Object.getOwnPropertyDescriptor(input,key);
      if (!property?.enumerable || !Object.hasOwn(property,'value')) return null;
      pairs.push([key,property.value]);
    }
    return pairs;
  }
  function prose(value,limit) {
    if (typeof value !== 'string' || value.length > limit || !value.trim()) return false;
    const plain = value.normalize('NFKC');
    // The bridge accepts prose, not templates, markup, URLs, paths or executable expressions.
    return !/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>\\\/{}\[\]\x60=]/u.test(plain)
      && !/(?:[a-z][a-z0-9+.-]*:\S|\b(?:https?|ftp|javascript|mailto|file|data|blob)\s*:|[\w-]\.[a-z]{2,}\b|\d+\.\d+\.\d+\.\d+|\w\s*\(|=>|%[a-f0-9]{2})/i.test(plain);
  }
  function field(key,value) {
    if (!Object.hasOwn(fields,key)) return false;
    const rule = fields[key];
    if (rule.enum) return rule.enum.includes(value);
    if (rule.pattern) return typeof value === 'string' && value.length === 7 && /^#[0-9a-f]{6}$/i.test(value);
    if (rule.type === 'boolean') return typeof value === 'boolean';
    if (rule.type === 'string') return prose(value,rule.maxLength);
    if (!Number.isFinite(value) || value < rule.minimum || value > rule.maximum) return false;
    return rule.multipleOf ? Number.isInteger(value*20) : Number.isInteger(value);
  }
  function validStats(value) {
    const pairs = entries(value,12);
    return pairs?.length && pairs.every(([key,v]) => prose(key,32) &&
      (Number.isFinite(v) ? Math.abs(v)<=1e9 :
        typeof v === 'string' && (/^\d{1,9}\/[1-9]\d{0,8}$/.test(v) || prose(v,96))));
  }
  function validChoices(value) {
    return Array.isArray(value) && value.length >= 1 && value.length <= 6 && value.every(item => {
      if (typeof item === 'string') return prose(item,140);
      const pairs = entries(item,2);
      return pairs && Object.hasOwn(item,'text') && pairs.every(([key,v]) =>
        key === 'text' ? prose(v,140) : key === 'result' && prose(v,2200));
    });
  }
  const jsonLimit = 32768;
  function story(input) {
    const args = entries(input,1);
    if (args?.[0]?.[0] !== 'json') return null;
    const raw = args[0][1];
    if (typeof raw !== 'string' || raw.length > jsonLimit) return null;
    const obj = JSON.parse(raw);
    const pairs = entries(obj,10);
    if (!pairs || !(Object.hasOwn(obj,'title') || Object.hasOwn(obj,'dialog'))) return null;
    for (const [key,value] of pairs) {
      if (key === 'choices' ? !validChoices(value) :
          key === 'status' ? !validStats(value) :
          key === 'genre' ? !prose(value,110) :
          !(Object.hasOwn(textLimit,key) || key === 'art') || !field(key,value)) return null;
    }
    return obj;
  }
  function patch(input) {
    const pairs = entries(input,1);
    if (pairs?.length !== 1 || !field(...pairs[0])) return null;
    return Object.fromEntries(pairs);
  }

  let pending;
  window.enableFoldBridge = function enableFoldBridge(api) {
    if (pending) return pending;
    let context;
    try {
      context = document.modelContext;
      if (typeof context?.registerTool !== 'function' || typeof api?.open !== 'function' ||
          typeof api.patch !== 'function' || typeof AbortController !== 'function') return Promise.resolve(false);
    } catch {return Promise.resolve(false)}
    const controller = new AbortController();
    let ready = false, busy = false;
    function command(name,description,inputSchema,parse,run) {
      return {name,description,inputSchema,async execute(input,options) {
        const failed = {ok:false,version:0};
        if (!ready || busy || controller.signal.aborted || options?.signal?.aborted) return failed;
        busy = true;
        try {
          const value = parse(input);
          if (value === null) return failed;
          const version = await run(value);
          return Number.isInteger(version) && version>=1 && version<=60 ? {ok:true,version} : failed;
        } catch {return failed}
        finally {busy=false}
      }};
    }
    const tools = [
      command('fold_open',
        '将用户提供的虚构故事排成本页新版本。json 是 JSON 字符串，title、dialog 至少一项。可选 genre、chapter、speaker、location、time、art（tide、tang、orbit、school）、status（最多 12 个名称到数字或短文本的映射）、choices（1 至 6 个短句或含 text 和可选 result 的对象）。仅纯文本，例 {"title":"雨停以后","dialog":"船靠岸了。","art":"tide"}。',
        {type:'object',properties:{json:{type:'string',minLength:2,maxLength:jsonLimit}},required:['json'],additionalProperties:false},
        story, obj => api.open(obj)),
      command('fold_patch',
        '按用户要求只改一个开场字段、已有选项、内置插画或样式。choice0 是首个选项。skin 切换主题并重置样式。颜色须为六位十六进制。例 {"dialogSize":22}。',
        {type:'object',properties:fields,minProperties:1,maxProperties:1,additionalProperties:false},
        patch, obj => api.patch(obj))
    ];
    if (typeof api.undo === 'function') {
      tools.push(command('fold_undo','按用户要求回到本页上一版本。每次只退一步。',
        {type:'object',properties:{},additionalProperties:false},
        input => entries(input,0)?.length === 0 ? true : null, () => api.undo()));
    }
    // Until registration finishes, including a partial failure, no callback may mutate the editor.
    pending = (async () => {
      try {
        for (const tool of tools) await context.registerTool(tool,{signal:controller.signal});
        ready=true;
        return true;
      } catch {
        controller.abort();
        return false;
      }
    })();
    try {context.waitForToolsUntil?.(pending)} catch { /* Optional in newer browsers. */ }
    return pending;
  };
})();
