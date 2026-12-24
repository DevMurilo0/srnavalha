import {initServiceObjects} from './service-objects.js';
/* The Cut — functional interaction layer. Native links and content remain
 * operable without this enhancement; data is supplied by the existing modules. */
import professionals from '../data/professionals.js';
import services from '../data/services.js';
import products from '../data/products.js';
import {initEditorialMotion,settleEditorialMotion} from './motion.js?v=20261204-menu-map';

const $=(selector,root=document)=>root.querySelector(selector);
const $$=(selector,root=document)=>[...root.querySelectorAll(selector)];
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const motion=()=>!reduce.matches;
const on=(node,type,handler,opts)=>node?.addEventListener(type,handler,opts);

function initMobileMenu(){
 const menu=$('.mobile-menu');if(!menu)return;
 const summary=$('summary',menu),nav=$('nav',menu);
 if(!summary||!nav)return;
 const mobile=matchMedia('(max-width:850px)');
 let open=menu.open,transition=null,serial=0;
 const sync=()=>{
  menu.classList.toggle('is-expanded',open);
  summary.setAttribute('aria-label',open?'Fechar menu':'Abrir menu');
  summary.setAttribute('aria-expanded',String(open));
  nav.inert=!open;
 };
 function setOpen(next,{focus=false}={}){
  if(next===open)return;
  const token=++serial;
  const current=menu.open?{opacity:getComputedStyle(nav).opacity,transform:getComputedStyle(nav).transform}:null;
  transition?.cancel();open=next;
  if(next)menu.open=true;
  sync();
  if(focus)summary.focus({preventScroll:true});
  if(!motion()||!mobile.matches||!nav.animate){menu.open=next;return;}
  const from=current||{opacity:0,transform:'translate3d(0,-12px,0) scale(.985)'};
  transition=nav.animate([from,next?{opacity:1,transform:'translate3d(0,0,0) scale(1)'}:{opacity:0,transform:'translate3d(0,-12px,0) scale(.985)'}],{duration:next?300:230,easing:next?'cubic-bezier(.22,1,.36,1)':'cubic-bezier(.4,0,1,1)',fill:'both'});
  transition.id='mobile-menu-transition';
  transition.finished.then(()=>{if(token!==serial)return;if(!open)menu.open=false;transition.cancel();transition=null;}).catch(()=>{});
 }
 summary.addEventListener('click',event=>{event.preventDefault();setOpen(!open);});
 $$('a',menu).forEach(link=>on(link,'click',()=>setOpen(false)));
 on(document,'pointerdown',event=>{if(open&&!menu.contains(event.target))setOpen(false);});
 on(document,'keydown',event=>{if(event.key==='Escape'&&open){event.preventDefault();setOpen(false,{focus:true});}});
 mobile.addEventListener('change',()=>{serial++;transition?.cancel();transition=null;open=false;menu.open=false;sync();});
 reduce.addEventListener('change',()=>{if(reduce.matches){serial++;transition?.cancel();transition=null;menu.open=open;sync();}});
 sync();
}

function initLocationMap(){
 const panel=$('.map-panel');if(!panel)return;
 const frame=$('iframe',panel),retry=$('.map-retry',panel),status=$('.map-status',panel);
 if(!frame||!retry||!status)return;
 const original=frame.src;
 const alternate='https://maps.google.com/maps?q='+encodeURIComponent('Sr. Navalha Barbearia, Av. Governador Agamenon Magalhães, 349, Gravatá, PE')+'&z=17&output=embed';
 let attempt=0,timer=0,started=false;
 function wait(){clearTimeout(timer);timer=setTimeout(()=>{status.textContent='Se o mapa não aparecer, tente recarregar ou abra no Google Maps.';},9000);}
 function reload(){attempt++;status.textContent='Carregando mapa…';frame.src=attempt%2?alternate:original;wait();}
 retry.hidden=false;
 retry.addEventListener('click',reload);
 frame.addEventListener('load',()=>{clearTimeout(timer);status.textContent='';});
 frame.addEventListener('error',()=>{clearTimeout(timer);status.textContent='Mapa indisponível. Recarregue ou abra no Google Maps.';});
 if('IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>{if(!started&&entries.some(e=>e.isIntersecting)){started=true;wait();observer.disconnect();}},{rootMargin:'300px'});observer.observe(panel);}else wait();
}

function initNav(){
 const links=$$('.site-header nav a[href^="#"]');
 const sections=$$('main section[id]');
 if(!('IntersectionObserver'in window))return;
 let active='';
 const observer=new IntersectionObserver(entries=>{
  const visible=entries.filter(e=>e.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio);
  if(!visible.length)return;
  const id=visible[0].target.id;
  if(id===active)return;active=id;
  links.forEach(link=>{
   if(link.getAttribute('href')==='#'+id)link.setAttribute('aria-current','location');
   else link.removeAttribute('aria-current');
  });
 },{rootMargin:'-17% 0px -48% 0px',threshold:[0,.15,.4,.75]});
 sections.forEach(section=>observer.observe(section));
}

function initTeam(){
 const buttons=$$('.team-list button[data-person]');
 const stage=$('.portrait-stage'),name=$('#person-name'),book=$('#team-booking'),status=$('#team-status');
 if(!stage||!buttons.length)return;
 let chosen=buttons.find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.person||'eduardo';
 let serial=0;
 let bookingBounce=null,bookingVisible=false;
 // A brief attention cue, never a continuous animation or a layout shift.
 function bounceBooking(){
  if(!book||!motion()||typeof book.animate!=='function')return;
  bookingBounce?.cancel();
  bookingBounce=book.animate([
   {offset:0,transform:'translateY(0) scale(1)'},
   {offset:.3,transform:'translateY(-17px) scale(1.045)'},
   {offset:.56,transform:'translateY(0) scale(1)'},
   {offset:.74,transform:'translateY(-6px) scale(1.018)'},
   {offset:1,transform:'translateY(0) scale(1)'}
  ],{duration:650,easing:'ease-in-out'});
  bookingBounce.id='team-booking-bounce';
 }
 // Observe the button itself: on narrow screens it becomes visible below the portraits.
 if(book&&'IntersectionObserver' in window){
  const observer=new IntersectionObserver(([entry])=>{
   if(!entry.isIntersecting){bookingVisible=false;return;}
   if(entry.intersectionRatio>=.6&&!bookingVisible){
    bookingVisible=true;bounceBooking();
   }
  },{threshold:[0,.6]});
  observer.observe(book);
 }
 const cache=new Map;
 const source=person=>'assets/images/the-cut/team/'+person.id+'.webp';
 const preload=person=>{
  if(cache.has(person.id))return cache.get(person.id);
  const img=new Image();
  img.src=source(person);
  cache.set(person.id,img);
  return img;
 };
 professionals.forEach(preload);
 reduce.addEventListener('change',()=>{
  if(!reduce.matches)return;
  bookingBounce?.cancel();
  $('img',stage).forEach(img=>{
   img.getAnimations().forEach(animation=>animation.cancel());
   if(img.classList.contains('is-departing'))img.remove();
  });
 });
 async function select(id){
  const person=professionals.find(p=>p.id===id);
  if(!person||id===chosen)return;
  settleEditorialMotion(stage);
  const currentToken=++serial;
  const prepared=preload(person);
  try{await prepared.decode();}catch{
   if(!prepared.complete||prepared.naturalWidth===0){
    if(status)status.textContent='Não foi possível carregar a fotografia.';
    return;
   }
  }
  if(serial!==currentToken)return;
  // Keep the image's current computed pose when another barber is chosen mid-flight.
  // Both portraits cross the full section in one continuous, slower glide.
  const departing=$$('img.is-departing',stage); // query all exiting portraits
  if(departing.length>2)departing.slice(0,-2).forEach(img=>{img.getAnimations().forEach(a=>a.cancel());img.remove()});
  const existing=$('img.is-current',stage);
  const startTransform=existing?getComputedStyle(existing).transform:'none';
  const startOpacity=existing?getComputedStyle(existing).opacity:'1';
  existing?.getAnimations().forEach(a=>a.cancel());
  const next=document.createElement('img');
  next.src=source(person);next.alt=person.name+', profissional da Sr. Navalha';
  next.width=person.id==='damiao'?725:800;next.height=next.width;
  next.className='is-current';stage.append(next);
  if(existing)existing.classList.replace('is-current','is-departing');
  if(motion()&&typeof next.animate==='function'){
   const r=stage.getBoundingClientRect(),extra=Math.max(70,r.width*.2);
   const right=Math.ceil(innerWidth-r.left+extra),left=-Math.ceil(r.right+extra);
   const config={duration:1650,easing:'cubic-bezier(.4,.03,.19,1)',fill:'both'};
   if(existing){
    const exit=existing.animate([
     {offset:0,opacity:Number(startOpacity),transform:startTransform},
     {offset:.76,opacity:1,transform:'translate3d('+(right*.82)+'px,0,0)'},
     {offset:1,opacity:0,transform:'translate3d('+right+'px,0,0)'}
    ],config);
    exit.finished.catch(()=>{}).finally(()=>{exit.cancel();existing.remove()});
   }
   const enter=next.animate([
    {offset:0,opacity:0,transform:'translate3d('+left+'px,0,0)'},
    {offset:.24,opacity:1,transform:'translate3d('+(left*.72)+'px,0,0)'},
    {offset:.88,opacity:1,transform:'translate3d(5px,0,0)'},
    {offset:1,opacity:1,transform:'translate3d(0,0,0)'}
   ],{...config,duration:1760});
   enter.finished.catch(()=>{}).finally(()=>enter.cancel());
  }else existing?.remove();
  if(motion())$('#person-name')?.animate([
   {opacity:.3,transform:'translate3d(-12px,0,0)'},
   {opacity:1,transform:'translate3d(0,0,0)'}
  ],{duration:600,easing:'cubic-bezier(.22,1,.36,1)'});
  chosen=id;
  buttons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.person===id)));
  if(name)name.textContent=person.name;
  if(book){
   book.href='agendar.html?profissional='+encodeURIComponent(person.id);
   book.setAttribute('aria-label','Agendar com '+person.name);
   bounceBooking();
  }
  if(status)status.textContent=person.name+' selecionado';
 }
 buttons.forEach(button=>{
  on(button,'click',()=>select(button.dataset.person));
  on(button,'keydown',event=>{
   if(!['ArrowDown','ArrowUp'].includes(event.key))return;
   event.preventDefault();
   const i=buttons.indexOf(button),step=event.key==='ArrowDown'?1:-1;
   const next=buttons[(i+step+buttons.length)%buttons.length];
   next.focus();select(next.dataset.person);
  });
 });
}

function initCatalogue(type){
 const details=$(type==='service'?'.services-catalog':'.product-catalog');
 if(!details)return;
 const isProduct=type==='product';
 const input=$(isProduct?'#product-search':'#service-search',details);
 const category=isProduct?$('#product-category',details):null;
 const count=$(isProduct?'#product-count':'#service-count',details);
 const empty=$('.catalog-empty',details);
 const items=$$(isProduct?'.all-products article':'.service-index article',details);
 const allData=isProduct?products:services;
 const normalize=text=>String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 function update(){
  const query=normalize(input?.value.trim());
  const picked=category?.value||'Todos';
  let visible=0;
  for(const row of items){
   const data=allData.find(item=>item.id===(isProduct?row.dataset.product:row.dataset.service));
   const searchable=normalize([row.dataset.search,data?.name,data?.category].join(' '));
   const matches=(!query||searchable.includes(query))&&(!category||picked==='Todos'||data?.category===picked);
   row.hidden=!matches;
   if(matches)visible++;
  }
  if(count)count.textContent=visible+' de '+items.length+' '+(isProduct?'produtos':'serviços');
  if(empty)empty.hidden=visible>0;
 }
 on(input,'input',update);
 on(category,'change',update);
 on(details,'toggle',()=>{if(details.open)update()});
 update();
}


// The collection is a real exploratory surface, not a checkout.
function initProductExperience(){
 const details=$('.product-catalog');
 const grid=$('.product-catalog .all-products');
 if(!details||!grid)return;
 const summary=$('.product-catalog__trigger',details);
 // Scroll-directed editorial reveal: the hero, specimen stack and shopping-bag
 // action arrive in a deliberate sequence without blocking native disclosure.
 if(summary&&motion()&&'IntersectionObserver' in window){
  const parts=['.product-catalog__serial','.product-catalog__title','.product-catalog__lead','.product-catalog__preview','.product-catalog__trigger-icon']
   .map(selector=>$(selector,summary)).filter(Boolean);
  const revealObserver=new IntersectionObserver(entries=>{
   if(!entries.some(entry=>entry.isIntersecting))return;
   revealObserver.disconnect();
   parts.forEach((part,i)=>part.animate([
    {opacity:0,transform:'translate3d(0,32px,0)'},
    {opacity:1,transform:'translate3d(0,0,0)'}
   ],{duration:900,delay:210+i*155,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'}));
  },{threshold:.15});
  revealObserver.observe(summary);
 }
 if(summary&&motion()&&matchMedia('(hover:hover) and (pointer:fine)').matches){
  let raf=0;
  on(summary,'pointermove',event=>{
   if(raf)return;
   const bounds=summary.getBoundingClientRect();
   const x=((event.clientX-bounds.left)/bounds.width-.5)*20;
   const y=((event.clientY-bounds.top)/bounds.height-.5)*16;
   raf=requestAnimationFrame(()=>{
    raf=0;
    summary.style.setProperty('--gallery-x',x.toFixed(1)+'px');
    summary.style.setProperty('--gallery-y',y.toFixed(1)+'px');
   });
  });
  on(summary,'pointerleave',()=>{
   summary.style.setProperty('--gallery-x','0px');
   summary.style.setProperty('--gallery-y','0px');
  });
 }

 const input=$('#product-search',details);
 const category=$('#product-category',details);
 const sort=$('#product-sort',details);
 const count=$('#product-count',details);
 const empty=$('.catalog-empty',details);
 const chips=Array.from(details.querySelectorAll('.product-filter'));
 const chipTray=$('.product-catalog__filters',details);
 let lens=null;
 const moveLens=(withMotion=true)=>{
  if(!chipTray||!details.open||innerWidth<=700)return;
  const selected=chips.find(chip=>chip.getAttribute('aria-pressed')==='true');
  if(!selected)return;
  if(!lens){
   lens=document.createElement('span');
   lens.className='product-filter__lens';
   lens.setAttribute('aria-hidden','true');
   chipTray.prepend(lens);
  }
  // offsetLeft/Top stay relative to the tray even when the chips wrap.
  const initial=!chipTray.classList.contains('is-motion-ready');
  if(initial||!withMotion||!motion())lens.style.transition='none';
  else lens.style.removeProperty('transition');
  lens.style.width=selected.offsetWidth+'px';
  lens.style.height=selected.offsetHeight+'px';
  lens.style.transform=`translate3d(${selected.offsetLeft}px,${selected.offsetTop}px,0)`;
  chipTray.classList.add('is-motion-ready');
  if(initial||!withMotion)requestAnimationFrame(()=>lens?.style.removeProperty('transition'));
 };
 let categoriesRevealed=false;
 const cards=Array.from(grid.querySelectorAll('.product-card'));
 const originalOrder=new Map(cards.map((card,i)=>[card.dataset.product,i]));
 const productsById=new Map(products.map(p=>[p.id,p]));
 const simplify=text=>String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const animationAllowed=()=>motion()&&typeof Element.prototype.animate==='function';
 const appeared=new WeakSet();
 const animateCard=(card,index)=>{
  if(!animationAllowed()||!details.open)return;
  card.getAnimations().forEach(effect=>effect.cancel());
  const effect=card.animate([
   {opacity:.22,transform:'translate3d(0,24px,0) scale(.987)'},
   {opacity:1,transform:'translate3d(0,0,0) scale(1)'}
  ],{duration:680,delay:Math.min(index*52,330),fill:'backwards',easing:'cubic-bezier(.16,1,.3,1)'});
  effect.finished.catch(()=>{}).finally(()=>effect.cancel());
 };
 const observer='IntersectionObserver' in window?new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(!entry.isIntersecting)continue;
   observer.unobserve(entry.target);
   if(appeared.has(entry.target)||entry.target.hidden)continue;
   appeared.add(entry.target);
   animateCard(entry.target,[...grid.children].indexOf(entry.target)%6);
  }
 },{threshold:.05,rootMargin:'70px 0px'}):null;
 function update(animateChange=false,kind='filter'){
  const flip=animateChange&&kind==='sort'&&animationAllowed()&&details.open;
  const oldRects=new Map();
  if(flip)for(const card of cards)if(!card.hidden)oldRects.set(card,card.getBoundingClientRect());
  const query=simplify(input?.value.trim());
  const chosen=category?.value||'Todos';
  const order=sort?.value||'default';
  const reordered=[...cards].sort((a,b)=>{
   const pa=productsById.get(a.dataset.product),pb=productsById.get(b.dataset.product);
   if(order==='name')return pa.name.localeCompare(pb.name,'pt-BR');
   if(order==='price-asc'||order==='price-desc'){
    const da=Number(a.dataset.price)||0,db=Number(b.dataset.price)||0;
    return (order==='price-asc'?da-db:db-da)||originalOrder.get(a.dataset.product)-originalOrder.get(b.dataset.product);
   }
   return originalOrder.get(a.dataset.product)-originalOrder.get(b.dataset.product);
  });
  grid.append(...reordered);
  let visible=0;
  for(const card of reordered){
   const p=productsById.get(card.dataset.product);
   const matches=(!query||simplify(p.name+' '+p.category).includes(query))&&(chosen==='Todos'||p.category===chosen);
   card.hidden=!matches;
   if(matches){
    visible++;
    if(details.open){
     if(!appeared.has(card)&&observer)observer.observe(card);
     else if(animateChange&&kind!=='sort'&&visible<=9)animateCard(card,visible-1);
    }
   }else{
    observer?.unobserve(card);
    card.getAnimations().forEach(effect=>effect.cancel());
   }
  }
  chips.forEach(chip=>chip.setAttribute('aria-pressed',String(chip.dataset.category===chosen)));
  moveLens(animateChange);
  if(flip){
   // Reorder existing cards with FLIP so their former positions remain legible.
   for(const card of reordered){
    if(card.hidden||!oldRects.has(card))continue;
    const before=oldRects.get(card),after=card.getBoundingClientRect();
    const dx=before.left-after.left,dy=before.top-after.top;
    if(Math.abs(dx)+Math.abs(dy)<3)continue;
    card.getAnimations().forEach(effect=>effect.cancel());
    card.animate([
     {transform:`translate3d(${dx}px,${dy}px,0)`},
     {transform:'translate3d(0,0,0)'}
    ],{duration:560,easing:'cubic-bezier(.18,.75,.18,1)'});
   }
  }
  if(count){
   const nextCount=visible+' de '+cards.length+' produtos';
   if(count.textContent!==nextCount&&animateChange&&animationAllowed()&&details.open){
    count.getAnimations().forEach(effect=>effect.cancel());
    count.animate([
     {opacity:.28,transform:'translate3d(0,7px,0)'},
     {opacity:1,transform:'translate3d(0,0,0)'}
    ],{duration:340,easing:'cubic-bezier(.16,1,.3,1)'});
   }
   count.textContent=nextCount;
  }
  if(empty)empty.hidden=visible!==0;
 }
 on(input,'input',()=>update(false));
 on(category,'change',()=>update(true));
 on(sort,'change',()=>update(true,'sort'));
 chips.forEach(chip=>on(chip,'click',()=>{
  if(category)category.value=chip.dataset.category;
  update(true);
 }));
 on($('[data-clear-product-filters]',details),'click',()=>{
  if(input)input.value='';
  if(category)category.value='Todos';
  if(sort)sort.value='default';
  update(true);
  input?.focus();
 });
 const viewing=$$('.product-catalog__view',details);
 const switchView=view=>{
  if(!['grid','list'].includes(view)||grid.dataset.view===view)return;
  const old=new Map();
  if(animationAllowed())for(const card of cards)if(!card.hidden){
   const r=card.getBoundingClientRect();
   if(r.bottom>0&&r.top<innerHeight)old.set(card,r);
  }
  grid.dataset.view=view;
  viewing.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.productView===view)));
  if(!animationAllowed())return;
  for(const [card,rect] of old){
   const next=card.getBoundingClientRect();
   const dx=rect.left-next.left,dy=rect.top-next.top;
   if(Math.abs(dx)+Math.abs(dy)<2)continue;
   card.getAnimations().forEach(effect=>effect.cancel());
   card.animate([{transform:`translate3d(${dx}px,${dy}px,0)`,opacity:.8},
    {transform:'translate3d(0,0,0)',opacity:1}],
    {duration:640,easing:'cubic-bezier(.2,.8,.15,1)'});
  }
 };
 viewing.forEach(button=>on(button,'click',()=>switchView(button.dataset.productView)));
 on(details,'toggle',()=>{
  if(!details.open)return;
  const inside=$('.product-catalog__inside',details);
  if(animationAllowed()&&inside){
   inside.animate([{opacity:0,transform:'translate3d(0,-26px,0)'},{opacity:1,transform:'translate3d(0,0,0)'}],
    {duration:790,delay:130,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'});
   ['.product-catalog__section-head','.product-catalog__tools','.product-catalog__filters','.product-catalog__result-line']
    .map(selector=>$(selector,inside)).filter(Boolean)
    .forEach((node,index)=>node.animate([
     {opacity:0,transform:'translate3d(0,20px,0)'},
     {opacity:1,transform:'translate3d(0,0,0)'}],
     {duration:680,delay:260+index*100,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'}));
  }
  update(false);
  requestAnimationFrame(()=>moveLens(false));
  if(!categoriesRevealed&&animationAllowed()&&innerWidth>700){
   categoriesRevealed=true;
   chips.forEach((chip,index)=>chip.animate([
    {opacity:0,transform:'translate3d(0,12px,0)'},
    {opacity:1,transform:'translate3d(0,0,0)'}
   ],{duration:480,delay:95+index*65,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'}));
  }
 });
 window.addEventListener('resize',()=>{
  if(!details.open)return;
  requestAnimationFrame(()=>moveLens(false));
 },{passive:true});
 const dialog=$('.product-inspect');
 if(dialog&&typeof dialog.showModal==='function'){
  let lastOpener=null;
  on(grid,'click',event=>{
   const trigger=event.target.closest('[data-inspect-product]');
   if(!trigger)return;
   const p=productsById.get(trigger.dataset.inspectProduct);
   if(!p)return;
   lastOpener=trigger;
   $('#product-inspect-title',dialog).textContent=p.name;
   $('#product-inspect-category',dialog).textContent=p.category;
   $('#product-inspect-price',dialog).textContent=p.price;
   const image=$('#product-inspect-image',dialog);
   if(image){image.src=p.image||'';image.alt=p.name;}
   dialog.showModal();
   if(animationAllowed()){
    image?.animate([
     {opacity:.15,transform:'translate3d(0,26px,0) scale(.89)'},
     {opacity:1,transform:'translate3d(0,0,0) scale(1)'}],
     {duration:760,delay:85,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'});
    $$('.product-inspect__info > *',dialog).forEach((el,index)=>el.animate([
     {opacity:0,transform:'translate3d(0,18px,0)'},
     {opacity:1,transform:'translate3d(0,0,0)'}],
     {duration:570,delay:125+index*65,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'}));
   }
   $('.product-inspect__close',dialog)?.focus();
  });
  dialog.querySelectorAll('[data-close-product-dialog]').forEach(button=>on(button,'click',()=>dialog.close()));
  on(dialog,'click',event=>{
   if(event.target===dialog)dialog.close();
  });
  on(dialog,'close',()=>{
   if(lastOpener?.isConnected)lastOpener.focus({preventScroll:true});
  });
 }
 update(false);
}


function initGallery(){
 const dialog=$('.proof-view');
 if(!dialog||typeof dialog.showModal!=='function')return;
 const stage=$('.proof-stage',dialog),track=$('.proof-track',dialog),prints=$$('.portfolio-print a');
 if(!stage||!track||!prints.length)return;
 const title=$('.proof-caption',dialog),counter=$('.proof-count',dialog);
 const cache=new Map(),total=prints.length;
 let current=0,session=0,busy=false,queued=0,gesture=null,animation=null,offset=0,opener=null;
 const wrap=i=>(i+total)%total;
 const thumbnail=i=>{const img=$('img',prints[i]);return img.currentSrc||img.src||prints[i].href};
 const caption=i=>prints[i].nextElementSibling.textContent.trim();
 const stride=()=>stage.clientWidth+(parseFloat(getComputedStyle(dialog).getPropertyValue('--proof-gap'))||0);
 const transform=x=>'translate3d('+x+'px,0,0)';
 function position(x){offset=x;track.style.transform=x?transform(x):''}
 function prepare(i){
  const url=prints[i].href;
  if(!cache.has(url)){
   const image=new Image();image.src=url;
   cache.set(url,image.decode().then(()=>url,()=>{cache.delete(url);return thumbnail(i)}));
  }
  return cache.get(url);
 }
 function makeSlide(index){
  const slide=document.createElement('div'),img=document.createElement('img');
  slide.className='proof-slide';slide.dataset.index=String(index);
  img.className='proof-photo';img.alt=$('img',prints[index]).alt;
  img.draggable=false;img.decoding='async';img.src=thumbnail(index);
  slide.append(img);
  // Decode the full-size source ahead of time. Never blank an existing photo
  // while downloading, nor replace the current slide during its animation.
  prepare(index).then(url=>{
   if(slide.isConnected&&img.src!==url)img.src=url;
  });
  return slide;
 }
 function renderWindow(){
  const old=[...track.children],next=[];
  for(const slot of total>1?[-1,0,1]:[0]){
   const index=wrap(current+slot);
   const existing=old.find(el=>Number(el.dataset.index)===index&&!next.includes(el));
   const slide=existing||makeSlide(index);
   slide.dataset.slot=String(slot);
   slide.setAttribute('aria-hidden',slot===0?'false':'true');
   next.push(slide);
  }
  track.replaceChildren(...next);
  title.textContent=caption(current);
  counter.textContent=(current+1)+' / '+total;
 }
 function open(index,link){
  session++;animation?.cancel();animation=null;busy=false;queued=0;gesture=null;
  current=index;opener=link;track.replaceChildren();position(0);
  dialog.showModal();
  renderWindow();
 }
 function finishGesture(){
  const g=gesture;gesture=null;stage.classList.remove('is-dragging');
  if(g&&stage.hasPointerCapture?.(g.id))stage.releasePointerCapture(g.id);
  return g;
 }
 async function step(direction){
  if(!dialog.open||(direction&&total<2))return;
  if(busy){if(direction)queued=direction;return}
  if(gesture)return;
  busy=true;queued=0;
  const token=session,start=offset,distance=stride(),target=-direction*distance;
  try{
   if(motion()&&typeof track.animate==='function'&&Math.abs(target-start)>.5){
    const remaining=Math.abs(target-start)/Math.max(distance,1);
    const duration=direction?Math.round(230+160*Math.min(remaining,1)):220;
    const effect=track.animate([{transform:transform(start)},{transform:transform(target)}],
     {duration,easing:'cubic-bezier(.22,.8,.25,1)',fill:'both'});
    animation=effect;
    await effect.finished.catch(()=>{});
    if(token!==session||!dialog.open)return;
    // Re-center only after the sliding photo has arrived. Its DOM node
    // is recycled as the new middle slide, so there is no visible jump.
    if(direction)current=wrap(current+direction);
    position(0);renderWindow();effect.cancel();animation=null;
   }else{
    if(direction)current=wrap(current+direction);
    position(0);renderWindow();
   }
  }finally{
   if(token===session){
    busy=false;
    if(dialog.open&&queued){const next=queued;queued=0;step(next)}
   }
  }
 }
 prints.forEach((link,index)=>on(link,'click',event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();open(index,link);
 }));
 on($('[data-gallery-prev]',dialog),'click',()=>step(-1));
 on($('[data-gallery-next]',dialog),'click',()=>step(1));
 on($('.proof-close',dialog),'click',()=>dialog.close());
 on(dialog,'click',event=>{
  if(event.target===dialog||event.target.matches('.proof-main'))dialog.close();
 });
 on(dialog,'close',()=>{
  if(dialog.open)return;
  session++;finishGesture();animation?.cancel();animation=null;busy=false;queued=0;
  position(0);track.replaceChildren();
  opener?.focus({preventScroll:true});opener=null;
 });
 on(dialog,'keydown',event=>{
  if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
   event.preventDefault();step(event.key==='ArrowLeft'?-1:1);
  }
 });
 on(stage,'pointerdown',event=>{
  if(busy||gesture||total<2||!event.isPrimary||event.button!==0)return;
  gesture={id:event.pointerId,x:event.clientX,y:event.clientY,time:performance.now(),drag:false};
  stage.setPointerCapture?.(event.pointerId);
 });
 on(stage,'pointermove',event=>{
  const g=gesture;if(!g||event.pointerId!==g.id||busy)return;
  const dx=event.clientX-g.x,dy=event.clientY-g.y;
  if(!g.drag){
   if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)*1.15){finishGesture();return}
   if(Math.abs(dx)<6||Math.abs(dx)<Math.abs(dy)*1.1)return;
   g.drag=true;stage.classList.add('is-dragging');
  }
  const max=stride();
  position(Math.max(-max,Math.min(max,dx)));
 });
 on(stage,'pointerup',event=>{
  if(!gesture||gesture.id!==event.pointerId)return;
  const g=finishGesture();if(!g.drag)return;
  const dx=event.clientX-g.x,elapsed=Math.max(performance.now()-g.time,1);
  const threshold=Math.min(100,stride()*.18);
  const flick=Math.abs(dx)>24&&Math.abs(dx)/elapsed>.45;
  step(Math.abs(dx)>threshold||flick?(dx<0?1:-1):0);
 });
 function cancelGesture(event){
  if(!gesture||gesture.id!==event.pointerId)return;
  const g=finishGesture();if(g.drag)step(0);
 }
 on(stage,'pointercancel',cancelGesture);
 on(stage,'lostpointercapture',cancelGesture);
}
function initReviews(){
 const dialog=$('.reviews-dialog'),button=$('[data-open-reviews]');
 if(!dialog||!button||typeof dialog.showModal!=='function')return;
 on(button,'click',()=>dialog.showModal());
 on($('.dialog-close',dialog),'click',()=>dialog.close());
 on(dialog,'click',event=>{if(event.target===dialog)dialog.close()});
 on(dialog,'close',()=>button.focus());
}

function initBooking(){
 const input=$('.booking-form input[type="date"]');
 if(!input)return;
 const d=new Date();
 const pad=n=>String(n).padStart(2,'0');
 input.min=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
}

function initFloatCTA(){
 const hero=$('#inicio'),button=$('.floating-booking');
 if(!hero||!button)return;
 if(!('IntersectionObserver'in window)){button.hidden=false;return;}
 const footer=$('#contato'),compact=matchMedia('(max-width:850px)');
 const inView=(node,ratio=0)=>{if(!node)return false;const r=node.getBoundingClientRect();return Math.min(innerHeight,r.bottom)-Math.max(0,r.top)>r.height*ratio};
 let heroVisible=inView(hero,.04),footerVisible=inView(footer);
 const update=()=>{button.hidden=heroVisible||(compact.matches&&footerVisible);};
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(entry.target===hero)heroVisible=entry.isIntersecting&&entry.intersectionRatio>=.04;
   else if(entry.target===footer)footerVisible=entry.isIntersecting;
  }
  update();
 },{threshold:[0,.04]});
 observer.observe(hero);if(footer)observer.observe(footer);
 compact.addEventListener('change',update);update();
}

// Wait for both the opening cover and the hero's entrance to finish.
function initHeroBookingSpotlight(){
 const root=document.documentElement,actions=$('.hero-actions'),button=$('.hero-booking-primary');
 if(!actions||!button||!motion()||location.hash||!root.classList.contains('motion-enabled')||!('MutationObserver' in window))return;
 const controller=new AbortController(),{signal}=controller;
 let overlay=null,timer=0,settled=false,started=false;
 const observer=new MutationObserver(start);
 function dismiss(){
  if(settled)return;
  settled=true;observer.disconnect();controller.abort();
  clearTimeout(timer);overlay?.remove();button.classList.remove('is-spotlight');
 }
 function start(){
  if(settled||started||root.classList.contains('opening-active')||actions.dataset.reveal!=='done')return;
  const rect=button.getBoundingClientRect();
  if(window.__motionReleased||document.hidden||!motion()||scrollY>12||!rect.width||!rect.height||rect.top<0||rect.bottom>innerHeight||rect.left<0||rect.right>innerWidth){dismiss();return}
  started=true;observer.disconnect();
  overlay=document.createElement('div');
  overlay.className='hero-booking-spotlight';
  overlay.setAttribute('aria-hidden','true');
  Object.assign(overlay.style,{
   top:rect.top+'px',left:rect.left+'px',width:rect.width+'px',height:rect.height+'px',
   borderRadius:getComputedStyle(button).borderRadius
  });
  overlay.addEventListener('animationend',dismiss,{once:true,signal});
  document.body.append(overlay);
  button.classList.add('is-spotlight');
  timer=setTimeout(dismiss,3200);
 }
 // Any intentional interaction takes priority over the introduction.
 for(const type of ['pointerdown','keydown','resize','pagehide','wheel','touchmove'])window.addEventListener(type,dismiss,{passive:true,signal});
 window.addEventListener('scroll',()=>{if(started||scrollY>12)dismiss()},{passive:true,signal});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)dismiss()},{signal});
 reduce.addEventListener('change',dismiss,{signal});
 button.addEventListener('pointerenter',()=>{if(started)dismiss()},{signal});
 observer.observe(root,{attributes:true,attributeFilter:['class']});
 observer.observe(actions,{attributes:true,attributeFilter:['data-reveal']});
 start();
}

function boot(){
 initMobileMenu();
 initLocationMap();
 initNav();
 initTeam();
 initCatalogue('service');
 initServiceObjects();
 initProductExperience();
 initGallery();
 initReviews();
 initBooking();
 initFloatCTA();
 initHeroBookingSpotlight();
 initEditorialMotion();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
else boot();
