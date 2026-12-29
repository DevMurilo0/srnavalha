import {readClub,statusOf,STATUS_NAMES,money,dateLabel,nextMonth,today} from './club-local.js?v=1';
const KEY='srnavalha:conta-demo:v1';
const $=s=>document.querySelector(s);
const example={id:'example',name:'Cliente de demonstração',status:'active',plan:{name:'Cabelo + Barba',service:'Corte e barba',price:14990},validUntil:nextMonth(today())};
function text(sel,value){$(sel).textContent=value}
function render(){
 const active=localStorage.getItem(KEY)==='example';
 $('#member-welcome').hidden=active;$('#member-dashboard').hidden=!active;
 if(!active)return;
 let sub=example,uses=[];
 try{const db=readClub();const found=db.subscriptions.find(s=>statusOf(s)==='active');if(found){sub=found;uses=db.uses.filter(u=>u.subscriptionId===sub.id)}}catch{}
 const status=statusOf(sub);
 text('#member-name',sub.name.split(/\s+/)[0]);text('#member-status',STATUS_NAMES[status]||'Em análise');
 $('#member-status').className='member-pill '+status;
 text('#member-plan',sub.plan.name);text('#member-description',sub.plan.service+' · segunda a sexta');
 text('#member-price',money(sub.plan.price));text('#member-renewal',dateLabel(sub.validUntil));
 text('#member-payment',status==='active'?'Confirmado · simulado':'Aguardando · simulado');text('#member-benefit',sub.plan.service+' incluído no plano');
 const history=$('#member-history');history.replaceChildren();
 if(uses.length){uses.slice(0,4).forEach(use=>{const row=document.createElement('p');row.className='member-history-row';row.textContent=dateLabel(use.day)+' · '+use.service+' · '+use.professional;history.append(row)})}
 else {const empty=document.createElement('p');empty.className='member-muted';empty.textContent='Nenhum atendimento registrado nesta demonstração.';history.append(empty)}
}
$('#open-example').addEventListener('click',()=>{localStorage.setItem(KEY,'example');render();$('#member-dashboard').scrollIntoView({block:'start'});});
$('#close-example').addEventListener('click',()=>{localStorage.removeItem(KEY);render();$('#open-example').focus()});
window.addEventListener('storage',render);window.addEventListener('pageshow',render);render();
