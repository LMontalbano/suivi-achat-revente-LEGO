/** The inbox is a journal of suggestions, never an authoritative payment feed.
 * Store only the normalized fields, content fingerprints and a local link. */
import {fold, isPersonal, uid, localDate, matches, validateAll, readBackup, MAX_BACKUP} from '../ledger.mjs';
import {normalizeEvent, STAGE_ORDER} from './parser.mjs';

export const emptyInbox=()=>({entries:[],last:null});
export const waiting=inbox=>inbox?.entries.filter(r=>r.state==='waiting')||[];
const key=e=>e.order?e.platform+':'+e.order:'';
const id=s=>typeof s==='string'&&/^[\w-]{1,72}$/.test(s);
const fieldKeys=['price','incoming','shipping','fees'];
const recordKeys=['platform','kind','order','listing','title','ref','date','stage',...fieldKeys];
const sources=['gmail','demo','file','paste'];
const maxRows=10000;
function requireValue(test){if(!test)throw new Error('Données de synchronisation incohérentes ou trop volumineuses.')}
export function validateInbox(inbox,space){
  requireValue(['demo','live'].includes(space)&&Array.isArray(inbox?.entries)&&inbox.entries.length<=maxRows);
  const ids=new Set(),orders=new Set(),fingerprints=new Set();
  const entries=inbox.entries.map(row=>{
    const clean=normalizeEvent(row,'9999-12-31');
    requireValue(clean&&recordKeys.every(k=>clean[k]===row[k])&&id(row.id)&&!ids.has(row.id));
    requireValue(!key(row)||!orders.has(key(row)));
    requireValue(typeof row.conflict==='boolean'&&['waiting','ignored','applied'].includes(row.state));
    requireValue((!row.itemId&&row.itemId==='')||id(row.itemId));
    requireValue(row.state!=='applied'||row.itemId);
    requireValue(Array.isArray(row.hashes)&&row.hashes.length>0&&row.hashes.length<=100);
    for(const h of row.hashes){
      requireValue(typeof h==='string'&&/^[0-9a-f]{64}$/.test(h)&&!fingerprints.has(h));
      fingerprints.add(h);
    }
    ids.add(row.id);if(key(row))orders.add(key(row));
    return {...clean,id:row.id,itemId:row.itemId,state:row.state,conflict:row.conflict,hashes:[...row.hashes]};
  });
  const stat=inbox.last;
  let last=null;
  if(stat!==null){
    requireValue(sources.includes(stat?.source)&&(stat.source==='demo')===(space==='demo'));
    requireValue(Number.isSafeInteger(stat.at)&&stat.at>0&&stat.at<8640000000000000);
    requireValue(typeof stat.more==='boolean');
    last={source:stat.source,at:stat.at,more:stat.more};
    for(const k of ['added','merged','duplicates','skipped']){
      requireValue(Number.isInteger(stat[k])&&stat[k]>=0&&stat[k]<=300);
      last[k]=stat[k];
    }
  }
  return {entries,last};
}
async function fingerprint(event){
  const payload=new TextEncoder().encode(JSON.stringify(recordKeys.map(k=>event[k])));
  const hash=await crypto.subtle.digest('SHA-256',payload);
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
const rank=s=>STAGE_ORDER.indexOf(s);
function combine(row,event,hash){
  if(row.hashes.length>=100)throw new Error('Trop de notifications distinctes pour une même transaction. Aucun import effectué.');
  const next={...row,hashes:[...row.hashes,hash]};
  const sameRole=row.kind===event.kind;
  let alert=false;
  if(event.kind==='cancel'){
    next.kind='cancel';next.stage='';alert=row.kind!=='cancel';
  }else if(row.kind!=='cancel'){
    if(row.kind==='update'&&event.kind!=='update'){
      next.kind=event.kind;next.date=event.date;alert=true;
    }else if(!sameRole&&event.kind!=='update'){
      next.conflict=true;alert=true;
    }
    if(next.kind==='buy')next.stage='';
    else if(rank(event.stage)>rank(row.stage)){next.stage=event.stage;alert=true}
  }
  for(const field of ['title','ref','listing',...fieldKeys]){
    const value=event[field];
    if(value===null||value==='')continue;
    if(next[field]===null||next[field]==='')next[field]=value;
    else if(field!=='title'&&value!==next[field]){next.conflict=true;alert=true}
  }
  next.date ||= event.date;
  if(alert&&row.state!=='ignored')next.state='waiting';
  if(alert&&event.kind==='cancel'&&row.itemId)next.state='waiting';
  return next;
}
/** Only order IDs merge successive events. Listing IDs, references and names
 * guide matching but never authorize a stock change or a transfer of fees. */
export async function collect(inbox,events,{space,source,more=false,now=Date.now(),today=localDate()}){
  if(!sources.includes(source)||!['demo','live'].includes(space)||(space==='demo')!==(source==='demo'))
    throw new Error('Cette collecte ne correspond pas à l’espace ouvert.');
  requireValue(Array.isArray(events)&&events.length<=300);
  const entries=[...inbox.entries],index=new Map(),seen=new Set();
  entries.forEach((row,i)=>{
    if(key(row))index.set(key(row),i);
    for(const hash of row.hashes)seen.add(hash);
  });
  const last={source,at:now,more,added:0,merged:0,duplicates:0,skipped:0};
  for(const raw of events){
    const event=normalizeEvent(raw,today);
    if(!event){last.skipped++;continue}
    const hash=await fingerprint(event);
    if(seen.has(hash)){last.duplicates++;continue}
    seen.add(hash);
    const i=index.get(key(event));
    if(i!==undefined){
      entries[i]=combine(entries[i],event,hash);last.merged++;
    }else{
      if(entries.length>=maxRows)throw new Error('Boîte pleine : sauvegarde puis efface le journal avant de recommencer.');
      if(key(event))index.set(key(event),entries.length);
      entries.push({...event,id:uid(),hashes:[hash],state:'waiting',itemId:'',conflict:false});last.added++;
    }
  }
  return validateInbox({entries,last},space);
}
export function identify(inbox,id){
  const row=inbox.entries.find(r=>r.id===id);
  if(!row||row.state!=='waiting')throw new Error('Cette proposition a déjà été traitée.');
  return row;
}
export function decide(inbox,id,state,itemId=''){
  const row=identify(inbox,id);
  if(!['applied','ignored'].includes(state)||(state==='applied'&&!itemId))throw new Error('Choix incomplet.');
  if(row.itemId&&itemId&&row.itemId!==itemId)throw new Error('Cette transaction est déjà liée à une autre fiche.');
  return {...inbox,entries:inbox.entries.map(r=>r===row?{...row,state,itemId:itemId||row.itemId}:r)};
}
/** Keep the import key after cancellation or channel change, but never let a
 * later message about that old sale advance a subsequent sale of the item. */
export function detachSale(inbox,itemId){
  return {...inbox,entries:inbox.entries.map(row=>row.itemId===itemId&&row.kind!=='buy'
    ?{...row,conflict:true}:row)};
}
export function reopen(inbox,id){
  return {...inbox,entries:inbox.entries.map(r=>r.id===id&&r.state==='ignored'?{...r,state:'waiting'}:r)};
}
const normalized=s=>fold(s).replace(/\blego\b/g,' ').replace(/[^a-z0-9]+/g,' ').trim();
export function score(row,item){
  const listed=row.listing&&row.kind!=='buy'&&item.listingIds?.[row.platform]===row.listing;
  const ref=row.ref&&item.ref&&fold(row.ref)===fold(item.ref);
  const title=row.title&&normalized(row.title)&&normalized(row.title)===normalized(item.name);
  const when=row.kind==='buy'?item.bought:item.sale?.date;
  const value=row.kind==='buy'?item.buy:item.sale?.price;
  const channel=row.kind==='buy'?item.source:item.sale?.channel;
  const same=row.date&&row.date===when&&row.price!==null&&row.price===value&&row.platform===channel;
  return (listed?100:0)+(ref?40:0)+(title?30:0)+(same?15:0);
}
export function candidates(row,items,q=''){
  return items.filter(i=>(!row.itemId||i.id===row.itemId)&&matches(i,q))
    .filter(i=>row.kind==='buy'||row.kind==='cancel'||(!isPersonal(i)&&(!i.sale?row.kind==='sale':i.sale.channel===row.platform)))
    .map(item=>({item,score:score(row,item)})).sort((a,b)=>b.score-a.score);
}
export function canAdvance(row,item){
  // A suggested status can never override contradictory merchant data.
  if(!item?.sale||row.price!==null&&row.price!==item.sale.price)return false;
  if(row.ref&&item.ref&&fold(row.ref)!==fold(item.ref))return false;
  const listing=item.listingIds?.[row.platform];
  if(row.listing&&listing&&listing!==row.listing)return false;
  return ['update','sale'].includes(row.kind)&&!row.conflict&&item?.sale?.channel===row.platform
    &&(!row.itemId||row.itemId===item.id)&&rank(row.stage)>rank(item.sale.stage);
}
export function advance(row,item){
  if(!canAdvance(row,item))throw new Error('Suivi incohérent : vérifie la vente dans ta plateforme.');
  return {...item,sale:{...item.sale,stage:row.stage}};
}
/** Called at the same instant as committing a suggestion. Never replace a sale. */
export function applySuggestion(inbox,rowId,items,result){
  const row=identify(inbox,rowId),old=items.find(i=>i.id===result.id);
  if(row.itemId||row.conflict||!['buy','sale'].includes(row.kind))throw new Error('Vérifie manuellement cette transaction.');
  if(row.kind==='buy'){
    if(old||result.sale||result.source!==row.platform)throw new Error('La provenance de cet achat ne correspond pas.');
  }else{
    if(!old||old.sale||isPersonal(old)||isPersonal(result)||result.sale?.channel!==row.platform)throw new Error('Article déjà vendu ou plateforme différente.');
    if(row.listing&&items.some(i=>i.id!==old.id&&i.listingIds?.[row.platform]===row.listing))
      throw new Error('Cette annonce est liée à une autre fiche. Vérifie son numéro avant de continuer.');
    if(row.listing&&old.listingIds?.[row.platform]&&old.listingIds[row.platform]!==row.listing)
      throw new Error('Le numéro de l’annonce ne correspond pas à cette fiche.');
    if(row.listing)result={...result,listed:[...new Set([...result.listed,row.platform])],
      listingIds:{...result.listingIds,[row.platform]:row.listing}};
  }
  return {items:old?items.map(i=>i===old?result:i):[result,...items],inbox:decide(inbox,rowId,'applied',result.id)};
}
export function backupSpace(items,space,inbox){
  // v2 readers would silently treat personal pieces as resale inventory.
  return JSON.stringify({app:'briqeo',version:3,space,savedAt:new Date().toISOString(),
    items:validateAll(items),inbox:validateInbox(inbox,space)},null,2);
}
export function restoreSpace(text,space){
  if(typeof text!=='string'||new Blob([text]).size>MAX_BACKUP)throw new Error('Fichier trop volumineux (64 Mio maximum).');
  let file;try{file=JSON.parse(text)}catch{throw new Error('Ce fichier n’est pas un JSON lisible.')}
  if(file?.version===1)return {items:readBackup(text,space),inbox:emptyInbox(),legacy:true};
  if(file?.app!=='briqeo'||![2,3].includes(file.version))throw new Error('Choisis une sauvegarde JSON exportée par Briqéo.');
  if(file.space!==space)throw new Error('Cette sauvegarde appartient à l’autre espace. Change d’espace avant de la restaurer.');
  if(file.version===3&&(!Array.isArray(file.items)||file.items.some(i=>!i?.purpose||!Array.isArray(i.purposeHistory))))
    throw new Error('Une destination ou son historique manque dans cette sauvegarde.');
  return {items:validateAll(file.items),inbox:validateInbox(file.inbox,space),legacy:false};
}
