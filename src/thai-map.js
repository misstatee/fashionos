const svgNS = 'http://www.w3.org/2000/svg'
function shape(root, tag, attrs) {
 const n = document.createElementNS(svgNS, tag)
 for (const [k,v] of Object.entries(attrs)) n.setAttribute(k,v)
 root.append(n)
 return n
}

export function thaiMap(shapes, select, pause) {
 const svg = document.getElementById('md-svg'), tip = document.getElementById('md-tip')
 const land = document.getElementById('md-provinces'), pins = document.getElementById('md-pins')
 const rows = new Map()
 let scale = 1, center = {x:280,y:320}
 function zoom(amount) {
  scale = amount
  const w = 560 / scale, h = 640 / scale
  const x = Math.min(560-w, Math.max(0, center.x-w/2)), y = Math.min(640-h, Math.max(0, center.y-h/2))
  svg.setAttribute('viewBox',[x,y,w,h].join(' '))
  svg.classList.toggle('zoomed',scale > 1)
  svg.style.touchAction = scale > 1 ? 'none' : 'pan-y'
  svg.previousElementSibling.style.visibility = scale > 1 ? "hidden" : ""
  for (const {pin, x, y} of rows.values()) pin.setAttribute('transform', 'translate('+x+' '+y+') scale('+(1/scale)+')')
 }
 let drag
 svg.onpointerdown = e => {
  if (scale > 1) drag = {x:e.clientX, y:e.clientY, start:center, moved:false}
 }
 svg.onpointermove = e => {
  if (!drag || !e.buttons) return
  const dx = drag.x-e.clientX, dy = drag.y-e.clientY
  if (!drag.moved && Math.hypot(dx,dy) < 6) return
  drag.moved = true
  svg.setPointerCapture(e.pointerId)
  const ratio = 560 / svg.clientWidth / scale
  center = {x:Math.max(280/scale, Math.min(560-280/scale,drag.start.x+dx*ratio)),y:Math.max(320/scale,Math.min(640-320/scale,drag.start.y+dy*ratio))}
  zoom(scale)
  tip.hidden = true
 }
 svg.onpointerup = svg.onpointercancel = () => { drag = null }
 document.getElementById('md-zoom').onclick = () => { pause(); zoom(Math.min(6,scale*2)) }
 document.getElementById('md-reset').onclick = () => zoom(1)
 for (const {name,x,y,path} of shapes) {
  const area = shape(land,'path',{d:path,tabindex:0,role:'button','aria-label':name,'fill-rule':'evenodd'})
  const pin = shape(pins,'g',{'aria-hidden':true})
  shape(pin,'circle',{cy:-13,r:13,fill:'currentColor',opacity:.3})
  shape(pin,'path',{d:'M0 1Q-12 -10 -12 -16A12 12 0 1 1 12 -16Q12 -10 0 1Z',stroke:'white','stroke-width':2,fill:'currentColor'})
  shape(pin,'circle',{cy:-16,r:4,fill:'white'})
  rows.set(name,{x,y,pin,area})
  for (const node of [area,pin]) {
   node.onclick = () => { tip.hidden = true; center = {x,y}; select(name) }
   node.onpointerenter = e => {
    if (e.pointerType === 'touch' || drag) return
    const {left,top,width,height} = svg.getBoundingClientRect()
    const p = new DOMPoint(x,y).matrixTransform(svg.getScreenCTM())
    tip.textContent = name
    tip.style.left = Math.max(18,Math.min(82,(p.x-left)/width*100))+'%'
    tip.style.top = Math.max(10,(p.y-top-28)/height*100)+'%'
    tip.hidden = false
   }
   node.onpointerleave = () => { tip.hidden = true }
  }
  area.onkeydown = e => {
   if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); area.onclick() }
  }
 }
 zoom(1)
 return (available, active, filtered, playing) => {
  svg.classList.toggle('paused',!playing)
  if (playing && scale > 1) zoom(1)
  for (const [name,{pin,area,x,y}] of rows) {
   const current = name === active
   pin.style.display = available.has(name) ? '' : 'none'
   pin.classList.toggle('active',current)
   area.classList.toggle('match',filtered && available.has(name))
   area.classList.toggle('active',current)
   area.setAttribute('aria-pressed', current)
   if (current) {
    center = {x,y}
    if (scale > 1) zoom(scale)
    pins.append(pin)
   }
  }
 }
}
