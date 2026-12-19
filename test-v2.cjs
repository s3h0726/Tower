const engine = require('./engine-v2.js');
const regression = function regression(engine){
const {Game,T,MAPS,pos}=engine;let count=0;const assert=(v,msg)=>{if(!v)throw Error(msg);count++};
for(let m=0;m<MAPS.length;m++){
const g=new Game(m);assert(g.slots.length>15,"buildable map");assert(g.build(0,"arrow"),"build");assert(!g.build(0,"arrow"),"occupied slot");assert(g.gold===450,"build economy");assert(g.upgrade(0)&&g.slots[0].t.level===2,"upgrade");assert(g.sell(0)&&!g.slots[0].t,"sell");assert(g.start()&&!g.start(),"no duplicate wave");for(let i=0;i<30;i++)g.step(.05);assert(g.phase==="fight"&&g.queue.length>0,"do not finish before spawn queue");for(let i=0;i<4000&&g.phase==="fight";i++)g.step(.05);assert(g.phase==="prep"||g.phase==="lost","wave terminates");
const c=new Game(m);const scores=c.slots.map((s,i)=>{let q=0;for(let p=0;p<c.info.len;p+=20){const t=pos(c.info,p);if(Math.hypot(s.x-t.x,s.y-t.y)<160)q++}return {i,q}}).sort((a,b)=>b.q-a.q);
for(let w=1;w<=30;w++){if(c.phase==="choice")c.choose(2);assert(c.phase==="prep","campaign prep "+w);for(const {i} of scores){if(c.gold<100)break;if(!c.slots[i].t){const keys=w<3?["arrow","cannon","frost"]:["arc","rail","cannon","frost","arrow"];const k=keys.find(k=>c.gold>=T[k].cost&&c.slots.filter(s=>s.t?.key===k).length<=c.slots.filter(s=>s.t).length/keys.length+1);if(k)c.build(i,k)}else if(c.upgradeCost(i)!==null&&c.gold>=c.upgradeCost(i)&&c.slots.filter(s=>s.t).length>6)c.upgrade(i)}c.start();for(let n=0;n<10000&&c.phase==="fight";n++){c.step(.05);if(c.enemies.length>=4&&c.skill<=0)c.pulse()}assert(c.best===w,"wave cleared "+w)}
assert(c.choose(0)&&c.phase==="won","campaign victory")
}
const g=new Game();g.wave=5;g.start();assert(g.queue.includes("boss"),"boss scheduled");let e=g.enemy("shield"),s=e.shield;g.hit(e,10,"arc");assert(e.shield===s-20,"shield counter");let a=g.enemy("split");g.hit(a,1e9,"rail");assert(g.enemies.filter(e=>e.key==="mite").length===2,"split");assert(g.pulse()&&!g.pulse(),"pulse cooldown");for(let i=0;i<3;i++){let b=new Game(i);b.wave=(i+1)*5;b.start();let e=b.enemy("boss");assert(e.pattern===i,"boss variety");e.hp=e.max*.4;b.step(.05);assert(e.phase===1,"boss phase")}
const loss=new Game();loss.start();loss.hp=1;loss.enemy("grunt",loss.info.len);loss.step(.05);assert(loss.phase==="lost"&&loss.hp===0,"defeat");return count
};
console.log('Passed '+regression(engine)+' assertions, including all three 30-wave campaigns.');
