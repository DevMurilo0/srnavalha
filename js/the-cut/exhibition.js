// The page remains the only scroll container while the exhibition is pinned.
export function initExhibition() {
 const section = document.querySelector('.exhibition');
 const stage = section.querySelector('.exhibition-stage');
 const viewport = section.querySelector('.exhibition-window');
 const track = section.querySelector('.exhibition-track');
 const enabled = matchMedia('(min-height: 480px) and (prefers-reduced-motion: no-preference)');
 let distance = 0;
 let frame = 0;
 let nearby = false;
 function paint() {
  frame = 0;
  if (!enabled.matches) return;
  const offset = Math.min(distance, Math.max(0, -section.getBoundingClientRect().top));
  track.style.transform = `translate3d(${-offset}px,0,0)`;
 }
 function measure() {
  section.classList.toggle('is-pinned', enabled.matches);
  distance = Math.max(0, track.offsetWidth - viewport.clientWidth);
  section.style.height = enabled.matches ? stage.offsetHeight + distance + 'px' : '';
  track.style.transform = '';
  if (enabled.matches) viewport.scrollLeft = 0;
  paint();
 }
 new ResizeObserver(measure).observe(stage);
 new ResizeObserver(measure).observe(track);
 new IntersectionObserver(([entry]) => { nearby = entry.isIntersecting; if (nearby) paint(); }).observe(section);
 addEventListener('scroll', () => { if (nearby && enabled.matches && !frame) frame = requestAnimationFrame(paint); }, {passive:true});
 enabled.addEventListener('change', measure);
 track.addEventListener('focusin', event => {
  if (!enabled.matches || !event.target.matches(':focus-visible')) return;
  const rect = event.target.getBoundingClientRect();
  if (rect.left >= 0 && rect.right <= viewport.clientWidth) return;
  const left = rect.left - track.getBoundingClientRect().left - (viewport.clientWidth - rect.width) / 2;
  scrollTo({top:scrollY + section.getBoundingClientRect().top + Math.min(distance, Math.max(0,left)),behavior:'instant'});
  paint();
 });
 measure();
}
