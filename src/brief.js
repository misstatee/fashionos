(() => {
 const byId = id => document.getElementById(id)
 const form = byId('brief'), fields = form.elements
 const picker = byId('designs'), preview = byId('previews'), uploadMsg = byId('uploadMsg')
 const send = byId('send'), msg = byId('msg')
 const photos = []
 const query = new URLSearchParams(location.search)
 for (const [field, key] of [['category','type'],['area','province']]) {
   if([...fields[field].options].some(o=>o.value===query.get(key)))fields[field].value=query.get(key)
 }
 if(query.get('service'))fields.notes.value='บริการที่ต้องการ: '+query.get('service').slice(0,60)
 fields.delivery.min=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok'}).format(new Date())
 function draw(){
   preview.replaceChildren()
   photos.forEach((url,i)=>{
     const item=document.createElement('div'), img=new Image(), remove=document.createElement('button')
     img.src=url
     img.alt='แบบเสื้อผ้า '+(i+1)
     remove.type='button'
     remove.textContent='ลบรูป '+(i+1)
     remove.onclick=()=>{
       photos.splice(i,1)
       uploadMsg.textContent=''
       draw()
       picker.focus()
     }
     item.append(img,remove)
     preview.append(item)
   })
 }
 // Rasterize locally, excluding file names, GPS and other EXIF metadata.
 async function compress(file){
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)throw Error()
   const head = new Uint8Array(await file.slice(0,12).arrayBuffer())
   const signature = String.fromCharCode(...head)
   const valid = (file.type==='image/png' && signature.startsWith('\x89PNG\r\n\x1a\n')) ||
     (file.type==='image/webp' && signature.startsWith('RIFF') && signature.slice(8)==='WEBP') ||
     (file.type==='image/jpeg' && signature.startsWith('\xff\xd8\xff'))
   if(!valid)throw Error()
   const bitmap=await createImageBitmap(file)
   try{
     const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false})
     for(const size of [1500,1200,960,720,540]){
       const scale=Math.min(1,size/Math.max(bitmap.width,bitmap.height))
       canvas.width=Math.max(1,Math.round(bitmap.width*scale))
       canvas.height=Math.max(1,Math.round(bitmap.height*scale))
       ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)
       ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
       const uri=canvas.toDataURL('image/jpeg',.82)
       if(uri.startsWith('data:image/jpeg;base64,')&&uri.length<327680)return uri
     }
     throw Error()
   }finally{bitmap.close()}
 }
 picker.onchange=async()=>{
   const files=[...picker.files]
   picker.value=''
   uploadMsg.textContent=''
   picker.disabled=send.disabled=true
   try{
     for(const file of files){
       if(photos.length>=5){uploadMsg.textContent='แนบได้สูงสุด 5 รูป กรุณาลบรูปก่อนเพิ่มรูปใหม่';break}
       try{photos.push(await compress(file));draw()}
       catch{uploadMsg.textContent='มีรูปที่เพิ่มไม่ได้ กรุณาเลือกไฟล์ JPG, PNG หรือ WEBP ไม่เกิน 10 MB'}
     }
   }finally{picker.disabled=send.disabled=false}
 }
 form.oninput=e=>e.target.setCustomValidity('')
 form.onsubmit=async event=>{
   event.preventDefault()
   if(send.disabled)return
   const p=Object.fromEntries(new FormData(form))
   for(const k of Object.keys(p)){
     p[k]=p[k].trim()
     if(fields[k].required&&!p[k])fields[k].setCustomValidity('โปรดกรอกข้อมูล')
   }
   if(!/^[+0-9 ()-]{8,24}$/.test(p.phone)||!/^\d{8,15}$/.test(p.phone.replace(/\D/g,'')))
     fields.phone.setCustomValidity('กรุณาตรวจสอบเบอร์โทรศัพท์')
   if(!form.reportValidity())return
   p.kind='brand';p.confirm=fields.confirm.checked;p.share=false
   send.disabled=true
   for(const el of form.querySelectorAll('fieldset'))el.disabled=true
   msg.textContent='กำลังส่งคำขอ…'
   try{
     const res=await fetch('__SUPABASE_URL__/rest/v1/rpc/fashionos_request_match_v2',{
       method:'POST',headers:{apikey:'__PUBLIC_KEY__','Content-Type':'application/json'},
       body:JSON.stringify({p,photos:photos.map(x=>x.split(',')[1])})
     })
     const ticket=await res.json()
     if(!res.ok||typeof ticket!=='string'||!/^[a-f0-9-]{36}$/.test(ticket))throw Error()
     const done=byId('done')
     done.querySelector('p').textContent='เลขรับเรื่อง '+ticket
     photos.length=0;draw();form.reset();form.hidden=true;done.hidden=false;done.focus()
   }catch{
     msg.textContent='ยังยืนยันการรับข้อมูลไม่ได้ โปรดตรวจสอบข้อมูลและการเชื่อมต่อแล้วลองอีกครั้ง'
     for(const el of form.querySelectorAll('fieldset'))el.disabled=false
     send.disabled=false
   }
 }
})()
