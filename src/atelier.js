// Only static artwork enters the SVG template.
const designs = [
 ['pet',/สัตว์|หมา|แมว/, 'เสื้อผ้าสัตว์เลี้ยง', '#ed9fae',
 'M-19 42H19L23 54 38 68 28 80 22 75V107Q0 123-22 107V75L-28 80-38 68-23 54Z',
 '<path d="M-22 54H22M-21 101Q0 115 21 101"/><g fill="#155546"><circle cx="-10" cy="79" r="3"/><circle cy="74" r="3"/><circle cx="10" cy="79" r="3"/><path d="M-8 89Q0 73 8 89Q11 95 0 93Q-11 95-8 89"/></g>'],
 ['swim',/ว่าย|swim/i,'ชุดว่ายน้ำ','#317e76',
 'M-20 40H-14Q0 88 14 40H20Q12 70 24 96Q10 98 5 119H-5Q-10 98-24 96Q-12 70-20 40Z',
 '<path fill="#ffc1bd" d="M-17 77L16 63 17 74-20 89Z"/><path stroke="#fff1d9" d="M-20 93L18 78"/>'],
 ['active',/กีฬา|ออกกำลัง|sport/i,'ชุดกีฬา','#185946',
 'M-13 38Q0 47 13 38L32 45 45 67 30 76 24 66V113H-24V66L-30 76-45 67-32 45Z',
 '<path stroke="#ffddd2" stroke-width="4" d="M-12 41L0 51 12 41M-29 47L-41 66M29 47L41 66M-6 68L-2 65V86M6 68L10 65V86"/><path stroke="#fff" d="M-23 107H23"/>'],
 ['kids',/เด็ก|baby|kid/i,'เสื้อผ้าเด็ก','#f5c581',
 'M-13 40Q0 54 13 40L29 46 39 62 25 71 21 65 24 95Q11 97 8 113H-8Q-11 97-24 95L-21 65-25 71-39 62-29 46Z',
 '<path fill="#fff7e9" d="M-13 40Q0 54 13 40Q20 60 0 54Q-20 60-13 40Z"/><path fill="#dd7986" d="M0 86C-23 71-5 63 0 72C5 63 23 71 0 86Z"/><path d="M-23 90Q0 106 23 90"/>'],
 ['shirt-adult',/ผู้ใหญ่|เดรส|แฟชั่น|สตรี|บุรุษ/,'เสื้อผ้าผู้ใหญ่','#e99da9',
 'M-14 39Q0 58 14 39L28 45Q43 48 37 66L24 69 20 60 16 76 34 115Q0 125-34 115L-16 76-20 60-24 69-37 66Q-43 48-28 45Z',
 '<path fill="#fff0d9" d="M-17 71H17V77H-17Z"/><path d="M-10 79L-18 114M10 79L18 114M0 79V116M-31 110Q0 119 31 110" opacity=".5"/>'],
 ['studio',/.*/,'งานตัดเย็บทั่วไป','#fff7e7',
 'M-13 38H13L32 46 42 106 29 109 22 66 24 114Q0 120-24 114L-22 66-29 109-42 106-32 46Z',
 '<path fill="#a0c4b4" d="M-13 38L0 51-12 60-18 41ZM13 38L0 51 12 60 18 41Z"/><path d="M0 51V117M7 65H19V78L13 81 7 78Z M-40 100L-30 102M40 100L30 102"/><path stroke-width="3" stroke-dasharray=".1 11" d="M4 60V112"/>']
]
const designFor = kind => designs.find(([,pattern]) => pattern.test(kind))
export const coverSource = kind => '/workshop-card.svg#'+designFor(kind)[0]
const hanger = '<path d="M-6 17a6 6 0 1 1 9 5q-3 2-3 7" stroke-width="2.5"/><path fill="#daab76" d="M0 28L41 47Q45 52 37 52H-37Q-45 52-41 47ZM0 34L-28 47H28Z" fill-rule="evenodd"/>'
const bolts = '<path d="M-6 17a6 6 0 1 1 9 5q-3 2-3 7" stroke-width="2.5"/><path fill="#daab76" d="M-34 30H34V36H-34Z"/><path fill="#f5c581" d="M-28 36H2V108Q-6 114-13 108T-28 108Z"/><path fill="#a0c4b4" d="M-4 36H28V94Q20 100 12 94T-4 94Z"/><path stroke="#fff7e7" stroke-width="2.4" stroke-dasharray=".1 9" d="M-20 46V100M-11 50V100"/><path stroke="#fff7e7" d="M4 40V90M12 40V88M20 40V90"/>'
// Garment on a hanger, or hanging cloth for fabric work.
export function garment(kind) {
 if (kind === 'งานผ้า') return {key:'cloth', art:bolts}
 const [key,,,color,shape,trim] = designFor(kind)
 return {key, art:hanger+`<path d="${shape}" fill="${color}"/>${trim}`}
}
export function illustration(kind) {
 const [,,title,color,shape,trim]=designFor(kind)
 return `<svg viewBox="0 0 320 138" role="img" aria-label="ภาพประกอบ ${title}" xmlns="http://www.w3.org/2000/svg">
 <circle cx="160" cy="79" r="61" fill="#fffaf2"/>
 <g stroke="#285448" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none">
 <path stroke="#c68087" stroke-dasharray="3 5" d="M-4 88C69 36 20 123 93 94S201 127 254 90S290 43 324 64"/>
 <g transform="translate(160)">
 <path d="M-6 17a6 6 0 1 1 9 5q-3 2-3 7" stroke-width="2.5"/>
 <path fill="#daab76" d="M0 28L41 47Q45 52 37 52H-37Q-45 52-41 47ZM0 34L-28 47H28Z" fill-rule="evenodd"/>
 <path d="${shape}" fill="${color}"/>${trim}</g>
 <g transform="translate(69 81) rotate(-14)">
 <rect x="-11" y="-18" width="22" height="36" rx="2" fill="#e58e9f"/>
 <path stroke="#fff0de" d="M-10-10L10-7-10-3 10 2-10 7 10 11"/>
 <path fill="#eac193" d="M-14-20H14V-15H-14ZM-14 15H14V20H-14Z"/></g>
 <g transform="translate(246 72) rotate(32)">
 <path fill="#fffaf2" d="M-8 15L6-33Q11-20-4 17ZM8 15L-6-33Q-11-20 4 17Z"/>
 <g stroke="#ab6f38" stroke-width="3"><ellipse cx="-9" cy="22" rx="7" ry="9"/><ellipse cx="9" cy="22" rx="7" ry="9"/></g>
 <circle r="2.5" fill="#eab574"/></g>
 <circle cx="99" cy="105" r="9" fill="#93bdac"/><path stroke-width="3" d="M96 106l.1 0M101 104l.1 0"/>
 <path fill="#ed99ab" stroke="none" d="M93 30q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11M225 23l2 7 7 2-7 2-2 7-2-7-7-2 7-2Z"/>
 </g></svg>`
}
