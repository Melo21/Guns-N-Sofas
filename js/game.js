/* ---------- game: score, grades, stars, mastery, XP, levels, venues, missions ---------- */
const GM=Object.assign({xp:0,songs:{},day:{last:null,count:0},m:null,venue:null},store.get('ss-game',{}));
const saveGame=()=>store.set('ss-game',GM);
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>ymd(new Date());
const yesterday=()=>{const d=new Date();d.setDate(d.getDate()-1);return ymd(d)};

/* ---- levels and venues ---- */
const levelXp=L=>75*(L-1)*L;                 // 0, 150, 450, 900, 1500, ...
function levelOf(xp){let L=1;while(xp>=levelXp(L+1))L++;return L}
const VENUES=[
  {id:'living',name:'Living Room',lvl:1,title:'Couch Strummer'},
  {id:'garage',name:'Garage',lvl:3,title:'Garage Rocker'},
  {id:'cafe',name:'Coffee Shop',lvl:5,title:'Open Mic Regular'},
  {id:'backyard',name:'Backyard Party',lvl:7,title:'Party Starter'},
  {id:'bar',name:'Corner Bar',lvl:10,title:'House Band'},
  {id:'theater',name:'Theater',lvl:14,title:'Headliner'},
  {id:'arena',name:'Arena',lvl:18,title:'Couch Rockstar'}];
const unlockedVenues=()=>VENUES.filter(v=>levelOf(GM.xp)>=v.lvl);
const titleOf=L=>[...VENUES].reverse().find(v=>L>=v.lvl).title;
function currentVenue(){const u=unlockedVenues();return u.find(v=>v.id===GM.venue)||u[u.length-1]}
function applyVenue(){const v=currentVenue().id;['#tv','#pv'].forEach(s=>{const el=$(s);if(el)el.dataset.venue=v})}

function addXp(n,why){if(!n)return;const before=levelOf(GM.xp);GM.xp+=n;saveGame();const after=levelOf(GM.xp);
  if(after>before){const nv=VENUES.find(v=>v.lvl===after);
    celebrate(`Level ${after}! ${titleOf(after)}`+(nv?` · New venue: ${nv.name}`:''));if(nv){GM.venue=nv.id;saveGame();applyVenue()}}
  paintPlayer()}

/* ---- day streak ---- */
function markPracticeDay(){const t=today();if(GM.day.last===t)return;
  GM.day.count=GM.day.last===yesterday()?GM.day.count+1:1;GM.day.last=t;saveGame()}
const dayStreak=()=>(GM.day.last===today()||GM.day.last===yesterday())?GM.day.count:0;

/* ---- daily missions ---- */
const MISSIONS=[
  {id:'rounds',text:'Play 3 full rounds of any song',goal:3,xp:60},
  {id:'newsong',text:'Play a round of a song you have never played',goal:1,xp:80},
  {id:'streak',text:'Hit a 16-strum streak with Listen on',goal:16,xp:100},
  {id:'speed',text:'Speed up on any song',goal:1,xp:60},
  {id:'stars3',text:'Earn 3 stars or more on a song',goal:1,xp:120},
  {id:'drill',text:'Finish a one-minute chord change drill',goal:1,xp:50},
  {id:'tv',text:'Play a round in TV mode',goal:1,xp:50},
  {id:'easy',text:'Play 2 rounds of Easy songs',goal:2,xp:50},
  {id:'listen',text:'Play a full round with Listen on',goal:1,xp:70}];
function todaysMissions(){const t=today();
  if(!GM.m||GM.m.date!==t){let seed=[...t].reduce((a,c)=>a*31+c.charCodeAt(0)>>>0,7);const pool=[...MISSIONS],pick=[];
    while(pick.length<3){seed=(seed*1103515245+12345)>>>0;pick.push(pool.splice(seed%pool.length,1)[0].id)}
    GM.m={date:t,ids:pick,p:{},done:{}};saveGame()}
  return GM.m.ids.map(id=>({...MISSIONS.find(x=>x.id===id),p:GM.m.p[id]||0,done:!!GM.m.done[id]}))}
function missionProgress(id,val,mode){const list=todaysMissions(),m=list.find(x=>x.id===id);if(!m||m.done)return;
  const cur=GM.m.p[id]||0,next=mode==='max'?Math.max(cur,val):cur+val;GM.m.p[id]=Math.min(m.goal,next);
  if(GM.m.p[id]>=m.goal){GM.m.done[id]=true;saveGame();toast(`Mission complete: ${m.text} · +${m.xp} XP`);addXp(m.xp)}else saveGame();
  paintMissions()}

/* ---- per-song records and mastery ---- */
const rec=id=>GM.songs[id]||(GM.songs[id]={acc:0,stars:0,score:0,grade:null,plays:0});
function mastery(s){const r=GM.songs[s.id];const acc=r?r.acc:0;
  const cap=tempoCap(s),bt=bestTempo[s.id]||0,tp=bt?Math.max(0,Math.min(1,(bt-s.bpm[0]+5)/(cap-s.bpm[0]+5))):0;
  return Math.round(100*(0.6*acc+0.4*tp))}
function ring(pct,size=40,label=true){const r=(size-6)/2,c=2*Math.PI*r,off=c*(1-pct/100);
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Mastery ${pct}%"><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="var(--line)" stroke-width="4"/>
   <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="var(--hot)" stroke-width="4" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 ${size/2} ${size/2})"/>
   ${label?`<text x="50%" y="52%" dominant-baseline="middle" text-anchor="middle" font-size="${size*.3}" font-weight="800" fill="var(--ink)">${pct}</text>`:''}</svg>`}
const starsHtml=(n,max=5)=>`<span class="stars" aria-label="${n} of ${max} stars">${'★'.repeat(n)}<span class="off">${'★'.repeat(max-n)}</span></span>`;

/* ---- scoring during a round (Listen mode) ---- */
const SC={score:0,maxStreak:0};
function gameBeat(kind){if(kind==='miss')return;const mult=1+Math.min(3,Math.floor(CO.streak/8));
  SC.score+=(kind==='ok'?100:40)*mult;SC.maxStreak=Math.max(SC.maxStreak,CO.streak);
  if(CO.streak>=16)missionProgress('streak',CO.streak,'max')}
const multNow=()=>1+Math.min(3,Math.floor(CO.streak/8));
function gameRoundReset(){SC.score=0;SC.maxStreak=0}

/* called at the end of every round, before stats reset */
function gameRound(r,sped){
  const s=P.song;if(!s)return;const R=rec(s.id),firstPlay=R.plays===0;R.plays++;markPracticeDay();
  missionProgress('rounds',1);if(s.level==='easy')missionProgress('easy',1);if(firstPlay)missionProgress('newsong',1);if(TV.open)missionProgress('tv',1);
  if(sped)missionProgress('speed',1);
  let xp=20,result=null;
  const whole=P.loop===null;
  if(CO.listen&&r.beats>=4){
    const acc=r.ontime/r.beats,ch=r.checks?r.chordsOk/r.checks:null,comb=ch==null?acc:0.7*acc+0.3*ch;
    const stars=comb>=.95?5:comb>=.88?4:comb>=.78?3:comb>=.65?2:1,grade=comb>=.95?'S':comb>=.88?'A':comb>=.78?'B':comb>=.65?'C':'D';
    xp+=10+r.ontime;missionProgress('listen',whole?1:0);
    const newStars=whole?Math.max(0,stars-R.stars):0;
    if(whole){R.acc=Math.max(R.acc,comb);if(stars>R.stars)R.stars=stars;if(SC.score>R.score){R.score=SC.score;R.grade=grade}}
    if(newStars)xp+=30*newStars;if(stars>=3&&whole)missionProgress('stars3',1);
    result={grade,stars,acc:Math.round(acc*100),ch:ch==null?null:Math.round(ch*100),score:SC.score,maxStreak:SC.maxStreak,whole,newBest:whole&&SC.score>=R.score&&SC.score>0};
  }
  saveGame();addXp(xp);showResults(result,xp,s);gameRoundReset();
}

/* ---- results card ---- */
let resTimer=0;
function showResults(res,xp,s){const el=$('#results');if(!el)return;
  el.innerHTML=res?`<button class="res-x" aria-label="Close">✕</button><div class="res-grade g-${res.grade}">${res.grade}</div>
    <div class="res-body"><b>${res.whole?'Round complete':'Section complete'}</b>${starsHtml(res.stars)}
    <span class="res-stats">${res.score.toLocaleString()} pts · ${res.acc}% on time${res.ch!=null?` · chords ${res.ch}%`:''} · best streak ${res.maxStreak}</span>
    <span class="res-xp">+${xp} XP${res.newBest?' · New best score!':''}</span></div>`
   :`<button class="res-x" aria-label="Close">✕</button><div class="res-grade g-none">✓</div><div class="res-body"><b>Round complete</b>
    <span class="res-stats">${s.title} at ${P.bpm} bpm</span><span class="res-xp">+${xp} XP · Turn on Listen to earn stars</span></div>`;
  el.hidden=false;el.classList.remove('show');void el.offsetWidth;el.classList.add('show');
  el.querySelector('.res-x').onclick=()=>{el.classList.remove('show');el.hidden=true};
  clearTimeout(resTimer);resTimer=setTimeout(()=>{el.classList.remove('show');setTimeout(()=>{el.hidden=true},300)},7000)}
function celebrate(msg){const el=$('#celebrate');if(!el)return toast(msg);el.innerHTML=`<div class="cel-card"><span class="cel-burst" aria-hidden="true"></span><b>${msg}</b></div>`;
  el.hidden=false;el.classList.remove('show');void el.offsetWidth;el.classList.add('show');setTimeout(()=>{el.classList.remove('show');setTimeout(()=>{el.hidden=true},400)},3200)}

/* ---- player card on the home screen ---- */
function playerCard(){const L=levelOf(GM.xp),lo=levelXp(L),hi=levelXp(L+1),pct=Math.round(100*(GM.xp-lo)/(hi-lo)),v=currentVenue(),ds=dayStreak();
  const nextV=VENUES.find(x=>x.lvl>L);
  return `<section class="hero" aria-label="Your progress">${roomScene()}
   <div class="hero-in"><p class="hello">${greeting()}</p>
    <div class="lvl-row"><span class="lvl-badge">${L}</span><div class="lvl-txt"><b>${titleOf(L)}</b><span>Playing in the ${v.name}</span></div>
     ${ds?`<span class="daystreak" title="Practice days in a row">🔥 ${ds} day${ds===1?'':'s'}</span>`:''}</div>
    <div class="xpbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Progress to level ${L+1}"><i style="width:${pct}%"></i></div>
    <span class="xp-txt">${GM.xp-lo} / ${hi-lo} XP to level ${L+1}${nextV?` · ${nextV.name} unlocks at level ${nextV.lvl}`:''}</span></div></section>`}
function greeting(){const h=new Date().getHours();return h<5?'Late night jam?':h<12?'Good morning, rockstar':h<17?'Good afternoon, rockstar':'Good evening, rockstar'}
function missionsCard(){const list=todaysMissions(),done=list.filter(m=>m.done).length;
  return `<section class="missions card-sec" id="missions"><div class="sec-h"><h2 class="sh">Today's missions</h2><span class="muted small">${done} of 3 done</span></div>
   ${list.map(m=>`<div class="mission ${m.done?'done':''}"><span class="mcheck" aria-hidden="true">${m.done?'✓':''}</span><div class="mtxt"><span>${m.text}</span>
    <div class="mbar"><i style="width:${Math.round(100*m.p/m.goal)}%"></i></div></div><span class="mxp">+${m.xp}</span></div>`).join('')}</section>`}
function paintMissions(){const el=$('#missions');if(el)el.outerHTML=missionsCard()}
function paintPlayer(){const el=document.querySelector('.hero');if(el)el.outerHTML=playerCard()}

/* ---- illustrations ---- */
function roomScene(){return `<svg class="room" viewBox="0 0 400 150" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
  <rect width="400" height="150" fill="var(--wall)"/>
  <g class="win"><rect x="36" y="22" width="78" height="62" rx="6" fill="var(--sky)"/><circle cx="92" cy="40" r="9" fill="var(--orb)"/>
   <path d="M75 22v62M36 53h78" stroke="var(--frame)" stroke-width="4"/><rect x="36" y="22" width="78" height="62" rx="6" fill="none" stroke="var(--frame)" stroke-width="5"/></g>
  <ellipse cx="318" cy="56" rx="70" ry="52" fill="var(--glow)"/>
  <path d="M318 46v84" stroke="var(--wood)" stroke-width="4"/><path d="M300 46h36l-8-22h-20z" fill="var(--shade)"/><ellipse cx="318" cy="132" rx="16" ry="4" fill="var(--wood)"/>
  <rect x="0" y="128" width="400" height="22" fill="var(--floor)"/><ellipse cx="200" cy="140" rx="120" ry="9" fill="var(--rug)"/>
  <g class="sofa"><rect x="140" y="84" width="130" height="32" rx="12" fill="var(--sofa)"/><rect x="128" y="100" width="154" height="30" rx="12" fill="var(--sofa)"/>
   <rect x="120" y="94" width="24" height="38" rx="10" fill="var(--sofa2)"/><rect x="266" y="94" width="24" height="38" rx="10" fill="var(--sofa2)"/>
   <rect x="150" y="104" width="54" height="14" rx="6" fill="var(--sofa2)"/><rect x="206" y="104" width="54" height="14" rx="6" fill="var(--sofa2)"/>
   <rect x="134" y="128" width="6" height="8" fill="var(--wood)"/><rect x="270" y="128" width="6" height="8" fill="var(--wood)"/></g>
  <g class="guitar" transform="rotate(-14 362 110)"><rect x="358" y="52" width="6" height="46" rx="2" fill="var(--wood)"/><rect x="355" y="46" width="12" height="10" rx="2" fill="var(--wood)"/>
   <ellipse cx="361" cy="108" rx="15" ry="13" fill="var(--hot)"/><ellipse cx="361" cy="124" rx="18" ry="14" fill="var(--hot)"/><circle cx="361" cy="112" r="4.5" fill="var(--wall)"/></g>
 </svg>`}
const ART_PAL=[['#E0A33A','#7A3E2B'],['#7FAF8F','#2E4A43'],['#C9706A','#3D2C4E'],['#5E8FB0','#22324A'],['#D98B3C','#3A3F2E'],['#B48BC7','#3A2B45'],['#E6C15A','#5A3A2A'],['#6FB2A6','#2D3B5A']];
function art(s,size=56){let h=0;for(const ch of s.id)h=(h*33+ch.charCodeAt(0))>>>0;const [a,b]=ART_PAL[h%ART_PAL.length],kind=(h>>3)%4,id='a'+(h%99999);
  const words=s.title.replace(/\(.*?\)/g,'').split(/\s+/).filter(w=>/^[A-Za-z0-9]/.test(w)),ini=(words[0]?words[0][0]:'?')+(words[1]?words[1][0]:'');
  const pat=kind===0?`<g opacity=".35">${[0,1,2,3,4,5].map(i=>`<rect x="${-10+i*14}" y="-10" width="6" height="80" fill="${a}" transform="rotate(30 28 28)"/>`).join('')}</g>`
   :kind===1?`<g opacity=".5">${[44,34,24,14].map(r=>`<circle cx="56" cy="56" r="${r}" fill="none" stroke="${a}" stroke-width="3"/>`).join('')}</g>`
   :kind===2?`<g opacity=".45">${[0,1,2,3].map(r=>[0,1,2,3].map(c=>`<circle cx="${7+c*14}" cy="${7+r*14}" r="3" fill="${a}"/>`).join('')).join('')}</g>`
   :`<path d="M0 40 Q14 28 28 40 T56 40 V56 H0Z" fill="${a}" opacity=".6"/><path d="M0 48 Q14 38 28 48 T56 48 V56 H0Z" fill="${a}" opacity=".5"/>`;
  return `<svg class="art" width="${size}" height="${size}" viewBox="0 0 56 56" aria-hidden="true"><defs><clipPath id="${id}"><rect width="56" height="56" rx="10"/></clipPath></defs>
   <g clip-path="url(#${id})"><rect width="56" height="56" fill="${b}"/>${pat}</g><text x="28" y="31" dominant-baseline="middle" text-anchor="middle" font-family="var(--display)" font-weight="800" font-size="${ini.length>1?20:24}" fill="#fff">${ini}</text></svg>`}

/* ---- venue picker (Settings) ---- */
function venuePicker(){const L=levelOf(GM.xp),cur=currentVenue().id;
  return `<div class="venues">${VENUES.map(v=>{const open=L>=v.lvl;return `<button class="venue v-${v.id} ${cur===v.id?'on':''}" data-venue="${v.id}" ${open?'':'disabled'} aria-pressed="${cur===v.id}">
   <span class="vname">${v.name}</span><span class="vlvl">${open?(cur===v.id?'Playing here':'Unlocked'):'Level '+v.lvl}</span></button>`}).join('')}</div>`}
function bindVenuePicker(){document.querySelectorAll('.venue[data-venue]').forEach(b=>b.onclick=()=>{GM.venue=b.dataset.venue;saveGame();applyVenue();
  document.querySelectorAll('.venue[data-venue]').forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on);if(!x.disabled)x.querySelector('.vlvl').textContent=on?'Playing here':'Unlocked'});toast('Venue: '+currentVenue().name)})}
