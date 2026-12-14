import {cost,STAGES,isPersonal,matches as matchesText} from '../ledger.mjs';
import {btn,icon,art,esc,channel,count,money,fullDate,select} from '../ui.mjs';
import {primary,secondary} from '../forms.mjs';
import {waiting,candidates,canAdvance,score} from './inbox.mjs';
import {platforms} from './parser.mjs';

const labels={buy:'Achat',sale:'Vente',update:'Suivi',cancel:'Annulation ou retour'};
const names={gmail:'Gmail',file:'Fichiers',paste:'Texte collé',demo:'Simulation'};
const link=(href,label)=>`<a target="_blank" rel="noopener noreferrer" href="${href}">${label}</a>`;
const googleAccount=link('https://myaccount.google.com/permissions','Gérer mes accès Google');
const time=t=>new Date(t).toLocaleString('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const choice=(act,ico,title,copy)=>btn(act,`<span class="task-ico blue">${icon(ico,21)}</span><span class="task-text"><b>${title}</b><small>${copy}</small></span>${icon('right',17)}`,{cls:'task option-row'});
const tagFor=row=>row.conflict?'Conflit':row.kind==='cancel'?'À contrôler':row.itemId?'Suivi':labels[row.kind];
const titleFor=row=>esc(row.title||(row.ref?'Réf. '+row.ref:row.order?'Transaction '+row.order:'Annonce '+row.listing));
const card=(row,archive=false)=>{
  const details=[row.date?fullDate(row.date):'',row.price!==null?money(row.price):'Prix à vérifier',row.stage?STAGES[row.stage]:''].filter(Boolean);
  return btn(archive?'sync-archived':'sync-open',`<span class="sync-card-text">
    <span class="sync-type">${channel(row.platform)}<b>${archive?row.state==='ignored'?'Écartée':'Traitée':tagFor(row)}</b></span>
    <strong>${titleFor(row)}</strong>
    <small>${details.join(' · ')}</small></span>${icon('right',18)}`,{cls:'sync-card',val:row.id});
};
function activity(last){
  if(!last)return '';
  return `<div class="sync-activity" role="status"><b>${names[last.source]} · ${time(last.at)}</b>
    <small>${count(last.added,'nouvelle proposition','nouvelles propositions')} · ${count(last.merged,'mise à jour','mises à jour')} · ${count(last.duplicates,'doublon')} · ${count(last.skipped,'message écarté','messages écartés')}</small>
    ${last.more?'<small>Relevé partiel : il reste des messages.</small>':''}</div>`;
}
function gmailStatus(gmail,configured){
  const active=gmail.until>0,signing=gmail.phase==='authorizing';
  if(!active&&!signing)return `<div class="option-list">${choice('sync-gmail','mail',configured?'Autoriser Gmail':'Configurer Gmail',configured?'Session inactive · Autorisation temporaire':'Non configuré · Lecture seule sur cet appareil')}</div>
    ${gmail.notice?`<p role="status" class="fine">${esc(gmail.notice)} ${googleAccount}</p>`:''}`;
  return `<section class="gmail-state">
    <h3>${active?'Gmail · '+gmail.allowed.join(' et '):'Gmail'}</h3>
    <p role="status" class="${gmail.phase==='error'?'loss':''}">${esc(gmail.notice)}</p>
    ${active?`<small>Autorisé jusqu’à ${time(gmail.until)}. Relève toutes les 10 minutes, app visible uniquement. ${gmail.retryAt?'Nouvel essai : '+time(gmail.retryAt)+'.':''}</small>`:''}
    <div class="sync-actions">
      ${active?btn('sync-poll',gmail.more?'Relever la suite':'Actualiser',{ico:'sync',cls:'btn secondary',attrs:gmail.phase==='reading'||gmail.retryAt>Date.now()?'disabled':''}):''}
      ${secondary('sync-stop','Arrêter')}
    </div>
    ${active?btn('sync-revoke','Révoquer l’accès Google',{cls:'link danger'}):''}</section>`;
}
export function hub({space,inbox},gmail,configured,limit){
  const demo=space==='demo',pending=waiting(inbox),processed=inbox.entries.length-pending.length;
  const paid=demo&&inbox.entries.some(e=>e.order==='VT-60336'&&e.itemId&&e.stage!=='paid');
  return `<div class="sheet-body sync-body">
    ${demo?`<section class="sync-demo"><span class="sync-demo-symbol">${icon('flask',24)}</span>
      <div><h3>Vinted et Leboncoin</h3><p>Teste une vente, un achat et le suivi d’un envoi avec des e-mails fictifs. Aucun compte n’est connecté.</p></div>
      ${primary('sync-demo','Simuler 5 notifications','','play')}
      ${paid?secondary('sync-paid','Simuler l’encaissement du train'):''}</section>`:
      `<div class="sync-sources">${gmailStatus(gmail,configured)}
        <div class="option-list">${choice('sync-manual','upload','Importer sans connexion','Coller une notification ou ouvrir des fichiers')}</div></div>`}
    ${activity(inbox.last)}
    <div class="sync-headline"><h3>À vérifier <span class="counter">${pending.length}</span></h3>
      ${processed?btn('sync-history','Historique ('+processed+')',{cls:'link'}):''}</div>
    ${pending.length?`<p class="fine">Les propositions ne modifient pas le stock avant ta validation.</p>
      <div class="sync-list">${pending.slice(0,limit).map(r=>card(r)).join('')}</div>
      ${pending.length>limit?secondary('sync-more','Afficher la suite'):''}`:
      `<div class="sync-empty">${icon('mail',27)}<b>Aucune proposition en attente</b><p>${demo?'Simule les messages pour voir les fiches préremplies.':'Les confirmations reconnues apparaîtront ici.'}</p></div>`}
    <p class="fine sync-caution">Un e-mail ne prouve pas un paiement. Vérifie toujours la transaction sur la plateforme avant tout envoi.</p>
    ${demo?btn('sync-live','Ouvrir mon suivi personnel',{cls:'link',ico:'user'}):''}
    ${inbox.entries.length?btn('sync-clear','Effacer le journal des imports',{cls:'link danger'}):''}
  </div>`;
}
export function history(inbox,limit){
  const list=inbox.entries.filter(r=>r.state!=='waiting').reverse();
  return `<div class="sheet-body sync-body"><p class="fine">Les doublons exacts restent écartés, même après un redémarrage.</p>
    <div class="sync-list">${list.slice(0,limit).map(r=>card(r,true)).join('')}</div>
    ${list.length>limit?secondary('sync-more-history','Afficher la suite'):''}</div>`;
}
export function sourceForm(){
  return `<div class="sheet-body sync-body">
    <p class="notice">Traitement local. Ne colle que le récapitulatif de l’article, sans coordonnées, lien de paiement ni code de retrait.</p>
    <form class="sync-stack" id="sync-paste">
      <label class="field"><span>Plateforme pour le texte ou le TXT</span>${select('market',platforms,'Vinted')}</label>
      <label class="field"><span>Type d’opération</span>${select('direction',{'':'Détection automatique',buy:'Achat',sale:'Vente'},'')}<small>Si le récapitulatif ne précise pas le type, choisis-le ici.</small></label>
      <label class="field"><span>Notification ou détail de transaction</span><textarea name="body" autocomplete="off" spellcheck="false" rows="6" maxlength="16000" required placeholder="Tu as vendu un article !&#10;Commande n° …&#10;Article : …&#10;Prix de vente : … €"></textarea></label>
      <button class="btn primary" type="submit">Analyser le texte</button>
    </form>
    <div class="sync-rule"><span>ou</span></div>
    <input id="sync-files" type="file" accept=".eml,.txt,.csv,message/rfc822,text/plain,text/csv" multiple hidden>
    ${secondary('sync-files','Choisir des fichiers','','upload')}
    <p class="fine">E-mails originaux (.eml), un message par .txt ou CSV au format Briqéo. Jusqu’à 30 fichiers de 2 Mio, 10 Mio et 300 lignes au total. Les pièces jointes sont ignorées.</p>
    ${btn('sync-template','Télécharger le modèle CSV',{cls:'link',ico:'download'})}
    <p class="fine">Le modèle contient deux exemples fictifs à remplacer. Utilise le point-virgule et des montants en euros. Une ligne par opération, avec numéro de transaction et date.</p>
    <p class="fine">En cas de doute sur l’expéditeur ou la mise en page, colle uniquement les champs utiles après vérification sur la plateforme.</p>
  </div>`;
}
export function gmailSetup(clientId,origin,prepared){
  return `<div class="sheet-body sync-body">
    <section class="sync-stack"><h3>Relève des notifications</h3>
      <p>Après autorisation, Briqéo cherche les messages de transaction des plateformes choisies. L’app les analyse sur cet appareil, sans modifier la messagerie.</p>
      <p class="notice warm"><b>Portée Google : toute la boîte en lecture.</b> Gmail n’offre pas de droit limité à deux expéditeurs. Si tu préfères ne pas l’accorder, importe le texte ou les fichiers.</p>
      <p class="fine">Le jeton reste en mémoire. La relève s’arrête si tu fermes la page, passes en démo ou si le jeton expire. Elle ne s’exécute pas en arrière-plan.</p>
      <details><summary>Quelles données restent ici ?</summary>
        <p>Les titres d’articles, références, identifiants de transaction ou d’annonce, dates, montants et étapes reconnus restent dans ce navigateur avec les empreintes des propositions et le dernier bilan de collecte. Les messages ne sont ni sauvegardés ni envoyés à un autre service.</p>
        <p>Pour les retirer, efface le journal, puis les fiches concernées et leurs sauvegardes. « Arrêter » coupe la relève locale ; « Révoquer » retire aussi le droit chez Google si la demande aboutit.</p>
      </details></section>
    ${prepared?`<form id="sync-consent" class="sync-stack">
      <fieldset class="check-group"><legend>Plateformes recherchées</legend><div class="checks">
        ${platforms.map(k=>`<label class="check-pill"><input name="market" type="checkbox" value="${k}" checked>${k}</label>`).join('')}</div></fieldset>
      <label class="field"><span>Première relève</span>${select('days',{'7':'7 derniers jours','30':'30 derniers jours','90':'90 derniers jours'},'7')}</label>
      <p class="fine">Par lots de 25 messages. Les notifications incomplètes peuvent ne pas être reconnues. Vérifie chaque proposition.</p>
      <button type="submit" class="btn primary">Autoriser avec Google</button>
    </form>`:`<form id="sync-setup" class="sync-stack">
      <h3>Configuration sur cet appareil</h3>
      <details ${clientId?'':'open'}><summary>Obtenir l’identifiant public</summary>
        <ol><li>Pour ta propre installation, crée un client Web dans ${link('https://support.google.com/cloud/answer/15544987','Google Auth Platform')}. Le mode personnel est réservé au créateur du projet.</li>
        <li>Active Gmail API et le droit <code>gmail.readonly</code>. Ajoute cette origine JavaScript seulement si tu la contrôles ou si tu y es autorisé : <code>${esc(origin)}</code>.</li>
        <li>Colle uniquement ton ID Web public. En mode test externe, vérifie que ton compte fait partie des testeurs.</li></ol>
      </details>
      <label class="field"><span>ID client Web public</span><input name="client" value="${esc(clientId)}" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="160" placeholder="…apps.googleusercontent.com" required>
        <small>Jamais de mot de passe, de secret client ou de clé. Utilise un projet de confiance. Seul cet ID est mémorisé ici.</small></label>
      <button type="submit" class="btn primary">Préparer la connexion Google</button>
      ${clientId?btn('sync-forget','Oublier l’identifiant sur cet appareil',{cls:'link danger'}):''}
    </form>`}
    <p class="fine">Sous réserve des règles de Google et de l’hébergement. Seuls les champs reconnus et le journal local sont conservés. ${googleAccount}.</p>
  </div>`;
}
function info(row){
  return `<section class="sync-summary">
    <div class="sync-type">${channel(row.platform)}<b>${labels[row.kind]}</b></div>
    <h3>${titleFor(row)}</h3>
    <div class="ledger-lines">
      ${row.ref?`<div><span>Référence</span><b>${esc(row.ref)}</b></div>`:''}
      ${row.order?`<div><span>Transaction</span><b>${esc(row.order)}</b></div>`:''}
      ${row.listing?`<div><span>Annonce</span><b>${esc(row.listing)}</b></div>`:''}
      <div><span>Date à confirmer</span><b>${row.date?fullDate(row.date):'À préciser'}</b></div>
      <div><span>Prix de l’article</span><b>${row.price!==null?money(row.price):'À préciser'}</b></div>
      ${row.incoming!==null?`<div><span>Frais d’achat repérés</span><b>${money(row.incoming)}</b></div>`:''}
      ${row.stage?`<div><span>Étape proposée</span><b>${STAGES[row.stage]}</b></div>`:''}
    </div>
  </section>`;
}
export function archived(row,items){
  const item=items.find(i=>i.id===row.itemId);
  return `<div class="sheet-body sync-body">${info(row)}
    ${item?secondary('detail','Voir la fiche liée',item.id):row.itemId?'<p class="fine">Cette fiche a été supprimée ou divisée. Aucune nouvelle fiche ne sera créée automatiquement.</p>':''}
    ${row.state==='ignored'?primary('sync-reopen','Revoir cette proposition',row.id):''}</div>`;
}
export function pickCandidates(row,items,q=''){
  const all=candidates(row,items,q);
  // A personal piece is never an ordinary sale candidate. Surface it only
  // for an explicit lookup or a positive match, with a separate transfer.
  const held=row.kind==='sale'&&!row.itemId&&!row.conflict?
    items.filter(i=>isPersonal(i)&&(q.trim()?matchesText(i,q):score(row,i)>0)).slice(0,8):[];
  const move=held.length?`<div class="sync-kept"><b>Dans ma collection</b>
    <p class="fine">Pour associer une pièce personnelle, passe-la d’abord en revente. Ce n’est pas encore une vente.</p>
    ${held.map(i=>btn('sync-release',`<span>${esc(i.name)}<small>${esc([i.ref?'#'+i.ref:'',i.place,money(cost(i))].filter(Boolean).join(' · '))}</small></span>
    <strong>Passer en revente</strong>`,{val:i.id})).join('')}</div>`:'';
  if(!all.length)return move||`<p class="fine">${q?'Aucun résultat.':'Aucune fiche compatible. Vérifie la plateforme et les articles déjà vendus.'}</p>`;
  const display=all.slice(0,40);
  return move+display.map(({item:i,score})=>{
    const existing=row.kind==='buy'||i.sale;
    const review=row.conflict||row.kind==='cancel'||row.itemId&&!i.sale;
    const action=review?'detail':canAdvance(row,i)?'sync-advance':existing?'sync-link':'sync-sell';
    const label=review?'Consulter':action==='sync-advance'?'Mettre à jour':existing?'Déjà noté':'Associer';
    const details=[isPersonal(i)?'Ma collection':'',i.ref?'#'+i.ref:'',i.sale?'Vendu · '+money(i.sale.price):'Coût '+money(cost(i)),i.place].filter(Boolean).join(' · ');
    return btn(action,`${art(i)}<span class="row-copy"><b>${esc(i.name)}</b><small>${esc(details)}</small>
      ${score?`<small class="gain">${score>=100?'N° d’annonce identique':'Correspondance possible'}</small>`:''}</span>
      <span class="sync-target">${label}</span>`,{cls:'pick-row sync-pick',val:i.id});
  }).join('')+(all.length>40?'<p class="fine">Précise ta recherche pour afficher les autres fiches.</p>':'');
}
export function review(row,items){
  const buy=row.kind==='buy',matches=candidates(row,items).filter(c=>c.score>0);
  const old=items.find(i=>i.id===row.itemId);
  const warning=row.conflict?'Des informations se contredisent pour cette transaction. Vérifie les détails sur la plateforme puis corrige la fiche à la main.':
    row.kind==='cancel'?'Annulation, retour ou litige possible. Aucun montant ne sera supprimé. Vérifie la transaction, puis ouvre la fiche pour la corriger si nécessaire.':
    row.itemId&&!old?'La fiche liée a été retirée ou divisée. Aucune opération ne sera recréée.':
    row.itemId&&!old?.sale&&row.kind!=='buy'?'La vente liée n’est plus active. Vérifie son historique avant de modifier le stock.':
    matches.length>1?'Plusieurs fiches correspondent. Vérifie le numéro, la date et le prix avant de choisir.':'';
  const create=!row.conflict&&!row.itemId&&['buy','sale'].includes(row.kind);
  return `<div class="sheet-body sync-body">${info(row)}
    ${warning?`<p class="notice warm">${warning}</p>`:!row.order?'<p class="notice warm">Pas de numéro de transaction. Vérifie que cette opération n’est pas déjà saisie.</p>':''}
    ${create&&buy?primary('sync-buy',matches.length?'C’est un autre achat':'Créer la fiche d’achat',row.id):''}
    <h3>${buy?'Déjà dans ton suivi ?':row.itemId?'Fiche associée':row.kind==='update'?'Sélectionne la vente':'Choisis la fiche concernée'}</h3>
    ${!row.itemId?`<label class="search">${icon('search')}<input name="sync-search" type="search" aria-label="Rechercher une fiche" placeholder="Nom ou référence…"></label>`:''}
    <div id="sync-picks">${pickCandidates(row,items)}</div>
    ${create&&!buy?secondary('sync-add-first','Ajouter d’abord l’achat manquant',row.id):''}
  </div><footer class="sheet-foot">${secondary('sync-ignore',row.itemId?'Classer sans modifier':'Écarter cette proposition',row.id)}</footer>`;
}
export function checkNotice(row){
  return `<label class="sync-check"><input type="checkbox" required><span>J’ai vérifié cette opération sur ${esc(row.platform)}, sa date et les frais à ma charge. Les frais laissés vides compteront pour 0 €.</span></label>`;
}
