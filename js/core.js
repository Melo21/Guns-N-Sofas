const SHAPES=STRUM_DATA.shapes;
const SONGS=STRUM_DATA.songs;

const STD=[82.41,110,146.83,196,246.94,329.63];
const $=s=>document.querySelector(s);
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let statuses=store.get('ss-status',{});
const uniq=a=>[...new Set(a)];
const songChords=s=>uniq(s.sections.flatMap(x=>x.bars.flat()));
let barreLvl=store.get('ss-barre',{});
const lvlOf=s=>barreLvl[s.id]||'easy';
const shapeOf=(s,c)=>(s&&s.barre&&s.barre[c])?s.barre[c][lvlOf(s)][1]:((s&&s.shapes&&s.shapes[c])||SHAPES[c]);
const shapeName=(s,c)=>(s&&s.barre&&s.barre[c])?s.barre[c][lvlOf(s)][0]:c;
const STATUS={none:'Not started',learning:'Learning',got:'Can play'};

function diagram(shape){
  const W=78,H=86,x0=16,y0=18,sw=10.4,fh=13;
  const fr=[...shape].map(ch=>/\d/.test(ch)?+ch:null),pos=fr.filter(f=>f>0),mn=pos.length?Math.min(...pos):1,mx=pos.length?Math.max(...pos):1;
  const base=mx>5?mn:1,Y=f=>y0+(f-base+.5)*fh;
  let o=`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">`;
  if(base===1)o+=`<rect x="${x0}" y="${y0-3}" width="${sw*5}" height="3" fill="currentColor"/>`;
  else o+=`<text x="${x0-4}" y="${y0+fh*.5+3}" font-size="9" text-anchor="end" fill="currentColor">${base}fr</text>`;
  for(let i=0;i<6;i++)o+=`<line x1="${x0+i*sw}" y1="${y0}" x2="${x0+i*sw}" y2="${y0+fh*5}" stroke="currentColor" stroke-opacity=".5"/>`;
  for(let f=0;f<=5;f++)o+=`<line x1="${x0}" y1="${y0+f*fh}" x2="${x0+sw*5}" y2="${y0+f*fh}" stroke="currentColor" stroke-opacity=".35"/>`;
  if(fr[5]===mn&&mn>0){let L=5;for(let i=5;i>=0;i--){if(fr[i]===null||fr[i]===0)break;if(fr[i]===mn)L=i}
    if(L<5)o+=`<rect x="${x0+L*sw-4.4}" y="${Y(mn)-4.4}" width="${(5-L)*sw+8.8}" height="8.8" rx="4.4" fill="currentColor"/>`}
  [...shape].forEach((ch,i)=>{const x=x0+i*sw;
    if(ch==='x')o+=`<text x="${x}" y="${y0-7}" font-size="9" text-anchor="middle" fill="currentColor" fill-opacity=".6">×</text>`;
    else if(ch==='0')o+=`<circle cx="${x}" cy="${y0-9}" r="3" fill="none" stroke="currentColor"/>`;
    else o+=`<circle cx="${x}" cy="${Y(+ch)}" r="4.4" fill="currentColor"/>`;});
  return o+'</svg>';
}
/* ---------- line icons (replace emoji and text glyphs) ---------- */
const svgI=(d,fill)=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${fill?`<path d="${d}" fill="currentColor"/>`:`<path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`}</svg>`;
const IC={
  play:svgI('M7.5 4.8v14.4a.8.8 0 0 0 1.2.7l11.6-7.2a.8.8 0 0 0 0-1.4L8.7 4.1a.8.8 0 0 0-1.2.7z',1),
  pause:svgI('M7 4.5h3.2v15H7zM13.8 4.5H17v15h-3.2z',1),
  restart:svgI('M5 5v14M19 5.8v12.4a.7.7 0 0 1-1.1.6L9.4 12.6a.7.7 0 0 1 0-1.2l8.5-6.2a.7.7 0 0 1 1.1.6z'),
  mic:svgI('M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21'),
  speed:svgI('M3.5 17a8.5 8.5 0 1 1 17 0M12 17l4.2-5.2M7 17h.01M17 17h.01'),
  flame:svgI('M12 3.5c.6 3.4 4.5 5 4.5 9.6a4.5 4.5 0 0 1-9 0c0-2.2 1.3-3.4 1.9-4.7.9 1 1.4 1.9 1.5 2.9 1-1.9 1.6-4.6 1.1-7.8z'),
  check:svgI('M5 12.5l4.5 4.5L19 7'),
  x:svgI('M6 6l12 12M18 6 6 18'),
  expand:svgI('M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7'),
  metro:svgI('M9 3.5h6l3.5 17h-13zM12 15.5l5-9M8 15.5h8'),
  minus:svgI('M5 12h14'),plus:svgI('M12 5v14M5 12h14'),
  star:svgI('M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z',1),
};
function hydrateIcons(root=document){root.querySelectorAll('i[data-ic]').forEach(i=>{const k=i.dataset.ic;if(IC[k]){i.outerHTML=IC[k]}})}
document.addEventListener('DOMContentLoaded',()=>hydrateIcons());
