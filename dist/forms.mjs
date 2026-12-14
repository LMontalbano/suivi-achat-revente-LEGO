import {ART, STAGES, TYPES, ORIGINS, CONDITIONS, CHANNELS, localDate, cost, profit,
  recordSale, validateItem, splitLot, uid, cents, isPersonal, purposeOf, transfer, PURPOSES} from './ledger.mjs';
import {btn, icoBtn, art, icon, esc, money, decimal, fullDate, signed, rising, badge,
  channel, select, picturePicker, articleHeader, prettySpace, count} from './ui.mjs';

import {listingNumber} from './sync/listings.mjs';

export const primary=(act,label,val='',ico='')=>btn(act,label,{val,ico,cls:'btn primary'});
export const secondary=(act,label,val='',ico='')=>btn(act,label,{val,ico,cls:'btn secondary'});
const submit=label=>`<button type="submit" class="btn primary">${label}</button>`;
const foot=html=>`<footer class="sheet-foot">${html}</footer>`;
const section=(title,body)=>`<section class="form-section"><h3>${title}</h3>${body}</section>`;
const pair=(a,b)=>`<div class="form-pair">${a}${b}</div>`;
const field=(label,content,hint='')=>`<label class="field"><span>${label}</span>${content}${hint?`<small>${hint}</small>`:''}</label>`;
const input=(name,value='',attrs='')=>`<input name="${name}" value="${esc(value)}" autocomplete="off" ${attrs}>`;
const textInput=(label,name,value,placeholder,max=100,required=false)=>field(label,input(name,value,`maxlength="${max}" placeholder="${esc(placeholder)}" ${required?'required':''}`));
const price=(label,name,value,required=false,hint='')=>field(label,`<span class="currency">${input(name,value===0&&!required?'':decimal(value),`inputmode="decimal" maxlength="14" placeholder="0,00" ${required?'required':''}`)}<span>€</span></span>`,hint);
const date=(label,name,value,min='1900-01-01',max=localDate())=>field(label,input(name,value,`type="date" min="${min}" max="${max}" required`));
const drop=(label,name,opts,value)=>field(label,select(name,opts,value));
const labeledPrice=(text,value,cls='')=>`<div><span>${text}</span><b class="${cls}">${money(value)}</b></div>`;
const actionRow=(action,label,subtitle,ico,val='',cls='')=>btn(action,`<span class="task-ico blue">${icon(ico,20)}</span><span class="task-text"><b>${label}</b><small>${subtitle}</small></span>${icon('right',17)}`,{cls:'task option-row '+cls,val});
export function modal(title,body,space,back=''){
  return `<div class="sheet-head">${back?icoBtn(back,'left','Retour'):''}<h2 id="modal-heading">${title}</h2>${space==='demo'?'<span class="mini-demo">Démo</span>':''}${icoBtn('close','cross','Fermer')}</div>
    ${body}<div class="sheet-error" aria-live="assertive" hidden></div>`;
}
export function quickAdd(personal=false){
  return `<div class="sheet-body option-list">${actionRow('new',personal?'Ajouter à ma collection':'Ajouter un achat','Revente ou collection personnelle',personal?'heart':'add')}${actionRow('pick-sale','Noter une vente','Choisir un article en stock','tag')}${actionRow('sync','Synchronisation','Vinted et Leboncoin','sync')}</div>`;
}
export function blank(purpose='resale'){
  return {id:uid(),purpose,purposeHistory:[],name:'',ref:'',type:'Set',condition:'Occasion complète',art:'lot',photo:'',bought:localDate(),source:'Vinted',buy:null,incoming:0,extra:0,target:null,reserved:false,listed:[],place:'',note:'',lotName:'',lotId:'',sale:null};
}
function purposeChoice(i,editing,forceResale){
  if(i.sale)return '';
  const blocked=editing&&(i.listed.length||i.reserved);
  if(forceResale)return '<p class="notice buy-lock">Ajout au stock pour une vente déjà réalisée. Renseigne le coût d’achat réel.</p>';
  const option=(purpose,iconName)=>`<label>
    <input type="radio" name="purpose" class="sr-only" value="${purpose}" ${purpose===purposeOf(i)?'checked':''} ${blocked&&purpose==='collection'?'disabled':''}>
    <span>${icon(iconName,18)}${PURPOSES[purpose]}</span></label>`;
  return `<fieldset class="purpose-pick"><legend>Destination de l’achat</legend>
    <div>${option('resale','box')}${option('collection','heart')}</div>
    ${blocked?'<p class="fine">Pour garder cet article, retire ses annonces et libère sa réservation, puis enregistre la fiche.</p>':
      '<p class="fine" data-choice-copy aria-live="polite"></p>'}</fieldset>`;
}
export function itemForm(item,editing,forceResale=false){
  const i=item;
  return `<form class="sheet-form" id="item-form" data-editing="${editing?'yes':'no'}">
    <div class="sheet-body">
      ${purposeChoice(i,editing,forceResale)}
      <div id="photo-fields">${picturePicker(i.art,i.photo)}</div>
      ${section('L’article',
        textInput('Nom *','name',i.name,'Ex. Le train de marchandises',100,true)+
        pair(textInput('Référence','ref',i.ref,'Ex. 60336',40),drop('Type','type',TYPES,i.type))+
        '<p class="notice known-set" hidden data-known-set aria-live="polite"></p>'+
        drop('État','condition',CONDITIONS,i.condition)+
        textInput('Rangement','place',i.place,'Ex. Étagère 2, bac bleu',80)+
        (i.lotName?`<p class="fine">Issu du lot « ${esc(i.lotName)} ». Les coûts sont ceux de cette fiche uniquement.</p>`:''))}
      ${section('Achat',
        pair(date('Acheté le *','bought',i.bought,undefined,i.sale?.date||localDate()),drop('Provenance','source',ORIGINS,i.source))+
        price('Prix d’achat *','buy',i.buy,true)+
        pair(price('Port et protection','incoming',i.incoming),price('Autres coûts','extra',i.extra))+
        '<p class="fine">Dans « Autres coûts », ajoute les pièces manquantes, le nettoyage ou toute dépense liée à l’article.</p>'+
        '<div class="calc" id="buy-total"></div>')}
      ${!i.sale?`<fieldset id="resale-fields" ${isPersonal(i)?'hidden disabled':''}>`+section('Mise en vente',price('Prix visé','target',i.target)+
        `<fieldset class="check-group"><legend>Annonces déjà en ligne</legend><div class="checks">${CHANNELS.map(c=>`<label class="check-pill"><input name="listed" type="checkbox" value="${c}" ${i.listed.includes(c)?'checked':''}>${c}</label>`).join('')}</div>
        <p class="fine">Saisie manuelle. Aucune annonce n’est publiée depuis Briqéo.</p></fieldset>
        <label class="toggle"><input type="checkbox" name="reserved" ${i.reserved?'checked':''}><span>Article réservé</span></label>`)+'</fieldset>':''}
      ${section('Notes',`<label class="field"><textarea name="note" aria-label="Notes sur l’article" maxlength="1200" rows="3" placeholder="Boîte, notice, éléments à contrôler…">${esc(i.note)}</textarea></label>`)}
    </div>
    ${foot(submit(editing?'Enregistrer les modifications':isPersonal(i)?'Ajouter à ma collection':'Ajouter au stock'))}
  </form>`;
}
function transferIfNeeded(item,to){
  return purposeOf(item)===to?item:transfer(item,to);
}
function formCents(form,name,required=false){
  const node=form.elements.namedItem(name);
  const c=cents(node?.value,!required);
  if(!Number.isFinite(c)){
    node?.focus();throw new Error('Montant incorrect : saisis un prix de 0 à 9 999 999,99 € avec deux décimales au maximum.');
  }
  return c;
}
export function readItem(form,item,art,photo){
  const data=new FormData(form),value=k=>String(data.get(k)??'').trim();
  const to=value('purpose')||purposeOf(item);
  const base=form.dataset.editing==='yes'?transferIfNeeded(item,to):{...item,purpose:to};
  return validateItem({...base,art,photo,name:value('name'),ref:value('ref'),place:value('place'),note:value('note'),
    type:value('type'),source:value('source'),condition:value('condition'),bought:value('bought'),
    buy:formCents(form,'buy',true),incoming:formCents(form,'incoming'),extra:formCents(form,'extra'),
    ...(!item.sale?isPersonal(base)?{target:null,reserved:false,listed:[],listingIds:undefined}:
      {target:value('target')?formCents(form,'target'):null,reserved:data.has('reserved'),listed:data.getAll('listed')}:{})});
}
export function updateItemMath(form,items=[],editingId=''){
  const personal=form.elements.namedItem('purpose')?.value==='collection';
  const resale=form.querySelector('#resale-fields');
  if(resale){
    resale.hidden=resale.disabled=personal;
    const hint=form.querySelector('[data-choice-copy]');
    if(hint)hint.textContent=personal?'Gardé pour toi. Hors stock et sans rappel de vente.':'Dans le stock, prêt à publier ou à réserver.';
    if(form.dataset.editing!=='yes')form.querySelector('button[type="submit"]').textContent=personal?'Ajouter à ma collection':'Ajouter au stock';
    const ref=form.elements.namedItem('ref').value.trim().toLowerCase();
    const known=ref?items.filter(i=>i.id!==editingId&&isPersonal(i)&&i.ref.toLowerCase()===ref):[];
    const help=form.querySelector('[data-known-set]');
    help.hidden=!known.length;
    help.textContent=known.length?'Déjà dans ta collection : '+count(known.length,'exemplaire')+(known[0].place?' · '+known[0].place:'')+'. Vérifie qu’il s’agit d’un autre achat.':'';
  }
  const amount=key=>cents(form.elements.namedItem(key)?.value,true);
  const total=amount('buy')+amount('incoming')+amount('extra');
  const target=personal?'':form.elements.namedItem('target')?.value,gain=amount('target')-total;
  form.querySelector('#buy-total').innerHTML=Number.isFinite(total)?labeledPrice('Coût total',total)+(target&&Number.isFinite(gain)?labeledPrice('Gain visé avant frais de vente',gain,rising(gain)):''):'Vérifie les montants saisis.';
}
function provenance(i,items){
  const relatives=i.lotId?items.filter(x=>x.id!==i.id&&x.lotId===i.lotId):[];
  const history=(i.purposeHistory||[]).slice().reverse();
  return (relatives.length?section('Dans le même lot',`<div class="lot-links">${relatives.map(p=>
    btn('detail',`<span>${esc(p.name)}<small>${p.sale?'Vendu':PURPOSES[purposeOf(p)]}</small></span><b>${money(cost(p))}</b>`,{val:p.id})).join('')}</div>`):'')+
    (history.length?section('Changements de destination',`<div class="transfer-list">${history.map(e=>`<p>
      <b>${e.to==='collection'?'Ajout à ma collection':'Passage en revente'}</b>
      <small>${fullDate(e.on)}${e.target!==null?' · Ancien prix visé : '+money(e.target):''}</small></p>`).join('')}</div>`):'');
}
export function detail(i,items=[]){
  const s=i.sale, gross=s?s.price:0,net=profit(i),personal=isPersonal(i);
  const statusControls=personal?'<p class="notice kept-message">Cet article reste hors du stock. Pour le vendre, passe-le d’abord en revente.</p>':!s?`<div class="inline-actions">
    ${secondary('toggle-hold',i.reserved?'Libérer la réservation':'Réserver',i.id,'clock')}
    ${!i.listed.length?secondary('listing','Mise en ligne',i.id,'tag'):secondary('listing','Gérer les annonces',i.id,'tag')}
  </div>`:s.stage!=='paid'?`<div class="inline-actions">${s.stage==='ship'?primary('sent','Marquer expédié',i.id,'truck'):''}${secondary('paid','Marquer encaissé',i.id,'wallet')}</div>`:'';
  const display=`<div class="sheet-body">
    ${articleHeader(i)}
    <div class="tagline">${badge(i)} ${s?channel(s.channel):i.listed.map(channel).join(' ')}</div>
    ${s?.remove.length?`<div class="notice warm"><b>Annonce à retirer sur ${s.remove.join(' et ')}</b><p>Retire-la sur la plateforme pour éviter une deuxième vente, puis confirme ici.</p>${btn('removed','C’est fait',{cls:'link',val:i.id,ico:'check'})}</div>`:''}
    ${i.listingIds?`<p class="fine listing-ids">${Object.entries(i.listingIds).map(([k,v])=>esc(k)+' n° '+esc(v)).join(' · ')}</p>`:''}
    ${statusControls}
    ${!s&&!personal?(i.listed.length||i.reserved?'<p class="fine collection-block">Pour le garder dans ta collection, retire les annonces et libère toute réservation.</p>':
      btn('move','Garder dans ma collection',{val:i.id,ico:'heart',cls:'link keep-link'})):''}
    ${s?section('Vente du '+fullDate(s.date),`<div class="ledger-lines">${labeledPrice('Prix de vente',gross)}${labeledPrice('Coût de l’article',-cost(i)||0)}${labeledPrice('Frais de vente',-s.fees||0)}${labeledPrice('Port et emballage',-s.shipping||0)}
      <div class="net-line"><strong>Bénéfice net</strong><strong class="${rising(net)}">${signed(net)}</strong></div></div>`)
      :i.target!==null?section('Prix de vente',`<div class="ledger-lines">${labeledPrice('Prix visé',i.target)}${labeledPrice('Gain visé avant frais de vente',i.target-cost(i),rising(i.target-cost(i)))}</div>`):''}
    ${section('Achat sur '+esc(i.source),`<div class="ledger-lines"><div><span>Date</span><b>${fullDate(i.bought)}</b></div>${labeledPrice('Prix d’achat',i.buy)}${labeledPrice('Port et protection',i.incoming)}${labeledPrice('Autres coûts',i.extra)}${labeledPrice('Coût total',cost(i))}</div>`)}
    ${i.place||i.lotName||i.note?section('Détails',`<div class="notes">${i.place?`<p>${icon('pin',17)} ${esc(i.place)}</p>`:''}${i.lotName?`<p>Lot : ${esc(i.lotName)}</p>`:''}${i.note?`<p class="lines">${esc(i.note)}</p>`:''}</div>`):''}
    ${provenance(i,items)}
    <div class="option-list mini-options">
      ${s?btn('edit','Modifier l’achat',{val:i.id,ico:'edit'}):''}
      ${!s&&i.type==='Lot'&&!i.listed.length&&!i.reserved?btn('split','Diviser ce lot en plusieurs articles',{val:i.id,ico:'split'}):''}
      ${!s&&i.type==='Lot'&&(i.listed.length||i.reserved)?'<p class="fine">Pour diviser ce lot, libère sa réservation et décoche les annonces en ligne.</p>':''}
      ${btn('duplicate','Dupliquer en nouvel achat',{val:i.id,ico:'copy'})}
      ${s?btn('cancel-sale','Annuler la vente et remettre en stock',{val:i.id,ico:'restore'}):''}
      ${btn('delete','Supprimer la fiche',{val:i.id,cls:'danger',ico:'trash'})}
    </div>
  </div>`;
  return display+foot(s?secondary('sale','Modifier la vente',i.id,'edit'):secondary('edit','Modifier',i.id,'edit')+(personal?primary('move','Passer en revente',i.id,'box'):primary('sale','Noter la vente',i.id,'tag')));
}
export function saleForm(i,suggestion=null){
  const s=suggestion||i.sale||{date:localDate(),price:i.target,channel:i.listed[0]||'Vinted',fees:0,shipping:0,stage:'ship'};
  return `<form id="sale-form" class="sheet-form"><div class="sheet-body">
    ${articleHeader(i)}
    ${section('Vente',
      pair(drop('Plateforme','channel',CHANNELS,s.channel),date('Vendue le *','date',s.date,i.bought))+
      price('Prix vendu *','price',s.price,true,'Prix de l’article, sans le port payé directement par l’acheteur.')+
      pair(price('Frais de vente','fees',s.fees),price('Port et emballage','shipping',s.shipping))+
      '<p class="fine">Ne compte que les montants que tu paies toi-même.</p>'+
      drop('Suivi de la vente','stage',STAGES,s.stage))}
    <div class="calc" id="sale-total"></div>
    <div id="remove-notice"></div>
  </div>${foot(submit(i.sale?'Enregistrer la vente':'Confirmer la vente'))}</form>`;
}
export function readSale(form,i){
  const data=new FormData(form);
  return validateItem(recordSale(i,{price:formCents(form,'price',true),fees:formCents(form,'fees'),shipping:formCents(form,'shipping'),
    channel:data.get('channel'),date:data.get('date'),stage:data.get('stage')}));
}
export function updateSaleMath(form,i){
  const data=new FormData(form), sum=cost(i)+cents(data.get('fees'),true)+cents(data.get('shipping'),true);
  const net=cents(data.get('price'))-sum;
  form.querySelector('#sale-total').innerHTML=Number.isFinite(sum)?
    labeledPrice('Coût de l’article',cost(i))+labeledPrice('Seuil de rentabilité',sum)+(Number.isFinite(net)?`<div class="net-line"><strong>Bénéfice net</strong><strong class="${rising(net)}">${signed(net)}</strong></div>`:''):'Vérifie les frais saisis.';
  const remove=recordSale(i,{channel:data.get('channel')}).sale.remove;
  form.querySelector('#remove-notice').innerHTML=remove.length?`<p class="notice warm">Pense à retirer l’annonce sur ${remove.join(' et ')} après la vente. Un rappel restera sur l’accueil.</p>`:'';
}
export function listingForm(i){
  return `<form id="listing-form" class="sheet-form"><div class="sheet-body">${articleHeader(i)}
    ${section('Mettre à jour mon suivi',price('Prix visé','target',i.target)+`<fieldset class="check-group"><legend>Annonces déjà en ligne</legend>
     <div class="checks">${CHANNELS.map(c=>`<label class="check-pill"><input name="listed" type="checkbox" value="${c}" ${i.listed.includes(c)?'checked':''}>${c}</label>`).join('')}</div>
     <p class="fine">Coche uniquement les sites où l’article est déjà publié. Briqéo ne modifie pas les annonces.</p></fieldset>
     ${CHANNELS.slice(0,2).map(c=>`<label class="field" data-listing="${c}" ${i.listed.includes(c)?'':'hidden'}><span>N° de l’annonce ${c} (facultatif)</span>${input('listing-'+c,i.listingIds?.[c]||'','inputmode="url" maxlength="2048" placeholder="Numéro ou lien de l’annonce"')}<small>Seul le numéro est conservé. Le lien n’est pas ouvert.</small></label>`).join('')}`)}
     </div>${foot(submit('Enregistrer'))}</form>`;
}
export function readListing(form,item){
  if(isPersonal(item))throw new Error('Cet article appartient à ta collection.');
  const data=new FormData(form);
  const listed=data.getAll('listed');
  const listingIds=Object.fromEntries(CHANNELS.slice(0,2).filter(c=>listed.includes(c)&&data.get('listing-'+c)?.trim())
    .map(c=>{
      const number=listingNumber(c,data.get('listing-'+c));
      if(!number)throw new Error('Numéro ou lien '+c+' invalide. Copie le lien complet ou saisis 4 à 24 chiffres.');
      return [c,number];
    }));
  return {...item,listed,listingIds,target:String(data.get('target')).trim()?formCents(form,'target'):null};
}
export function splitForm(item){
  return `<form id="split-form" class="sheet-form">
    <div class="sheet-body">${articleHeader(item)}
    <p class="notice">Répartis les <b>${money(cost(item))}</b> entre les articles. Tu peux en garder certains et revendre le reste. Mets 1 part partout pour un partage égal, ou 2 pour attribuer le double du coût.</p>
    <div id="split-rows">${splitLine(1,purposeOf(item))}${splitLine(2,purposeOf(item))}</div>
    ${btn('add-line','Ajouter un article',{cls:'link',ico:'add'})}
    <div class="calc" id="split-math"></div>
    <p class="fine">Chaque article reprend la date, le rangement et les notes. Le prix visé et la photo du lot ne sont pas repris.</p>
    </div>${foot(submit('Vérifier la répartition'))}
  </form>`;
}
export function splitLine(n,purpose='resale'){
  return `<div class="split-row"><div class="split-title"><strong>Article ${n}</strong>${icoBtn('remove-line','cross','Retirer cet article')}</div>
    ${textInput('Nom *','pieceName','','Ex. Le château',100,true)}
    <div class="three">${textInput('Référence','pieceRef','','Ex. 31120',40)}
    ${field('Parts',input('weight','1','type="number" step="1" min="1" max="10000" inputmode="numeric" required'))}<b class="part-price"></b></div>
    ${drop('Destination','piecePurpose',PURPOSES,purpose)}
  </div>`;
}
export function shares(form,item){
  const data=new FormData(form), names=data.getAll('pieceName'),refs=data.getAll('pieceRef'),weights=data.getAll('weight'),purposes=data.getAll('piecePurpose');
  return splitLot(item,names.map((name,k)=>({name:name.trim(),ref:refs[k].trim(),weight:Number(weights[k]),purpose:purposes[k]})));
}
export function updateShares(form,item){
  const els=[...form.querySelectorAll('.split-row')];
  let pieces=[],error='';
  try{pieces=shares(form,item)}catch(e){error=e.message}
  els.forEach((row,k)=>{
    row.querySelector('strong').textContent='Article '+(k+1);
    row.querySelector('.part-price').textContent=pieces[k]?money(cost(pieces[k])):'—';
    row.querySelector('[data-action="remove-line"]').disabled=els.length<=2;
  });
  form.querySelector('[data-action="add-line"]').disabled=els.length>=50;
  const kept=pieces.filter(isPersonal).reduce((sum,i)=>sum+cost(i),0);
  form.querySelector('#split-math').textContent=error||'Revente : '+money(cost(item)-kept)+' · Collection : '+money(kept);
}
export function workspace(space){
  return `<div class="sheet-body"><div class="option-list">
    ${['demo','live'].map(s=>btn('switch',`<span class="task-ico ${s==='demo'?'orange':'blue'}">${icon(s==='demo'?'flask':'user',21)}</span>
      <span class="task-text"><b>${prettySpace(s)}</b><small>${s==='demo'?'Achats et ventes fictifs pour faire des essais.':'Tes propres achats et ventes, sans les exemples.'}</small></span>${s===space?icon('check',22):''}`,{val:s,cls:'task option-row'+(s===space?' chosen':'')})).join('')}
    </div><p class="notice">Les espaces sont indépendants. Changer d’espace conserve toutes les fiches sur ce navigateur.</p>
    ${space==='demo'?btn('reset','Réinitialiser les données de démo',{cls:'link',ico:'restore'}):''}</div>`;
}
export function settings(space,items){
  return `<div class="sheet-body"><p class="notice"><b>${prettySpace(space)} · ${count(items.length,'fiche')}</b><br>Les données restent dans ce navigateur. Sauvegarde-les avant de changer de téléphone ou d’effacer les données du site.</p>
    <div class="option-list">
      ${actionRow('spaces','Changer d’espace','Démo ou suivi personnel','user')}
      ${actionRow('sync','Synchronisation','Notifications et historique des imports','sync')}
      ${actionRow('download-json','Sauvegarder en JSON','Fiches, photos et propositions de cet espace','download')}
      ${actionRow('import','Restaurer une sauvegarde','Sélectionner un fichier JSON de ce même espace','upload')}
      <input id="backup-file" type="file" accept=".json,application/json" hidden>
      ${actionRow('download-csv','Exporter pour un tableur','Fichier CSV de cet espace, sans les photos','bars')}
      ${actionRow('formula','Comprendre les calculs','Bénéfice, marge et coût du stock','euro')}
      ${actionRow('install','Ajouter à l’écran d’accueil','Mode d’emploi sur iPhone et Android','phone')}
    </div>
    <p class="fine">Briqéo est un outil indépendant, non affilié à LEGO, Vinted ou Leboncoin. Aucune connexion directe aux places de marché. Les prix de démonstration sont fictifs, les illustrations indicatives.</p></div>`;
}
export const formula=()=>`<div class="sheet-body explanatory">
  <h3>Coût d’un article</h3><p>Prix d’achat + port et protection à l’achat + dépenses complémentaires. Le stock immobilisé comprend uniquement les articles destinés à la revente, réservations incluses.</p>
  <h3>Ma collection</h3><p>Le coût de tes pièces personnelles apparaît à part. Il ne s’agit pas de leur valeur de marché. Un transfert déplace le coût sans créer de nouvel achat ni affecter les bénéfices. Seule la vente effective d’une pièce passée en revente entre dans le résultat.</p>
  <h3>Bénéfice net</h3><p>Prix vendu − coût de l’article − frais de vente − port et emballage à ta charge. Les prix visés ne sont jamais comptés comme des ventes.</p>
  <div class="notice">Exemple : achat 28 €, port 3 €, vente 45 € et emballage 1 €. Le résultat est de <strong>13 €</strong>.</div>
  <h3>Sur quelle période ?</h3><p>Le résultat suit la date de vente, même avant encaissement. Les achats sont répartis selon leur date et leur destination initiale. Le stock et la collection correspondent aux articles détenus aujourd’hui.</p>
  <h3>Marge</h3><p>Bénéfice net divisé par le chiffre d’affaires, exprimé en pourcentage. Les calculs sont hors impôts et cotisations et n’incluent que les frais saisis.</p></div>`;
export const install=()=>`<div class="sheet-body explanatory">
  <h3>Sur Android</h3><p>Ouvre ce lien dans Chrome. Dans le menu ⋮, choisis « Ajouter à l’écran d’accueil », puis accepte la création du raccourci ou l’installation proposée.</p>
  <h3>Sur iPhone</h3><p>Dans Safari, utilise « Partager », puis « Sur l’écran d’accueil ». Si l’option est proposée, active l’ouverture comme app web.</p>
  <p class="notice">C’est une application web. L’option dépend du navigateur et l’accès peut nécessiter une connexion Internet. Les fiches ne sont pas synchronisées entre appareils. Si ton espace installé est vide, transfère ton suivi via la sauvegarde JSON.</p></div>`;
export function ask(body,accept,danger=false,secondaryText='Annuler'){
  return `<div class="sheet-body"><div class="confirm-text">${body}</div></div>${foot(secondary('no',secondaryText)+btn('yes',accept,{cls:'btn '+(danger?'destructive':'primary')}))}`;
}
