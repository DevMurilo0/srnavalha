import {BOOKING_STORAGE_KEY,readDemoBookings,normalizedStatus,updateDemoBookingStatus,markDemoMessageSent,setDemoAttendanceCompleted} from './booking-local.js?v=3-completed';
import professionals from './data/professionals.js';
const $ = selector => document.querySelector(selector);
const STATUS = Object.freeze({pending:['Aguardando','pending'],confirmed:['Confirmado','confirmed'],completed:['Concluído','completed'],cancelled:['Cancelado','cancelled']});
const TZ = 'America/Recife';
const LOGIN_KEY = 'srnavalha:admin-apresentacao:v1';
let sharedMode=false,healthKnown=false;
const localHost=['localhost','127.0.0.1','::1'].includes(location.hostname)||location.protocol==='file:';
try{const r=await fetch('/api/health',{cache:'no-store',signal:AbortSignal.timeout?.(8000)});if(r.ok){const data=await r.json();healthKnown=typeof data.enabled==='boolean';sharedMode=data.enabled===true;}}catch{}
if(localHost&&!healthKnown)healthKnown=true;
const modeLabel=sharedMode?'Agenda compartilhada':healthKnown?'Demonstração local · não sincroniza entre dispositivos':'Agenda indisponível · tente recarregar a página';
$('#auth-mode').textContent=modeLabel;
$('#agenda-mode').textContent=modeLabel;
$('#auth-mode').dataset.mode=$('#agenda-mode').dataset.mode=sharedMode?'live':healthKnown?'demo':'offline';
document.querySelector('.demo-credentials').hidden=sharedMode||!healthKnown;
$('#login-submit').disabled=!healthKnown;
const DEMO_EMAIL = 'equipe@srnavalha.demo';
const DEMO_PASSWORD = 'Navalha2026!';
let currentFilter='all', currentSearch='', currentPeriod='all', messageFilter='all', previewBooking=null, confirmedSearch='', confirmedPeriod='all', responseSearch='',responsePeriod='all',renderCounter=0,professionalFilter='all',dayFilter='',loginBusy=false;
let dashboardSnapshot=null;
const dateKey = value => {
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:TZ,day:'2-digit',month:'2-digit',year:'numeric'}).formatToParts(new Date(value));
 const p=key=>parts.find(part=>part.type===key)?.value||'';
 return [p('year'),p('month'),p('day')].join('-');
};
const weekEnd = day => {
 const date=new Date(day+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+6);
 return date.toISOString().slice(0,10);
};
const fmtDay = value => new Intl.DateTimeFormat('pt-BR',{timeZone:TZ,day:'2-digit',month:'short'}).format(new Date(value));
const fmtFull = value => new Intl.DateTimeFormat('pt-BR',{timeZone:TZ,weekday:'long',day:'2-digit',month:'long'}).format(new Date(value));
const fmtHour = value => new Intl.DateTimeFormat('pt-BR',{timeZone:TZ,hour:'2-digit',minute:'2-digit'}).format(new Date(value));
const el=(tag,cls,content)=>{
 const node=document.createElement(tag);
 if(cls)node.className=cls;
 if(content!==undefined)node.textContent=String(content);
 return node;
};
function clearPrivateRows(){
 setTeamMenu(false,{restoreFocus:false});
 for(const id of ['appointments-list','upcoming-list','contact-queue-list','today-list','recent-replies-list','responses-list','confirmed-list','send-list','waiting-list','cancelled-list','completed-list'])document.getElementById(id).replaceChildren();
 previewBooking=null;dashboardSnapshot=null;
 $('#global-client-search').value='';$('#global-client-results').replaceChildren();$('#global-client-panel').hidden=true;
 for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
 $('#message-preview').textContent='';$('#message-recipient').textContent='';
}
async function presentDashboard() {
 let authorized=healthKnown&&!sharedMode&&sessionStorage.getItem(LOGIN_KEY)==='on';
 if(sharedMode){
  try{const r=await fetch('/api/session',{credentials:'same-origin',cache:'no-store'});authorized=r.ok&&(await r.json()).authenticated===true}
  catch{authorized=false}
 }
 $('#login-screen').hidden=authorized;$('#dashboard').hidden=!authorized;
 if(authorized){updateWhatsAppMode();showView();void renderDashboard();}
 else {clearPrivateRows();document.title='Entrar na agenda · Sr. Navalha';}
}
$('#admin-login').addEventListener('submit',async event=>{
 event.preventDefault();
 if(loginBusy||!healthKnown)return;
 const email=$('#admin-email').value.trim().toLowerCase();
 const password=$('#admin-password').value;
 const error=$('#admin-login-error'),submit=$('#login-submit');
 error.textContent='';
 if(!email||!$('#admin-email').checkValidity()){error.textContent='Informe um email válido.';$('#admin-email').focus();return;}
 if(!password){error.textContent='Informe sua senha.';$('#admin-password').focus();return;}
 loginBusy=true;submit.disabled=true;submit.textContent='Entrando…';
 try{
  if(sharedMode){
   const r=await fetch('/api/session',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password}),signal:AbortSignal.timeout?.(10000)});
   if(!r.ok)throw Error(r.status===401?'Email ou senha incorretos.':'Não foi possível acessar a agenda. Tente novamente.');
  }else{
   if(email!==DEMO_EMAIL||password!==DEMO_PASSWORD)throw Error('Email ou senha de demonstração incorretos.');
   sessionStorage.setItem(LOGIN_KEY,'on');
  }
  await presentDashboard();
  if($('#dashboard').hidden)throw Error('Não foi possível iniciar a sessão. Tente novamente.');
  $('#admin-password').value='';
 }catch(e){error.textContent=e.message||'Não foi possível entrar.';}
 finally{loginBusy=false;submit.disabled=!healthKnown;submit.textContent='Entrar no painel';}

});
$('#fill-demo').addEventListener('click',()=>{
 $('#admin-email').value=DEMO_EMAIL;
 $('#admin-password').value=DEMO_PASSWORD;
 $('#admin-login-error').textContent='';
 $('#admin-login button[type="submit"]').focus();
});
$('#show-password').addEventListener('click',()=>{
 const input=$('#admin-password');
 input.type=input.type==='password'?'text':'password';
 $('#show-password').textContent=input.type==='password'?'Mostrar':'Ocultar';
 $('#show-password').setAttribute('aria-label',input.type==='password'?'Mostrar senha':'Ocultar senha');
 $('#show-password').setAttribute('aria-pressed',String(input.type==='text'));
});
$('#admin-logout').addEventListener('click',async()=>{
 if(sharedMode){try{const r=await fetch('/api/session',{method:'DELETE',credentials:'same-origin'});if(!r.ok)throw Error();}catch{feedback('Não foi possível sair. Tente novamente.','error');return;}}
 else sessionStorage.removeItem(LOGIN_KEY);
 renderCounter++;$('#admin-password').value='';await presentDashboard();$('#admin-email').focus();
});
function feedback(message,tone='success'){
 const node=$('#admin-feedback');
 node.textContent=message;
 node.dataset.tone=tone;
 node.hidden=!message;
}
function updateWhatsAppMode(){
 const badge=$('#delivery-mode');
 badge.textContent='WhatsApp · aplicativo';
 badge.dataset.mode='manual';
 $('#whatsapp-mode-details').textContent=sharedMode?'O WhatsApp é enviado manualmente. O link de confirmação registra a resposta na agenda compartilhada.':'Demonstração local. Os pedidos e as respostas ficam apenas neste navegador. A sincronização entre dispositivos depende da agenda compartilhada.';
}
// Reuse the desktop navigation in an accessible off-canvas menu on small screens.
const teamMenuMedia=matchMedia('(max-width: 800px)');
const teamSidebar=$('#team-sidebar'),teamToggle=$('#team-menu-toggle'),teamClose=$('#team-menu-close'),teamOverlay=$('#team-menu-overlay'),teamContent=$('.dash-content');
let teamMenuOpen=false;
function setTeamMenu(open,{restoreFocus=true}={}){
 const next=Boolean(open&&teamMenuMedia.matches&&!$('#dashboard').hidden);
 const wasOpen=teamMenuOpen;teamMenuOpen=next;
 $('#dashboard').classList.toggle('team-menu-open',next);
 teamToggle.setAttribute('aria-expanded',String(next));
 teamToggle.setAttribute('aria-label',next?'Fechar menu da equipe':'Abrir menu da equipe');
 teamSidebar.inert=teamMenuMedia.matches&&!next;
 teamContent.inert=next;
 document.body.classList.toggle('team-menu-scroll-lock',next);
 if(next){teamSidebar.setAttribute('role','dialog');teamSidebar.setAttribute('aria-modal','true');teamClose.focus();}
 else{teamSidebar.removeAttribute('role');teamSidebar.removeAttribute('aria-modal');if(wasOpen&&restoreFocus&&!$('#dashboard').hidden&&teamMenuMedia.matches)teamToggle.focus();}
}
teamToggle.addEventListener('click',()=>setTeamMenu(!teamMenuOpen));
teamClose.addEventListener('click',()=>setTeamMenu(false));
teamOverlay.addEventListener('click',()=>setTeamMenu(false));
teamSidebar.querySelectorAll('nav a,.side-booking-link,.dash-logo').forEach(link=>link.addEventListener('click',()=>{if(teamMenuOpen)setTeamMenu(false)}));
teamMenuMedia.addEventListener('change',()=>setTeamMenu(false,{restoreFocus:false}));
document.addEventListener('keydown',event=>{
 if(!teamMenuOpen)return;
 if(event.key==='Escape'){event.preventDefault();setTeamMenu(false);return;}
 if(event.key!=='Tab')return;
 const items=[...teamSidebar.querySelectorAll('a[href],button:not(:disabled)')].filter(n=>n.getClientRects().length);
 const first=items[0],last=items.at(-1);
 if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
 else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
});
setTeamMenu(false,{restoreFocus:false});
function showView(){
 const route={'#confirmados':'confirmed','#concluidos':'completed','#cancelados':'cancelled','#respostas':'responses','#mensagens':'send','#sem-confirmacao':'waiting','#agenda-list':'agenda'}[location.hash]||'overview';
 const labels={overview:'Visão geral',agenda:'Agenda completa',send:'Enviar mensagem',waiting:'Presenças sem confirmação',confirmed:'Presenças confirmadas',completed:'Atendimentos concluídos',cancelled:'Presenças canceladas',responses:'Respostas dos clientes'};
 for(const key of ['overview','send','waiting','confirmed','completed','cancelled','responses'])$('#'+key+'-view').hidden=key!==route&&!(key==='overview'&&route==='agenda');
 $('#current-view-label').textContent=labels[route].toUpperCase();
 document.querySelectorAll('[data-admin-nav]').forEach(link=>{
  const active=link.dataset.adminNav===route;
  link.classList.toggle('active',active);
  if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
 });
 document.title=labels[route]+' · Sr. Navalha';
 if(route==='agenda')requestAnimationFrame(()=>$('#agenda-list').scrollIntoView({block:'start'}));
 else window.scrollTo({top:0,behavior:'instant'});
}
window.addEventListener('hashchange',()=>{if(!$('#dashboard').hidden)showView()});
function confirmationUrls(booking){
 // These routes work as interactive demos in the same browser that owns localStorage.
 // Cross-device synchronization requires persistent storage and a server later.
 const base=new URL('confirmar.html',location.href);
 const urlFor=action=>{
  const url=new URL(base);
  url.searchParams.set('ref',booking.id);
  url.searchParams.set('acao',action);
  return url.href;
 };
 return {reply:urlFor('escolher'),yes:urlFor('confirmar'),no:urlFor('cancelar')};
}
function whatsappAppLink(phone,message){
 const digits=String(phone||'').replace(/\D/g,'');
 if(!/^55\d{10,11}$/.test(digits))throw Error('Número do WhatsApp inválido');
 return 'whatsapp://send?phone='+digits+'&text='+encodeURIComponent(String(message||''));
}
function composeMessage(booking){
 const name=String(booking.customer_name||'Cliente').trim().split(/\s+/)[0];
 const signed=booking.links?.reply;
 const link=signed||(!sharedMode?confirmationUrls(booking).reply:null);
 if(!link)throw Error('Link de confirmação indisponível. Atualize a agenda.');
 const lines=[
  ...(!signed?['DEMONSTRAÇÃO · Este link funciona somente no navegador que criou o teste.','']:[]),
  '*SR. NAVALHA | Seu horário*',
  'Olá, '+name+'!',
  '',
  '✂ '+booking.service_name+' com '+booking.professional_name,
  '📅 '+fmtDay(booking.starts_at)+' às '+fmtHour(booking.starts_at),
  '',
  'Você vai comparecer? Confirme ou cancele:',link
 ];
 return lines.join('\n');
}
function prepareMessage(booking,appLink){
 previewBooking=booking;
 $('#message-app-link').href=appLink;
 $('#message-recipient').textContent=booking.customer_name+' · '+String(booking.customer_phone||'').replace(/^55/,'+55 ');
 $('#message-preview').textContent=composeMessage(booking);
 $('#message-confirm-url').href=booking.links?.reply||confirmationUrls(booking).reply;
 $('#message-copy-link').textContent='Copiar link';
 $('#message-copy').textContent='Copiar mensagem';
 $('#message-send-error').hidden=true;
 $('#message-send-error').textContent='';
 const link=booking.links?.reply;
 $('#message-info').textContent=link
  ?'Envie a mensagem no WhatsApp. Ao retornar, toque em Já enviei. A presença só muda quando o cliente responder ou a equipe confirmar manualmente.'
  :'Demonstração local: a mensagem contém um link de teste. Ele só funciona no navegador que criou a reserva, não em outros dispositivos. Não envie a clientes reais.';
 const demo=$('#message-demo-link');
 demo.hidden=Boolean(link);
 if(!link)demo.href=confirmationUrls(booking).reply;
 // This dialog remains behind WhatsApp for marking manual delivery on return.
 // Do NOT preventDefault on the real anchor: the browser must follow the
 // whatsapp:// deep link as a trusted, user-initiated navigation.
 $('#message-dialog').showModal();
}
function messageAction(booking,status){
 const label=booking.whatsapp_manual_sent_at?'Reenviar mensagem':'Mensagem';
 const phone=String(booking.customer_phone||'').replace(/\D/g,'');
 if(status!=='pending'||!/^55\d{10,11}$/.test(phone)||(sharedMode&&!booking.links?.reply)){
  const disabled=el('button','message',label);
  disabled.type='button';disabled.disabled=true;
  disabled.title=status!=='pending'
   ?'A mensagem de confirmação é destinada a agendamentos pendentes'
   :sharedMode&&!booking.links?.reply?'Link de confirmação indisponível; atualize a agenda':'Número de WhatsApp inválido; confira o cadastro';
  return disabled;
 }
 const link=el('a','message',label);
 link.href=whatsappAppLink(phone,composeMessage(booking));
 link.setAttribute('aria-label',label+' para '+booking.customer_name+' pelo WhatsApp');
 link.addEventListener('click',()=>prepareMessage(booking,link.href));
 return link;
}
$('#message-copy-link').addEventListener('click',async()=>{
 if(!previewBooking)return;
 try{await navigator.clipboard.writeText($('#message-confirm-url').href);$('#message-copy-link').textContent='Link copiado';}
 catch{$('#message-info').textContent='Não foi possível copiar automaticamente. Use Copiar mensagem ou mantenha o dedo sobre o link.';}
});
$('#message-close').addEventListener('click',()=>$('#message-dialog').close());
$('#message-dismiss').addEventListener('click',()=>$('#message-dialog').close());
$('#message-dialog').addEventListener('click',event=>{if(event.target===$('#message-dialog'))event.target.close()});
$('#message-copy').addEventListener('click',async()=>{
 if(!previewBooking)return;
 const body=composeMessage(previewBooking);
 try{
  if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(body);
  else{
   const textarea=document.createElement('textarea');textarea.value=body;
   document.body.append(textarea);textarea.select();
   if(!document.execCommand('copy'))throw Error('Cópia indisponível');
   textarea.remove();
  }
  $('#message-copy').textContent='Texto copiado';
 }catch{$('#message-info').textContent='Não foi possível copiar. Selecione o texto e copie manualmente.'}
});
$('#message-confirm-sent').addEventListener('click',async()=>{
 if(!previewBooking)return;
 const button=$('#message-confirm-sent');button.disabled=true;
 try{
  if(sharedMode){
   const reply=await fetch('/api/bookings',{method:'PATCH',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:previewBooking.id,action:'manual_message_sent'})});
   if(!reply.ok)throw Error('Não foi possível registrar o envio. Tente novamente.');
  }else markDemoMessageSent(previewBooking.id);
  $('#message-dialog').close();
  feedback('Envio registrado. A resposta do cliente será exibida na agenda.');
  previewBooking=null;
  await renderDashboard();
 }catch(error){const node=$('#message-send-error');node.textContent=error.message||'Não foi possível registrar o envio.';node.hidden=false;}
 finally{button.disabled=false}
});
function actionButton(text,kind,fn,disabled=false){
 const button=el('button',kind,text);
 button.type='button';button.disabled=disabled;button.addEventListener('click',fn);
 return button;
}
function askStatusChange(message,next){
 const dialog=$('#status-dialog');
 const confirmButton=$('#status-apply');
 const cancelButton=$('#status-cancel');
 const destructive=next==='cancelled';
 $('#status-title').textContent=next==='completed'?'Concluir atendimento?':next==='undo_completion'?'Desfazer conclusão?':destructive?'Cancelar este horário?':'Confirmar a presença?';
 $('#status-description').textContent=message;
 confirmButton.textContent=next==='completed'?'Sim, concluir atendimento':next==='undo_completion'?'Sim, desfazer conclusão':destructive?'Sim, cancelar horário':'Sim, confirmar presença';
 confirmButton.classList.toggle('danger',destructive);
 dialog.showModal();
 return new Promise(resolve=>{
  const clear=()=>{
   confirmButton.removeEventListener('click',yes);
   cancelButton.removeEventListener('click',no);
   dialog.removeEventListener('cancel',escape);
  };
  const done=result=>{clear();dialog.close();resolve(result)};
  const yes=()=>done(true);
  const no=()=>done(false);
  const escape=e=>{e.preventDefault();done(false)};
  confirmButton.addEventListener('click',yes);
  cancelButton.addEventListener('click',no);
  dialog.addEventListener('cancel',escape);
  cancelButton.focus();
 });
}
async function changeStatus(booking,next){
 if(normalizedStatus(booking)===next)return;
 const message=next==='cancelled'?'Cancelar o horário de '+booking.customer_name+'? O horário ficará disponível novamente.':'Marcar a presença de '+booking.customer_name+' como confirmada?';
 if(!await askStatusChange(message,next))return;
 try{
  if(sharedMode){
   const reply=await fetch('/api/bookings',{method:'PATCH',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:booking.id,status:next})});
   if(!reply.ok)throw Error('Não foi possível salvar na agenda compartilhada');
  }else updateDemoBookingStatus(booking.id,next);
  feedback(next==='confirmed'?'Presença registrada como confirmada.':'Agendamento cancelado; horário liberado.');
  document.querySelectorAll('.appointment-manage[open]').forEach(menu=>{menu.open=false});
  await renderDashboard();
 }catch{feedback('Não foi possível atualizar o agendamento. Tente novamente.','error')}
}
const completingBookings=new Set();
async function changeCompletion(booking,completed=true){
 if(completingBookings.has(booking.id))return;
 if(normalizedStatus(booking)!==(completed?'confirmed':'completed'))return;
 completingBookings.add(booking.id);
 try{
  const message=completed?'Confirma que '+booking.customer_name+' já foi atendido? O registro irá para Atendimentos concluídos.':'Retornar o atendimento de '+booking.customer_name+' para Presenças confirmadas?';
  if(!await askStatusChange(message,completed?'completed':'undo_completion'))return;
  if(sharedMode){
   const res=await fetch('/api/bookings',{method:'PATCH',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:booking.id,action:completed?'complete_attendance':'undo_completion'})});
   if(!res.ok)throw Error('Não foi possível salvar a conclusão.');
  }else setDemoAttendanceCompleted(booking.id,completed);
  feedback(completed?'Atendimento concluído. Registro salvo no histórico.':'Conclusão desfeita. Atendimento voltou para confirmados.');
  await renderDashboard();
 }catch{feedback('Não foi possível atualizar o atendimento. Tente novamente.','error')}
 finally{completingBookings.delete(booking.id)}
}
function completionButton(booking,completed=true){
 const button=actionButton(completed?'Concluir atendimento':'Desfazer conclusão',completed?'complete-attendance':'undo-attendance',()=>changeCompletion(booking,completed));
 button.setAttribute('aria-label',(completed?'Concluir atendimento de ':'Desfazer conclusão de ')+booking.customer_name);
 return button;
}
function openResponsePreview(booking){
 const urls=booking.links||confirmationUrls(booking);
 $('#reply-choice').href=urls.reply||confirmationUrls(booking).reply;
 $('#reply-title').textContent='Respostas de '+booking.customer_name;
 $('#reply-dialog').showModal();
}
$('#close-reply').addEventListener('click',()=>$('#reply-dialog').close());
$('#reply-dialog').addEventListener('click',event=>{if(event.target===$('#reply-dialog'))event.target.close()});
function createRow(booking){
 const status=normalizedStatus(booking);
 const row=el('article','appointment');
 row.dataset.id=booking.id;
 const date=el('div','appointment-date');
 date.append(el('strong','',fmtDay(booking.starts_at)),el('small','',fmtHour(booking.starts_at)+' · '+booking.professional_name));
 const person=el('div','appointment-person');
 person.append(el('strong','',booking.customer_name||'Cliente'),el('span','',booking.customer_phone?.replace(/^55/,'+55 ')||'WhatsApp não informado'));
 const service=el('div','appointment-service');
 service.append(el('strong','',booking.service_name||'Serviço'),el('span','',booking.professional_name));
 const state=el('div','appointment-status');
 const pill=el('span','status '+(status==='pending'?'':status),STATUS[status]?.[0]||'Aguardando');
 state.append(pill);
 const messageSent=Boolean(booking.whatsapp_manual_sent_at);
 state.append(el('span','contact-chip '+(messageSent?'is-sent':'is-pending'),messageSent?'Mensagem enviada':'Sem mensagem'));
 if(messageSent)state.append(el('small','message-indicator sr-only','Registrado pela equipe'));
 if(status!=='pending')state.append(el('small','reply-channel',responseSourceLabel(booking)));
 const actions=el('div','appointment-actions');
 const group=el('div','action-main');
 const msg=messageAction(booking,status);
 group.append(msg);
 if(status==='pending')group.append(actionButton('Confirmar presença','action-confirm',()=>changeStatus(booking,'confirmed')));
 if(status==='confirmed')group.append(completionButton(booking));
 if(status==='completed')group.append(completionButton(booking,false));
 const menu=el('details','appointment-manage');
 const toggle=el('summary','', 'Gerenciar');toggle.setAttribute('aria-label','Gerenciar agendamento de '+booking.customer_name);
 const options=el('div','manage-actions');
 options.append(
  actionButton('Cancelar horário','action-danger',()=>changeStatus(booking,'cancelled'),['cancelled','completed'].includes(status)),
  actionButton(sharedMode?'Abrir link de resposta':'Simular resposta','action-secondary',()=>openResponsePreview(booking))
 );
 menu.append(toggle,options);
 actions.append(group,menu);
 const serial=el('span','appointment-serial','REF. '+String(booking.reference||booking.id.slice(0,8)).toUpperCase());
 row.append(date,person,service,state,actions,serial);
 return row;
}
function createUpcomingRow(booking){
 const row=el('article','upcoming-item');
 const day=el('div','upcoming-date');
 day.append(el('strong','',fmtDay(booking.starts_at)),el('span','',fmtHour(booking.starts_at)));
 const customer=el('div','upcoming-customer');
 customer.append(el('strong','',booking.customer_name||'Cliente'),el('span','',booking.service_name+' · '+booking.professional_name));
 const state=el('span','status '+(normalizedStatus(booking)==='confirmed'?'confirmed':''),STATUS[normalizedStatus(booking)]?.[0]||'Aguardando');
 row.append(day,customer,state);
 return row;
}
function createContactQueueRow(booking){
 const row=el('article','contact-queue-item');
 const details=el('div','contact-queue-item-details');
 details.append(
  el('strong','',booking.customer_name||'Cliente'),
  el('span','',fmtDay(booking.starts_at)+' · '+fmtHour(booking.starts_at)+' · '+(booking.service_name||'Serviço'))
 );
 const action=messageAction(booking,'pending');
 action.textContent='Mensagem';
 if(action.tagName==='A')action.setAttribute('aria-label','Mensagem para '+booking.customer_name+' pelo WhatsApp');
 row.append(details,action);
 return row;
}
function responseSourceLabel(booking){
 if(booking.confirmation_channel==='site')return 'Respondeu pelo link';
 if(booking.confirmation_channel==='whatsapp')return 'Respondeu pelo WhatsApp Business';
 if(booking.confirmation_channel==='staff')return 'Atualizado pela equipe';
 return 'Situação registrada';
}
function createTodayRow(booking){
 const status=normalizedStatus(booking);
 const row=el('article','today-item');
 const time=el('strong','today-hour',fmtHour(booking.starts_at));
 const identity=el('div','today-identity');
 identity.append(el('strong','',booking.customer_name||'Cliente'),
  el('span','',booking.service_name+' · '+booking.professional_name));
 const result=el('div','today-result');
 result.append(el('span','status '+(status==='pending'?'':status),STATUS[status]?.[0]||'Aguardando'));
 if(status!=='pending')result.append(el('small','',responseSourceLabel(booking)));
 row.append(time,identity,result);
 return row;
}
function createSiteResponseRow(booking){
 const incoming=booking.confirmation_channel==='whatsapp_message';
 const status=normalizedStatus(booking);
 const row=el('article','site-response-item');
 const avatar=el('span','site-response-mark '+(status==='cancelled'?'is-cancel':''),incoming?'…':status==='cancelled'?'×':'✓');
 avatar.setAttribute('aria-hidden','true');
 const details=el('div','site-response-details');
 details.append(el('strong','',booking.customer_name||'Cliente'),
  el('span','',incoming?'Mensagem pelo WhatsApp':status==='cancelled'?(booking.confirmation_channel==='whatsapp'?'Cancelou pelo WhatsApp':'Cancelou pelo link'):(booking.confirmation_channel==='whatsapp'?'Confirmou pelo WhatsApp':'Confirmou pelo link')),
  el('small','',incoming?'+'+booking.customer_phone:booking.service_name+' · '+fmtDay(booking.starts_at)+' às '+fmtHour(booking.starts_at)));
 if(incoming){
  const message=el('p','incoming-message',booking.message);
  message.style.whiteSpace='pre-wrap';message.style.overflowWrap='anywhere';message.style.margin='5px 0';details.append(message);
  const chat=el('a','confirmed-phone','Responder no WhatsApp');
  chat.href='whatsapp://send?phone='+encodeURIComponent(booking.customer_phone);details.append(chat);
 }
 const when=el('time','site-response-time',booking.responded_at?new Intl.DateTimeFormat('pt-BR',{
  timeZone:TZ,day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'
 }).format(new Date(booking.responded_at)):'');
 if(booking.responded_at)when.dateTime=booking.responded_at;
 row.append(avatar,details,when);
 return row;
}
function createConfirmedRow(booking){
 const status=normalizedStatus(booking),cancelled=status==='cancelled',completed=status==='completed';
 const row=el('article','confirmed-item');
 row.dataset.id=booking.id;
 const client=el('div','confirmed-client');
 client.append(el('strong','',booking.customer_name||'Cliente'));
 const phone=String(booking.customer_phone||'').replace(/\D/g,'');
 if(/^55\d{10,11}$/.test(phone)){
  const link=el('a','confirmed-phone','+'+phone.replace(/^55/,'55 '));
  link.href='tel:+'+phone;
  link.title='Ligar para '+booking.customer_name;
  client.append(link);
 }else client.append(el('span','confirmed-phone','Telefone não informado'));
 const service=el('div','confirmed-service');
 service.append(el('strong','',booking.service_name||'Serviço'),el('span','',booking.professional_name||'Profissional'));
 const date=el('div','confirmed-date');
 date.append(el('strong','',fmtDay(booking.starts_at)),el('span','',fmtHour(booking.starts_at)));
 const badge=el('span','status '+status,STATUS[status]?.[0]||'Aguardando');
 const state=el('div','confirmed-state');state.append(badge);
 const timestamp=completed?booking.completed_at:booking.responded_at;
 if(timestamp)state.append(el('small','',(completed?'Concluído em ':cancelled?'Cancelado em ':'Confirmado em ')+fmtDay(timestamp)+' às '+fmtHour(timestamp)));
 if(cancelled)state.append(el('small','',responseSourceLabel(booking)));
 if(status==='confirmed'||completed)state.append(completionButton(booking,!completed));
 row.append(client,service,date,state);
 return row;
}
// Independent operational queues: a sent message is not a confirmed presence.
const workflowDefaults={send:'all',waiting:'all'};
const workflowState={send:{period:workflowDefaults.send,day:'',search:''},waiting:{period:workflowDefaults.waiting,day:'',search:''}};
let confirmedDay='';
function addCalendarDays(day,n){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
function periodMatches(day,period,today,specific=''){
 if(specific)return day===specific;
 if(period==='today')return day===today;
 if(period==='tomorrow')return day===addCalendarDays(today,1);
 if(period==='next2')return day>=today&&day<=addCalendarDays(today,1);
 if(period==='week')return day>=today&&day<=addCalendarDays(today,6);
 if(period==='past')return day<today;
 return true;
}
const searchKey=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function matchesClient(booking,value){
 const query=searchKey(value).trim().replace(/\s+/g,' ');
 if(!query)return true;
 const haystack=searchKey([booking.customer_name,booking.customer_phone,booking.service_name,booking.professional_name,booking.reference,booking.message].join(' '));
 const digits=query.replace(/\D/g,'');
 return query.split(' ').every(word=>haystack.includes(word))||(/^[+\d\s().-]+$/.test(query)&&digits.length>=2&&String(booking.customer_phone||'').replace(/\D/g,'').includes(digits));
}
function clientStage(booking){
 const status=normalizedStatus(booking);
 if(status==='completed')return {key:'completed',label:'Atendimentos concluídos',hash:'#concluidos',tone:'completed'};
 if(status==='confirmed')return {key:'confirmed',label:'Presenças confirmadas',hash:'#confirmados',tone:'confirmed'};
 if(status==='cancelled')return {key:'cancelled',label:'Presenças canceladas',hash:'#cancelados',tone:'cancelled'};
 return booking.whatsapp_manual_sent_at?{key:'waiting',label:'Presenças sem confirmação',hash:'#sem-confirmacao',tone:'pending'}:{key:'send',label:'Enviar mensagem',hash:'#mensagens',tone:'pending'};
}
function renderGlobalClients(entries){
 const query=$('#global-client-search').value.trim(),panel=$('#global-client-panel'),list=$('#global-client-results');
 panel.hidden=!query;
 if(!query){list.replaceChildren();return}
 const matches=entries.filter(b=>matchesClient(b,query)).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at));
 $('#global-client-count').textContent=matches.length+(matches.length===1?' agendamento encontrado':' agendamentos encontrados');
 $('#global-client-empty').hidden=matches.length>0;
 list.replaceChildren(...matches.map(b=>{
  const stage=clientStage(b),row=el('article','global-client-card');
  const person=el('div','global-client-person');
  person.append(el('strong','',b.customer_name||'Cliente'),el('small','',b.customer_phone?'+'+b.customer_phone:'Telefone não informado'));
  const detail=el('div','global-client-detail');
  detail.append(el('strong','',b.service_name||'Serviço'),el('small','',(b.professional_name||'Equipe')+' · '+fmtDay(b.starts_at)+' às '+fmtHour(b.starts_at)));
  const action=el('a','global-client-stage status '+stage.tone,stage.label+' ↗');action.href=stage.hash;
  action.addEventListener('click',()=>{
   const name=b.customer_name||query;
   if(stage.key==='send'||stage.key==='waiting'){
    Object.assign(workflowState[stage.key],{period:'all',day:'',search:name});
    $('#'+stage.key+'-period').value='all';$('#'+stage.key+'-day').value='';$('#'+stage.key+'-search').value=name;
   }else if(stage.key==='confirmed'){
    confirmedPeriod='all';confirmedDay='';confirmedSearch=name;$('#confirmed-period').value='all';$('#confirmed-day').value='';$('#confirmed-search').value=name;
   }else if(stage.key==='completed'){
    completedPeriod='all';completedDay='';completedSearch=name;$('#completed-period').value='all';$('#completed-day').value='';$('#completed-search').value=name;
   }else{
    cancelledPeriod='all';cancelledDay='';cancelledSearch=name;$('#cancelled-period').value='all';$('#cancelled-day').value='';$('#cancelled-search').value=name;
   }
   void renderDashboard(true);
  });
  row.append(person,detail,action);return row;
 }));
}
$('#global-client-search').addEventListener('input',()=>renderGlobalClients(dashboardSnapshot?.entries||[]));
$('#global-client-clear').addEventListener('click',()=>{$('#global-client-search').value='';renderGlobalClients([]);$('#global-client-search').focus()});
function workflowRow(booking,key){
 const row=el('article','workflow-item');row.dataset.id=booking.id;
 const person=el('div','workflow-person');person.append(el('strong','',booking.customer_name),el('small','',booking.customer_phone?.replace(/^55/,'+55 ')||''));
 const service=el('div','workflow-service');service.append(el('strong','',booking.service_name),el('small','',booking.professional_name));
 const time=el('div','workflow-time');time.append(el('strong','',fmtHour(booking.starts_at)),el('small','',fmtDay(booking.starts_at)));
 const actions=el('div','workflow-actions');
 const msg=messageAction(booking,'pending');const label=key==='send'?'Enviar mensagem':'Reenviar mensagem';msg.textContent=label;msg.setAttribute('aria-label',label+' para '+booking.customer_name);actions.append(msg);
 if(key==='waiting'){
  actions.append(actionButton('Confirmar manualmente','workflow-confirm',()=>changeStatus(booking,'confirmed')),actionButton('Cancelar horário','workflow-cancel',()=>changeStatus(booking,'cancelled')));
  const sent=booking.whatsapp_manual_sent_at;
  time.append(el('small','workflow-sent','Enviado em '+fmtDay(sent)+' às '+fmtHour(sent)));
 }
 row.append(person,service,time,actions);return row;
}
function renderWorkflow(entries,today){
 const pending=entries.filter(b=>normalizedStatus(b)==='pending');
 for(const key of ['send','waiting']){
  const config=workflowState[key],items=pending.filter(b=>Boolean(b.whatsapp_manual_sent_at)===(key==='waiting'));
  const defaultCount=items.filter(b=>periodMatches(dateKey(b.starts_at),workflowDefaults[key],today)).length;
  $('#side-'+key+'-count').textContent=String(defaultCount);
  $(key==='send'?'#stat-contact-waiting':'#stat-pending').textContent=String(defaultCount);
  const visible=items.filter(b=>periodMatches(dateKey(b.starts_at),config.period,today,config.day)&&matchesClient(b,config.search)).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at));
  $('#'+key+'-count').textContent=String(visible.length);
  const rows=[];let previous='';
  for(const item of visible){const day=dateKey(item.starts_at);if(day!==previous){rows.push(el('h2','agenda-day-heading',fmtFull(item.starts_at)));previous=day;}rows.push(workflowRow(item,key));}
  $('#'+key+'-list').replaceChildren(...rows);$('#'+key+'-empty').hidden=visible.length>0;
 }
}
for(const key of ['send','waiting']){
 const cfg=workflowState[key];
 $('#'+key+'-period').addEventListener('change',e=>{cfg.period=e.target.value;cfg.day='';$('#'+key+'-day').value='';void renderDashboard()});
 $('#'+key+'-day').addEventListener('change',e=>{cfg.day=e.target.value;void renderDashboard()});
 $('#'+key+'-search').addEventListener('input',e=>{cfg.search=e.target.value;void renderDashboard(true)});
 $('#'+key+'-clear').addEventListener('click',()=>{cfg.period=workflowDefaults[key];cfg.day=cfg.search='';$('#'+key+'-period').value=cfg.period;$('#'+key+'-day').value=$('#'+key+'-search').value='';void renderDashboard()});
}
let cancelledPeriod='all',cancelledDay='',cancelledSearch='';
function renderCancelled(entries,today){
 const items=entries.filter(b=>normalizedStatus(b)==='cancelled');
 $('#side-cancelled-count').textContent=String(items.length);
 const visible=items.filter(b=>periodMatches(dateKey(b.starts_at),cancelledPeriod,today,cancelledDay)&&matchesClient(b,cancelledSearch)).sort((a,b)=>Date.parse(b.starts_at)-Date.parse(a.starts_at));
 $('#cancelled-count').textContent=String(visible.length);
 $('#cancelled-list').replaceChildren(...visible.map(createConfirmedRow));
 $('#cancelled-empty').hidden=visible.length>0;
}
$('#cancelled-period').addEventListener('change',e=>{cancelledPeriod=e.target.value;cancelledDay='';$('#cancelled-day').value='';void renderDashboard()});
$('#cancelled-day').addEventListener('change',e=>{cancelledDay=e.target.value;void renderDashboard()});
$('#cancelled-search').addEventListener('input',e=>{cancelledSearch=e.target.value;void renderDashboard(true)});
$('#cancelled-clear').addEventListener('click',()=>{cancelledPeriod='all';cancelledDay=cancelledSearch='';$('#cancelled-period').value='all';$('#cancelled-day').value=$('#cancelled-search').value='';void renderDashboard()});
let completedPeriod='all',completedDay='',completedSearch='';
function renderCompleted(entries,today){
 const items=entries.filter(b=>normalizedStatus(b)==='completed');
 $('#side-completed-count').textContent=String(items.length);
 const visible=items.filter(b=>periodMatches(dateKey(b.completed_at),completedPeriod,today,completedDay)&&matchesClient(b,completedSearch)).sort((a,b)=>Date.parse(b.completed_at)-Date.parse(a.completed_at));
 $('#completed-count').textContent=String(visible.length);
 $('#completed-list').replaceChildren(...visible.map(createConfirmedRow));
 $('#completed-empty').hidden=visible.length>0;
}
$('#completed-period').addEventListener('change',e=>{completedPeriod=e.target.value;completedDay='';$('#completed-day').value='';void renderDashboard(true)});
$('#completed-day').addEventListener('change',e=>{completedDay=e.target.value;void renderDashboard(true)});
$('#completed-search').addEventListener('input',e=>{completedSearch=e.target.value;void renderDashboard(true)});
$('#completed-clear').addEventListener('click',()=>{completedPeriod='all';completedDay=completedSearch='';$('#completed-period').value='all';$('#completed-day').value=$('#completed-search').value='';void renderDashboard(true)});
async function renderDashboard(useCache=false){
 if($('#dashboard').hidden)return;
 const cached=useCache===true&&dashboardSnapshot;
 const request=cached?renderCounter:++renderCounter;
 let entries,whatsappInbox={configured:false,messages:[],error:false};
 if(cached&&sharedMode){({entries,whatsappInbox}=dashboardSnapshot);}
 else if(sharedMode){
  try{
   const res=await fetch('/api/bookings',{credentials:'same-origin',cache:'no-store'});
   if(res.status===401){renderCounter++;$('#dashboard').hidden=true;$('#login-screen').hidden=false;clearPrivateRows();$('#admin-login-error').textContent='Sua sessão expirou. Entre novamente.';$('#admin-email').focus();return false;}
   if(!res.ok)throw Error('Não foi possível carregar a agenda. Confira sua conexão.');
   const data=await res.json();entries=data.items;
   if(data.whatsappInbox)whatsappInbox=data.whatsappInbox;
   if(request!==renderCounter||$('#dashboard').hidden)return false;
  }catch(e){if(request===renderCounter)feedback(e.message,'error');return false}
 }else entries=readDemoBookings().filter(b=>b&&b.id&&b.starts_at);
 dashboardSnapshot={entries,whatsappInbox};renderGlobalClients(entries);
 const counts={pending:0,confirmed:0,cancelled:0,completed:0};
 entries.forEach(b=>{const status=normalizedStatus(b);if(status in counts)counts[status]++});
 $('#stat-total').textContent=String(entries.length);
 $('#stat-pending').textContent=String(counts.pending);
 $('#stat-confirmed').textContent=String(counts.confirmed);
 $('#stat-cancelled').textContent=String(counts.cancelled);
 const sentCount=entries.filter(b=>Boolean(b.whatsapp_manual_sent_at)).length;
 const waitingCount=entries.filter(b=>!b.whatsapp_manual_sent_at&&normalizedStatus(b)==='pending').length;
 $('#msg-total-count').textContent=String(entries.length);
 $('#msg-sent-count').textContent=String(sentCount);
 $('#msg-unsent-count').textContent=String(waitingCount);
 $('#dash-clock').textContent=new Intl.DateTimeFormat('pt-BR',{timeZone:TZ,weekday:'short',day:'2-digit',month:'short'}).format(new Date());
 const now=Date.now(),today=dateKey(new Date()),week=weekEnd(today);
 $('#dash-date').textContent=new Intl.DateTimeFormat('pt-BR',{timeZone:TZ,weekday:'long',day:'numeric',month:'long'}).format(new Date());
 // Today's appointments are separate from outgoing WhatsApp and incoming link replies.
 const todayBookings=entries.filter(b=>dateKey(b.starts_at)===today)
  .sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at));
 $('#today-date').textContent=new Intl.DateTimeFormat('pt-BR',{timeZone:TZ,day:'2-digit',month:'short'}).format(new Date());
 $('#today-all').textContent=String(todayBookings.length);
 $('#today-confirmed').textContent=String(todayBookings.filter(b=>normalizedStatus(b)==='confirmed').length);
 $('#today-cancelled').textContent=String(todayBookings.filter(b=>normalizedStatus(b)==='cancelled').length);
 $('#today-completed').textContent=String(todayBookings.filter(b=>normalizedStatus(b)==='completed').length);
 $('#today-list').replaceChildren(...todayBookings.map(createTodayRow));
 $('#today-empty').hidden=todayBookings.length>0;

 const siteResponses=[...entries.filter(b=>['site','whatsapp'].includes(b.confirmation_channel)&&
  ['confirmed','cancelled','completed'].includes(normalizedStatus(b))&&b.responded_at),...(Array.isArray(whatsappInbox.messages)?whatsappInbox.messages:[])]
  .sort((a,b)=>Date.parse(b.responded_at)-Date.parse(a.responded_at));
 const inboxNote=$('#whatsapp-inbox-status');
 inboxNote.textContent=!sharedMode?'Demonstração: mensagens reais não são recebidas neste modo.':whatsappInbox.error?'Não foi possível consultar as mensagens do WhatsApp. Tente atualizar.':whatsappInbox.configured?'Integração configurada. Mensagens recebidas dependem do webhook ativo na Meta.':'Recebimento de mensagens do WhatsApp ainda não configurado. As respostas pelo link continuam funcionando.';
 $('#stat-site-responses').textContent=String(siteResponses.length);
 $('#side-response-count').textContent=String(siteResponses.length);
 $('#recent-replies-count').textContent=String(siteResponses.length);
 $('#recent-replies-list').replaceChildren(...siteResponses.slice(0,4).map(createSiteResponseRow));
 $('#recent-replies-empty').hidden=siteResponses.length>0;
 $('#responses-count').textContent=String(siteResponses.length);
 const filteredResponses=siteResponses.filter(b=>{
  if(responsePeriod==='today'&&dateKey(b.responded_at)!==today)return false;
  return matchesClient(b,responseSearch);
 });
 $('#responses-list').replaceChildren(...filteredResponses.map(createSiteResponseRow));
 $('#responses-empty').hidden=filteredResponses.length>0;
 if(!filteredResponses.length)$('#responses-empty-text').textContent=siteResponses.length
  ?'Nenhuma resposta corresponde à busca ou ao período selecionado.'
  :'As confirmações, cancelamentos e mensagens recebidas aparecerão aqui.';

 // The front of the dashboard only shows the closest future dates.
 const upcoming=entries.filter(b=>['pending','confirmed'].includes(normalizedStatus(b))&&Date.parse(b.starts_at)>=now)
  .sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at)).slice(0,5);
 $('#upcoming-list').replaceChildren(...upcoming.map(createUpcomingRow));
 $('#upcoming-empty').hidden=upcoming.length>0;
 $('#upcoming-window').textContent=upcoming.length+' '+(upcoming.length===1?'horário':'horários');
 const contactQueue=entries.filter(b=>
  normalizedStatus(b)==='pending'&&!b.whatsapp_manual_sent_at&&Date.parse(b.starts_at)>=now
 ).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at));
 $('#stat-contact-waiting').textContent=String(contactQueue.length);
 $('#contact-queue-list').replaceChildren(...contactQueue.slice(0,3).map(createContactQueueRow));
 $('#contact-queue-empty').hidden=contactQueue.length>0;
 $('#open-pending-contacts').disabled=contactQueue.length===0;

 const matching=entries.filter(b=>{
  if(professionalFilter!=='all'&&b.professional_id!==professionalFilter)return false;
  if(dayFilter&&dateKey(b.starts_at)!==dayFilter)return false;
  if(currentFilter!=='all'&&normalizedStatus(b)!==currentFilter)return false;
  const hasSent=Boolean(b.whatsapp_manual_sent_at);
  if(messageFilter==='sent'&&!hasSent)return false;
  if(messageFilter==='unsent'&&(hasSent||normalizedStatus(b)!=='pending'))return false;
  const day=dateKey(b.starts_at);
  if(currentPeriod==='today'&&day!==today)return false;
  if(currentPeriod==='week'&&(day<today||day>week))return false;
  return matchesClient(b,currentSearch);
 }).sort((a,b)=>String(a.starts_at).localeCompare(String(b.starts_at)));
 const expandedIds=new Set([...document.querySelectorAll('.appointment-manage[open]')].map(node=>node.closest('.appointment')?.dataset.id));
 const rows=matching.map(createRow);
 rows.forEach(row=>{const menu=row.querySelector('.appointment-manage');if(menu&&expandedIds.has(row.dataset.id))menu.open=true});
 const grouped=[];let previousDay='';
 for(const [index,row] of rows.entries()){const booking=matching[index],day=dateKey(booking.starts_at);if(day!==previousDay){grouped.push(el('h3','agenda-day-heading',fmtFull(booking.starts_at)));previousDay=day;}grouped.push(row);}
 $('#appointments-list').replaceChildren(...grouped);
 $('#result-count').textContent=matching.length+(matching.length===1?' agendamento encontrado':' agendamentos encontrados');
 $('#empty-list').hidden=matching.length>0;
 if(!matching.length){
  $('#empty-list p').textContent=entries.length?'Nenhum agendamento corresponde aos filtros de contato, situação ou período. Experimente outra opção.':'Os agendamentos realizados aparecerão nesta agenda.';
  $('#empty-list a').hidden=entries.length>0;
 }

 // A dedicated consultation view for customers who have confirmed attendance.
 const confirmed=entries.filter(b=>normalizedStatus(b)==='confirmed')
  .sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at));
 $('#side-confirmed-count').textContent=String(confirmed.length);
 $('#stat-confirmed').textContent=String(confirmed.length);
 renderWorkflow(entries,today);
 renderCancelled(entries,today);
 renderCompleted(entries,today);
 const visible=confirmed.filter(b=>{
  if(!periodMatches(dateKey(b.starts_at),confirmedPeriod,today,confirmedDay))return false;
  return matchesClient(b,confirmedSearch);
 });
 $('#confirmed-count').textContent=String(visible.length);
 $('#confirmed-list').replaceChildren(...visible.map(createConfirmedRow));
 $('#confirmed-empty').hidden=visible.length>0;
 if(!visible.length){
  $('#confirmed-empty-detail').textContent=confirmed.length?'Nenhum confirmado corresponde a essa busca ou período.':'Ainda não há clientes confirmados. Quando uma presença for confirmada, ela aparecerá aqui.';
 }
 return true;
}
$('#open-pending-contacts').addEventListener('click',()=>{
 messageFilter='unsent';
 currentFilter='all';currentPeriod='all';currentSearch='';professionalFilter='all';dayFilter='';
 $('#admin-search').value='';$('#admin-period').value='all';$('#admin-professional').value='all';$('#admin-day').value='';
 document.querySelectorAll('.filters button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.status==='all')));
 document.querySelectorAll('[data-message-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.messageFilter==='unsent')));
 void renderDashboard();
 location.hash='#agenda-list';
 $('#agenda-list').scrollIntoView({behavior:'smooth',block:'start'});
});
document.querySelectorAll('.filters button').forEach(button=>button.addEventListener('click',()=>{
 currentFilter=button.dataset.status;
 document.querySelectorAll('.filters button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
 renderDashboard();
}));
document.querySelectorAll('[data-message-filter]').forEach(button=>button.addEventListener('click',()=>{
 messageFilter=button.dataset.messageFilter;
 document.querySelectorAll('[data-message-filter]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
 void renderDashboard();
}));
$('#admin-search').addEventListener('input',event=>{currentSearch=event.target.value.trim();renderDashboard(true)});
$('#responses-search').addEventListener('input',event=>{responseSearch=event.target.value.trim();void renderDashboard(true)});
$('#responses-period').addEventListener('change',event=>{responsePeriod=event.target.value;void renderDashboard()});
$('#responses-clear').addEventListener('click',()=>{
 responseSearch='';responsePeriod='all';
 $('#responses-search').value='';$('#responses-period').value='all';
 void renderDashboard();
});
$('#confirmed-search').addEventListener('input',event=>{confirmedSearch=event.target.value.trim();void renderDashboard(true)});
$('#confirmed-period').addEventListener('change',event=>{confirmedPeriod=event.target.value;confirmedDay='';$('#confirmed-day').value='';void renderDashboard()});
$('#confirmed-day').addEventListener('change',e=>{confirmedDay=e.target.value;void renderDashboard()});
$('#confirmed-clear').addEventListener('click',()=>{
 confirmedSearch='';confirmedPeriod='all';
 $('#confirmed-search').value='';$('#confirmed-period').value='all';confirmedDay='';$('#confirmed-day').value='';
 void renderDashboard();
});

$('#admin-period').addEventListener('change',event=>{currentPeriod=event.target.value;dayFilter='';$('#admin-day').value='';void renderDashboard()});
$('#refresh-bookings').addEventListener('click',async()=>{
 const button=$('#refresh-bookings');button.disabled=true;button.textContent='Atualizando…';
 try{if(await renderDashboard())feedback('Agenda atualizada.');}finally{button.disabled=false;button.textContent='Atualizar lista ↻';}
});
for(const pro of professionals){const option=el('option','',pro.name);option.value=pro.id;$('#admin-professional').append(option)}
$('#admin-professional').addEventListener('change',e=>{professionalFilter=e.target.value;void renderDashboard()});
$('#admin-day').addEventListener('change',e=>{dayFilter=e.target.value;if(dayFilter){currentPeriod='all';$('#admin-period').value='all';}void renderDashboard()});
function clearAgendaFilters(status='all',message='all'){
 currentFilter=status;messageFilter=message;currentSearch='';currentPeriod='all';professionalFilter='all';dayFilter='';
 $('#admin-search').value='';$('#admin-period').value='all';$('#admin-professional').value='all';$('#admin-day').value='';
 document.querySelectorAll('.filters button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.status===status)));
 document.querySelectorAll('[data-message-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.messageFilter===message)));
 void renderDashboard();
}
$('#admin-clear-filters').addEventListener('click',()=>clearAgendaFilters());
document.querySelectorAll('[data-quick-filter]').forEach(button=>button.addEventListener('click',()=>{
 const kind=button.dataset.quickFilter;
 if(kind==='responses'){location.hash='#respostas';return;}
 location.hash=kind==='unsent'?'#mensagens':kind==='pending'?'#sem-confirmacao':'#confirmados';
}));

window.addEventListener('storage',event=>{if(event.key===BOOKING_STORAGE_KEY)renderDashboard()});
window.addEventListener('pageshow',()=>renderDashboard());
window.addEventListener('visibilitychange',()=>{if(!document.hidden)void renderDashboard()});
// Server webhooks persist responses asynchronously; refresh the live panel automatically.
setInterval(()=>{if(sharedMode&&!document.hidden&&!$('#dashboard').hidden)void renderDashboard()},10000);
void presentDashboard();
