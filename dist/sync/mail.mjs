/** Bounded email reader. No DOM, external images, nested messages or attachments. */
import {localDate} from '../ledger.mjs';

export const MAX_FILE=2*1024*1024;
const MAX_TEXT=128*1024;
export const DOMAINS={
  Vinted:['vinted.fr'],
  Leboncoin:['leboncoin.fr','messagerie.leboncoin.fr']
};
export function platformFrom(address){
  if(typeof address!=='string'||address.length>512)return '';
  const token=address.trim().match(/^(?:[^<>,@]*<([^<>]+)>|([^<> ,]+))$/);
  const domain=(token?.[1]||token?.[2]||'').toLowerCase().match(/^[a-z0-9._%+-]+@([a-z0-9.-]+)$/)?.[1];
  return Object.keys(DOMAINS).find(k=>DOMAINS[k].includes(domain))||'';
}
function get(headers,key){
  const values=headers.filter(h=>h.name.toLowerCase()===key);
  return values.length===1 ? values[0].value.trim() : '';
}
export function trustedGmail(headers,allowed){
  if(!Array.isArray(headers))return '';
  const platform=platformFrom(get(headers,'from'));
  if(!platform||!allowed.includes(platform))return '';
  // Only the first Authentication-Results added by the receiving Gmail MX.
  const result=headers.find(h=>h.name.toLowerCase()==='authentication-results')?.value||'';
  if(!/^\s*mx\.google\.com\s*;/i.test(result))return '';
  const actual=get(headers,'from').toLowerCase().split('@').at(-1).replace(/>$/,'');
  const aligned=result.split(';').some(part=>{
    if(!/^\s*dmarc=pass\b/i.test(part))return false;
    return actual===part.match(/\bheader\.from=([a-z.-]+)(?=\s|$)/i)?.[1]?.toLowerCase();
  });
  return aligned ? platform : '';
}
const bytes=s=>Uint8Array.from(s,c=>c.charCodeAt(0));
const b64=data=>bytes(atob(data.replace(/[\r\n \t]/g,'').replace(/-/g,'+').replace(/_/g,'/')));
function decode(data,charset='utf-8'){
  if(!/^(?:utf-?8|iso-8859-(?:1|15)|windows-1252|us-ascii)$/i.test(charset))return '';
  return new TextDecoder(charset).decode(data);
}
function unquote(s){
  return s.replace(/=\r?\n/g,'').replace(/=([0-9A-F]{2})/gi,(_,hex)=>String.fromCharCode(parseInt(hex,16)));
}
function headerText(value){
  return value.replace(/\?=\s+=\?/g,'?==?').replace(/=\?([^?]{1,20})\?([bq])\?([^?]{1,2048})\?=/gi,
    (_,charset,enc,data)=>decode(enc.toLowerCase()==='b'?b64(data):bytes(unquote(data.replace(/_/g,' '))),charset));
}
const entities={amp:'&',lt:'<',gt:'>',nbsp:' ',euro:'€',quot:'"',apos:"'",rsquo:'’',lsquo:'‘',
  eacute:'é',egrave:'è',ecirc:'ê',agrave:'à',ccedil:'ç',ugrave:'ù',ocirc:'ô',icirc:'î',laquo:'«',raquo:'»',deg:'°',ordm:'º',thinsp:' '};
export function htmlToText(html){
  // Never instantiate DOMParser: even a detached document can initiate network requests.
  const body=html.slice(0,MAX_TEXT)
    .replace(/<(?:script|style|head|blockquote)\b[^>]{0,1024}>[\s\S]*?<\/(?:script|style|head|blockquote)\s*>/gi,' ')
    .replace(/<\/?(?:br|div|p|tr|li|h\d|table)\b[^>]{0,2048}>/gi,'\n')
    .replace(/<[^>]{1,4096}>/g,' ')
    .replace(/&(#(?:x[0-9a-f]{1,6}|\d{1,7})|[a-z]{2,9});/gi,(_,tag)=>{
      if(tag[0]!=='#')return entities[tag.toLowerCase()]??' ';
      const code=tag[1].toLowerCase()==='x'?parseInt(tag.slice(2),16):Number(tag.slice(1));
      return Number.isInteger(code)&&code>0&&code<=0x10ffff?String.fromCodePoint(code):' ';
    });
  return body.replace(/[^\S\n]+/g,' ').replace(/ *\n+ */g,'\n').trim();
}
function parseHeaders(text){
  const split=text.match(/\r?\n\r?\n/);
  if(!split||split.index>32768)return null;
  const headers=text.slice(0,split.index).replace(/\r?\n[ \t]+/g,' ').split(/\r?\n/).map(line=>{
    const i=line.indexOf(':');return {name:line.slice(0,i),value:line.slice(i+1)};
  });
  return {headers,body:text.slice(split.index+split[0].length)};
}
const charset=content=>content.match(/\bcharset\s*=\s*"?([a-z0-9-]{1,25})/i)?.[1];
const containers=['multipart/alternative','multipart/mixed','multipart/related'];
function readPart(part,depth,acc){
  if(!part||depth>5||++acc.count>40)return;
  const {headers,body}=part;
  const content=get(headers,'content-type')||'text/plain';
  if(/attachment|filename\s*=/i.test(get(headers,'content-disposition'))||/;\s*name\s*=/i.test(content))return;
  const mime=content.split(';')[0].trim().toLowerCase();
  if(containers.includes(mime)){
    const marker=content.match(/\bboundary\s*=\s*"?([^";\r\n]{1,96})/i)?.[1]?.trim();
    if(marker)for(const child of body.split('--'+marker,42).slice(1)){
      if(child.startsWith('--'))break;
      readPart(parseHeaders(child.replace(/^\r?\n/,'')),depth+1,acc);
    }
    return;
  }
  if(mime!=='text/html'&&mime!=='text/plain')return;
  const enc=get(headers,'content-transfer-encoding').toLowerCase();
  if(body.length>MAX_TEXT*3)return;
  const value=decode(enc==='base64'?b64(body):bytes(enc==='quoted-printable'?unquote(body):body),charset(content));
  if(mime==='text/html')acc.html ||= htmlToText(value); else acc.plain ||= value.slice(0,MAX_TEXT);
}
function notificationDate(time){
  const d=new Date(time);
  return Number.isFinite(d.getTime()) ? localDate(d) : '';
}
export function readEml(data){
  if(!(data instanceof Uint8Array)||data.length>MAX_FILE)return null;
  try{
    // Keep transfer bytes intact until each part's charset is known.
    let binary='';
    for(let i=0;i<data.length;i+=16384)binary+=String.fromCharCode(...data.subarray(i,i+16384));
    const message=parseHeaders(binary);
    if(!message)return null;
    const platform=platformFrom(get(message.headers,'from'));
    if(!platform)return null;
    const acc={count:0};
    readPart(message,0,acc);
    const subject=headerText(decode(bytes(get(message.headers,'subject')))).slice(0,512);
    return {platform,subject,body:acc.plain||acc.html||'',date:notificationDate(get(message.headers,'date'))};
  }catch{return null}
}
export function readGmail(body,meta,platform){
  let plain='',html='',count=0;
  function collect(part,depth=0){
    if(depth>5||!part||++count>40||part.filename||part.body?.attachmentId)return;
    const mime=part.mimeType?.toLowerCase();
    if(containers.includes(mime)){
      for(const child of part.parts||[])collect(child,depth+1);
    }else if(['text/plain','text/html'].includes(mime)&&part.body?.data&&part.body.data.length<MAX_TEXT*2){
      const text=decode(b64(part.body.data),charset(get(part.headers||[],'content-type')));
      if(mime==='text/html')html ||= htmlToText(text); else plain ||= text.slice(0,MAX_TEXT);
    }
  }
  collect(body.payload);
  return {platform,subject:headerText(get(meta.payload.headers,'subject')).slice(0,512),body:plain||html,
    date:notificationDate(Number(meta.internalDate))};
}
