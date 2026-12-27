// Check the two public tools from disk with the browser offline.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const file = name => pathToFileURL(join(__dirname,'../docs',name)).href;
let browser;
test.before(async () => {
  browser=await chromium.launch({channel:process.env.CW_BROWSER||'chrome', headless:true});
});
test.after(async () => { await browser?.close() });

for (const lang of ['zh','en']) {
  test(lang+' packing differences show source rows, independent of search',async () => {
    const page=await browser.newPage({offline:true});
    const events=[];
    page.setDefaultTimeout(5000);
    page.on('pageerror',e=>events.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))events.push(r.url())});
    const checkLayout=async () => {
      for(const width of [320,390,768,1280]){
        await page.setViewportSize({width,height:890});
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      }
    };
    try{
      await page.goto(file('CartonWeave-'+lang+'.html'));
      await checkLayout();
      const act=action=>page.locator('[data-act="'+action+'"]:visible').first().click();
      await act('total');
      assert.match(await page.innerText('#qty-example'),/4/);
      await act('each');
      assert.match(await page.innerText('#qty-example'),/36/);
      await act('demo');
      await checkLayout();
      assert.equal(await page.locator('#table tbody tr').count(),4);
      await page.fill('#search','00104');
      assert.equal(await page.locator('#table tbody tr').count(),0);
      const [download]=await Promise.all([page.waitForEvent('download'), act('export-diffs')]);
      const data=readFileSync(await download.path());
      const [sheets,rows]=await page.evaluate(async bytes=>{
        const book=await CWReader.open(Uint8Array.from(bytes).buffer,'en');
        return [book.sheets.length,(await book.read(0)).rows];
      },Array.from(data));
      assert.equal(sheets,1);
      assert.equal(rows.length,5);
      assert.deepEqual(rows.slice(1).map(row=>Number(row[5])).sort((a,b)=>a-b),[-2,-2,2,2]);
      for(const row of rows.slice(1))assert.ok(row[7]&&row[8]);
      await act('balanced');
      assert.equal(await page.locator('[data-act="export-diffs"]').count(),0);
      assert.equal(await page.locator('.result-warning.good').count(),1);

      await page.goto(file('warehouse-returns-'+lang+'.html'));
      await checkLayout();
      const result=()=>page.innerText('#fee-result');
      assert.doesNotMatch(await result(),/\$/);
      await page.click('#fee-reset');
      assert.match(await result(),/\$8\.40/);
      await page.fill('#fee-billed','82');
      assert.match(await result(),/−\$0\.70/);
      await page.fill('#fee-log','82');
      assert.match(await result(),/\$0\.00/);
      await page.fill('#fee-rate','0.001');
      assert.equal(await page.getAttribute('#fee-rate','aria-invalid'),'true');
      await page.fill('#fee-rate','.29');
      await page.fill('#fee-billed','85');
      assert.match(await result(),/\$0\.87/);
      await page.fill('#fee-log','-1');
      assert.equal(await page.getAttribute('#fee-log','aria-invalid'),'true');
      await page.click('#fee-reset');
      for(const [id,raw] of [['fee-log','100000000'],['fee-billed','999999999999'],['fee-rate','100000.00'],['fee-rate','2.999']]){
        await page.fill('#'+id,raw);
        assert.equal(await page.inputValue('#'+id),raw);
        assert.equal(await page.getAttribute('#'+id,'aria-invalid'),'true');
        assert.doesNotMatch(await result(),/\$/);
        await page.click('#fee-reset');
      }
      await page.fill('#fee-log','0');
      await page.fill('#fee-billed','99999999');
      await page.fill('#fee-rate','99999.99');
      assert.match(await result(),/\$9999998900000\.01/);
      await page.click('#fee-clear');
      assert.doesNotMatch(await result(),/\$/);
      await page.click('#fee-reset');
      assert.match(await result(),/\$8\.40/);
      await page.click('[data-bill="2"]');
      assert.equal(await page.innerText('#fee-gap'),'$0.00');
      assert.match(await result(),/\$8\.40/);
      await page.click('[data-receive="1"]');
      assert.equal(await page.innerText('#hero-count'),'0');
      assert.deepEqual(events,[]);
    }finally{await page.close()}
  });
}
