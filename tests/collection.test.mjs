import test from 'node:test';
import assert from 'node:assert/strict';
import {cost, csv, inStock, isPersonal, originalPurpose, recordSale, splitLot, status, summary,
  transfer, validateAll, validateItem} from '../dist/ledger.mjs';
import {extraExamples,sample} from '../dist/seed.mjs';
import {filtered,mainPage,results} from '../dist/views.mjs';
import {blank,detail,itemForm,splitForm} from '../dist/forms.mjs';
import {demoEvents,parseNotification} from '../dist/sync/parser.mjs';
import {applySuggestion,backupSpace,candidates,collect,emptyInbox,restoreSpace,waiting} from '../dist/sync/inbox.mjs';
import {review} from '../dist/sync/screens.mjs';

const today='2025-03-15';
const items=sample(today);
const personal=items.find(i=>isPersonal(i)&&i.ref==='10281');
const kept=items.find(i=>isPersonal(i)&&i.lotId);
const unlisted=items.find(i=>inStock(i)&&!i.listed.length&&i.type==='Set');
const lot=items.find(i=>inStock(i)&&i.type==='Lot');
const listed=items.find(i=>inStock(i)&&i.listed.length);
const sale={date:today,price:4200,fees:150,shipping:50,channel:'Vinted',stage:'ship'};
const state=(tab,overrides={})=>({tab,space:'demo',items,period:'all',filters:{q:'',sort:'new',status:'',platform:''},limit:35,...overrides});
const totals=(rows,period='all')=>summary(rows,period,today);
const ingest=(events,box=emptyInbox())=>collect(box,events,{space:'live',source:'paste',today,now:1700000000000});

test('Les achats personnels ne déclenchent ni tâche, ni stock, ni vente, même au-delà de 30 jours',()=>{
  const s=totals([personal]);
  assert.equal(s.tied,0);assert.equal(s.collected,2549);
  assert.equal(s.stock.length,0);assert.equal(s.collection.length,1);
  assert.equal(s.pending+s.revenue+s.fees+s.net,0);assert.equal(s.margin,null);
  assert.equal(status(personal),'collection');
  assert.match(mainPage(state('home',{items:[personal]})),/Tout est à jour/);
  assert.doesNotMatch(mainPage(state('home',{items:[personal]})),/article à publier|prix à revoir/);
  assert.equal(totals([personal],'30d').acquiredCost,0);
  assert.equal(totals([personal],'30d').collected,2549);
});

test('Une collection sans aucune revente reste un usage à part entière',()=>{
  const only=tab=>mainPage(state(tab,{items:[personal],space:'live'}));
  assert.doesNotMatch(only('home')+only('stock'),/premier achat|exemples fictifs/);
  assert.match(only('home'),/pièces de collection ne sont pas proposées/);
  assert.match(only('collection'),/Nom, référence, rangement/);
  assert.match(only('report'),/Période des achats et des ventes/);
  assert.match(only('report'),/25,49/);
});

test('Une référence existe dans les deux usages sans rapprocher les mauvais exemplaires',()=>{
  const stock=state('stock'),gallery=state('collection');
  stock.filters.q=gallery.filters.q='10281';
  assert.equal(filtered(stock).length,1);assert.equal(filtered(gallery).length,1);
  assert.notEqual(filtered(stock)[0].id,filtered(gallery)[0].id);
  assert.equal(filtered(gallery)[0].id,personal.id);
  gallery.filters.q='bibliotheque';assert.equal(filtered(gallery).length,1);
  gallery.filters.status='Lot';assert.equal(filtered(gallery).length,0);
  gallery.filters.status='Set';gallery.filters.platform=personal.source;assert.equal(filtered(gallery).length,1);
  gallery.filters.platform='Autre';assert.equal(filtered(gallery).length,0);
  gallery.filters={};assert.equal(filtered(gallery).length,3);
  assert.equal(filtered(stock).every(inStock),true);
  assert.match(results(gallery),/45,08/);
});

test('Transfert réversible : même fiche, prix visé archivé, ni dépense ni gain en double',()=>{
  const initial={...unlisted,note:'Notice cochée',photo:'data:image/jpeg;base64,/9j/AAAA'};
  const a=validateItem(transfer(initial,'collection',today),today);
  for(const key of ['id','name','bought','ref','buy','incoming','extra','note','photo','place','source'])
    assert.equal(a[key],initial[key]);
  assert.equal(a.target,null);assert.equal(a.purposeHistory[0].target,initial.target);
  assert.equal(transfer(a,'collection',today),a);
  const b=validateItem(transfer(a,'resale',today),today);
  assert.equal(b.id,initial.id);assert.equal(b.purposeHistory.length,2);
  assert.equal(originalPurpose(b),'resale');assert.equal(b.target,null);assert.deepEqual(b.listed,[]);
  for(const item of [initial,a,b]){
    const s=totals([item]);assert.equal(s.acquiredCost,cost(initial));assert.equal(s.personalPurchases,0);
    assert.equal(s.tied+s.collected,cost(initial));assert.equal(s.revenue+s.net+s.fees,0);
  }
  assert.equal(initial.purposeHistory.length,0);
});

test('Passage en revente obligatoire, coût historique déduit une seule fois au moment de la vente',()=>{
  assert.throws(()=>recordSale(personal,sale),/revente/);
  const stock=transfer(personal,'resale',today);
  const sold=validateItem(recordSale(stock,sale),today);
  const s=totals([sold]);assert.equal(s.collection.length,0);
  assert.equal(s.tied+s.collected,0);assert.equal(s.sales.length,1);
  assert.equal(s.net,1451);assert.equal(s.acquiredCost,2549);assert.equal(s.personalPurchases,2549);
  assert.throws(()=>transfer(sold,'collection',today));
  const canceled={...sold,sale:null};
  assert.equal(totals([canceled]).tied,2549);assert.equal(totals([canceled]).net,0);
  assert.equal(totals([transfer(canceled,'collection',today)]).collected,2549);
});

test('Réservations et annonces : refus de passer en collection sans retrait délibéré',()=>{
  for(const i of [listed,{...unlisted,reserved:true}]){
    assert.throws(()=>transfer(i,'collection',today));
    assert.doesNotMatch(detail(i),/data-action="move"/);assert.match(itemForm(i,true),/value="collection"[^>]+disabled/);
  }
  assert.match(detail(unlisted),/Garder dans ma collection/);
  assert.match(detail(personal),/Passer en revente/);
  assert.doesNotMatch(detail(personal),/data-action="(?:listing|sale|toggle-hold)"/);
  assert.throws(()=>validateItem({...personal,listingIds:{Vinted:'123456789'}},today));
  for(const patch of [{listed:['Vinted']},{target:0},{sale:{...sale,remove:[]}},{reserved:true},{purpose:'autre'}])
    assert.throws(()=>validateItem({...personal,...patch},today));
});

test('Lot mixte : les fiches des deux destinations restent liées et conservent le coût total',()=>{
  const parts=validateAll(splitLot(lot,[
    {name:'Pour moi',ref:'1001',weight:1,purpose:'collection'},
    {name:'Pour la vente',ref:'1002',weight:2,purpose:'resale'}
  ],today),today);
  const s=totals(parts);
  assert.equal(s.collected,933);assert.equal(s.tied,1867);assert.equal(s.acquiredCost,2800);
  assert.equal(s.personalPurchases,0);assert.equal(s.net,0);
  assert.equal(parts[0].lotId,parts[1].lotId);assert.equal(parts[0].lotId,lot.id);
  assert.match(detail(parts[0],parts),/Pour la vente/);assert.match(detail(parts[1],parts),/Pour moi/);
  assert.match(splitForm(lot),/name="piecePurpose"/);
  assert.throws(()=>splitLot(lot,[{weight:1,purpose:'unknown'},{weight:1}],today));
});

test('Un lot personnel reste personnel par défaut, même en cas de répartition au centime',()=>{
  const parent=validateItem({...lot,buy:101,incoming:51,extra:103,purpose:'collection',target:null},today);
  const parts=validateAll(splitLot(parent,[{name:'a',ref:'',weight:1},{name:'b',ref:'',weight:1},{name:'c',ref:'',weight:1,purpose:'resale'}],today),today);
  assert.deepEqual(parts.map(cost),[85,85,85]);
  assert.equal(totals(parts).personalPurchases,255);assert.equal(totals(parts).tied,85);
  assert.equal(totals(parts).collected,170);
  for(const field of ['buy','incoming','extra'])assert.equal(parts.reduce((v,p)=>v+p[field],0),parent[field]);
});

test('Import Leboncoin : l’achat gardé conserve son numéro sans créer de stock au second passage',async()=>{
  const event=demoEvents(today)[1],box=await ingest([event]);
  const result=validateItem({...blank('collection'),bought:today,source:event.platform,
    buy:event.price,incoming:event.incoming,name:event.title,ref:event.ref},today);
  const next=applySuggestion(box,box.entries[0].id,[],result);
  assert.equal(totals(next.items).collected,2205);assert.equal(totals(next.items).tied,0);
  const second=await ingest([event],next.inbox);
  assert.equal(waiting(second).length,0);assert.equal(second.last.duplicates,1);
  assert.equal(second.entries[0].itemId,result.id);
  assert.equal(candidates(event,next.items)[0].item.id,result.id);
  assert.match(review(box.entries[0],next.items),/Ma collection/);
  assert.match(itemForm(result,false),/value="collection" checked/);
  assert.doesNotMatch(itemForm(blank(),false,true),/name="purpose"/);
});

test('Import Vinted : pas de vente directe depuis la collection, même avec le même numéro de set',async()=>{
  const event=parseNotification({platform:'Vinted',subject:'Tu as vendu un article !',
    body:'Commande n° VT-10281\nArticle : L’arbre bonsaï\nRéférence : 10281\nPrix : 42 €',date:today},today);
  const box=await ingest([event]),row=box.entries[0];
  assert.ok(candidates(row,items).every(x=>!isPersonal(x.item)));
  assert.equal(candidates(row,[personal]).length,0);
  const rendered=review(row,[personal]);
  assert.match(rendered,/sync-release/);assert.doesNotMatch(rendered,/sync-sell/);
  const moved=transfer(personal,'resale',today),sold=recordSale(moved,sale);
  assert.throws(()=>applySuggestion(box,row.id,[personal],sold));
  const next=applySuggestion(box,row.id,[moved],sold);
  assert.equal(totals(next.items).net,1451);assert.equal(next.items.length,1);
  assert.equal((await ingest([event],next.inbox)).last.duplicates,1);
});

test('Les sauvegardes v1 et v2 sans destination sont relues en revente ; la v3 conserve le journal',async()=>{
  const previous=items.filter(i=>!isPersonal(i)).map(({purpose,purposeHistory,...item})=>item);
  const box=await ingest([demoEvents(today)[1]]);
  for(const version of [1,2]){
    const legacy={app:'briqeo',version,space:'live',items:previous,inbox:box};
    const s=restoreSpace(JSON.stringify(legacy),'live');
    assert.equal(s.items.length,22);assert.equal(totals(s.items).tied,39298);
    assert.ok(s.items.every(i=>i.purpose==='resale'&&!i.purposeHistory.length));
    assert.equal(s.inbox.entries.length,version===2?1:0);
  }
  const text=backupSpace(items,'live',box);
  assert.equal(JSON.parse(text).version,3);
  const loaded=restoreSpace(text,'live');assert.deepEqual(loaded.items,items);assert.deepEqual(loaded.inbox,box);
  assert.throws(()=>restoreSpace(text,'demo'));
  const damaged=JSON.parse(text);delete damaged.items[0].purpose;
  assert.throws(()=>restoreSpace(JSON.stringify(damaged),'live'));
});

test('Historique invalide ou champs inconnus : aucun état incohérent importé',()=>{
  const h=kept.purposeHistory[0];
  for(const patch of [[{...h,to:'resale'}],[{...h,on:'2050-01-01'}],[{...h,from:'autre'}],
    [{...h,target:-1}],[h,h],null,[null]])
    assert.throws(()=>validateItem({...kept,purposeHistory:patch},today));
  assert.equal(validateItem({...kept,unrelated:'ignored'},today).unrelated,undefined);
});

test('CSV : ajout de colonnes en fin de ligne ; les transferts ne génèrent pas de faux résultats',()=>{
  const text=csv([kept,transfer(personal,'resale',today)]);
  const [header,line,second]=text.split('\r\n');
  assert.match(header,/"Destination";"Destination initiale";"Historique des transferts"$/);
  assert.match(line,/"Ma collection";"Revente";"[0-9-]+ : Revente > Ma collection"$/);
  assert.match(second,/"Revente";"Ma collection";"[0-9-]+ : Ma collection > Revente"$/);
  assert.equal(line.split(';')[20],'""');assert.equal(second.split(';')[20],'""');
});

test('Ancienne démo : exemples à la demande sans réinitialiser les ventes ni ajouter de données en réel',()=>{
  const old=items.filter(i=>!isPersonal(i)).map(i=>({...i,lotId:'',lotName:''}));
  const extras=extraExamples(old,today);assert.equal(extras.length,3);assert.ok(extras.every(isPersonal));
  assert.equal(extraExamples([...old,...extras],today).length,0);
  assert.equal(old.length,22);assert.ok(extras.every(i=>!i.lotId));
  const opts={items:old};
  assert.match(mainPage(state('collection',opts)),/collection-examples/);
  assert.doesNotMatch(mainPage(state('collection',{...opts,space:'live'})),/collection-examples/);
  assert.match(detail(kept,items),/Le vaisseau spatial/);
});

test('Galerie et lot : un libellé libre ne doit jamais devenir du HTML',()=>{
  const risky={...kept,place:'<script>bad()</script>',name:'<b>abc</b>',ref:'<img>'};
  for(const html of [mainPage(state('collection',{items:[risky]})),detail(risky,items),detail(items[6],[risky,items[6]])])
    assert.doesNotMatch(html,/<script>|<img>|<b>abc/);
});
