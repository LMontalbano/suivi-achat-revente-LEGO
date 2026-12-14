import {ART, STAGES, STATUS, status, localDate, ageDays} from './ledger.mjs';
const paths={
  heart:'M20.8 4.8a5.4 5.4 0 0 0-7.6 0L12 6l-1.2-1.2a5.4 5.4 0 1 0-7.6 7.6L12 21l8.8-8.6a5.4 5.4 0 0 0 0-7.6Z',
  sync:'M3 11a9 9 0 0 1 15-6l3 3m0-5v5h-5M21 13a9 9 0 0 1-15 6l-3-3m0 5v-5h5',
  mail:'M3 5h18v14H3zM3 6l9 7 9-7',
  home:'M3 10.1 12 3l9 7.1V20a1 1 0 0 1-1 1h-5V14H9v7H4a1 1 0 0 1-1-1Z',
  box:'M12 2 2.8 7v10l9.2 5 9.2-5V7L12 2Zm0 10 9.2-5M12 12 2.8 7M12 12v10m-5-17.3 9.2 5.1V13',
  tag:'M3 11V4a1 1 0 0 1 1-1h7L21 13a1.7 1.7 0 0 1 0 2.4l-5.6 5.6a1.7 1.7 0 0 1-2.4 0ZM8 7.8a.7.7 0 1 1-1.4 0 .7.7 0 1 1 1.4 0Z',
  bars:'M4 20v-6a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v6ZM10.5 20V5a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v15ZM17 20v-9a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v9Z',
  add:'M12 4v16M4 12h16', cross:'M5 5l14 14M19 5 5 19', check:'m4 12 5 5L20 6',
  down:'m6.5 9.5 5.5 5.4 5.5-5.4',right:'m9 6.5 5.4 5.5L9 17.5', left:'m15 6.5-5.4 5.5 5.4 5.5',
  menu:'M3 6h18M3 12h18M3 18h18',search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  archive:'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
  calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm3-3v6m8-6v6M3 10h18',
  user:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2',
  settings:'m9.7 2-.6 2.5a9.3 9.3 0 0 0-2 1.1L4.6 5 2.5 8.6l1.8 1.8a8.6 8.6 0 0 0 0 3.2l-1.8 1.8L4.6 19l2.5-.6a9.3 9.3 0 0 0 2 1.1l.6 2.5h4.6l.6-2.5a9.3 9.3 0 0 0 2-1.1l2.5.6 2.1-3.6-1.8-1.8a8.6 8.6 0 0 0 0-3.2l1.8-1.8L19.4 5l-2.5.6a9.3 9.3 0 0 0-2-1.1L14.3 2ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z',
  truck:'M2 5h12v12H9m-4 0H2V5m12 4h4l4 4v4h-2m-4 0h-2M9 17.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm11 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  unlink:'m14 4 1-1a4.5 4.5 0 0 1 6 6l-4 4m-7 7-1 1a4.5 4.5 0 0 1-6-6l4-4M2 2l20 20',
  edit:'M16 4 5 15l-1 5 5-1L20 8a2.83 2.83 0 1 0-4-4Zm-2 2 4 4',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2',
  wallet:'M20 6.5H6a2 2 0 1 1 0-4h11v4M4 4.5v15a1 1 0 0 0 1 1h15v-14ZM20 11h-4a2.5 2.5 0 0 0 0 5h4',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v5m0-9v.5',
  trend:'m3 17 6-6 4 4 8-9m-6 0h6v6',
  play:'M5 5H3v14h18V5h-2M9 3l7 5-7 5V3Z',
  flask:'M8.5 3h7M10 3v6L4.5 18a2 2 0 0 0 1.6 3H18a2 2 0 0 0 1.6-3L14 9V3M8 13h8',
  camera:'M8 6l1.5-3h5L16 6h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
  trash:'M3 6h18M9 6V3h6v3m-10 0 1.5 15h11L19 6M10 10v7m4-7v7',
  restore:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
  split:'M9 3h6v5H9zm-6 13h6v5H3zm12 0h6v5h-6zM12 8v4m-6 4v-4h12v4',
  download:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
  upload:'M4 15v5h16v-5M12 16V3M7 8l5-5 5 5',
  copy:'M9 9h12v12H9ZM6 15H3V3h12v3',
  sort:'M4 6h16M4 12h11M4 18h6',
  phone:'M7 2h10a1.5 1.5 0 0 1 1.5 1.5v17A1.5 1.5 0 0 1 17 22H7a1.5 1.5 0 0 1-1.5-1.5v-17A1.5 1.5 0 0 1 7 2Zm4 16h2',
  basket:'M3 8h18l-2 12H5ZM8 10V7a4 4 0 0 1 8 0v3',
  euro:'M19 6a7.8 7.8 0 0 0-5.5-2C9.4 4 7 7.2 7 12s2.4 8 6.5 8a7.8 7.8 0 0 0 5.5-2M4 10h11M4 14h10',
  confirm:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-13 0 3 3 5-6',
  pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0Zm-4.5 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
  sliders:'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm8 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z'
};
export const icon=(name,size=20)=>`<svg aria-hidden="true" focusable="false" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
export const esc=value=>String(value??'').replace(/[<>&"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const moneyFormat=new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'});
export const money=n=>moneyFormat.format(n/100);
export const signed=n=>(n>0?'+':'')+money(n);
export const rising=n=>n>0?'gain':n<0?'loss':'';
export const decimal=n=>n===null||n===undefined?'':(n/100).toFixed(2).replace('.',',');
export const pct=n=>Number.isFinite(n)?n.toLocaleString('fr-FR',{maximumFractionDigits:1})+' %':'—';
export const fullDate=iso=>new Date(iso+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'});
export function shortDate(iso){
  if(ageDays(iso)===0)return 'Aujourd’hui';if(ageDays(iso)===1)return 'Hier';
  return new Date(iso+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:iso.slice(0,4)!==localDate().slice(0,4)?'numeric':undefined});
}
export const count=(n,one,many=one+'s')=>n+' '+(n>1?many:one);
export const btn=(act,label,{val='',cls='',ico='',title='',attrs='',size=20}={})=>`<button type="button" class="${cls}" data-action="${act}" data-value="${esc(val)}" ${title?`aria-label="${esc(title)}" title="${esc(title)}"`:''} ${attrs}>${ico?icon(ico,size):''}${label}</button>`;
export const icoBtn=(act,ico,title,val='',cls='')=>btn(act,'',{ico,title,cls:'icon-btn '+cls,val});
export function art(i,cls=''){
  return `<span class="art a-${i.art} ${cls} ${i.photo?'photo':''}"><img alt="" src="${i.photo||'./assets/'+i.art+'.webp'}"></span>`;
}
export function badge(i){
  const key=status(i);
  if(key==='collection')return '<span class="badge collection">'+icon('heart',15)+'Ma collection</span>';
  return `<span class="badge ${key}">${(i.sale?STAGES:STATUS)[key]}</span>`;
}
export const channel=c=>`<span class="platform ${c==='Vinted'?'vinted':c==='Leboncoin'?'lbc':'other'}">${esc(c)}</span>`;
export const select=(name,opts,value,title='',cls='')=>`<span class="select ${cls}"><select name="${name}" ${title?`aria-label="${esc(title)}"`:''}>${Object.entries(Array.isArray(opts)?Object.fromEntries(opts.map(x=>[x,x])):opts).map(([v,t])=>`<option value="${esc(v)}" ${value===v?'selected':''}>${esc(t)}</option>`).join('')}</select>${icon('down',17)}</span>`;
export const tagline=i=>[i.ref?'#'+esc(i.ref):esc(i.type),esc(i.condition)].join(' · ');
export const prettySpace=s=>s==='demo'?'Démo':'Mon suivi';
export function empty(title,message,button=''){
  return `<div class="empty"><img alt="" src="./assets/lot.webp"><h3>${title}</h3><p>${message}</p>${button}</div>`;
}
export function articleHeader(i){
  return `<div class="article-heading">${art(i,'large')}<div><div class="eyebrow">${i.ref?'#'+esc(i.ref)+' · ':''}${esc(i.type)}</div><h3>${esc(i.name)}</h3><p>${esc(i.condition)}</p></div></div>`;
}
export function picturePicker(artName,photo=''){
  return `<div class="image-chooser"><div data-preview>${art({art:artName,photo},'large')}</div>
    <div><label class="photo-upload">${icon('camera',18)}${photo?'Changer la photo':'Ajouter une photo'}<input class="sr-only" type="file" name="photo" accept="image/jpeg,image/png,image/webp,image/heic"></label>
    ${photo?btn('clear-photo','Retirer la photo',{cls:'link danger'}):select('art',ART,artName,'Illustration de l’article','mini-select')}</div></div>`;
}
