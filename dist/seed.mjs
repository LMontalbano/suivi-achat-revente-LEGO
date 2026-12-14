import {addDays, localDate, validateAll} from './ledger.mjs';
/** Illustrative transactions only: no marketplace accounts or price feeds. */
export function sample(today=localDate()){
  const rows=[
    ['Train de marchandises','60336','train',28,6500,495,250,10400,['Vinted','Leboncoin'],'Occasion complète','Bac B2'],
    ['Le château médiéval','31120','castle',4,4950,350,0,7990,[],'À vérifier','Étagère 3'],
    ['Camion de glaces','60253','van',9,1200,110,60,2200,['Leboncoin'],'Occasion complète','Bac A1',null,true],
    ['L’arbre bonsaï','10281','tree',19,2400,295,0,4300,['Vinted'],'Neuf scellé','Étagère 2'],
    ['Vrac Classic • 2,5 kg','','lot',6,2800,0,0,4900,[],'À vérifier','Bac C',null,false,'Lot'],
    ['Le phare motorisé','21335','tower',40,13900,590,0,21900,['Vinted','Leboncoin'],'Occasion complète','Étagère 4'],
    ['Le vaisseau spatial','60430','rocket',8,650,129,0,1350,['Vinted'],'Neuf ouvert','Bac B1'],
    ['Lot de roues et pneus','','lot',23,950,99,120,1900,['Leboncoin'],'Occasion complète','Tiroir 3',null,false,'Pièces'],
    ['Maison de campagne','31139','house',11,3000,350,100,5700,['Vinted'],'Occasion complète','Étagère 1'],
    ['La voiture de sport','60285','car',18,750,149,0,1690,['Vinted','Leboncoin'],'Occasion complète','Bac A2',[0,1650,0,35,'Vinted','ship',['Leboncoin']]],
    ['L’orchidée','10311','flowers',15,1850,260,0,4190,['Leboncoin'],'Neuf scellé','',[2,4000,0,0,'Leboncoin','paid']],
    ['Appareil photo rétro','31147','camera',21,950,180,0,2290,['Vinted'],'Neuf ouvert','',[4,2200,0,40,'Vinted','transit']],
    ['Le bateau de sauvetage','60373','boat',33,850,100,0,1700,['Leboncoin'],'Occasion complète','',[6,1690,0,0,'Leboncoin','paid']],
    ['La librairie','10270','house',53,9300,490,300,16900,['Vinted'],'Occasion complète','',[8,16500,150,90,'Vinted','paid']],
    ['Briques pastel • 600 g','','lot',25,1350,140,0,1800,['Vinted'],'Incomplet','',[10,1350,0,45,'Vinted','paid'],false,'Lot'],
    ['Le château des chevaliers','10305','castle',43,22100,0,600,32500,['Leboncoin'],'Occasion complète','',[13,31500,0,0,'Leboncoin','paid']],
    ['La voiture de course','60322','racer',35,499,100,0,1390,['Vinted'],'Neuf scellé','',[17,1290,0,32,'Vinted','paid']],
    ['Le camping-car','60283','van',48,700,110,30,1690,['Vinted'],'Occasion complète','',[21,1590,0,50,'Vinted','paid']],
    ['Le bouquet de fleurs','10280','flowers',35,2190,280,0,4300,['Leboncoin'],'Neuf scellé','',[26,4200,0,0,'Leboncoin','paid']],
    ['La navette spatiale','31134','rocket',72,400,80,40,1200,['Vinted'],'Occasion complète','',[35,1090,0,40,'Vinted','paid']],
    ['Train express','60337','train',98,7400,470,0,11900,['Leboncoin'],'Neuf ouvert','',[49,11500,0,0,'Leboncoin','paid']],
    ['Camionnette de livraison','','van',103,450,0,150,1300,['Vinted'],'Occasion complète','',[66,1250,0,0,'Vinted','paid']],
    ['Les tournesols','40524','flowers',2,990,190,0,null,[],'Neuf ouvert','Bureau'],
    ['La navette spatiale','31134','rocket',8,650,129,0,null,[],'Neuf ouvert','Vitrine'],
    ['L’arbre bonsaï','10281','tree',44,2300,249,0,null,[],'Occasion complète','Bibliothèque']
  ];
  return validateAll(rows.map(([name,ref,art,days,buy,incoming,extra,target,listed,condition,place,sold,reserved=false,type='Set'],k)=>({
    id:'sample-'+k,name,ref,art,type,buy,incoming,extra,target,listed,condition,place,reserved,
    bought:addDays(today,-days),source:['Leboncoin','Vinted','Brocante','Vinted','Brocante'][k%5],
    purpose:k>=22?'collection':'resale',
    purposeHistory:k===23?[{from:'resale',to:'collection',on:addDays(today,-8),target:null}]:[],
    note:k===0?'Boîte et notice incluses. Fonctionnement du moteur vérifié.':k===4?'À trier par thème avant de séparer les fiches.':'',
    lotName:k===6||k===23?'Duo spatial':'',lotId:k===6||k===23?'sample-duo':'',photo:'',sale:sold?{date:addDays(today,-sold[0]),price:sold[1],fees:sold[2],shipping:sold[3],channel:sold[4],stage:sold[5],remove:sold[6]||[]}:null
  })),today);
}

/** An existing demo is never reset on upgrade. Offer only missing examples,
 * without relabeling an older item as part of a lot or touching its data. */
export function extraExamples(items,today=localDate()){
  const ids=new Set(items.map(i=>i.id));
  const hasPartner=items.some(i=>i.id==='sample-6'&&i.lotId==='sample-duo');
  return sample(today).filter(i=>i.purpose==='collection'&&!ids.has(i.id)).map(i=>
    i.lotId&&!hasPartner?{...i,lotId:'',lotName:'',purposeHistory:[]}:i);
}
