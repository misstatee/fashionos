import {render} from "./render.mjs"
import {mkdirSync,rmSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
if(!process.env.SITE_URL && process.env.VERCEL_URL)process.env.SITE_URL='https://'+process.env.VERCEL_URL
const {SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SITE_URL}=process.env
if(!/^https:\/\/[a-z0-9.-]+$/i.test(SUPABASE_URL)||!/^https?:\/\/[a-z0-9.-]+(:\d+)?$/i.test(SITE_URL)||!/^sb_publishable_[\w-]+$/.test(SUPABASE_PUBLISHABLE_KEY)) throw Error('Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SITE_URL without trailing slashes. Use only a publishable key.')
mkdirSync('dist',{recursive:true})
// Staff pages are now rendered exclusively by the protected server function.
rmSync('dist/staff.html',{force:true})
const assets = readdirSync('src')
function clips(html) {
 return html.replace(/<!--clip:(spread|cut|stitch|finished)-->/g, (_,name) => {
  // Only add approved, compressed local media. Posters remain visible on network errors.
  if(!assets.includes(name+'.mp4'))return ''
  const poster=assets.includes(name+'.webp')?`poster="/${name}.webp" `:''
  return `<video ${poster}data-src="/${name}.mp4" playsinline muted loop preload="none" aria-label="${name}"></video><button type="button">เล่น</button>`
 })
}
for(const file of assets){
 const data=readFileSync('src/'+file)
 writeFileSync('dist/'+file,/\.(webp|mp4|gif|ico)$/.test(file)?data:render(file,file==='index.html'?clips(data.toString()):data.toString()).replaceAll('__SUPABASE_URL__',SUPABASE_URL).replaceAll('__PUBLIC_KEY__',SUPABASE_PUBLISHABLE_KEY).replaceAll('__SITE_URL__',SITE_URL))
}
