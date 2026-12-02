import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
const require=createRequire(process.env.PLAYWRIGHT_PACKAGE||new URL('../package.json',import.meta.url));
const {chromium}=require('playwright-core');
const {AxeBuilder}=require('@axe-core/playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||chromium.executablePath()});
const output='docs/the-cut/qa/portfolio';
mkdirSync(output,{recursive:true});
try {
 for(const [width,height] of [[1920,1080],[1440,900],[1366,768],[768,1024],[390,844]]){
  const mobile=width<=768;
  const context=await browser.newContext({viewport:{width,height},hasTouch:mobile,reducedMotion:width===768?'reduce':'no-preference'});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())});
  await page.goto((process.env.SITE_URL||'http://127.0.0.1:8047')+'/#trabalhos');
  await page.waitForFunction(()=>!document.querySelector('#cut-intro'));
  const section=page.locator('#trabalhos'),prints=section.locator('figure a');
  assert.equal(await prints.count(),10);
  for(const link of await prints.all()){
   await link.scrollIntoViewIfNeeded();
   await link.locator('img').evaluate(img=>img.decode());
  }
  await section.evaluate(n=>n.scrollIntoView({block:'start',behavior:'instant'}));
  await page.waitForTimeout(450);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  await page.screenshot({path:output+'/'+width+'x'+height+'.jpg',quality:88});
  const link=prints.first();
  if(!mobile){
   await link.hover({position:{x:20,y:25}});
   assert.notEqual(await link.evaluate(n=>n.style.getPropertyValue('--turn')),'');
   await page.mouse.move(0,0);
   assert.equal(await link.evaluate(n=>n.style.getPropertyValue('--turn')),'');
  }
  const audit=await new AxeBuilder({page}).include('#trabalhos').analyze();
  assert.deepEqual(audit.violations.map(v=>v.id),[]);
  await link.focus();
  await page.keyboard.press('Enter');
  const dialog=page.locator('.proof-view[open]');
  await dialog.waitFor();
  await page.keyboard.press('ArrowLeft');
  assert.equal(await dialog.locator('[role=status]').innerText(),'No salão');
  await dialog.locator('[data-gallery-next]').click();
  assert.equal(await dialog.locator('[role=status]').innerText(),'Volume');
  const modalAudit=await new AxeBuilder({page}).include('.proof-view').analyze();
  assert.deepEqual(modalAudit.violations.map(v=>v.id),[]);
  if(width===1440)await page.screenshot({path:output+'/ampliacao.jpg',quality:88});
  if(mobile)await dialog.locator('.dialog-close').tap();
  else await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  assert.equal(await link.evaluate(n=>n===document.activeElement),true);
  assert.deepEqual(errors,[]);
  console.log('PASS',width,height);
  await context.close();
 }
} finally {await browser.close()}
