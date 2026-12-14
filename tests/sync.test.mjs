import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sample} from '../dist/seed.mjs';
import {summary,recordSale,validateItem,profit,makeBackup} from '../dist/ledger.mjs';
import {saleForm,itemForm} from '../dist/forms.mjs';
import {readEml,htmlToText,platformFrom} from '../dist/sync/mail.mjs';
import {demoEvents,parseNotification,parseCsv,CSV_EXAMPLE,readFiles} from '../dist/sync/parser.mjs';
import {emptyInbox,collect,decide,identify,waiting,candidates,score,advance,canAdvance,
  applySuggestion,detachSale,backupSpace,restoreSpace,reopen,validateInbox} from '../dist/sync/inbox.mjs';
import {listingNumber} from '../dist/sync/listings.mjs';
import {hub,review,gmailSetup,sourceForm} from '../dist/sync/screens.mjs';

const today='2025-03-15',data=sample(today),train=data[0],events=demoEvents(today);
const fixture=file=>readFileSync(new URL('./fixtures/'+file,import.meta.url));
const file=name=>new File([fixture(name)],name);
const opt={space:'demo',source:'demo',today,now:1700000000000};
const ingest=(list,inbox=emptyInbox())=>collect(inbox,list,opt);
const sold=recordSale(train,{date:today,price:10400,stage:'ship',fees:0,shipping:155,channel:'Vinted'});

test('Vinted : MIME multipart, quoted-printable et corps texte choisi, port acheteur non déduit',()=>{
  const e=parseNotification(readEml(fixture('vinted-vente.eml')),today);
  assert.deepEqual(e,{platform:'Vinted',kind:'sale',stage:'ship',order:'VT-12345',listing:'',
    title:'Train de marchandises',ref:'60336',price:10400,date:'2025-03-13',incoming:null,fees:null,shipping:null});
});
test('Leboncoin : HTML et entités, coût article + frais, pas de total doublé ni de coordonnées',async()=>{
  const e=parseNotification(readEml(fixture('leboncoin-achat.eml')),today);
  assert.equal(e.kind,'buy');assert.equal(e.order,'LBC-81993');assert.equal(e.incoming,355);
  assert.equal(e.price,1850);assert.equal(e.title,'LEGO L’orchidée 10311');assert.equal(e.ref,'10311');
  const raw=JSON.stringify(await ingest([e]));
  assert.doesNotMatch(raw,/example\.invalid|fictive|script|fetch|<img|https|Contact|Vendeur/);
});
test('Fichiers locaux : TXT des deux plateformes et EML détectés sans saisir les références',async()=>{
  const [sale,buy]=await readFiles([file('leboncoin-vente.txt'),file('leboncoin-achat.eml')],'Leboncoin');
  assert.equal(sale.kind,'sale');assert.equal(sale.listing,'108021302');assert.equal(sale.ref,'60253');
  assert.equal(sale.price,2395);assert.equal(sale.fees,40);assert.equal(sale.shipping,null);assert.equal(sale.date,today);
  assert.equal(buy.kind,'buy');assert.equal(buy.platform,'Leboncoin');
  const [v]=await readFiles([file('vinted-achat.txt')],'Vinted');
  assert.equal(v.incoming,1355);assert.equal(v.kind,'buy');assert.equal(v.order,'VT-00123');assert.equal(v.price,13900);
  await assert.rejects(readFiles([new File(['{}'],'file.json')],'Vinted'));
  await assert.rejects(readFiles(Array.from({length:31},()=>file('vinted-achat.txt')),'Vinted'));
  await assert.rejects(readFiles([{name:'file.txt',size:2200000}],'Vinted'));
});
test('EML : encodage base64, mauvais expéditeur, aucun document distant ni pièces jointes',()=>{
  assert.equal(platformFrom('Vinted <x@vinted.fr>'),'Vinted');
  assert.equal(platformFrom('Leboncoin <n@messagerie.leboncoin.fr>'),'Leboncoin');
  for(const s of ['test@vinted.fr.invalid','Vinted <n@evil.fr>','a@vinted.fr <a@else.invalid>','n@paiement-leboncoin.fr','x@news.leboncoin.fr'])assert.equal(platformFrom(s),'');
  const data=Buffer.from('Article : L’avion\nPrix : 28,89 €').toString('base64');
  const eml=Buffer.from('From: n@vinted.fr\r\nSubject: Tu as vendu !\r\nContent-Transfer-Encoding: base64\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n'+data);
  assert.equal(parseNotification(readEml(eml)).price,2889);
  assert.equal(readEml(Buffer.from(eml.toString().replace('vinted.fr','vinted.fr.invalid'))),null);
  assert.equal(readEml(Buffer.from('corrupt')),null);
  assert.equal(htmlToText('<img src="https://example.invalid"><style>fake</style><p>Hello &amp; salut</p>'),'Hello & salut');
});
test('Pas d’achat inventé, ni de prix à partir d’une offre, d’un total ou d’une devise étrangère',()=>{
  const parse=(subject,body)=>parseNotification({platform:'Vinted',subject,body},today);
  for(const subject of ['Tu as reçu un message','Nouvelle offre','Offre acceptée','Code de vérification','Votre paiement est en attente'])
    assert.equal(parse(subject,'Article : Train\nPrix : 10 €'),null);
  for(const body of ['Total : 10,50 €','Prix : 45 USD','Prix : 12,333 €','Prix : 34 €\nPrix : 40 €']){
    const e=parse('Tu as vendu !','Article : Train\n'+body);
    assert.equal(e.price,null);assert.equal(e.date,'');assert.equal(e.incoming,null);
  }
  assert.equal(parse('Tu as vendu !','Article : nom@example.invalid'),null);
  assert.equal(parse('Tu as vendu !','Article : 06 01 02 03 04'),null);
  assert.equal(parse('Tu as vendu !','Article : <script>attack</script>'),null);
  assert.equal(parse('Tu as vendu !','Article : Train\nDate : 31/02/2025').date,'');
  assert.equal(parse('Tu as vendu !','Article : Train\nDate : 01/01/2030').date,'');
  assert.equal(parse('Confirmation de commande','Article : Train\nDate : 15/03/2025').date,today);
});
test('Ventes en langage naturel : le montant vendeur reste distinct des autres prix',()=>{
  const entry=parseNotification({platform:'Vinted',subject:'Tu as vendu LEGO Voiture 60322 pour 17,80 € !',body:'Total : 26 €'});
  assert.equal(entry.title,'LEGO Voiture 60322');assert.equal(entry.price,1780);
  assert.equal(parseNotification({platform:'Leboncoin',subject:'Vous venez de vendre : Tour 12345',body:'Port : 8 €'}).price,null);
});
test('CSV : modèle français strict, guillemets, aucun effet sur les fiches si ligne invalide',()=>{
  const records=parseCsv(CSV_EXAMPLE.replaceAll('Voiture de course','"Voiture; modèle ""bleu"""'),today);
  assert.equal(records.length,2);assert.equal(records[0].title,'Voiture; modèle "bleu"');
  assert.equal(records[0].incoming,295);assert.equal(records[1].shipping,50);assert.equal(records[1].stage,'transit');
  for(const text of ['?;1',CSV_EXAMPLE.replace('25,00','-2,00'),CSV_EXAMPLE.replace('VT-10001',''),
    CSV_EXAMPLE.replace('expedie','test'),CSV_EXAMPLE.replace('03-15','02-31')])assert.throws(()=>parseCsv(text,today));
});
test('Simulation : cinq entrées, deux suggestions, un suivi groupé, une répétition et une offre filtrée',async()=>{
  const box=await ingest(events);
  assert.equal(waiting(box).length,2);assert.equal(box.entries[0].stage,'transit');
  assert.equal(box.entries[1].price+box.entries[1].incoming,2205);
  assert.deepEqual(box.last,{at:opt.now,source:'demo',added:2,merged:1,skipped:1,duplicates:1,more:false});
  const again=await ingest(events,box);
  assert.deepEqual(again.entries,box.entries);assert.equal(again.last.duplicates,4);
  const reverse=await ingest([events[2],events[0]]);
  assert.equal(reverse.entries[0].date,events[0].date);assert.equal(reverse.entries[0].stage,'transit');
  assert.equal(reverse.entries[0].kind,'sale');assert.equal(reverse.entries[0].price,10400);
});
test('Démo et réel : cloisonnement des collectes et des sauvegardes, v1 conservée',async()=>{
  const box=await ingest(events);
  await assert.rejects(collect(box,events,{space:'demo',source:'gmail'}));
  await assert.rejects(collect(box,events,{space:'live',source:'demo'}));
  const saved=backupSpace(data,'demo',box),restored=restoreSpace(saved,'demo');
  assert.deepEqual(restored.inbox,box);assert.deepEqual(restored.items,data);
  assert.throws(()=>restoreSpace(saved,'live'));
  assert.throws(()=>restoreSpace(saved.replace('VT-60336','<script>'),'demo'));
  assert.throws(()=>validateInbox({...box,entries:[...box.entries,...box.entries]},'demo'));
  const v1=restoreSpace(makeBackup(data,'demo'),'demo');assert.deepEqual(v1.items,data);assert.deepEqual(v1.inbox,emptyInbox());
  const cleaned=validateInbox({...box,token:'never',entries:box.entries.map(e=>({...e,email:'x',html:'…'}))},'demo');
  assert.deepEqual(cleaned,box);
});
test('Rapprocher le train n’ajoute pas de deuxième vente ; le statut ultérieur ne change pas la marge',async()=>{
  const box=await ingest([events[0]]),row=box.entries[0];
  const next=applySuggestion(box,row.id,data,sold);
  assert.equal(summary(next.items,'all',today).sales.length,14);
  assert.equal(profit(next.items[0]),3000);assert.deepEqual(next.items[0].sale.remove,['Leboncoin']);
  assert.throws(()=>applySuggestion(next.inbox,row.id,next.items,sold));
  assert.throws(()=>applySuggestion(box,row.id,[sold],sold));
  const transit=await ingest([events[2]],next.inbox);
  assert.equal(transit.entries.length,1);assert.equal(waiting(transit).length,1);assert.equal(transit.entries[0].itemId,sold.id);
  const updated=advance(transit.entries[0],sold);assert.equal(updated.sale.stage,'transit');
  assert.equal(profit(updated),3000);assert.equal(canAdvance(transit.entries[0],updated),false);
  const done=decide(transit,row.id,'applied',sold.id);
  assert.equal(waiting(await ingest([events[0],events[2]],done)).length,0);
  assert.throws(()=>identify(done,row.id));
  const paid=await ingest([{...events[2],stage:'paid'}],done);
  assert.equal(advance(paid.entries[0],updated).sale.stage,'paid');
});
test('Annulation et prix divergents : alerte uniquement ; jamais de correction silencieuse',async()=>{
  const initial=await ingest([events[0]]);
  const row=initial.entries[0],applied=applySuggestion(initial,row.id,data,sold);
  const conflict=await ingest([{...events[0],price:15}],applied.inbox);
  assert.equal(conflict.entries[0].price,10400);assert.equal(conflict.entries[0].conflict,true);
  assert.throws(()=>applySuggestion(conflict,row.id,data,sold));
  const cancel=parseNotification({platform:'Vinted',subject:'Commande annulée',body:'Commande n° VT-60336'});
  const later=await ingest([cancel,events[2]],applied.inbox);
  assert.equal(later.entries[0].kind,'cancel');assert.equal(waiting(later).length,1);
  assert.throws(()=>advance(later.entries[0],sold));assert.equal(applied.items[0].sale.price,10400);
});
test('Homonymes : les annonces exactes sont prioritaires mais le choix reste manuel',async()=>{
  const row={...events[0],listing:'123456789'};
  const twin=validateItem({...train,id:'another',listingIds:{Vinted:row.listing}});
  const list=candidates(row,[train,twin]);
  assert.equal(list.length,2);assert.equal(list[0].item.id,'another');
  assert.ok(score(row,twin)>score(row,train));
  assert.match(review(row,[train,twin]),/Plusieurs fiches correspondent/);
  const box=await ingest([row]);
  assert.throws(()=>applySuggestion(box,box.entries[0].id,[train,twin],sold));
  assert.throws(()=>validateItem({...train,listingIds:{Vinted:'<bad>'}}));
  const saved=applySuggestion(box,box.entries[0].id,[train],sold);
  assert.equal(saved.items[0].listingIds.Vinted,row.listing);
});
test('Plateformes indépendantes, sans numéro prudence, suggestion écartée réversible',async()=>{
  const box=await ingest([events[0],{...events[0],platform:'Leboncoin'},{...events[0],order:''},{...events[0],order:''}]);
  assert.equal(box.entries.length,3);assert.equal(box.last.duplicates,1);
  const id=box.entries[0].id,ignored=decide(box,id,'ignored');
  assert.equal(waiting(await ingest([events[0]],ignored)).length,2);
  assert.equal(waiting(reopen(ignored,id)).length,3);
  assert.throws(()=>decide(ignored,id,'applied',train.id));
});
test('Écrans : pas de Gmail en démo, pas de données de test en réel et pas de prix de vente inventé',async()=>{
  const demo=hub({inbox:emptyInbox(),space:'demo'},{phase:'off'},false,30);
  const live=hub({inbox:emptyInbox(),space:'live'},{phase:'off'},false,30);
  assert.match(demo,/Simuler 5 notifications/);assert.doesNotMatch(demo,/sync-gmail|sync-manual/);
  assert.match(live,/Configurer Gmail/);assert.doesNotMatch(live,/sync-demo/);
  assert.match(gmailSetup('','https://example.invalid',false),/toute la boîte en lecture/);
  assert.match(sourceForm(),/\.eml/);
  const html=saleForm(train,{price:null,date:'',channel:'Vinted',fees:null,shipping:null,stage:'ship'});
  assert.match(html,/name="price" value=""/);assert.match(html,/name="date" value=""/);
  assert.match(itemForm({...train,buy:null},false),/name="buy" value=""/);
});

test('Lien d’annonce : seuls les numéros des adresses canoniques sont conservés',()=>{
  const v='https://www.vinted.fr/items/123456789-voiture?detail=private',l='https://www.leboncoin.fr/ad/jeux_jouets/1234567890';
  assert.equal(listingNumber('Vinted',v),'123456789');
  assert.equal(listingNumber('Leboncoin',l),'1234567890');
  assert.equal(listingNumber('Leboncoin','99887766'),'99887766');
  for(const raw of [l,v.replace('vinted.fr','vinted.fr.example.invalid'),v.replace('https','http'),v.replace('www.','login@'),'javascript:alert(1)'])
    assert.equal(listingNumber('Vinted',raw),'');
  const msg=parseNotification({platform:'Vinted',body:'Tu as vendu !\nLien de l’annonce : '+v});
  assert.equal(msg.listing,'123456789');assert.doesNotMatch(JSON.stringify(msg),/http|private/);
});

test('Extrait collé sans objet : type explicite requis ; offre, achat en attente et multi-article refusés',()=>{
  const body='Article : Fusée 12345\nPrix : 19,99 €',platform='Leboncoin',direction='buy';
  assert.equal(parseNotification({platform,body}),null);
  const event=parseNotification({platform,direction,body});
  assert.equal(event.price,1999);assert.equal(event.kind,'buy');assert.equal(event.date,'');
  for(const msg of ['Vente confirmée','Offre acceptée','Commande en attente','Votre commande n’est pas confirmée','Article : Château','Commande annulée'])
    assert.equal(parseNotification({platform,direction,body:msg+'\n'+body}),null);
});

test('Une vente annulée localement ne transmet pas un encaissement à la revente de la même fiche',async()=>{
  const box=await ingest([events[0]]),row=box.entries[0];
  const old=applySuggestion(box,row.id,data,sold);
  const detached=detachSale(old.inbox,sold.id);
  const paid=await ingest([{...events[2],stage:'paid'}],detached);
  assert.equal(paid.entries[0].conflict,true);
  assert.equal(waiting(paid).length,1);assert.throws(()=>advance(paid.entries[0],sold));
  assert.equal((await ingest([events[0]],detached)).last.duplicates,1);
});

test('Libellés sur plusieurs lignes, mois français et date impossible sans prix inventé',()=>{
  const text='Votre achat est confirmé\nArticle :\nFusée\nRéférence LEGO\n60123\nN° de transaction\nLBC-11042\nDate de l’achat : 1er février 2025\nPrix de l’article\n22,40 €';
  const event=parseNotification({platform:'Leboncoin',body:text},today);
  assert.equal(event.title,'Fusée');assert.equal(event.ref,'60123');
  assert.equal(event.price,2240);assert.equal(event.order,'LBC-11042');assert.equal(event.date,'2025-02-01');
  assert.equal(parseNotification({platform:'Leboncoin',body:text.replace('1er','31')},today).date,'');
});

test('Un suivi ne fait pas progresser une autre vente avec référence, prix ou annonce contradictoire',()=>{
  const notification={...events[0],stage:'paid'};
  assert.equal(canAdvance(notification,sold),true);
  assert.equal(canAdvance({...notification,ref:'88888'},sold),false);
  assert.equal(canAdvance({...notification,price:3376},sold),false);
  assert.equal(canAdvance({...notification,listing:'111111'},{...sold,listingIds:{Vinted:'222222'}}),false);
});
