import {render} from "./render.mjs"
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
if(!process.env.SITE_URL && process.env.VERCEL_URL)process.env.SITE_URL='https://'+process.env.VERCEL_URL
const {SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SITE_URL}=process.env
if(!/^https:\/\/[a-z0-9.-]+$/i.test(SUPABASE_URL)||!/^https?:\/\/[a-z0-9.-]+(:\d+)?$/i.test(SITE_URL)||!/^sb_publishable_[\w-]+$/.test(SUPABASE_PUBLISHABLE_KEY)) throw Error('Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SITE_URL without trailing slashes. Use only a publishable key.')
mkdirSync('dist',{recursive:true})
for(const file of readdirSync('src')){
 const data=readFileSync('src/'+file)
 writeFileSync('dist/'+file,file.endsWith('.webp')?data:render(file,data.toString()).replaceAll('__SUPABASE_URL__',SUPABASE_URL).replaceAll('__PUBLIC_KEY__',SUPABASE_PUBLISHABLE_KEY).replaceAll('__SITE_URL__',SITE_URL))
}
