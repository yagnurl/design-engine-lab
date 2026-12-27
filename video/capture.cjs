const {chromium}=require('playwright');
// Films the lace piece frame by frame. Start the built app (npm run build && npm run preview -- --port 5199), then: node capture.cjs
const out=require('path').join(__dirname,'public/footage'), dry=false, FPS=30, END=11.8;
require('fs').mkdirSync(out,{recursive:true});
// [time, x, y] of the pointer
const path=[[0,1560,930],[0.25,1560,930],[1.15,1010,300],[1.4,1010,300],[2.0,1075,450],[2.75,1180,735],[3.0,1180,735],[3.6,1290,640],[4.15,1180,735],[4.45,1180,735],[5.15,1060,420],[5.85,962,188],[6.15,962,188],[7.2,1420,520],[8,1480,560]];
const DOWN=[[1.35,2.95],[4.35,6.05]];
const ease=t=>t*t*(3-2*t), lerp=(a,b,t)=>a+(b-a)*t;
const at=t=>{let i=0;while(i<path.length-2&&t>path[i+1][0])i++;const [t0,x0,y0]=path[i],[t1,x1,y1]=path[i+1];const u=ease(Math.min(1,Math.max(0,(t-t0)/(t1-t0))));return [lerp(x0,x1,u),lerp(y0,y1,u)]};
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1920,height:1080}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://localhost:5199/?capture#lace');await p.waitForFunction(()=>window.__step);
await p.addStyleTag({content:'.stage>nav,.stage>footer,.lace-controls{display:none}'});
await p.evaluate(()=>{window.__crop(1.22,.5,.5);window.__step(7);window.__crop(1.22,.5,.5)});
let down=false;const log=[];const track=[];
for(let f=0;f<=Math.round(END*FPS);f++){const t=f/FPS;const [x,y]=at(t);
 await p.mouse.move(x,y);const want=DOWN.some(([a,z])=>t>=a&&t<z);
 if(want!==down){down=want;await (down?p.mouse.down():p.mouse.up())}
 const zoom=ease(Math.min(1,Math.max(0,(t-8.1)/2.4)));
 const icon=await p.evaluate(({zoom})=>{window.__step(1/30,zoom===0);if(zoom>0)window.__crop(1.22*Math.pow(3.25/1.22,zoom),.5,.5+(.31-.5)*Math.min(1,zoom*1.6));
  return document.querySelector('.lace-view').style.cursor},{zoom});
 track.push({x:Math.round(x*10)/10,y:Math.round(y*10)/10,icon:down?'closed':icon==='grab'?'open':'arrow'});
 if(!dry||f%15===0)await p.screenshot({path:`${out}/f${String(f).padStart(4,'0')}.jpg`,type:'jpeg',quality:dry?80:95});
 if(f%15===0)log.push(`${t.toFixed(1)}:${icon}:${await p.locator('.lace-controls button').first().textContent()==='Danteli kaldır'?'on':'off'}`)}
require('fs').writeFileSync(out+'/track.json',JSON.stringify(track));console.log(log.join(' '));await b.close()})()
