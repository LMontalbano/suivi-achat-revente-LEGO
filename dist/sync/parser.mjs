/** Data, not instructions. Parse only positively identified transactional fields.
 * An absent value is null/empty, never a market estimate or the listing target. */
import {addDays, cents, fold, localDate, MAX_CENTS, validDate} from '../ledger.mjs';
import {DOMAINS, MAX_FILE, readEml} from './mail.mjs';
import {listingNumber} from './listings.mjs';

export const platforms=Object.keys(DOMAINS);
export const STAGE_ORDER=['','ship','transit','paid'];
export const KINDS=['buy','sale','update','cancel'];
const nameKey=s=>fold(s).replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
const safeText=s=>String(s||'').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,' ').replace(/\s+/g,' ').trim();
function titleOf(s){
  const t=safeText(s).replace(/^[«"“](.+)[»"”]$/,'$1').trim();
  if(!t||t.length>100||/[<>@]|https?:|www\.|\b\d{1,4}(?: bis)?[, ]+(?:rue|all[ée]e|avenue|boulevard|impasse)\b|\d(?:[\s.()-]*\d){8}|(?:adresse|téléphone|acheteur|acheteuse|vendeur|vendeuse|livrer à|destinataire|expéditeur|email|courriel|coordonnées|IBAN)\s*[:=]/i.test(t))return '';
  return t;
}
const refOf=s=>/^[a-zA-Z0-9._-]{1,24}$/.test(s)?s:'';
const txId=s=>/^(?=[A-Za-z0-9_-]*\d)[A-Za-z0-9][A-Za-z0-9_-]{3,63}$/.test(s)?s.toUpperCase():'';
const frenchMonths=['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
function normalizedDate(s,today){
  const words=nameKey(s).match(/^(\d{1,2})(?:er)? ([a-z]+) (\d{4})$/);
  if(words&&frenchMonths.includes(words[2]))
    s=words[3]+'-'+String(frenchMonths.indexOf(words[2])+1).padStart(2,'0')+'-'+words[1].padStart(2,'0');
  const v=String(s||'').replace(/^(\d\d)[/.-](\d\d)[/.-](\d{4})$/,'$3-$2-$1');
  return validDate(v)&&v<=today?v:'';
}
function amount(s){
  const n=cents(String(s??'').replace(/(?:€|euros?|eur)\s*$/i,'').trim());
  return Number.isSafeInteger(n)?n:null;
}
export function normalizeEvent(raw,today=localDate()){
  if(!raw||!platforms.includes(raw.platform)||!KINDS.includes(raw.kind)||!STAGE_ORDER.includes(raw.stage||''))return null;
  const title=titleOf(raw.title),ref=refOf(raw.ref||''),order=txId(raw.order||'');
  const listing=/^\d{4,24}$/.test(raw.listing||'')?String(raw.listing):'';
  if(!(order||listing||title||ref))return null;
  const entry={platform:raw.platform,kind:raw.kind,stage:raw.stage||'',order,listing,title,ref,date:normalizedDate(raw.date,today)};
  for(const key of ['price','incoming','fees','shipping']){
    const v=raw[key]??null;
    if(v!==null&&(!Number.isSafeInteger(v)||v<0||v>MAX_CENTS))return null;
    entry[key]=v;
  }
  return entry;
}
export const excludedSubject=s=>/\b(?:offre|proposition|favori|recommandations?|actu(?:alite)?s?|message(?:s)?(?: prive)?|newsletter|invitation|code de (?:securite|connexion|verification)|mot de passe|evaluation|negociation|reduction)\b/.test(nameKey(s));
function classify(s){
  if(/\b(?:annule(?:e)?|annulation|rembourse(?:e|ment)?|retour demande|litige)\b/.test(s))return {kind:'cancel',stage:''};
  const buy=/(?:tu (?:as achete|viens d'acheter)|vous (?:avez achete|venez d'acheter)|votre achat|ton achat|confirmation (?:de |de ton |de votre |d')?(?:achat|commande)|(?:ta|votre) commande (?:a (?:bien )?ete |est |bien )?(?:confirmee|validee|passee|enregistree)|merci (?:pour|de) (?:votre|ton) (?:achat|commande)|recu (?:de|du) paiement|paiement effectue pour|commande passee)/.test(s);
  const sale=/(?:tu (?:as vendu|viens de vendre)|vous (?:avez vendu|venez de vendre)|vous avez (?:une |une nouvelle )?vente|nouvelle vente|article vendu\b|(?:ton|votre) article [«"“][^"»”]{1,100}[»"”] (?:est|a ete) vendu|(?:ton|votre) (?:article|lot|objet|produit) (?:est |a (?:bien )?ete )?vendu|a achete (?:votre|ton) (?:article|lot|objet|produit)|confirmation de vente|vente confirmee|(?:ton|votre) bordereau d'envoi|bon d'envoi (?:est )?disponible|vous avez recu un paiement|l'acheteur a (?:paye|effectue le paiement))/.test(s);
  const paid=/(?:argent (?:est )?(?:maintenant |desormais )?disponible|(?:ton|votre) porte-monnaie (?:vinted |leboncoin )?a ete credite|paiement (?:est |a ete )?debloque|versement effectue|fonds (?:ont ete |sont )?(?:verses|debloques))/.test(s);
  const transit=/(?:colis|commande|article|envoi) (?:a (?:bien )?ete |est )?(?:expedie|envoye|en transit)|(?:tu as|vous avez) (?:envoye|expedie)/.test(s);
  if(sale&&buy)return null;
  if(buy)return {kind:'buy',stage:''};
  if(sale)return {kind:'sale',stage:paid?'paid':transit?'transit':'ship'};
  if(paid||transit)return {kind:'update',stage:paid?'paid':'transit'};
  return null;
}
function extractMoney(lines,labels){
  // Never pick the first currency amount, a total, a wallet balance, or a proposed price.
  const values=new Set();
  for(let i=0;i<lines.length;i++){
    const line=lines[i].match(labels);
    if(!line)continue;
    const value=(line[1]||lines[i+1]||'').trim();
    if(/^(?:\d[\d ]{0,14})(?:[,.]\d{1,2})?\s*(?:€|eur|euros?)$/.test(value))values.add(amount(value));
  }
  return values.size===1?[...values][0]:null;
}
export function parseNotification(message,today=localDate()){
  if(!message||!platforms.includes(message.platform)||excludedSubject(message.subject))return null;
  const subject=safeText(message.subject).slice(0,512);
  const lines=String(message.body||'').slice(0,65536).split(/\r?\n/).slice(0,500).map(safeText).filter(Boolean).map(s=>s.slice(0,512));
  const lead=nameKey([subject,...lines.slice(0,12)].join(' ')).slice(0,1200);
  if(/(?:mot de passe|code de verification|verification de votre compte|en attente de paiement|paiement (?:refuse|echoue)|(?:tu as|vous avez) recu (?:un message|une offre)|offre acceptee|accepte (?:ton|votre) offre|paiement (?:a |doit etre )?confirmer)/.test(lead))return null;
  if(/(?:achat|vente|transaction|commande) (?:n'|non |en attente|refus|echou)|\ben attente (?:d'|de )?confirmation/.test(lead))return null;
  let movement=classify(nameKey(subject))||classify(lead);
  // A copied transaction detail may not include a subject or explicit direction.
  // Never override a recognized status, cancellation, offer or opposing direction.
  if(['sale','buy'].includes(message.direction)){
    if(movement&&movement.kind!==message.direction)return null;
    if(!movement&&!excludedSubject(lead))movement={kind:message.direction,stage:message.direction==='sale'?'ship':''};
  }
  if(!movement)return null;
  // Some mail tables put the field name and its value in consecutive rows.
  for(let i=0;i<lines.length-1;i++){
    if(/^(?:article|produit|objet|titre(?: de l'annonce)?|nom de l'article|reference(?: lego)?|date(?: de (?:la )?(?:vente|transaction|commande)| d'achat)?|n° de transaction|commande) *:?$/.test(nameKey(lines[i]))&&
       lines[i+1].length<=110&&!/[:@<>€]/.test(lines[i+1])){
      lines[i]=lines[i].replace(/\s*:\s*$/,'')+' : '+lines[i+1];
    }
  }
  const labels=lines.filter(l=>/^(?:article|objet|produit|set)\s*[:–-]/i.test(l));
  if(new Set(labels.map(nameKey)).size>1)return null;
  const plain=[subject,...lines].join('\n'),normalized=plain.split('\n').map(nameKey),text=normalized.join('\n');
  const order=text.match(/\b(?:n(?:°|º|o\b|umero)|id|reference)\s*(?:de (?:la )?|d'|du )?(?:commande|transaction|vente|achat)\s*[:#-]?\s*([a-z0-9_-]{4,64})\b/)?.[1]
    ||text.match(/\b(?:commande|transaction|achat|vente)\s*(?:(?:n(?:°|º|o\b|umero)|id)\s*[:#-]?|[:#])\s*([a-z0-9_-]{4,64})\b/)?.[1];
  const listing=text.match(/\b(?:n(?:°|º|umero)|id|reference) (?:de l'|d')?annonce\s*[:#-]?\s*(\d{4,24})\b/)?.[1]
    ||text.match(/\bannonce (?:n°|#|id)\s*:?\s*(\d{4,24})\b/)?.[1]
    ||listingNumber(message.platform,plain.match(/^(?:lien (?:de l['’])?annonce|annonce|lien)\s*:\s*(https:\/\/\S{1,2048})$/im)?.[1]);
  let title=plain.match(/^(?:article(?: (?:acheté|vendu))?|nom (?:de l['’]article|du produit)|produit|objet|titre(?: de l['’]annonce)?|annonce|set)\s*[:–-]\s*([^\n]{1,160})$/im)?.[1]
    ||plain.match(/(?:tu as (?:acheté|vendu)|vous avez (?:acheté|vendu)|(?:votre|ton) article)\s*[:–-]?\s*[«"“]([^"»”\n]{1,100})[»"”]/i)?.[1]
    ||subject.match(/(?:tu as (?:acheté|vendu)|vous avez (?:acheté|vendu)|vous venez de vendre|tu viens de vendre|(?:confirmation|récapitulatif) de (?:vente|commande|votre achat)|article vendu|nouvelle vente|votre achat (?:est )?confirmé)\s*[:–-]\s*(.{2,110})/i)?.[1]||'';
  if(!title)title=plain.match(/(?:tu as (?:vendu|acheté)|vous avez (?:vendu|acheté)|vous venez de vendre|tu viens de vendre|bordereau d['’]envoi pour)\s+((?:set )?lego(?:®)? [^\n]{2,94})/i)?.[1]||'';
  if(!title)title=lines.find(s=>/^(?:set\s+)?lego(?:®)?\s+/i.test(s)&&s.length<=100&&!/[:@€]/.test(s))||'';
  title=titleOf(title.replace(/\s+(?:pour|à|[-–])\s*\d+(?:[,.]\d+)?\s*€[!. ]*$/i,''));
  const ref=text.match(/^(?:ref(?:erence)?(?: lego| du set)?|numero de set)\s*[:#-]\s*([\w.-]{2,24})$/m)?.[1]
    ||title.match(/(?:^|[\s#(])(\d{4,6})(?:-\d)?(?=[\s).]|$)/)?.[1];
  const date=text.match(/^date(?: de (?:la )?(?:commande|vente|transaction)| d'achat| de l'achat)?\s*:\s*(\d{4}-\d\d-\d\d|\d\d[/.-]\d\d[/.-]\d{4}|\d{1,2}(?:er)? [a-z]+ \d{4})\b/m)?.[1]||message.date;
  let price=extractMoney(normalized,/^(?:prix(?: de (?:l'article|vente|l'objet|la vente|base)| d'achat| du (?:lot|produit))?|montant (?:de l'article|hors frais))\s*[:–-]?\s*(.*)$/);
  if(price===null&&movement.kind==='sale'){
    // Explicit vendor phrase; no fallback to wallet totals or shipping charges.
    const explicit=text.match(/(?:tu as vendu|vous avez vendu|vous venez de vendre) [^\n]{1,112} pour (\d{1,7}(?:[,.]\d{1,2})?)\s*€[.! ]*(?:\n|$)/)?.[1];
    if(explicit)price=amount(explicit);
  }
  const raw={...movement,platform:message.platform,title,ref,date,price,order,listing};
  if(movement.kind==='buy'){
    const delivery=extractMoney(normalized,/^(?:(?:frais (?:de |d'))?(?:livraison|port|envoi)|expedition)\s*[:–-]?\s*(.*)$/);
    const protection=extractMoney(normalized,/^(?:protection (?:des |de l')?acheteurs?|frais (?:de (?:protection|service|transaction securisee)|acheteur))\s*[:–-]?\s*(.*)$/);
    const combined=extractMoney(normalized,/^(?:port et protection|frais d'achat)\s*[:–-]?\s*(.*)$/);
    raw.incoming=combined??(delivery!==null||protection!==null?(delivery??0)+(protection??0):null);
  }else if(movement.kind==='sale'){
    raw.fees=extractMoney(normalized,/^(?:commission vendeur|frais (?:de vente|vendeur))\s*[:–-]?\s*(.*)$/);
    raw.shipping=extractMoney(normalized,/^(?:port (?:a (?:ta|votre) charge|vendeur)|emballage vendeur)\s*[:–-]?\s*(.*)$/);
  }
  return normalizeEvent(raw,today);
}
export const CSV_HEADER='plateforme;operation;transaction;date;article;reference;prix;frais_achat;frais_vente;port_vendeur;statut;annonce';
export const CSV_EXAMPLE=CSV_HEADER+'\r\nVinted;achat;VT-10001;2025-03-10;Voiture de course;60322;12,00;2,95;;;;\r\nLeboncoin;vente;LBC-20001;2025-03-15;Voiture de course;60322;25,00;;0,00;0,50;expedie;123456789';
function csvRow(line){
  let cell='',quoted=false;
  const row=[];
  for(let i=0;i<line.length;i++){
    if(line[i]==='"'){
      if(quoted&&line[i+1]==='"'){cell+='"';i++}else quoted=!quoted;
    }else if(!quoted&&line[i]===';'){row.push(cell.trim());cell=''}
    else cell+=line[i];
  }
  if(quoted)throw new Error('Une ligne CSV contient des guillemets non fermés.');
  return [...row,cell.trim()];
}
export function parseCsv(text,today=localDate()){
  const [header,...rows]=text.trim().split(/\r?\n/).filter(s=>s.trim());
  if(nameKey(header)!==CSV_HEADER)throw new Error('En-tête CSV inconnu. Utilise le modèle Briqéo, pas l’export du bilan.');
  if(rows.length<1||rows.length>300)throw new Error('Prévois 1 à 300 lignes par CSV.');
  return rows.map((row,i)=>{
    const fields=csvRow(row);
    const [market,action,order,date,title,ref,p,b,f,s,step,listing]=fields;
    const kind=new Map([['achat','buy'],['vente','sale'],['suivi','update'],['annulation','cancel']]).get(nameKey(action));
    const stage=new Map([['',kind==='sale'?'ship':''],['a expedier','ship'],['expedie','transit'],['en transit','transit'],['encaisse','paid']]).get(nameKey(step));
    const platform=platforms.find(k=>fold(k)===fold(market));
    const entry=normalizeEvent({platform,kind,order,date,title,ref,listing,stage,
      price:amount(p),incoming:amount(b),fees:amount(f),shipping:amount(s)},today);
    if(fields.length!==12||!entry||!entry.order||!entry.date||stage===undefined||
      (kind==='update'&&!stage)||(['buy','cancel'].includes(kind)&&!!stage)||
      (title&&!entry.title)||(ref&&!entry.ref)||(listing&&!entry.listing)||
      [p,b,f,s].some(x=>x&&amount(x)===null)||(kind==='buy'&&(f||s))||(kind==='sale'&&b))
      throw new Error('Ligne CSV '+(i+2)+' incorrecte : vérifie la transaction, la date, les montants et le statut.');
    return entry;
  });
}
export async function readFiles(files,platform,direction=''){
  if(!files.length||files.length>30||files.some(f=>f.size>MAX_FILE)||files.reduce((s,f)=>s+f.size,0)>10*1024*1024)
    throw new Error('Maximum : 30 fichiers, 2 Mio chacun et 10 Mio au total.');
  const events=[];
  for(const file of files){
    if(/\.eml$/i.test(file.name))events.push(parseNotification(readEml(new Uint8Array(await file.arrayBuffer()))));
    else if(/\.txt$/i.test(file.name))events.push(parseNotification({platform,direction,body:await file.text()}));
    else if(/\.csv$/i.test(file.name))events.push(...parseCsv(await file.text()));
    else throw new Error('Format non pris en charge : choisis un fichier EML, TXT ou CSV.');
  }
  if(events.length>300)throw new Error('Limite de 300 lignes ou notifications par import.');
  return events;
}
/** Fictitious inputs exercise the same parser as a pasted message. */
export function demoEvents(today=localDate()){
  const sale={platform:'Vinted',subject:'Tu as vendu un article !',date:addDays(today,-1),
    body:'Commande n° VT-60336\nArticle : Train de marchandises\nRéférence : 60336\nPrix de vente : 104,00 €'};
  return [sale,{platform:'Leboncoin',subject:'Votre achat est confirmé',date:today,
    body:'N° de transaction : LBC-71242\nArticle : LEGO Le petit fleuriste 40680\nPrix de l’article : 18,50 €\nLivraison : 2,35 €\nFrais de service : 1,20 €'},
    {platform:'Vinted',subject:'Le colis est en transit',body:'Commande n° VT-60336',date:today},
    sale,{platform:'Vinted',subject:'Nouvelle offre',body:'Une proposition de 90 €'}].map(e=>parseNotification(e,today));
}
