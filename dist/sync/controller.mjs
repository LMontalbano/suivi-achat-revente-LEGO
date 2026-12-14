import {cost,STAGES,isPersonal} from '../ledger.mjs';
import {saveSpace} from '../store.mjs';
import {esc,money,fullDate} from '../ui.mjs';
import {blank} from '../forms.mjs';
import {collect,decide,identify,advance,reopen,applySuggestion,emptyInbox,canAdvance} from './inbox.mjs';
import {demoEvents,parseNotification,readFiles,CSV_EXAMPLE} from './parser.mjs';
import {loadIdentity,savedClientId,configure,createSession} from './gmail.mjs';
import * as screens from './screens.mjs';

/** Modal coordinator. Keep sync selection out of ordinary manual forms. */
export function createSyncController({state,sheet,modal,isBusy,setBusy,display,confirm,leave,render,save,
  runMutation,switchTo,showEdit,showSale,download,tell,askTransfer}){
  let selected='',limit=30,oauth=null;
  const live=()=>state.space==='live';
  const allowed=()=>live()&&!document.hidden&&!isBusy()&&(!sheet.open||modal()==='sync')&&
    !document.activeElement?.matches('input,textarea,select');
  const current=()=>identify(state.inbox,selected);
  const item=id=>state.items.find(i=>i.id===id);
  const session=createSession({
    enabled:allowed,
    changed:()=>{if(live()&&sheet.open&&modal()==='sync')refresh()},
    accept:async(events,options,signal)=>{
      if(!allowed())throw new Error();
      const revision=state.revision;
      const inbox=await collect(state.inbox,events,options);
      signal.throwIfAborted();
      if(!allowed()||state.revision!==revision)throw new Error();
      setBusy(true);
      try{
        const next=await saveSpace('live',revision,state.items,inbox,signal);
        Object.assign(state,next);render();
        if(inbox.last.added&&!sheet.open)tell('Nouvelles transactions à vérifier dans Synchronisation.');
      }catch{throw Object.assign(new Error(),{local:true})}
      finally{setBusy(false)}
    }
  });
  const html=()=>screens.hub(state,session.status(),!!savedClientId(),limit);
  function refresh(){
    const body=sheet.querySelector('.sync-body');
    if(!body)return;
    const scroll=body.scrollTop;
    body.outerHTML=html();sheet.querySelector('.sync-body').scrollTop=scroll;
  }
  function show(){selected='';limit=30;display('sync','Synchronisation',html())}
  function review(id){
    const row=identify(state.inbox,id);
    selected=id;display('sync-review','Vérifier',screens.review(row,state.items),'sync');
  }
  function setup(prepared=false){
    if(!live())return;
    display('sync-gmail','Gmail',screens.gmailSetup(savedClientId(),location.origin,prepared),'sync');
  }
  function mark(form,mode){
    form.dataset.proposal=selected;form.dataset.mode=mode;
    if(mode!=='add-first')form.querySelector('.sheet-body').insertAdjacentHTML('beforeend',screens.checkNotice(current()));
  }
  function prepareItem(mode){
    const row=current(),purchase=mode==='buy';
    if(row.conflict||row.itemId||row.kind!==(purchase?'buy':'sale'))return;
    showEdit({...blank(),name:row.title,ref:row.ref,condition:'À vérifier',
      source:purchase?row.platform:'Autre',bought:purchase?row.date:'',
      buy:purchase?row.price:null,incoming:purchase?row.incoming:null},false,true,!purchase);
    mark(sheet.querySelector('#item-form'),mode);
  }
  function prepareSale(i){
    const row=current();
    if(row.kind!=='sale'||row.itemId||row.conflict||!i||i.sale||isPersonal(i))return;
    showSale(i.id,{channel:row.platform,date:row.date,price:row.price,stage:row.stage||'ship',
      fees:row.fees,shipping:row.shipping});
    mark(sheet.querySelector('#sale-form'),'sale');
  }
  async function commit(form,result){
    const row=identify(state.inbox,form.dataset.proposal);
    if(form.dataset.mode==='add-first'){
      await save([result,...state.items],'Achat enregistré. Sélectionne la fiche pour la vente.',()=>{render();review(row.id)});
      return;
    }
    const next=applySuggestion(state.inbox,row.id,state.items,result);
    const msg=result.sale?.remove.length?'Vente notée · Pense à retirer l’autre annonce':result.sale?'Vente enregistrée':isPersonal(result)?'Ajouté à ma collection':'Achat ajouté';
    await save(next.items,msg,()=>{render();show()},next.inbox);
  }
  function finish(inbox,msg,items=state.items){
    return save(items,msg,()=>{render();show()},inbox);
  }
  function linkExisting(i,update){
    const row=current();
    if(!i||row.conflict||row.kind==='cancel'||(row.kind!=='buy'&&i.sale?.channel!==row.platform))return;
    if(update&&!canAdvance(row,i))return;
    if(row.kind!=='buy'&&row.listing&&i.listingIds?.[row.platform]&&i.listingIds[row.platform]!==row.listing)
      throw new Error('Numéro d’annonce différent. Vérifie la fiche avant de la relier.');
    const buy=row.kind==='buy',amount=buy?cost(i):i.sale.price;
    const change=update?`L’étape passera de « ${STAGES[i.sale.stage]} » à « ${STAGES[row.stage]} ». Vérifie-la sur ${row.platform} avant de confirmer.`:
      'Cette opération sera classée comme déjà saisie. Aucun montant ni aucune étape de vente ne changera.';
    confirm(update?'Mettre à jour le suivi ?':'Déjà dans ton suivi ?',
      `<p><b>${esc(i.name)}</b> · ${buy?'Coût':'Prix vendu'} ${money(amount)} · ${fullDate(buy?i.bought:i.sale.date)}</p><p>${change}</p><p>Aucun doublon ne sera créé.</p>`,
      update?'Confirmer':'Relier la fiche',()=>finish(decide(state.inbox,row.id,'applied',i.id),
        update?'Étape mise à jour':'Fiche reliée',update?state.items.map(x=>x===i?advance(row,i):x):state.items));
  }
  async function ingest(read,source){
    const space=state.space,revision=state.revision;
    await runMutation(async()=>{
      const events=await read();
      if(!events.some(Boolean))throw new Error('Aucune opération reconnue. Vérifie l’expéditeur, la plateforme, le type d’opération et le nom de l’article ou le numéro de transaction.');
      const inbox=await collect(state.inbox,events,{space,source});
      if(revision!==state.revision||space!==state.space)return;
      const next=await saveSpace(space,revision,state.items,inbox);
      Object.assign(state,next);render();show();
    });
  }
  async function act(action,value){
    switch(action){
      case 'sync':return leave(show);
      case 'sync-live':if(!live()){await switchTo('live');if(live())show()}break;
      case 'sync-demo':if(!live())return ingest(()=>demoEvents(),'demo');break;
      case 'sync-paid':if(!live())return ingest(()=>[parseNotification({platform:'Vinted',subject:'Ton porte-monnaie a été crédité',body:'Commande n° VT-60336'})],'demo');break;
      case 'sync-manual':if(live())display('sync-manual','Importer',screens.sourceForm(),'sync');break;
      case 'sync-template':download('\uFEFF'+CSV_EXAMPLE,'text/csv;charset=utf-8','csv','modele');break;
      case 'sync-files':if(live())sheet.querySelector('#sync-files').click();break;
      case 'sync-more':limit+=30;refresh();break;
      case 'sync-history':case 'sync-more-history':
        limit=action==='sync-history'?30:limit+30;
        display('sync-history','Historique',screens.history(state.inbox,limit),'sync');break;
      case 'sync-archived':{
        const row=state.inbox.entries.find(r=>r.id===value);
        if(row)display('sync-archive','Historique',screens.archived(row,state.items),'sync-history');break}
      case 'sync-open':return review(value);
      case 'sync-reopen':return finish(reopen(state.inbox,value),'Proposition remise en attente');
      case 'sync-back':return leave(()=>review(selected));
      case 'sync-ignore':return finish(decide(state.inbox,value,'ignored'),'Proposition classée');
      case 'sync-buy':return prepareItem('buy');
      case 'sync-add-first':return prepareItem('add-first');
      case 'sync-sell':return prepareSale(item(value));
      case 'sync-release':{
        const row=current(),i=item(value);
        if(!i||!isPersonal(i)||row.kind!=='sale'||row.itemId||row.conflict)return;
        return askTransfer(i,null,()=>{render();review(row.id)});
      }
      case 'sync-link':case 'sync-advance':return linkExisting(item(value),action==='sync-advance');
      case 'sync-clear':confirm('Effacer le journal ?','Les propositions, les liens d’import et les traces de doublons seront supprimés. Les fiches restent intactes. Les mêmes messages pourront être proposés à nouveau.','Effacer',()=>{
        session.stop(session.status().phase==='off'?'':undefined);return finish(emptyInbox(),'Journal effacé');
      },true);break;
      case 'sync-gmail':setup();break;
      case 'sync-forget':configure('');setup();break;
      case 'sync-stop':session.stop();break;
      case 'sync-poll':return session.poll();
      case 'sync-revoke':confirm('Révoquer l’accès ?','Google retirera les autorisations de ce projet OAuth pour ce compte. La relève s’arrête ; tes fiches restent sur cet appareil.','Révoquer',()=>{session.revoke();show()},true);break;
    }
  }
  async function submit(form){
    if(!live())return;
    const data=new FormData(form);
    if(form.id==='sync-paste'){
      return ingest(()=>[parseNotification({platform:data.get('market'),direction:data.get('direction'),body:data.get('body')})],'paste');
    }
    if(form.id==='sync-setup'){
      configure(data.get('client').trim());
      return runMutation(async()=>{oauth=await loadIdentity();setup(true)});
    }
    if(form.id==='sync-consent'){
      const allowed=data.getAll('market');
      if(!allowed.length)throw new Error('Choisis au moins une plateforme.');
      show();return session.connect(oauth,savedClientId(),allowed,Number(data.get('days')));
    }
  }
  function files(input){
    if(!live())return;
    const list=[...input.files],market=sheet.querySelector('[name=market]').value;
    input.value='';if(!list.length)return;
    const direction=sheet.querySelector('[name=direction]').value;
    return ingest(()=>readFiles(list,market,direction),'file');
  }
  function search(q){
    sheet.querySelector('#sync-picks').innerHTML=screens.pickCandidates(current(),state.items,q);
  }
  document.addEventListener('visibilitychange',()=>document.hidden?session.pause():session.resume());
  window.addEventListener('pagehide',()=>session.stop(''));
  return {act,submit,files,search,commit,stop:()=>session.stop('')};
}
