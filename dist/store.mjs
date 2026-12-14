import {validateAll, MAX_BACKUP} from './ledger.mjs';
import {sample} from './seed.mjs';
import {emptyInbox,validateInbox} from './sync/inbox.mjs';
let db;
function openDatabase(){
  if(db)return Promise.resolve(db);
  return new Promise((resolve,reject)=>{
    // A v1 tab must reload before it can write again: it cannot retain collection fields.
    const req=indexedDB.open('briqeo-local',2);
    req.onupgradeneeded=()=>{
      if(!req.result.objectStoreNames.contains('spaces'))req.result.createObjectStore('spaces');
    };
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{db=req.result;db.onversionchange=()=>{db.close();db=undefined};resolve(db)};
  });
}
export async function readSpace(space){
  const database=await openDatabase();
  return new Promise((resolve,reject)=>{
    const tx=database.transaction('spaces','readwrite'), store=tx.objectStore('spaces');
    const req=store.get(space);
    let next;
    req.onsuccess=()=>{
      next=req.result;
      if(!next){next={revision:1,items:space==='demo'?sample():[],inbox:emptyInbox()};store.add(next,space)}
      // Normalize v1/v2 lazily. Do not insert sample data or overwrite an existing space.
      next.inbox??=emptyInbox();
      next.items=next.items.map(i=>({...i,purpose:i.purpose??'resale',purposeHistory:i.purposeHistory??[]}));
    };
    tx.onabort=()=>reject(tx.error);
    tx.oncomplete=()=>resolve(next);
  });
}
export async function saveSpace(space,revision,items,inbox,signal){
  signal?.throwIfAborted();
  const valid=validateAll(items),journal=validateInbox(inbox,space);
  if(new Blob([JSON.stringify({items:valid,inbox:journal},null,2)]).size>MAX_BACKUP-8192)throw new Error('Cet espace atteint la limite de sauvegarde. Réduis le nombre de photos avant d’ajouter des données.');
  const database=await openDatabase();
  return new Promise((resolve,reject)=>{
    const tx=database.transaction('spaces','readwrite'),store=tx.objectStore('spaces');
    let conflict=false;
    const req=store.get(space);
    const next={revision:revision+1,items:valid,inbox:journal};
    const stop=()=>{try{tx.abort()}catch{/* Already committed. */}};
    if(signal?.aborted)stop();else signal?.addEventListener('abort',stop,{once:true});
    const clear=()=>signal?.removeEventListener('abort',stop);
    req.onsuccess=()=>{
      if(req.result?.revision!==revision){conflict=true;tx.abort();return}
      store.put(next,space);
    };
    tx.onabort=()=>{clear();reject(new Error(conflict?'Les données ont changé dans un autre onglet. Recharge la page avant de continuer.':'Enregistrement impossible. Vérifie l’espace libre et les autorisations du navigateur.'))};
    tx.oncomplete=()=>{clear();resolve(next)};
  });
}
export function lastSpace(){
  try{return localStorage.getItem('briqeo-espace')==='live'?'live':'demo'}catch{return 'demo'}
}
export function rememberSpace(space){
  try{localStorage.setItem('briqeo-espace',space)}catch{/* IndexedDB still holds both sets of records. */}
}
export async function compressPhoto(file){
  if(!file?.type?.startsWith('image/') || file.type.includes('svg') || file.size>24*1024*1024)throw new Error('Choisis une photo JPEG, PNG ou WebP de moins de 24 Mo.');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();
    if(!img.naturalWidth||!img.naturalHeight)throw new Error();
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
    for(const max of [1000,800,600,400]){
      const f=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
      canvas.width=Math.max(1,Math.round(img.naturalWidth*f));canvas.height=Math.max(1,Math.round(img.naturalHeight*f));
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const data=canvas.toDataURL('image/jpeg',.81);if(data.length<350000)return data;
    }
    throw new Error();
  }catch{throw new Error('Photo illisible. Essaie une photo JPEG, PNG ou WebP plus petite.')}
  finally{URL.revokeObjectURL(url)}
}
