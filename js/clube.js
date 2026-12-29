import {CLUB_KEY,readClub,createSubscription,statusOf,STATUS_NAMES,money,dateLabel} from './club-local.js?v=1';
const $=s=>document.querySelector(s);
const h=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
const dialog=$('#cl-checkout'),form=$('#cl-checkout-form');
let chosen=null;
function openPlan(id){
 const plan=readClub().plans.find(p=>p.id===id&&p.enabled);if(!plan)return;
 chosen=id;form.reset();$('#cl-checkout-error').textContent='';
 $('#cl-checkout-plan').replaceChildren(h('strong','',plan.name),h('span','',money(plan.price)+' / mês'),h('p','','Uso ilimitado · Segunda a sexta · '+plan.minutes+' min por atendimento'));
 dialog.showModal();form.elements.name.focus();
}
function render(){
 try{
  const db=readClub(),available=db.plans.filter(p=>p.enabled);
  $('#cl-plans').replaceChildren(...available.map(p=>{
   const card=h('article','cl-plan'+(p.id==='cabelo-barba'?' cl-plan-dark':''));
   const head=h('div','cl-plan-top'),img=h('img','cl-plan-emblem');img.src='https://s3-sa-east-1.amazonaws.com/img-appbarber-appbeleza/srnavala-pqjj/68ded7f2773f4.png';img.alt='';img.loading='lazy';img.onerror=()=>{img.hidden=true};
   head.append(img);card.append(head,h('h3','',p.name));
   const value=h('div','cl-plan-price');value.append(h('strong','',money(p.price)),h('span','','/mês'));card.append(value,h('p','cl-plan-service',p.service+' · '+p.minutes+' min'));
   const list=h('ul','cl-benefits');for(const t of ['Uso ilimitado','100% de cobertura do serviço','Segunda a sexta-feira'])list.append(h('li','',t));card.append(list);
   const btn=h('button','club-primary','Escolher plano →');btn.type='button';btn.onclick=()=>openPlan(p.id);card.append(btn);return card;
  }));
  if(!available.length)$('#cl-plans').append(h('p','cl-muted','Nenhum plano disponível no momento.'));
  $('#cl-mine').replaceChildren(...db.subscriptions.map(s=>{
   const card=h('article','cl-membership'),top=h('div','cl-member-top'),st=statusOf(s);
   top.append(h('strong','',s.plan.name),h('span','club-status '+st,STATUS_NAMES[st]));card.append(top,h('p','cl-muted',s.name+' · '+s.reference),h('p','',money(s.plan.price)+' / mês · '+(s.validUntil?'Renovação: '+dateLabel(s.validUntil):'Pagamento ainda não confirmado')));
   const uses=db.uses.filter(u=>u.subscriptionId===s.id);card.append(h('p','cl-muted','Utilizações registradas: '+uses.length+(st==='active'?' · Benefício ilimitado':'') ));
   if(uses.length){const details=h('details','cl-history'),summary=h('summary','','Atendimentos registrados');details.append(summary);for(const u of uses)details.append(h('p','',dateLabel(u.day)+' · '+u.service+' · '+u.professional));card.append(details)}
   return card;
  }));
  if(!db.subscriptions.length)$('#cl-mine').append(h('p','cl-empty','Nenhuma assinatura de teste. Escolha um plano para começar.'));
 }catch(e){$('#cl-feedback').textContent=e.message}
}
$('.club-close').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
form.addEventListener('submit',e=>{
 e.preventDefault();if(!form.reportValidity())return;
 try{const s=createSubscription({planId:chosen,name:form.elements.name.value,method:form.elements.method.value});dialog.close();$('#cl-feedback').textContent='Solicitação '+s.reference+' criada. Confirme o pagamento em modo de teste no painel da equipe.';render();$('#minhas-assinaturas').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
 catch(err){$('#cl-checkout-error').textContent=err.message}
});
addEventListener('clubchange',render);addEventListener('storage',e=>{if(e.key===CLUB_KEY)render()});addEventListener('pageshow',render);
render();
const preselected=new URLSearchParams(location.search).get('plano');if(preselected)openPlan(preselected);
