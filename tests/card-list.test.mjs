import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
const file=new URL('../docs/card-list-check/index.html',import.meta.url);
const code=(await fs.readFile(file,'utf8')).split('<script>')[1].split('const $=s=>')[0];
const {compare,sample,parseList,report}=vm.runInNewContext(code+';({compare,sample,parseList,report})');
test("Compare approval and production lists by edition and ID",()=>{
const examples=sample(),checked=compare(...examples);
assert.equal(checked.issues.length,3);assert.equal(checked.left.qty,24);assert.equal(checked.right.qty,24);assert.equal(report(checked).split('\n').length,5);
const array=s=>s.split('\n').slice(1);
assert.deepEqual(array(examples[0]).map(s=>s.split('\t')[3]).sort(),array(examples[1]).map(s=>s.split('\t')[3]).sort());
assert.equal(compare(...sample('ok')).issues.length,0);
assert.equal(compare(...sample('shift')).issues.length,4);
const base='EN\t002\tfront.pdf\tdeck.pdf\tr9\t4';
for (const [s,reason] of [['','empty'],['a\tb','columns'],[base+'\n'+base,'duplicate'],[base.replace('002',' 002'),'format'],[base.replace('002','=x()'),'formula'],[base.replace('002','@test'),'formula'],[base.replace('002','+3243'),'formula'],[base.replace('front','\u200bfront'),'format'],[base.replace('4','0'),'number'],[base.replace('4','1.25'),'number'],[base.replace('4','10000'),'number'],[base.replace('4','007'),'number'],[base.replace('4','15x'),'number']])assert.throws(()=>parseList(s,0),e=>e.reason===reason);
const data=Array.from({length:2000},(_,i)=>base.replace('002','L'+i));
assert.equal(compare(data.join('\r\n'),[...data].reverse().join('\n')).issues.length,0);
assert.throws(()=>parseList([...data,base].join('\n'),1),e=>e.reason==='size');
assert.equal(compare(base,base.replace('002','2')).issues.length,2);
assert.equal(compare(base,base.replace('r9','R9')).issues.length,1);
assert.equal(compare(base,base.replace('EN','FR')).issues.length,2);
assert.equal(compare(base,base.replace('4','3')).issues.length,1);
});
test("Recognise six Chinese column headings and retain source line numbers",()=>{
 const header='语言\t卡号\t正面文件名\t背面文件名\t版号\t张数';
 const row='法语\t003\t正面.pdf\t背面.pdf\tr3\t6';
 const out=compare(header+'\r\n'+row,row.replace('r3','r4'));
 assert.equal(out.issues.length,1);
 assert.equal(out.issues[0].ref.line,2);
 assert.equal(out.issues[0].got.line,1);
 for(const [value,field,reason] of [['正面.pdf',2,'format'],['背面.pdf',3,'formula']]){
   assert.throws(()=>parseList(header+'\n'+row.replace(value,field===2?'':'=bad'),1),
     err=>err.reason===reason&&err.which===1&&err.line===2&&err.extra===field);
 }
});
