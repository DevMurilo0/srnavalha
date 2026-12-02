// Local pointer parallax, no continuous rendering or WebGL context.
export function initServiceObjects(){
 const section=document.querySelector('#servicos.service-menu');
 if(!section)return;
 const pointer=matchMedia('(hover:hover) and (pointer:fine)');
 const reduce=matchMedia('(prefers-reduced-motion:reduce)');
 const compact=matchMedia('(max-width:700px), (hover:none), (pointer:coarse)');
 let active=null,lastY=Math.max(0,scrollY),scrollFrame=0,idle=0;
 const clearScroll=()=>{if(active)active.classList.remove('is-scroll-active');active=null;};
 const scrollPaint=()=>{
  scrollFrame=0;const y=Math.max(0,scrollY),down=y>lastY;lastY=y;
  clearTimeout(idle);
  if(!compact.matches||!down){clearScroll();return;}
  const h=innerHeight,sectionBox=section.getBoundingClientRect();
  if(sectionBox.bottom<=0||sectionBox.top>=h){clearScroll();return;}
  let next=null,best=Infinity;
  for(const item of section.querySelectorAll('.service-entry')){
   const r=item.getBoundingClientRect();
   if(!r.height||r.bottom<h*.24||r.top>h*.76)continue;
   const d=Math.abs((r.top+r.bottom)/2-h*.52);
   if(d<best){best=d;next=item;}
  }
  if(next!==active){clearScroll();active=next;active?.classList.add('is-scroll-active');}
  idle=setTimeout(clearScroll,750);
 };
 window.addEventListener('scroll',()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(scrollPaint)},{passive:true});
 compact.addEventListener('change',()=>{clearTimeout(idle);clearScroll();lastY=Math.max(0,scrollY);});
 window.addEventListener('pagehide',()=>{clearTimeout(idle);clearScroll();});
 let row=null, point=null, frame=0;
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 const reset=()=>{
  if(frame)cancelAnimationFrame(frame);
  frame=0;point=null;
  if(row){for(const name of ['x','y','rx','ry','rz','scale'])row.style.removeProperty('--tool-'+name);}
  row=null;
 };
 function paint(){
  frame=0;
  if(!row||!point||reduce.matches||!pointer.matches||compact.matches)return;
  const slot=row.querySelector('.service-object');
  const r=slot.getBoundingClientRect();
  const dx=point.x-(r.left+r.width/2),dy=point.y-(r.top+r.height/2);
  const radius=Math.max(150,Math.min(300,r.width*1.8));
  const proximity=1-clamp(Math.hypot(dx,dy)/radius,0,1);
  const influence=.3+.7*proximity;
  row.style.setProperty('--tool-x',clamp(dx*.11,-13,13)*influence+'px');
  row.style.setProperty('--tool-y',clamp(dy*.16,-10,10)*influence+'px');
  row.style.setProperty('--tool-rx',clamp(-dy*.20,-15,15)*influence+'deg');
  row.style.setProperty('--tool-ry',clamp(dx*.15,-17,17)*influence+'deg');
  row.style.setProperty('--tool-rz',clamp(dx*.028,-7,7)+'deg');
  row.style.setProperty('--tool-scale',String(.89+.23*proximity));
 }
 section.addEventListener('pointermove',event=>{
  if(event.pointerType!=='mouse'||reduce.matches||!pointer.matches||compact.matches)return;
  const next=event.target.closest('.service-entry');
  if(next!==row){reset();row=next;}
  if(!row)return;
  point={x:event.clientX,y:event.clientY};
  if(!frame)frame=requestAnimationFrame(paint);
 },{passive:true});
 section.addEventListener('pointerout',event=>{
  if(row&&!row.contains(event.relatedTarget))reset();
 });
 section.addEventListener('pointerleave',reset);
 window.addEventListener('blur',reset);
 reduce.addEventListener('change',reset);
 pointer.addEventListener('change',reset);
}
