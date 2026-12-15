// One set of labels for public search, matching and guest applications.
const categories = [
  ['เสื้อผ้าผู้ใหญ่', '<path d="M23 9 9 16 4 31l11 4 3-6v26h28V29l3 6 11-4-5-15-14-7Q32 19 23 9Z"/><path d="M23 9q9 21 18 0M18 49h28M9 25l8 3m30 0 8-3"/><path fill="#f8b694" d="M34 25h8v7l-4 2-4-2Z"/>'],
  ['เสื้อผ้าเด็ก', '<path d="M21 9 8 17l6 12 6-3-1 16q8 2 9 12h8q1-10 9-12l-1-16 6 3 6-12-13-8q-11 14-22 0Z"/><path d="M21 9q3 14 12 6m10-6q-3 14-12 6M19 38q11 2 13 13 2-11 13-13"/><path fill="#f5aa9b" d="M32 35c-16-10-3-15 0-9 3-6 16-1 0 9Z"/>'],
  ['เสื้อผ้าสัตว์เลี้ยง', '<path d="M23 7h18l3 10 9 9-7 9-4-3v22H22V32l-4 3-7-9 9-9Z"/><path d="M20 17h24M24 12h16M22 49h20"/><g fill="#f7b490"><circle cx="26" cy="32" r="1.7"/><circle cx="32" cy="29" r="1.7"/><circle cx="38" cy="32" r="1.7"/><path d="M26 40q6-13 12 0c1 6-5 2-6 2s-7 4-6-2Z"/></g>'],
  ['ชุดออกกำลังกาย', '<path d="M10 9h6q2 16 8 0h6l4 19-2 9H8l-2-9Z"/><path fill="#f5ac97" d="M8 31h24v6H8Z"/><path d="M34 21h21l4 34H49l-5-19-3 19H30l5-31Z"/><path d="M35 27h20m-4 0 4 28M16 11l-5 12"/>'],
  ['ชุดว่ายน้ำ', '<path d="M16 7h6q3 17 10 17T42 7h6q-6 17-6 23l6 14q-11 2-13 12h-6q-2-10-13-12l6-14Z"/><path fill="#f7b490" d="m22 29 20-7v8l-23 8Z"/><path d="m19 44 25-8M6 52q4-4 8 0t8 0m20 0q4-4 8 0t8 0"/>'],
  ['อื่นๆ', '<path d="M13 9h21v7H13zM13 45h21v7H13zM16 16h15v29H16Z"/><path d="m16 23 15-5-15 13 15-5-15 13 15-5-11 11"/><path fill="#ffc2a6" d="M39 27a9 9 0 1 1 18 0v18H39Z"/><circle cx="47" cy="43" r="12"/><path d="M42 40h2m6 0h2m-10 6h2m6 0h2"/>']
]
const services = ['โรงงาน OEM','ช่างเย็บตามบ้าน','แพตเทิร์น','ปัก/สกรีน','งานผ้า']
const provinces = ["กรุงเทพมหานคร", "กระบี่", "กาญจนบุรี", "กาฬสินธุ์", "กำแพงเพชร", "ขอนแก่น", "จันทบุรี", "ฉะเชิงเทรา", "ชลบุรี", "ชัยนาท", "ชัยภูมิ", "ชุมพร", "เชียงราย", "เชียงใหม่", "ตรัง", "ตราด", "ตาก", "นครนายก", "นครปฐม", "นครพนม", "นครราชสีมา", "นครศรีธรรมราช", "นครสวรรค์", "นนทบุรี", "นราธิวาส", "น่าน", "บึงกาฬ", "บุรีรัมย์", "ปทุมธานี", "ประจวบคีรีขันธ์", "ปราจีนบุรี", "ปัตตานี", "พระนครศรีอยุธยา", "พะเยา", "พังงา", "พัทลุง", "พิจิตร", "พิษณุโลก", "เพชรบุรี", "เพชรบูรณ์", "แพร่", "ภูเก็ต", "มหาสารคาม", "มุกดาหาร", "แม่ฮ่องสอน", "ยโสธร", "ยะลา", "ร้อยเอ็ด", "ระนอง", "ระยอง", "ราชบุรี", "ลพบุรี", "ลำปาง", "ลำพูน", "เลย", "ศรีสะเกษ", "สกลนคร", "สงขลา", "สตูล", "สมุทรปราการ", "สมุทรสงคราม", "สมุทรสาคร", "สระแก้ว", "สระบุรี", "สิงห์บุรี", "สุโขทัย", "สุพรรณบุรี", "สุราษฎร์ธานี", "สุรินทร์", "หนองคาย", "หนองบัวลำภู", "อ่างทอง", "อำนาจเจริญ", "อุดรธานี", "อุตรดิตถ์", "อุทัยธานี", "อุบลราชธานี"]
const options = values => values.map(label => label==='อื่นๆ' ? '<option value="อื่นๆ">อื่น ๆ</option>' : `<option>${label}</option>`).join('')
const widgets = {
  provinces: options(provinces),
  categories: options(categories.map(([label])=>label)),
  services: options(services),
  products: categories.map(([label])=>`<label><input type="checkbox" name="products" value="${label}"> ${label==='อื่นๆ'?'อื่น ๆ':label}</label>`).join(''),
  serviceChecks: services.map(label=>`<label><input type="checkbox" name="services" value="${label}"> ${label}</label>`).join(''),
  makerCategories: categories.map(([label,icon]) => `<button type="button" data-skill="${label}" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 64 64" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round" fill="#e0eddf">${icon}</svg>${label === 'อื่นๆ' ? 'อื่น ๆ' : label}</button>`).join(''),
  popular: categories.map(([label,icon]) => `<button type="button" class="cat" data-category="${label}"><svg aria-hidden="true" viewBox="0 0 64 64" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" fill="#dcefe3">${icon}</svg>${label==='อื่นๆ'?'อื่น ๆ':label}</button>`).join('\n')
}
export function catalogue(html) {
  return html.replace(/<!--catalogue:(\w+)-->/g, (_,name) => {
    if(!Object.hasOwn(widgets,name)) throw new Error('Unknown catalogue widget '+name)
    return widgets[name]
  })
}
