// Fixed vector landscape. Seeded stars keep the same composition after every render.
let seed = 37
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
const stars = Array.from({length:155},(_,n)=>{
 const x=Math.floor(random()*1600),y=Math.floor(random()*500),r=random()*1.35+.3
 return n%15===0 ? `<path transform="translate(${x} ${y})" d="M0-6L1-1L5 0L1 1L0 6L-1 1L-5 0L-1-1Z"/>` : `<circle cx="${x}" cy="${y}" r="${r}" opacity="${.2+random()*.65}"/>`
}).join('')
export const sky = `<div class="sky" aria-hidden="true"><svg viewBox="0 0 1600 950" preserveAspectRatio="xMidYMid slice">
<defs>
 <linearGradient id="twilight" x2="0" y2="1"><stop stop-color="#0c1034"/><stop offset=".32" stop-color="#4141a3"/><stop offset=".54" stop-color="#ab74d5"/><stop offset=".63" stop-color="#ffc3ad"/><stop offset="1" stop-color="#3868cd"/></linearGradient>
 <radialGradient id="haze"><stop stop-color="#6dfaff" stop-opacity=".5"/><stop offset="1" stop-color="#2899ff" stop-opacity="0"/></radialGradient>
 <radialGradient id="halo"><stop stop-color="#fff3cf" stop-opacity=".8"/><stop offset=".33" stop-color="#ffbcdd" stop-opacity=".35"/><stop offset="1" stop-color="#ffaedf" stop-opacity="0"/></radialGradient>
 <linearGradient id="moon" x2=".25" y2="1"><stop stop-color="#fffef4"/><stop offset="1" stop-color="#ffcfde"/></linearGradient>
 <linearGradient id="rock" x2=".4" y2="1"><stop stop-color="#8177ef"/><stop offset=".56" stop-color="#3c43a9"/><stop offset="1" stop-color="#222a75"/></linearGradient>
 <linearGradient id="front" x2="0" y2="1"><stop stop-color="#35378a"/><stop offset="1" stop-color="#0a143a"/></linearGradient>
 <linearGradient id="snow" x2=".5" y2="1"><stop stop-color="#fbe2ff"/><stop offset=".6" stop-color="#aaa8ff"/><stop offset="1" stop-color="#7474ce" stop-opacity="0"/></linearGradient>
 <linearGradient id="lake" x2="0" y2="1"><stop stop-color="#d69cdd"/><stop offset=".24" stop-color="#8375db"/><stop offset="1" stop-color="#232877"/></linearGradient>
</defs>
<path fill="url(#twilight)" d="M0 0h1600v950H0z"/>
<ellipse cx="180" cy="340" rx="740" ry="410" fill="url(#haze)"/>
<g fill="white">${stars}</g>
<circle cx="1220" cy="306" r="355" fill="url(#halo)"/>
<circle cx="1220" cy="306" r="82" fill="url(#moon)"/>
<g fill="none" stroke="#fff" opacity=".23"><circle cx="1220" cy="306" r="100"/><circle cx="1220" cy="306" r="132" stroke-dasharray="1 6"/></g>
<path fill="#fff" opacity=".3" d="M971 385l185-6 41-5 202 5-213 6zm-919-53 121-7 220 6-160 4zm982 91 139-4 105 3-130 4z"/>
<path fill="#8f72c5" d="M0 520l206-101 90 57 107-28 121 70 220 52 143-73 149 20 84-48 61 20 191-97 138 64 90 11v259H0Z"/>
<path fill="#6154b4" d="M0 455L155 506 304 435 475 516 545 484 620 551 864 625 1039 518 1125 550 1268 478 1352 516 1500 392 1600 454V712H0Z"/>
<path fill="url(#rock)" d="M0 382L91 447 151 409 247 283 289 345 339 367 443 486 496 470 620 592 864 651 974 622 1130 534 1160 550 1270 492 1335 452 1378 456 1514 322 1600 392V721H0Z"/>
<path fill="url(#snow)" d="M247 283L289 345 339 367 443 486 337 422 351 450 287 372 299 426 260 360 199 473 230 359 151 409Z M1514 322L1600 392 1545 369 1573 418 1502 363 1462 440 1468 399 1432 444 1378 456Z"/>
<path fill="#232b80" opacity=".66" d="M247 283L174 486 105 556 151 409ZM287 372L365 502 391 570 327 488ZM1514 322L1473 465 1409 555 1429 477 1387 504Z"/>
<path fill="url(#lake)" d="M0 646H1600V950H0Z"/>
<path fill="url(#front)" d="M0 454L115 527 199 505 344 578 406 582 564 637 716 666 393 688 0 718ZM1600 434L1510 506 1465 498 1350 568 1280 562 1110 626 973 666 1600 708Z"/>
<path fill="#171f5b" d="M0 539l88 66 63-8 81 50 248 73 90 19L0 806ZM1600 581l-185 62-156 21-158 65 499 41Z"/>
<g fill="#f5d4ff" opacity=".32">${Array.from({length:90},()=>{let y=652+random()*295;return `<rect x="${320+random()*990}" y="${y}" width="${8+random()*86}" height="${random()*2+.3}" rx="1"/>`}).join('')}</g>
<path fill="#0c1338" d="M0 680L166 730 298 801 563 867 815 950H0ZM1600 659L1432 755 1358 765 1297 812 1157 841 920 950H1600Z"/>
</svg></div>`
export const ribbon = `<svg class="ribbon" viewBox="0 0 155 80" preserveAspectRatio="none" aria-hidden="true">${Array.from({length:15},(_,k)=>`<path fill="none" stroke="currentColor" stroke-width=".85" d="M0 ${80+k*2} C60 ${80-k*3} 76 ${-10+k*6} 160 ${30+k*2}"/>`).join('')}</svg>`
