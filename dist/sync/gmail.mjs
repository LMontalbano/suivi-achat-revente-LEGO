/** Gmail REST / Google Identity Services token model.
 * No relay, cookies, client secret, refresh token or stored mailbox identity.
 * Only the public OAuth client ID can be remembered on this device. */
import {DOMAINS,trustedGmail,readGmail} from './mail.mjs';
import {excludedSubject,parseNotification,platforms} from './parser.mjs';

export const SCOPE='https://www.googleapis.com/auth/gmail.readonly';
export const INTERVAL=10*60*1000;
const API='https://gmail.googleapis.com/gmail/v1/users/me/messages';
const CONFIG_KEY='briqeo-gmail-web-client';
const MAX_PAGE=25;
export const validClientId=id=>typeof id==='string'&&/^\d{5,24}(?:-[a-z0-9]{10,100})?\.apps\.googleusercontent\.com$/.test(id);
export function savedClientId(){
  try{const id=localStorage.getItem(CONFIG_KEY);return validClientId(id)?id:''}catch{return ''}
}
export function configure(id){
  if(id&&!validClientId(id))throw new Error('Utilise uniquement l’ID client Web public qui se termine par .apps.googleusercontent.com.');
  if(id)localStorage.setItem(CONFIG_KEY,id);else localStorage.removeItem(CONFIG_KEY);
}
export function loadIdentity(){
  if(globalThis.google?.accounts?.oauth2)return Promise.resolve(globalThis.google.accounts.oauth2);
  if(!globalThis.isSecureContext||window.self!==window.top)
    return Promise.reject(new Error('Ouvre Briqéo dans un onglet sécurisé de ton navigateur, hors d’une fenêtre intégrée.'));
  return new Promise((resolve,reject)=>{
    const js=document.createElement('script');
    const fail=()=>{
      clearTimeout(timer);js.remove();
      reject(new Error('Google ne peut pas se charger ici. Vérifie le réseau ou l’hébergement ; l’import local reste disponible.'));
    };
    const timer=setTimeout(fail,15000);
    js.async=true;js.src='https://accounts.google.com/gsi/client';js.referrerPolicy='origin';
    js.onerror=fail;
    js.onload=()=>{
      if(!globalThis.google?.accounts?.oauth2){fail();return}
      clearTimeout(timer);resolve(globalThis.google.accounts.oauth2);
    };
    document.head.append(js);
  });
}
function authError(){
  return new Error('Autorisation Gmail non accordée. Vérifie le client Web, son origine et le compte autorisé.');
}
export function requestAccess(oauth,clientId){
  if(!validClientId(clientId))throw new Error('Configure un ID client Web valide.');
  return new Promise((resolve,reject)=>{
    const client=oauth.initTokenClient({
      client_id:clientId,scope:SCOPE,include_granted_scopes:false,prompt:'select_account',
      callback:response=>{
        const duration=Number(response?.expires_in);
        if(response?.error||!response?.access_token||!Number.isFinite(duration)||duration<=5||
          !String(response.scope||'').split(/\s+/).includes(SCOPE)){reject(authError());return}
        resolve({token:response.access_token,lifetime:(duration-5)*1000});
      },
      error_callback:()=>reject(new Error('Fenêtre Google fermée ou bloquée. Autorise les fenêtres de connexion pour ce site.'))
    });
    client.requestAccessToken();
  });
}
export function query(allowed,after){
  if(!Array.isArray(allowed)||!allowed.length||allowed.some(v=>!platforms.includes(v))||!Number.isSafeInteger(after)||after<=0)
    throw new Error('Filtre de collecte invalide.');
  const senders=allowed.flatMap(k=>DOMAINS[k]).map(d=>'from:@'+d);
  const words=['achat','acheté','acheteur','commande','reçu','vendu','vente','paiement','versement','argent','transaction','envoi','bordereau','colis','expédié','remboursement','remboursé','annulation','annulé','livraison','porte-monnaie','fonds'];
  return ['{'+senders.join(' ')+'}','{'+words.map(word=>'subject:'+word).join(' ')+'}',
    'after:'+after,'-in:sent','-in:drafts','-category:promotions','-subject:offre','-subject:message'].join(' ');
}
class GmailError extends Error{
  constructor(message,status=0,retry=0){super(message);this.status=status;this.retry=retry}
}
function apiError(response){
  const status=response.status,header=response.headers?.get('Retry-After');
  const retry=header?(/^\d+$/.test(header)?Number(header)*1000:Math.max(0,Date.parse(header)-Date.now())):0;
  const text=status===401?'Autorisation expirée ou retirée. Autorise de nouveau la lecture.':
    status===403?'Google a refusé la lecture. Vérifie Gmail API, le compte autorisé et les quotas.':
    status===429?'Limite de lecture Gmail atteinte. La relève est suspendue temporairement.':
    status===400?'Requête Gmail refusée. Vérifie la configuration, puis reconnecte-toi.':
    'Gmail indisponible. Le dernier relevé enregistré est conservé.';
  return new GmailError(text,status,retry||0);
}
function partFields(depth){
  const fields='mimeType,filename,body(size,data,attachmentId)';
  return depth?fields+',parts('+partFields(depth-1)+')':fields;
}
export async function readPage({token,allowed,after,cursor='',signal,seen=new Set(),request=fetch}){
  async function get(id,params){
    signal.throwIfAborted();
    const url=new URL(API+(id?'/'+encodeURIComponent(id):''));
    for(const [name,value] of params)url.searchParams.append(name,value);
    const res=await request(url,{method:'GET',headers:{Authorization:'Bearer '+token},
      credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal});
    signal.throwIfAborted();
    if(!res.ok)throw apiError(res);
    return res.json();
  }
  const params=[['q',query(allowed,after)],['maxResults',String(MAX_PAGE)],['includeSpamTrash','false'],
    ['fields','messages(id),nextPageToken']];
  if(cursor)params.push(['pageToken',cursor]);
  const list=await get('',params);
  if(!list||typeof list!=='object'||(list.messages!==undefined&&!Array.isArray(list.messages))||
    (list.nextPageToken!==undefined&&typeof list.nextPageToken!=='string'))throw new GmailError('Réponse Gmail incomplète.');
  const events=[],ids=[];
  for(const {id} of (list.messages||[]).slice(0,MAX_PAGE)){
    if(typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(id)||seen.has(id)||ids.includes(id))continue;
    ids.push(id);
    try{
      const meta=await get(id,[['format','metadata'],['fields','id,internalDate,sizeEstimate,payload(headers)'],
        ...['From','Subject','Authentication-Results'].map(h=>['metadataHeaders',h])]);
      const headers=meta?.payload?.headers||[],platform=trustedGmail(headers,allowed);
      const subject=headers.find(h=>h.name.toLowerCase()==='subject')?.value;
      if(!platform||!subject||excludedSubject(subject)||meta.sizeEstimate>4*1024*1024||
        !Number.isFinite(Number(meta.internalDate))||Number(meta.internalDate)<after*1000){events.push(null);continue}
      const content=await get(id,[['format','full'],['fields','payload('+partFields(4)+')']]);
      try{events.push(parseNotification(readGmail(content,meta,platform)))}catch{events.push(null)}
    }catch(error){
      if(error.status!==404)throw error;
      events.push(null); // Removed after listing; no body to process.
    }
  }
  signal.throwIfAborted();
  return {events,ids,cursor:list.nextPageToken||''};
}
/** No automatic OAuth renewal. Poll only while visible in the live workspace.
 * Session and cursor stay private. Check the generation after each async boundary. */
export function createSession({accept,enabled,changed,request=fetch,now=Date.now,
  schedule=setTimeout,unschedule=clearTimeout}){
  let active=null,attempt=0,timer,expiry,backoff=0,nextAt=0;
  let ui={phase:'off',notice:'',until:0,more:false,allowed:[],retryAt:0};
  const emit=patch=>{ui={...ui,...patch};changed({...ui})};
  function stop(notice='Relève arrêtée sur cet appareil.'){
    attempt++;unschedule(timer);unschedule(expiry);active?.abort?.abort();
    active=null;backoff=0;nextAt=0;emit({phase:'off',notice,until:0,more:false,allowed:[],retryAt:0});
  }
  function expired(){stop('Session expirée. Autorise de nouveau Gmail pour reprendre la relève.')}
  function plan(ms){
    unschedule(timer);
    nextAt=now()+ms;timer=schedule(()=>{void poll()},ms);
  }
  async function poll(){
    const a=active;
    if(!a||a.abort)return;
    if(now()>=a.until){expired();return}
    if(!enabled()){plan(30000);return}
    if(now()<ui.retryAt){plan(ui.retryAt-now());return}
    unschedule(timer);
    const controller=new AbortController();a.abort=controller;
    const timeout=schedule(()=>controller.abort(),90000);
    emit({phase:'reading',notice:'Lecture des notifications…',retryAt:0});
    const started=now();
    try{
      const page=await readPage({...a,signal:controller.signal,request});
      if(active!==a)return;
      if(!enabled()){emit({phase:'ready',notice:'Collecte différée.'});plan(30000);return}
      if(now()>=a.until){expired();return}
      await accept(page.events,{space:'live',source:'gmail',more:!!page.cursor},controller.signal);
      if(active!==a)return;
      for(const id of page.ids)a.seen.add(id);
      a.cursor=page.cursor;
      if(!a.cursor){
        // Keep five minutes of overlap for delivery lag. IDs are memory-only.
        a.after=Math.max(a.after,Math.floor(a.firstPage/1000)-300);a.firstPage=started;
      }
      backoff=0;
      emit({phase:'ready',more:!!a.cursor,notice:a.cursor?'D’autres messages restent à relever.':'Relève terminée.'});
      plan(a.cursor?60000:INTERVAL);
    }catch(err){
      if(active!==a)return;
      if(err.status===401){expired();return}
      if(err.status===400||err.status===403){stop(err.message);return}
      const delay=Math.max(err.retry||0,Math.min(INTERVAL,60000*2**backoff++));
      const notice=err instanceof GmailError?err.message:err?.local?'Enregistrement impossible. Recharge la page et vérifie l’espace libre.':'Relève interrompue. Vérifie ta connexion ; aucun résultat partiel n’a été ajouté.';
      emit({phase:'error',notice,retryAt:now()+delay});plan(delay);
    }finally{
      unschedule(timeout);
      if(active===a)a.abort=null;
    }
  }
  async function connect(oauth,clientId,allowed,days){
    if(active||ui.phase==='authorizing')return;
    if(![7,30,90].includes(days)||!allowed.length||allowed.some(k=>!platforms.includes(k)))
      throw new Error('Choisis une plateforme et une période.');
    const generation=++attempt;
    emit({phase:'authorizing',notice:'Confirme dans la fenêtre Google.'});
    try{
      const {token,lifetime}=await requestAccess(oauth,clientId);
      if(generation!==attempt)return;
      const start=now(),until=start+lifetime;
      active={oauth,token,allowed,until,firstPage:start,after:Math.floor(start/1000)-days*86400,cursor:'',seen:new Set()};
      expiry=schedule(expired,lifetime);
      emit({phase:'ready',notice:'Accès temporaire accordé.',until,allowed});
      await poll();
    }catch(err){
      if(generation===attempt)stop(err.message?.startsWith('Fenêtre Google')?err.message:authError().message);
    }
  }
  function pause(){
    if(!active)return;
    const previous=active;
    active={...previous,abort:null};
    unschedule(timer);previous.abort?.abort();
    emit({phase:'paused',notice:'Relève suspendue pendant que la page est masquée.'});
  }
  function resume(){
    if(!active||active.abort||ui.phase!=='paused')return;
    if(now()>=active.until){expired();return}
    emit({phase:'ready',notice:'Relève autorisée sur cet appareil.'});
    plan(Math.max(100,ui.retryAt-now(),nextAt-now()));
  }
  function revoke(){
    const a=active;
    stop('Relève arrêtée. Révocation demandée à Google.');
    const generation=attempt;
    const done=ok=>{if(generation===attempt)emit({notice:ok?'Accès révoqué par Google.':'Révocation non confirmée. Vérifie les accès dans ton compte Google.'})};
    if(!a||now()>=a.until){done(false);return}
    const wait=schedule(()=>done(false),12000);
    try{a.oauth.revoke(a.token,r=>{unschedule(wait);done(r?.successful===true)})}
    catch{unschedule(wait);done(false)}
  }
  return {connect,poll,pause,resume,stop,revoke,status:()=>({...ui})};
}
