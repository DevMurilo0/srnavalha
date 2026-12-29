import {readClub,createSubscription,confirmPayment,setSubscriptionStatus,statusOf,STATUS_NAMES,money,dateLabel,METHODS} from './club-local.js?v=2';
import {readDemoBookings,normalizedStatus,updateDemoBookingStatus} from './booking-local.js?v=club5';
import {current,profiles,enter,signup,subscription,serviceId} from './perfis.js';
const $=q=>document.querySelector(q),view=$('#view'),ask=$('#ask');
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const badge='<img src="assets/images/clube-assinantes-restaurado.webp" alt="">';
const link=(url,title)=>'<a class="member-button member-button-light" href="'+url+'">'+title+' →</a>';
const button=(id,title,primary=false)=>'<button type="button" data-do="'+id+'" class="'+(primary?'member-button':'')+'">'+title+'</button>';
const row=(title,desc,action='')=>'<div class="line"><div><strong>'+esc(title)+'</strong><small>'+esc(desc)+'</small></div>'+action+'</div>';
let selected=new URLSearchParams(location.search).get('plano'),mode='login';
function render(message=''){
 const db=readClub(),p=current(),s=subscription(p),plan=db.plans.find(x=>x.id===selected&&x.enabled);
 $('#notice').textContent=message;
 if(!p){
 const newUser=mode==='new';
 view.innerHTML=`<div class="member-grid"><section class="member-box"><h1>${newUser?'Criar conta':'Minha conta'}</h1>
 ${plan?row(plan.name,money(plan.price)+' por mês · Entre para continuar'):''}
 <p class="member-muted">Use um e-mail fictício. Nesta demonstração, qualquer pessoa neste aparelho pode abrir os perfis salvos.</p>
 <form id="account">${newUser?'<label>Nome<input name="customer" required maxlength="70" minlength="2" placeholder="Lucas Silva" autocomplete="off"></label>':''}
 <label>E-mail de teste<input name="email" type="email" required maxlength="100" placeholder="lucas@example.com" autocomplete="off"></label>
 <div class="cluster"><button class="member-button">${newUser?'Criar e entrar':'Entrar'}</button>${button('switch',newUser?'Já tenho conta':'Criar conta')}</div></form>
 <p class="member-kicker" style="margin-top:26px">Acesso rápido</p>
 <div class="cluster">${button('guest','Cliente sem plano')}${button('member','Assinante ativo')}</div>
 ${profiles().map(x=>row(x.name,x.email,button('enter/'+x.id,'Entrar'))).join('')}</section>
 <aside class="member-plan-card cover">${badge}<h2>Seu corte em dia,<br>mês após mês.</h2></aside></div>`;
 return
 }
 const mine=db.subscriptions.filter(x=>x.profileId===p.id),st=s&&statusOf(s);
 const active=st==='active',due=st==='pending'||st==='overdue';
 const payments=db.payments.filter(x=>mine.some(y=>y.id===x.subscriptionId));
 const visits=db.uses.filter(x=>mine.some(y=>y.id===x.subscriptionId));
 const bookings=readDemoBookings().filter(x=>x.profileId===p.id).sort((a,b)=>b.starts_at.localeCompare(a.starts_at));
 const service=active?'agendar.html?servico='+serviceId(s):'agendar.html';
 const methods='<label>Forma de pagamento<select id="method">'+METHODS.map(m=>'<option '+(s?.method===m?'selected':'')+'>'+m+'</option>').join('')+'</select></label>';
 const card=s||plan;
 view.innerHTML=`<div class="line" style="border:0"><div><h1>Olá, <em>${esc(p.name.split(' ')[0])}.</em></h1><small>${esc(p.email)}</small></div>${button('out','Sair da conta')}</div>
 <div class="member-grid"><article class="member-plan-card">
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
 <section class="member-box"><h2>Meus horários</h2>${bookings.map(b=>{
 const status=normalizedStatus(b),open=['pending','confirmed'].includes(status)&&Date.parse(b.starts_at)>Date.now();
 const label={pending:'Aguardando confirmação',confirmed:'Confirmado',completed:'Concluído',cancelled:'Cancelado'}[status];
 return row(b.service_name+' · '+b.professional_name,new Date(b.starts_at).toLocaleString('pt-BR',{timeZone:'America/Recife',dateStyle:'short',timeStyle:'short'})+' · '+label+(b.clubRef?' · Clube':' · Avulso'),open?'<div class="cluster">'+(status==='pending'?button('confirm/'+b.id,'Confirmar presença'):'')+button('remove/'+b.id,'Cancelar horário')+'</div>':'')
 }).join('')||'<p class="member-muted">Nenhum agendamento neste perfil.</p>'}</section>
 <section class="member-box"><h2>Histórico</h2>
 <details><summary>Pagamentos simulados (${payments.length})</summary>${payments.map(x=>row(x.planName,dateLabel(x.paidAt)+' · '+x.method,money(x.amount))).join('')||'Sem pagamentos.'}</details>
 <details><summary>Usos registrados pela equipe (${visits.length})</summary>${visits.map(x=>row(x.service,dateLabel(x.day)+' · '+x.professional)).join('')||'Nenhum uso registrado.'}</details>
 ${mine.filter(x=>x.status==='cancelled').map(x=>row(x.plan.name,x.reference+' · Cancelada')).join('')}</section>`;
}
function notify(msg){$('#notice').textContent=msg;$('#notice').scrollIntoView({block:'nearest'})}
function reset(){selected=null;history.replaceState(null,'','minha-conta.html')}
function transition(msg){render(msg);window.scrollTo(0,0)}
view.onsubmit=e=>{
 e.preventDefault();const data=new FormData(e.target),email=data.get('email').trim().toLowerCase();
 try{if(mode==='new')signup(data.get('customer'),email);
 else{const p=profiles().find(x=>x.email===email);if(!p)throw Error('Perfil não encontrado. Clique em Criar conta.');enter(p.id)}
 transition()}catch(err){notify(err.message)}
};
function purchase(p,id,method){return createSubscription({name:p.name,profileId:p.id,planId:id,method})}
view.onclick=e=>{
 const btn=e.target.closest('[data-do]');if(!btn)return;
 const [action,id]=btn.dataset.do.split('/'),p=current(),s=subscription(p),method=$('#method')?.value;
 try{
 if(action==='switch'){mode=mode==='new'?'login':'new';render();return}
 if(action==='out'){reset();enter(null);mode='login';transition();return}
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
