import {readClub,createSubscription,confirmPayment,setSubscriptionStatus,statusOf,STATUS_NAMES,money,dateLabel,METHODS} from './club-local.js?v=2';
import {readDemoBookings,normalizedStatus,updateDemoBookingStatus} from './booking-local.js?v=club5';
import {current,profiles,enter,signup,subscription,serviceId,updateProfile} from './perfis.js';
const $=q=>document.querySelector(q),view=$('#view'),ask=$('#ask');
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const badge='<img src="assets/images/clube-assinantes-restaurado.webp" alt="">';
const link=(url,title)=>'<a class="member-button member-button-light" href="'+url+'">'+title+' →</a>';
const button=(id,title,primary=false)=>'<button type="button" data-do="'+id+'" class="'+(primary?'member-button':'')+'">'+title+'</button>';
const row=(title,desc,action='')=>'<div class="line"><div><strong>'+esc(title)+'</strong><small>'+esc(desc)+'</small></div>'+action+'</div>';
let selected=new URLSearchParams(location.search).get('plano'),mode='login',section=selected?'subscription':'overview';
const tabs=[['overview','Visão geral'],['bookings','Meus horários'],['subscription','Assinatura'],['payments','Pagamentos'],['history','Histórico'],['profile','Meus dados']];
const demoPassword='123456';
const TZ='America/Recife';
const formatDate=(value,options)=>new Intl.DateTimeFormat('pt-BR',{timeZone:TZ,...options}).format(new Date(value));
const dayKey=value=>{const p=new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value));return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-')};
const hour=value=>formatDate(value,{hour:'2-digit',minute:'2-digit'});
const statusLabels={pending:'Aguardando confirmação',confirmed:'Confirmado',completed:'Concluído',cancelled:'Cancelado',past:'Sem conclusão registrada'};
let historyFilter='all';
const historyState=b=>['pending','confirmed'].includes(normalizedStatus(b))?'past':normalizedStatus(b);
const statusPill=(status)=>'<span class="appointment-status '+status+'">'+esc(statusLabels[status]||'Sem status')+'</span>';
const safeDate=b=>formatDate(b.starts_at,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
function relativeDay(value){
 const key=dayKey(value),now=dayKey(new Date()),tomorrow=new Date(now+'T12:00:00Z');tomorrow.setUTCDate(tomorrow.getUTCDate()+1);
 return key===now?'Hoje':key===tomorrow.toISOString().slice(0,10)?'Amanhã':'';
}
const appointmentActions=b=>'<div class="appointment-actions">'+(normalizedStatus(b)==='pending' ? button('confirm/'+b.id,'Confirmar presença',true):'')+button('calendar/'+b.id,'Salvar no calendário')+button('remove/'+b.id,'Cancelar horário')+'</div>';
function appointmentCard(b,{next=false,past=false}={}){
 const st=past?historyState(b):normalizedStatus(b),r=past&&st==='completed'?reviewFor(b):null;
 const relative=next?relativeDay(b.starts_at):'';
 return '<article class="appointment-card '+(next?'appointment-next':'')+'"><div class="appointment-card-top"><div class="appointment-date" aria-hidden="true"><strong>'+formatDate(b.starts_at,{day:'2-digit'})+'</strong><span>'+formatDate(b.starts_at,{month:'short'}).replace('.','')+'</span></div><div class="appointment-information"><span class="appointment-day">'+esc((relative?relative+' · ':'')+safeDate(b))+'</span><h3>'+esc(b.service_name)+'</h3><p>'+esc(b.professional_name)+' · '+hour(b.starts_at)+'–'+hour(b.ends_at)+'</p><div class="appointment-meta">'+statusPill(st)+'<span>'+ (b.clubRef?'Incluído no plano':'Avulso')+'</span></div></div></div>'+(!past?appointmentActions(b):st==='completed'?'<div class="appointment-actions">'+(r?'<span class="appointment-rating">Sua avaliação: '+esc(r)+'/5</span>':button('review/'+b.id,'Avaliar atendimento'))+'</div>':'')+(next&&b.reference?'<p class="appointment-reference">Código do horário: '+esc(b.reference)+'</p>':'')+'</article>';
}
const emptyState=(title,description,action='')=>'<div class="account-empty"><strong>'+title+'</strong><p class="member-muted">'+description+'</p>'+action+'</div>';

function reviewFor(b){return JSON.parse(localStorage.getItem('sn:avaliacoes:1')||'{}')[b.id]}
function render(message=''){
 const db=readClub(),p=current(),s=subscription(p),plan=db.plans.find(x=>x.id===selected&&x.enabled);
 $('#notice').textContent=message;
 if(!p){
 document.body.classList.remove('member-active');
 const newUser=mode==='new';
 view.innerHTML=`<div class="auth-layout"><section class="auth-form"><h1>${newUser?'Crie sua conta.':'Entre na sua conta.'}</h1>
 ${plan?row(plan.name,money(plan.price)+' por mês · Entre para continuar'):''}
 <p class="member-muted">Acompanhe seus horários e a sua assinatura.</p>
 <form id="account">${newUser?'<label>Nome<input name="customer" required maxlength="70" minlength="2" placeholder="Lucas Silva" autocomplete="off"></label><label>WhatsApp com DDD (opcional)<input name="phone" type="tel" inputmode="tel" maxlength="20" placeholder="(81) 90000-0000" autocomplete="off"></label>':''}
 <label>E-mail<input name="email" type="email" required maxlength="100" placeholder="lucas@example.com" autocomplete="off"></label>
 <label>Senha de teste<input name="password" type="password" required minlength="6" placeholder="••••••" autocomplete="off"></label>
 <p class="auth-hint">Use um e-mail fictício e a senha de demonstração <strong>123456</strong>. Nenhuma senha real será armazenada.</p>
 <button class="member-button auth-submit">${newUser?'Criar conta':'Entrar'} <span>→</span></button></form>
 <div class="auth-alternatives"><span>Ou continue com</span>
 <button type="button" data-do="google"><b class="provider-symbol">G</b> Google</button>
 <button type="button" data-do="phone"><b class="provider-symbol">☎</b> Telefone</button></div>
 <p class="auth-switch">${newUser?'Já tem conta?':'Ainda não tem conta?'} ${button('switch',newUser?'Entrar':'Criar conta')} · ${button('forgot','Esqueci a senha')}</p>
 <details class="demo-access"><summary>Acessos para a apresentação</summary><div class="cluster">${button('guest','Cliente sem plano')}${button('member','Assinante ativo')}</div>
 ${profiles().map(x=>row(x.name,x.email,button('enter/'+x.id,'Abrir perfil'))).join('')}</details></section>
 <aside class="auth-art"><div>${badge}<p>Seu estilo.<br><em>Nossa assinatura.</em></p></div></aside></div>`;
 return
 }
 const mine=db.subscriptions.filter(x=>x.profileId===p.id),st=s&&statusOf(s);
 const active=st==='active',due=st==='pending'||st==='overdue';document.body.classList.toggle('member-active',active);
 const payments=db.payments.filter(x=>mine.some(y=>y.id===x.subscriptionId));
 const visits=db.uses.filter(x=>mine.some(y=>y.id===x.subscriptionId));
 const bookings=readDemoBookings().filter(x=>x.profileId===p.id).sort((a,b)=>b.starts_at.localeCompare(a.starts_at));
 const service='agendar.html';
 const methods='<label>Forma de pagamento<select id="method">'+METHODS.map(m=>'<option '+(s?.method===m?'selected':'')+'>'+m+'</option>').join('')+'</select></label>';
 const card=s||plan;

 const upcoming=bookings.filter(b=>['pending','confirmed'].includes(normalizedStatus(b))&&Date.parse(b.starts_at)>Date.now()).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at));
 const past=bookings.filter(b=>!upcoming.includes(b));
 const historyFilters=[['all','Todos'],['completed','Concluídos'],['cancelled','Cancelados'],['past','Sem conclusão']];
 const filteredHistory=past.filter(b=>historyFilter==='all'||historyState(b)===historyFilter);
 const next=upcoming[0];
 const historyList=filteredHistory.map(b=>appointmentCard(b,{past:true})).join('');
 const nextCard=next?appointmentCard(next,{next:true}):emptyState('Nenhum horário marcado','Escolha seu próximo serviço e profissional.',link(service,'Agendar horário'));
 view.innerHTML=`<div class="account-heading"><div><h1>Olá, ${esc(p.name.split(' ')[0])}.</h1><p>${active?'Sua área de assinante':'Minha conta'}</p></div>${button('out','Sair da conta')}</div>
 <div class="account-shell"><nav class="account-nav" aria-label="Minha conta">${tabs.map(([id,label])=>'<button type="button" data-do="tab/'+id+'" '+(section===id?'aria-current="page"':'')+'>'+label+'</button>').join('')}</nav><div class="account-content">
 <section ${section==='overview'?'':'hidden'}><div class="member-grid account-overview"><article class="membership-pass">
 <div class="pass-info">${badge}<span>${active?'MEMBRO DO CLUBE':'SR. NAVALHA'}</span><h2>${esc(s?.plan.name||'Seu próximo atendimento')}</h2><p>${active?'Válido até '+dateLabel(s.validUntil):s?STATUS_NAMES[st]:'Conheça as opções do clube'}</p>${active?link(service,'Agendar pelo plano'):link('planos.html',s?'Consultar planos':'Conhecer planos')}</div></article>
 <article class="member-box next-appointment-box"><div class="account-panel-heading"><h2>Próximo agendamento</h2>${next?button('tab/bookings','Ver horários'):''}</div>${nextCard}</article></div>
 <article class="member-box overview-history"><div class="account-panel-heading"><h2>Histórico de atendimentos</h2>${button('tab/history','Ver histórico')}</div>${past.length?appointmentCard(past[0],{past:true}):emptyState('Nenhum atendimento anterior','Seus atendimentos e cancelamentos aparecerão aqui.')}</article></section>
 <section ${section==='subscription'?'':'hidden'}><div class="member-grid"><article class="member-plan-card">
 <div class="member-plan-top">${badge}<span class="member-pill ${st||'pending'}">${s?STATUS_NAMES[st]:plan?'Plano escolhido':'Sem assinatura'}</span></div>
 <h2>${esc(s?.plan.name||plan?.name||'Conheça o clube')}</h2>
 ${card?'<div class="member-price"><strong>'+money((s?.plan||plan).price)+'</strong> / mês</div><p>Uso ilimitado de segunda a sexta, conforme disponibilidade.</p>':'<p>Escolha entre corte, barba ou os dois. Você também pode agendar um serviço avulso.</p>'}
 ${s?'<div class="member-plan-detail">'+esc(s.reference)+'<strong>'+esc(s.method)+'</strong></div>'+(s.validUntil?'<div class="member-plan-detail">Vencimento <strong>'+dateLabel(s.validUntil)+'</strong></div>':''):''}
 ${active?link(service,'Agendar pelo plano'):!s?link('planos.html',plan?'Trocar plano':'Conhecer planos'):''}</article>
 <article class="member-box">${s?'<h2>Minha assinatura</h2>':plan?'<h2>Finalizar assinatura</h2>':'<h2>Seu próximo corte</h2>'}
 ${due||(!s&&plan)?methods+'<p class="member-muted">Simulação sem cobrança. Você pode deixar o pagamento pendente para a equipe confirmar.</p><div class="cluster">'+button('pay',st==='overdue'?'Simular renovação':'Simular pagamento',true)+(!s?button('pending','Pagar depois'):'')+'</div>':''}
 ${active?row('Incluído no plano',s.plan.service+' · '+s.plan.minutes+' min')+row('Renovação',dateLabel(s.validUntil),button('renew','Renovar agora'))+button('pause','Pausar assinatura'):''}
 ${st==='paused'?'<p>Benefícios suspensos. A data de vencimento continua a mesma.</p>'+button('resume','Retomar assinatura',true):''}
 ${s?'<div class="cluster">'+button('cancel','Cancelar assinatura')+'</div>':''}
 ${!s&&!plan?'<p>Escolha o serviço e o profissional. Seus horários vão aparecer aqui.</p>':''}
 ${link('agendar.html','Ir para o agendamento')}</article></div>
 </section>
 <section class="member-box account-panel" ${section==='bookings'?'':'hidden'}><div class="account-panel-heading"><h2>Meus horários</h2>${upcoming.length?'<span class="appointment-count">'+upcoming.length+' '+(upcoming.length===1?'horário':'horários')+'</span>':''}</div>${upcoming.length?'<div class="appointment-list">'+upcoming.map(b=>appointmentCard(b)).join('')+'</div>':emptyState('Nenhum horário marcado','Você ainda não tem agendamentos futuros.')}${link(service,'Novo agendamento')}</section>
 <section class="member-box account-panel" ${section==='payments'?'':'hidden'}><h2>Pagamentos</h2>${s?row('Próxima mensalidade',money(s.plan.price)+' · '+(s.validUntil?dateLabel(s.validUntil):'Aguardando pagamento'),button('tab/subscription','Gerenciar')):''}
 <h3>Pagamentos anteriores</h3>${payments.map(x=>row(x.planName,dateLabel(x.paidAt)+' · '+x.method,money(x.amount))).join('')||'<p>Sem pagamentos registrados.</p>'}</section>
 <section class="member-box account-panel" ${section==='history'?'':'hidden'}><div class="account-panel-heading"><h2>Histórico de atendimentos</h2><span class="appointment-count">${past.length} ${past.length===1?'registro':'registros'}</span></div>
 ${past.length?'<div class="history-filters" role="group" aria-label="Filtrar histórico">'+historyFilters.map(([id,label])=>'<button type="button" data-do="history/'+id+'" aria-pressed="'+(historyFilter===id)+'">'+label+'</button>').join('')+'</div>':''}
 ${historyList?'<div class="appointment-list">'+historyList+'</div>':emptyState(past.length?'Nenhum registro neste filtro':'Nenhum atendimento anterior',past.length?'Selecione Todos para ver os demais registros.':'Seus atendimentos, cancelamentos e avaliações aparecerão aqui.')}
 ${mine.length?'<div class="plan-use-history"><h3>Utilizações registradas pela equipe</h3>'+ (visits.map(x=>row(x.service,dateLabel(x.day)+' · '+x.professional)).join('')||'<p class="member-muted">Nenhum uso registrado pela equipe.</p>')+'</div>':''}</section>
 <section class="member-box account-panel" ${section==='profile'?'':'hidden'}><h2>Meus dados</h2><form id="profile-form"><label>Nome<input name="customer" required maxlength="70" value="${esc(p.name)}"></label><label>E-mail<input value="${esc(p.email)}" readonly></label><label>Telefone fictício<input name="phone" inputmode="tel" value="${esc(p.phone||'')}" placeholder="(81) 90000-0000"></label><button class="member-button">Salvar dados</button></form><p class="member-muted">Método de entrada: ${p.provider==='google'?'Google simulado':p.provider==='phone'?'Telefone simulado':'E-mail de teste'}</p></section>
 </div></div>`;
}
function notify(msg){$('#notice').textContent=msg;$('#notice').scrollIntoView({block:'nearest'})}
function reset(){selected=null;history.replaceState(null,'','minha-conta.html')}
function transition(msg){render(msg);window.scrollTo(0,0)}
view.onsubmit=e=>{
 e.preventDefault();const data=new FormData(e.target);
 if(e.target.id==='profile-form'){try{updateProfile(data.get('customer'),data.get('phone'));render('Dados atualizados.')}catch(err){notify(err.message)}return}
 if(e.target.id!=='account')return;
 const email=data.get('email').trim().toLowerCase();
 try{if(data.get('password')!==demoPassword)throw Error('Use a senha de teste 123456.');if(mode==='new'){const phone=String(data.get('phone')||'').replace(/\D/g,'');if(phone&&!/^\d{10,11}$/.test(phone))throw Error('Confira o telefone fictício com DDD.');signup(data.get('customer'),email);if(phone)updateProfile(data.get('customer'),phone);}
 else{const p=profiles().find(x=>x.email===email);if(!p)throw Error('Perfil não encontrado. Clique em Criar conta.');enter(p.id)}
 transition()}catch(err){notify(err.message)}
};
function purchase(p,id,method){return createSubscription({name:p.name,profileId:p.id,planId:id,method})}
view.onclick=e=>{
 const btn=e.target.closest('[data-do]');if(!btn)return;
 const [action,id]=btn.dataset.do.split('/'),p=current(),s=subscription(p),method=$('#method')?.value;
 try{
 if(action==='tab'){section=id;render();if(!btn.closest('.account-nav')){const heading=view.querySelector('.account-content section:not([hidden]) h2');heading?.setAttribute('tabindex','-1');heading?.focus({preventScroll:true});heading?.scrollIntoView({block:'nearest'});}else view.querySelector('[data-do="tab/'+id+'"]')?.focus({preventScroll:true});return}
 if(action==='history'){historyFilter=id;render();view.querySelector('[data-do="history/'+id+'"]')?.focus({preventScroll:true});return}
 if(action==='forgot'){notify('A senha desta demonstração é 123456. A recuperação por e-mail será integrada depois.');return}
 if(action==='google'||action==='phone'){
 ask.querySelector('h2').textContent=action==='google'?'Simular entrada com Google?':'Simular entrada por telefone?';
 ask.querySelector('p').textContent='Será usado um perfil fictício. Nenhuma conta externa será acessada e nenhum código será enviado.';
 ask.returnValue='';ask.onclose=()=>{if(ask.returnValue!=='yes')return;const email=action+'@demo.invalid';const existing=profiles().find(x=>x.email===email);if(existing)enter(existing.id);else signup(action==='google'?'Lucas Silva':'Marcos Lima',email,action);transition()};ask.showModal();return}
 if(action==='switch'){mode=mode==='new'?'login':'new';render();return}
 if(action==='out'){reset();enter(null);mode='login';section='overview';historyFilter='all';transition();return}
 if(action==='enter'){enter(id);transition();return}
 if(action==='guest'||action==='member'){
 const member=action==='member';
 let demo=profiles().find(x=>x.email.startsWith(action+'+')&&x.email.endsWith('@demo.invalid')&&(member?subscription(x)&&statusOf(subscription(x))==='active':!subscription(x)));
 if(member&&!demo&&!readClub().plans.some(x=>x.enabled))throw Error('Nenhum plano disponível para simular.');
 if(!demo)demo=signup(member?'Rafael Lima':'Bruno Alves',action+'+'+Date.now()+'@demo.invalid');
 enter(demo.id);
 if(member&&!subscription(demo)){
 const plan=readClub().plans.find(x=>x.enabled);
 if(plan)confirmPayment(purchase(demo,plan.id,METHODS[1]).id,METHODS[1])
 }
 transition();return}
 if(!p)return;
 if(action==='pending'){purchase(p,selected,method);reset();transition('Pedido enviado ao painel da equipe.');return}
 const booking=readDemoBookings().find(x=>x.id===id&&x.profileId===p.id);
 if(action==='calendar'&&booking){
 const fmt=x=>new Date(x).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
 const safe=x=>String(x).replace(/[,;\\\n\r]/g,' ');
 const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Sr Navalha//Demo//PT','BEGIN:VEVENT','UID:'+booking.id+'@srnavalha.demo','DTSTAMP:'+fmt(new Date()),'DTSTART:'+fmt(booking.starts_at),'DTEND:'+fmt(booking.ends_at),'SUMMARY:TESTE - '+safe(booking.service_name),'DESCRIPTION:Agendamento demonstrativo sem reserva real','BEGIN:VALARM','TRIGGER:-PT1H','ACTION:DISPLAY','DESCRIPTION:Lembrete de teste','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');
 const url=URL.createObjectURL(new Blob([ics],{type:'text/calendar'})),a=document.createElement('a');a.href=url;a.download='sr-navalha-lembrete.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return}
 if(action==='review'&&booking&&normalizedStatus(booking)==='completed'){
 ask.querySelector('h2').textContent='Como foi seu atendimento?';ask.querySelector('p').innerHTML='<label>Nota de 1 a 5<select id="review-score"><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select></label>';
 ask.returnValue='';ask.onclose=()=>{if(ask.returnValue!=='yes')return;const data=JSON.parse(localStorage.getItem('sn:avaliacoes:1')||'{}');data[id]=Number($('#review-score').value);localStorage.setItem('sn:avaliacoes:1',JSON.stringify(data));render('Avaliação de demonstração registrada.')};ask.showModal();return}
 const labels={pay:'Confirmar pagamento simulado',renew:'Renovar por mais um mês',cancel:'Cancelar assinatura',pause:'Pausar assinatura',resume:'Retomar assinatura',remove:'Cancelar horário',confirm:'Confirmar presença'};
 ask.querySelector('h2').textContent=labels[action]+'?';
 ask.querySelector('p').textContent=action==='cancel'?'O acesso ao plano termina agora. Seus horários permanecem na agenda.':action==='pause'?'O vencimento permanece igual durante a pausa.':booking?booking.service_name+' · '+booking.professional_name:['pay','renew'].includes(action)?money((s?.plan||readClub().plans.find(x=>x.id===selected)).price)+' · '+(method||s.method)+' · Sem cobrança real.':'Esta ação será refletida no painel da equipe.';
 ask.returnValue='';ask.onclose=()=>{
 if(ask.returnValue!=='yes')return;
 try{
 const latest=subscription();
 if(current()?.id!==p.id||latest?.id!==s?.id||latest?.validUntil!==s?.validUntil||latest?.status!==s?.status)return transition('Os dados mudaram. Confira novamente.');
 if(booking){
 const latestBooking=readDemoBookings().find(b=>b.id===id&&b.profileId===p.id);
 if(!latestBooking||Date.parse(latestBooking.starts_at)<=Date.now()||!['pending','confirmed'].includes(normalizedStatus(latestBooking)))return transition('Este horário mudou. Confira os dados novamente.');
 updateDemoBookingStatus(id,action==='confirm'?'confirmed':'cancelled','site');
 }
 else if(action==='pay'||action==='renew'){const order=s||purchase(p,selected,method);confirmPayment(order.id,method||s.method)}
 else setSubscriptionStatus(s.id,action);
 reset();transition(booking?'Horário atualizado.':'Assinatura atualizada na demonstração.')
 }catch(err){notify(err.message)}
 };ask.showModal()
 }catch(err){notify(err.message)}
};
addEventListener('storage',()=>{if(!ask.open)render()});addEventListener('pageshow',e=>{if(e.persisted)render()});
try{render()}catch{notify('Ative o armazenamento local para usar a demonstração.')}

