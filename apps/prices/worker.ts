import { usdPrice } from './cryptopulse-bot'
import { fetchRates } from './rial-price-bot'

const escape = (s:string) => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
export default {
  async fetch(req: Request, env: unknown, ctx: ExecutionContext) {
    const url = new URL(req.url)
    if(url.pathname !== '/') return new Response('Not found',{status:404})
    if(!['GET','HEAD'].includes(req.method)) return new Response(null,{status:405})
    const crypto = url.hostname==='crypto.mehditalebi.dev'
    const ticker = crypto ? (url.searchParams.get('ticker')??'BTC').trim().toUpperCase() : 'IRR'
    const valid = /^[A-Z0-9]{1,10}$/.test(ticker)
    const key = url.origin+'/?ticker='+encodeURIComponent(ticker)
    const cache = caches.default
    if(valid){
      const hit = await cache.match(key)
      if(hit) return hit
    }
    const title = crypto?'CryptoPulse':'Rial Price'
    const repo = crypto?'cryptopulse-bot':'rial-price-bot'
    let result='',at=Date.now(),success=false
    try {
      if(!valid) throw Error()
      if(crypto){
        const quote=await usdPrice(ticker)
        if(quote.includes('NaN'))throw Error()
        result='<h2>'+escape(quote)+'</h2>'
      } else {
        const rates=await fetchRates()
        at=rates.at
        result='<table><tr><th>Currency</th><th>Sell · IRR</th><th>Buy · IRR</th></tr>'
        for(const code of ['usd','eur'] as const){
          const {sell,buy}=rates[code]
          if(![sell,buy].every(v=>Number.isSafeInteger(v)&&v>0))throw Error()
          result+='<tr><th>1 '+code.toUpperCase()+'</th><td>'+sell.toLocaleString('en-US')+'</td><td>'+buy.toLocaleString('en-US')+'</td></tr>'
        }
        result+='</table>'
      }
      success=true
    } catch { result=crypto?'<p>Couldn’t load that quote. Check the ticker or try again later.</p>':'<p>The rate feed is unavailable. Try again shortly.</p>' }
    const form=crypto?`<form><label for="ticker">Ticker symbol</label><div><input id="ticker" name="ticker" required maxlength="10" pattern="[A-Za-z0-9]+" value="${valid?ticker:''}"><button>Look up</button></div></form><p><a href="?ticker=BTC">BTC</a> · <a href="?ticker=ETH">ETH</a> · <a href="?ticker=SOL">SOL</a></p>`:'<p>Free-market buy and sell rates in Iranian rials.</p>'
    const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} · Web demo</title>
<style>body{margin:0;background:#191d38;color:#ffedc1;font:1rem/1.6 system-ui}main{max-width:38rem;margin:6vh auto;padding:5%}a{color:#ffcb77;text-underline-offset:.25em}h1{font: bold clamp(2.6rem,9vw,4.6rem) Georgia;letter-spacing:-.05em;margin:.55em 0}h2{font-size:clamp(1.35rem,5vw,2.1rem)}div{display:flex;gap:.6rem;margin-top:.4rem}input,button{padding:.75rem;border-radius:.45rem;background:#fff8ee;color:#191d38;border:0;font:inherit}input{min-width:0;flex:1}button{background:#ffcb77;font-weight:bold;cursor:pointer}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{text-align:right;border-bottom:1px solid #67657b;padding:1rem 0}th:first-child{text-align:left}section{border-block:1px solid #67657b;padding:1rem 0;margin:2rem 0}small{display:block;margin:1rem 0}</style>
<main><a href="https://mehditalebi.dev/projects/">← Projects</a><h1>${title}</h1>${form}<section>${result}
${success?'<small>Retrieved '+new Date(at).toUTCString()+'</small>':''}
<a href="${crypto?'https://www.coinbase.com/':'https://bonbast.com/'}">${crypto?'Coinbase spot price':'Bonbast'} ↗</a></section>
Web demo of the <a href="https://github.com/mehditalebidev/${repo}">Telegram bot ↗</a></main></html>`
    const response=new Response(html,{headers:{'content-type':'text/html;charset=utf-8','cache-control':success?'public,max-age=60':'no-store','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'"}})
    if(success)ctx.waitUntil(cache.put(key,response.clone()))
    return response
  }
}
