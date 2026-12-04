import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
const require=createRequire(process.env.PLAYWRIGHT_PACKAGE||new URL('../package.json',import.meta.url));
const {chromium}=require('playwright-core');
const {AxeBuilder}=require('@axe-core/playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||chromium.executablePath()});
const base=process.env.SITE_URL||'http://127.0.0.1:8047',results=[];
const check=(name,pass,detail)=>{results.push({name,pass:!!pass,detail});console.log((pass?'PASS ':'FAIL ')+name)};
mkdirSync('docs/booking-v5',{recursive:true});
try{
 for(const width of [320,360,390,430,768,1024,1440]){
  const ctx=await browser.newContext({viewport:{width,height:800},reducedMotion:'reduce'});
  await ctx.route('**/api/health',r=>r.fulfill({json:{enabled:false}}));
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+'/agendar.html');await p.waitForSelector('.bk-direct');
  await p.waitForFunction(()=>document.querySelector('#bk-mode').textContent.includes('Modo de teste'));
  check(width+' logo oficial e texto removido',await p.locator('.bk-brand .bk-official-logo').count()===1&&await p.getByText('Escolha cada opção e avance automaticamente.',{exact:true}).count()===0);
  check(width+' serviço abre primeiro',await p.locator('#bk-step-0:visible').count()===1&&await p.locator('.bk-step:visible').count()===1&&await p.locator('#bk-submit').isHidden());
  check(width+' sem overflow',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.screenshot({path:'docs/booking-v5/direct-'+width+'.png',fullPage:true});
  check(width+' três serviços principais',await p.locator('#bk-services .bk-service').count()===3);
  await p.locator('.bk-service[data-id=cortee]').click();
  check(width+' serviço avança para equipe',await p.locator('#bk-step-1:visible').count()===1);
  check(width+' miniaturas dos cinco profissionais',await p.locator('.bk-prof-thumb img').count()===5);
  if(width<=760){
   check(width+' confirmação inicialmente escondida',await p.locator('#bk-confirm-pro').isHidden());
   await p.locator('[data-pro=damiao]').click();
   check(width+' toque não avança e botão mostra nome',await p.locator('#bk-step-1').isVisible()&&(await p.locator('#bk-confirm-pro-label').textContent())==='Cortar com Damião?');
  }else await p.locator('[data-pro=damiao]').hover();
  await p.waitForFunction(()=>document.querySelector('#bk-pro-preview')?.getAttribute('src')==='assets/images/the-cut/team/damiao.webp');
  check(width+' foto troca no hover',await p.locator('#bk-pro-preview').getAttribute('src')==='assets/images/the-cut/team/damiao.webp');
  if(width<=760)await p.locator('[data-pro=eduardo]').click();else await p.locator('[data-pro=eduardo]').hover();
  await p.waitForFunction(()=>document.querySelector('#bk-pro-preview')?.getAttribute('src')==='assets/images/the-cut/team/eduardo.webp');
  check(width+' retrato da equipe',await p.locator('#bk-pro-preview').getAttribute('src')==='assets/images/the-cut/team/eduardo.webp');
  await p.locator('#bk-pro-preview').evaluate(img=>img.decode());
  await p.screenshot({path:'docs/booking-v5/team-'+width+'.png',fullPage:true});
  await p.locator('[data-pro=any]').click();
  if(width<=760){check(width+' sem preferência aguarda confirmação',await p.locator('#bk-step-1').isVisible()&&await p.locator('#bk-confirm-pro').isVisible());await p.locator('#bk-confirm-pro').click();}else check(width+' desktop não tem confirmação extra',await p.locator('#bk-confirm-pro').isHidden());
  check(width+' profissional avança para data',await p.locator('#bk-step-2:visible').count()===1);
  check(width+' hoje tem destaque e data completa',await p.locator('.bk-day.is-today[aria-current=date]').count()===1&&(await p.locator('#bk-today-date').textContent()).length>8);
  const day=await p.locator('#bk-date').getAttribute('min');const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);if(d.getUTCDay()===0)d.setUTCDate(d.getUTCDate()+1);
  await p.locator('#bk-date').fill(d.toISOString().slice(0,10));await p.locator('#bk-date').dispatchEvent('change');
  await p.locator('.bk-slot').first().waitFor();check(width+' data avança para horários',await p.locator('#bk-step-3:visible').count()===1&&await p.locator('.bk-slot').count()>0);
  await p.locator('.bk-slot').first().click();
  check(width+' horário avança para dados',await p.locator('#bk-step-4:visible').count()===1&&await p.locator('#bk-submit').isEnabled());
  check(width+' botão dentro do formulário de contato',await p.locator('#bk-phone + #bk-submit').count()===1&&await p.locator('.bk-summary #bk-submit').count()===0);
  await p.locator('#bk-submit').click();check(width+' valida nome',await p.locator('#bk-name').getAttribute('aria-invalid')==='true');
  await p.locator('#bk-name').fill('Cliente teste');await p.locator('#bk-phone').fill('81999999999');
  await p.locator('#bk-consent').check();
  if(width===390||width===1440){const audit=await new AxeBuilder({page:p}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();check(width+' acessibilidade',audit.violations.length===0,audit.violations.map(v=>v.id));}
  await p.locator('#bk-submit').click();await p.waitForSelector('#bk-success:visible');
  check(width+' comprovante local sem promessa de reserva',await p.locator('#bk-confirm-name').textContent()==='Cliente teste'&&(await p.locator('#bk-confirm-state').textContent()).includes('nenhum horário real'));
  check(width+' registro local',await p.evaluate(()=>JSON.parse(localStorage.getItem('srnavalha:agendamentos-demo:v1')||'[]').length===1));
  check(width+' sem erros de JavaScript',errors.length===0,errors);await ctx.close();
 }
 for(const width of [320,390,1440]){
  const ctx=await browser.newContext({viewport:{width,height:800}});
  const p=await ctx.newPage();
  await p.goto(base+'/');
  await p.locator('#servicos').scrollIntoViewIfNeeded();
  await p.locator('.floating-booking').waitFor({state:'visible'});
  await p.locator('.floating-booking').click();
  await p.waitForURL('**/agendar.html');
  check(width+' CTA do site abre a página de agendamento',await p.locator('.bk-direct').count()===1);
  await ctx.close();
 }
}catch(e){check('execução',false,e.stack)}finally{writeFileSync('docs/booking-v5/results.json',JSON.stringify(results,null,2));await browser.close()}
if(results.some(r=>!r.pass))process.exitCode=1;
