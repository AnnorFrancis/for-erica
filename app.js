(function(){
'use strict';
var $=function(s){return document.querySelector(s);};
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
var mobile=Math.min(innerWidth,innerHeight)<760;

/* ================= canvas ================= */
var cv=$('#fx'), ctx=cv.getContext('2d',{alpha:false});
var W,H,CX,CY,DPR;
function size(){
  DPR=Math.min(devicePixelRatio||1,2);
  W=innerWidth; H=innerHeight; CX=W/2; CY=H*0.46;
  cv.width=Math.floor(W*DPR); cv.height=Math.floor(H*DPR);
  cv.style.width=W+'px'; cv.style.height=H+'px';
  ctx.setTransform(DPR,0,0,DPR,0,0);
}
size();
var rt; addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(function(){size();rebuild();},220);});

/* ================= sprites ================= */
function heartSprite(r,g,b,px){
  var c=document.createElement('canvas'), s=px*2;
  c.width=s; c.height=s;
  var x=c.getContext('2d');
  var gr=x.createRadialGradient(px,px,0,px,px,px);
  gr.addColorStop(0,'rgba('+r+','+g+','+b+',.5)');
  gr.addColorStop(.5,'rgba('+r+','+g+','+b+',.16)');
  gr.addColorStop(1,'rgba('+r+','+g+','+b+',0)');
  x.fillStyle=gr; x.fillRect(0,0,s,s);
  x.translate(px,px*1.06);
  var k=px*0.047;
  x.beginPath();
  for(var t=0;t<=Math.PI*2+.01;t+=.07){
    var hx=16*Math.pow(Math.sin(t),3);
    var hy=-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t));
    if(t===0) x.moveTo(hx*k,hy*k); else x.lineTo(hx*k,hy*k);
  }
  x.closePath();
  x.fillStyle='rgba('+r+','+g+','+b+',.97)'; x.fill();
  return c;
}
function petalSprite(r,g,b,px){
  var c=document.createElement('canvas'); c.width=px*2; c.height=px*2;
  var x=c.getContext('2d');
  x.translate(px,px);
  x.beginPath();
  x.moveTo(0,-px*0.8);
  x.bezierCurveTo(px*0.72,-px*0.5,px*0.6,px*0.55,0,px*0.82);
  x.bezierCurveTo(-px*0.6,px*0.55,-px*0.72,-px*0.5,0,-px*0.8);
  x.closePath();
  var g2=x.createLinearGradient(0,-px,0,px);
  g2.addColorStop(0,'rgba('+r+','+g+','+b+',.95)');
  g2.addColorStop(1,'rgba('+r+','+g+','+b+',.45)');
  x.fillStyle=g2; x.fill();
  return c;
}

var HS=mobile?14:19;
var SP=[
  heartSprite(255,77,141,HS),    /* hot pink  */
  heartSprite(255,166,196,HS),   /* blush     */
  heartSprite(232,80,170,HS),    /* magenta   */
  heartSprite(247,206,122,HS),   /* gold      */
  heartSprite(255,238,245,HS)    /* cream     */
];
var PETS=[
  petalSprite(255,166,196,mobile?11:15),
  petalSprite(255,210,228,mobile?10:14),
  petalSprite(255,120,170,mobile?11:15),
  petalSprite(255,240,246,mobile?9:13)
];

/* ================= shape sampling ================= */
var off=document.createElement('canvas'), octx=off.getContext('2d');
function samplePoints(drawFn,step){
  var w=Math.max(2,Math.floor(W)), h=Math.max(2,Math.floor(H));
  off.width=w; off.height=h;
  octx.setTransform(1,0,0,1,0,0);
  octx.clearRect(0,0,w,h);
  octx.fillStyle='#fff';
  drawFn(octx,w,h);
  var d;
  try{ d=octx.getImageData(0,0,w,h).data; }catch(e){ return []; }
  var pts=[];
  for(var y=0;y<h;y+=step){
    for(var x=0;x<w;x+=step){
      if(d[(y*w+x)*4+3]>128) pts.push(x,y);
    }
  }
  return pts;
}
function textShape(lines,weight,fam,widthFrac,gap){
  return function(c,w,h){
    var target=w*widthFrac, fs=Math.min(h*0.3,260), lo=10, hi=fs;
    for(var i=0;i<26;i++){
      var m=(lo+hi)/2;
      c.font=weight+' '+m+'px '+fam;
      var wide=0;
      for(var j=0;j<lines.length;j++) wide=Math.max(wide,c.measureText(lines[j]).width);
      if(wide>target) hi=m; else lo=m;
    }
    fs=lo;
    c.font=weight+' '+fs+'px '+fam;
    c.textAlign='center'; c.textBaseline='middle';
    var lh=fs*(gap||1.0), total=(lines.length-1)*lh;
    for(var k=0;k<lines.length;k++) c.fillText(lines[k],w/2,CY-total/2+k*lh);
  };
}
function heartShape(frac){
  return function(c,w,h){
    var R=Math.min(w,h)*frac;
    c.save(); c.translate(w/2,CY+R*0.06);
    var k=R/34;
    c.beginPath();
    for(var t=0;t<=Math.PI*2+.01;t+=.03){
      var hx=16*Math.pow(Math.sin(t),3);
      var hy=-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t));
      if(t===0) c.moveTo(hx*k,hy*k); else c.lineTo(hx*k,hy*k);
    }
    c.closePath();
    c.lineWidth=Math.max(6,R*0.095);
    c.lineJoin='round'; c.lineCap='round';
    c.strokeStyle='#fff'; c.stroke();
    c.restore();
  };
}

/* ================= hearts field ================= */
var COUNT=reduce?380:(mobile?1150:2200);
var ps=[], mode='galaxy', trail=0.26, drawCount=0;

function mk(){
  var ang=Math.random()*Math.PI*2;
  var rad=Math.pow(Math.random(),.6)*(Math.max(W,H)*0.56)+26;
  return {
    x:CX+Math.cos(ang)*rad, y:CY+Math.sin(ang)*rad*0.9,
    vx:0, vy:0, tx:0, ty:0, has:false,
    a:ang, r:rad, sp:(0.00016+Math.random()*0.00042)*(Math.random()<.5?-1:1),
    sz:0.52+Math.random()*0.62,
    sprite:SP[(Math.random()*SP.length)|0],
    rot:Math.random()*Math.PI*2, vr:(Math.random()-.5)*0.012,
    tw:Math.random()*Math.PI*2, tws:0.012+Math.random()*0.03
  };
}
function rebuild(){ ps=[]; for(var i=0;i<COUNT;i++) ps.push(mk()); }
rebuild();

function morphTo(drawFn,opts){
  opts=opts||{};
  var pts=samplePoints(drawFn,opts.step||(mobile?5:4));
  if(pts.length<40){ release(); return; }
  var n=pts.length/2, order=[];
  for(var i=0;i<n;i++) order.push(i);
  for(var j=order.length-1;j>0;j--){ var r=(Math.random()*(j+1))|0, t=order[j]; order[j]=order[r]; order[r]=t; }
  var use=Math.floor(ps.length*(opts.fill||0.86));
  for(var k=0;k<ps.length;k++){
    var p=ps[k];
    if(k<use){
      var id=order[k%n]*2;
      p.tx=pts[id]; p.ty=pts[id+1]; p.has=true;
    } else p.has=false;
  }
  mode='shape'; trail=opts.trail||0.3;
}
function release(){ mode='galaxy'; trail=0.24; for(var i=0;i<ps.length;i++) ps[i].has=false; }
function explode(power){
  mode='galaxy'; trail=0.19;
  for(var i=0;i<ps.length;i++){
    var p=ps[i], dx=p.x-CX, dy=p.y-CY, d=Math.hypot(dx,dy)||1;
    p.vx+=(dx/d)*(power*(0.5+Math.random()));
    p.vy+=(dy/d)*(power*(0.5+Math.random()));
    p.has=false;
  }
}
function gather(frac){
  var R=Math.min(W,H)*frac;
  for(var i=0;i<ps.length;i++){
    var p=ps[i], a=Math.random()*Math.PI*2, r=Math.pow(Math.random(),.6)*R;
    p.tx=CX+Math.cos(a)*r; p.ty=CY+Math.sin(a)*r; p.has=true;
  }
  mode='shape'; trail=0.3;
}

/* ================= petals ================= */
var petals=[];
function mkPetal(top){
  return {
    x:Math.random()*W,
    y: top? -40-Math.random()*H : Math.random()*H,
    vy:0.4+Math.random()*0.8,
    sway:Math.random()*Math.PI*2, ss:0.011+Math.random()*0.022,
    amp:30+Math.random()*62,
    rot:Math.random()*Math.PI*2, vr:(Math.random()-.5)*0.016,
    sz:0.42+Math.random()*0.66,
    sprite:PETS[(Math.random()*PETS.length)|0],
    al:0.16+Math.random()*0.3
  };
}
for(var pi=0;pi<(reduce?8:(mobile?16:28));pi++) petals.push(mkPetal(false));

/* ================= confetti ================= */
var conf=[];
var CCOL=['#FF4D8D','#E850AA','#F7CE7A','#6FE3D4','#A8F06A','#FFF2F7','#FF9B4D','#B892FF'];
function popper(x,y,ang,n,spd){
  for(var i=0;i<n;i++){
    var a=ang+(Math.random()-.5)*0.85, v=spd*(0.45+Math.random()*0.85);
    conf.push({
      x:x, y:y, vx:Math.cos(a)*v, vy:Math.sin(a)*v,
      w:4+Math.random()*7, h:7+Math.random()*12,
      rot:Math.random()*6.28, vr:(Math.random()-.5)*0.34,
      c:CCOL[(Math.random()*CCOL.length)|0],
      life:1, fade:0.0036+Math.random()*0.004,
      flip:Math.random()*6.28, fs:0.1+Math.random()*0.17
    });
  }
}
function celebrate(){
  var bottom=H*0.96;
  popper(-10, bottom, -Math.PI*0.33, mobile?64:96, 17);
  popper(W+10, bottom, -Math.PI*0.67, mobile?64:96, 17);
  setTimeout(function(){
    popper(W*0.5, H*0.62, -Math.PI*0.5, mobile?70:104, 15);
  },260);
  setTimeout(function(){
    popper(-10, bottom, -Math.PI*0.37, mobile?44:66, 15);
    popper(W+10, bottom, -Math.PI*0.63, mobile?44:66, 15);
  },680);
}

/* ================= emoji orbit ================= */
var EMO=['🎉','💕','🌸','🎂','✨','💖','🌷','🎈','💝','🌺'];
var orb=[], emoOn=false, emoAlpha=0, emoRot=0;
(function(){
  var n=EMO.length, g=Math.PI*(3-Math.sqrt(5));
  for(var i=0;i<n;i++){
    var y=1-(i/(n-1))*2, r=Math.sqrt(Math.max(0,1-y*y)), th=g*i;
    orb.push({x:Math.cos(th)*r, y:y, z:Math.sin(th)*r, t:EMO[i]});
  }
})();
function drawEmoji(){
  if(emoAlpha<=0.004) return;
  var R=Math.min(W,H)*(mobile?0.42:0.34), fov=620;
  emoRot+=0.0036;
  var list=[];
  for(var i=0;i<orb.length;i++){
    var o=orb[i];
    var cs=Math.cos(emoRot), sn=Math.sin(emoRot);
    var xr=o.x*cs-o.z*sn, zr=o.x*sn+o.z*cs;
    list.push({x:xr*R, y:o.y*R*0.66, z:zr*R, t:o.t});
  }
  list.sort(function(a,b){return a.z-b.z;});
  ctx.save();
  ctx.globalCompositeOperation='source-over';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  for(var k=0;k<list.length;k++){
    var p=list[k], sc=fov/(fov+p.z+R);
    var fs=Math.max(14,(mobile?25:31)*sc);
    var al=emoAlpha*Math.max(0.12,Math.min(1,(sc-0.52)*2.1));
    ctx.globalAlpha=al;
    ctx.font=fs+'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    ctx.fillText(p.t, CX+p.x*sc, CY+p.y*sc);
  }
  ctx.restore();
  ctx.globalAlpha=1;
}

/* ================= loop ================= */
var last=performance.now(), slow=0;
function frame(now){
  var dt=now-last; last=now;
  var f=Math.min(2.2,dt/16.667);

  ctx.globalCompositeOperation='source-over';
  ctx.fillStyle='rgba(26,7,18,'+trail+')';
  ctx.fillRect(0,0,W,H);

  /* petals (behind, soft) */
  ctx.globalCompositeOperation='source-over';
  for(var i=0;i<petals.length;i++){
    var q=petals[i];
    q.sway+=q.ss*f; q.rot+=q.vr*f;
    q.y+=q.vy*f; 
    var qx=q.x+Math.sin(q.sway)*q.amp;
    if(q.y>H+50){ petals[i]=mkPetal(true); continue; }
    var sp=q.sprite, sz=sp.width*q.sz;
    ctx.save();
    ctx.globalAlpha=q.al;
    ctx.translate(qx,q.y); ctx.rotate(q.rot);
    ctx.drawImage(sp,-sz/2,-sz/2,sz,sz);
    ctx.restore();
  }
  ctx.globalAlpha=1;

  /* hearts */
  var shape=(mode==='shape');
  ctx.globalCompositeOperation=shape?'source-over':'lighter';
  var k=shape?0.058:0.011, damp=shape?0.80:0.955;
  var lim=drawCount||ps.length;
  for(var n=0;n<lim;n++){
    var p=ps[n], gx, gy;
    if(shape&&p.has){ gx=p.tx; gy=p.ty; }
    else{
      p.a+=p.sp*dt;
      gx=CX+Math.cos(p.a)*p.r;
      gy=CY+Math.sin(p.a)*p.r*0.9;
    }
    p.vx+=(gx-p.x)*k*f; p.vy+=(gy-p.y)*k*f;
    p.vx*=Math.pow(damp,f); p.vy*=Math.pow(damp,f);
    p.x+=p.vx*f; p.y+=p.vy*f;
    p.rot+=p.vr*f; p.tw+=p.tws*f;

    var sp2=p.sprite;
    var base=(shape&&p.has)?0.92:1.18;
    var sz2=sp2.width*p.sz*base*0.5;
    var al2=(shape&&!p.has)?0.22:(shape?(0.86+Math.sin(p.tw)*0.14):(0.72+Math.sin(p.tw)*0.26));
    ctx.save();
    ctx.globalAlpha=Math.max(0,Math.min(1,al2));
    ctx.translate(p.x,p.y);
    ctx.rotate(shape&&p.has? p.rot*0.12 : p.rot*0.4);
    ctx.drawImage(sp2,-sz2/2,-sz2/2,sz2,sz2);
    ctx.restore();
  }
  ctx.globalAlpha=1;
  ctx.globalCompositeOperation='source-over';

  /* emoji orbit */
  if(emoOn&&emoAlpha<0.92) emoAlpha=Math.min(0.92,emoAlpha+0.012*f);
  drawEmoji();

  /* confetti */
  if(conf.length){
    for(var c=conf.length-1;c>=0;c--){
      var o=conf[c];
      o.vy+=0.30*f; o.vx*=Math.pow(0.986,f); o.vy*=Math.pow(0.992,f);
      o.x+=o.vx*f; o.y+=o.vy*f; o.rot+=o.vr*f; o.flip+=o.fs*f;
      o.life-=o.fade*f;
      if(o.life<=0||o.y>H+70){ conf.splice(c,1); continue; }
      ctx.save();
      ctx.globalAlpha=Math.max(0,Math.min(1,o.life*1.5));
      ctx.translate(o.x,o.y); ctx.rotate(o.rot);
      ctx.scale(1,Math.max(0.12,Math.abs(Math.cos(o.flip))));
      ctx.fillStyle=o.c;
      ctx.fillRect(-o.w/2,-o.h/2,o.w,o.h);
      ctx.restore();
    }
    ctx.globalAlpha=1;
  }

  /* adaptive quality */
  if(dt>27){ slow++; } else if(slow>0){ slow--; }
  if(slow>40 && lim>620){ drawCount=Math.floor(lim*0.72); slow=0; }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ================= reel ================= */
var REEL=[
  {m:'c2.mp4', t:'You have the kind of smile people remember.'},
  {m:'p1.jpg', t:'You are effortlessly beautiful.'},
  {m:'c3.mp4', t:'And you carry yourself like you know it.'},
  {m:'f1.jpg', t:'You are kind, even on the days you are tired.'},
  {m:'c6.mp4', t:'You make people feel welcome.'},
  {m:'p3.jpg', t:'You work harder than anyone ever sees.'},
  {m:'c4.mp4', t:'You are far smarter than you admit.'},
  {m:'f5.jpg', t:'You deserve every good thing coming your way.'},
  {m:'c1.mp4', t:'You are one of one, Erica.'},
  {m:'p4.jpg', t:'Never stop being exactly who you are.'}
];
var BEAT=5200, LEAD=900;
var film=$('#film'), capWrap=$('#capWrap'), cap=$('#cap'), dots=$('#dots');
var layers=[], medias=[];
(function buildReel(){
  var oldL=film.querySelectorAll('.lyr');
  for(var i=0;i<oldL.length;i++) oldL[i].remove();
  REEL.forEach(function(b,i){
    var l=document.createElement('div'); l.className='lyr';
    var el;
    if(/\.mp4$/.test(b.m)){
      el=document.createElement('video');
      el.muted=true; el.loop=true; el.defaultMuted=true;
      el.playsInline=true;
      el.setAttribute('playsinline',''); el.setAttribute('webkit-playsinline','');
      el.setAttribute('muted',''); el.preload='auto';
      el.src='assets/'+b.m;
    }else{
      el=document.createElement('img'); el.alt=''; el.src='assets/'+b.m;
    }
    l.appendChild(el);
    film.insertBefore(l,capWrap);
    layers.push(l); medias.push(el);
    var d=document.createElement('i'); dots.appendChild(d);
  });
})();
var dotEls=dots.querySelectorAll('i');
var beat=-1, reelTimer=null, leadTimer=null;

function warm(i){
  var el=medias[i];
  if(el&&el.tagName==='VIDEO'){ try{ el.currentTime=0; var pr=el.play(); if(pr&&pr.catch) pr.catch(function(){}); }catch(e){} }
}
function cool(i){
  var el=medias[i];
  if(el&&el.tagName==='VIDEO'){ try{ el.pause(); }catch(e){} }
}
function showBeat(i){
  if(i>=REEL.length){ endReel(); return; }
  var prev=beat; beat=i;
  cap.classList.add('hide');
  setTimeout(function(){
    cap.textContent=REEL[i].t;
    cap.classList.remove('hide');
  },300);
  layers[i].classList.remove('on');
  void layers[i].offsetWidth;
  layers[i].classList.add('on');
  if(prev>=0&&prev!==i) layers[prev].classList.remove('on');
  for(var d=0;d<dotEls.length;d++) dotEls[d].classList.toggle('on',d===i);
  if(prev>=0&&prev!==i) setTimeout(function(){ cool(prev); },1100);
  clearTimeout(leadTimer); clearTimeout(reelTimer);
  leadTimer=setTimeout(function(){ warm(i+1); }, BEAT-LEAD);
  reelTimer=setTimeout(function(){ showBeat(i+1); }, BEAT);
}
function startReel(){
  warm(0);
  dots.classList.add('on');
  $('#reel').classList.add('on');
  setTimeout(function(){ showBeat(0); },240);
  setTimeout(function(){ $('#b5').classList.add('show'); },3400);
}
function stopReel(){
  clearTimeout(reelTimer); clearTimeout(leadTimer);
  for(var i=0;i<medias.length;i++) cool(i);
  $('#reel').classList.remove('on'); dots.classList.remove('on');
  if(beat>=0) layers[beat].classList.remove('on');
  beat=-1;
}
function endReel(){ stopReel(); go(6); }

/* ================= scenes ================= */
var timers=[];
function at(fn,ms){ timers.push(setTimeout(fn,ms)); }
function clearAll(){ timers.forEach(clearTimeout); timers=[]; }
function scene(id){
  var all=document.querySelectorAll('.scene');
  for(var i=0;i<all.length;i++) all[i].classList.toggle('on',all[i].id===id);
}
var score=$('#score');

function go(n){
  clearAll();
  if(n!==5) stopReel();

  if(n===1){
    scene('s1');
    $('#giftWrap').classList.remove('on');
    explode(5.2);
    at(function(){ morphTo(textShape(['ERICA'],'900','Fraunces,serif',0.82,1), {fill:0.84,trail:0.3}); },1150);
    at(function(){ emoOn=true; },1900);
  }

  else if(n===2){
    scene('s2');
    emoOn=false; emoAlpha=0;
    gather(0.1);
    at(function(){ $('#giftWrap').classList.add('on'); },520);
  }

  else if(n===3){
    scene('s3');
    $('#giftWrap').classList.remove('on');
    explode(13);
    celebrate();
    $('#boomText').classList.add('on');
    at(function(){ $('#bl1').classList.add('go'); },120);
    at(function(){ $('#bl2').classList.add('go'); },620);
    at(function(){ $('#blSub').classList.add('go'); },1500);
    at(function(){ emoOn=true; },1800);
    at(function(){ $('#b3').classList.add('show'); },4200);
  }

  else if(n===4){
    scene('s4');
    $('#boomText').classList.remove('on');
    $('#bl1').classList.remove('go'); $('#bl2').classList.remove('go'); $('#blSub').classList.remove('go');
    emoOn=false; emoAlpha=0;
    release();
  }

  else if(n===5){
    scene('s5');
    release();
    startReel();
  }

  else if(n===6){
    scene('s6');
    emoOn=false; emoAlpha=0;
    explode(6);
    at(function(){ morphTo(heartShape(0.5),{fill:0.86,step:mobile?3:2,trail:0.3}); },900);
    at(function(){ release(); $('#finale').classList.add('lit'); },5800);
    ['#f1','#f2','#f3','#f4','#f5'].forEach(function(sel,i){
      at(function(){ $(sel).classList.add('show'); }, 6000+i*1450);
    });
    at(function(){ $('#b6').classList.add('show'); },13400);
  }
}

/* ================= wiring ================= */
$('#b1').addEventListener('click',function(){ go(2); });
$('#gift').addEventListener('click',function(){ go(3); });
$('#b3').addEventListener('click',function(){ go(4); });
$('#b4').addEventListener('click',function(){ go(5); });
$('#b5').addEventListener('click',function(){ endReel(); });
$('#b6').addEventListener('click',function(){
  ['#f1','#f2','#f3','#f4','#f5'].forEach(function(s){ $(s).classList.remove('show'); });
  $('#finale').classList.remove('lit');
  $('#b6').classList.remove('show'); $('#b3').classList.remove('show'); $('#b5').classList.remove('show');
  go(1);
});

/* ================= preload ================= */
var ASSETS=['hero.jpg','p1.jpg','p3.jpg','p4.jpg','f1.jpg','f5.jpg',
            'c1.mp4','c2.mp4','c3.mp4','c4.mp4','c6.mp4'];
var done=0, total=ASSETS.length;
var bar=$('#bar').firstElementChild, pct=$('#pct'), goBtn=$('#go');
function tick(){
  done++;
  var p=Math.round(done/total*100);
  bar.style.width=p+'%';
  pct.textContent=p<100?p+'%':'Ready';
  if(done>=total){ goBtn.disabled=false; goBtn.style.opacity='1'; }
}
$('#heroImg').src='assets/hero.jpg';
ASSETS.forEach(function(a){
  if(/\.mp4$/.test(a)){
    var v=document.createElement('video');
    v.muted=true; v.preload='auto'; v.playsInline=true;
    v.setAttribute('playsinline',''); v.setAttribute('muted','');
    var fired=false;
    var ok=function(){ if(!fired){ fired=true; tick(); } };
    v.addEventListener('canplaythrough',ok,{once:true});
    v.addEventListener('loadeddata',function(){ setTimeout(ok,1400); },{once:true});
    v.addEventListener('error',ok,{once:true});
    v.src='assets/'+a;
    setTimeout(ok,9000);
  }else{
    var im=new Image();
    im.onload=tick; im.onerror=tick;
    im.src='assets/'+a;
  }
});
setTimeout(function(){ if(done<total){ done=total-1; tick(); } },12000);

goBtn.addEventListener('click',function(){
  if(goBtn.disabled) return;
  try{ score.volume=0; score.play(); var v=0;
    var fi=setInterval(function(){ v=Math.min(.62,v+.03); score.volume=v; if(v>=.62) clearInterval(fi); },110);
  }catch(e){}
  go(1);
});

document.addEventListener('keydown',function(e){
  if((e.key===' '||e.key==='Enter')&&!(e.target&&e.target.closest&&e.target.closest('button'))){
    e.preventDefault();
    var b=document.querySelector('.scene.on .btn:not([disabled])');
    if(b) b.click();
  }
});
})();
