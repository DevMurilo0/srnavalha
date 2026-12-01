// The Cut: approved editorial composition. Data stays in the existing modules.
import {readFile,writeFile} from 'node:fs/promises';
import services from '../js/data/services.js';
import professionals from '../js/data/professionals.js';
import products from '../js/data/products.js';
import reviews from '../js/data/reviews.js';
const read=name=>readFile(new URL(`../templates/the-cut/${name}.html`,import.meta.url),'utf8');
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const arrow='<svg class="arrow" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M5 19 19 5M5 5h14v14"/></svg>';
const calendarIcon='<svg class="ui-icon icon-calendar" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.25" y="5.75" width="17.5" height="15" rx="2"/><path d="M7.5 3.5v4.5M16.5 3.5v4.5M3.5 10h17M8 14h3M8 17h5"/></svg>';
const instagramIcon='<svg class="ui-icon icon-instagram" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.6" y="2.6" width="18.8" height="18.8" rx="5.1"/><circle cx="12" cy="12" r="4.1"/><circle cx="17.7" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>';
const whatsappIcon='<svg class="ui-icon icon-whatsapp" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.3 11.7a8.3 8.3 0 0 1-12.2 7.3L3 20.4l1.4-4.9a8.3 8.3 0 1 1 15.9-3.8Z"/><path d="M8.6 8.3c-.5-.7-1.1-.6-1.5 0-.5.7-.4 1.8.1 2.8 1.3 2.7 3.1 4.1 5.7 4.9 1 .3 2 .1 2.7-.5.6-.6.8-1.2.3-1.5l-2-1a.8.8 0 0 0-.9.2l-.6.6c-1.2-.4-2.2-1.2-3-2.3l.5-.7a.8.8 0 0 0 .1-.9Z"/></svg>';
const decorateLinks=markup=>markup
 .replace(/(<a\b[^>]*\bhref="agendar\.html[^"]*"[^>]*>)/g,'$1'+calendarIcon)
 .replace(/(<a\b[^>]*\bhref="https:\/\/www\.instagram\.com\/[^"]*"[^>]*>)/g,'$1'+instagramIcon)
 .replace(/(<a\b[^>]*\bhref="https:\/\/wa\.me\/[^"]*"[^>]*>)/g,'$1'+whatsappIcon)
 .replace(/(<button\b[^>]*class="button"[^>]*type="submit"[^>]*>)/g,'$1'+calendarIcon);
const nav=[['casa','A casa'],['servicos','Serviços'],['equipe','Nossa equipe'],['trabalhos','O trabalho'],['produtos','Produtos'],['localizacao','Localização']].map(([id,text])=>`<a href="#${id}">${text}</a>`).join('');
const logo=id=>`<svg class="official-logo" viewBox="0 34 640 330" role="img" aria-label="Sr. Navalha Barbearia"><defs><filter id="logo-${id}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 .078 0 0 0 0 .078 0 0 0 0 .07 .466 .466 .466 0 -.34"/></filter></defs><image href="assets/images/v8/logo-640.webp" width="640" height="412" filter="url(#logo-${id})"/></svg>`;
const pole='<div class="barber-pole" aria-hidden="true"><span class="pole-cap"></span><span class="pole-ring"></span><span class="pole-glass"><span class="pole-cylinder"></span></span><span class="pole-ring"></span><span class="pole-cap pole-bottom"></span></div>';
const booking=id=>'agendar.html?servico='+encodeURIComponent(id);
const selected=["cortee","barba-simples","comb-cort-barb-simples","barboterapia","comb-corte-barboterapia","barba-premium"];
const serviceTools={
 "cortee": "tesoura",
 "barba-simples": "navalha",
 "comb-cort-barb-simples": "maquina",
 "barboterapia": "pincel",
 "comb-corte-barboterapia": "pincel",
 "barba-premium": "oleo",
 "acabamento-com-navalha": "navalha",
 "adicional-barba": "navalha",
 "alisamento": "secador",
 "assinatura-barba": "navalha",
 "assinatura-corte": "tesoura",
 "assinatura-corte-barba": "maquina",
 "barba-pigmentada": "pincel",
 "camuflagem-barba": "pincel",
 "camuflagem-capilar": "pente",
 "corte-atipico": "tesoura",
 "corte-exclusivo": "pomada",
 "corte-infantil": "pente",
 "cristalisacao": "pomada",
 "depilacao-naris": "toalha",
 "depilacao-orelha": "toalha",
 "hidratacao": "pulverizador",
 "lavagem-capilar": "toalha",
 "limpeza-de-pele": "toalha",
 "luzes": "pincel",
 "mascara-black": "pincel",
 "massagem-desportiva": "toalha",
 "massagem-relaxante": "toalha",
 "pigmentacao-capilar": "pincel",
 "platinado": "pincel",
 "primeiro-corte": "tesoura",
 "remocao-de-cravos": "toalha",
 "selagem-g": "secador",
 "selagem-gg": "secador",
 "selagem-m": "secador",
 "selagem-p": "secador",
 "selgem-m": "secador",
 "sobrancelha": "navalha",
 "sobrancelha-cera": "toalha",
 "sobrancelha-lavagem": "pente",
 "sobranselha-hidratacao": "pulverizador",
 "ventosaterapia-1hr": "toalha"
};
const descriptions={
 "cortee": "Seu corte. Sua marca.",
 "barba-simples": "Precisão nos detalhes.",
 "comb-cort-barb-simples": "O clássico da casa.",
 "barboterapia": "Cuidado completo para a barba.",
 "comb-corte-barboterapia": "Corte e cuidado com a barba.",
 "barba-premium": "Acabamento e cuidado completo."
};
function serviceRow(service,index){
 const {id,name,duration,price,category,description,fromPrice}=service;
 const tool=serviceTools[id];
 return `<article class="service-line" data-service="${esc(id)}" data-search="${esc(name+' '+category)}">
 <a class="service-entry" href="${booking(id)}" aria-label="Agendar ${esc(name)}, ${esc(duration)}, ${fromPrice?'a partir de ':''}${esc(price)}">
  <span class="service-order" aria-hidden="true">#${String(index+1).padStart(2,'0')}</span>
  <div class="service-name"><h3>${esc(name)}</h3><p>${esc(descriptions[id]||description||category)}</p></div>
  <span class="service-duration">${esc(duration)}</span>
  <span class="service-object" aria-hidden="true"><img src="assets/images/the-cut/tools/${tool}.webp" width="400" height="400" loading="lazy" decoding="async" alt=""></span>
  <strong class="service-value">${fromPrice?'<small>A partir de</small>':''}${esc(price)}</strong>
  <span class="service-action" aria-hidden="true">Agendar ${arrow}</span>
 </a>
</article>`;
}
const featured=selected.map((id,i)=>serviceRow(services.find(s=>s.id===id),i)).join('\n');
const allServices=services.map(serviceRow).join('\n');
const productIds=['pomada-fox-premium','oleo-para-barba','pomada-orange'];
const teamFirst=['eduardo','damiao','kaua','rafael','yan'];
const teamSorted=[...professionals].sort((a,b)=>teamFirst.indexOf(a.id)-teamFirst.indexOf(b.id));
const productCategories=['Todos',...new Set(products.map(p=>p.category))];
const priceNumber=p=>Number(p.price.replace(/[^0-9,]/g,'').replace(',','.'))||0;
const featuredProducts=productIds.map(id=>products.find(p=>p.id===id));
const productNames=['Pomada Fox<br>Premium','Óleo para barba<br>Fox','Pomada<br>Orange'];
const gallery=[['servico-comb-cort-barb-simples','Corte e barba'],['servico-barba-simples','Precisão no desenho da barba'],['servico-luzes','Corte e textura'],['servico-barboterapia','Barboterapia'],['servico-corte-infantil','Corte infantil'],['servico-platinado','Platinado']];
const tokens={
 ARROW:arrow,NAV:nav,LOGO_HEADER:logo('header'),LOGO_HERO:logo('hero'),LOGO_FOOTER:logo('footer'),POLE:pole,
 FEATURED_SERVICES:featured,
 ALL_SERVICES:allServices,
 TEAM_CONTROLS:teamSorted.map(p=>`<button type="button" data-person="${p.id}" aria-pressed="${p.id==='eduardo'}" aria-controls="person-name"><span>${p.name}</span>${arrow}</button>`).join(''),
 GALLERY_FEATURED:gallery.slice(0,3).map(([id,name],i)=>`<figure class="work-print print-${i}"><div data-depth="${8+i*3}"><a href="assets/images/v8/${id}-960.webp" data-open-gallery="${i}" aria-label="Ampliar: ${name}"><img src="assets/images/v8/${id}-640.webp" width="640" height="640" alt="${name}" loading="lazy"></a></div></figure>`).join(''),
 PRODUCT_OBJECTS:featuredProducts.map((p,i)=>`<div class="product-object product-object-${i}"><img src="assets/images/the-cut/products/${p.id}.webp" alt="${esc(p.name)} — embalagem original" width="640" height="640" loading="lazy"></div>`).join(''),
 FEATURED_PRODUCTS:featuredProducts.map((p,i)=>`<article data-reveal="pending"><img src="assets/images/the-cut/products/${p.id}.webp" width="100" height="100" alt="" loading="lazy"><div><h3>${productNames[i]}</h3><span class="product-note">Consulte na barbearia</span></div></article>`).join(''),
 PRODUCT_CATEGORIES:productCategories.map(c=>`<option>${esc(c)}</option>`).join(''),
 PRODUCT_FILTERS:productCategories.map(c=>`<button type="button" class="product-filter" data-category="${esc(c)}" aria-pressed="${c==='Todos'}"><span>${esc(c)}</span><span class="product-filter__count">${c==='Todos'?products.length:products.filter(p=>p.category===c).length}</span></button>`).join(''),
 ALL_PRODUCTS:products.map((p,i)=>`<article class="product-card" data-product="${esc(p.id)}" data-category="${esc(p.category)}" data-search="${esc(p.name)}" data-price="${priceNumber(p)}">
 <div class="product-card__photo">
 ${p.image?`<img src="${esc(p.image)}" width="640" height="640" alt="${esc(p.name)}" loading="lazy" decoding="async">`:`<span class="product-placeholder">Fotografia indisponível</span>`}
 <span class="product-card__edition">${String(i+1).padStart(2,'0')} / ${String(products.length).padStart(2,'0')}</span>
 <span class="product-card__inspect" aria-hidden="true">EXPLORAR <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 19 19 5M7 5h12v12"/></svg></span>
 </div>
 <div class="product-card__information">
  <p class="product-card__category">${esc(p.category)}</p>
  <h3>${esc(p.name)}</h3>
  <div class="product-card__bottom"><strong class="product-card__price">${esc(p.price)}</strong><span class="product-note">Consulte na barbearia</span></div>
 </div>
 <button type="button" class="product-card__open" data-inspect-product="${esc(p.id)}" aria-label="Ver detalhes de ${esc(p.name)}"></button>
</article>`).join(''),
 SERVICE_OPTIONS:services.map(s=>`<option value="${s.id}">${esc(s.name)} — ${s.fromPrice?'a partir de ':''}${esc(s.price)}</option>`).join(''),
 TEAM_OPTIONS:professionals.map(p=>`<option value="${p.id}">${p.name}</option>`).join(''),
 REVIEWS:reviews.items.map(r=>`<blockquote><p>“${esc(r.text)}”</p><cite><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.author)}</a></cite></blockquote>`).join('')
};
const sections=['inicio','casa','servicos','equipe','trabalhos','produtos','agendamento','localizacao'];
let html=`<!doctype html>\n<html lang="pt-BR">\n<head>${await read('head')}</head>\n<body>\n${await read('header')}\n<main id="conteudo">${(await Promise.all(sections.map(read))).join('\n')}</main>\n${await read('footer')}\n</body>\n</html>\n`;
html=html.replace(/\{\{([A-Z_]+)\}\}/g,(_,key)=>{if(!(key in tokens))throw new Error('Unknown template token: '+key);return tokens[key]});
// Decorative dashes have been removed from visible typography only.
// Preserve URL slugs, product IDs, HTML attributes and structured data.
function noVisibleHyphens(html){
 return html.replace(/>([^<>]*)</g,(match,text)=>{
  if(text.trimStart().startsWith('{"@context":'))return match;
  return '>'+text.replace(/[–—]/g,' · ').replace(/[‐‑-]/g,' ')+'<';
 });
}
html=decorateLinks(html);
html=html.split(/(<script\b[\s\S]*?<\/script>)/gi).map(part=>part.startsWith('<script')?part:noVisibleHyphens(part)).join('');
// Persist the initial state in the delivered HTML, not in a late observer callback.
const entrances=new Set(['house-main','house-detail','portrait-stage','facade',
 'product-object','service-panel','hero-brand','hero-eyebrow','hero-description','hero-actions','footer-signature']);
html=html.replace(/<([a-z][a-z0-9]*)\b([^>]*)>/g,(tag,name,attrs)=>{
 const classes=(attrs.match(/class="([^"]*)"/)?.[1]||'').split(/\s+/);
 const marked=classes.some(c=>entrances.has(c));
 const heading=/\bdata-type=/.test(attrs);
 const gallery=/\bdata-open-gallery=/.test(attrs)&&!classes.includes('gallery-all')&&!classes.includes('folio-link');
 // Instrument entry stays on the image; its parent owns parallax.
 const instrument=name==='img'&&attrs.includes('/scissors.webp');
 return marked||heading||gallery||instrument?`<${name}${attrs} data-reveal="pending">`:tag;
});
await writeFile(new URL('../index.html',import.meta.url),html);
console.log('The Cut: index.html assembled from templates/the-cut and original commercial data.');
