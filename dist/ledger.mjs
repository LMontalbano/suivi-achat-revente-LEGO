/** Pure domain operations. Every amount is a non-negative integer in cents,
 * except calculated profits; dates are local YYYY-MM-DD strings. */
export const CHANNELS = ['Vinted', 'Leboncoin', 'Autre'];
export const ORIGINS = ['Vinted', 'Leboncoin', 'Brocante', 'Boutique', 'Autre'];
export const PURPOSES = {resale:'Revente',collection:'Ma collection'};
export const purposeOf=i=>i.purpose===undefined?'resale':i.purpose;
export const isPersonal=i=>purposeOf(i)==='collection';
export const inStock=i=>!i.sale&&!isPersonal(i);
export const originalPurpose=i=>i.purposeHistory?.[0]?.from||purposeOf(i);
export const TYPES = ['Set', 'Lot', 'Figurines', 'Pièces'];
export const CONDITIONS = ['Neuf scellé', 'Neuf ouvert', 'Occasion complète', 'Incomplet', 'À vérifier'];
export const STAGES = {ship:'À expédier', transit:'En transit', paid:'Encaissée'};
export const STATUS = {ready:'À publier', listed:'En ligne', hold:'Réservé'};
export const ART = {lot:'Briques',car:'Voiture',flowers:'Fleurs',tree:'Bonsaï',castle:'Château',van:'Camion',tower:'Phare',train:'Train',house:'Maison',camera:'Appareil photo',boat:'Bateau',rocket:'Fusée',racer:'Course',shop:'Boutique'};
export const PERIODS = {'30d':'30 derniers jours', month:'Ce mois', '90d':'90 derniers jours', year:'Cette année', all:'Toutes les dates'};
export const MAX_ITEMS = 10000;
export const MAX_CENTS = 999999999;
export const MAX_BACKUP = 64 * 1024 * 1024;

export function uid(){
  return globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
}
export function localDate(d=new Date()) {
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export function validDate(v) {
  if(typeof v!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || v<'1900-01-01')return false;
  const d=new Date(v+'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10)===v;
}
export function addDays(iso,days){
  const d=new Date(iso+'T00:00:00Z');
  d.setUTCDate(d.getUTCDate()+days);
  return d.toISOString().slice(0,10);
}
export function periodStart(period,now=localDate()){
  switch(period){
    case '30d': return addDays(now,-29);
    case '90d': return addDays(now,-89);
    case 'month': return now.slice(0,7)+'-01';
    case 'year': return now.slice(0,4)+'-01-01';
    default:return '';
  }
}
export const ageDays=(iso,now=localDate())=>Math.round((Date.parse(now)-Date.parse(iso))/86400000);
export function cents(value,optional=false){
  const raw=String(value??'').trim();
  if(!raw&&optional)return 0;
  if(!/^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[,.]\d{1,2})?$/.test(raw))return NaN;
  const [whole,frac='']=raw.replace(/\s/g,'').replace(',','.').split('.');
  const n=Number(whole)*100+Number(frac.padEnd(2,'0'));
  return Number.isSafeInteger(n)&&n<=MAX_CENTS?n:NaN;
}
export const cost = i => i.buy+i.incoming+i.extra;
export const saleCosts = i => i.sale ? i.sale.fees+i.sale.shipping : 0;
export const profit = i => i.sale ? i.sale.price-cost(i)-saleCosts(i) : 0;
export const status = i => i.sale ? i.sale.stage : isPersonal(i)?'collection':i.reserved ? 'hold' : i.listed.length ? 'listed':'ready';
export function visibleSales(items,period='all',today=localDate()){
  const start=periodStart(period,today);
  return items.filter(i=>i.sale && i.sale.date>=start && i.sale.date<=today)
    .sort((a,b)=>b.sale.date.localeCompare(a.sale.date));
}
export function summary(items,period='all',today=localDate()){
  const stock=items.filter(inStock), collection=items.filter(isPersonal), sales=visibleSales(items,period,today);
  const start=periodStart(period,today),acquired=items.filter(i=>i.bought>=start&&i.bought<=today);
  const sum=(list,fn)=>list.reduce((v,i)=>v+fn(i),0);
  const revenue=sum(sales,i=>i.sale.price), net=sum(sales,profit);
  return {stock,collection,sales,revenue,net,costSold:sum(sales,cost), fees:sum(sales,saleCosts),
    collected:sum(collection,cost),acquiredCost:sum(acquired,cost),
    personalPurchases:sum(acquired.filter(i=>originalPurpose(i)==='collection'),cost),
    margin:revenue ? net/revenue*100 : null,
    tied:sum(stock,cost), stockCounts:Object.fromEntries(Object.keys(STATUS).map(s=>[s,stock.filter(i=>status(i)===s).length])),
    pending:sum(sales.filter(i=>i.sale.stage!=='paid'),i=>i.sale.price-i.sale.fees)};
}
export function fold(s){
  return String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
}
export function matches(i,q) {
  const full=fold([i.name,i.ref,i.type,i.lotName,i.place,i.source,i.condition,i.note,PURPOSES[purposeOf(i)],i.listed.join(' '),i.sale?.channel].join(' '));
  return fold(q).split(/\s+/).every(word=>full.includes(word));
}
function check(v,error='Fichier de sauvegarde incorrect.'){if(!v)throw new Error(error)}
function string(v,max=100,min=0){
  check(typeof v==='string' && v.length<=max && v.trim().length>=min && !v.includes('\0'),'Texte de fiche invalide ou trop long.');return v.trim();
}
function amount(v){check(Number.isSafeInteger(v)&&v>=0&&v<=MAX_CENTS,'Montant invalide. Saisis un montant positif avec deux décimales au maximum.');return v}
function date(v,today){check(validDate(v)&&v<=today,'La date doit être valide et ne pas dépasser aujourd’hui.');return v}
function oneOf(v,opts){check(opts.includes(v),'Valeur inconnue dans une fiche.');return v}
function channels(v){check(Array.isArray(v)&&v.length<=CHANNELS.length&&new Set(v).size===v.length);return v.map(x=>oneOf(x,CHANNELS))}
function id(v){check(typeof v==='string'&&/^[a-zA-Z0-9_-]{1,72}$/.test(v),'Identifiant de fiche invalide.');return v}
/** A transfer changes what an owned item is for, never its purchase or ID.
 * Keep the target for historical reference, not as the next asking price. */
export function transfer(item,to,today=localDate()){
  oneOf(to,Object.keys(PURPOSES));
  check(!item.sale,'Une vente ne peut pas être déplacée dans la collection.');
  const from=purposeOf(item);
  if(from===to)return item;
  check(!item.reserved&&!item.listed.length,'Libère la réservation et retire les annonces avant de changer de destination.');
  const event={from,to,on:today,target:item.target};
  return {...item,purpose:to,purposeHistory:[...(item.purposeHistory||[]),event],
    target:null,listed:[],reserved:false,listingIds:undefined};
}
function history(item,purpose,today){
  const events=item.purposeHistory===undefined?[]:item.purposeHistory;
  check(Array.isArray(events)&&events.length<=10000,'Historique de destination invalide.');
  let previous,dateOfChange='';
  const clean=events.map(event=>{
    check(event&&typeof event==='object'&&!Array.isArray(event),'Transfert invalide.');
    const from=oneOf(event.from,Object.keys(PURPOSES)),to=oneOf(event.to,Object.keys(PURPOSES));
    check(from!==to&&(!previous||from===previous),'Destinations incohérentes.');
    const on=date(event.on,today);
    check(on>=dateOfChange,'Dates de transfert incohérentes.');
    const target=event.target===null?null:amount(event.target);
    check(from==='resale'||target===null,'Une pièce personnelle ne peut pas avoir de prix visé.');
    previous=to;dateOfChange=on;
    return {from,to,on,target};
  });
  check(!previous||previous===purpose,'L’historique ne correspond pas à la destination de cette fiche.');
  return clean;
}
export function validateItem(i,today=localDate()){
  check(i && typeof i==='object'&&!Array.isArray(i));
  check(typeof i.reserved==='boolean');
  const r={id:id(i.id),name:string(i.name,100,1),ref:string(i.ref,40),type:oneOf(i.type,TYPES),
    condition:oneOf(i.condition,CONDITIONS),art:oneOf(i.art,Object.keys(ART)),source:oneOf(i.source,ORIGINS),
    bought:date(i.bought,today),buy:amount(i.buy),incoming:amount(i.incoming),extra:amount(i.extra),
    target:i.target===null?null:amount(i.target),reserved:i.reserved,listed:channels(i.listed),
    place:string(i.place,80),note:string(i.note,1200),lotName:string(i.lotName,100),lotId:i.lotId?id(i.lotId):'',
    photo:'',sale:null};
  r.purpose=oneOf(purposeOf(i),Object.keys(PURPOSES));
  r.purposeHistory=history(i,r.purpose,today);
  if(isPersonal(r))check(!r.reserved&&!r.listed.length&&!Object.keys(i.listingIds??{}).length&&r.target===null&&i.sale===null,
    'Un article de collection ne peut pas avoir de vente, de réservation, de prix visé ou d’annonce.');
  check(Boolean(r.lotId)===Boolean(r.lotName),'Lot incomplet.');
  if(i.listingIds!==undefined){
    check(i.listingIds&&typeof i.listingIds==='object'&&!Array.isArray(i.listingIds),'Numéros d’annonce incorrects.');
    const ids={};
    for(const [platform,value] of Object.entries(i.listingIds)){
      check(['Vinted','Leboncoin'].includes(platform)&&typeof value==='string'&&/^\d{4,24}$/.test(value),'Le numéro d’annonce comporte 4 à 24 chiffres.');
      if(r.listed.includes(platform))ids[platform]=value;
    }
    if(Object.keys(ids).length)r.listingIds=ids;
  }
  if(i.photo){
    check(typeof i.photo==='string'&&i.photo.length<=350000 && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(i.photo),'Photo non reconnue ou trop volumineuse.');
    r.photo=i.photo;
  }
  if(i.sale!==null){
    const s=i.sale;check(s&&typeof s==='object');
    r.sale={channel:oneOf(s.channel,CHANNELS),price:amount(s.price),date:date(s.date,today),
      fees:amount(s.fees),shipping:amount(s.shipping),stage:oneOf(s.stage,Object.keys(STAGES)),remove:channels(s.remove)};
    check(r.sale.date>=r.bought,'La date de vente précède la date d’achat.');
    check(r.sale.remove.every(c=>c!==r.sale.channel&&r.listed.includes(c)),'Rappel d’annonce incohérent.');
  }
  return r;
}
export function validateAll(items,today=localDate()){
  check(Array.isArray(items)&&items.length<=MAX_ITEMS,'La liste des fiches est manquante ou trop longue.');
  const ids=new Set();
  return items.map((item,k)=>{
    try{
      const i=validateItem(item,today);check(!ids.has(i.id),'Identifiant en double.');
      ids.add(i.id);return i;
    }catch(e){throw new Error('Fiche '+(k+1)+' : '+e.message)}
  });
}
export function recordSale(i,values){
  check(!isPersonal(i),'Passe d’abord cet article en revente depuis Ma collection.');
  const same=i.sale?.channel===values.channel;
  const remove=same?[...i.sale.remove]:i.listed.filter(c=>c!==values.channel);
  return {...i,reserved:false,sale:{...values,remove}};
}
/** Largest remainders with stable tie-breaking, no floating-point euros. */
export function allocate(total,weights){
  amount(total);
  check(weights.length>=2&&weights.length<=50&&weights.every(x=>Number.isSafeInteger(x)&&x>0&&x<=10000),'Saisis entre 2 et 50 lignes avec des parts entières positives.');
  const sum=weights.reduce((a,b)=>a+b,0);
  const desc=weights.map((w,k)=>({k,rest:(total*w)%sum})).sort((a,b)=>b.rest-a.rest||a.k-b.k);
  const pieces=weights.map(w=>Math.floor((total*w)/sum));
  const remain=total-pieces.reduce((a,b)=>a+b,0);
  for(let k=0;k<remain;k++)pieces[desc[k].k]++;
  return pieces;
}
/** Apportion cost fields separately, then reconcile each row to its share of total cost. */
export function splitLot(item,rows,today=localDate()){
  check(item.type==='Lot'&&!item.sale&&!item.reserved&&!item.listed.length,'Seul un lot non publié et non réservé peut être réparti.');
  const weights=rows.map(r=>r.weight), total=cost(item);
  const quota=['buy','incoming','extra'].map(field=>allocate(item[field],weights));
  const sum=weights.reduce((a,b)=>a+b,0);
  const target=weights.map(w=>Math.floor(total*w/sum));
  let rem=total-target.reduce((a,b)=>a+b,0);
  for(const {k} of weights.map((w,k)=>({k,r:(total*w)%sum})).sort((a,b)=>b.r-a.r||a.k-b.k)){
    if(rem--<=0)break;target[k]++;
  }
  const delta=target.map((v,k)=>quota.reduce((a,g)=>a+g[k],0)-v);
  for(let i=0;i<rows.length;i++){
    while(delta[i]>0){
      const j=delta.findIndex(d=>d<0),group=quota.find(a=>a[i]>0);
      group[i]--;group[j]++;delta[i]--;delta[j]++;
    }
  }
  return rows.map(({name,ref,art,purpose=purposeOf(item)},k)=>{
    const part={...item,id:uid(),name,ref,art:art||'lot',photo:'',type:'Set',
      lotName:item.name,lotId:item.id,buy:quota[0][k],incoming:quota[1][k],extra:quota[2][k],target:null,
      listed:[],listingIds:undefined,reserved:false,sale:null};
    return transfer(part,purpose,today);
  });
}
export function makeBackup(items,space){
  check(['demo','live'].includes(space));
  return JSON.stringify({app:'briqeo',version:1,space,savedAt:new Date().toISOString(),items:validateAll(items)},null,2);
}
export function readBackup(source,space){
  check(typeof source==='string'&&new Blob([source]).size<=MAX_BACKUP,'Fichier trop volumineux (64 Mo maximum).');
  let file;try{file=JSON.parse(source)}catch{throw new Error('Ce fichier n’est pas un JSON lisible.')}
  check(file?.app==='briqeo'&&file.version===1&&['demo','live'].includes(file.space),'Choisis un fichier JSON exporté par Briqéo.');
  check(file.space===space,'Cette sauvegarde appartient à l’autre espace. Change d’espace avant de la restaurer.');
  return validateAll(file.items);
}
function csvCell(v){
  let s=String(v??'');
  if(typeof v==='string'&&/^[\s\uFEFF]*[=+@\-\t\r\n]/.test(s))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}
export function csv(items){
  const n=v=>v==null?'':(v/100).toFixed(2).replace('.',',');
  const columns=['Nom','Référence','Type','État','Lot d’origine','Rangement','Acheté le','Provenance','Achat (€)','Frais achat (€)','Autres coûts (€)','Coût total (€)','Prix visé (€)','Annonces initiales','Statut','Vendu le','Canal de vente','Prix vendu (€)','Frais vente (€)','Expédition (€)','Résultat (€)','Annonce à retirer','Notes','Destination','Destination initiale','Historique des transferts'];
  return '\uFEFF'+[columns,...items.map(i=>[i.name,i.ref,i.type,i.condition,i.lotName,i.place,i.bought,i.source,n(i.buy),n(i.incoming),n(i.extra),n(cost(i)),n(i.target),i.listed.join(', '),i.sale?STAGES[i.sale.stage]:isPersonal(i)?PURPOSES.collection:STATUS[status(i)],i.sale?.date,i.sale?.channel,n(i.sale?.price),n(i.sale?.fees),n(i.sale?.shipping),i.sale?n(profit(i)):'',i.sale?.remove.join(', '),i.note,
    PURPOSES[purposeOf(i)],PURPOSES[originalPurpose(i)],(i.purposeHistory||[]).map(e=>e.on+' : '+PURPOSES[e.from]+' > '+PURPOSES[e.to]).join(' | ')])].map((row,idx)=>row.map((v,k)=>idx>0&&k===20&&/^-\d+,\d{2}$/.test(v)?'"'+v+'"':csvCell(v)).join(';')).join('\r\n');
}
