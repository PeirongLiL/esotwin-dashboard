// Procedural thoracic illustration. No patient image data.
(()=>{
let ob;
window.drawScan=()=>{
 ob?.disconnect();
 const canvas=document.querySelector('canvas');if(!canvas)return;
 function render(){
 const w=canvas.offsetWidth,h=canvas.offsetHeight,ratio=Math.min(2,devicePixelRatio||1);
 if(!w||!h)return;
 canvas.width=w*ratio;canvas.height=h*ratio;
 const c=canvas.getContext('2d'),pi=Math.PI,{sin,cos,exp,sqrt}=Math;
 let seed=19;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 c.scale(ratio,ratio);c.translate(w*.54,0);let s=Math.min(h/248,w/340);c.scale(s,s);
 const glow=(x,y,r,color)=>{let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)};
 const curve=(f,col,th=.6,start=0,end=1,steps=80)=>{c.beginPath();for(let i=0;i<=steps;i++)c.lineTo(...f(start+(end-start)*i/steps));c.strokeStyle=col;c.lineWidth=th;c.stroke()};
 const line=(x,y,a,b,col,th)=>curve(t=>[x+t*(a-x),y+t*(b-y)],col,th,0,1,1);
 const ellipse=(x,y,a,b,col,th)=>curve(t=>[x+a*cos(2*pi*t),y+b*sin(2*pi*t)],col,th);
 c.globalCompositeOperation='lighter';
 glow(0,126,230,'#00607877');
 for(let i=-10;i<=10;i++)line(i*32,0,i*32,330,'#76dbff16',.5);
 for(let i=0;i<=10;i++)line(-400,i*32,400,i*32,'#76dbff16',.5);
 for(let i=-8;i<=8;i+=2)for(let j=1;j<=4;j++){let x=i*32,y=j*64;line(x-2.3,y,x+2.3,y,'#8aeff562');line(x,y-2.3,x,y+2.3,'#8aeff562')}
 const width=y=>34+90/(1+exp((58-y)/9))+14/(1+exp((85-y)/9))-6*cos((y+10)*.024);
 const body=(y,t)=>{let a=width(y);return [a*sin(t)+4*cos(t),y+(.13*a)*cos(t)-8*(sin(t)**4)*exp(-((y-85)**2)/1500)]};
 for(let y=-15;y<330;y+=2.65){
 curve(t=>body(y,t),'#27cdf72c',.55,-pi,pi,115);
 for(let i=0;i<95;i++){let t=rand()*6.28;let [x,v]=body(y+rand()*2.5,t);c.fillStyle=rand()>.7?'#77efff99':'#39caee66';c.fillRect(x,v,rand()*1.15+.3,.92)}
 }
 for(let i=-32;i<=32;i++)curve(y=>body(y,i*pi/65),'#28d2ff24',.55,-5,325);
 for(const d of [-1,1]){
  for(let j=0;j<7;j++){
   curve(t=>[d*(9+90*t+2*j),77+2*j-17*sin(t*2.6)-6*t],'#78dcfe41',1.1);
   curve(t=>[d*(98+5*j+5*sin(t*5)),95+t*190],'#43c9fc34',.7);
  }
  for(let j=0;j<9;j++){
   let y=76+j*17,a=46+38*Math.sin((j+1)*.215);
   for(let i=-4;i<=4;i++)curve(t=>[d*(10+(a+i)*sin(t*pi*.98)),y+32*t+20*t*t-8*sin(pi*t)+i*.62],'#53d3fc32',.9);
  }
  for(let j=0;j<27;j++)curve(t=>[d*(19+13*t+sin(t*4+j*.25)*2+t**3*40+j*.55),-5+t*67],'#5ce3ff26',.7);
 }
 for(let y=5;y<270;y+=10)ellipse(-4,y,11,3,'#69dafa44',1.2);
 const tube=(y)=>5*sin((y-20)*.033)+4*sin(y*.018)+Math.max(0,(y-204)*.27);
 for(let y=-5;y<285;y+=2){
  let x=tube(y),r=4+3*exp(-(((y-133)/16)**2));
  glow(x,y,19,'#ff703405');
  ellipse(x,y,r,1.15,'#ff9966b5',.76);c.fillStyle='#ff71345c';c.fillRect(x-r,y,r*2,1);
 }
 glow(tube(136),136,31,'#ff802b78');
 ellipse(tube(136),136,13,13,'#ffe6a6df',.9);
 c.setLineDash([2,4]);ellipse(tube(136),136,19,19,'#ffe6a699',.8);c.setLineDash([]);
 for(let i=0;i<5;i++)ellipse(0,141+i*1.6,184,27,'#43ecee38',.8);
 ellipse(0,141,184,27,'#6cf6f8c2',1.3);
 curve(t=>[184*cos(t),141+27*sin(t)],'#95ffffa8',1.6,.1,1.7);
 for(let i=0;i<1000;i++){let x=rand()*540-270,y=rand()*290,size=rand()**6*1.6+.3;c.fillStyle=rand()>.5?'#98e9ff85':'#32dab849';c.fillRect(x,y,size,size)}
 for(let d of [-1,1])for(let y=18;y<244;y+=7)line(200*d,y,(200+(y%35===18?8:3))*d,y,'#65c5e671',.65)
 }
 ob=new ResizeObserver(render);ob.observe(canvas);render();
};
window.drawScan();
})();
