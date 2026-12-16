import {readFileSync} from 'node:fs'
import {catalogue} from './catalogue.mjs'
const cfg=JSON.parse(readFileSync('site.json'))
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;')
const field=(key,label)=>cfg[key]?.trim()?esc(cfg[key]):'<mark>[ต้องเติม: '+esc(label||key)+']</mark>'
export function render(file,html){
 if(file==='members.js')return html.replaceAll('{{brand}}',()=>JSON.stringify(cfg.brand).slice(1,-1).replaceAll("'","\\u0027").replaceAll('`','\\u0060').replaceAll('$','\\u0024'))
 if(!file.endsWith('.html'))return html
 html=catalogue(html).replace('</title>', '</title><link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48 64x64 128x128">')
 const links='<a href="/">หน้าแรก</a><a href="/directory.html">ค้นหาผู้ผลิต</a><a href="/supplier.html">สำหรับผู้ผลิต</a><a href="/brand.html">สำหรับเจ้าของแบรนด์</a><a href="/supplier.html#faq">คำถามที่พบบ่อย</a>'+ (html.includes('/members.html#auth')?'':'<a href="/members.html#auth">เข้าสู่ระบบ</a>')
 if(html.includes('<nav')) html=html.replace(/(<nav[^>]*>)([\s\S]*?)<\/nav>/,(_,start,old)=>start+links+old.replace(/<a href="\/(?:directory.html|apply.html|supplier.html|brand.html)?"[^>]*>[^<]*<\/a>/g,'')+'</nav>')
 else html=html.replace('</header>','</header><nav style="display:flex;gap:14px;flex-wrap:wrap;padding:14px 5%">'+links+'</nav>')
 cfg.site=process.env.SITE_URL
 const line=/^https:\/\/((lin.ee)|(line.me))\//.test(cfg.line)?'<a href="'+esc(cfg.line)+'">LINE OA</a>':'LINE OA '+field('line','LINE OA')
 const contact='อีเมล '+field('email','อีเมล')+' · '+line
 html=html.replaceAll('{{lineLink}}',()=>line).replaceAll('{{contact}}',()=>contact)
 const footerInfo=[cfg.operator && 'ผู้ให้บริการ '+field('operator'),cfg.email && 'อีเมล '+field('email'),cfg.line && line].filter(Boolean)
 const policy=' · '+[...footerInfo,'<a href="/privacy.html">นโยบายความเป็นส่วนตัว</a>'].join(' · ')
 html=html.includes('</footer>')?html.replace('</footer>',' '+policy+'</footer>'):html.replace('</html>','<footer>'+field('brand')+policy+'</footer></html>')
 html=html.replace('<footer>','<footer style="flex-wrap:wrap;overflow-wrap:anywhere;padding:20px 5%;line-height:1.8">')
 const search=cfg.SHOW_PUBLIC_SEARCH===true
 html=html.replace(/<!--SEARCH-->([\s\S]*?)<!--END-->/g,(_,s)=>search?s:'')
 .replace(/<!--PILOT-->([\s\S]*?)<!--END-->/g,(_,s)=>search?'':s)
 
 if(!search&&file==='index.html')html=html.replace(/document.getElementById\('type'\).value='([^']+)';searchMakers\(\)/g,(_,s)=>"location.href='/brand-post.html?type="+encodeURIComponent(s)+"'")
 return html.replace(/{{(\w+)(?:\|([^}]+))?}}/g,(_,k,l)=>field(k,l))
}
