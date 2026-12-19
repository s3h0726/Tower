/* Kingdom Guardians 2.0.0 — deterministic simulation */
const TowerEngine = (function makeEngine(){
const W=960,H=600;
const MAPS=[
{name:"철의 협곡",desc:"긴 우회로 · 균형형",path:[[0,150],[270,150],[270,440],[680,440],[680,170],[960,170]]},
{name:"서리 요새",desc:"다중 굴곡 · 밀집형",path:[[0,310],[190,310],[190,110],[470,110],[470,490],[780,490],[780,310],[960,310]]},
{name:"잿빛 평원",desc:"짧은 진격로 · 고난도",path:[[0,100],[350,100],[350,300],[630,300],[630,500],[960,500]]}
];
const T={
arrow:{name:"연사 포탑",icon:"➶",cost:100,dmg:18,range:145,cd:.43,color:"#79dfb1",desc:"빠른 연사 · 단일 대상"},
cannon:{name:"공성 대포",icon:"◉",cost:180,dmg:60,range:155,cd:1.6,color:"#ff9b62",desc:"광역 폭발 · 중장갑에 약함"},
frost:{name:"빙결 첨탑",icon:"❄",cost:145,dmg:14,range:140,cd:.85,color:"#83ddff",desc:"감속 · 방어막에 강함"},
arc:{name:"전격 코일",icon:"ϟ",cost:220,dmg:44,range:170,cd:1.2,color:"#c6a0ff",desc:"연쇄 3회 · 방어막 파괴"},
rail:{name:"관통 발리스타",icon:"◆",cost:260,dmg:100,range:210,cd:1.8,color:"#ffe18a",desc:"중장갑 관통 · 저격"},
factory:{name:"보급 공장",icon:"▦",cost:160,dmg:0,range:0,cd:5,color:"#f5cf76",desc:"전투 중 5초마다 20G"},
beacon:{name:"지휘 첨탑",icon:"✚",cost:170,dmg:0,range:155,cd:1,color:"#7be9dd",desc:"주변 포탑 연사력 +30%"}
};
const E={
grunt:{name:"침략병",hp:75,speed:55,reward:12,color:"#ef777d"},
runner:{name:"질주자",hp:45,speed:105,reward:10,color:"#ffb36e"},
armor:{name:"철갑병",hp:180,speed:38,reward:23,color:"#b0bacb",armor:.55},
shield:{name:"결계술사",hp:105,speed:48,reward:24,color:"#9c94ff",shield:.8},
regen:{name:"재생 괴수",hp:155,speed:46,reward:25,color:"#78d3a5",regen:.025},
split:{name:"군체",hp:130,speed:52,reward:19,color:"#e694d9"},
boss:{name:"심연의 군주",hp:1850,speed:28,reward:180,color:"#ff507b",armor:.28,shield:.2},
mite:{name:"분열체",hp:28,speed:90,reward:3,color:"#e694d9"}
};
const U={guard:{name:"방패병",cost:65,hp:240,dmg:24,range:24,cd:.9,color:"#9bd4f6"},ranger:{name:"궁수",cost:90,hp:90,dmg:30,range:105,cd:.7,color:"#9cf4b0"},mage:{name:"마도사",cost:125,hp:100,dmg:65,range:95,cd:1.3,color:"#c4a2ff"}};
const D=[{name:"강철 심장",desc:"최대 성벽 체력 +80, 즉시 80 회복"},{name:"전쟁 경제",desc:"즉시 180G, 공장 생산량 +25%"},{name:"과충전",desc:"모든 포탑 피해 +15%"}];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function pathInfo(path){let len=0;const seg=path.slice(1).map((b,i)=>{const a=path[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),s={a,b,l,from:len};len+=l;return s});return {seg,len}}
function pos(info,p){p=Math.max(0,Math.min(info.len,p));const s=info.seg.find(s=>p<=s.from+s.l)||info.seg[info.seg.length-1],f=(p-s.from)/s.l;return {x:s.a[0]+(s.b[0]-s.a[0])*f,y:s.a[1]+(s.b[1]-s.a[1])*f}}
function slots(info){const out=[];for(let y=55;y<H-30;y+=70)for(let x=60;x<W-35;x+=76){let d=Infinity;for(const s of info.seg){const dx=s.b[0]-s.a[0],dy=s.b[1]-s.a[1],f=Math.max(0,Math.min(1,((x-s.a[0])*dx+(y-s.a[1])*dy)/(s.l*s.l)));d=Math.min(d,Math.hypot(x-s.a[0]-dx*f,y-s.a[1]-dy*f))}if(d>=48&&d<=185)out.push({x,y,t:null})}return out}
class Game{
constructor(map=0){this.map=MAPS[map]?map:0;this.info=pathInfo(MAPS[this.map].path);this.slots=slots(this.info);this.gold=550;this.hp=this.maxHp=240;this.wave=1;this.phase="prep";this.enemies=[];this.units=[];this.queue=[];this.fx=[];this.kills=0;this.time=0;this.spawn=0;this.castleLevel=0;this.power=1;this.income=1;this.skill=0;this.best=0}
build(i,key){const s=this.slots[i],d=T[key];if(!s||!d||s.t||this.gold<d.cost||!["prep","fight"].includes(this.phase))return false;this.gold-=d.cost;s.t={key,level:1,spent:d.cost,cd:key==="factory"?d.cd:0,mode:"first",angle:0};return true}
upgradeCost(i){const t=this.slots[i]?.t;return t&&t.level<5?Math.floor(T[t.key].cost*(.8+t.level*.45)):null}
upgrade(i){const t=this.slots[i]?.t,c=this.upgradeCost(i);if(!t||c===null||this.gold<c||!["prep","fight"].includes(this.phase))return false;this.gold-=c;t.spent+=c;t.level++;return true}
sell(i){const s=this.slots[i];if(!s?.t||!["prep","fight"].includes(this.phase))return false;this.gold+=Math.floor(s.t.spent*.65);s.t=null;return true}
castle(){const c=160+this.castleLevel*100;if(this.gold<c||!["prep","fight"].includes(this.phase))return false;this.gold-=c;this.castleLevel++;this.maxHp+=45;this.hp=Math.min(this.maxHp,this.hp+90);return true}
deploy(key){const d=U[key];if(!d||this.phase!=="fight"||this.gold<d.cost||this.units.length>=12)return false;this.gold-=d.cost;this.units.push({...d,key,p:this.info.len-25,cd:0,...pos(this.info,this.info.len-25)});return true}
start(){if(this.phase!=="prep")return false;const w=this.wave,n=Math.min(55,8+w*2);this.queue=[];for(let i=0;i<n;i++){let k="grunt";if(w>=2&&i%4===2)k="runner";if(w>=3&&i%5===3)k="armor";if(w>=4&&i%7===4)k="shield";if(w>=6&&i%8===5)k="regen";if(w>=7&&i%9===6)k="split";this.queue.push(k)}if(w%5===0)this.queue.push("boss");this.phase="fight";this.spawn=0;return true}
enemy(key,p=0){const d=E[key],scale=1+.15*(this.wave-1)+.009*(this.wave-1)**2,hp=Math.round(d.hp*scale);const e={key,p,hp,max:hp,shield:hp*(d.shield||0),slow:0,phase:0,dead:false,...pos(this.info,p)};if(key==="boss"){e.bossKind=[ "화염의 심판자", "서리의 군주", "심연의 오버로드" ][(Math.floor(this.wave/5)-1)%3]||"심연의 오버로드";e.pattern=(Math.floor(this.wave/5)-1)%3;e.pulseTimer=6}this.enemies.push(e);return e}
hit(e,amount,key){if(e.dead)return;const d=E[e.key],pierce=key==="rail"||key==="arc"||key==="mage";amount*=pierce?1:1-(d.armor||0);if(e.shield>0){const mult=key==="arc"||key==="frost"?2:1,used=Math.min(e.shield,amount*mult);e.shield-=used;amount-=used/mult}e.hp-=Math.max(0,amount);if(key==="frost")e.slow=2.4;if(e.hp<=0){e.dead=true;this.kills++;this.gold+=Math.floor(d.reward*(1+this.wave*.025));this.effect("burst",e,e,d.color);if(e.key==="split"){this.enemy("mite",e.p);this.enemy("mite",Math.max(0,e.p-20))}}}
effect(kind,a,b,color){if(this.fx.length<160)this.fx.push({kind,x:a.x,y:a.y,tx:b.x,ty:b.y,color,life:kind==="burst"?.45:.22,max:kind==="burst"?.45:.22})}
choose(i){if(this.phase!=="choice"||!D[i])return false;if(i===0){this.maxHp+=80;this.hp+=80}if(i===1){this.gold+=180;this.income*=1.25}if(i===2)this.power*=1.15;this.phase=this.wave>30?"won":"prep";return true}
pulse(){if(this.phase!=="fight"||this.skill>0||!this.enemies.some(e=>!e.dead))return false;this.skill=28;for(const e of [...this.enemies]){this.hit(e,85+this.wave*8,"arc");e.slow=4;this.effect("burst",e,e,"#b8f9ff")}return true}
step(dt){if(!Number.isFinite(dt)||dt<=0)return;dt=Math.min(dt,.05);this.fx=this.fx.filter(f=>(f.life-=dt)>0);if(this.phase!=="fight")return;this.time+=dt;this.skill=Math.max(0,this.skill-dt);this.spawn-=dt;if(this.queue.length&&this.spawn<=0){this.enemy(this.queue.shift());this.spawn+=Math.max(.28,.88-this.wave*.015)}
for(const e of this.enemies){if(e.dead)continue;const d=E[e.key];e.slow=Math.max(0,e.slow-dt);if(d.regen)e.hp=Math.min(e.max,e.hp+e.max*d.regen*dt);if(e.key==="boss"&&e.phase===0&&e.hp<e.max*.5){e.phase=1;e.shield+=e.max*.12;this.effect("burst",e,e,d.color)}
if(e.key==="boss"){e.pulseTimer-=dt;if(e.pulseTimer<=0){e.pulseTimer=e.phase?4:7;this.effect("burst",e,e,d.color);if(e.pattern===0){for(const u of this.units)if(dist(u,e)<135)u.hp-=e.phase?65:35}else if(e.pattern===1){for(const s of this.slots)if(s.t&&T[s.t.key].dmg&&dist(s,e)<125)s.t.cd+=e.phase?1.2:.6}else{e.shield=Math.min(e.max*.22,e.shield+e.max*(e.phase?.075:.04))}}}
const block=this.units.find(u=>u.hp>0&&u.key==="guard"&&Math.abs(u.p-e.p)<25);if(block){block.hp-=(e.key==="boss"?85:26)*dt}else{e.p+=d.speed*(e.slow>0?.58:1)*(e.phase?1.5:1)*dt;Object.assign(e,pos(this.info,e.p))}
if(e.p>=this.info.len){e.dead=true;this.hp=Math.max(0,this.hp-(e.key==="boss"?95:e.key==="armor"?18:12));if(this.hp===0){this.phase="lost";return}}}
for(const u of this.units){if(u.hp<=0)continue;u.cd-=dt;const e=this.enemies.find(e=>!e.dead&&dist(u,e)<=u.range);if(e){if(u.cd<=0){u.cd=u.key==="mage"?1.3:U[u.key].cd;this.hit(e,u.dmg,u.key);this.effect("line",u,e,u.color)}if(u.key!=="guard"&&dist(u,e)<30)u.hp-=18*dt}else{u.p-=55*dt;Object.assign(u,pos(this.info,u.p))}}
this.units=this.units.filter(u=>u.hp>0&&u.p>0);
for(const s of this.slots){const t=s.t;if(!t)continue;const d=T[t.key];t.cd-=dt;if(t.cd>0)continue;if(t.key==="factory"){this.gold+=Math.floor(20*this.income*(1+(t.level-1)*.55));t.cd=d.cd;this.effect("burst",s,s,d.color);continue}if(t.key==="beacon")continue;const range=d.range+12*(t.level-1),targets=this.enemies.filter(e=>!e.dead&&dist(s,e)<=range);if(!targets.length)continue;targets.sort(t.mode==="strong"?(a,b)=>b.hp+b.shield-a.hp-a.shield:t.mode==="near"?(a,b)=>dist(s,a)-dist(s,b):(a,b)=>b.p-a.p);const e=targets[0],damage=d.dmg*(1+(t.level-1)*.58)*this.power;const buff=this.slots.some(b=>b.t?.key==="beacon"&&dist(s,b)<=T.beacon.range+(b.t.level-1)*12);t.cd=d.cd/(buff?1.3:1);t.angle=Math.atan2(e.y-s.y,e.x-s.x);this.hit(e,damage,t.key);this.effect("line",s,e,d.color);if(t.key==="cannon"){this.effect("burst",e,e,d.color);for(const other of [...this.enemies])if(other!==e&&!other.dead&&dist(e,other)<65)this.hit(other,damage*.65,t.key)}if(t.key==="arc"){let prev=e;for(let j=0;j<2;j++){const next=this.enemies.filter(a=>a!==e&&a!==prev&&!a.dead&&!a.chained&&dist(prev,a)<115).sort((a,b)=>dist(prev,a)-dist(prev,b))[0];if(!next)break;next.chained=true;this.hit(next,damage*(.72-j*.2),t.key);this.effect("line",prev,next,d.color);prev=next}for(const a of this.enemies)a.chained=false}}
this.enemies=this.enemies.filter(e=>!e.dead);if(!this.queue.length&&!this.enemies.length){this.best=this.wave;this.gold+=70+this.wave*12;this.hp=Math.min(this.maxHp,this.hp+12);this.wave++;this.units=[];this.phase=this.best%5===0?"choice":this.wave>30?"won":"prep"}}
}
return {Game,T,E,U,D,MAPS,W,H,pos};
})();
if(typeof module!=='undefined') module.exports=TowerEngine;
