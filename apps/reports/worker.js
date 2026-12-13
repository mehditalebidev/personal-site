// Extract public fields only. Never return the private scoring notes or upstream markup.
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const clean = s => s.replaceAll('&amp;', '&').replaceAll('&#x27;',"'").replaceAll('&quot;','"').replace(/\s+/g,' ').trim()
function link(raw, travel) {
  try {
    const url = new URL(clean(raw))
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return
    const host = url.hostname
    if (travel) {
      if (!(host==='www.google.com' && url.pathname.startsWith('/travel/flights/') ||
            host==='www.ryanair.com' && url.pathname.includes('/trip/flights/'))) return
      const allowed = ['tfs','hl','gl','curr','adults','dateOut','dateIn','isReturn','originIata','destinationIata','tpAdults']
      for (const key of [...url.searchParams.keys()]) if (!allowed.includes(key)) url.searchParams.delete(key)
    } else {
      if (!['www.mydealz.de','www.dealdoktor.de','www.dealgott.de','www.mytopdeals.net'].includes(host)) return
      url.search=''
    }
    url.hash=''
    return url.href
  } catch { return }
}
async function report(travel) {
  const origin=travel?'https://munich-travel-deals.wasmer.app/':'https://munich-deals.wasmer.app/'
  const res=await fetch(origin,{redirect:'manual',signal:AbortSignal.timeout(10000)})
  if(!res.ok) throw Error('upstream '+res.status)
  const items=[]
  let date=''
  const selector=travel?'article.option':'article.deal'
  const parser=new HTMLRewriter()
    .on('.micro',{text(t){date+=t.text}})
    .on(selector,{element(){items.push({title:'',price:'',via:''})}})
    .on(selector+(travel?' .links a.primary':' h2 a'),{element(a){items.at(-1).href=link(a.getAttribute('href'),travel)}})
  for(const [field,css] of Object.entries({title:'h2',price:travel?'.o-total b':'.price b',via:'.o-via'})){
    parser.on(selector+' '+css,{text(t){items.at(-1)[field]+=t.text}})
  }
  await parser.transform(res).text()
  const rows=items.filter(i=>i.href && i.title.trim())
  if(!rows.length) throw Error('no rows '+items.length)
  if(!travel) rows.sort((a,b)=>a.title.localeCompare(b.title))
  const title=travel?'Getaways from Munich':'Germany & Munich deals'
  const cards=rows.map(i=>`<article><div><h2><a href="${escape(i.href)}">${escape(clean(i.title))} ↗</a></h2>
    <small>${escape(travel?clean(i.via):new URL(i.href).hostname.slice(4))}</small></div>
    <strong>${escape(clean(i.price))}</strong></article>`).join('')
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} — Mehdi Talebi</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#fff8ee;color:#302340;font:1rem/1.5 system-ui,sans-serif}
main,nav{max-width:60rem;margin:auto;padding:1.2rem 5%}header{background:#302340;color:#ffedc1}a{color:inherit;text-underline-offset:.2em}
h1{font: bold clamp(2.2rem,6vw,4rem)/1.07 Georgia,serif;letter-spacing:-.04em;margin:.4em 0}
article,nav{display:flex;align-items:center;justify-content:space-between;gap:1rem}
article{padding:1.2rem 0;border-top:1px solid #d3c8c8;overflow-wrap:anywhere}
h2{font-size:1.1rem;margin:0 0 .4rem}strong{color:#a73518;flex-shrink:0;max-width:30%}
small{font-size:.92rem}p{margin:1rem 0 2rem}a:focus-visible{outline:3px solid currentColor;outline-offset:3px}
</style><header><nav><a href="https://mehditalebi.dev/projects/">← Projects</a><a href="https://${travel?'deals':'travel'}.mehditalebi.dev/">${travel?'Shopping':'Travel'} deals →</a></nav></header>
<main><p>${escape(date.match(/\d{1,2} [A-Za-z]+ \d{4}/)?.[0]||'Daily report')}</p><h1>${title}</h1>
<p>${travel?'Round trips for two from Munich and Memmingen.':'Browse '+rows.length+' offers by title.'} Prices and availability can change. Check the listing before booking or buying.</p>${cards}</main></html>`
}
export default {
  async fetch(request,env,ctx){
    const url=new URL(request.url)
    if(url.pathname!=='/') return new Response('Not found',{status:404})
    if(!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405})
    const key=url.origin+'/'
    const cache=caches.default
    const cached=await cache.match(key)
    if(cached) return cached
    try {
      const html=await report(url.hostname==='travel.mehditalebi.dev')
      const response=new Response(html,{headers:{
        'Content-Type':'text/html; charset=utf-8','Cache-Control':'public,max-age=600',
        'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
        'Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex'
      }})
      ctx.waitUntil(cache.put(key,response.clone()))
      return response
    } catch (error) {console.error(error.message);return new Response('The latest report is temporarily unavailable.',{status:503})}
  }
}
