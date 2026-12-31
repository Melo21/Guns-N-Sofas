/* ---------- coach: rounds, speed-up, and listening feedback ---------- */
const CO={
  speedup:store.get('ss-speedup',true), every:3,
  roundsHere:0,           // full rounds finished at the current tempo
  listen:false,
  lat:0.05, offs:[],      // learned delay between a strum and the mic hearing it
  expected:[], onsets:[], // beats to judge, and strums the mic heard
  r:null,                 // stats for the round in progress
  streak:0, last:null     // last round summary
};
let MIC=null;
let bestTempo=store.get('ss-besttempo',{});
const newRound=()=>({beats:0,hits:0,ontime:0,checks:0,chordsOk:0,byChord:{},log:[]});
CO.r=newRound();

function tempoCap(s){return s.bpm[1]||Math.min(200,s.bpm[0]+40)}

/* ---- status line shown in the player bar, big view, and TV mode ---- */
function coachText(){
  if(!P.song)return '';
  const parts=[];
  if(CO.speedup){const cap=tempoCap(P.song);
    parts.push(P.bpm>=cap?`Top speed: ${P.bpm} bpm`:`Round ${Math.min(CO.roundsHere+1,CO.every)} of ${CO.every} at ${P.bpm} bpm`)}
  if(CO.listen){if(SC.score)parts.push(`${SC.score.toLocaleString()} pts${multNow()>1?' ×'+multNow():''}`);if(CO.r.beats)parts.push(`${Math.round(100*CO.r.ontime/CO.r.beats)}% on time`);if(CO.streak>=4)parts.push(`Streak ${CO.streak}`)}
  else if(CO.last&&CO.last.timing!=null)parts.push(`Last round ${CO.last.timing}% on time`);
  return parts.join(' · ');
}
function coachPaint(){const t=coachText();paintMic();['#coachStatus','#pvCoach','#tvCoach'].forEach(id=>{const el=document.querySelector(id);if(el)el.textContent=t});
  document.querySelectorAll('[data-listen]').forEach(b=>{b.setAttribute('aria-pressed',CO.listen||CO.want);b.classList.toggle('on',CO.listen||CO.want)});
  document.querySelectorAll('[data-speedup]').forEach(b=>{b.setAttribute('aria-pressed',CO.speedup);b.classList.toggle('on',CO.speedup)})}

function coachReset(){CO.heard=0;CO.roundsHere=0;CO.lastChord=null;CO.r=newRound();CO.streak=0;CO.expected=[];CO.onsets=[];gameRoundReset();coachPaint()}

/* ---- called by the player each time the song (or looped section) wraps around ---- */
function coachRound(){
  const s=P.song;if(!s)return;
  if(!bestTempo[s.id]||P.bpm>bestTempo[s.id]){bestTempo[s.id]=P.bpm;store.set('ss-besttempo',bestTempo)}
  CO.roundsHere++;
  const r=CO.r,timing=r.beats?Math.round(100*r.ontime/r.beats):null,chords=r.checks?Math.round(100*r.chordsOk/r.checks):null;
  CO.last={timing,chords};
  let msg='',sped=false;
  if(CO.listen&&timing!=null){
    msg=`Round done: ${timing}% on time`+(chords!=null?`, chords ${chords}%`:'');
    const weak=Object.entries(r.byChord).filter(([,v])=>v.n>=3&&v.ok/v.n<0.6).sort((a,b)=>a[1].ok/a[1].n-b[1].ok/b[1].n)[0];
    if(weak)msg+=`. Check your ${weak[0]} chord`;
  }
  if(CO.speedup&&CO.roundsHere>=CO.every){
    const cap=tempoCap(s),good=!CO.listen||timing==null||(timing>=80&&(chords==null||chords>=65));
    if(P.bpm>=cap){msg=msg||`You're at ${P.bpm} bpm, the top speed for this song`}
    else if(good){const nb=Math.min(cap,P.bpm+5);setBpm(nb);sped=true;msg=(msg?msg+'. ':'')+`Speeding up to ${nb} bpm`}
    else{msg+=`. Staying at ${P.bpm} bpm until you hit 80% on time`}
    CO.roundsHere=0;
  }
  if(msg)toast(msg);
  gameRound(r,sped);
  CO.r=newRound();
  document.querySelectorAll('.tvs.ok,.tvs.miss').forEach(e=>e.classList.remove('ok','miss'));
  coachPaint();
}

/* ---- the player tells the coach about each beat it schedules ---- */
function coachExpect(t,slot,d,chord,g){
  if(!CO.listen||d==='-')return;  // every strum in the pattern is judged, down and up, for the whole song
  const fb=P.flat.length?Math.floor(g/8)%P.flat.length:0,si=P.flat[fb]?P.flat[fb].si:0;
  const from=CO.lastChord,change=from!=null&&from!==chord;CO.lastChord=chord;
  CO.expected.push({t,chord,g,si,from:change?from:null,done:false});
  if(CO.rawExp){CO.rawExp.push(t);if(CO.rawExp.length>64)CO.rawExp.shift()}
}

/* ---- microphone ---- */
async function listenOn(){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.isSecureContext){
    toast('Listening needs the full app: melo21.github.io/guns-n-sofas');return false}
  try{
    const c=ac();if(c.state==='suspended')await c.resume();
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:clickOn(),noiseSuppression:false,autoGainControl:false}});
    const src=c.createMediaStreamSource(stream);
    // strum detection listens for the pick attack: a burst of 2 to 6 kHz, well above the 1050 and 1600 Hz click tones
    const hp=c.createBiquadFilter();hp.type='highpass';hp.frequency.value=2000;
    const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=6000;
    const an=c.createAnalyser();an.fftSize=256;
    const ch=c.createAnalyser();ch.fftSize=8192;ch.smoothingTimeConstant=0;
    const mute=c.createGain();mute.gain.value=0;
    src.connect(hp).connect(lp).connect(an);src.connect(ch);an.connect(mute);ch.connect(mute);mute.connect(c.destination);
    MIC={stream,an,ch,buf:new Float32Array(an.fftSize),hist:[],noise:0,prev:0,armed:true,lastOn:0,level:0,
      freq:new Float32Array(ch.frequencyBinCount),timer:setInterval(micPoll,8)};
    return true;
  }catch(e){toast(e&&e.name==='NotAllowedError'?'Microphone access was blocked. Allow it in your browser settings to use Listen.':'Could not start the microphone on this device.');return false}
}
function listenOff(){if(!MIC)return;clearInterval(MIC.timer);try{MIC.stream.getTracks().forEach(t=>t.stop())}catch(e){}MIC=null;paintMic()}
/* Listen is a sticky setting: once on, every press of Play starts the mic during the count-in */
CO.want=(()=>{try{return localStorage.getItem('ss-listen')==='1'}catch(e){return false}})();
function saveListenPref(){try{localStorage.setItem('ss-listen',CO.want?'1':'0')}catch(e){}}
async function enableListen(auto,resuming){
  if(CO.listen)return true;
  if(!(await listenOn())){if(auto){CO.want=false;saveListenPref();coachPaint()}return false}
  CO.listen=true;CO.expected=[];CO.onsets=[];CO.raw=[];CO.rawExp=[];
  if(!resuming){CO.r=newRound();CO.streak=0}
  if(!CO.calibrated){CO.offs=[];const c=ac();CO.lat=Math.min(0.6,(c.outputLatency||0)+(c.baseLatency||0)+0.02)}   // keep the learned speaker delay between songs
  const gs=$('#optStrum');const muted=gs&&gs.checked;if(muted)gs.checked=false;
  if(!auto)toast('Listen is on. The mic turns on while a song plays.');
  coachPaint();return true}
async function toggleListen(){
  if(CO.want||CO.listen){CO.want=false;saveListenPref();CO.listen=false;listenOff();coachPaint();toast('Listen is off');return}
  CO.want=true;saveListenPref();await enableListen(false)}
function autoListen(resuming){if(CO.want&&!CO.listen&&P.song)enableListen(true,resuming)}
/* the mic is only on while a song is playing */
function micPause(){if(CO.listen){CO.listen=false;CO.expected=[];CO.onsets=[];listenOff();coachPaint()}}

/* detect strums from the pick attack: the 2 to 6 kHz level jumps well above where it was 40 ms ago.
   This works even while the last chord is still ringing, so fast strumming and up-strums are heard. */
function micPoll(){
  if(!MIC)return;const c=ac(),now=c.currentTime,b=MIC.buf;MIC.an.getFloatTimeDomainData(b);
  let e2=0;for(let i=0;i<b.length;i++)e2+=b[i]*b[i];const e=Math.sqrt(e2/b.length);
  const h=MIC.hist,base=h.length?Math.min(...h.slice(-5)):e;
  MIC.noise=!MIC.noise?e:(e<MIC.noise?e:MIC.noise*1.00008);       // quiet-room level, rises slowly
  if(e>base*1.55&&e>MIC.noise*2.5&&e>1e-4&&MIC.armed&&now-MIC.lastOn>0.07){
    MIC.lastOn=now;MIC.armed=false;const t=now-(b.length/c.sampleRate)/2;CO.onsets.push(t);setTimeout(()=>chordCheck(t),140);micFlash()}
  if(e<MIC.prev)MIC.armed=true;
  MIC.prev=e;h.push(e);if(h.length>20)h.shift();
  MIC.level=Math.max(MIC.noise?Math.min(1,Math.max(0,20*Math.log10(e/MIC.noise)/30)):0,MIC.level*0.92);
  if(P.playing&&CO.listen)judge(now);
}

/* match heard strums to expected beats */
function judge(now){
  const W=0.13;
  if(CO.onsets.length&&CO.raw){CO.raw.push(...CO.onsets);if(CO.raw.length>64)CO.raw.splice(0,CO.raw.length-64);calibrate()}
  for(const t of CO.onsets.splice(0)){
    let best=null,bd=1;
    for(const x of CO.expected){if(x.done)continue;const d=Math.abs(t-CO.lat-x.t);if(d<bd){bd=d;best=x}}
    if(best&&bd<W){best.done=true;best.heard=t;const off=t-best.t;
      CO.offs.push(off);if(CO.offs.length>24)CO.offs.shift();
      if(CO.offs.length>=6){const m=[...CO.offs].sort((a,b)=>a-b)[CO.offs.length>>1];CO.lat=Math.max(0,Math.min(0.7,m))}
      const err=Math.abs(off-CO.lat),ok=err<0.075;
      CO.r.beats++;CO.r.hits++;if(ok){CO.r.ontime++;CO.streak++}else CO.streak=0;
      gameBeat(ok?'ok':'late');mark(best.g,ok?'ok':'late');
      CO.r.log.push({si:best.si,chord:best.chord,from:best.from,k:ok?'ok':off-CO.lat<0?'early':'late'});
    }
  }
  for(const x of CO.expected){if(!x.done&&now>x.t+CO.lat+W+0.03){x.done=true;if(!CO.calibrated&&CO.raw&&CO.raw.length<6)continue;CO.r.beats++;CO.streak=0;mark(x.g,'miss');CO.r.log.push({si:x.si,chord:x.chord,from:x.from,k:'miss'})}}
  CO.expected=CO.expected.filter(x=>!x.done||now-x.t<2);
  coachPaint();
}
function mark(g,kind){
  if(g==null)return;
  const cls=kind==='ok'?'ok':'miss';
  if(TV.open&&TV.L){const p=((g%TV.L)+TV.L)%TV.L;document.querySelectorAll(`.tvs[data-g="${p}"],.tvs[data-g="${p+TV.L}"]`).forEach(e=>{e.classList.remove('ok','miss');e.classList.add(cls)})}
  const flash=sel=>{const el=document.querySelector(sel);if(!el)return;el.classList.remove('judge-ok','judge-miss');void el.offsetWidth;el.classList.add(kind==='ok'?'judge-ok':'judge-miss')};
  flash('#tvHit');flash('#pvJudge');flash('#coachStatus');
}

/* check which chord was strummed from its pitch content */
const CHROMA_T={};
function chordTemplate(shape,capo){const k=shape+'|'+capo;if(CHROMA_T[k])return CHROMA_T[k];
  const v=new Array(12).fill(0);[...shape].forEach((ch,i)=>{if(ch==='x')return;const m=OPEN_MIDI[i]+(+ch)+capo;v[m%12]+=1});
  const n=Math.hypot(...v)||1;return CHROMA_T[k]=v.map(x=>x/n)}
function chordCheck(t){
  if(!MIC||!CO.listen||!P.song)return;
  const x=CO.expected.find(e=>e.heard===t);if(!x)return;   // only strums that matched a beat
  const c=ac(),f=MIC.freq;MIC.ch.getFloatFrequencyData(f);
  const hz=c.sampleRate/MIC.ch.fftSize,chroma=new Array(12).fill(0);
  for(let i=Math.ceil(75/hz);i<Math.min(f.length,Math.floor(1300/hz));i++){const mag=Math.pow(10,f[i]/20);if(!isFinite(mag))continue;
    const midi=Math.round(69+12*Math.log2(i*hz/440));chroma[((midi%12)+12)%12]+=Math.sqrt(mag)}
  const n=Math.hypot(...chroma);if(!n)return;const v=chroma.map(a=>a/n);
  const s=P.song,score=ch=>{const tpl=chordTemplate(shapeOf(s,ch),s.capo);return tpl.reduce((a,b,i)=>a+b*v[i],0)};
  const cands=songChords(s),exp=score(x.chord),best=Math.max(...cands.map(score));
  const ok=exp>=best-0.04;
  CO.r.checks++;if(ok)CO.r.chordsOk++;
  const bc=CO.r.byChord[x.chord]||(CO.r.byChord[x.chord]={n:0,ok:0});bc.n++;if(ok)bc.ok++;
}

/* ---- controls ---- */
function bindCoachControls(){
  document.querySelectorAll('[data-listen]').forEach(b=>b.onclick=toggleListen);
  document.querySelectorAll('[data-speedup]').forEach(b=>b.onclick=()=>{CO.speedup=!CO.speedup;store.set('ss-speedup',CO.speedup);CO.roundsHere=0;coachPaint();
    toast(CO.speedup?`Speed-up on: +5 bpm every ${CO.every} rounds`:'Speed-up off')});
  coachPaint();
}

/* ---- end-of-round recap: up to three things to work on, most useful first ---- */
function roundRecap(r,s){
  const L=r.log||[];if(L.length<8)return [];
  const rate=a=>a.length?a.filter(x=>x.k==='ok').length/a.length:1,pc=x=>Math.round(100*x)+'%',all=rate(L),tips=[];
  // weakest section
  const secs={};L.forEach(x=>(secs[x.si]=secs[x.si]||[]).push(x));
  const keys=Object.keys(secs).filter(k=>secs[k].length>=4);
  if(keys.length>1){const w=keys.reduce((a,b)=>rate(secs[a])<=rate(secs[b])?a:b),wr=rate(secs[w]);
    if(wr<0.8&&wr<=all-0.1)tips.push({w:1-wr,t:`<b>${s.sections[w].name}</b> was your toughest part (${pc(wr)} on time). Pick it in the section menu to loop just that part.`})}
  // chord changes
  const ch=L.filter(x=>x.from),st=L.filter(x=>!x.from);
  if(ch.length>=3&&rate(ch)<=rate(st)-0.15){
    const pairs={};ch.forEach(x=>{const k=x.from+' to '+x.chord;(pairs[k]=pairs[k]||[]).push(x)});
    const wp=Object.keys(pairs).filter(k=>pairs[k].length>=2).sort((a,b)=>rate(pairs[a])-rate(pairs[b]))[0];
    tips.push({w:rate(st)-rate(ch)+0.1,t:`<b>Chord changes</b> are slowing you down: ${pc(rate(ch))} on time right after a change, ${pc(rate(st))} otherwise.${wp?` Hardest switch: ${wp}. Drill it in Practice, Chord changes.`:''}`})}
  // rushing or dragging
  const off=L.filter(x=>x.k==='early'||x.k==='late'),early=off.filter(x=>x.k==='early').length;
  if(off.length>=4&&off.length/L.length>=0.15){
    if(early/off.length>=0.65)tips.push({w:off.length/L.length,t:`<b>You're rushing.</b> Most off-beat strums came early. Relax and let the click lead.`});
    else if(early/off.length<=0.35)tips.push({w:off.length/L.length,t:`<b>You're dragging.</b> Most off-beat strums came late. Start moving to the next chord a little sooner.`})}
  // strums not heard
  const miss=L.filter(x=>x.k==='miss').length;
  if(miss/L.length>=0.2)tips.push({w:miss/L.length,t:`<b>${miss} strums weren't heard.</b> Strum through all the strings, or move the phone closer to the guitar.`});
  // chord sound
  const bc=Object.entries(r.byChord||{}).filter(([c,v])=>v.n>=3&&v.ok/v.n<0.6).sort((a,b)=>a[1].ok/a[1].n-b[1].ok/b[1].n)[0];
  if(bc)tips.push({w:0.3,t:`<b>${bc[0]}</b> didn't sound clean (${bc[1].ok} of ${bc[1].n}). Check your fingers against the chord diagram and let each string ring.`});
  tips.sort((a,b)=>b.w-a.w);
  if(!tips.length&&all>=0.9)tips.push({t:`<b>Clean round.</b> Ready for 5 bpm faster.`});
  return tips.slice(0,3).map(x=>x.t)}

/* ---- the on-air light: shows when the mic is on, how loud it hears you, and flashes on every strum it catches ---- */
let micRaf=0;
function paintMic(){const live=!!(CO.listen&&MIC),show=live||CO.want;
  document.querySelectorAll('.micbadge').forEach(el=>{el.hidden=!show;el.classList.toggle('live',live);
    el.querySelector('.mtxt').textContent=live?(CO.heard?`Listening · ${CO.heard} heard`:'Listening'):'Mic off until you press Play'});
  document.body.classList.toggle('mic-live',live);
  cancelAnimationFrame(micRaf);if(live){const loop=()=>{if(!MIC){paintMic();return}
    const v=Math.round(MIC.level*100);document.querySelectorAll('.micbadge .mmeter i').forEach(i=>i.style.width=v+'%');micRaf=requestAnimationFrame(loop)};loop()}}
function micFlash(){CO.heard=(CO.heard||0)+1;document.querySelectorAll('.micbadge.live .mtxt').forEach(t=>t.textContent=`Listening · ${CO.heard} heard`);document.querySelectorAll('.micbadge .mdot').forEach(d=>{d.classList.remove('hit');void d.offsetWidth;d.classList.add('hit')})}

/* Find the delay between the app's beat and the strums it hears, up to 0.7 s.
   Speakers on a TV, HDMI, casting, or Bluetooth can add a lot of delay; people strum to what they hear. */
function calibrate(){
  const R=CO.raw,E=CO.rawExp;if(R.length<6||E.length<6)return;
  if(CO.calibrated&&R.length%8&&R.length>8)return;            // after the first lock, re-check every 8 strums
  const bins=new Array(71).fill(0);
  for(const o of R)for(const e of E){const d=o-e;if(d>=-0.02&&d<=0.70)bins[Math.round((d+0.02)*100)]++}
  let bi=0;for(let i=1;i<bins.length;i++)if(bins[i]+(bins[i-1]||0)+(bins[i+1]||0)>bins[bi]+(bins[bi-1]||0)+(bins[bi+1]||0))bi=i;
  const score=bins[bi]+(bins[bi-1]||0)+(bins[bi+1]||0);
  if(score<Math.min(R.length,E.length)*0.4)return;
  const lag=bi/100-0.02;
  if(!CO.calibrated||Math.abs(lag-CO.lat)>0.05){CO.lat=Math.max(0,lag);CO.offs=[];
    if(!CO.calibrated&&lag>0.12)toast(`Synced to your speakers: they lag ${Math.round(lag*1000)} ms. Scoring adjusts for it.`)}
  CO.calibrated=true}
function clickOn(){const c=$('#optClick');return !c||c.checked}
function setClick(on){const c=$('#optClick');if(c)c.checked=on;try{localStorage.setItem('ss-click',on?'1':'0')}catch(e){}
  document.querySelectorAll('[data-click]').forEach(b=>{b.setAttribute('aria-pressed',on);b.classList.toggle('on',on)});
  if(CO.listen&&MIC){listenOff();listenOn().then(ok=>{if(!ok){CO.listen=false;coachPaint()}})}}   // restart the mic with the right echo setting
function bindClick(){const c=$('#optClick');if(!c)return;
  try{const v=localStorage.getItem('ss-click');if(v!==null)c.checked=v==='1'}catch(e){}
  c.onchange=()=>setClick(c.checked);
  document.querySelectorAll('[data-click]').forEach(b=>b.onclick=()=>{setClick(!clickOn());toast(clickOn()?'Click on':'Click off. Follow the chords on screen.')});
  setClick(c.checked)}
document.addEventListener('DOMContentLoaded',bindClick);
