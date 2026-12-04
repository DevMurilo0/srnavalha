import {createHash} from 'node:crypto';
import {redis,listBookings} from './booking-server.js';

const INDEX='srn:wa:inbox';
const TTL=30*86400;
const key=id=>'srn:wa:inbox:'+id;
export const inboxConfigured=()=>Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID&&process.env.WHATSAPP_APP_SECRET&&process.env.WHATSAPP_VERIFY_TOKEN);

// Only conversations from registered customers are collected. Free text never changes attendance.
export async function saveIncomingMessage(message){
 const phone=String(message?.from||'').replace(/\D/g,'');
 const messageId=String(message?.id||'');
 if(!/^55\d{10,11}$/.test(phone)||!/^wamid\.[\w+/=.-]{1,500}$/.test(messageId))return false;
 const booking=(await listBookings()).filter(b=>b.customer_phone===phone)
  .sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at))[0];
 if(!booking)return false;
 const types={audio:'Áudio recebido',image:'Imagem recebida',video:'Vídeo recebido',document:'Documento recebido',sticker:'Figurinha recebida',location:'Localização recebida',contacts:'Contato recebido',reaction:'Reação recebida'};
 const type=String(message.type||'');
 const body=type==='text'?String(message.text?.body||'').trim():types[type];
 if(!body)return false;
 const id=createHash('sha256').update(messageId).digest('hex');
 const rawTime=Number(message.timestamp)*1000;
 const now=Date.now();
 const at=Number.isFinite(rawTime)&&rawTime>0&&rawTime<=now+300000?rawTime:now;
 if(at<now-TTL*1000)return false;
 const item={id,customer_name:booking.customer_name,customer_phone:phone,message:body.slice(0,4096),message_type:type,responded_at:new Date(at).toISOString(),confirmation_channel:'whatsapp_message'};
 // The stable message ID makes webhook retries idempotent, including partial writes.
 await redis('SET',key(id),JSON.stringify(item),'EX',String(TTL));
 await redis('ZADD',INDEX,String(at),id);
 await redis('ZREMRANGEBYSCORE',INDEX,'-inf',String(now-TTL*1000));
 return true;
}
export async function listIncomingMessages(){
 const ids=await redis('ZREVRANGE',INDEX,'0','199');
 if(!ids?.length)return [];
 const raw=await redis('MGET',...ids.map(key));
 return raw.filter(Boolean).map(v=>{try{return JSON.parse(v)}catch{return null}}).filter(v=>v?.confirmation_channel==='whatsapp_message');
}
