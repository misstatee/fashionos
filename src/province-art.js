import {garment} from './atelier.js'
// Artwork is built only from map numbers and fixed drawings. No maker text enters the SVG.
const themes = [
 {cloth:'#a9d3c0', mark:'#7fb9a1', thread:'#e0728d'},
 {cloth:'#f6c3cc', mark:'#e99dab', thread:'#0f7a62'},
 {cloth:'#f6d9a4', mark:'#e5b96c', thread:'#d9657f'}
]
// Shifts by one each row of three, so neighbours differ in both directions.
export const theme = i => (i+Math.floor(i/3))%themes.length
const round = n => Math.round(n*10)/10

// Largest ring of the province, evenly resampled and softened like the edge of a cloth patch.
export function patch(path, box = {x:92, y:88, w:132, h:124}, count = 72) {
 const rings = path.split('M').filter(Boolean).map(r => r.replace('Z','').trim().split(/\s+/).map(p => p.split(',').map(Number)))
 const area = r => Math.abs(r.reduce((s,[x,y],i) => { const [a,b] = r[(i+1)%r.length]; return s+x*b-a*y },0))
 const ring = rings.reduce((a,b) => area(b) > area(a) ? b : a)
 const lengths = ring.map(([x,y],i) => { const [a,b] = ring[(i+1)%ring.length]; return Math.hypot(a-x,b-y) })
 const total = lengths.reduce((a,b) => a+b,0)
 let points = [], i = 0, walked = 0
 for (let n = 0; n < count; n++) {
  const at = total*n/count
  while (walked+lengths[i] < at) walked += lengths[i++]
  const t = lengths[i] ? (at-walked)/lengths[i] : 0, [x,y] = ring[i], [a,b] = ring[(i+1)%ring.length]
  points.push([x+(a-x)*t, y+(b-y)*t])
 }
 points = points.map((_,k) => [0,1].map(d => (points[(k+count-1)%count][d]+2*points[k][d]+points[(k+1)%count][d])/4))
 const xs = points.map(p => p[0]), ys = points.map(p => p[1])
 const [x0,x1,y0,y1] = [Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)]
 const s = Math.min(box.w/(x1-x0), box.h/(y1-y0))
 points = points.map(([x,y]) => [round(box.x+(x-(x0+x1)/2)*s), round(box.y+(y-(y0+y1)/2)*s)])
 const mid = (p,q) => round((p[0]+q[0])/2)+' '+round((p[1]+q[1])/2)
 return 'M'+mid(points[count-1],points[0])+points.map((p,k) => 'Q'+p.join(' ')+' '+mid(p,points[(k+1)%count])).join('')+'Z'
}

export function provinceArt(path, skills, index) {
 const look = theme(index), {cloth,mark,thread} = themes[look], id = 'pv'+index, d = patch(path), time = 11+index%3
 const clothes = [...new Map(skills.map(garment).map(g => [g.key,g])).values()]
  .filter((g,_,all) => g.key !== 'studio' || all.length === 1).slice(0,2)
 const pair = clothes.length > 1, spots = pair ? [209,287] : [248]
 const dots = `<pattern id="${id}c" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
  ['<circle cx="6.5" cy="6.5" r="1.9"/>','<path d="M0 0H5V13H0Z" opacity=".5"/>','<path d="M0 0H6V13H0ZM0 0H13V6H0Z" opacity=".35"/>'][look].replace('/>',` fill="${mark}"/>`) + '</pattern>'
 return `<svg viewBox="0 0 330 176" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">
 <defs>${dots}<mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="330" height="176"><path d="${d}" pathLength="100" stroke="#fff" stroke-width="9" stroke-dasharray="100 100"><animate attributeName="stroke-dashoffset" values="100;0;0" keyTimes="0;.86;1" dur="${time}s" repeatCount="indefinite"/></path></mask></defs>
 <path d="${d}" fill="#12473b" opacity=".13" transform="translate(4 7)" stroke="#12473b" stroke-width="10"/>
 <path d="${d}" fill="${cloth}" stroke="#fffdf8" stroke-width="11"/><path d="${d}" fill="url(#${id}c)"/>
 <path d="${d}" stroke="#12473b" stroke-opacity=".22" stroke-width="1.6" stroke-dasharray="4.5 4"/>
 <path d="${d}" stroke="${thread}" stroke-width="2.6" stroke-dasharray="4.5 4" mask="url(#${id}m)"/>
 <path d="M168 24Q250 40 334 20" stroke="#285448" stroke-width="1.6"/>
 ${clothes.map((g,i) => `<g transform="translate(${spots[i]} ${i || clothes.length === 1 ? 17 : 15})"><g><animateTransform attributeName="transform" type="rotate" values="-4 0 14;4 0 14;-4 0 14" dur="${3.4+i*.7+index*.15}s" calcMode="spline" keyTimes="0;.5;1" keySplines=".45 0 .55 1;.45 0 .55 1" repeatCount="indefinite"/><g stroke="#285448" stroke-width="1.7"${pair ? ' transform="translate(0 3) scale(.84)"' : ''}>${g.art}</g></g></g>`).join('')}
 <g><animateMotion path="${d}" dur="${time}s" keyPoints="0;1;1" keyTimes="0;.86;1" calcMode="linear" rotate="auto" repeatCount="indefinite"/>
  <path d="M-1 0Q-9 -11 -19 -5T-34 -9" stroke="${thread}" stroke-width="1.8"/>
  <path d="M-4 0Q3 -5.5 30 0Q3 5.5 -4 0Z" fill="#fffdf8" stroke="#285448" stroke-width="1.6"/><path d="M1 0H6" stroke="#285448" stroke-width="1.3"/></g>
 </svg>`
}

// Runs only while visible, and stops for people who prefer less motion.
export function animate(list, button) {
 const reduced = matchMedia('(prefers-reduced-motion: reduce)')
 let playing = !reduced.matches, visible = false
 const still = new WeakSet()
 function sync() {
  for (const svg of list.querySelectorAll('.pv-art svg')) {
   if (!playing && !still.has(svg) && reduced.matches) { svg.setCurrentTime(10.5); still.add(svg) }
   if (playing && visible && !document.hidden) svg.unpauseAnimations()
   else svg.pauseAnimations()
  }
  button.textContent = playing ? 'Ⅱ หยุดภาพ' : '▶ เล่นภาพ'
  button.hidden = !list.querySelector('.pv-art svg')
 }
 new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync() }).observe(list)
 button.onclick = () => { playing = !playing; sync() }
 reduced.onchange = () => { playing = !reduced.matches; sync() }
 document.addEventListener('visibilitychange',sync)
 return sync
}
