(() => {
 const by=id=>document.getElementById(id);
 const t=(cn,en)=>document.documentElement.lang==='en'?en:cn;
 const signed=x=>(x>0?'+':x<0?'−':'')+Math.abs(x);
 const dollars=cents=>(cents<0?'−':'')+'$'+(Math.abs(cents)/100).toFixed(2);
 const adjust=(el,value)=>el.classList.toggle('warn',!!value);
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
