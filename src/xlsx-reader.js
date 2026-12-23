// Read-only OOXML import. No network, external links, scripts, or formula evaluation.
const CWReader = (() => {
  'use strict';
  const MB = 1024 * 1024;
  const LIMIT = { file: 10*MB, total: 80*MB, part: 32*MB, entries: 2048,
    rows: 25000, cols: 300, cells: 300000, cellChars: 32767, text: 20*MB };
  const mainNS = ['http://schemas.openxmlformats.org/spreadsheetml/2006/main',
    'http://purl.oclc.org/ooxml/spreadsheetml/main'];
  const relNS = ['http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    'http://purl.oclc.org/ooxml/officeDocument/relationships'];
  const pkg = 'http://schemas.openxmlformats.org/package/2006/';
  const crcTable = Uint32Array.from({length: 256}, (_, n) => {
    for (let i = 0; i < 8; i++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
    return n >>> 0;
  });
  function crc32(bytes) {
    let c = -1;
    for (let i=0; i<bytes.length; i++) c = (c >>> 8) ^ crcTable[(c ^ bytes[i]) & 255];
    return (c ^ -1) >>> 0;
  }

  function messages(lang) {
    const tr = (zh,en) => lang === 'zh' ? zh : en;
    const fail = (zh,en) => { throw new Error(tr(zh,en)); };
    return {
      tr, fail,
      badZip: () => fail('XLSX 压缩包损坏或不受支持，请重新另存为 .xlsx。','Invalid or unsupported XLSX archive. Save a fresh .xlsx copy.'),
      encrypted: () => fail('不支持加密文件或旧版 .xls。请使用未加密的 .xlsx。','Encrypted workbooks and legacy .xls files are not supported. Use an unencrypted .xlsx.'),
      macro: () => fail('不支持含宏或活动控件的工作簿。请另存为无宏的 .xlsx。','Macros and active controls are not supported. Save a macro-free .xlsx copy.'),
      badXml: () => fail('工作簿中的 XML 异常或结构不受支持，请另存为 .xlsx 后重试。','Invalid or unsupported workbook XML. Save a fresh .xlsx copy and try again.'),
      large: () => fail('工作簿解压后过大或内容过于复杂。请只保留需要的数据后重试。','This workbook is too large or complex after decompression. Keep only the data you need.'),
      limit: () => fail('每张表最多 25,000 行、300 列、30 万个非空单元格。','Each sheet supports up to 25,000 rows, 300 columns and 300,000 nonempty cells.'),
    };
  }

  // Only resolve parts within this ZIP. OPC relationship targets may be relative
  // to the source document, or rooted at the package's own virtual root.
  function partPath(name, base, m) {
    if (!name || name.length > 2048 || /[\\:#?\x00-\x1f]|^\/\/|%(?:2f|5c)/i.test(name)) m.badZip();
    try { name = decodeURIComponent(name); } catch { m.badZip(); }
    if (/[\\:#?\x00-\x1f]/.test(name)) m.badZip();
    const path = base && !name.startsWith('/') ? base.split('/').slice(0,-1) : [];
    for (const seg of name.replace(/^\//,'').split('/')) {
      if (!seg) m.badZip();
      if (seg === '.' && base) continue;
      if (seg === '..' && base && path.length) { path.pop(); continue; }
      if (seg === '.' || seg === '..') m.badZip();
      path.push(seg);
    }
    if (!path.length) m.badZip();
    return path.join('/').toLowerCase();
  }

  function archive(buffer, m) {
    if (!(buffer instanceof ArrayBuffer || ArrayBuffer.isView(buffer)) || buffer.byteLength < 4) m.badZip();
    if (buffer.byteLength > LIMIT.file) m.fail('XLSX 文件限 10 MB，请分批导入。','XLSX files must be 10 MB or smaller. Split this file into batches.');
    const data = (ArrayBuffer.isView(buffer)
      ? new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength)
      : new Uint8Array(buffer)).slice();
    const view = new DataView(data.buffer);
    const u16 = p => view.getUint16(p, true), u32 = p => view.getUint32(p, true);
    if (u32(0) === 0xe011cfd0) m.encrypted();
    if (u32(0) !== 0x04034b50) m.badZip();
    let end = data.length-22;
    const first = Math.max(0, end-65535);
    while (end>=first && !(u32(end)===0x06054b50 && end+22+u16(end+20)===data.length)) end--;
    if (end < first) m.badZip();
    // ERP exporters using streaming OOXML writers can emit Zip64 headers for
    // tiny workbooks. Accept their metadata without raising any byte limits.
    const max32=0xffffffff, max16=0xffff;
    const small64 = p => {
      if (p+8>data.length || u32(p+4)!==0) m.badZip();
      return u32(p);
    };
    let count=u16(end+10), start=u32(end+16), span=u32(end+12);
    if (start+span!==end) {
      const locator=end-20;
      if (locator<56 || u32(locator)!==0x07064b50 || u32(locator+4)!==0 || u32(locator+16)!==1) m.badZip();
      const record=small64(locator+8);
      if (record+56!==locator || u32(record)!==0x06064b50 || small64(record+4)!==44 ||
          u32(record+16)!==0 || u32(record+20)!==0) m.badZip();
      const agree=(classic,wide,mask)=>{
        if (classic!==mask && classic!==wide) m.badZip();
        return wide;
      };
      agree(u16(end+4),0,max16);
      agree(u16(end+6),0,max16);
      count=agree(count,small64(record+32),max16);
      if (small64(record+24)!==count) m.badZip();
      agree(u16(end+8),count,max16);
      span=agree(span,small64(record+40),max32);
      start=agree(start,small64(record+48),max32);
      end=record;
    } else if (u16(end+4) || u16(end+6) || count!==u16(end+8)) m.badZip();
    if (!count || start+span!==end) m.badZip();
    if (count > LIMIT.entries) m.large();
    // The Zip64 extra field contains only the fields replaced by sentinels,
    // in the order uncompressed size, compressed size, offset, disk.
    function sizes(at,length,plain,size,local=0,disk=0) {
      const wide=plain===max32 || size===max32;
      if (wide || local===max32 || disk===max16) {
        const stop=at+length;
        while (at+4<=stop && u16(at)!==1) at+=4+u16(at+2);
        if (at+4>stop) m.badZip();
        const last=at+4+u16(at+2);
        if (last>stop) m.badZip();
        at+=4;
        const take=()=>{
          if (at+8>last) m.badZip();
          const value=small64(at);
          at+=8;
          return value;
        };
        if (plain===max32) plain=take();
        if (size===max32) size=take();
        if (local===max32) local=take();
        if (disk===max16) {
          if (at+4>last) m.badZip();
          disk=u32(at);
        }
      }
      if (disk) m.badZip();
      return {plain,size,local,wide};
    }
    const files = new Map(), spans = [];
    let total = 0, cursor = start;
    for (let i=0; i<count; i++) {
      const p = cursor;
      if (p+46>end || u32(p)!==0x02014b50) m.badZip();
      const flags = u16(p+8), method = u16(p+10), crc = u32(p+16);
      const len = u16(p+28);
      cursor += 46+len+u16(p+30)+u16(p+32);
      if (flags & 0x2041) m.encrypted();
      if (cursor>end || !len || len>2048) m.badZip();
      const entry = sizes(p+46+len,u16(p+30),u32(p+24),u32(p+20),u32(p+42),u16(p+34));
      const {size,plain,local}=entry;
      if (flags & ~0x080e || (method!==0 && method!==8) || (method===0 && plain!==size)) m.badZip();
      if (local+30>start || u32(local)!==0x04034b50) m.badZip();
      if (u16(local+6)!==flags || u16(local+8)!==method || u16(local+26)!==len) m.badZip();
      const payload = local+30+len+u16(local+28);
      let after = payload+size;
      if (after>start) m.badZip();
      const nameBytes = data.subarray(p+46,p+46+len);
      if (nameBytes.some((b,j) => data[local+30+j]!==b)) m.badZip();
      // Some writers use the optional data descriptor instead of backpatching
      // local sizes. Check both forms, including descriptors without signatures.
      const header=sizes(local+30+len,u16(local+28),u32(local+22),u32(local+18));
      const same = (found,expected) => found===expected || ((flags & 8) && found===0);
      if (!same(u32(local+14),crc) || !same(header.size,size) || !same(header.plain,plain)) m.badZip();
      if (flags & 8) {
        const wide=header.wide || entry.wide, length=wide?20:12;
        const matches = pos => pos+length<=start && u32(pos)===crc && u32(pos+4)===size &&
          (wide ? u32(pos+8)===0 && u32(pos+12)===plain && u32(pos+16)===0 : u32(pos+8)===plain);
        if (after+4<=start && u32(after)===0x08074b50 && matches(after+4)) after+=length+4;
        else if (matches(after)) after+=length;
        else m.badZip();
      }
      spans.push([local,after]);
      total += plain;
      if (plain>LIMIT.part || total>LIMIT.total) m.large();
      let raw;
      try { raw = new TextDecoder('utf-8',{fatal:true}).decode(nameBytes); } catch { m.badZip(); }
      if (raw.startsWith('/')) m.badZip();
      const directory = raw.endsWith('/');
      const name = partPath(directory ? raw.slice(0,-1) : raw, '', m);
      if (/(^|\/)(?:vba(?:project|data)[^/]*\.bin|activex|(?:intl)?macrosheets)(?:\/|$)/i.test(name)) m.macro();
      if (directory) { if (plain) m.badZip(); continue; }
      if (files.has(name)) m.badZip();
      files.set(name,{payload,size,plain,method,crc});
    }
    if (cursor!==end) m.badZip();
    spans.sort((a,b)=>a[0]-b[0]);
    if (spans[0][0]!==0 || spans.some((s,i)=>i && spans[i-1][1]>s[0])) m.badZip();

    async function bytes(path) {
      const entry = files.get(path);
      if (!entry) m.fail('工作簿缺少必要的文件，请重新另存为 .xlsx。','A required workbook part is missing. Save a fresh .xlsx copy.');
      const {payload,size,plain,method,crc} = entry;
      let result = data.subarray(payload,payload+size);
      if (method===8) {
        let inflater;
        try { inflater = new DecompressionStream('deflate-raw'); }
        catch { m.fail('此浏览器不能解压 XLSX。请升级浏览器，或使用 CSV。','This browser cannot unpack XLSX. Update it or use CSV.'); }
        // Bound the *actual* output as well as the declared decompressed length.
        const reader = new Blob([result]).stream().pipeThrough(inflater).getReader();
        result = new Uint8Array(plain);
        let used = 0;
        try {
          while (true) {
            const {done,value} = await reader.read();
            if (done) break;
            if (used+value.length>plain) m.badZip();
            result.set(value,used);
            used += value.length;
          }
        } catch {
          await reader.cancel().catch(()=>{});
          m.badZip();
        } finally { reader.releaseLock(); }
        if (used!==plain) m.badZip();
      }
      if (crc32(result)!==crc) m.fail('XLSX 数据校验失败，文件可能损坏。请重新导出。','XLSX data failed its CRC check. Export the workbook again.');
      return result;
    }

    async function xml(path) {
      const data = await bytes(path);
      const u16le = (data[0]===255 && data[1]===254) || (data[0]===60 && data[1]===0);
      const u16be = (data[0]===254 && data[1]===255) || (data[0]===0 && data[1]===60);
      const encoding = u16le ? 'utf-16le' : u16be ? 'utf-16be' : 'utf-8';
      let text;
      try { text = new TextDecoder(encoding,{fatal:true}).decode(data); } catch { m.badXml(); }
      const declared = /^<\?xml\b[^?]*\bencoding\s*=\s*["']([^"']+)["']/i.exec(text)?.[1].toLowerCase();
      if (declared && declared.replace(/^utf([18])/,'utf-$1')!==encoding &&
          !(/^utf-?16$/.test(declared) && (u16le||u16be))) m.badXml();
      if (/<!\s*(?:DOCTYPE|ENTITY)\b|<\?(?!xml\s)|\0/i.test(text)) m.badXml();
      return text;
    }
    return {xml, has: name=>files.has(name)};
  }

  function parse(text, expected, m) {
    // Keep DOM size bounded. Large flat data tables are parsed in windows below.
    if (text.length > 6*MB) m.large();
    let tags = 0;
    for (let i=text.indexOf('<'); i!==-1; i=text.indexOf('<',i+1)) if (++tags>320000) m.large();
    const doc = new DOMParser().parseFromString(text, 'application/xml'), root = doc.documentElement;
    const ns = expected==='Types' ? [pkg+'content-types'] :
      expected==='Relationships' ? [pkg+'relationships'] : mainNS;
    if (!root || root.localName!==expected || !ns.includes(root.namespaceURI) ||
        doc.doctype || doc.getElementsByTagNameNS('*','parsererror').length) m.badXml();
    return root;
  }
  function* children(parent, name) {
    for (let el=parent?.firstElementChild; el; el=el.nextElementSibling) {
      if (el.namespaceURI===parent.namespaceURI && (!name || el.localName===name)) yield el;
    }
  }
  // Metadata can carry optional extensions. Within data rows and string tables,
  // skipping an unfamiliar node could shift a column or a shared-string index.
  function* records(parent,m) {
    for (let el=parent.firstChild; el; el=el.nextSibling) {
      if (el.nodeType===1) {
        if (el.namespaceURI!==parent.namespaceURI) m.badXml();
        yield el;
      } else if ((el.nodeType===3 || el.nodeType===4) && el.nodeValue.trim()) m.badXml();
    }
  }
  function first(parent, name) {
    for (const el of children(parent,name)) return el;
    return null;
  }
  function only(parent, name, m) {
    let found = null;
    for (const el of children(parent,name)) {
      if (found) m.badXml();
      found = el;
    }
    if (!found) m.badXml();
    return found;
  }

  // Preserve the original XML namespace declarations when parsing raw row
  // windows. Only cut between complete elements; CDATA and comments can contain
  // apparent closing tags and are never used to find window boundaries.
  function table(text, shared, m) {
    const kind = shared ? 'sst' : 'worksheet';
    const group = root => shared ? root : only(root,'sheetData',m);
    const item = shared ? 'si' : 'row';
    const windowSize = 512*1024;
    if (text.length>windowSize && !text.includes('<![CDATA[') && !text.includes('<!--')) {
      const opening = name => {
        const hit = new RegExp('<((?:[\\w.-]+:)?'+name+')(?=[\\s>])').exec(text);
        if (!hit) return null;
        let quote = '';
        for (let i=hit.index+hit[0].length; i<text.length; i++) {
          const ch = text[i];
          if (quote) { if (ch===quote) quote=''; }
          else if (ch==='"' || ch==="'") quote=ch;
          else if (ch==='>') {
            return {raw:text.slice(hit.index,i+1), begin:i+1, close:'</'+hit[1]+'>'};
          }
        }
        return null;
      };
      const outer = opening(kind), owner = shared ? outer : opening('sheetData');
      const end = owner && text.lastIndexOf(owner.close);
      if (outer && owner && end>owner.begin) {
        const root = parse(text.slice(0,owner.begin)+text.slice(end),kind,m);
        group(root);
        const head = outer.raw+(shared ? '' : owner.raw);
        const tail = (shared ? '' : owner.close)+outer.close;
        function* windows() {
          const stop = new RegExp('</(?:[\\w.-]+:)?'+item+'\\s*>','g');
          for (let start=owner.begin; start<end;) {
            stop.lastIndex = start+windowSize;
            const next = stop.exec(text) ? Math.min(stop.lastIndex,end) : end;
            if (next-start > 6*MB) m.large();
            yield group(parse(head+text.slice(start,next)+tail,kind,m));
            start = next;
          }
        }
        return { root, windows:windows() };
      }
    }
    const root = parse(text,kind,m);
    return {root, windows:[group(root)]};
  }

  async function relationships(zip, source, m) {
    const slash = source.lastIndexOf('/');
    const path = source.slice(0,slash+1)+'_rels/'+source.slice(slash+1)+'.rels';
    const root = parse(await zip.xml(path),'Relationships',m), refs = new Map();
    for (const r of children(root,'Relationship')) {
      const id = r.getAttribute('Id'), type = r.getAttribute('Type') || '';
      if (!id || refs.has(id)) m.badXml();
      if (/\/(?:vbaProject|xlMacrosheet|xlIntlMacrosheet|activeXControl)/i.test(type)) m.macro();
      const kind = relNS.some(ns=>type.startsWith(ns+'/')) ? type.slice(type.lastIndexOf('/')+1) : '';
      const mode = r.getAttribute('TargetMode') || 'Internal';
      if (mode!=='Internal' && mode!=='External') m.badXml();
      const used = ['officeDocument','worksheet','sharedStrings','styles'].includes(kind);
      if (used && mode==='External') m.fail('不支持外部工作表或外部数据部件。','External worksheets and data parts are not supported.');
      refs.set(id,{kind,path:used ? partPath(r.getAttribute('Target'),source,m) : null});
    }
    return refs;
  }

  function part(refs, type, m) {
    const matches = [...refs.values()].filter(ref=>ref.kind===type);
    if (matches.length>1) m.badXml();
    return matches[0]?.path;
  }

  async function metadata(zip, m) {
    const types = parse(await zip.xml('[content_types].xml'),'Types',m);
    for (const el of children(types)) {
      if (/macroEnabled|vbaProject|macroSheet|activeX/i.test(el.getAttribute('ContentType')||'')) m.macro();
    }
    const rootRels = await relationships(zip,'',m);
    const workbook = part(rootRels,'officeDocument',m);
    if (!workbook) m.badXml();
    const root = parse(await zip.xml(workbook),'workbook',m);
    const refs = await relationships(zip,workbook,m);
    const sheets = [], found = new Set(), paths = new Set();
    let ignored = false;
    for (const sheet of children(only(root,'sheets',m),'sheet')) {
      const id = sheet.getAttributeNS(relNS[0],'id') || sheet.getAttributeNS(relNS[1],'id');
      const target = refs.get(id);
      if (!target) m.badXml();
      if (target.kind==='chartsheet') { ignored=true; continue; }
      const name = unescapeText(sheet.getAttribute('name') || '');
      const state = sheet.getAttribute('state') || 'visible';
      if (target.kind!=='worksheet' || !name || name.length>255 || found.has(name.toLowerCase()) ||
          !['visible','hidden','veryHidden'].includes(state) || paths.has(target.path) || !zip.has(target.path)) m.badXml();
      sheets.push({name,hidden:state!=='visible',path:target.path});
      found.add(name.toLowerCase());
      paths.add(target.path);
    }
    if (!sheets.length) m.fail('没有可导入的工作表。','No worksheets are available to import.');
    return { sheets, ignored, external:!!first(root,'externalReferences'),
      styles:part(refs,'styles',m), strings:part(refs,'sharedStrings',m) };
  }

  // Excel uses a lowercase x for escapes. A raw _X0041_ is literal text.
  // Decode exactly once so _x005F_x0041_ stays the literal _x0041_.
  const unescapeText = s => s.replace(/_x([0-9a-fA-F]{4})_/g, (_,hex)=>String.fromCharCode(parseInt(hex,16)));
  function richText(node,m) {
    let text = '';
    for (const ch of records(node,m)) {
      if (ch.localName==='t') {
        if (ch.childElementCount) m.badXml();
        text+=unescapeText(ch.textContent);
      }
      else if (ch.localName==='r') {
        const run = only(ch,'t',m);
        if (run.childElementCount) m.badXml();
        text+=unescapeText(run.textContent);
      } else if (!['rPh','phoneticPr'].includes(ch.localName)) m.badXml();
      // rPh contains phonetic hints, not part of the value.
      if (text.length>LIMIT.cellChars) m.fail('单元格超过 32,767 个字符。','A cell exceeds 32,767 characters.');
    }
    return text;
  }
  function sharedStrings(text,m) {
    const values = [];
    for (const sst of table(text,true,m).windows) {
      for (const si of records(sst,m)) {
        if (si.localName==='extLst') continue;
        if (si.localName!=='si') m.badXml();
        if (values.length>=600000) m.large();
        values.push(richText(si,m));
      }
    }
    return values;
  }


  const indexOf = s => /^\d{1,9}$/.test(s) ? Number(s) : -1;
  const isDateId = n => (n>=14 && n<=22) || (n>=27 && n<=36) || (n>=45 && n<=47) ||
    (n>=50 && n<=58) || (n>=71 && n<=81);
  function numberStyle(id, code) {
    if (code==null) {
      if (isDateId(id)) return 'date';
      if (id>=164 || id<0) return 'invalid';
      return id===9 || id===10 ? 'percent' : 'plain';
    }
    if (code.length>512) return 'invalid';
    // The normal Excel section order is positive, negative, zero, text.
    // Split outside escapes and literals ("LOT;"000 is one section).
    const parts = [];
    let from=0, quoted=false;
    for (let i=0; i<code.length; i++) {
      const c=code[i];
      if (c==='"') quoted=!quoted;
      else if (!quoted && (c==='\\' || c==='_' || c==='*')) i++;
      else if (!quoted && c===';') { parts.push(stylePart(code.slice(from,i))); from=i+1; }
    }
    if (quoted || parts.length>3) return 'invalid';
    const last=stylePart(code.slice(from));
    if (!parts.length) return last;
    parts.push(last);
    // A conditional mask can replace Excel's normal sign-based section order.
    // Never guess a date or ID when that choice would change the value.
    if (/\[[<>=]/.test(code)) return parts.every(p=>p==='plain') ? 'plain' : 'invalid';
    return {sections:parts};
  }
  function stylePart(code) {
    // Inspect tokens outside quoted strings, escapes and locale/colour codes.
    // Numeric codes can have simple literal prefixes, e.g. "CTN-"000.
    let raw='', pattern='', zeros=0, simple=true, suffix=false;
    for (let i=0; i<code.length; i++) {
      const c = code[i];
      if (c==='"') {
        const end=code.indexOf('"',i+1);
        if (end<0) return 'invalid';
        pattern+=code.slice(i+1,end);
        if (zeros) suffix=true;
        i=end;
      } else if (c==='\\' || c==='_' || c==='*') {
        if (i+1>=code.length) return 'invalid';
        if (c==='\\') { pattern+=code[i+1]; if (zeros) suffix=true; }
        i++;
      } else if (c==='[') {
        const end=code.indexOf(']',i+1);
        if (end<0) return 'invalid';
        if (/^(?:[hms]+|\$-f[48]00)$/i.test(code.slice(i+1,end))) return 'date';
        i=end;
      } else {
        raw+=c;
        if (c==='0') { pattern+='\0'; zeros++; }
        else if (c==='-' || c===' ') { pattern+=c; if (zeros) suffix=true; }
        else simple=false;
      }
    }
    if (/[ymdhs]/i.test(raw.replace(/general/gi,''))) return 'date';
    if (raw.includes('%')) return 'percent';
    if (simple && zeros && (zeros>1 || (!suffix && pattern.length>zeros))) return {pattern,zeros};
    if (/^0{2,}(?![0.])/.test(raw)) return 'invalid';
    return 'plain';
  }

  function styles(text,m) {
    const root = parse(text,'styleSheet',m), formats = new Map(), parents=[], result=[];
    for (const fmt of children(first(root,'numFmts'),'numFmt')) {
      const id = indexOf(fmt.getAttribute('numFmtId')), code=fmt.getAttribute('formatCode');
      if (id<0 || code===null || (formats.has(id) && formats.get(id)!==code)) m.badXml();
      formats.set(id,code);
    }
    for (const xf of children(first(root,'cellStyleXfs'),'xf')) {
      parents.push(indexOf(xf.getAttribute('numFmtId') || '0'));
    }
    for (const xf of children(first(root,'cellXfs'),'xf')) {
      const parent = parents[indexOf(xf.getAttribute('xfId'))] ?? 0;
      const id = xf.hasAttribute('numFmtId') ? indexOf(xf.getAttribute('numFmtId')) : parent;
      result.push(numberStyle(id,formats.get(id)));
    }
    return result.length ? result : ['plain'];
  }

  function notesFor(info,m) {
    const counts = {}, examples = [];
    function notice(type, ref) {
      counts[type]=(counts[type]||0)+1;
      if (ref && examples.length<3) examples.push(ref);
    }
    function invalid(code,ref) {
      notice(code==='DATE' ? 'date' : code==='CACHE' ? 'missing' : 'bad',ref);
      return '⟦'+code+' '+ref+'⟧';
    }
    function finish() {
      const t=m.tr, n=counts, notes=[];
      const issues = [
        n.date && t('日期或时间 '+n.date+' 个',n.date+' date/time '+(n.date===1?'cell':'cells')),
        n.missing && t('缺少公式结果 '+n.missing+' 个',n.missing+' missing formula '+(n.missing===1?'result':'results')),
        n.bad && t('错误或不支持的值 '+n.bad+' 个',n.bad+' invalid '+(n.bad===1?'value':'values'))
      ].filter(Boolean);
      if (issues.length) {
        const hint = [
          n.date && t('若是编号，请核对并改存为文本。','Check any IDs and store them as text.'),
          n.missing && t('请先在可信源表重算，再粘贴为值。','Recalculate in the trusted source workbook, then paste values.'),
          n.bad && !n.long && t('请核对原单元格。','Check the source cells.')
        ].filter(Boolean).join(' ');
        notes.push(issues.join(t('，',', ')) + t('，已标记 ⟦…⟧，例如 ',' marked ⟦…⟧, e.g. ') +
          examples.join(', ') + t('。','. ') + hint);
      }
      if (n.cached) notes.push(t('读取了 '+n.cached+' 个已保存的公式结果，未重新计算，结果可能过期。',
        'Found '+n.cached+' saved formula '+(n.cached===1?'result':'results')+'. No recalculation. Check for stale values.'));
      if (n.long || n.percent) notes.push([
        n.long && t('16 位及以上的数值编码可能已舍入。请从源系统导出文本。','Numeric IDs with 16+ digits may already be rounded. Export them as text from the source.'),
        n.percent && t('百分比按底层小数读取。','Percentages use the underlying decimal values.')
      ].filter(Boolean).join(' '));
      const extra = [
        info.external && t('未访问外部链接。','External links were not accessed.'),
        info.ignored && t('已跳过图表页。','Chart sheets were skipped.'),
        n.hidden && t('包含隐藏行或列。','Hidden rows or columns are included.'),
        n.merged && t('合并区域只保留原单元格值。','Merged cells were not filled down.')
      ].filter(Boolean);
      if (extra.length) notes.push(extra.join(' '));
      return notes;
    }
    return {notice,invalid,finish};
  }

  const numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  function number(raw,style,ref,log) {
    if (raw.length>512 || !numeric.test(raw)) return log.invalid('NUMBER',ref);
    const value = Number(raw);
    const significand = raw.split(/[eE]/,1)[0].replace(/^[+-]/,'').replace('.','').replace(/^0+/,'');
    if (!Number.isFinite(value) || (value===0 && significand)) return log.invalid('NUMBER',ref);
    if (style?.sections) {
      const parts=style.sections;
      style=parts[value<0 ? 1 : value===0 ? 2 : 0] ?? parts[0];
    }
    if (style==='date') return log.invalid('DATE',ref);
    if (!style || style==='invalid') return log.invalid('STYLE',ref);
    const digits = /^\+?(\d+)(?:\.0+)?$/.exec(raw)?.[1];
    if (Math.abs(value)>=1e15) {
      log.notice('long');
      return log.invalid('PRECISION',ref);
    }
    if (style==='percent') log.notice('percent');
    if (typeof style==='object') {
      if (!digits && (!Number.isSafeInteger(value) || value<0)) return log.invalid('STYLE',ref);
      const id = (digits || String(value)).padStart(style.zeros,'0');
      let pos = 0;
      return style.pattern.replace(/\0/g,()=>{
        if (pos) return id[pos++];
        pos=id.length-style.zeros+1;
        return id.slice(0,pos);
      });
    }
    if (digits && /^0\d/.test(digits)) return digits;
    return value;
  }

  function cellValue(cell,ref,style,ctx,log) {
    const {m, strings} = ctx;
    const type = cell.getAttribute('t') || 'n';
    let formula=false, v=null, inline=null;
    for (const child of records(cell,m)) {
      switch (child.localName) {
        case 'f': if (formula) m.badXml(); formula=true; break;
        case 'v': if (v || child.childElementCount) m.badXml(); v=child; break;
        case 'is': if (inline) m.badXml(); inline=child; break;
        case 'extLst': break;
        default: m.badXml();
      }
    }
    const raw = v?.textContent ?? '';
    if (formula) {
      if (!v || !raw) return log.invalid('CACHE',ref);
      log.notice('cached');
    }
    if (type==='e') return log.invalid('ERROR',ref);
    if (type==='inlineStr') {
      if (v || formula) return log.invalid('TEXT',ref);
      return inline ? richText(inline,m) : '';
    }
    if (inline) return log.invalid('TEXT',ref);
    if (type==='str') return unescapeText(raw);
    if (type==='s') return strings[indexOf(raw.trim())] ?? log.invalid('STRING',ref);
    if (type!=='d' && type!=='b' && type!=='n') return log.invalid('TYPE',ref);
    if (!raw) return '';
    if (type==='d') return log.invalid('DATE',ref);
    if (type==='b') {
      if (/^(?:1|true)$/.test(raw)) return 'TRUE';
      if (/^(?:0|false)$/.test(raw)) return 'FALSE';
      return log.invalid('BOOL',ref);
    }
    return number(raw.trim(),style,ref,log);
  }


  function address(col,row) {
    let s='';
    for (;col;col=Math.floor((col-1)/26)) s=String.fromCharCode(65+(col-1)%26)+s;
    return s+row;
  }
  function coordinates(value,m) {
    const hit=/^([A-Z]{1,3})([1-9]\d{0,6})$/i.exec(value);
    if (!hit) m.badXml();
    let col=0;
    for (const c of hit[1].toUpperCase()) col=col*26+c.charCodeAt(0)-64;
    return [col,Number(hit[2])];
  }
  const hidden = el => /^(?:1|true)$/.test(el.getAttribute('hidden'));

  function worksheet(text,ctx) {
    const {m,formats,info} = ctx;
    const {root,windows} = table(text,false,m), log=notesFor(info,m);
    const columns=[], rows=[], seenRows=new Set();
    let last=0, total=0, chars=0, cells=0;
    if (first(root,'mergeCells')) log.notice('merged');
    for (const group of children(root,'cols')) {
      for (const col of children(group,'col')) {
        if (hidden(col)) log.notice('hidden');
        if (!col.hasAttribute('style')) continue;
        const start=indexOf(col.getAttribute('min')), end=indexOf(col.getAttribute('max'));
        if (start<=0 || end<start) m.badXml();
        const style = indexOf(col.getAttribute('style'));
        for (let i=start; i<=Math.min(end,LIMIT.cols); i++) columns[i]=style;
      }
    }
    // Do not trust dimension hints. Only real row and cell coordinates can
    // expand the result. Missing rows remain separate [] arrays.
    for (const data of windows) {
      for (const row of records(data,m)) {
        if (row.localName!=='row') m.badXml();
        if (hidden(row)) log.notice('hidden');
        let line=last+1;
        if (row.hasAttribute('r')) line=indexOf(row.getAttribute('r'));
        else {
          const firstRef=first(row,'c')?.getAttribute('r');
          if (firstRef) line=coordinates(firstRef,m)[1];
        }
        if (line<1 || seenRows.has(line)) m.badXml();
        if (line>LIMIT.rows) m.limit();
        seenRows.add(line);
        last=line;
        while (rows.length<line) rows.push([]);
        const result=rows[line-1], seenCols=new Set();
        const rowStyle = row.hasAttribute('s') ? indexOf(row.getAttribute('s')) : null;
        let col=0;
        for (const cell of records(row,m)) {
          if (cell.localName==='extLst') continue;
          if (cell.localName!=='c') m.badXml();
          if (++cells>600000) m.large();
          const loc = cell.getAttribute('r');
          if (loc!==null) {
            const [x,y] = coordinates(loc,m);
            if (y!==line) m.badXml();
            col=x;
          } else col++;
          if (col>LIMIT.cols) m.limit();
          if (seenCols.has(col)) m.badXml();
          seenCols.add(col);
          const style = cell.hasAttribute('s') ? indexOf(cell.getAttribute('s')) : rowStyle ?? columns[col] ?? 0;
          const value = cellValue(cell,loc || address(col,line),formats[style],ctx,log);
          if (value!=='' && ++total>LIMIT.cells) m.limit();
          if (typeof value==='string') {
            if (value.length>LIMIT.cellChars) m.fail('单元格超过 32,767 个字符。','A cell exceeds 32,767 characters.');
            chars+=value.length;
            if (chars>LIMIT.text) m.large();
          }
          while (result.length<col) result.push('');
          result[col-1]=value;
        }
      }
    }
    return {rows,notes:log.finish()};
  }

  async function open(arrayBuffer,lang='en') {
    const m=messages(lang), zip=archive(arrayBuffer,m);
    const info=await metadata(zip,m);
    const formats=info.styles ? styles(await zip.xml(info.styles),m) : ['plain'];
    const strings=info.strings ? sharedStrings(await zip.xml(info.strings),m) : [];
    const sheets=info.sheets.map(({name,hidden})=>({name,hidden}));
    async function read(index) {
      if (!Number.isInteger(index) || index<0 || index>=info.sheets.length)
        m.fail('请选择有效的工作表。','Select a valid worksheet.');
      const text=await zip.xml(info.sheets[index].path);
      return worksheet(text,{m,info,formats,strings});
    }
    return {sheets,read};
  }
  return {open};
})();
