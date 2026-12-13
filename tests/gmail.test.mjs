import test from 'node:test';
import assert from 'node:assert/strict';
import {SCOPE,INTERVAL,query,readPage,createSession,requestAccess,validClientId} from '../dist/sync/gmail.mjs';
import {trustedGmail} from '../dist/sync/mail.mjs';

const clientId='111111111111-syntheticclientid.apps.googleusercontent.com';
const fake='test-token-not-a-credential';
const clock=Date.parse('2025-03-15T12:00:00Z');
const options={token:fake,allowed:['Vinted','Leboncoin'],after:Math.floor(clock/1000)-86400,signal:new AbortController().signal};
const headers=(domain,subject,auth='pass')=>[
  {name:'From',value:'Service <notification@'+domain+'>'},
  {name:'Subject',value:subject},
  {name:'Authentication-Results',value:'mx.google.com; spf=pass; dmarc='+auth+' (p=REJECT) header.from='+domain}
];
const success=data=>({ok:true,status:200,async json(){return data}});
const failure=(status,retry)=>({ok:false,status,headers:{get:()=>retry},async json(){throw new Error('No error details should be loaded')}});
function oauthMock(token={}){
  return {
    initTokenClient(opts){
      assert.equal(opts.client_id,clientId);assert.equal(opts.scope,SCOPE);assert.equal(opts.include_granted_scopes,false);
      assert.equal(opts.prompt,'select_account');assert.equal(Object.hasOwn(opts,'client_secret'),false);
      return {requestAccessToken(){
        opts.callback({access_token:fake,scope:SCOPE,expires_in:3600,...token});
      }};
    },
    revoke(token,done){assert.equal(token,fake);done({successful:true})}
  };
}
test('Filtre borné côté serveur et domaine authentifié strict côté navigateur',()=>{
  const text=query(['Vinted'],options.after);
  assert.match(text,/from:@vinted\.fr/);assert.doesNotMatch(text,/leboncoin/);
  assert.match(text,/subject:commande/);assert.match(text,/after:\d+/);
  assert.throws(()=>query([],options.after));assert.throws(()=>query(['*'],options.after));
  const ok=headers('vinted.fr','Tu as vendu !');
  assert.equal(trustedGmail(ok,['Vinted']),'Vinted');
  assert.equal(trustedGmail(ok,['Leboncoin']),'');
  assert.equal(trustedGmail(headers('vinted.fr','test','fail'),['Vinted']),'');
  assert.equal(trustedGmail(headers('not-vinted.fr','test'),['Vinted']),'');
  assert.equal(trustedGmail([...ok,ok[0]],['Vinted']),'');
  assert.equal(trustedGmail([...ok.slice(0,2),headers('leboncoin.fr','ok')[2]],['Vinted']),'');
  assert.equal(trustedGmail([{name:'Authentication-Results',value:'other.host; dmarc=pass header.from=vinted.fr'},...ok],['Vinted']),'');
});
test('Google Identity Services : seulement gmail.readonly, refus ou jeton expiré non acceptés',async()=>{
  assert.equal(validClientId(clientId),true);assert.equal(validClientId('https://not.google.example/'),false);
  assert.equal(validClientId('client_secret'),false);
  assert.deepEqual(await requestAccess(oauthMock(),clientId),{token:fake,lifetime:3595000});
  await assert.rejects(requestAccess(oauthMock({error:'access_denied'}),clientId));
  await assert.rejects(requestAccess(oauthMock({expires_in:0}),clientId));
  await assert.rejects(requestAccess(oauthMock({scope:'email'}),clientId));
  await assert.rejects(requestAccess({initTokenClient:({error_callback})=>({requestAccessToken:error_callback})},clientId));
});
test('Gmail avec deux expéditeurs : GET filtré, métadonnées avant contenu, aucun téléchargement de fichier',async()=>{
  const calls=[];
  const request=async(url,params)=>{
    calls.push(url.href);
    assert.equal(url.origin,'https://gmail.googleapis.com');assert.equal(params.method,'GET');assert.equal(params.cache,'no-store');
    assert.equal(params.headers.Authorization,'Bearer '+fake);assert.equal(params.credentials,'omit');
    assert.ok(!url.href.includes(fake));assert.ok(!url.pathname.includes('/attachments/'));
    if(url.pathname.endsWith('/messages')){
      assert.equal(url.searchParams.get('maxResults'),'25');
      assert.equal(url.searchParams.get('pageToken'),'cursor1');
      return success({messages:['v','l','spoof','old','too_big','known','offer','lost','v'].map(id=>({id})),nextPageToken:'cursor2'});
    }
    const id=url.pathname.split('/').at(-1);
    assert.notEqual(id,'known');
    if(id==='lost')return failure(404);
    if(url.searchParams.get('format')==='metadata'){
      assert.deepEqual(url.searchParams.getAll('metadataHeaders'),['From','Subject','Authentication-Results']);
      const h=id==='v'?headers('vinted.fr','Tu as vendu un article !'):
        headers('leboncoin.fr',id==='offer'?'Offre acceptée':'Votre achat est confirmé',id==='spoof'?'fail':'pass');
      return success({id,payload:{headers:h},internalDate:String(id==='old'?clock-864000000:clock),sizeEstimate:id==='too_big'?10000000:512});
    }
    assert.equal(url.searchParams.get('format'),'full');assert.ok(['v','l'].includes(id));
    const message=id==='v'?'Article : Train\nCommande n° VT-1500\nPrix de vente : 99,50 €':
      '<p>Article : Château</p><p>Transaction : LBC-1551</p><p>Prix de l’article : 38,50 €</p>';
    return success({payload:{mimeType:'multipart/mixed',parts:[
      {filename:'ne-pas-lire.html',mimeType:'text/html',body:{attachmentId:'secret',data:'ignored'}},
      {mimeType:id==='v'?'text/plain':'text/html',body:{data:Buffer.from(message).toString('base64url')}}
    ]}});
  };
  const page=await readPage({...options,request,cursor:'cursor1',seen:new Set(['known'])});
  assert.equal(page.cursor,'cursor2');assert.equal(page.ids.length,7);
  assert.equal(page.events.length,7);assert.equal(page.events.filter(Boolean).length,2);
  assert.equal(page.events[0].price,9950);assert.equal(page.events[1].price,3850);
  assert.equal(calls.length,10);
});
test('Aucune application partielle si le serveur échoue, réponse 429 respectée, erreur sans contenu',async()=>{
  await assert.rejects(readPage({...options,request:async()=>failure(429,'300')}),e=>e.status===429&&e.retry===300000&&!e.message.includes(fake));
  await assert.rejects(readPage({...options,request:async()=>success({messages:'bad'})}),/incomplète/);
  const a=new AbortController();a.abort();
  await assert.rejects(readPage({...options,signal:a.signal,request:()=>assert.fail()}),{name:'AbortError'});
});
function fixture(request,enabled=()=>true){
  let t=clock,id=0;
  const timers=new Map(),writes=[],log=[];
  const session=createSession({accept:(events,opts)=>writes.push({events,opts}),changed:v=>log.push(v),enabled,now:()=>t,request,
    schedule:(cb,ms)=>{timers.set(++id,{cb,ms});return id},unschedule:id=>timers.delete(id)});
  return {session,timers,writes,log,tick:ms=>{t+=ms},connect:(auth=oauthMock())=>session.connect(auth,clientId,['Vinted'],7)};
}
test('Session active : pagination, relève périodique, expiration réelle ; aucune trace du jeton',async()=>{
  const urls=[];
  const f=fixture(async url=>{urls.push(url);return success(urls.length===1?{nextPageToken:'two'}:{})});
  await f.connect();assert.equal(f.writes[0].opts.more,true);assert.equal(f.session.status().more,true);
  await f.session.poll();assert.equal(urls[1].searchParams.get('pageToken'),'two');
  assert.ok([...f.timers.values()].some(t=>t.ms===INTERVAL));
  f.tick(3600000);await f.session.poll();assert.equal(urls.length,2);
  assert.equal(f.session.status().phase,'off');assert.match(f.session.status().notice,/expirée/);
  assert.ok(!JSON.stringify(f.log).includes(fake));assert.equal(f.timers.size,0);
});
test('Relève suspendue si app masquée ; blocage temporaire 429, arrêt sur révocation 401',async()=>{
  let visible=false,calls=0;
  const f=fixture(async()=>++calls===1?failure(429,'120'):failure(401),()=>visible);
  await f.connect();assert.equal(calls,0);
  visible=true;await f.session.poll();assert.equal(f.session.status().phase,'error');
  await f.session.poll();assert.equal(calls,1);
  f.tick(120001);await f.session.poll();assert.equal(calls,2);assert.equal(f.session.status().phase,'off');
  assert.equal(f.writes.length,0);
});
test('Arrêt pendant une requête différée ou une fenêtre OAuth : aucun ajout tardif ni reprise',async()=>{
  let finish,grant;
  const f=fixture(()=>new Promise(resolve=>{finish=resolve}));
  const pending=f.connect();await new Promise(resolve=>setImmediate(resolve));
  f.session.stop();finish(success({}));await pending;
  assert.equal(f.session.status().phase,'off');assert.equal(f.writes.length,0);assert.equal(f.timers.size,0);
  const signing=f.connect({initTokenClient:opts=>({requestAccessToken:()=>{grant=opts.callback}})});
  f.session.stop();grant({scope:SCOPE,access_token:fake,expires_in:3600});await signing;
  assert.equal(f.session.status().phase,'off');assert.equal(f.writes.length,0);assert.equal(f.timers.size,0);
});
test('Révocation demandée au SDK, arrêt local et aucune demande automatique après la fin de session',async()=>{
  const f=fixture(async()=>success({}));await f.connect();f.session.revoke();
  await f.session.poll();assert.equal(f.writes.length,1);assert.equal(f.timers.size,0);
  assert.match(f.session.status().notice,/révoqué/);assert.equal(f.session.status().phase,'off');
});

test('Masquer la page interrompt la lecture en cours ; reprise sans doublon et sans renouvellement',async()=>{
  let end,signal,calls=0;
  const f=fixture((url,opts)=>{
    calls++;signal=opts.signal;
    if(calls===1)return new Promise(resolve=>{end=resolve});
    return success({});
  });
  const first=f.connect();await new Promise(resolve=>setImmediate(resolve));
  f.session.pause();
  assert.equal(signal.aborted,true);assert.equal(f.session.status().phase,'paused');
  end(success({}));await first;assert.equal(f.writes.length,0);
  f.session.resume();assert.equal(f.session.status().phase,'ready');
  assert.ok([...f.timers.values()].some(t=>t.ms===100));
  await f.session.poll();assert.equal(f.writes.length,1);assert.equal(calls,2);
  f.session.pause();f.tick(3600000);f.session.resume();
  assert.equal(f.session.status().phase,'off');assert.equal(calls,2);
});
