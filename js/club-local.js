// Demonstration only. No real payment, customer account or remote database.
export const CLUB_KEY='srnavalha:clube-demo:v1';
export const SOURCE='https://sites.appbarber.com.br/srnavala-pqjj';
export const DEFAULT_PLANS=Object.freeze([
 {id:'corte',name:'Assinatura corte',price:7990,service:'Corte',serviceId:'assinatura-corte',minutes:30,tool:'tesoura',enabled:true},
 {id:'barba',name:'Assinatura barba',price:8990,service:'Barba',serviceId:'assinatura-barba',minutes:30,tool:'navalha',enabled:true},
 {id:'cabelo-barba',name:'Assinatura cabelo & barba',price:14990,service:'Corte + barba',serviceId:'assinatura-corte-barba',minutes:45,tool:'maquina',enabled:true}
]);
export const METHODS=['Pix simulado','Cartão simulado','Presencial simulado'];
export const STATUS_NAMES={pending:'Aguardando pagamento',active:'Ativa',overdue:'Vencida',paused:'Pausada',cancelled:'Cancelada'};
export const money=cents=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100);
export function today(date=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Recife',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
 return ['year','month','day'].map(k=>parts.find(x=>x.type===k).value).join('-');
}
export const dateLabel=value=>value?new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(value+'T12:00:00Z')):'—';
export function nextMonth(value){
 const [y,m,d]=value.split('-').map(Number),target=new Date(Date.UTC(y,m,1,12));
 const last=new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0)).getUTCDate();
 target.setUTCDate(Math.min(d,last));return target.toISOString().slice(0,10);
}
export function readClub(){
 const raw=localStorage.getItem(CLUB_KEY);
 if(!raw)return {plans:DEFAULT_PLANS.map(p=>({...p})),subscriptions:[],payments:[],uses:[]};
 const db=JSON.parse(raw);
 if(!['plans','subscriptions','payments','uses'].every(k=>Array.isArray(db[k])))throw Error('Os dados de demonstração não puderam ser lidos.');
 return db;
}
function change(fn){const db=readClub(),out=fn(db);localStorage.setItem(CLUB_KEY,JSON.stringify(db));window.dispatchEvent(new Event('clubchange'));return out}
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2,12);
const find=(db,id)=>{const sub=db.subscriptions.find(x=>x.id===id);if(!sub)throw Error('Assinatura não encontrada.');return sub};
export function statusOf(sub,day=today()){
 if(sub.status!=='active')return sub.status;
 return sub.validUntil&&sub.validUntil>day?'active':'overdue';
}
export function createSubscription({planId,name,method,profileId=null}){
 return change(db=>{
  if(profileId&&db.subscriptions.some(s=>s.profileId===profileId&&s.status!=="cancelled"))throw Error("Você já tem uma assinatura em andamento.");
  const plan=db.plans.find(p=>p.id===planId&&p.enabled);
  if(!plan)throw Error('Este plano não está disponível.');
  const customer=String(name||'').trim();if(customer.length<2||customer.length>70)throw Error('Informe um nome fictício válido.');
  if(!METHODS.includes(method))throw Error('Escolha uma forma de pagamento simulada.');
  const id=uid(),sub={id,profileId,reference:'CL-'+id.slice(0,8).toUpperCase(),name:customer,plan:{...plan},method,status:'pending',createdAt:today(),validFrom:null,validUntil:null};
  db.subscriptions.unshift(sub);return sub;
 });
}
export function confirmPayment(id,method){
 return change(db=>{
  const sub=find(db,id),status=statusOf(sub);
  if(!['pending','overdue','active'].includes(status))throw Error('Retome a assinatura antes de registrar um pagamento.');
  if(!METHODS.includes(method))throw Error('Forma de pagamento inválida.');
  const day=today(),from=status==='active'?sub.validUntil:day,until=nextMonth(from);
  db.payments.unshift({id:uid(),subscriptionId:id,name:sub.name,planName:sub.plan.name,amount:sub.plan.price,method,paidAt:day,from,until});
  sub.method=method;sub.status='active';if(status!=='active')sub.validFrom=from;sub.validUntil=until;return sub;
 });
}
export function setSubscriptionStatus(id,action){
 return change(db=>{
  const sub=find(db,id),status=statusOf(sub);
  if(action==='pause'&&status==='active')sub.status='paused';
  else if(action==='resume'&&status==='paused')sub.status='active';
  else if(action==='cancel'&&status!=='cancelled')sub.status='cancelled';
  else throw Error('Ação indisponível para esta assinatura.');
  return sub;
 });
}
export function registerUse(id,professional){
 return change(db=>{
  const sub=find(db,id),day=today(),weekday=new Date(day+'T12:00:00Z').getUTCDay();
  if(statusOf(sub,day)!=='active'||day<sub.validFrom)throw Error('A assinatura precisa estar ativa.');
  if(weekday<1||weekday>5)throw Error('Este plano só pode ser utilizado de segunda a sexta.');
  if(!String(professional||'').trim())throw Error('Selecione um profissional.');
  const item={id:uid(),subscriptionId:id,service:sub.plan.service,professional,day,createdAt:new Date().toISOString()};
  db.uses.unshift(item);return item;
 });
}
export function editPlan(id,{price,enabled}){
 return change(db=>{
  const plan=db.plans.find(p=>p.id===id);
  if(!plan||!Number.isInteger(price)||price<1||price>1000000)throw Error('Informe um valor válido.');
  plan.price=price;plan.enabled=Boolean(enabled);return plan;
 });
}
export function planByService(id){return DEFAULT_PLANS.find(p=>p.serviceId===id)}
