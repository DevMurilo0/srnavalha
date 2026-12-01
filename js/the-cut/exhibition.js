// The page remains the only scroll container while the exhibition is pinned.
export function initExhibition() {
 const section = document.querySelector('.exhibition');
 if (!section) return;
 const stage = section.querySelector('.exhibition-stage');
 const viewport = section.querySelector('.exhibition-window');
 const track = section.querySelector('.exhibition-track');
 if (!stage || !viewport || !track || !('ResizeObserver' in window) || !('IntersectionObserver' in window)) return;
 const enabled = matchMedia('(min-height: 480px) and (prefers-reduced-motion: no-preference)');
 let distance = 0;
 let frame = 0;
 let nearby = false;
 function paint() {
  frame = 0;
  if (!section.classList.contains('is-pinned')) return;
  const offset = Math.min(distance, Math.max(0, -section.getBoundingClientRect().top));
  track.style.transform = `translate3d(${-offset}px,0,0)`;
 }
 function measure() {
  distance = Math.max(0, track.scrollWidth - viewport.clientWidth);
  section.classList.toggle('is-pinned', enabled.matches && distance > 0);
  const pinned = section.classList.contains('is-pinned');
  section.style.height = pinned ? stage.offsetHeight + distance + 'px' : '';
  track.style.transform = '';
  if (pinned) viewport.scrollLeft = 0;
  paint();
 }
 new ResizeObserver(measure).observe(stage);
 new ResizeObserver(measure).observe(track);
 new IntersectionObserver(([entry]) => { nearby = entry.isIntersecting; if (nearby) paint(); }).observe(section);
 addEventListener('scroll', () => { if (nearby && enabled.matches && !frame) frame = requestAnimationFrame(paint); }, {passive:true});
 enabled.addEventListener('change', measure);
 track.addEventListener('focusin', event => {
  if (!section.classList.contains('is-pinned') || !event.target.matches(':focus-visible')) return;
  const rect = event.target.getBoundingClientRect();
  const bounds = viewport.getBoundingClientRect();
  if (rect.left >= bounds.left && rect.right <= bounds.right) return;
  const left = rect.left - track.getBoundingClientRect().left - (viewport.clientWidth - rect.width) / 2;
  scrollTo({top:scrollY + section.getBoundingClientRect().top + Math.min(distance, Math.max(0,left)),behavior:'instant'});
  paint();
 });
 measure();
}
