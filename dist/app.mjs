import {cost, status, ageDays, validateAll, csv, MAX_BACKUP, inStock, isPersonal, purposeOf, transfer, PURPOSES,
  uid, localDate, matches} from './ledger.mjs';
import {sample,extraExamples} from './seed.mjs';
import {lastSpace, rememberSpace, readSpace, saveSpace, compressPhoto} from './store.mjs';
import {icon, btn, esc, money, picturePicker, prettySpace, count, art, shortDate, empty} from './ui.mjs';
import {mainPage, results} from './views.mjs';
import * as forms from './forms.mjs';
import {backupSpace,restoreSpace,emptyInbox,detachSale} from './sync/inbox.mjs';
import {createSyncController} from './sync/controller.mjs';

const $=(selector,root=document)=>root.querySelector(selector);
const app=$('#app'),sheet=$('#sheet'),toast=$('#toast');
const defaults=()=>({q:'',platform:'',sort:'new',status:''});
const state={tab:'home',period:'30d',filters:defaults(),limit:35,space:lastSpace(),revision:0,items:[],inbox:emptyInbox()};
let currentId='', draft=null, dirty=false, busy=false, loadingPhoto=false;
let confirmAction=null, cancelAction=null,toastTimer=0, modalKind='',photoJob=0;
const get=id=>state.items.find(i=>i.id===id);
const current=()=>get(currentId);
const sync=createSyncController({state,sheet,modal:()=>modalKind,isBusy:()=>busy,setBusy,display,
  confirm,leave,render,save,runMutation,switchTo,showEdit,showSale,download,tell,askTransfer});
function tell(msg){
  clearTimeout(toastTimer);toast.textContent=msg;toast.classList.add('visible');
  toastTimer=setTimeout(()=>toast.classList.remove('visible'),3500);
}
function warn(e){
  const msg=e?.message||'Une erreur est survenue. Aucune modification enregistrée.';
  const node=$('.sheet-error',sheet);
  if(sheet.open&&node){node.hidden=false;node.textContent=msg}
  else tell(msg);
}
function clearWarning(){
  const n=$('.sheet-error',sheet);if(n)n.hidden=true;
}
function render(){
  app.innerHTML=mainPage(state);
  document.title='Briqéo · '+$('h1',app).innerText;
}
function navigate(tab,filters={},period=state.period){
  if(sheet.open)close();
  state.tab=tab;state.filters={...defaults(),...filters};state.period=period;state.limit=35;
  render();window.scrollTo(0,0);
}
function close(){
  sheet.close();document.documentElement.classList.remove('has-modal');sheet.innerHTML='';
  dirty=false;draft=null;confirmAction=cancelAction=null;modalKind='';photoJob++;loadingPhoto=false;
}
function display(kind,title,html,back=''){
  dirty=false;modalKind=kind;
  sheet.innerHTML=forms.modal(title,html,state.space,back);
  if(!sheet.open){sheet.showModal();document.documentElement.classList.add('has-modal')}
  sheet.setAttribute('data-sheet',kind);const body=$('.sheet-body',sheet);if(body)body.scrollTop=0;
  $('#modal-heading',sheet).setAttribute('tabindex','-1');$('#modal-heading',sheet).focus({preventScroll:true});
}
/** Keep the actual form controls alive while an in-place confirmation is shown. */
function confirm(title,body,label,action,danger=false){
  const retained=[...sheet.childNodes],wasOpen=sheet.open,previousKind=modalKind,wasDirty=dirty;
  const scroll=$('.sheet-body',sheet)?.scrollTop||0;
  const restore=()=>{
    if(!wasOpen){close();return}
    sheet.replaceChildren(...retained);modalKind=previousKind;sheet.setAttribute('data-sheet',previousKind);
    dirty=wasDirty;confirmAction=cancelAction=null;
    const target=$('.sheet-body',sheet);if(target)target.scrollTop=scroll;
  };
  display('confirm',title,forms.ask(body,label,danger));
  confirmAction=action;cancelAction=restore;
}
function leave(next=close){
  if(busy)return;
  if(modalKind==='confirm'){cancelAction?.();return}
  if(dirty)confirm('Quitter la saisie ?','Les modifications non enregistrées de ce formulaire seront perdues.','Quitter',next,true);
  else next();
}
function showDetail(id){
  const i=get(id);if(!i){close();return}
  currentId=i.id;
  display('detail',i.sale?'Détail de la vente':'Fiche article',forms.detail(i,state.items));
}
function showEdit(i=null,copy=false,importing=false,forceResale=false,initial=''){
  draft=i?{...i}:forms.blank(initial||(state.tab==='collection'?'collection':'resale'));
  if(copy)draft={...draft,id:uid(),purposeHistory:[],bought:localDate(),reserved:false,listed:[],listingIds:undefined,sale:null,lotId:'',lotName:''};
  const editing=!!i&&!copy&&!importing;
  currentId=editing?i.id:'';
  display('item',editing?'Modifier l’achat':'Nouvel achat',forms.itemForm(draft,editing,forceResale),importing?'sync-back':editing?'back-detail':'');
  forms.updateItemMath($('#item-form'),state.items,currentId);
}
function showSale(id,suggestion=null){
  const i=get(id);if(!i||isPersonal(i))return;
  currentId=i.id;display('sale',i.sale?'Modifier la vente':'Noter la vente',forms.saleForm(i,suggestion),suggestion?'sync-back':'back-detail');
  forms.updateSaleMath($('#sale-form'),i);
}
function showListing(id){
  const i=get(id);if(!i||!inStock(i))return;
  currentId=id;display('listing','Mes annonces',forms.listingForm(i),'back-detail');
}
function pickRows(q){
  const list=state.items.filter(i=>inStock(i)&&matches(i,q));
  return list.length?list.slice(0,100).map(i=>btn('sale',`${art(i)}<span class="row-copy"><b>${esc(i.name)}</b><small>${esc(i.ref?'#'+i.ref:i.type)} · Coût ${money(cost(i))}</small></span>${icon('right',17)}`,{cls:'pick-row',val:i.id})).join('')
    +(list.length>100?'<p class="fine">Affine ta recherche pour voir les autres articles.</p>':'')
    :empty('Aucun article trouvé',q?'Essaie une autre recherche.':'Ajoute d’abord ton achat au stock.',q?'':forms.primary('new-resale','Ajouter un achat'));
}
function showPicker(){
  display('picker','Quel article as-tu vendu ?',`<div class="sheet-body">
    <label class="search">${icon('search')}<input type="search" name="pick" placeholder="Nom ou référence…" aria-label="Rechercher dans le stock"></label><div id="pick-rows">${pickRows('')}</div></div>`);
}
function showSettings(){display('settings','Réglages et sauvegardes',forms.settings(state.space,state.items))}
function setBusy(value){
  busy=value;
  if(sheet.open)sheet.setAttribute('aria-busy',String(value));
  app.setAttribute('aria-busy',String(value));
}
async function runMutation(fn){
  if(busy)return;
  setBusy(true);try{await fn()}catch(e){warn(e)}finally{setBusy(false)}
}
async function save(items,msg,after=null,inbox=state.inbox){
  await runMutation(async()=>{
    const next=await saveSpace(state.space,state.revision,items,inbox);Object.assign(state,next);
    close();if(after)after();else render();tell(msg);
  });
}
function replaceOne(i,msg,after=null){
  const before=get(i.id);
  const inbox=before?.sale&&before.sale.channel!==i.sale?.channel?detachSale(state.inbox,i.id):state.inbox;
  return save(state.items.map(x=>x.id===i.id?i:x),msg,after,inbox);
}
function askTransfer(item,next=null,after=null){
  if(!item||item.sale)return;
  const result=next||transfer(item,isPersonal(item)?'resale':'collection');
  const keeping=isPersonal(result);
  const title=keeping?'Garder cet article ?':'Passer en revente ?';
  const msg=keeping?'Ajouté à ma collection':'Ajouté au stock de revente';
  const detail=keeping?'Cet article quittera le stock et les rappels. Son ancien prix visé ne sera plus actif.':
    'Cet article quittera ta collection pour le stock de revente. Aucune annonce ne sera publiée.';
  const destination=keeping?'collection':'stock';
  confirm(title,`<p><b>${esc(result.name)}</b> · ${money(cost(result))}</p><p>${detail}</p>
    <p>La même fiche est conservée. Ce transfert ne crée ni nouvel achat ni vente.</p>`,
    keeping?'Garder':'Passer en revente',()=>replaceOne(result,msg,after||(()=>{
      navigate(destination);
      if(!keeping)showDetail(result.id);
    })));
}
function doTask(kind){
  if(kind==='ready'){navigate('stock',{status:'ready'});return}
  if(kind==='old'){navigate('stock',{status:'aged'});return}
  const items=state.items.filter(i=>i.sale&&(kind==='ship'?i.sale.stage==='ship':i.sale.remove.length>0));
  if(items.length===1)showDetail(items[0].id);else navigate('sales',{status:kind},'all');
}
async function switchTo(space){
  if(space===state.space){close();return}
  await runMutation(async()=>{
    sync.stop();
    const next=await readSpace(space);Object.assign(state,next,{space});rememberSpace(space);
    navigate('home',{},'30d');tell(space==='live'?'Mon suivi · Tes données personnelles':'Démo · Données fictives');
  });
}
function download(data,type,ext,prefix=''){
  const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');
  a.href=url;a.download='briqeo-'+(prefix||(state.space==='demo'?'demo':'suivi'))+'-'+localDate()+'.'+ext;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function restore(file){
  if(!file)return;
  if(file.size>MAX_BACKUP)throw new Error('Choisis un fichier JSON de moins de 64 Mo.');
  const space=state.space,rev=state.revision;
  const {items,inbox,legacy}=restoreSpace(await file.text(),space);
  if(space!==state.space||rev!==state.revision||modalKind!=='settings')return;
  const sold=items.filter(i=>i.sale).length;
  confirm('Restaurer cet espace ?',`<p>Le fichier contient <b>${count(items.length,'fiche')}</b>, dont ${count(sold,'vente')}.</p>
    <p>Les ${count(state.items.length,'fiche')} et le journal des imports de « ${prettySpace(space)} » seront remplacés. ${legacy?'Cette ancienne sauvegarde n’a pas de journal : des notifications pourront revenir.':'Le fichier contient '+count(inbox.entries.length,'opération')+' dans le journal.'} L’autre espace restera intact.</p>
    ${state.items.length?btn('download-json','Sauvegarder d’abord mes fiches actuelles',{cls:'link',ico:'download'}):''}`,
    'Restaurer',()=>{sync.stop();return save(items,'Sauvegarde restaurée',()=>navigate('home',{},'all'),inbox)},true);
}
function refreshResults(){
  const el=$('#results');if(!el)return;state.limit=35;el.innerHTML=results(state);
  document.querySelectorAll('[data-action="filter"]').forEach(b=>{
    const yes=b.dataset.value===state.filters.status;b.classList.toggle('selected',yes);b.setAttribute('aria-pressed',String(yes));
  });
}
function showSplit(i){
  currentId=i.id;display('split','Diviser un lot',forms.splitForm(i),'back-detail');
  forms.updateShares($('#split-form'),i);
}
function previewSplit(form){
  const item=current(),items=validateAll(forms.shares(form,item));
  confirm('Répartir le lot ?',`<p>« ${esc(item.name)} » sera remplacé par <strong>${count(items.length,'fiche')}</strong>. Le coût total de l’achat restera identique, réparti entre revente et collection.</p>
    <div class="ledger-lines">${items.map(i=>`<div><span>${esc(i.name)}<small class="split-purpose">${PURPOSES[purposeOf(i)]}</small></span><b>${money(cost(i))}</b></div>`).join('')}</div>
    <p>La photo et le prix visé du lot ne sont pas repris. Ce découpage ne peut pas être annulé automatiquement.</p>`,
    'Diviser le lot',()=>save([...items,...state.items.filter(x=>x.id!==item.id)],'Coût réparti entre les nouvelles fiches',()=>navigate(items.every(isPersonal)?'collection':'stock')),true);
}
async function handle(act,val,node){
  if(act==='sync'||act.startsWith('sync-'))return sync.act(act,val);
  const i=get(val);
  switch(act){
    case 'go':navigate(val,{},val==='sales'&&state.tab!=='home'&&state.tab!=='report'?'all':state.period);break;
    case 'spaces':display('spaces','Choisir un espace',forms.workspace(state.space));break;
    case 'switch':return switchTo(val);
    case 'settings':showSettings();break;
    case 'close':leave();break;
    case 'back-detail':leave(()=>showDetail(currentId));break;
    case 'back-settings':showSettings();break;
    case 'no':cancelAction?.();break;
    case 'yes':if(confirmAction)await confirmAction();break;
    case 'formula':display('formula','Les calculs de Briqéo',forms.formula(),modalKind==='settings'?'back-settings':'');break;
    case 'install':display('install','Sur ton téléphone',forms.install(),'back-settings');break;
    case 'download-csv':download(csv(state.items),'text/csv;charset=utf-8','csv');break;
    case 'download-json':download(backupSpace(state.items,state.space,state.inbox),'application/json','json');break;
    case 'import':$('#backup-file').click();break;
    case 'reset':if(state.space==='demo')confirm('Réinitialiser la démo ?','Les modifications de la démo seront remplacées par les exemples d’origine. Ton suivi personnel reste intact.','Réinitialiser',()=>save(sample(),'Démo réinitialisée',()=>navigate('home',{},'30d'),emptyInbox()),true);break;
    case 'quick':display('quick','Ajouter',forms.quickAdd(state.tab==='collection'));break;
    case 'move':return askTransfer(i);
    case 'new-resale':showEdit(null,false,false,false,'resale');break;
    case 'collection-examples':{
      if(state.space!=='demo'||state.items.some(isPersonal))return;
      const examples=extraExamples(state.items);
      if(examples.length)return save([...examples,...state.items],'Exemples ajoutés à la démo',()=>navigate('collection'));
      break;
    }
    case 'new':showEdit();break;
    case 'detail':showDetail(val);break;
    case 'edit':showEdit(i);break;
    case 'duplicate':showEdit(i,true);break;
    case 'listing':showListing(val);break;
    case 'pick-sale':showPicker();break;
    case 'sale':showSale(val);break;
    case 'toggle-hold':if(!i||!inStock(i))return;return replaceOne({...i,reserved:!i.reserved},i.reserved?'Réservation levée':'Article réservé');
    case 'sent':return replaceOne({...i,sale:{...i.sale,stage:'transit'}},'Envoi enregistré');
    case 'paid':return replaceOne({...i,sale:{...i.sale,stage:'paid'}},'Encaissement enregistré');
    case 'removed':return replaceOne({...i,sale:{...i.sale,remove:[]}},'Rappel retiré');
    case 'delete':confirm('Supprimer cette fiche ?',`<p>« ${esc(i.name)} » et ${i.sale?'sa vente':'ses informations d’achat'} seront supprimées de cet espace. Cette action est définitive.</p>`,'Supprimer',()=>save(state.items.filter(x=>x.id!==val),'Fiche supprimée'),true);break;
    case 'cancel-sale':confirm('Annuler cette vente ?',`« ${esc(i.name)} » reviendra dans le stock, sans annonce active. Cette vente sera retirée du bilan.`,'Remettre en stock',
      ()=>replaceOne({...i,sale:null,reserved:false,listed:[],listingIds:undefined},'Article remis en stock',()=>navigate('stock')),true);break;
    case 'task':doTask(val);break;
    case 'stock-filter':navigate('stock',{status:val});break;
    case 'channel-report':navigate('sales',{platform:val});break;
    case 'filter':state.filters.status=val;refreshResults();break;
    case 'clear':state.filters=defaults();state.limit=35;render();break;
    case 'more':state.limit+=35;$('#results').innerHTML=results(state);break;
    case 'clear-photo':draft.photo='';dirty=true;$('#photo-fields').innerHTML=picturePicker(draft.art,'');break;
    case 'split':showSplit(i);break;
    case 'add-line':{
      const list=$('#split-rows');list.insertAdjacentHTML('beforeend',forms.splitLine(list.children.length+1,purposeOf(current())));forms.updateShares($('#split-form'),current());
      list.lastElementChild.querySelector('[name="pieceName"]').focus();dirty=true;break}
    case 'remove-line':node.closest('.split-row').remove();forms.updateShares($('#split-form'),current());dirty=true;break;
  }
}
document.addEventListener('click',e=>{
  const target=e.target.closest('button[data-action]');
  if(!target||target.disabled||busy)return;
  if(loadingPhoto&&target.dataset.action!=='close'){warn(new Error('Patiente un instant : photo en cours de traitement.'));return}
  clearWarning();handle(target.dataset.action,target.dataset.value,target).catch(warn);
});
sheet.addEventListener('cancel',e=>{e.preventDefault();leave()});
sheet.addEventListener('click',e=>{
  if(e.target!==sheet)return;const b=sheet.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)leave();
});
document.addEventListener('submit',async e=>{
  e.preventDefault();if(busy)return;clearWarning();
  try{
    if(loadingPhoto)throw new Error('Patiente un instant : photo en cours de traitement.');
    const form=e.target;
    if(form.id.startsWith('sync-'))return await sync.submit(form);
    if(form.id==='item-form'){
      const i=forms.readItem(form,draft,draft.art,draft.photo);
      if(form.dataset.proposal)return await sync.commit(form,i);
      if(currentId&&purposeOf(current())!==purposeOf(i))return askTransfer(current(),i);
      if(currentId)await replaceOne(i,'Achat modifié');
      else await save([i,...state.items],isPersonal(i)?'Ajouté à ma collection':'Achat ajouté au stock',()=>navigate(isPersonal(i)?'collection':'stock'));
    }else if(form.id==='sale-form'){
      const i=forms.readSale(form,current());
      if(form.dataset.proposal)return await sync.commit(form,i);
      const msg=i.sale.remove.length?'Vente notée · Pense à retirer l’autre annonce':'Vente enregistrée';
      await replaceOne(i,msg,()=>navigate('sales',{},'all'));
    }else if(form.id==='listing-form'){
      const i=forms.readListing(form,current());await replaceOne(i,'Annonces mises à jour');
    }else if(form.id==='split-form')previewSplit(form);
  }catch(err){warn(err)}
});
document.addEventListener('input',e=>{
  const n=e.target;
  if(n.name==='q'){state.filters.q=n.value;refreshResults()}
  else if(n.name==='pick')$('#pick-rows').innerHTML=pickRows(n.value);
  else if(n.name==='sync-search')sync.search(n.value);
  if(n.name==='listed'&&n.form?.id==='listing-form'){
    const field=[...n.form.querySelectorAll('[data-listing]')].find(x=>x.dataset.listing===n.value);
    if(field)field.hidden=!n.checked;
  }
  if(n.form&&sheet.contains(n.form)){
    dirty=true;clearWarning();
    if(n.form.id==='item-form')forms.updateItemMath(n.form,state.items,currentId);
    if(n.form.id==='sale-form')forms.updateSaleMath(n.form,current());
    if(n.form.id==='split-form')forms.updateShares(n.form,current());
  }
});
document.addEventListener('change',async e=>{
  const n=e.target;
  try{
    if(n.name==='period'){state.period=n.value;state.limit=35;render()}
    if(['platform','sort'].includes(n.name)){state.filters[n.name]=n.value;refreshResults()}
    if(n.name==='art'&&draft){draft.art=n.value;$('[data-preview]').innerHTML=art(draft,'large');dirty=true}
    if(n.id==='sync-files'&&n.files[0])return await sync.files(n);
    if(n.id==='backup-file'&&n.files[0]){const file=n.files[0];n.value='';await restore(file)}
    if(n.name==='photo'&&n.files[0]&&draft){
      const job=++photoJob,target=draft;loadingPhoto=true;
      try{
        const data=await compressPhoto(n.files[0]);if(job!==photoJob||draft!==target||modalKind!=='item')return;
        draft.photo=data;$('#photo-fields').innerHTML=picturePicker(draft.art,draft.photo);dirty=true;
      }finally{if(job===photoJob)loadingPhoto=false}
    }
  }catch(err){warn(err)}
});
window.addEventListener('beforeunload',e=>{if(dirty||busy){e.preventDefault();e.returnValue=''}});
async function open(){
  try{
    const data=await readSpace(state.space);Object.assign(state,data);render();
    document.addEventListener('visibilitychange',async()=>{
      if(document.hidden||busy||sheet.open)return;
      const space=state.space;
      try{const data=await readSpace(space);
        if(space===state.space&&!sheet.open&&!busy&&data.revision>state.revision){Object.assign(state,data);render()}
      }catch(e){warn(e)}
    });
  }catch{
    app.innerHTML='<main class="splash"><img src="./assets/mark.svg" width="56" alt=""><h1>Briqéo</h1><p>Le stockage local est indisponible. Autorise les données de ce site dans ton navigateur, puis recharge la page.</p><button class="btn primary" id="retry">Réessayer</button></main>';
    $('#retry').onclick=()=>location.reload();
  }
}
open();
