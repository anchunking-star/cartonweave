(() => {
 const by=id=>document.getElementById(id);
 const t=(cn,en)=>document.documentElement.lang==='en'?en:cn;
 const signed=x=>(x>0?'+':x<0?'−':'')+Math.abs(x);
 const dollars=cents=>(cents<0?'−':'')+'$'+(Math.abs(cents)/100).toFixed(2);
 const adjust=(el,value)=>el.classList.toggle('warn',!!value);
 // Counts and a flat unit rate only. Calculate in cents so the comparison is exact.
 const fields=['fee-log','fee-billed','fee-rate'].map(by);
 const result=by('fee-result');
 function calculate(){
   const values=fields.map(input=>input.value.trim());
   const [logged,billed,rate]=values;
   const missing=values.some(v=>!v);
   const errors=values.map((v,i)=>!!v&&!(i===2?/^(?:\d{1,5}(?:\.\d{1,2})?|\.\d{1,2})$/:/^\d{1,8}$/).test(v));
   fields.forEach((field,i)=>field.setAttribute('aria-invalid',String(errors[i])));
   adjust(result,errors.some(Boolean));
   if(errors[0]||errors[1]){
     result.textContent=t('件数请填 0 到 99999999 的整数，不加逗号。','Enter a whole number from 0 to 99999999 for each count, without commas.');
   }else if(errors[2]){
     result.textContent=t('每件单价请填 0 到 99999.99 美元，最多两位小数。','Enter a USD rate from 0 to 99999.99, with up to two decimal places.');
   }else if(missing){
     result.textContent=t('填好两处件数和每件单价，这里会显示差额。','Enter both counts and the rate to see the difference.');
   }else{
     const [whole,decimal='']=rate.split('.');
     const cents=Number(whole)*100+Number(decimal.padEnd(2,'0'));
     const delta=Number(billed)-Number(logged);
     const labels=delta>0?t('账单比记录多 '+delta+' 件',delta+' more billed'):delta<0?t('账单比记录少 '+(-delta)+' 件',(-delta)+' fewer billed'):t('件数相符','Counts match');
     const amount=dollars(delta*cents);
     result.textContent=t('作业单 '+dollars(logged*cents)+'，账单 '+dollars(billed*cents)+'。'+labels+'，账单减作业单为 '+amount+'。',
       'Work log '+dollars(logged*cents)+'. Bill '+dollars(billed*cents)+'. '+labels+'. Bill minus log is '+amount+'.');
     adjust(result,delta!==0);
   }
 }
 for(const field of fields)field.addEventListener('input',calculate);
 for(const action of ['clear','reset'])by('fee-'+action).addEventListener('click',()=>{
   fields.forEach(field=>field.value=action==='clear'?'':field.placeholder);
   calculate();fields[0].focus({preventScroll:true});
 });
 calculate();by('calculator').hidden=by('fee-link').hidden=false;
 function switcher(name,draw){
   const controls=Array.from(document.querySelectorAll('[data-'+name+']'));
   for(const button of controls)button.addEventListener('click',()=>{
     for(const node of controls)node.setAttribute('aria-pressed',String(button===node));
     draw(Number(button.dataset[name]));
   });
   draw(0);
 }
 switcher('receive',mode=>{
  const v=demo.verified,after=[v[0]+v[1],v[2],v[3],v[4]+v[5]];
  let diffs=0,total=0,sent=0;
  demo.lines.forEach((line,i)=>{
   const packed=line[2],entered=mode===1?after[i]:line[3];
   const row=by('receipts').tBodies[0].rows[i];
   row.cells[3].textContent=entered;
   const delta=entered-packed;
   row.cells[4].textContent=signed(delta);
   adjust(row.cells[4],delta);
   total+=entered;sent+=packed;diffs+=Number(delta!==0);
  });
  by('hero-total').textContent=total;
  by('in-total').textContent=total;
  by('in-diff').textContent=signed(total-sent);
  by('hero-count').textContent=diffs;
  by('receipt-result').textContent=diffs?
    t('4 处差异互相抵消。请核对每张移除单上的货号。','Four gaps cancel out. Check both items on each removal.'):
    t('复点后 4 组数量都对上了。换标费需要单独核对。','All four pairs now match. Check the label charges separately.');
  adjust(by('receipt-result'),diffs);
 });
 switcher('bill',mode=>{
  let total=0,diffs=0;
  demo.services.forEach((line,i)=>{
   const billed=demo.inputs[mode][i],gap=(billed-line[2])*line[1];
   const row=by('charges').tBodies[0].rows[i];
   row.cells[3].textContent=billed;
   row.cells[4].textContent=dollars(gap);
   adjust(row.cells[4],gap);
   total+=gap;diffs+=Number(gap!==0);
  });
  by('hero-bill').textContent=dollars(total);
  by('fee-gap').textContent=dollars(total);
  by('bill-result').textContent=diffs===0?
    t('这三项的计费数量与作业记录相符。','All three billed quantities match the work logs.'):
    total===0?t('总金额相同。清点差 15 件，上架差 8 件，两项仍需核对。','Same total, two gaps. Counting is 15 over and putaway is 8 under.'):
    t('换标计费比记录多 24 件。请核实这 8.40 美元的依据。','24 more labels billed than recorded. Check the $8.40 gap.');
  adjust(by('bill-result'),diffs);
 });
})();
