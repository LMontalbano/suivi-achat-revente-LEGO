import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {ART,cents,cost,profit,summary,matches,recordSale,status,periodStart,validDate,
  validateItem,validateAll,addDays,allocate,splitLot,csv,makeBackup,readBackup} from '../dist/ledger.mjs';
import {sample} from '../dist/seed.mjs';
import {mainPage,filtered} from '../dist/views.mjs';
import {detail,itemForm} from '../dist/forms.mjs';

const today='2025-03-15';
const data=sample(today);
const byName=name=>data.find(x=>x.name===name);
const train=byName('Train de marchandises'),lot=data.find(i=>i.type==='Lot'&&!i.sale);
const makeState=tab=>({tab,space:'demo',items:data,period:'all',filters:{q:'',status:'',platform:'',sort:'new'},limit:35});
test('Prix français, espace de milliers, point et centimes exacts',()=>{
  for(const [text,expected] of [['1 234,50',123450],['0,01',1],['0',0],['9.2',920],[' 10 ',1000],['0.29',29]])assert.equal(cents(text),expected);
  for(const invalid of ['-2','1e9','9,000','-0.01','1,2.4','12 34','un euro','','10000000'])assert.ok(Number.isNaN(cents(invalid)));
  assert.equal(cents('',true),0);
});
test('25 fiches dont 3 personnelles, inventaire et ventes de la période, sans compter deux fois une double annonce',()=>{
  const s=summary(data,'30d',today);
  assert.equal(data.length,25);assert.equal(s.collection.length,3);assert.equal(s.collected,4508);assert.equal(s.stock.length,9);assert.equal(s.sales.length,10);
  assert.deepEqual(s.stockCounts,{listed:6,ready:2,hold:1});
  assert.equal(s.tied,39298);assert.equal(s.net,22250);assert.equal(s.revenue,65970);
  assert.equal(s.revenue-s.fees-s.costSold,s.net);assert.equal(summary(data,'all',today).sales.length,13);
});
test('Dates de calendrier, année bissextile et intervalle inclusif',()=>{
  assert.equal(periodStart('30d','2024-03-01'),'2024-02-01');
  assert.equal(addDays('2025-03-30',1),'2025-03-31');
  assert.equal(validDate('2025-02-29'),false);assert.equal(validDate('2024-02-29'),true);
  assert.throws(()=>validateItem({...train,bought:'2030-01-01'},today));
  assert.throws(()=>validateItem({...train,bought:'2025-02-31'},today));
});
test('Prix de revient puis vente réelle, rappel croisé et encaissement non compté deux fois',()=>{
  const i={...train,buy:1999,incoming:201,extra:25,target:3500};assert.equal(cost(i),2225);
  const sale={channel:'Vinted',date:today,price:3500,shipping:150,fees:25,stage:'ship'};
  const sold=validateItem(recordSale(i,sale),today);
  assert.equal(status(sold),'ship');assert.deepEqual(sold.sale.remove,['Leboncoin']);assert.equal(profit(sold),1100);
  const paid=recordSale({...sold,sale:{...sold.sale,remove:[]}},{...sale,stage:'paid'});
  assert.deepEqual(paid.sale.remove,[]);assert.equal(summary([paid],'all',today).net,1100);
  assert.equal(summary([paid],'all',today).tied,0);assert.equal(summary([i],'all',today).net,0);
  assert.equal(profit(recordSale(i,{...sale,price:2000})),-400);
  assert.throws(()=>validateItem(recordSale(i,{...sale,date:'2024-12-01'}),today));
  const returned={...paid,sale:null,listed:[]};assert.equal(summary([returned],'all',today).tied,2225);
});
test('Recherche sans accents et filtrage croisé plateforme, canal et état',()=>{
  assert.equal(matches(byName('Le château médiéval'),'medieval chateau'),true);
  assert.equal(matches(train,'60336 bac'),true);
  const q=makeState('stock');q.filters.platform='Vinted';q.filters.status='listed';
  assert.deepEqual(filtered(q).every(i=>!i.sale&&i.listed.includes('Vinted')),true);
  q.filters.q='60336';assert.deepEqual(filtered(q).map(i=>i.id),[train.id]);
  const s=makeState('sales');s.filters.status='remove';assert.equal(filtered(s).length,1);
});
test('Division d’un lot : parts égales, pondérations et refus d’un lot déjà annoncé',()=>{
  assert.deepEqual(allocate(100,[1,1,1]),[34,33,33]);
  assert.deepEqual(allocate(2800,[1,2]),[933,1867]);
  const pieces=splitLot(lot,[{name:'Ville',ref:'100',weight:1},{name:'Montagne',ref:'101',weight:2}]);
  assert.equal(new Set(pieces.map(i=>i.id)).size,2);assert.equal(pieces[0].lotId,lot.id);
  assert.equal(validateAll(pieces,today).length,2);
  assert.throws(()=>splitLot({...lot,listed:['Vinted']},[]));
  assert.throws(()=>allocate(100,[1,0]));assert.throws(()=>allocate(100,[1]));
});
test('Répartition de 250 lots au centime, y compris les frais',()=>{
  for(let n=1;n<=250;n++){
    const parent={...lot,buy:n*217,incoming:n%23,extra:n%17};
    const weights=Array.from({length:2+n%6},(_,k)=>1+(k*7+n)%9);
    const pieces=splitLot(parent,weights.map((weight,k)=>({weight,name:'Set '+k,ref:''})));
    for(const field of ['buy','incoming','extra']){
      assert.equal(pieces.reduce((a,p)=>a+p[field],0),parent[field]);
      assert.ok(pieces.every(i=>i[field]>=0&&Number.isSafeInteger(i[field])));
    }
    assert.deepEqual(pieces.map(cost),allocate(cost(parent),weights));
  }
});
test('Sauvegardes JSON réversibles, démo et suivi personnel étanches',()=>{
  const exported=makeBackup(data,'demo');assert.deepEqual(readBackup(exported,'demo'),data);
  assert.throws(()=>readBackup(exported,'live'));assert.throws(()=>readBackup('pas du JSON','demo'));
  assert.throws(()=>readBackup(JSON.stringify({...JSON.parse(exported),version:999}),'demo'));
  assert.deepEqual(readBackup(makeBackup([],'live'),'live'),[]);
});
test('Import refusé si doublons, données incompatibles ou photos distantes',()=>{
  const bad=[{buy:100.5},{extra:-1},{photo:'https://example.invalid/test.jpg'},{art:'../x'},{listed:['Vinted','Vinted']},{listed:['site inconnu']},{name:''},{sale:{channel:'autre'}}];
  for(const patch of bad)assert.throws(()=>validateItem({...train,...patch},today));
  assert.throws(()=>validateAll([train,train],today));
});
test('Neutralisation du HTML et des formules CSV, conservation des guillemets',()=>{
  const unsafe={...train,name:'<script>test</script>',note:'=1+2;"test"',ref:'+33',place:'@x'};
  for(const html of [itemForm(unsafe,true),detail(unsafe),mainPage({...makeState('stock'),items:[unsafe]})]){
    assert.ok(!html.includes('<script>'));assert.match(html,/&lt;script&gt;/);
  }
  const out=csv([unsafe]);assert.ok(out.startsWith('\uFEFF'));assert.ok(out.includes("'=1+2;"));assert.ok(out.includes("'@x"));assert.ok(out.includes("'+"+'33'));assert.ok(out.includes('""test""'));
});
test('Les cinq écrans rendent l’état plein ou vide sans erreur',()=>{
  for(const tab of ['home','stock','collection','sales','report']){
    for(const items of [[],data]){
      const html=mainPage({...makeState(tab),items});assert.match(html,/<h1>/);assert.doesNotMatch(html,/undefined|NaN|Infinity/);
    }
  }
});
test('Le manifeste et les pictogrammes pointent sur des fichiers livrés',()=>{
  const manifest=JSON.parse(readFileSync(new URL('../dist/manifest.webmanifest',import.meta.url)));
  assert.equal(manifest.display,'standalone');assert.equal(manifest.start_url,'./');
  for(const {src} of manifest.icons)assert.ok(existsSync(new URL('../dist/'+src,import.meta.url)));
  for(const key in ART)assert.ok(existsSync(new URL('../dist/assets/'+key+'.webp',import.meta.url)));
});
