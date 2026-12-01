/* The redesigned Sr. Navalha portfolio: scroll-linked exhibition + native full-screen gallery. */
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
const require=createRequire(process.env.PLAYWRIGHT_PACKAGE||new URL('../package.json',import.meta.url));
const {chromium}=require('playwright-core');
const {AxeBuilder}=require('@axe-core/playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||chromium.executablePath()});
const site=(process.env.SITE_URL||'http://127.0.0.1:8047').replace(/\/$/,'');
const dir='docs/the-cut/qa/gallery';mkdirSync(dir,{recursive:true});
const checks=[];
const check=(label,pass,detail)=>{checks.push({label,pass:!!pass,detail});console.log((pass?'PASS ':'FAIL ')+label+(pass?'':' '+JSON.stringify(detail)))};
async function run(width,reducedMotion='no-preference'){
 const context=await browser.newContext({viewport:{width,height:width<=700?844:900},reducedMotion});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 try{
  await page.goto(site+'/#trabalhos',{waitUntil:'domcontentloaded'});
  const section=page.locator('#trabalhos.exhibition');
  const cards=section.locator('.exhibition-track li');
  check(width+' horizontal exhibition contains all six original works',await cards.count()===6&&await section.locator('.exhibition-track img[src*="/the-cut/work/"]').count()===6);
  const seek=async fraction=>{
   await page.evaluate(f=>{
    const s=document.querySelector('#trabalhos'),stage=s.querySelector('.exhibition-stage'),track=s.querySelector('.exhibition-track'),view=s.querySelector('.exhibition-window');
    const distance=Math.max(0,track.scrollWidth-view.clientWidth);
    window.scrollTo({top:scrollY+s.getBoundingClientRect().top+(s.classList.contains('is-pinned')?distance*f:0),behavior:'instant'});
    if(!s.classList.contains('is-pinned'))view.scrollLeft=distance*f;
   },fraction);
   await page.waitForTimeout(180);
  };
  const state=()=>section.evaluate(s=>{
   const stage=s.querySelector('.exhibition-stage'),view=s.querySelector('.exhibition-window'),track=s.querySelector('.exhibition-track');
   return {pinned:s.classList.contains('is-pinned'),top:stage.getBoundingClientRect().top,offset:view.getBoundingClientRect().left-track.getBoundingClientRect().left+view.clientLeft,
    distance:track.scrollWidth-view.clientWidth,overflow:document.documentElement.scrollWidth-innerWidth};
  });
  await seek(0);const first=await state();
  await page.screenshot({path:dir+'/portfolio-'+width+'-'+reducedMotion+'-initial.png'});
  await seek(.5);const middle=await state();
  await page.screenshot({path:dir+'/portfolio-'+width+'-'+reducedMotion+'-middle.png'});
  await seek(1);const last=await state();
  check(width+' gallery progresses across all photographs',first.distance>0&&Math.abs(first.offset)<4&&middle.offset>0&&Math.abs(last.offset-last.distance)<8,last);
  check(width+' only vertical page scroll drives pinned gallery',reducedMotion==='reduce'?!middle.pinned:middle.pinned&&Math.abs(middle.top)<4,middle);
  check(width+' no page horizontal overflow',last.overflow<=2,last);
  await page.screenshot({path:dir+'/portfolio-'+width+'-'+reducedMotion+'-last.png'});
  await seek(.25);const reversed=await state();
  check(width+' reverse scroll works',reversed.offset<middle.offset,reversed);
  await seek(1);
  await cards.nth(5).locator('a').click();
  await page.waitForFunction(()=>document.querySelector('.gallery-controls [role="status"]')?.textContent.trim()==='06 / 06',null,{timeout:5000});
  check(width+' full-screen gallery opens at selected image',await page.locator('.gallery-dialog').evaluate(n=>n.open)&&await page.locator('.gallery-controls [role="status"]').innerText()==='06 / 06');
  check(width+' authentic barbershop logo + highlighted photo title',await page.locator('.gallery-room__seal img[src$="gallery-logo-vector.svg"]').count()===1&&await page.locator('.gallery-room__feature-title').textContent()==='Platinado');
  check(width+' official logo has no square frame',await page.locator('.gallery-room__seal').evaluate(node=>{
   const styles=getComputedStyle(node);
   const image=node.querySelector('img');
   return styles.backgroundColor==='rgba(0, 0, 0, 0)' &&
    parseFloat(styles.borderTopWidth)===0 && image?.naturalWidth>0;
  }));
  check(width+' barbershop tools ornaments are present',
   await page.locator('.gallery-room__etched-scissors img').count()===1 &&
   await page.locator('.gallery-room__header-engraving img').count()===1 &&
   await page.locator('.gallery-room__atelier-photograph img').count()===1);
  check(width+' all six modal thumbnails accessible',await page.locator('.gallery-room__thumb').count()===6);
  await page.screenshot({path:`${dir}/lightbox-${width}-${reducedMotion}.png`});
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(()=>document.querySelector('.gallery-room__layer.is-active')?.alt==='Corte e barba',null,{timeout:5000});
  check(width+' keyboard wraps after last photograph',await page.locator('.gallery-controls [role="status"]').innerText()==='01 / 06');
  await page.locator('.gallery-room__thumb').nth(2).click();
  await page.waitForFunction(()=>document.querySelector('.gallery-room__layer.is-active')?.alt==='Corte e textura',null,{timeout:5000});
  check(width+' clicking thumbnail updates photo and title',await page.locator('.gallery-room__feature-title').textContent()==='Corte e textura');
  if(width<=700){
   await page.locator('.gallery-room__photo').dispatchEvent('pointerdown',{pointerType:'touch',clientX:255,clientY:190});
   await page.locator('.gallery-room__photo').dispatchEvent('pointerup',{pointerType:'touch',clientX:90,clientY:199});
   await page.waitForFunction(()=>document.querySelector('.gallery-controls [role="status"]')?.textContent.trim()==='04 / 06',null,{timeout:5000});
   check(width+' finger swipe works',await page.locator('.gallery-room__feature-title').textContent()==='Barboterapia');
  }
  check(width+' modal photos also use contain',await page.locator('.gallery-room__layer.is-active').evaluate(n=>getComputedStyle(n).objectFit==='contain'));
  const g=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth-innerWidth,modal:document.querySelector('.gallery-dialog').scrollWidth-document.querySelector('.gallery-dialog').clientWidth}));
  check(width+' modal and page never overflow horizontally',g.scroll<=2&&g.modal<=2,g);
  if(reducedMotion==='reduce')check(width+' reduced motion disables modal transitions',await page.locator('.gallery-dialog').evaluate(n=>getComputedStyle(n).animationName==='none'));
  const audit=await new AxeBuilder({page}).include('.gallery-dialog').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  check(width+' gallery WCAG A/AA',audit.violations.length===0,audit.violations.map(x=>({id:x.id,target:x.nodes.map(n=>n.target)})));
  await page.locator('.gallery-room__close').click();
  await page.waitForFunction(()=>!document.querySelector('.gallery-dialog').open,null,{timeout:3000});
  check(width+' closes cleanly and restores focus',await page.locator('.exhibition-track a[data-open-gallery="5"]:focus').count()===1);
  check(width+' no uncaught JavaScript errors',errors.length===0,errors);
 }catch(e){check(width+' browser test completed',false,String(e.stack||e))}
 finally{await context.close()}
}
try{for(const width of [1440,768,390,320])await run(width);await run(390,'reduce')}
finally{await browser.close();writeFileSync(dir+'/results.json',JSON.stringify(checks,null,2))}
if(checks.some(x=>!x.pass))process.exitCode=1;
