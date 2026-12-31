// Offline MMDD from lunar-javascript 1.7.7: 正月初一、清明、五月初五、七月初七、八月十五、冬至
const dates = {
  2024: [210, 404, 610, 810, 917, 1221],
  2025: [129, 404, 531, 829, 1006, 1221],
  2026: [217, 405, 619, 819, 925, 1222],
  2027: [206, 405, 609, 808, 915, 1222],
  2028: [126, 404, 528, 826, 1003, 1221],
  2029: [213, 404, 616, 816, 922, 1221],
  2030: [203, 405, 605, 805, 912, 1222],
  2031: [123, 405, 624, 824, 1001, 1222],
  2032: [211, 404, 612, 812, 919, 1221],
  2033: [131, 404, 601, 801, 908, 1221],
  2034: [219, 405, 620, 820, 927, 1222],
  2035: [208, 405, 610, 810, 916, 1222],
  2036: [128, 404, 530, 828, 1004, 1221],
  2037: [215, 404, 618, 817, 924, 1221],
  2038: [204, 405, 607, 807, 913, 1222],
  2039: [124, 405, 527, 826, 1002, 1222],
  2040: [212, 404, 614, 814, 920, 1221],
  2041: [201, 404, 603, 803, 910, 1221],
  2042: [122, 404, 622, 822, 928, 1222],
  2043: [210, 405, 611, 811, 917, 1222],
  2044: [130, 404, 531, 731, 1005, 1221],
  2045: [217, 404, 619, 819, 925, 1221],
  2046: [206, 404, 608, 808, 915, 1222],
  2047: [126, 405, 529, 827, 1004, 1222],
  2048: [214, 404, 615, 816, 922, 1221],
  2049: [202, 404, 604, 805, 911, 1221],
  2050: [123, 404, 623, 823, 930, 1222],
  2051: [211, 405, 613, 812, 919, 1222],
  2052: [201, 404, 601, 801, 907, 1221],
  2053: [219, 404, 620, 820, 926, 1221],
  2054: [208, 404, 610, 810, 916, 1222],
  2055: [128, 405, 530, 829, 1005, 1222],
  2056: [215, 404, 617, 817, 924, 1221],
  2057: [204, 404, 606, 806, 913, 1221],
  2058: [124, 404, 625, 825, 1002, 1221],
  2059: [212, 405, 614, 814, 921, 1222],
  2060: [202, 404, 603, 802, 909, 1221],
  2061: [121, 404, 622, 821, 928, 1221],
  2062: [209, 404, 611, 811, 917, 1221],
  2063: [129, 405, 601, 801, 1006, 1222],
  2064: [217, 404, 619, 819, 925, 1221],
  2065: [205, 404, 608, 808, 915, 1221],
  2066: [126, 404, 528, 827, 1003, 1221],
  2067: [214, 405, 616, 816, 923, 1222],
  2068: [203, 404, 604, 804, 911, 1221],
  2069: [123, 404, 623, 823, 929, 1221],
  2070: [211, 404, 613, 812, 919, 1221],
  2071: [131, 405, 602, 802, 908, 1222],
  2072: [219, 404, 620, 820, 926, 1221],
  2073: [207, 404, 610, 810, 916, 1221],
  2074: [127, 404, 530, 828, 1005, 1221],
  2075: [215, 404, 617, 818, 924, 1222],
  2076: [205, 404, 606, 806, 912, 1221],
  2077: [124, 404, 624, 824, 1001, 1221],
  2078: [212, 404, 614, 814, 920, 1221],
  2079: [202, 404, 604, 803, 910, 1222],
  2080: [122, 404, 622, 821, 928, 1221],
  2081: [209, 404, 611, 811, 917, 1221],
  2082: [129, 404, 601, 731, 1006, 1221],
  2083: [217, 404, 619, 819, 926, 1222],
  2084: [206, 404, 607, 808, 914, 1221],
  2085: [126, 404, 527, 826, 1003, 1221],
  2086: [214, 404, 615, 815, 922, 1221],
  2087: [203, 404, 605, 805, 911, 1222],
  2088: [124, 404, 623, 823, 929, 1221],
  2089: [210, 404, 613, 812, 918, 1221],
  2090: [130, 404, 602, 802, 908, 1221],
  2091: [218, 404, 621, 821, 927, 1221],
  2092: [207, 404, 609, 809, 916, 1221],
  2093: [127, 404, 529, 828, 1005, 1221],
  2094: [215, 404, 617, 817, 924, 1221],
  2095: [205, 404, 606, 806, 913, 1221],
  2096: [125, 404, 624, 824, 930, 1221],
  2097: [212, 404, 614, 813, 920, 1221],
  2098: [201, 404, 604, 803, 909, 1221],
  2099: [121, 404, 623, 822, 929, 1221],
  2100: [209, 405, 612, 812, 918, 1222],
}
const plum = `<path fill="#cb9663" d="M0 96L40 86L68 69L80 67L95 43L113 35L130 16L150 5L129 19L114 37L97 45L82 70L68 73L43 89Z"/>
    <path fill="none" stroke="#eab47b" stroke-width="1.4" d="M53 82L75 81L99 72L122 72L144 59M68 69L65 54L54 42M106 40L103 25L88 11M114 36L133 36L150 29M76 80L97 87L117 84"/>
    ${[[55,43,5],[69,65,10],[83,58,5],[98,41,13],[104,26,6],[116,35,7],[129,18,10],[121,72,8],[96,74,5],[110,85,4]].map(([x,y,r],i)=>`
    <g transform="translate(${x} ${y}) rotate(${x}) scale(${r/10})">
      ${Array.from({length:5},(_,k)=>`<ellipse cy="-5" rx="4.7" ry="5.8" transform="rotate(${72*k})" fill="${['#ff7972','#ff463d','#f54235','#ffb29a'][i%4]}"/>`).join('')}
      ${Array.from({length:7},(_,k)=>`<circle cy="-3.5" r=".85" transform="rotate(${51*k})" fill="#ffdf8f"/>`).join('')}
      <circle r="1.8" fill="#ffca66"/>
    </g>`).join('')}
    <path fill="#ff6153" d="M146 7q-3 -7 7 -7q1 7 -7 7M87 13q-6 0 -5 -8q8 1 5 8M141 60q3 -8 10 -5q-2 8 -10 5"/>
  `
const gold='#ffda91'
function rays(x,y,r,color,count=14){
  return Array.from({length:count},(_,i)=>`<g transform="translate(${x} ${y}) rotate(${360*i/count})">
    <path d="M0 ${r*.23}v${r*(i%2?.42:.56)}" stroke="${color}" stroke-width="3" stroke-linecap="round"/>
    <circle cy="${r}" r="2" fill="${gold}"/></g>`).join('')
}
const star='<path fill="#ffda91" d="M0 -10L2 -2L9 0L2 2L0 10L-2 2L-9 0L-2 -2Z"/>'
const lantern=`<path d="M0 0V85" stroke="#ffd381" stroke-width="2"/><ellipse cy="39" rx="30" ry="25" fill="#ef5134"/><ellipse cy="39" rx="16" ry="25" stroke="#ffc56e" fill="#ff7737"/><path d="M-13 15H13M-13 63H13M0 71V87" stroke="#ffd381" stroke-width="6"/>`
const leaf=`<path d="M0 0Q-9 25 2 39Q7 21 0 0" fill="#9fd9ab"/>`
const pictures={
  元旦:rays(54,40,35,gold)+rays(109,61,26,'#ff735a',11)+`<g transform="translate(100 16)">${star}</g>`,
  新春:plum,
  元宵:`<path d="M12 5Q75 29 142 4" stroke="${gold}" fill="none"/><g transform="translate(53 15) scale(.92)">${lantern}</g><g transform="translate(109 12) scale(.65)">${lantern}</g>`,
  清明:`<path d="M8 87Q55 12 149 12M46 46Q66 34 118 46" fill="none" stroke="#a7cd83" stroke-width="3"/>`+
    [[41,49],[64,32],[89,21],[111,16],[136,13],[79,41],[108,45]].map(([x,y],i)=>`<g transform="translate(${x} ${y}) rotate(${i%2?-18:12})">${leaf}</g>`).join(''),
  端午:`<path d="M70 77Q25 77 8 22Q48 36 70 77M77 83Q92 22 150 15Q121 75 77 83" fill="#529f75"/>
    <path d="M38 71Q62 7 77 12Q96 18 115 73Q77 95 38 71" fill="#b6d578"/>
    <path d="M38 71L53 39L108 77Q75 94 38 71M70 83L102 43L115 73Z" fill="#388869"/>
    <path d="M46 51Q80 69 109 56M73 84L82 60L77 12" fill="none" stroke="${gold}" stroke-width="4"/>`,
  七夕:`<path d="M8 84Q75 -5 146 64M18 90Q67 16 144 73" fill="none" stroke="#ceb5ff" stroke-width="2" stroke-dasharray="4 5"/><g transform="translate(42 24) scale(1.7)">${star}</g><g transform="translate(107 17)">${star}</g><path fill="#ffaab6" d="M74 77C26 44 69 38 74 54C80 38 121 44 74 77"/>`,
  中秋:`<circle cx="88" cy="44" r="39" fill="#ffe2a2"/><circle cx="105" cy="38" r="11" fill="#f2c579"/><path d="M8 89Q48 55 77 67T140 54" stroke="#be7745" stroke-width="4" fill="none"/>`+
    [[30,75],[51,65],[72,68],[122,63]].map(([x,y])=>rays(x,y,10,'#f99c30',5)).join(''),
  国庆:`<path fill="#f64f38" d="M4 69Q51 6 91 41Q121 59 151 18Q128 84 71 59Q36 45 4 69"/><path d="M15 86Q51 54 81 72T143 57" stroke="${gold}" stroke-width="4" fill="none"/><path transform="translate(54 21)" d="M0 -19L5 -6L19 -6L8 3L12 17L0 9L-12 17L-8 3L-19 -6L-5 -6Z" fill="${gold}"/>`,
  冬至:`<path d="M23 46Q76 65 131 46Q117 92 77 90Q34 87 23 46" fill="#e46c49"/><ellipse cx="77" cy="46" rx="54" ry="13" fill="#f1c082"/><g fill="#fff3d9"><circle cx="52" cy="44" r="11"/><circle cx="79" cy="42" r="13"/><circle cx="105" cy="46" r="10"/></g><path d="M17 46Q75 68 136 46" fill="none" stroke="#fff2c2" stroke-width="5"/><path d="M56 25q10 -5 0 -13M80 23q10 -7 0 -18M102 26q10 -5 0 -13" stroke="#ffe8c7" stroke-width="3" fill="none"/>`
}
const dayMs=86400000
export function festivalAt(now){
  const date=new Date(+now+8*3600000)
  const y=date.getUTCFullYear(),md=(date.getUTCMonth()+1)*100+date.getUTCDate()
  if(md===1231 || md===101) return ['元旦',md===1231?'迎 '+(y+1):y+' 年']
  const delta=n=> (Date.UTC(y,Math.floor(n/100)-1,n%100)-Date.UTC(y,date.getUTCMonth(),date.getUTCDate()))/dayMs
  const [spring,...rest]=dates[y]||[]
  if(spring){
    const d=delta(spring)
    if(d>=-14 && d<=7){
      if(d===-14)return ['元宵','正月十五']
      if(d>0)return ['新春',d===1?'除夕':'迎新春']
      return ['新春','正月'+['初一','初二','初三','初四','初五','初六','初七','初八','初九','初十','十一','十二','十三','十四'][-d]]
    }
    const festivals=[['清明','春和景明'],['端午','端午安康'],['七夕','星河相会'],['中秋','花好月圆'],['冬至','冬至团圆']]
    for(const lead of [0,1]){
      const idx=rest.findIndex(n=>delta(n)===lead)
      if(idx>=0 && (lead===0 || md!==1001))return festivals[idx]
    }
  }
  if(md===930 || md>=1001 && md<=1007)return ['国庆','山河锦绣']
  return null
}

export function mountFestival(clock){
  const badge=document.createElement('div')
  badge.className='sun-festival'
  const style=document.createElement('style')
  style.textContent=`
    .sun-festival{display:none;pointer-events:none}
    @media(min-width:1101px) and (min-height:661px){
      #rail.floating.split #clock.festive{overflow:visible!important}
      #rail.split #clock.festive .sun-festival{display:block;position:absolute;left:10px;top:calc(100% + 17px);color:#ffdb9e;letter-spacing:3px;font:600 17px KaiTi,serif;white-space:nowrap}
      .sun-festival b{display:inline-block;vertical-align:middle;font:16px KaiTi,serif;color:#fff3d8;padding:4px 5px;margin-right:9px;background:var(--stamp);border:1px solid #ffffff70;border-radius:5px;box-shadow:inset 0 0 0 2px #0002;transform:rotate(-4deg)}
      .sun-festival svg{position:absolute;left:162px;bottom:-20px;width:108px;overflow:visible}
    }`
  clock.append(style,badge)
  let lastDay
  return now=>{
    const day=Math.floor((+now+28800000)/dayMs)
    if(day===lastDay)return
    lastDay=day
    const event=festivalAt(now)
    clock.classList.toggle('festive',!!event)
    if(!event)return badge.replaceChildren()
    const [name,caption]=event
    badge.style.setProperty('--stamp',({清明:'#407866',端午:'#23745a',七夕:'#925481'})[name]||'#c63829')
    badge.innerHTML=`<b>${name}</b>${caption}<svg viewBox="0 0 154 98" aria-hidden="true">${pictures[name]}</svg>`
  }
}
