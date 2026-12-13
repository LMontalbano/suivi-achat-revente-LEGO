/** Extract the public listing number locally. Never resolve a short link,
 * send a request to a marketplace, or retain query parameters. */
export function listingNumber(platform,input){
  const value=String(input??'').trim();
  if(!['Vinted','Leboncoin'].includes(platform)||value.length>2048)return '';
  if(/^\d{4,24}$/.test(value))return value;
  let url;
  try{url=new URL(value)}catch{return ''}
  if(url.protocol!=='https:'||url.port||url.username||url.password)return '';
  const domain=url.hostname.replace(/^www\./,'');
  if(platform==='Vinted'&&domain==='vinted.fr')
    return url.pathname.match(/^\/items\/(\d{4,24})(?:-[^/]*)?\/?$/)?.[1]||'';
  if(platform==='Leboncoin'&&domain==='leboncoin.fr')
    return url.pathname.match(/^\/ad\/[a-z0-9_-]+\/(\d{4,24})\/?$/i)?.[1]||'';
  return '';
}
