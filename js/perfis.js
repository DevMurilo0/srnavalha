import {readClub,statusOf} from './club-local.js?v=2';
const key='sn:perfis:1', session='sn:perfil:1';
export const profiles=()=>JSON.parse(localStorage.getItem(key)||'[]');
export const current=()=>profiles().find(p=>p.id===localStorage.getItem(session));
export function enter(id){if(id)localStorage.setItem(session,id);else localStorage.removeItem(session)}
export function signup(name,email,provider="email"){
 name=name.trim();email=email.trim().toLowerCase();
 if(name.length<2||name.length>70)throw Error('Confira o nome.');
 if(profiles().some(p=>p.email===email))throw Error('Esse e-mail já foi cadastrado. Use Entrar.');
 const p={id:crypto.randomUUID(),name,email,provider};
 localStorage.setItem(key,JSON.stringify([...profiles(),p]));enter(p.id);return p;
}
export function subscription(p=current()){
 return p&&readClub().subscriptions.find(s=>s.profileId===p.id&&statusOf(s)!=='cancelled')
}
export const serviceId=s=>({corte:'cortee',barba:'barba-simples','cabelo-barba':'comb-cort-barb-simples'})[s?.plan.id];
export function covered(s,id,date){
 if(!s||serviceId(s)!==id||statusOf(s)!=='active'||!date)return false;
 const d=new Date(date+'T12:00:00Z').getUTCDay();
 return d>0&&d<6&&date>=s.validFrom&&date<s.validUntil
}
export function updateProfile(name,phone){
 const p=current();if(!p)throw Error('Entre na conta.');
 name=String(name).trim();phone=String(phone).replace(/\D/g,'');
 if(name.length<2||name.length>70)throw Error('Confira o nome.');
 if(phone&&!/^\d{10,11}$/.test(phone))throw Error('Confira o telefone fictício com DDD.');
 const next={...p,name,phone};localStorage.setItem(key,JSON.stringify(profiles().map(x=>x.id===p.id?next:x)));return next
}
