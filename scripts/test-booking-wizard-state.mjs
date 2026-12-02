import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(process.env.PLAYWRIGHT_PACKAGE||new URL('../package.json',import.meta.url));const {chromium}=require('playwright-core');
const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||chromium.executablePath()});
const ctx=await b.newContext({viewport:{width:390,height:800},reducedMotion:'reduce'});
const base=process.env.SITE_URL||'http://127.0.0.1:8047';
await ctx.route('**/api/health',r=>r.fulfill({json:{enabled:false}}));
try{
 const p=await ctx.newPage();await p.goto(base+'/agendar.html?servico=cortee&profissional=damiao');await p.waitForSelector('.bk-direct');
 await p.waitForFunction(()=>document.querySelector('#bk-mode').textContent.includes('Modo de teste'));
 assert.equal(await p.locator('.bk-prof[aria-pressed=true] .bk-prof-name').textContent(),'Damião');
 assert.equal(await p.locator('.bk-service[data-id=cortee]').getAttribute('aria-pressed'),'true');
 let day=await p.locator('#bk-date').getAttribute('min');let d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);if(d.getUTCDay()===0)d.setUTCDate(d.getUTCDate()+1);day=d.toISOString().slice(0,10);
 await p.locator('#bk-date').fill(day);await p.locator('#bk-date').dispatchEvent('change');await p.locator('.bk-slot').last().click();
 await p.locator('#bk-name').fill('Cliente teste');await p.locator('#bk-phone').fill('81999999999');
 await p.locator('[data-book-step=0]').click();await p.locator('.bk-service[data-id=cortee]').click();assert.equal(await p.locator('.bk-slot[aria-pressed=true]').count(),1);
 await p.locator('[data-book-step=0]').click();
 await p.locator('#bk-search').fill('Barboterapia');await p.locator('.bk-service[data-id=barboterapia]').click();
 assert.equal(await p.locator('#bk-name').inputValue(),'Cliente teste');assert.equal(await p.locator('#bk-recap-prof').textContent(),'Damião');
 await p.locator('[data-book-step=0]').click();await p.locator('[data-filter="Assinantes"]').click();await p.locator('.bk-service').first().click();assert.equal(await p.locator('#bk-submit').isDisabled(),true);
 await p.locator('[data-filter="Destaques"]').click();await p.locator('.bk-service[data-id=cortee]').click();await p.locator('#bk-date').dispatchEvent('change');await p.locator('.bk-slot').first().click();
 const other=await ctx.newPage();await other.goto(base+'/agendar.html');await other.evaluate(async day=>{const m=await import('./js/booking-local.js');const slot=m.availableSlots('cortee',day,'damiao')[0];m.saveDemoBooking({serviceId:'cortee',professionalId:'damiao',slotAt:slot.slot_at,name:'Teste outra aba',phone:'5581999999999'})},day);
 await p.waitForFunction(()=>!document.querySelector('.bk-slot[aria-pressed=true]'));assert.equal(await p.locator('#bk-submit').isDisabled(),true);await other.close();
 await p.locator('.bk-slot').first().click();await p.locator('#bk-submit').click();assert.equal(await p.evaluate(()=>document.activeElement.id),'bk-consent');
 await p.locator('#bk-consent').check();await p.evaluate(()=>{Storage.prototype.setItem=function(){throw new DOMException('blocked','SecurityError')}});await p.locator('#bk-submit').click();
 assert.match(await p.locator('#bk-form-error').textContent(),/armazenamento/);assert.equal(await p.locator('#bk-name').inputValue(),'Cliente teste');
 for(const width of [320,1024,1440,390]){await p.setViewportSize({width,height:800});assert.equal(await p.locator('.bk-summary').count(),1);assert.equal(await p.locator('#bk-submit').count(),1);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)}
 console.log('PASS preseleção, troca de serviço, conflito entre abas, consentimento, armazenamento e resize');
 // Shared agenda: never allow provisional slots or submit before a fresh availability response.
 const real=await b.newContext({viewport:{width:1440,height:900}});
 await real.route('**/api/health',r=>r.fulfill({json:{enabled:true}}));
 let release;const gate=new Promise(resolve=>release=resolve);
 await real.route('**/api/blocked?*',async r=>{await gate;await r.fulfill({json:{busy:[]}})});
 const q=await real.newPage();await q.goto(base+'/agendar.html?servico=cortee&profissional=damiao');
 await q.waitForFunction(()=>document.querySelector('#bk-mode').textContent==='Agenda da barbearia');
 assert.equal(await q.locator('.bk-slot').count(),0);assert.equal(await q.locator('#bk-submit').isDisabled(),true);
 await q.locator('#bk-date').fill(day);await q.locator('#bk-date').dispatchEvent('change');await q.waitForSelector('#bk-step-3:visible');assert.equal(await q.locator('.bk-slot').count(),0);release();await q.locator('.bk-slot').first().waitFor();await q.locator('.bk-slot').first().click();
 assert.equal(await q.locator('#bk-submit').isEnabled(),true);
 assert.equal(await q.locator('#bk-submit .bk-submit-label').textContent(),'Solicitar agendamento');
 await real.close();
 console.log('PASS agenda compartilhada aguarda disponibilidade antes de liberar a seleção');

}finally{await b.close()}
