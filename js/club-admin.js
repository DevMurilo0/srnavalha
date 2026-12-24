import {CLUB_KEY,readClub,createSubscription,confirmPayment,setSubscriptionStatus,registerUse,editPlan,statusOf,STATUS_NAMES,METHODS,money,dateLabel,today} from './club-local.js?v=1';
import professionals from './data/professionals.js';
const $=s=>document.querySelector(s);
const h=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
const btn=(text,fn,cls='club-secondary')=>{const b=h('button',cls,text);b.type='button';b.onclick=fn;return b};
const field=(name,node)=>{const l=h('label','',name);l.append(node);return l};
function select(name,items,value){
 const s=h('select');s.name=name;
 for(const [id,label] of items){const o=h('option','',label);o.value=id;s.append(o)}
 if(value!==undefined)s.value=value;return s;
}
function input(name,type,value='',props={}){
 const i=h('input');i.name=name;i.type=type;i.value=value;Object.assign(i,props);return i;
}
let activeTab='subscriptions',query='',filter='all',ready=false;
let panel,dialog,title,body;
const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function say(message){$('#club-admin-message').textContent=message}
function modal(heading,content){
 title.textContent=heading;body.replaceChildren(content);if(!dialog.open)dialog.showModal();
}
function createForm(fields,label,submit){
 const form=h('form','club-form'),error=h('p','club-error');error.setAttribute('role','alert');
 const action=h('button','club-primary',label);action.type='submit';form.append(...fields,error,action);
 form.onsubmit=e=>{e.preventDefault();if(!form.reportValidity())return;try{const msg=submit(Object.fromEntries(new FormData(form)));dialog.close();say(msg||'Alteração registrada.');renderClubAdmin()}catch(err){error.textContent=err.message}};
 return form;
}
function createNew(){
 const db=readClub();if(!db.plans.some(p=>p.enabled)){say('Ative um plano antes de cadastrar um assinante.');return}
 modal('Novo assinante de teste',createForm([
  field('Nome fictício',input('name','text','',{required:true,minLength:2,maxLength:70})),
  field('Plano',select('planId',db.plans.filter(p=>p.enabled).map(p=>[p.id,p.name+' · '+money(p.price)]))),
  field('Forma de pagamento',select('method',METHODS.map(m=>[m,m])))
 ],'Cadastrar solicitação',data=>{createSubscription(data);return 'Assinante cadastrado. Confirme o pagamento para ativar.'}));
}
function payment(sub){
 const intro=h('div','club-checkout-summary');intro.append(h('strong','',sub.name),h('span','',sub.plan.name+' · '+money(sub.plan.price)),h('p','','Registro simulado. Nenhum valor será cobrado.'));
 modal(statusOf(sub)==='active'?'Renovar assinatura':'Confirmar pagamento',createForm([intro,field('Forma de pagamento',select('method',METHODS.map(m=>[m,m]),sub.method))],'Confirmar pagamento simulado',data=>{confirmPayment(sub.id,data.method);return 'Pagamento simulado registrado. Assinatura atualizada.'}));
}
function confirmAction(sub,action,label,message){
 const intro=h('p','',message+' '+sub.name+'? Nenhuma cobrança real será alterada.');
 modal(label,createForm([intro],label,()=>{setSubscriptionStatus(sub.id,action);return 'Situação da assinatura atualizada.'}));
}
function usage(sub){
 modal('Registrar atendimento',createForm([
  h('p','',sub.name+' · '+sub.plan.service+' · '+dateLabel(today())),
  field('Profissional',select('professional',professionals.map(p=>[p.name,p.name]))),
  h('p','cl-muted','A utilização será registrada no plano demonstrativo, sem criar ou alterar um agendamento.')
 ],'Registrar utilização',data=>{registerUse(sub.id,data.professional);return 'Atendimento registrado.'}));
}
function edit(p){
 modal('Editar '+p.name,createForm([
  field('Mensalidade (R$)',input('price','number',(p.price/100).toFixed(2),{required:true,min:0.01,max:10000,step:0.01})),
  field('Disponibilidade',select('enabled',[['yes','Disponível para contratar'],['no','Oculto da vitrine']],p.enabled?'yes':'no')),
  h('p','cl-muted','A alteração será usada em novas contratações deste navegador. As assinaturas existentes mantêm seu valor.')
 ],'Salvar alterações',data=>{editPlan(p.id,{price:Math.round(Number(data.price)*100),enabled:data.enabled==='yes'});return 'Plano atualizado na vitrine de teste.'}));
}
function details(sub,db){
 const section=h('div','club-details'),st=statusOf(sub);
 section.append(h('strong','',sub.name),h('span','club-status '+st,STATUS_NAMES[st]),h('p','',sub.reference+' · '+sub.plan.name),h('p','',money(sub.plan.price)+' / mês · Uso ilimitado de segunda a sexta'),h('p','','Ativação: '+dateLabel(sub.validFrom)+' · Vencimento: '+dateLabel(sub.validUntil)));
 const payments=db.payments.filter(x=>x.subscriptionId===sub.id),uses=db.uses.filter(x=>x.subscriptionId===sub.id);
 section.append(h('h3','','Pagamentos'),...payments.map(x=>h('p','club-detail-row',dateLabel(x.paidAt)+' · '+money(x.amount)+' · '+x.method)));
 if(!payments.length)section.append(h('p','cl-muted','Nenhum pagamento registrado.'));
 section.append(h('h3','','Atendimentos'),...uses.map(x=>h('p','club-detail-row',dateLabel(x.day)+' · '+x.service+' · '+x.professional)));
 if(!uses.length)section.append(h('p','cl-muted','Nenhum atendimento registrado.'));
 modal('Detalhes da assinatura',section);
}
function subscriptionRow(sub,db){
 const st=statusOf(sub),row=h('article','club-admin-row'),customer=h('div','club-customer');
 customer.append(h('strong','',sub.name),h('small','',sub.reference),h('small','',sub.plan.name));
 const financial=h('div','club-row-value');financial.append(h('strong','',money(sub.plan.price)),h('small','',sub.validUntil?'Vence '+dateLabel(sub.validUntil):'Sem pagamento'));
 const status=h('div','club-row-state');status.append(h('span','club-status '+st,STATUS_NAMES[st]),h('small','',db.uses.filter(u=>u.subscriptionId===sub.id).length+' atendimento(s)'));
 const actions=h('div','club-row-actions');
 if(['pending','overdue','active'].includes(st))actions.append(btn(st==='active'?'Renovar':'Confirmar pagamento',()=>payment(sub),'club-primary'));
 if(st==='active')actions.append(btn('Registrar atendimento',()=>usage(sub)));
 const more=h('details','club-more'),summary=h('summary','','Mais ações');more.append(summary,btn('Ver detalhes',()=>details(sub,db)));
 if(st==='active')more.append(btn('Pausar',()=>confirmAction(sub,'pause','Pausar assinatura','Deseja pausar a assinatura de')));
 if(st==='paused')more.append(btn('Retomar',()=>confirmAction(sub,'resume','Retomar assinatura','Deseja retomar a assinatura de')));
 if(st!=='cancelled')more.append(btn('Cancelar',()=>confirmAction(sub,'cancel','Cancelar assinatura','Deseja cancelar a assinatura de')));
 actions.append(more);row.append(customer,financial,status,actions);return row;
}
export function renderClubAdmin(){
 if(!ready||$('#dashboard').hidden)return;
 try{
  const db=readClub(),active=db.subscriptions.filter(s=>statusOf(s)==='active'),pending=db.subscriptions.filter(s=>['pending','overdue'].includes(statusOf(s)));
  $('#club-admin-stats').replaceChildren(...[['Ativas',active.length],['Pendências',pending.length],['Recebido neste mês',money(db.payments.filter(p=>p.paidAt.slice(0,7)===today().slice(0,7)).reduce((n,p)=>n+p.amount,0))]].map(([label,value])=>{const c=h('div','club-stat');c.append(h('span','',label),h('strong','',value));return c}));
  const count=$('#club-nav-count');count.textContent=String(pending.length);count.classList.toggle('is-zero',!pending.length);
  panel.querySelectorAll('[data-club-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.clubTab===activeTab)));
  $('#club-admin-filters').hidden=activeTab!=='subscriptions';
  $('#club-new-subscriber').hidden=activeTab!=='subscriptions';
  const list=$('#club-admin-list');list.replaceChildren();
  if(activeTab==='subscriptions'){
   const matching=db.subscriptions.filter(s=>(filter==='all'||statusOf(s)===filter)&&fold(s.name+' '+s.reference+' '+s.plan.name).includes(fold(query)));
   list.append(...matching.map(s=>subscriptionRow(s,db)));
   if(!matching.length)list.append(h('p','cl-empty',db.subscriptions.length?'Nenhum assinante corresponde aos filtros.':'Nenhum assinante. Cadastre um cliente de teste ou simule uma contratação na vitrine.'));
  }else if(activeTab==='plans'){
   list.append(...db.plans.map(p=>{const row=h('article','club-admin-row club-plan-row'),main=h('div','club-customer');main.append(h('strong','',p.name),h('small','',p.service+' · '+p.minutes+' min · Segunda a sexta'),h('small','','Uso ilimitado · 100% de cobertura'));row.append(main,h('strong','',money(p.price)+' / mês'),h('span','club-status '+(p.enabled?'active':'paused'),p.enabled?'Disponível':'Oculto'),btn('Editar plano',()=>edit(p)));return row}));
  }else{
   const pendingRows=db.subscriptions.filter(s=>['pending','overdue'].includes(statusOf(s)));
   if(pendingRows.length){list.append(h('h3','club-list-heading','Pagamentos pendentes'),...pendingRows.map(s=>subscriptionRow(s,db)))}
   list.append(h('h3','club-list-heading','Pagamentos registrados'));
   for(const p of db.payments){const row=h('article','club-admin-row'),info=h('div','club-customer');info.append(h('strong','',p.name),h('small','',p.planName));row.append(info,h('strong','',money(p.amount)),h('span','',dateLabel(p.paidAt)),h('span','club-status active',p.method));list.append(row)}
   if(!db.payments.length)list.append(h('p','cl-empty','Nenhum pagamento simulado registrado.'));
  }
 }catch(err){say(err.message)}
}
export function initClubAdmin(){
 if(ready)return;panel=$('#club-view');if(!panel)return;
 dialog=$('#club-admin-dialog');title=$('#club-admin-dialog-title');body=$('#club-admin-dialog-body');ready=true;
 panel.querySelectorAll('[data-club-tab]').forEach(b=>b.onclick=()=>{activeTab=b.dataset.clubTab;renderClubAdmin()});
 $('#club-admin-search').oninput=e=>{query=e.target.value;renderClubAdmin()};
 $('#club-admin-status').onchange=e=>{filter=e.target.value;renderClubAdmin()};
 $('#club-new-subscriber').onclick=createNew;
 dialog.querySelector('.club-close').onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
 addEventListener('storage',e=>{if(e.key===CLUB_KEY)renderClubAdmin()});addEventListener('clubchange',renderClubAdmin);
 addEventListener('pageshow',renderClubAdmin);
}
