import {STATUS, STAGES, PERIODS, CHANNELS, ageDays, addDays, periodStart, localDate,
  summary, cost, status, profit, matches} from './ledger.mjs';
import {art, icon, esc, money, signed, rising, pct, fullDate, shortDate, count, btn, icoBtn, channel, badge, select, empty, prettySpace} from './ui.mjs';

import {waiting} from './sync/inbox.mjs';

const sections={home:['home','Accueil'],stock:['box','Stock'],sales:['tag','Ventes'],report:['bars','Bilan']};
const titleFor={home:'Vue d’ensemble',stock:'Mon stock',sales:'Mes ventes',report:'Mon bilan'};
export const addBtn=()=>btn('new','Ajouter un achat',{ico:'add',cls:'btn primary'});
export const sellBtn=()=>btn('pick-sale','Noter une vente',{ico:'tag',cls:'btn secondary'});
function navItem(key,active){
  const [ico,name]=sections[key];
  return btn('go',`<span>${name}</span>`,{ico,val:key,cls:'nav-item'+(key===active?' active':''),attrs:key===active?'aria-current="page"':'',size:21});
}
function header({tab,space,inbox}){
  const alerts=waiting(inbox).length;
  return `<a href="#main" class="skip">Accéder au contenu</a>
    <header class="topbar"><div class="wrap top-inner">
      ${btn('go','<img src="./assets/mark.svg" alt="" width="39" height="39">Briqéo',{val:'home',cls:'brand',title:'Briqéo, accueil'})}
      <nav class="tabs desktop" aria-label="Navigation principale">${Object.keys(sections).map(k=>navItem(k,tab)).join('')}</nav>
      <div class="top-actions">
        ${btn('spaces',esc(prettySpace(space))+icon('down',15),{ico:space==='demo'?'flask':'user',size:16,cls:'space-select '+space,title:space==='demo'?'Démo · Données fictives, changer d’espace':'Mon suivi · Changer d’espace'})}
        ${btn('sync',alerts?' <span class="sync-dot">'+(alerts>99?'99+':alerts)+'</span>':'',{ico:'sync',title:'Synchronisation'+(alerts?' · '+alerts+' à vérifier':''),cls:'icon-btn sync-top'})}
        ${icoBtn('settings','settings','Réglages et sauvegardes')}
        <div class="desktop add-top">${addBtn()}</div>
      </div>
    </div></header>
    <nav class="dock" aria-label="Navigation mobile">${navItem('home',tab)}${navItem('stock',tab)}
      ${btn('quick','',{ico:'add',size:28,cls:'plus',title:'Ajouter un achat ou noter une vente'})}
      ${navItem('sales',tab)}${navItem('report',tab)}</nav>`;
}
function period(periodKey){
  return `<span class="period">${icon('calendar',18)}${select('period',PERIODS,periodKey,'Période des ventes')}</span>`;
}
export function mainPage(state){
  const {tab,space,period:scope,items}=state, s=summary(items,scope);
  const area=tab==='home'?dashboard(s,items,state):tab==='report'?report(s,scope):directory(state);
  return header(state)+`<main class="wrap main" id="main">
    <div class="page-head"><h1>${tab==='home'?'<span class="full-title">Vue d’ensemble</span><span class="tiny-title">Accueil</span>':titleFor[tab]}</h1>
      ${tab==='stock'?btn('new','Achat',{ico:'add',cls:'btn primary mobile sm'}):period(scope)}
    </div>
    ${area}
    ${space==='demo'?`<aside class="demo-hint">${icon('flask',18)}<div><strong>Données fictives.</strong> Essaie les actions librement, sans modifier ton stock personnel.</div>${btn('spaces','Ouvrir mon suivi',{cls:'link'})}</aside>`:''}
    </main>`;
}
function dashboard(s,items,state){
  const pending=items.filter(i=>i.sale?.remove.length), ship=items.filter(i=>i.sale?.stage==='ship');
  const ready=s.stock.filter(i=>status(i)==='ready'), old=s.stock.filter(i=>status(i)==='listed'&&ageDays(i.bought)>=30);
  function task(ico,tone,title,list,kind,desc=''){
    if(!list.length)return '';
    const subtitle=desc||(list.length===1?esc(list[0].name):count(list.length,'article'));
    return btn('task',`<span class="task-ico ${tone}">${icon(ico,21)}</span><span class="task-text"><b>${title}</b><small>${subtitle}</small></span>${icon('right',17)}`,{cls:'task',val:kind});
  }
  const journal=waiting(state.inbox);
  const tasks=[
    journal.length?btn('sync',`<span class="task-ico blue">${icon('sync',21)}</span><span class="task-text"><b>${count(journal.length,'transaction')} à vérifier</b><small>Vérifier les propositions de suivi</small></span>${icon('right',17)}`,{cls:'task'}):'',
    task('truck','blue',count(ship.length,'colis à expédier','colis à expédier'),ship,'ship'),
    task('unlink','orange',count(pending.reduce((n,i)=>n+i.sale.remove.length,0),'annonce à retirer','annonces à retirer'),pending,'remove',
      pending.length===1?esc(pending[0].sale.remove.join(' et '))+' · '+esc(pending[0].name):'Après une vente sur un autre site'),
    task('edit','purple',count(ready.length,'article à publier','articles à publier'),ready,'ready',ready.length>1?'En attente d’une annonce':''),
    task('clock','neutral',count(old.length,'prix à revoir','prix à revoir'),old,'old','En ligne et acheté il y a au moins 30 jours')
  ].filter(Boolean);
  return `<div class="grid dashboard">
      <section class="hero ${Math.abs(s.net)>=1000000||s.revenue>=10000000?'big-figures':''}">
        <div class="hero-copy"><div class="hero-label">Bénéfice net ${icoBtn('formula','info','Comment est calculé le bénéfice ?')}</div>
          <div class="hero-total ${Math.abs(s.net)>99999||s.net<0?'long':''}">${money(s.net)}</div>
          <div class="hero-pair"><div><span>Chiffre d’affaires</span><strong>${money(s.revenue)}</strong></div><div><span>Ventes</span><strong>${s.sales.length}</strong></div></div>
        </div>
        <div class="hero-art"><img alt="" fetchpriority="high" src="./assets/shop.webp"></div>
      </section>
      <section class="card stock-meter">
        <div class="card-head"><h2>Stock actuel</h2>${btn('go','Voir le stock',{val:'stock',cls:'link'})}</div>
        <div class="stock-figure">${money(s.tied)}<span>immobilisés</span></div>
        <div class="meter" aria-hidden="true">${['listed','ready','hold'].filter(k=>s.stockCounts[k]).map(k=>`<span class="${k}" style="flex:${s.stockCounts[k]}"></span>`).join('')}</div>
        <div class="legend">${['listed','ready','hold'].map(k=>btn('stock-filter',`<i class="swatch ${k}"></i><b>${s.stockCounts[k]}</b> ${k==='hold'&&s.stockCounts[k]>1?'réservés':STATUS[k].toLowerCase()}`,{val:k})).join('')}</div>
      </section>
      <section class="card latest">
        <div class="card-head"><h2>Ventes récentes</h2>${btn('go','Tout voir',{cls:'link',val:'sales'})}</div>
        ${s.sales.length?`<div class="rows">${s.sales.slice(0,5).map(i=>row(i,'latest')).join('')}</div>`:empty('Aucune vente sur la période',s.stock.length?'Choisis un article de ton stock pour enregistrer son prix de vente.':'Enregistre un premier achat pour suivre sa revente.',s.stock.length?sellBtn():addBtn())}
      </section>
      <section class="card tasks">
        <div class="card-head"><h2>À traiter</h2>${tasks.length?`<span class="counter">${tasks.length}</span>`:''}
          ${!journal.length?btn('sync','Synchronisation',{ico:'sync',cls:'link sync-entry',title:'Synchronisation des notifications'}):''}</div>
        ${tasks.length?`<div class="task-list">${tasks.join('')}</div>`:`<div class="calm">${icon('confirm',28)}<b>Tout est à jour</b><span>Les prochains rappels apparaîtront ici.</span></div>`}
        <div class="quick-desktop">${s.stock.length?sellBtn():addBtn()}</div>
      </section>
    </div>`;
}
export function row(i,mode='stock'){
  const sold=!!i.sale, latest=mode==='latest', p=profit(i);
  const reference=i.ref?'#'+esc(i.ref):esc(i.type);
  const when=shortDate(sold?i.sale.date:i.bought);
  const price=sold?i.sale.price:i.target;
  const stockChannels=i.listed.map(channel).join(' ');
  return btn('detail',`
    ${art(i)}
    <span class="row-copy"><b>${esc(i.name)}</b>
      <span class="row-sub">${sold?`<span class="row-ref">${reference}<span> · </span></span>${when}`:`${reference}<span> · </span>${esc(i.place||i.condition)}`}</span>
      <span class="mobile-tags">${sold?channel(i.sale.channel):badge(i)}${!latest&&sold?badge(i):''}</span>
    </span>
    <span class="row-tags">${sold?channel(i.sale.channel):stockChannels||'<span class="muted">Sans annonce</span>'}${!latest?badge(i):''}</span>
    <span class="row-money"><b>${price===null?'À fixer':money(price)}</b>
      ${sold?`<small class="${rising(p)}">${signed(p)}</small>`:`<small>Coût ${money(cost(i))}</small>`}
    </span>${icon('right',16)}`,{val:i.id,cls:'product-row '+mode});
}
function directory(state){
  const sales=state.tab==='sales', f=state.filters, statuses=sales?STAGES:STATUS;
  const options=Object.entries(statuses).map(([v,t])=>[v,v==='paid'?'Encaissées':v==='hold'?'Réservés':t]);
  return `<section class="card directory">
    <div class="toolbar">
      <label class="search">${icon('search',21)}<input type="search" name="q" value="${esc(f.q)}" placeholder="Nom ou référence…" aria-label="Rechercher un article"></label>
      <div class="filter-options">
        ${select('platform',{'':'Plateforme',...Object.fromEntries(CHANNELS.map(x=>[x,x]))},f.platform,'Filtrer par plateforme')}
        ${select('sort',{'new':'Plus récents',old:'Plus anciens',high:sales?'Meilleurs gains':'Coûts élevés',low:sales?'Gains les plus bas':'Coûts faibles',az:'Nom A à Z'},f.sort,'Trier les articles')}
      </div>
      ${sales?sellBtn():btn('new','Nouvel achat',{ico:'add',cls:'btn primary only-tablet'})}
    </div>
    <div class="filter-chips" aria-label="Filtrer par statut">${[['',sales?'Toutes':'Tous'],...options,...(sales?[['remove','Annonce à retirer']]:[['aged','Achat ≥ 30 j']])].map(([key,label])=>btn('filter',label,{val:key,cls:'chip'+(f.status===key?' selected':''),attrs:'aria-pressed="'+(f.status===key)+'"'})).join('')}</div>
    <div id="results">${results(state)}</div>
    </section>`;
}
export function filtered(state){
  const sales=state.tab==='sales', f=state.filters;
  const list=summary(state.items,state.period)[sales?'sales':'stock'];
  const date=i=>sales?i.sale.date:i.bought;
  const amount=sales?profit:cost;
  const matchStatus=i=>{
    if(!f.status)return true;
    if(f.status==='remove')return i.sale?.remove.length;
    if(f.status==='aged')return status(i)==='listed'&&ageDays(i.bought)>=30;
    return f.status===status(i);
  };
  return list.filter(i=>matches(i,f.q)&&matchStatus(i)&&(!f.platform||(sales?i.sale.channel===f.platform:i.listed.includes(f.platform))))
    .sort((a,b)=>{switch(f.sort){case 'az':return a.name.localeCompare(b.name,'fr');case 'old':return date(a).localeCompare(date(b));case 'high':return amount(b)-amount(a);case 'low':return amount(a)-amount(b);default:return date(b).localeCompare(date(a))}});
}
export function results(state){
  const list=filtered(state), sales=state.tab==='sales',f=state.filters;
  const sum=list.reduce((v,i)=>v+(sales?profit(i):cost(i)),0), reset=f.status||f.q||f.platform;
  return `<div class="result-meta"><div aria-live="polite">${sales?count(list.length,'vente'):count(list.length,'article')} · <b>${money(sum)}</b> ${sales?'de résultat':'de stock'}</div>${reset?btn('clear','Effacer les filtres',{cls:'link'}):''}</div>
    ${list.length?`<div class="rows">${list.slice(0,state.limit).map(i=>row(i,state.tab)).join('')}</div>
      ${list.length>state.limit?btn('more','Afficher la suite',{cls:'btn secondary more'}):''}`:
      reset?empty('Aucun résultat','Essaie un autre nom ou ajuste les filtres.',btn('clear','Effacer les filtres',{cls:'btn secondary'})):
      sales?empty('Aucune vente sur la période','Élargis la période ou sélectionne un article à vendre.',sellBtn()):
      empty('Ton stock est vide','Renseigne ton premier achat, même si tu n’as pas encore fixé le prix de revente.',addBtn())}`;
}
function chart(s,scope){
  if(!s.sales.length)return empty('Aucune vente à afficher','Choisis une autre période pour voir tes résultats.');
  const today=localDate(), start=periodStart(scope,today)||s.sales.at(-1).sale.date;
  const days=ageDays(start,today)+1, groups=Math.min(6,days);
  const data=Array.from({length:groups},(_,i)=>{
    const from=addDays(start,Math.floor(i*days/groups)), to=addDays(start,Math.floor((i+1)*days/groups)-1);
    const v=s.sales.filter(x=>x.sale.date>=from&&x.sale.date<=to).reduce((a,x)=>a+profit(x),0);
    return {from,to,v};
  });
  const hi=Math.max(0,...data.map(a=>a.v)), lo=Math.min(0,...data.map(a=>a.v)), span=(hi-lo)||1;
  const zero=Math.max(6,Math.min(94,100*hi/span));
  return `<div class="chart-bars">${data.map(({from,to,v})=>{
    const height=v>=0?zero*v/(hi||1):(100-zero)*v/(lo||-1);
    return `<div class="chart-col"><div class="bar-zone"><div class="zero" style="top:${zero}%"></div>
      <div class="bar ${v<0?'negative':''}" style="height:${height}%;top:${v<0?zero:zero-height}%"></div></div>
      <small>${new Date(from+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'})}</small></div>`;
  }).join('')}</div>
  <div class="chart-legend">${data.map(({from,to,v})=>`<div><span>${fullDate(from)}${from!==to?' – '+fullDate(to):''}</span><b class="${rising(v)}">${signed(v)}</b></div>`).join('')}</div>`;
}
function report(s,scope){
  const lines=[['Chiffre d’affaires',s.revenue],['Coût des articles vendus',-s.costSold],['Frais de vente et envois',-s.fees]];
  return `<div class="report-grid grid">
    <section class="card results-card"><div class="card-head"><h2>Résultat des ventes</h2>${icoBtn('formula','info','Détail du calcul')}</div>
      <div class="ledger-lines">${lines.map(([k,v])=>`<div><span>${k}</span><b>${money(v||0)}</b></div>`).join('')}
        <div class="net-line"><strong>Bénéfice net</strong><strong class="${rising(s.net)}">${money(s.net)}</strong></div>
      </div><div class="stats-pair"><div><small>Marge sur les ventes</small><b>${pct(s.margin)}</b></div><div><small>Bénéfice moyen</small><b>${s.sales.length?money(Math.round(s.net/s.sales.length)):'—'}</b></div></div>
      <p class="fine">Ventes enregistrées, même avant encaissement. Hors impôts et cotisations.</p>
    </section>
    <section class="card by-channel"><div class="card-head"><h2>Par plateforme</h2></div>
      ${CHANNELS.map(c=>{
        const list=s.sales.filter(i=>i.sale.channel===c),net=list.reduce((a,i)=>a+profit(i),0),revenue=list.reduce((a,i)=>a+i.sale.price,0);
        const ratio=s.revenue?revenue/s.revenue*100:0;
        return btn('channel-report',`<span>${channel(c)}<small>${count(list.length,'vente')}</small></span><span><b>${money(revenue)}</b> <small class="${rising(net)}">${signed(net)} nets</small></span><span class="bar-track"><i class="${c==='Vinted'?'vinted':c==='Leboncoin'?'lbc':'other'}" style="width:${ratio}%"></i></span>`,{cls:'channel-row',val:c})
      }).join('')}
    </section>
    <section class="card evolution"><div class="card-head"><h2>Bénéfice par période</h2></div>${chart(s,scope)}</section>
    <section class="card report-stock"><div class="card-head"><h2>Stock actuel</h2>${btn('go','Voir le stock',{cls:'link',val:'stock'})}</div>
      <div class="ledger-lines"><div><span>Argent immobilisé</span><b>${money(s.tied)}</b></div><div><span>Articles non vendus</span><b>${s.stock.length}</b></div>
      <div><span>Achetés depuis 30 jours ou plus</span><b>${s.stock.filter(i=>ageDays(i.bought)>=30).length}</b></div>
      <div><span>Prix de vente visés</span><b>${money(s.stock.reduce((a,i)=>a+(i.target??0),0))}</b></div></div>
      <p class="fine">Le stock ne dépend pas de la période choisie. ${count(s.stock.filter(i=>i.target!==null).length,'article chiffré','articles chiffrés')} sur ${s.stock.length}. Les prix visés ne sont pas des gains réalisés.</p>
    </section>
    </div>`;
}
