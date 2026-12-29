import {current,subscription} from './perfis.js';
import {readClub,money,statusOf,STATUS_NAMES} from './club-local.js?v=2';
const $=s=>document.querySelector(s);
const h=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
function openPlan(id){location.assign('minha-conta.html?plano='+encodeURIComponent(id))}
function render(){
 try{
 const sub=subscription(current());
 $('#cl-feedback').textContent=sub?sub.plan.name+' · '+STATUS_NAMES[statusOf(sub)]:'';
 const db=readClub(),available=db.plans.filter(p=>p.enabled);
  $('#cl-plans').replaceChildren(...available.map(p=>{
   const card=h('article','cl-plan'+(p.id==='cabelo-barba'?' cl-plan-dark':''));
   const head=h('div','cl-plan-top'),img=h('img','cl-plan-emblem');img.src='assets/images/the-cut/portfolio/'+({corte:'cachos',barba:'contorno','cabelo-barba':'volume-480'})[p.id]+'.webp';img.alt='';img.loading='lazy';img.onerror=()=>{img.hidden=true};
   head.append(img);card.append(head,h('h3','',p.name));
   const value=h('div','cl-plan-price');value.append(h('strong','',money(p.price)),h('span','','/mês'));card.append(value,h('p','cl-plan-service',p.service+' · '+p.minutes+' min'));
   const list=h('ul','cl-benefits');for(const t of ['Uso ilimitado','100% de cobertura do serviço','Segunda a sexta-feira'])list.append(h('li','',t));card.append(list);
   const btn=h('button','club-primary',sub?(sub.plan.id===p.id?'Gerenciar plano →':'Ver minha assinatura →'):'Escolher plano →');btn.type='button';btn.onclick=()=>sub?location.assign("minha-conta.html"):openPlan(p.id);card.append(btn);return card;
  }));
  if(!available.length)$('#cl-plans').append(h('p','cl-muted','Nenhum plano disponível no momento.'));
  
 }catch(e){$('#cl-feedback').textContent=e.message}
}
addEventListener('storage',render);addEventListener('pageshow',render);
render();
const id=new URLSearchParams(location.search).get('plano');
if(id&&readClub().plans.some(p=>p.enabled&&p.id===id))location.replace('minha-conta.html?plano='+encodeURIComponent(id))
