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
const bookingDate=b=>new Date(b.starts_at).toLocaleString('pt-BR',{timeZone:'America/Recife',dateStyle:'short',timeStyle:'short'});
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

 const upcoming=bookings.filter(b=>['pending','confirmed'].includes(normalizedStatus(b))&&Date.parse(b.starts_at)>Date.now());
 const bookingRows=list=>list.map(b=>{const st=normalizedStatus(b),open=upcoming.includes(b),r=reviewFor(b);return row(b.service_name+' · '+b.professional_name,bookingDate(b)+' · '+({pending:'Aguardando confirmação',confirmed:'Confirmado',completed:'Concluído',cancelled:'Cancelado'}[st])+(b.clubRef?' · Clube':' · Avulso'),'<div class="cluster">'+(open?(st==='pending'?button('confirm/'+b.id,'Confirmar presença'):'')+button('calendar/'+b.id,'Salvar lembrete')+button('remove/'+b.id,'Cancelar horário'):st==='completed'?(r?'<small>Avaliação: '+r+'/5</small>':button('review/'+b.id,'Avaliar atendimento')):'')+'</div>')}).join('');
 view.innerHTML=`<div class="account-heading"><div><h1>Olá, ${esc(p.name.split(' ')[0])}.</h1><p>${active?'Sua área de assinante':'Minha conta'}</p></div>${button('out','Sair da conta')}</div>
 <div class="account-shell"><nav class="account-nav" aria-label="Minha conta">${tabs.map(([id,label])=>'<button type="button" data-do="tab/'+id+'" '+(section===id?'aria-current="page"':'')+'>'+label+'</button>').join('')}</nav><div class="account-content">
 <section ${section==='overview'?'':'hidden'}><div class="member-grid account-overview"><article class="membership-pass">
 <div class="pass-info">${badge}<span>${active?'MEMBRO DO CLUBE':'SR. NAVALHA'}</span><h2>${esc(s?.plan.name||'Seu próximo atendimento')}</h2><p>${active?'Válido até '+dateLabel(s.validUntil):s?STATUS_NAMES[st]:'Conheça as opções do clube'}</p>${active?link(service,'Agendar pelo plano'):link('planos.html',s?'Consultar planos':'Conhecer planos')}</div></article>
 <article class="member-box"><h2>Próximo horário</h2>${upcoming.length?bookingRows([...upcoming].reverse().slice(0,1)):'<p class="member-muted">Nenhum horário marcado.</p>'}${link(service,'Agendar horário')}</article></div></section>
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
 <section class="member-box account-panel" ${section==='bookings'?'':'hidden'}><h2>Meus horários</h2>${bookingRows(upcoming)||'<p class="member-muted">Nenhum horário marcado.</p>'}${link(service,'Novo agendamento')}</section>
 <section class="member-box account-panel" ${section==='payments'?'':'hidden'}><h2>Pagamentos</h2>${s?row('Próxima mensalidade',money(s.plan.price)+' · '+(s.validUntil?dateLabel(s.validUntil):'Aguardando pagamento'),button('tab/subscription','Gerenciar')):''}
 <h3>Pagamentos anteriores</h3>${payments.map(x=>row(x.planName,dateLabel(x.paidAt)+' · '+x.method,money(x.amount))).join('')||'<p>Sem pagamentos registrados.</p>'}</section>
 <section class="member-box account-panel" ${section==='history'?'':'hidden'}><h2>Histórico de atendimentos</h2>${bookingRows(bookings.filter(b=>!upcoming.includes(b)))||'<p>Nenhum atendimento anterior.</p>'}
 <h3>Utilizações do plano</h3>${visits.map(x=>row(x.service,dateLabel(x.day)+' · '+x.professional)).join('')||'<p>Nenhum uso registrado pela equipe.</p>'}
 ${mine.filter(x=>x.status==='cancelled').map(x=>row(x.plan.name,x.reference+' · Cancelada')).join('')}</section>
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
 if(action==='tab'){section=id;render();return}
 if(action==='forgot'){notify('A senha desta demonstração é 123456. A recuperação por e-mail será integrada depois.');return}
 if(action==='google'||action==='phone'){
 ask.querySelector('h2').textContent=action==='google'?'Simular entrada com Google?':'Simular entrada por telefone?';
 ask.querySelector('p').textContent='Será usado um perfil fictício. Nenhuma conta externa será acessada e nenhum código será enviado.';
 ask.returnValue='';ask.onclose=()=>{if(ask.returnValue!=='yes')return;const email=action+'@demo.invalid';const existing=profiles().find(x=>x.email===email);if(existing)enter(existing.id);else signup(action==='google'?'Lucas Silva':'Marcos Lima',email,action);transition()};ask.showModal();return}
 if(action==='switch'){mode=mode==='new'?'login':'new';render();return}
 if(action==='out'){reset();enter(null);mode='login';section='overview';transition();return}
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
 if(booking)updateDemoBookingStatus(id,action==='confirm'?'confirmed':'cancelled','site');
 else if(action==='pay'||action==='renew'){const order=s||purchase(p,selected,method);confirmPayment(order.id,method||s.method)}
 else setSubscriptionStatus(s.id,action);
 reset();transition(booking?'Horário atualizado.':'Assinatura atualizada na demonstração.')
 }catch(err){notify(err.message)}
 };ask.showModal()
 }catch(err){notify(err.message)}
};
addEventListener('storage',()=>{if(!ask.open)render()});addEventListener('pageshow',e=>{if(e.persisted)render()});
try{render()}catch{notify('Ative o armazenamento local para usar a demonstração.')}
