/* Kingdom Guardians II — Canvas renderer and responsive controls */
(function boot(){
"use strict";
const {Game,T,E,U,D,MAPS,W,H}=TowerEngine;
const $=id=>document.getElementById(id),c=$("map"),ctx=c.getContext("2d");
let game=new Game(),selected=0,tab="tower",paused=false,speed=1,overlay="",last=performance.now(),acc=0,lastUi=0,dirty=true,toastTimer,visual=0;
const readBest=()=>{try{return Number(localStorage.getItem("kg2-best")||0)||0}catch{return 0}};
let best=readBest();
function toast(msg){$("toast").textContent=msg;$("toast").hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").hidden=true,1900)}
function act(fn,msg){if(fn()){dirty=true;refresh();return true}toast(msg||"현재 실행할 수 없어.");return false}
function changeSlot(delta){selected=(selected+delta+game.slots.length)%game.slots.length;tab="tower";dirty=true;refresh()}
function makeCard(label,description,price,icon,color,fn,disabled=false){const b=document.createElement("button");b.className="card";b.disabled=disabled;const i=document.createElement("span");i.className="icon";i.textContent=icon||"◆";i.style.color=color||"#9ae3ba";const copy=document.createElement("span"),name=document.createElement("b"),d=document.createElement("small"),p=document.createElement("span");name.textContent=label;d.textContent=description;copy.append(name,d);p.className="price";p.textContent=price||"";b.append(i,copy,p);b.addEventListener("click",fn);return b}
function button(label,fn,disabled=false){let b=document.createElement("button");b.textContent=label;b.disabled=disabled;b.onclick=fn;return b}
function renderPanel(){
const s=game.slots[selected],t=s.t,detail=$("detail"),cards=$("cards");detail.replaceChildren();cards.replaceChildren();
$("slotname").textContent=tab==="unit"?"전선 지원":t?T[t.key].name+" · Lv."+t.level:"빈 건설 지점";$("slotnum").textContent=tab==="unit"?game.units.length+"/12":"#"+String(selected+1).padStart(2,"0");
$("towerTab").setAttribute("aria-pressed",String(tab==="tower"));$("unitTab").setAttribute("aria-pressed",String(tab==="unit"));
let allowed=["prep","fight"].includes(game.phase)&&!overlay;
if(tab==="unit"){for(const [key,u] of Object.entries(U))cards.append(makeCard(u.name,"HP "+u.hp+" · 피해 "+u.dmg,u.cost+"G","♟",u.color,()=>act(()=>game.deploy(key),"전투 중 자금과 병력 한도를 확인해."),!allowed||game.phase!=="fight"||game.gold<u.cost||game.units.length>=12));return}
if(!t){for(const [key,d] of Object.entries(T))cards.append(makeCard(d.name,d.desc,d.cost+"G",d.icon,d.color,()=>act(()=>game.build(selected,key)),!allowed||game.gold<d.cost));return}
const d=T[t.key],info=document.createElement("p");info.textContent=d.desc+(d.dmg?" · 피해 "+Math.round(d.dmg*(1+(t.level-1)*.58)*game.power)+" · 사거리 "+(d.range+12*(t.level-1)):"");detail.append(info);
const actions=document.createElement("div");actions.className="actions";const cost=game.upgradeCost(selected);
actions.append(button(cost===null?"최대 레벨": "업그레이드 · "+cost+"G",()=>act(()=>game.upgrade(selected)),!allowed||cost===null||game.gold<cost));
if(d.dmg){const sel=document.createElement("select");sel.setAttribute("aria-label","공격 우선순위");for(const [value,label] of [["first","우선 공격: 선두"],["strong","우선 공격: 강한 적"],["near","우선 공격: 가까운 적"]]){const o=document.createElement("option");o.value=value;o.textContent=label;sel.append(o)}sel.value=t.mode;sel.disabled=!allowed;sel.onchange=()=>t.mode=sel.value;actions.append(sel)}
const sell=button("철거 · "+Math.floor(t.spent*.65)+"G 회수",()=>act(()=>game.sell(selected)),!allowed);sell.className="danger";actions.append(sell);detail.append(actions)
}
let signature="";
function refresh(){
$("gold").textContent=game.gold+"G";$("hp").textContent=game.hp+"/"+game.maxHp;$("wave").textContent=String(Math.min(30,game.wave)).padStart(2,"0")+" / 30";$("kills").textContent=game.kills;
$("mapname").textContent=MAPS[game.map].name;$("mapdesc").textContent=MAPS[game.map].desc;
$("phase").textContent=paused?"일시정지":({prep:"배치 단계",fight:"전투 진행 중",choice:"특성 선택",lost:"성벽 붕괴",won:"작전 성공"}[game.phase]);
$("start").disabled=game.phase!=="prep"||!!overlay;$("start").textContent=game.phase==="fight"?"전투 중 · 대기 "+game.queue.length:"웨이브 시작";
$("pause").disabled=game.phase!=="fight"||!!overlay;$("pause").textContent=paused?"계속 진행":"일시정지";$("speed").textContent=speed+"× 속도";
$("pulse").disabled=game.phase!=="fight"||game.skill>0||!game.enemies.length||paused||!!overlay;$("pulse").textContent=game.skill>0?"EMP "+Math.ceil(game.skill)+"초":"EMP 충격파";
$("castle").textContent="성벽 보강 · "+(160+game.castleLevel*100)+"G";$("castle").disabled=game.gold<160+game.castleLevel*100||!["fight","prep"].includes(game.phase)||!!overlay;
const boss=game.enemies.find(e=>e.key==="boss"&&!e.dead);$("boss").hidden=!boss;if(boss){$("bosslabel").textContent="BOSS · "+boss.bossKind+" / "+(boss.phase?"폭주":"1단계")+" / "+Math.ceil(boss.hp)+" HP";$("bossfill").style.width=Math.max(0,boss.hp/boss.max*100)+"%"}
$("progress").style.width=(game.best/30*100)+"%";
if(game.best>best){best=game.best;try{localStorage.setItem("kg2-best",String(best))}catch{}}
$("record").textContent="최고 기록: "+best+"웨이브 방어";
const next=[selected,tab,game.gold,game.phase,game.units.length,game.slots[selected].t?.level,game.slots[selected].t?.key,overlay].join("|");if(dirty||next!==signature){signature=next;renderPanel();dirty=false}
if(!overlay&&game.phase==="choice")showChoice();if(!overlay&&["won","lost"].includes(game.phase))showEnd()
}
function open(kind,title,desc,tag){overlay=kind;$("modalTag").textContent=tag;$("modalTitle").textContent=title;$("modalDesc").textContent=desc;$("modalCards").replaceChildren();$("overlay").hidden=false;dirty=true}
function close(){overlay="";$("overlay").hidden=true;dirty=true;last=performance.now();acc=0;refresh()}
function showMaps(initial=false){open("maps","새 방어 작전",initial?"전장을 선택하고 30개의 웨이브를 버텨라.":"전장을 새로 선택하면 현재 작전은 초기화돼.","OPERATION SELECT");MAPS.forEach((m,i)=>$("modalCards").append(makeCard(m.name,m.desc,"30 WAVES","♜","#9ae3ba",()=>{game=new Game(i);selected=0;speed=1;paused=false;tab="tower";close()})));if(!initial)$("modalCards").append(button("현재 작전으로 돌아가기",close));$("modalCards").querySelector("button")?.focus()}
function showChoice(){open("choice","전술 특성 선택","보스를 포함한 웨이브를 방어했어. 보상 하나를 선택해.","DOCTRINE UNLOCKED");D.forEach((d,i)=>$("modalCards").append(makeCard(d.name,d.desc,"선택","✦","#f6cd7c",()=>{game.choose(i);close()})));$("modalCards").querySelector("button")?.focus()}
function showEnd(){const win=game.phase==="won";open("end",win?"전선 방어 성공":"성벽이 무너졌다","방어한 웨이브 "+game.best+" / 격파 "+game.kills+" / 최고 기록 "+best,win?"VICTORY":"DEFEAT");$("modalCards").append(button("새 작전 시작",()=>showMaps(true)));$("modalCards").querySelector("button")?.focus()}
function line(x,y,xx,yy,color,width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.stroke()}
function circle(x,y,r,fill,stroke=null,width=1){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function poly(x,y,r,n,angle,color,stroke){ctx.beginPath();for(let i=0;i<n;i++){const a=angle+i*Math.PI*2/n;const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;i?ctx.lineTo(px,py):ctx.moveTo(px,py)}ctx.closePath();ctx.fillStyle=color;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke()}}
function label(str,x,y,color,size=12){ctx.fillStyle=color;ctx.font="600 "+size+"px system-ui,sans-serif";ctx.textAlign="center";ctx.fillText(str,x,y)}
function pathStroke(color,width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin="round";ctx.lineCap="round";ctx.beginPath();MAPS[game.map].path.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke()}
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
function draw(){
const themes=[["#172a28","#203936","#344442","#5d7064"],["#1a2933","#253d4b","#435866","#7695aa"],["#302624","#49382f","#574339","#97735d"]],theme=themes[game.map];ctx.fillStyle=theme[0];ctx.fillRect(0,0,W,H);
for(let x=0;x<W;x+=32)line(x,0,x,H,theme[1],1);for(let y=0;y<H;y+=32)line(0,y,W,y,theme[1],1);
for(let i=0;i<70;i++){const x=(i*151+37)%W,y=(i*97+13)%H;ctx.fillStyle=theme[1];ctx.fillRect(x,y,3+(i%5),3+(i%4))}
pathStroke("#101719",55);pathStroke(theme[2],45);pathStroke(theme[3],2);for(let p=55;p<game.info.len-20;p+=75){const a=TowerEngine.pos(game.info,p),b=TowerEngine.pos(game.info,p+8),ang=Math.atan2(b.y-a.y,b.x-a.x);ctx.save();ctx.translate(a.x,a.y);ctx.rotate(ang);line(-5,-6,2,0,theme[3],2);line(2,0,-5,6,theme[3],2);ctx.restore()}
const end=MAPS[game.map].path.at(-1);ctx.fillStyle="#91c8ad";ctx.fillRect(W-24,end[1]-36,24,72);for(let y=end[1]-32;y<end[1]+32;y+=15){ctx.fillStyle="#263e38";ctx.fillRect(W-19,y,13,8)}const entry=MAPS[game.map].path[0];ctx.fillStyle="#d37c76";ctx.fillRect(0,entry[1]-28,10,56);
const sel=game.slots[selected];if(sel?.t&&T[sel.t.key].range){const d=T[sel.t.key];circle(sel.x,sel.y,d.range+12*(sel.t.level-1),"#9ae3ba14","#9ae3ba66",1.5)}
game.slots.forEach((s,i)=>{let t=s.t;circle(s.x,s.y,20,"#142221",i===selected?"#e5f6c4":"#56746b",i===selected?3:1.5);if(!t){line(s.x-6,s.y,s.x+6,s.y,"#829a8d",2);line(s.x,s.y-6,s.x,s.y+6,"#829a8d",2);if(i===selected)label("BUILD",s.x,s.y-27,"#e5f6c4",11);return}const d=T[t.key];poly(s.x,s.y,15,6,Math.PI/6,"#263a3a",d.color);if(d.dmg){line(s.x,s.y,s.x+Math.cos(t.angle)*24,s.y+Math.sin(t.angle)*24,d.color,5);circle(s.x,s.y,7,d.color)}else label(d.icon,s.x,s.y+6,d.color,20);for(let j=0;j<t.level;j++)circle(s.x+(j-(t.level-1)/2)*6,s.y+26,2.2,"#d9ebbf")});
for(const u of game.units){poly(u.x,u.y,10,4,Math.PI/4,u.color,"#def8ea");ctx.fillStyle="#13201e";ctx.fillRect(u.x-12,u.y-17,24,3);ctx.fillStyle="#a7f1a9";ctx.fillRect(u.x-12,u.y-17,24*u.hp/U[u.key].hp,3)}
for(const e of game.enemies){if(e.dead)continue;const d=E[e.key],r=e.key==="boss"?25:e.key==="armor"?15:e.key==="mite"?7:11;circle(e.x,e.y,r+3,"#101719");poly(e.x,e.y,r,e.key==="boss"?8:e.key==="armor"?4:6,visual*.5,d.color,"#1b2024");if(e.shield>0)circle(e.x,e.y,r+5,null,"#b9bcff",3);if(e.slow>0)circle(e.x,e.y,r+8,null,"#83ddff88",2);if(e.phase)circle(e.x,e.y,r+10,null,"#ff667a",3);ctx.fillStyle="#101719";ctx.fillRect(e.x-r,e.y-r-9,2*r,5);ctx.fillStyle="#ff747d";ctx.fillRect(e.x-r,e.y-r-9,2*r*Math.max(0,e.hp/e.max),5)}
for(const f of game.fx){ctx.save();ctx.globalAlpha=Math.max(0,f.life/f.max);if(f.kind==="line"){if(!reduced){ctx.shadowBlur=12;ctx.shadowColor=f.color}line(f.x,f.y,f.tx,f.ty,f.color,4);line(f.x,f.y,f.tx,f.ty,"#fff",1.5)}else{const r=10+55*(1-f.life/f.max);circle(f.x,f.y,r,null,f.color,3);if(!reduced)for(let j=0;j<8;j++){const a=j*Math.PI/4;circle(f.x+Math.cos(a)*r,f.y+Math.sin(a)*r,2.5,f.color)}}ctx.restore()}
if(paused){ctx.fillStyle="#09111388";ctx.fillRect(0,0,W,H);label("PAUSED",W/2,H/2,"#e2f8e7",34)}
}
c.addEventListener("pointerup",ev=>{if(overlay)return;const r=c.getBoundingClientRect(),x=(ev.clientX-r.left)*W/r.width,y=(ev.clientY-r.top)*H/r.height;let closest=-1,d=Infinity;game.slots.forEach((s,i)=>{const dd=Math.hypot(s.x-x,s.y-y);if(dd<d){closest=i;d=dd}});if(d<38){selected=closest;tab="tower";dirty=true;refresh()}});
$("prev").onclick=()=>changeSlot(-1);$("next").onclick=()=>changeSlot(1);$("towerTab").onclick=()=>{tab="tower";dirty=true;refresh()};$("unitTab").onclick=()=>{tab="unit";dirty=true;refresh()};
$("start").onclick=()=>{if(!overlay){paused=false;act(()=>game.start())}};$("pause").onclick=()=>{if(game.phase==="fight"&&!overlay){paused=!paused;acc=0;refresh()}};$("speed").onclick=()=>{speed=speed===1?2:speed===2?3:1;refresh()};$("pulse").onclick=()=>{if(!paused)act(()=>game.pulse())};$("castle").onclick=()=>act(()=>game.castle());$("new").onclick=()=>{if(!overlay)showMaps()};
document.addEventListener("keydown",e=>{if(overlay||["BUTTON","SELECT","INPUT"].includes(document.activeElement?.tagName))return;if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();changeSlot(e.key==="ArrowLeft"?-1:1)}if(e.code==="Space"){e.preventDefault();if(game.phase==="prep")$("start").click();else if(game.phase==="fight")$("pause").click()}});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&game.phase==="fight"){paused=true;acc=0;refresh()}});
function loop(now){const dt=Math.min(.1,(now-last)/1000);last=now;if(!paused&&!overlay){acc+=dt*speed;visual+=dt;while(acc>=1/60){game.step(1/60);acc-=1/60}}draw();if(now-lastUi>125){refresh();lastUi=now}requestAnimationFrame(loop)}
refresh();showMaps(true);requestAnimationFrame(loop)
})();
