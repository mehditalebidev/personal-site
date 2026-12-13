// Small vector prints for projects without a visual interface or with time-sensitive data.
import {writeFileSync} from 'node:fs'
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const ink='#282344',cream='#fff0ce',red='#f25c38',gold='#ffc65a',mint='#84d7bc',blue='#485aab'
const circle=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
const box=(x,y,w,h,c,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`
const path=(d,c)=>`<path d="${d}" fill="${c}"/>`
const line=(d,c,w=5)=>`<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
const group=(t,body)=>`<g transform="${t}">${body}</g>`
const tilt=(angle,body)=>group('rotate('+angle+' 320 200)',body)
const label=(x,y,text,size,color)=>`<text x="${x}" y="${y}" font-family="Georgia,serif" font-size="${size}" font-weight="bold" text-anchor="middle" fill="${color}">${text}</text>`
const grid=(color)=>`<g opacity=".15">${repeat(15,i=>line('M'+i*48+' 0v400 M0 '+i*48+'h640',color,2))}</g>`
const clouds=(c)=>repeat(3,i=>group('translate('+[30,385,490][i]+' '+[117,64,140][i]+')',path('M0 0q7-22 32-19q22-50 61 1q26-7 38 18Z',c)))
const stars=repeat(42,i=>circle((i*179)%641,(i*i*73+17)%345,i%3+1,cream))
const hills=(a,b)=>path('M0 270L84 221L166 235L295 141L360 188L439 121L590 240L640 199V400H0Z',a)+path('M0 258Q120 222 295 304T640 228V400H0Z',b)
function cover(repo,bg,art){
 writeFileSync('public/thumbs/'+repo+'.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">${box(0,0,640,400,bg)}${art}</svg>\n`)
}
const tower=x=>group('translate('+x+' 0)',box(-22,122,44,165,'#a24639')+box(-15,122,30,165,'#da7146')+path('M-25 122Q-33 95 0 79Q33 95 25 122Z','#22665f')+line('M0 68v17m-5-12h10',ink,3)+box(-5,145,10,26,ink,5)+circle(0,192,10,cream))
cover('munich-deals','#ffce91',circle(462,151,82,gold)+clouds(cream)+hills('#dd9987','#874f67')+tower(168)+tower(233)+path('M188 275V184H320L389 270Z','#974037')+repeat(10,i=>group('translate('+i*72+' '+(228+i%3*17)+')',box(0,0,72,200,[cream,'#f1ac63','#e28466'][i%3])+path('M-4 0L36 -44L76 0Z',ink)+repeat(6,j=>box(10+j%3*21,13+Math.floor(j/3)*36,10,21,ink))))+box(0,330,640,70,ink)+group('rotate(16 462 225)',path('M384 116H540V306L462 360L384 306Z',red)+circle(462,318,12,cream)+label(462,261,'%',105,cream)))
cover('munich-travel-deals','#78bbcc',circle(468,106,65,'#ffeeae')+clouds('#ffe9cc')+hills('#557594','#274366')+path('M0 294Q168 242 344 310T640 269V400H0Z','#347e86')+repeat(10,i=>box(290+i*21,323+i%4*13,57,3,'#8dc6c2'))+group('translate(117 139) rotate(-17)',path('M0 0L51 1L98 35H291Q351 36 360 62L303 73H65Z',cream)+path('M99 35L52-28H96L218 35Z',red)+path('M128 65L52 167H99L249 65Z','#f77742')+repeat(9,i=>circle(113+i*21,50,5,ink))))
cover('cryptopulse-bot',ink,grid(cream)+path('M0 324L73 262L119 292L233 178L331 235L401 141L461 180L640 44V400H0Z','#334166')+line('M-5 324L73 262L119 292L233 178L331 235L401 141L461 180L650 36',mint,9)+repeat(9,i=>box(i*78,359-i%4*15,31,100,blue))+tilt(-14,circle(324,209,127,'#b44b35')+circle(320,196,127,gold)+circle(320,196,110,red)+circle(320,196,102,'#ffb03d')+label(320,254,'₿',165,ink)))
const note=(color,symbol)=>box(115,94,410,212,color,14)+box(127,106,386,188,ink,8)+box(131,110,378,180,color,6)+repeat(4,i=>circle(158+i%2*324,140+Math.floor(i/2)*120,14,ink))+circle(320,200,76,cream)+label(320,236,symbol,106,ink)
cover('rial-price-bot','#46396c',stars+tilt(-16,note(gold,'€'))+tilt(11,note(mint,'$'))+group('translate(120 255)',circle(0,0,67,red)+line('M-33 -12h66l-16 -16 M33 12h-66l16 16',cream,8)))
const wheel=x=>circle(x,259,81,ink)+circle(x,259,70,'#ffdd9c')+repeat(10,i=>group('rotate('+i*36+' '+x+' 259)',line('M'+x+' 259v-69','#a6816b',2)))+circle(x,259,8,ink)
cover('kleinanzeigen-crawler','#ffb380',circle(452,102,71,cream)+hills('#de856f','#9a4c55')+box(0,339,640,61,ink)+wheel(163)+wheel(466)+line('M163 259L253 146L312 259H163M312 259L418 142H253M466 259L405 107H447',red,12)+line('M253 146L234 108M205 108H256M408 107H450Q483 110 461 134',ink,12)+circle(312,259,25,ink)+line('M312 259l22 21h18',cream))
cover('PantryPlanner','#a4cfad',grid(ink)+circle(320,210,172,'#437973')+circle(320,198,172,cream)+circle(320,198,139,'#f6d69d')+repeat(7,i=>group('rotate('+i*51+' 320 198)',path('M320 202Q254 158 286 81Q369 102 320 202Z',i%2?'#347b5c':'#609742')+line('M320 200L292 97',mint,3)))+repeat(3,i=>group('rotate('+i*120+' 320 198)',circle(320,127,45,red)+circle(320,127,31,'#cb3e2f')+repeat(5,j=>group('rotate('+j*72+' 320 127)',circle(320,108,4,gold)))))+circle(320,198,49,cream)+circle(320,198,27,gold))
const badge=(color)=>box(129,84,382,232,color,20)+circle(232,193,75,ink)+circle(232,170,28,cream)+path('M178 233Q232 153 286 233Q232 289 178 233Z',cream)+repeat(3,i=>box(335,153+i*39,[127,94,110][i],12,ink,6))
cover('ContactManager','#6e82b3',grid(cream)+tilt(-11,badge(red))+tilt(9,badge(gold))+badge(cream)+box(297,57,46,57,ink,9)+circle(320,80,10,cream))
function plot(values,color){
 return repeat(values.length,i=>box(108+i*63,299-values[i],40,values[i],i===values.length-1?red:color,5))
}
cover('DotnetMappersBenchmark','#253856',grid(cream)+plot([72,127,86,195,146,238,172],mint)+line('M78 40V320H580',cream)+repeat(7,i=>box(108+i*63,337,40,6,gold,3)))
cover('myfi','#f8ca8b',circle(179,142,91,'#ffefbf')+hills('#dd8770','#a4515d')+path('M0 333Q231 268 640 303V400H0Z',ink)+repeat(3,i=>group('translate('+(136+139*i)+' 0)',repeat(3+i*3,j=>box(0,296-j*20,111,19,gold,8)+box(8,307-j*20,94,6,'#dd813c',3))))+line('M117 195L239 104L306 141L446 46M400 48L446 46L439 90',ink,11))
cover('DotnetMappersSourceGeneratorsBenchmark','#383362',stars+repeat(3,i=>line('M185 '+(97+i*103)+'H245L359 '+(303-i*103)+'H448',i===1?gold:mint,9))+repeat(3,i=>box(75,69+i*103,125,56,cream,12)+box(435,69+i*103,125,56,[red,gold,mint][i],12))+circle(318,200,67,ink)+path('M334 146L279 209H312L302 257L357 188H324Z',gold))
cover('CalculatorTestExamples','#f0744d',grid(cream)+tilt(-9,box(180,30,280,356,ink,26)+box(180,17,280,356,cream,26)+box(201,40,238,81,'#7ec8a4',11)+label(320,99,'5 + 7',52,ink)+repeat(12,i=>box(202+i%4*61,144+Math.floor(i/4)*70,51,60,i%4===3?red:ink,9)+label(228+i%4*61,184+Math.floor(i/4)*70,'789+456−123='[i],30,cream)))+circle(485,277,66,'#306659')+line('M451 280l26 24l42-51',cream,12))
