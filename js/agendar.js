import {current,subscription,serviceId,covered} from './perfis.js';
import {statusOf,STATUS_NAMES,dateLabel,readClub,planByService,money as clubMoney} from './club-local.js?v=2';
import catalogue from './data/services.js?v=20261224-catalog';
const services=catalogue.filter(service=>service.active!==false);
import professionals from './data/professionals.js';
import { availableSlots, saveDemoBooking, BOOKING_STORAGE_KEY } from './booking-local.js?v=club5';

const $ = selector => document.querySelector(selector);
const state = { service: null, professional: null, slot: null, filter: 'Todos', slots: [], busy: false, step:0, professionalChosen:false, dateChosen:false };
const featured = ['cortee', 'barba-simples', 'comb-cort-barb-simples'];
const servicePhotos={'barba-simples':'68eea85370f10.png','barboterapia':'68eea8a7cd8ee.png','comb-cort-barb-simples':'68eeb074b2ad5.png','corte-atipico':'6ace448d6d5a9.png','corte-infantil':'68eeafb152350.png','luzes':'68eeb0f543b19.png','platinado':'68eeb129440e1.png','selagem-g':'68eeb66e3ca34.png','selagem-p':'68eeb6ed1829e.png','sobrancelha':'68eeb16487fbe.png'};
const pictures={
 cortee:'portfolio/cachos','corte-exclusivo':'portfolio/volume-480','primeiro-corte':'portfolio/infantil-480',
 'acabamento-com-navalha':'portfolio/navalha-480','adicional-barba':'portfolio/contorno','comb-corte-barboterapia':'portfolio/vapor-480',
 'limpeza-de-pele':'portfolio/toalha-480','mascara-black':'portfolio/ritual',
 'barba-pigmentada':'tools/pincel','barba-camuflada':'products/oleo-para-barba',
 'camuflagem-capilar':'../v8/shampoo-escurecedor-dom-pelo-640',hidratacao:'../v8/leave-in-640','lavagem-capilar':'../v8/shampoo-4em1-640',
 'selagem-gg':'tools/secador','selagem-m':'tools/pente',alisamento:'../v8/pomada-queratina-640',cristalisacao:'tools/pomada','pigmentacao-capilar':'tools/pulverizador'
};
const drawings={
 'depilacao-naris':'M19 6Q17 19 12 23Q7 32 19 31Q23 37 28 31Q37 32 33 24 M16 28L19 29M26 29L29 28',
 'depilacao-orelha':'M11 17C10 0 37 2 33 19C32 24 25 25 25 31C24 39 13 38 14 30M16 16C16 8 29 9 28 17Q26 22 21 22L21 26',
 'sobrancelha-cera':'M4 17Q19 4 36 15Q21 11 8 21Z M8 26Q19 35 32 23 M14 30L12 33M22 30L23 34',
 'remocao-de-cravos':'M7 35L24 18M11 37L27 21M24 18C15 12 33 0 36 7C40 13 31 23 27 21M8 7V17M3 12H13'
};
function serviceImage(service){
 const id=service.id;
 if(pictures[id])return 'assets/images/the-cut/'+pictures[id]+'.webp';
 if(drawings[id])return 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 42 42"><path stroke="#533d29" fill="none" stroke-width="2" stroke-linecap="round" d="'+drawings[id]+'"/></svg>');
 return servicePhotos[id]?'https://s3-sa-east-1.amazonaws.com/img-appbarber-appbeleza/srnavala-pqjj/'+servicePhotos[id]:null
}
const qs = new URLSearchParams(location.search);
const tz = 'America/Recife';
let sharedMode=false;
let connectionKnown=false;
let agendaLoading=false;
let slotCheckToken=0;
let requestInFlight=false;
const connectionReady=fetch('/api/health',{cache:'no-store',signal:AbortSignal.timeout?.(8000)}).then(async r=>{
 if(!r.ok)return false;
 const data=await r.json();
 return data.enabled===true;
}).catch(()=>false).then(enabled=>{
 sharedMode=enabled;
 connectionKnown=true;
 syncMember();
 $('#bk-mode').textContent=enabled?'Agenda da barbearia':'Modo de teste · Nenhuma reserva real será criada.';
 $('.bk-ticket-footnote').textContent=enabled?'A equipe entrará em contato para confirmar seu atendimento.':'Simulação neste navegador. Use dados fictícios. Nenhum horário real será reservado.';
 $('.bk-consent span').textContent=enabled?'Autorizo o uso dos meus dados para contato sobre este agendamento.':'Entendo que este é um teste local, sem reserva real ou mensagens da barbearia.';
 $('.bk-form-local-note').textContent=enabled?'Seus dados serão utilizados somente para organizar este atendimento.':'Use dados fictícios. Os dados ficam somente neste navegador.';
 refreshSlots();
 return enabled;
});
const panels=[...document.querySelectorAll('.bk-step')];
const progress=[...document.querySelectorAll('[data-book-step]')];
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
let transition;
const mobileBooking=matchMedia('(max-width: 760px)');
let draftProfessional;
function maxStep(){
 if(!state.service||state.service.category==='Assinantes')return 0;
 if(!state.professionalChosen||(state.step===1&&draftProfessional!==undefined&&draftProfessional!==state.professional))return 1;
 if(!state.dateChosen||!validSelectedDay())return 2;
 return state.slot?4:3;
}
function validSelectedDay(){
 const field=$('#bk-date'),day=field.value;
 return Boolean(day&&day>=dateAtRecife()&&day<=addDays(dateAtRecife(),30)&&new Date(day+'T12:00:00Z').getUTCDay()!==0&&(!planBooking()||covered(memberPlan,state.service.id,day)));
}
function syncProgress(){
 const max=maxStep();
 progress.forEach((button,i)=>{
  button.disabled=requestInFlight||i>max;
  button.classList.toggle('is-complete',i<state.step);
  if(i===state.step)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');
 });
 $('#bk-back').hidden=state.step===0;
 $('#bk-back').disabled=requestInFlight;
 $('#bk-submit').hidden=state.step!==4;
}
function showStep(index,{focus=true}={}){
 if(requestInFlight||index<0||index>maxStep())return;
 transition?.cancel();
 state.step=index;
 if(index===1){draftProfessional=state.professional;syncProfessionalChoice();}
 if(index===2)renderDays();
 panels.forEach((panel,i)=>panel.hidden=i!==index);
 $('#bk-inline-error').textContent='';
 syncProgress();
 if(index===1)previewProfessional(draftProfessional);
 const panel=panels[index],heading=panel.querySelector('h3');
 if(focus){
  heading.tabIndex=-1;heading.focus({preventScroll:true});
  if(mobileBooking.matches||panel.getBoundingClientRect().top<0||panel.getBoundingClientRect().top>innerHeight*.45)$('#escolhas').scrollIntoView({block:'start',behavior:reduceMotion.matches?'instant':'smooth'});
  if(!reduceMotion.matches&&panel.animate){transition=panel.animate([{opacity:.35,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:210,easing:'ease-out'});transition.finished.catch(()=>{});}
 }
 updateSummary();
}
// Match the home team's left-to-right portrait choreography.
const portraitCache=new Map();
let portraitSerial=0,requestedPortrait;
function portraitSource(pro){return 'assets/images/the-cut/team/'+pro.id+'.webp'}
function preloadPortrait(pro){
 if(!portraitCache.has(pro.id)){const image=new Image();image.src=portraitSource(pro);portraitCache.set(pro.id,image);}
 return portraitCache.get(pro.id);
}
function settlePortraits(){
 const stage=$('.bk-portrait-stage');
 if(!stage)return;
 stage.querySelectorAll('img').forEach(img=>{
  img.getAnimations().forEach(animation=>animation.cancel());
  if(img.classList.contains('is-departing'))img.remove();
 });
}
reduceMotion.addEventListener('change',()=>{if(reduceMotion.matches)settlePortraits()});
async function previewProfessional(pro){
 const stage=$('.bk-portrait-stage'),figure=stage.closest('figure'),caption=$('#bk-pro-preview-name');
 const id=pro?.id||'any';
 if(requestedPortrait===id)return;
 requestedPortrait=id;
 const token=++portraitSerial;
 if(!pro){
  settlePortraits();figure.classList.add('is-any');
  caption.textContent='Primeiro profissional disponível';return;
 }
 const prepared=preloadPortrait(pro);
 try{await prepared.decode()}catch{
  if(!prepared.complete||!prepared.naturalWidth){if(token===portraitSerial)requestedPortrait=undefined;return;}
 }
 if(token!==portraitSerial)return;
 const wasAny=figure.classList.contains('is-any');
 figure.classList.remove('is-any');caption.textContent=pro.name;
 const existing=stage.querySelector('img.is-current');
 if(existing?.getAttribute('src')===portraitSource(pro))return;
 const startTransform=existing?getComputedStyle(existing).transform:'none';
 const startOpacity=existing?getComputedStyle(existing).opacity:'1';
 const departing=[...stage.querySelectorAll('img.is-departing')];
 departing.slice(0,Math.max(0,departing.length-1)).forEach(img=>{img.getAnimations().forEach(a=>a.cancel());img.remove()});
 if(existing){existing.getAnimations().forEach(a=>a.cancel());existing.removeAttribute('id');existing.removeAttribute('alt');existing.setAttribute('aria-hidden','true');existing.classList.replace('is-current','is-departing');}
 const next=document.createElement('img');
 next.id='bk-pro-preview';next.className='is-current';next.src=portraitSource(pro);next.alt=pro.name+', profissional da Sr. Navalha';next.width=pro.id==='damiao'?725:800;next.height=next.width;
 stage.append(next);
 if(!reduceMotion.matches&&typeof next.animate==='function'&&!$('#bk-step-1').hidden){
  // Mobile portraits travel behind the transparent list, just like on the homepage.
  const distance=mobileBooking.matches?Math.ceil(stage.closest('.bk-team-choice').clientWidth+80):Math.max(100,Math.ceil(stage.clientWidth*1.2));
  const config={duration:1650,easing:'cubic-bezier(.4,.03,.19,1)',fill:'both'};
  if(existing&&!wasAny){
   const exit=existing.animate([{offset:0,opacity:Number(startOpacity),transform:startTransform},{offset:.76,opacity:1,transform:'translate3d('+distance*.82+'px,0,0)'},{offset:1,opacity:0,transform:'translate3d('+distance+'px,0,0)'}],config);
   exit.finished.catch(()=>{}).finally(()=>{exit.cancel();existing.remove()});
  }else existing?.remove();
  const enter=next.animate([{offset:0,opacity:0,transform:'translate3d('+(-distance)+'px,0,0)'},{offset:.24,opacity:1,transform:'translate3d('+(-distance*.72)+'px,0,0)'},{offset:.88,opacity:1,transform:'translate3d(5px,0,0)'},{offset:1,opacity:1,transform:'translate3d(0,0,0)'}],{...config,duration:1760});
  enter.finished.catch(()=>{}).finally(()=>enter.cancel());
 }else existing?.remove();
}
function dateAtRecife(value = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(value);
  const find = type => parts.find(part => part.type === type)?.value;
  return find('year') + '-' + find('month') + '-' + find('day');
}
function addDays(day, count) {
  const date = new Date(day + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}
function readableDate(value) {
  if (!value) return 'A escolher';
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long' }).format(new Date(value + 'T12:00:00Z'));
}
function showStatus(message, type = 'neutral') {
  $('#bk-status').textContent = message;
  $('#bk-status').dataset.type = type;
}
const fold = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
function normalizedPhone(value) {
  const digits = value.replace(/\D/g, '');
  if (/^\d{10,11}$/.test(digits)) return '55' + digits;
  if (/^55\d{10,11}$/.test(digits)) return digits;
  return null;
}
function invalidateRequest() { updateSummary(); }
let profile,memberPlan,clubBooking=false,alternateContact=false;
function savedContact(){
 const validPhone=profile?.phone&&normalizedPhone(profile.phone);
 return {name:profile?.name||'',phone:validPhone?profile.phone:'(81) 90000-0000',demoPhone:!validPhone}
}
function setMemberContact(alternate=false){
 if(!clubBooking||!profile)return;
 alternateContact=alternate;
 const saved=savedContact();
 $('#bk-saved-contact').hidden=alternate;
 $('#bk-contact-fields').hidden=!alternate;
 $('#bk-alternate-contact').hidden=false;
 $('#bk-alternate-contact').setAttribute('aria-expanded',String(alternate));
 $('#bk-alternate-contact').textContent=alternate?'Usar os dados da minha conta':'Usar outro nome e telefone';
 $('#bk-saved-name').textContent=saved.name;
 $('#bk-saved-phone').textContent=saved.phone;
 $('#bk-demo-phone').hidden=!saved.demoPhone;
 $('#bk-name').value=alternate?'':saved.name;
 $('#bk-phone').value=alternate?'':saved.phone;
 $('.bk-consent').hidden=true;
 $('#bk-consent').checked=true;
 $('.bk-form-local-note').hidden=true;
 $('#bk-member-consent').hidden=false;
 $('#bk-contact-title').textContent='Finalizar agendamento';
 $('[data-book-step="4"]').textContent='Finalizar';
 $('#bk-contact-heading p').textContent=alternate?'Informe os dados deste atendimento.':'Confira os dados da sua conta e confirme o horário.';
 $('#bk-name').removeAttribute('aria-invalid');$('#bk-phone').removeAttribute('aria-invalid');$('#bk-form-error').textContent='';
}

function syncMember(){
 if(!connectionKnown||sharedMode)return;
 try{
 profile=current();memberPlan=subscription(profile);
 clubBooking=Boolean(memberPlan&&statusOf(memberPlan)==='active');
 document.body.classList.toggle('booking-club',clubBooking);
 const club=$('#club-hero');club.hidden=!clubBooking;
 if(clubBooking){$('#club-service-hint').hidden=false;$('.bk-ticket-top span:first-child').textContent='CLUBE SR. NAVALHA';$('#bk-summary-title').textContent='Seu horário de membro';$('#club-greeting').textContent='Olá, '+profile.name.split(' ')[0]+'.';$('#club-plan-name').textContent=memberPlan.plan.name;$('#club-validity').textContent='Segunda a sexta · Até '+dateLabel(memberPlan.validUntil);}
 renderFilters();renderServices();renderDays();
 if(!profile)return;
 const name=$('.member-entry-copy strong'),desc=$('.member-entry-copy p');
 name.textContent='Olá, '+profile.name.split(' ')[0]+'.';
 $('.member-entry-primary').textContent='Minha conta →';
 desc.textContent=memberPlan?memberPlan.plan.name+' · '+STATUS_NAMES[statusOf(memberPlan)]:'Conheça os planos ou agende um serviço avulso.';
 if(memberPlan&&statusOf(memberPlan)==='active'){
 const btn=$('.member-entry-secondary');
 btn.href='agendar.html#escolhas';btn.textContent='Usar meu plano →'
 }
 if(clubBooking)setMemberContact(false);
 else{if(!$('#bk-name').value)$('#bk-name').value=profile.name;
 if(!$('#bk-phone').value)$('#bk-phone').value=profile.phone||'(81) 90000-0000';}
 }catch{profile=null;memberPlan=null}
}
function isPlanService(id){return clubBooking&&id===serviceId(memberPlan)}
function planBooking(){return isPlanService(state.service?.id)&&qs.get('modo')!=='avulso'}
function included(){return state.dateChosen&&covered(memberPlan,state.service?.id,$('#bk-date').value)}
function updateSummary() {
  $('#bk-recap-service').textContent = state.service?.name || 'A escolher';
  $('#bk-recap-price').textContent = state.service
    ? (state.service.fromPrice ? 'A partir de ' : '') + state.service.price + ' · ' + state.service.duration
    : 'Conforme o catálogo';
  $('#bk-recap-prof').textContent = state.slot?.professional_name || state.professional?.name || (state.professionalChosen?'Sem preferência':'A escolher');
  $('#bk-recap-date').textContent = state.slot
    ? readableDate($('#bk-date').value) + ' às ' + formatHour(state.slot.slot_at)
    : state.dateChosen?readableDate($('#bk-date').value) + ' · horário a escolher':'A escolher';

  $('.bk-summary').classList.toggle('has-service',Boolean(state.service));
  $('#bk-mobile-recap').textContent=state.service?state.service.name+' · '+(state.service.fromPrice?'A partir de ':'')+state.service.price:'A escolher';
  const note=$('#club-coverage');
  note.hidden=!memberPlan||!state.service||!$('#bk-success').hidden;
  if(!note.hidden){
   const match=statusOf(memberPlan)==='active'&&serviceId(memberPlan)===state.service.id;
   const free=included();
   note.classList.toggle('avulso',!free&&(!match||state.dateChosen));
   note.textContent=free?'Incluído na assinatura · R$ 0,00 neste atendimento':match&&!state.dateChosen?'Plano válido de segunda a sexta, antes de '+dateLabel(memberPlan.validUntil)+'.':'Atendimento avulso · '+(state.service.fromPrice?'A partir de ':'')+state.service.price+' · Seu plano não cobre esta escolha.';
   if(planBooking()&&match&&!state.dateChosen){$('#bk-recap-price').textContent='Incluído no plano em dias úteis';$('#bk-mobile-recap').textContent=state.service.name+' · Incluído no plano'}
   if(free){$('#bk-recap-price').textContent='Incluído no plano · R$ 0,00';$('#bk-mobile-recap').textContent=state.service.name+' · Incluído no plano'}
  }
  const canBook = Boolean(state.step===4 && connectionKnown && !agendaLoading && state.service && state.slot && !requestInFlight);
  $('#bk-date').disabled=requestInFlight;
  const submit = $('#bk-submit');
  submit.disabled = !canBook;
  syncProgress();
  submit.querySelector('.bk-submit-label').textContent = requestInFlight ? 'Enviando…' : sharedMode ? 'Solicitar agendamento' : clubBooking?'Finalizar agendamento':'Salvar teste local';
}
function formatHour(iso) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
}
function setSelectionFeedback() {
  if (!state.service) showStatus('Escolha um serviço para começar.', 'neutral');
  else if (state.service.category === 'Assinantes') showStatus('Planos de assinatura não podem ser agendados por aqui.', 'warning');
  else if (!state.professionalChosen) showStatus('Escolha seu profissional.','neutral');
  else if (!state.dateChosen) showStatus('Escolha a data do atendimento.','neutral');
  else if (agendaLoading) showStatus('Consultando a disponibilidade…','neutral');
  else if (!state.slot) showStatus(sharedMode?'Escolha o horário desejado.':'Escolha um horário de demonstração.', 'neutral');
  else showStatus(sharedMode?'Preencha os dados para enviar a solicitação à barbearia.':clubBooking?'Horário escolhido. Confira os dados e finalize a simulação.':'Horário de teste escolhido. Preencha os dados para salvar apenas neste navegador.', 'good');
  updateSummary();
}
function renderFilters() {
  const container = $('#bk-filters');
  const categories = ['Todos',...(clubBooking?['Meu plano','Avulsos']:[]),'Barba','Corte','Tratamentos','Cuidados','Combos','Acabamentos'].filter(category=>['Todos','Meu plano','Avulsos'].includes(category)||services.some(service=>service.category===category));
  container.replaceChildren(...categories.map(category => {
    const button = document.createElement('button');
    button.type = 'button';button.textContent = category;
    button.dataset.filter = category;
    button.setAttribute('aria-pressed', String(category === state.filter));
    button.addEventListener('click', () => {
      state.filter = category;
      container.querySelectorAll('button').forEach(item=>item.setAttribute('aria-pressed',String(item.dataset.filter === category)));
      renderServices();
    });
    return button;
  }));
}
function serviceButton(service,main=false){
  const pressed = state.service?.id === service.id;
  const isPlan=service.category==='Assinantes';
  const originalPlan=isPlan?planByService(service.id):null;
  let plan=originalPlan;
  if(originalPlan)try{plan=readClub().plans.find(p=>p.id===originalPlan.id)||originalPlan}catch{}
  const button = document.createElement(isPlan?'a':'button');
  if(isPlan){button.href='planos.html'+(plan?'?plano='+encodeURIComponent(plan.id):'');button.setAttribute('aria-label',service.name+' — consultar plano mensal');}
  else button.type='button';
  button.className='bk-service'+(main?' bk-service-featured':'')+(pressed?' is-selected':'')+(isPlanService(service.id)?' club-included-service':'');
  button.dataset.id=service.id;if(!isPlan)button.setAttribute('aria-pressed',String(pressed));
  const info=document.createElement('span');info.className='bk-service-info';
  const imageUrl=serviceImage(service);if(imageUrl){const thumb=document.createElement('img');thumb.className='bk-service-thumb'+(drawings[service.id]||pictures[service.id]?.startsWith('tools/')?' illustration':'');thumb.src=imageUrl;thumb.alt='';thumb.loading='lazy';thumb.decoding='async';thumb.onerror=()=>thumb.remove();info.append(thumb);}
  const text=document.createElement('span');text.className='bk-service-copy';
  const strong=document.createElement('strong');strong.textContent=service.name;
  const small=document.createElement('small');small.textContent=isPlan?'Uso ilimitado · Segunda a sexta':service.duration+(isPlanService(service.id)?' · Seg–sex':clubBooking?' · Avulso':'');
  text.append(strong,small);info.append(text);
  const price=document.createElement('span');price.className='bk-service-meta';
  if(service.fromPrice){const from=document.createElement('small');from.textContent='A partir de';price.append(from);}
  const value=document.createElement('strong');value.textContent=isPlanService(service.id)?'Incluído':plan?clubMoney(plan.price)+'/mês':service.price;price.append(value);
  const check=document.createElement('span');check.className='bk-service-check';check.setAttribute('aria-hidden','true');
  check.textContent=pressed?'✓':service.category==='Assinantes'?'↗':'›';
  button.append(info,price,check);
  if(isPlan)return button;
  button.addEventListener('click',()=>{
    if(requestInFlight)return;
    const changed=state.service?.id!==service.id;
    state.service=service;if(changed){state.slot=null;state.dateChosen=false;}
    document.querySelectorAll('.bk-services button.bk-service').forEach(item=>{
      const active=item.dataset.id===service.id;
      item.classList.toggle('is-selected',active);item.setAttribute('aria-pressed',String(active));
      if(item.querySelector('.bk-service-check').textContent!=='↗')item.querySelector('.bk-service-check').textContent=active?'✓':'›';
    });
    refreshSlots();$('#bk-step-error').textContent='';
    showStep(state.professionalChosen?2:1);
  });
  return button;
}
function renderServices() {
  const query=fold($('#bk-search').value.trim());
  const defaultList=state.filter==='Todos'&&!query;
  const homeIds=clubBooking?[serviceId(memberPlan)]:featured;
  $('#bk-featured-title').textContent=clubBooking?'Seu benefício':'Principais';
  $('#bk-featured-group').hidden=!defaultList;
  $('#bk-featured').replaceChildren(...homeIds.map(id=>services.find(service=>service.id===id)).filter(Boolean).map(service=>serviceButton(service,true)));
  const selected=services.filter(service=>
    service.category!=='Assinantes'&&
    (!defaultList||!homeIds.includes(service.id))&&
    (state.filter==='Todos'||state.filter==='Meu plano'&&isPlanService(service.id)||state.filter==='Avulsos'&&!isPlanService(service.id)||service.category===state.filter)&&
    (!query||fold(service.name+' '+service.category+' '+service.description).includes(query))
  );
  $('#bk-other-title').textContent=defaultList?(clubBooking?'Serviços avulsos':'Outros serviços'):query?'Resultados da busca':state.filter;
  $('#bk-service-count').textContent=selected.length+' '+(selected.length===1?'serviço':'serviços');
  const container=$('#bk-services'),fragment=document.createDocumentFragment();
  const categories=['Barba','Corte','Tratamentos','Cuidados','Combos','Acabamentos'];
  for(const category of categories){
    const group=selected.filter(service=>service.category===category).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
    if(!group.length)continue;
    const section=document.createElement('section');section.className='bk-service-group';
    if(state.filter==='Todos'){const label=document.createElement('h5');label.textContent=category;section.append(label);}
    group.forEach(service=>section.append(serviceButton(service)));
    fragment.append(section);
  }
  container.replaceChildren(fragment);$('#bk-empty').hidden=Boolean(selected.length);
}
function syncProfessionalChoice(){
 const selected=draftProfessional;
 const button=$('#bk-confirm-pro');
 document.querySelectorAll('#bk-professionals .bk-prof').forEach(item=>item.setAttribute('aria-pressed',String(selected!==undefined&&item.dataset.pro===(selected?.id||'any'))));
 button.hidden=draftProfessional===undefined;
 button.disabled=requestInFlight;
 if(draftProfessional!==undefined)$('#bk-confirm-pro-label').textContent=draftProfessional?'Continuar com '+draftProfessional.name:'Continuar sem preferência';
}
function commitProfessional(pro){
 if(requestInFlight)return;
 if(state.professional?.id!==pro?.id)state.slot=null;
 state.professional=pro;state.professionalChosen=true;
 draftProfessional=pro;
 syncProfessionalChoice();
 refreshSlots();showStep(2);
}
$('#bk-confirm-pro').addEventListener('click',()=>{
 if(state.step===1&&draftProfessional!==undefined)commitProfessional(draftProfessional);
});
mobileBooking.addEventListener('change',()=>{
 if(state.step===1){
  if(draftProfessional===undefined)draftProfessional=state.professional;
  syncProfessionalChoice();syncProgress();
  previewProfessional(draftProfessional);
 }
});
// Horizontal gestures on the portrait also browse the team; vertical scrolling stays native.
let portraitGesture;
const portraitFigure=$('.bk-team-portrait');
portraitFigure.addEventListener('pointerdown',event=>{
 if(!mobileBooking.matches||event.pointerType==='mouse'||event.isPrimary===false)return;
 portraitGesture={x:event.clientX,y:event.clientY,id:event.pointerId};
 portraitFigure.setPointerCapture?.(event.pointerId);
});
portraitFigure.addEventListener('pointercancel',()=>{portraitGesture=undefined});
portraitFigure.addEventListener('pointerup',event=>{
 if(!portraitGesture||event.pointerId!==portraitGesture.id)return;
 const dx=event.clientX-portraitGesture.x,dy=event.clientY-portraitGesture.y;
 portraitGesture=undefined;
 if(!mobileBooking.matches||requestInFlight||state.step!==1||Math.abs(dx)<40||Math.abs(dx)<Math.abs(dy)*1.5)return;
 const options=[...document.querySelectorAll('#bk-professionals .bk-prof:not(.bk-prof-any)')];
 const id=draftProfessional?.id||requestedPortrait;
 const current=Math.max(0,options.findIndex(button=>button.dataset.pro===id));
 options[(current+(dx<0?1:-1)+options.length)%options.length]?.click();
});
function renderProfessionals(){
 const container=$('#bk-professionals'),fragment=document.createDocumentFragment();
 const ordered=[...professionals].sort((a,b)=>(a.id==='eduardo'?-1:b.id==='eduardo'?1:a.name.localeCompare(b.name,'pt-BR')));
 for(const pro of [...ordered,null]){
  const button=document.createElement('button');
  button.type='button';button.className='bk-prof'+(!pro?' bk-prof-any':'');
  button.dataset.pro=pro?.id||'any';
  button.setAttribute('aria-pressed',String((state.professional?.id||'any')===(pro?.id||'any')));
  const thumb=document.createElement('span');thumb.className='bk-prof-thumb';thumb.setAttribute('aria-hidden','true');
  if(pro){const image=document.createElement('img');image.src=pro.image;image.alt='';image.width=48;image.height=48;image.decoding='async';thumb.append(image);preloadPortrait(pro);}
  else{thumb.textContent='✳';}
  const name=document.createElement('span');name.className='bk-prof-name';name.textContent=pro?.name||'Sem preferência';
  const arrow=document.createElement('span');arrow.className='bk-prof-arrow';arrow.setAttribute('aria-hidden','true');arrow.textContent='↗';
  button.append(thumb,name,arrow);
  button.addEventListener('pointerenter',event=>{if(!mobileBooking.matches&&event.pointerType!=='touch')previewProfessional(pro)});
  button.addEventListener('focus',()=>{if(!mobileBooking.matches)previewProfessional(pro)});
  button.addEventListener('click',()=>{
   if(requestInFlight)return;
   if(mobileBooking.matches){
    draftProfessional=pro;void previewProfessional(pro);
    syncProfessionalChoice();syncProgress();
    return;
   }
   commitProfessional(pro);
  });
  fragment.append(button);
 }
 container.replaceChildren(fragment);
 // Keep the last preview in view until another name is hovered or focused.
 container.onpointerleave=null;
 previewProfessional(state.professional);
}
function renderDays() {
  const wrapper = $('#bk-days');
  $('#bk-date-help').textContent=planBooking()?'Incluído de segunda a sexta durante a vigência.':'Atendimento de segunda a sábado.';
  const outside=$('#club-regular-date');outside.hidden=!planBooking();if(planBooking())outside.href='agendar.html?modo=avulso&servico='+encodeURIComponent(state.service.id)+(state.professional?'&profissional='+encodeURIComponent(state.professional.id):'');
  const today = dateAtRecife();
  $('#bk-today-date').textContent=new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(today+'T12:00:00Z')).replace('-feira','');
  const chosen = $('#bk-date').value;
  const focusedDay = wrapper.contains(document.activeElement) ? document.activeElement.dataset.day : null;
  wrapper.replaceChildren(...Array.from({ length: 7 }, (_, index) => {
    const date = addDays(today, index);
    const button = document.createElement('button');
    const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' }).format(new Date(date + 'T12:00:00Z')).replace('.', '');
    button.type = 'button';
    button.className = 'bk-day'+(index===0?' is-today':'');
    if(index===0)button.setAttribute('aria-current','date');
    button.dataset.day = date;
    button.setAttribute('aria-pressed', String(date === chosen));
    button.setAttribute('aria-label', (index===0?'Hoje, ':'')+readableDate(date));
     button.disabled=new Date(date+'T12:00:00Z').getUTCDay()===0||(planBooking()&&!covered(memberPlan,state.service.id,date));
    const heading = document.createElement('span');
    heading.textContent = index === 0 ? 'HOJE' : weekday.toUpperCase();
    const number = document.createElement('strong');
    number.textContent = date.slice(-2);
    button.append(heading, number);
    button.addEventListener('click', () => {
      if (requestInFlight) return;
      $('#bk-date').value = date;
      state.dateChosen=true;
      renderDays();
      refreshSlots();
      showStep(3);
    });
    return button;
  }));
  if(focusedDay) wrapper.querySelector(`[data-day="${focusedDay}"]`)?.focus({preventScroll:true});
}
function renderSlots() {
  const wrapper = $('#bk-slots');
  const fragment = document.createDocumentFragment();
  const byHour=new Map();
  for(const slot of state.slots){
    if(!byHour.has(slot.slot_at)||slot.professional_id===state.slot?.professional_id&&slot.slot_at===state.slot?.slot_at)byHour.set(slot.slot_at,slot);
  }
  const displayed=state.professional?state.slots:[...byHour.values()];
  for (const slot of displayed) {
    const active = state.slot?.slot_at === slot.slot_at && state.slot?.professional_id === slot.professional_id;
    const button = document.createElement('button');
    button.className = 'bk-slot';
    button.type = 'button';
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', formatHour(slot.slot_at) + ' com ' + slot.professional_name);
    const hour = document.createElement('strong');
    hour.textContent = formatHour(slot.slot_at);
    const person = document.createElement('small');
    person.textContent = slot.professional_name;
    button.append(hour, person);
    button.addEventListener('click', () => {
      if (requestInFlight) return;
      state.slot = slot;
      for (const item of wrapper.querySelectorAll('.bk-slot')) item.setAttribute('aria-pressed', String(item === button));
      setSelectionFeedback();
      $('#bk-step-error').textContent = '';
      showStep(4);
    });
    fragment.append(button);
  }
  wrapper.replaceChildren(fragment);
}
async function refreshSlots() {
 if(requestInFlight)return;
 const token=++slotCheckToken;
 const previous=state.slot;
 state.slot=null;state.slots=[];agendaLoading=false;
 $('#bk-slots').replaceChildren();
 $('#bk-slot-error').hidden=true;
 $('#bk-step-error').textContent='';
 const status=$('#bk-slot-state'), day=$('#bk-date').value;
 if(!connectionKnown){status.textContent='Consultando a agenda…';setSelectionFeedback();return;}
 if(!state.service){status.textContent='Escolha o serviço para visualizar os horários.';setSelectionFeedback();return;}
 if(state.service.category==='Assinantes'){status.textContent='Escolha um serviço avulso para agendar.';setSelectionFeedback();return;}
 if(!state.professionalChosen||!state.dateChosen){status.textContent='Escolha o profissional e a data para consultar os horários.';setSelectionFeedback();return;}
 if((planBooking()&&!covered(memberPlan,state.service.id,day))||!day||!$('#bk-date').checkValidity()||day<dateAtRecife()||day>addDays(dateAtRecife(),30)||new Date(day+'T12:00:00Z').getUTCDay()===0){
  status.textContent=planBooking()?'Escolha um dia útil dentro da vigência do plano.':'Escolha uma data válida de segunda a sábado.';setSelectionFeedback();return;
 }
 let slots=availableSlots(state.service.id,day,state.professional?.id||null,sharedMode);
 if(sharedMode){
  agendaLoading=true;status.textContent='Consultando horários disponíveis…';setSelectionFeedback();
  try{
   const reply=await fetch('/api/blocked?date='+encodeURIComponent(day),{cache:'no-store',signal:AbortSignal.timeout?.(10000)});
   if(!reply.ok)throw Error('Sem conexão com a agenda');
   const data=await reply.json();
   if(token!==slotCheckToken)return;
   const duration=Number.parseInt(state.service.duration,10)*60000;
   slots=slots.filter(slot=>!data.busy.some(item=>{
    if(item.professional_id!==slot.professional_id)return false;
    const start=Date.parse(slot.slot_at);
    return start<Date.parse(item.ends_at)&&start+duration>Date.parse(item.starts_at);
   }));
  }catch{
   if(token!==slotCheckToken)return;
   agendaLoading=false;status.textContent='Não foi possível consultar a agenda. Tente novamente.';
   $('#bk-slot-error').hidden=false;setSelectionFeedback();if(state.step===4)showStep(3);return;
  }
 }
 if(token!==slotCheckToken)return;
 agendaLoading=false;state.slots=slots;
 state.slot=slots.find(slot=>slot.slot_at===previous?.slot_at&&slot.professional_id===previous?.professional_id)||null;
 renderSlots();setSelectionFeedback();
 const count=state.professional?slots.length:new Set(slots.map(slot=>slot.slot_at)).size;
 status.textContent=count?count+' '+(sharedMode?'horários disponíveis':'horários de teste'):'Nenhum horário encontrado. Escolha outro dia ou profissional.';
 $('#bk-selected-day').textContent=readableDate(day);
 if(!state.slot&&state.step===4){showStep(3);$('#bk-inline-error').textContent='Escolha outro horário disponível.';}
 if(previous&&!state.slot)$('#bk-step-error').textContent='O horário anterior não está disponível para esta escolha. Selecione outro.';
}
function validateFields() {
  if (!state.service) return 'Selecione o serviço.';
  if (!state.slot) return 'Selecione um horário disponível.';
  if (!$('#bk-name').checkValidity() || $('#bk-name').value.trim().length < 2) return 'Informe seu nome com pelo menos duas letras.';
  if (!normalizedPhone($('#bk-phone').value)) return 'Informe um WhatsApp com DDD válido.';
  if (!$('#bk-consent').checked) return 'Confirme a autorização para continuar.';
  return '';
}
async function submitBooking(event) {
  event.preventDefault();
  if (state.step!==4 || requestInFlight || agendaLoading || !connectionKnown) return;
  if(clubBooking&&!alternateContact){const saved=savedContact();$('#bk-name').value=saved.name;$('#bk-phone').value=saved.phone;}
  if(planBooking()&&!included()){$('#bk-form-error').textContent='O plano não cobre esta data. Escolha outro dia.';return}
  const problem = validateFields();
  if (problem) {
    showStatus(problem, 'warning');
    $('#bk-form-error').textContent = problem;
    const invalid = !$('#bk-name').checkValidity() || $('#bk-name').value.trim().length<2 ? $('#bk-name') :
      !normalizedPhone($('#bk-phone').value) ? $('#bk-phone') : !$('#bk-consent').checked ? $('#bk-consent') : null;
    if(invalid){invalid.setAttribute('aria-invalid','true');invalid.focus()}
    return;
  }
  $('#bk-form-error').textContent = '';
  $('#bk-step-error').textContent = '';
  requestInFlight = true;
  updateSummary();
  try {
    const input={
      serviceId:state.service.id,professionalId:state.slot.professional_id,
      slotAt:state.slot.slot_at,name:$('#bk-name').value.trim(),phone:normalizedPhone($('#bk-phone').value)
    };
    let entry;
    if(sharedMode){
      const result=await fetch('/api/bookings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),credentials:'same-origin'});
      const data=await result.json();
      if(!result.ok)throw Object.assign(new Error(data.error||'Falha ao registrar'),{code:result.status===409?'SLOT_TAKEN':'SHARED_ERROR'});
      entry=data.item;
    }else entry=saveDemoBooking({...input,profileId:profile?.id,clubRef:included()?memberPlan.reference:null});
    $('#bk-confirm-ref').textContent = entry.reference;
    $('#bk-confirm-date').textContent = readableDate($('#bk-date').value);
    $('#bk-confirm-hour').textContent = formatHour(entry.starts_at);
    $('#bk-confirm-service').textContent = entry.service_name+(entry.clubRef?' · Incluído no plano':'');
    $('#bk-confirm-prof').textContent = entry.professional_name;
    $('#bk-confirm-name').textContent = $('#bk-name').value.trim();
    $('#bk-confirm-phone').textContent = $('#bk-phone').value.trim().replace(/[-\u2010-\u2015]/g,' ');
    $('#bk-confirm-state').textContent = sharedMode
      ? 'Solicitação registrada na agenda da barbearia. O contato de confirmação será feito pela equipe, sem envio automático neste momento.'
      : 'Demonstração local: nenhum horário real foi reservado e nenhuma mensagem foi enviada. A conexão da agenda compartilhada ainda não está ativa.';
    if(!sharedMode){$('.bk-confirmation-message h3').textContent='Teste salvo neste navegador.';$('.bk-confirmation-message p').textContent='Nenhuma reserva real foi criada e nenhuma mensagem será enviada.';$('.bk-success-overline').textContent='SIMULAÇÃO CONCLUÍDA';$('.bk-success-subline').textContent='Confira os dados da simulação abaixo.';$('.bk-receipt-status').textContent='Teste local';}
    $('#escolhas').hidden = true;
    $('#bk-success').hidden = false;
    document.body.classList.add('bk-booked');
    $('#bk-success').scrollIntoView({ behavior: 'auto', block: 'start' });
    $('#bk-success-title').focus();
    
  } catch (error) {
    const messages = {
      SLOT_TAKEN: 'Este horário não está mais disponível. Escolha outro.',
      STORAGE_BLOCKED: 'Não foi possível salvar neste navegador. Verifique o armazenamento local.',
      INVALID_SELECTION: 'Selecione novamente o serviço, profissional e horário.',
      INVALID_CUSTOMER: 'Revise seu nome e número de WhatsApp.',
      SHARED_ERROR: 'Não foi possível registrar na agenda compartilhada. Tente novamente.'
    };
    const message = messages[error.code] || error.message || 'Não foi possível concluir o agendamento.';
    showStatus(message, 'warning');
    $('#bk-form-error').textContent = message;
    $('#bk-step-error').textContent = message;
    if (error.code === 'SLOT_TAKEN') {requestInFlight=false;refreshSlots();}
  } finally {
    requestInFlight = false;
    updateSummary();
  }
}
const today = dateAtRecife();
$('#bk-date').min = today;
$('#bk-date').max = addDays(today, 30);
$('#bk-date').value='';
const initialService = services.find(s => s.id === qs.get('servico'));
const initialPro = professionals.find(p => p.id === qs.get('profissional'));
if(initialService?.category==='Assinantes'){const plan=planByService(initialService.id);location.replace('planos.html'+(plan?'?plano='+encodeURIComponent(plan.id):''));}
if (initialService && initialService.category!=='Assinantes') {
  state.service = initialService;
  state.filter = 'Todos';
}
state.professional = initialPro || null;
state.professionalChosen=Boolean(initialPro);
renderFilters();
renderServices();
renderProfessionals();
renderDays();
refreshSlots();


$('#bk-search').addEventListener('input', () => {
  if ($('#bk-search').value.trim() && state.filter !== 'Todos') {
    state.filter = 'Todos';
    renderFilters();
  }
  renderServices();
});
$('#bk-date').addEventListener('change', () => {
  state.dateChosen=validSelectedDay();
  renderDays();refreshSlots();
  if(state.dateChosen)showStep(3);else $('#bk-inline-error').textContent=planBooking()?'Escolha um dia útil dentro da vigência do plano.':'Escolha uma data válida de segunda a sábado.';
});
$('#bk-slot-retry').addEventListener('click', refreshSlots);
for (const input of ['#bk-name','#bk-phone','#bk-consent']) $(input).addEventListener('input', () => {$(input).removeAttribute('aria-invalid');$('#bk-form-error').textContent='';invalidateRequest()});
$('#bk-form').addEventListener('submit', submitBooking);
$('#bk-alternate-contact').addEventListener('click',()=>{if(!clubBooking||requestInFlight)return;setMemberContact(!alternateContact);updateSummary();if(alternateContact)$('#bk-name').focus()});
$('#bk-new-booking').addEventListener('click', () => location.assign('agendar.html'));
window.addEventListener('storage', e => {
  if(!sharedMode&&e.key==='sn:perfil:1'){location.reload();return}
  if(!sharedMode&&e.key==='srnavalha:clube-demo:v1'){location.reload();return}
  if (e.key === BOOKING_STORAGE_KEY && !$('#escolhas').hidden) refreshSlots();
});
window.addEventListener('pageshow', event => {
  if(event.persisted&&!sharedMode)location.reload();else if(event.persisted)refreshSlots();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !$('#bk-success').hidden) return;
  if (document.visibilityState === 'visible' && !requestInFlight) refreshSlots();
});

$('#escolhas').classList.add('bk-direct','bk-auto');
$('#bk-summary-toggle').addEventListener('click',()=>{const expanded=$('.bk-summary').classList.toggle('is-expanded');$('#bk-summary-toggle').setAttribute('aria-expanded',String(expanded));});
$('#bk-back').addEventListener('click',()=>showStep(state.step-1));
progress.forEach((button,i)=>button.addEventListener('click',()=>showStep(i)));
showStep(state.service&&state.service.category!=='Assinantes'?(state.professionalChosen?2:1):0,{focus:false});
