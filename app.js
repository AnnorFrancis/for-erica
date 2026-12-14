(function(){
'use strict';
var A='assets/';
var $=function(s){return document.querySelector(s)};
var reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
var mobile=innerWidth<760;

/* ============================================================
   CANVAS + PARTICLE ENGINE
   ============================================================ */
var cv=$('#fx'), ctx=cv.getContext('2d',{alpha:false});
var W=0,H=0,DPR=1,CX=0,CY=0;
var COUNT = reduce?500 : (mobile?1900:3800);

function resize(){
  DPR=Math.min(devicePixelRatio||1,2);
  W=innerWidth; H=innerHeight;
  cv.width=Math.floor(W*DPR); cv.height=Math.floor(H*DPR);
  ctx.setTransform(1,0,0,1,0,0); ctx.scale(DPR,DPR);
  CX=W/2; CY=H/2;
  ctx.fillStyle='#05040A'; ctx.fillRect(0,0,W,H);
}

/* pre-rendered glow sprites — far cheaper than per-particle gradients */
function sprite(r,g,b,size){
  var c=document.createElement('canvas'); c.width=c.height=size;
  var x=c.getContext('2d');
  var gr=x.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);
  gr.addColorStop(0,'rgba('+r+','+g+','+b+',1)');
  gr.addColorStop(.28,'rgba('+r+','+g+','+b+',.55)');
  gr.addColorStop(.6,'rgba('+r+','+g+','+b+',.14)');
  gr.addColorStop(1,'rgba('+r+','+g+','+b+',0)');
  x.fillStyle=gr; x.fillRect(0,0,size,size);
  return c;
}
var SP=[];
function buildSprites(){
  var s = mobile?20:26;
  SP=[ sprite(245,201,107,s), sprite(255,244,216,s), sprite(232,163,61,s), sprite(232,121,138,s) ];
}

/* ---- particles ---- */
var ps=[], mode='galaxy', trail=0.26, jitter=1;
function initParticles(){
  ps.length=0;
  for(var i=0;i<COUNT;i++){
    var ang=Math.random()*Math.PI*2;
    var rad=Math.pow(Math.random(),.62)*(Math.max(W,H)*0.56)+24;
    ps.push({
      x:CX+Math.cos(ang)*rad, y:CY+Math.sin(ang)*rad*0.86,
      vx:0, vy:0, tx:0, ty:0, has:false,
      a:ang, r:rad, sp:(0.0009+Math.random()*0.0022)*(Math.random()<.5?-1:1),
      sz:(Math.random()*0.75+0.42), al:Math.random()*0.5+0.42,
      im: Math.random()<0.62?0 : (Math.random()<0.6?1 : (Math.random()<0.7?2:3)),
      ph:Math.random()*6.28
    });
  }
}

/* ---- shape sampling ---- */
var off=document.createElement('canvas');
var offx=off.getContext('2d',{willReadFrequently:true});
function samplePoints(drawFn,step){
  var w=Math.max(2,Math.floor(W)), h=Math.max(2,Math.floor(H));
  off.width=w; off.height=h;
  offx.clearRect(0,0,w,h);
  offx.fillStyle='#fff';
  drawFn(offx,w,h);
  var d;
  try{ d=offx.getImageData(0,0,w,h).data; }catch(e){ return []; }
  var pts=[];
  for(var y=0;y<h;y+=step){
    var row=y*w;
    for(var x=0;x<w;x+=step){
      if(d[(row+x)*4+3]>128) pts.push(x,y);
    }
  }
  return pts;
}
function fitFont(x,text,maxW,weight,fam,cap){
  var fs=10;
  for(var t=10;t<=cap;t+=2){
    x.font=weight+' '+t+'px '+fam;
    if(x.measureText(text).width<=maxW) fs=t; else break;
  }
  return fs;
}
function textShape(lines,weight,fam,widthFrac,gap){
  return function(x,w,h){
    var maxW=w*widthFrac;
    var cap=Math.min(w*0.42,h*0.3);
    var fs=cap;
    for(var i=0;i<lines.length;i++) fs=Math.min(fs, fitFont(x,lines[i],maxW,weight,fam,Math.floor(cap)));
    x.font=weight+' '+fs+'px '+fam;
    x.textAlign='center'; x.textBaseline='middle';
    x.fillStyle='#fff';
    var lh=fs*gap, total=lh*(lines.length-1);
    for(var j=0;j<lines.length;j++) x.fillText(lines[j], w/2, h/2 - total/2 + j*lh);
  };
}
function heartShape(frac){
  return function(x,w,h){
    var s=Math.min(w,h)*frac/34;
    x.save(); x.translate(w/2,h/2); x.scale(s,s);
    x.beginPath();
    for(var t=0;t<=6.2832;t+=0.008){
      var px=16*Math.pow(Math.sin(t),3);
      var py=-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t));
      if(t===0) x.moveTo(px,py); else x.lineTo(px,py);
    }
    x.closePath(); x.fillStyle='#fff'; x.fill(); x.restore();
  };
}

function morphTo(drawFn,opts){
  opts=opts||{};
  var step = mobile?3:3;
  var pts=samplePoints(drawFn,step);
  var n=pts.length/2;
  if(n<40){ release(); return; }
  // shuffle indices so assignment looks organic
  var idx=new Int32Array(n);
  for(var i=0;i<n;i++) idx[i]=i;
  for(var k=n-1;k>0;k--){ var j=(Math.random()*(k+1))|0; var tmp=idx[k];idx[k]=idx[j];idx[j]=tmp; }
  var use=Math.floor(ps.length*(opts.fill||0.84));
  for(var p=0;p<ps.length;p++){
    if(p<use){
      var q=idx[p%n]*2;
      ps[p].tx=pts[q]; ps[p].ty=pts[q+1]; ps[p].has=true;
    } else {
      ps[p].has=false;
    }
  }
  mode='shape'; trail=0.38; jitter=opts.jitter!==undefined?opts.jitter:0.55;
}
function release(){ mode='galaxy'; trail=0.24; jitter=1;
  for(var i=0;i<ps.length;i++) ps[i].has=false; }
function explode(power){
  release(); trail=0.18;
  for(var i=0;i<ps.length;i++){
    var p=ps[i], dx=p.x-CX, dy=p.y-CY, d=Math.sqrt(dx*dx+dy*dy)||1;
    p.vx += (dx/d)*(Math.random()*power+power*0.3);
    p.vy += (dy/d)*(Math.random()*power+power*0.3);
  }
}
function gather(frac){
  // pull particles into a tight luminous orb
  var R=Math.min(W,H)*frac;
  for(var i=0;i<ps.length;i++){
    var p=ps[i], a=Math.random()*6.2832, r=Math.pow(Math.random(),.5)*R;
    p.tx=CX+Math.cos(a)*r; p.ty=CY+Math.sin(a)*r; p.has=true;
  }
  mode='shape'; trail=0.3; jitter=1.4;
}

/* ---- orbiting 3-D words ---- */
var WORDS=['ERICA','HAPPY BIRTHDAY','RARE','GOLDEN','ONE OF ONE','UNFORGETTABLE','TODAY IS YOURS','ERICA'];
var orbs=[], wordsOn=false, wAng=0;
function buildWords(){
  orbs=[];
  var R=Math.min(W,H)*0.44;
  for(var i=0;i<WORDS.length;i++){
    var phi=Math.acos(-1+(2*i+1)/WORDS.length);
    var th=Math.sqrt(WORDS.length*Math.PI)*phi;
    orbs.push({
      t:WORDS[i],
      x:R*Math.cos(th)*Math.sin(phi),
      y:R*Math.cos(phi)*0.72,
      z:R*Math.sin(th)*Math.sin(phi)
    });
  }
}
function drawWords(){
  if(!wordsOn) return;
  wAng+=0.0024;
  var fov=Math.min(W,H)*1.15;
  ctx.globalCompositeOperation='source-over';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  for(var i=0;i<orbs.length;i++){
    var o=orbs[i];
    var xr=o.x*Math.cos(wAng)-o.z*Math.sin(wAng);
    var zr=o.x*Math.sin(wAng)+o.z*Math.cos(wAng);
    var sc=fov/(fov+zr+Math.min(W,H)*0.5);
    if(sc<=0.05) continue;
    var al=Math.max(0,Math.min(1,(sc-0.45)*1.5))*wordsAlpha;
    if(al<=0.01) continue;
    var fs=Math.max(8,13*sc*(mobile?1:1.3));
    ctx.font='600 '+fs.toFixed(1)+'px Figtree, system-ui, sans-serif';
    ctx.fillStyle='rgba(245,201,107,'+(al*0.72).toFixed(3)+')';
    ctx.save();
    ctx.translate(CX+xr*sc, CY+o.y*sc);
    ctx.letterSpacing && (ctx.letterSpacing='2px');
    ctx.fillText(o.t,0,0);
    ctx.restore();
  }
  ctx.letterSpacing && (ctx.letterSpacing='0px');
}
var wordsAlpha=0;

/* ---- main loop with adaptive quality ---- */
var last=performance.now(), slow=0, drawCount=0;
function frame(now){
  var dt=Math.min(40,now-last); last=now;
  ctx.globalCompositeOperation='source-over';
  ctx.fillStyle='rgba(5,4,10,'+trail+')';
  ctx.fillRect(0,0,W,H);

  ctx.globalCompositeOperation='lighter';
  var shape = (mode==='shape');
  var k = shape?0.062:0.012, damp = shape?0.80:0.955;
  var lim = drawCount||ps.length;
  for(var i=0;i<lim;i++){
    var p=ps[i], gx,gy;
    if(shape && p.has){ gx=p.tx; gy=p.ty; }
    else {
      p.a+=p.sp*dt;
      gx=CX+Math.cos(p.a)*p.r;
      gy=CY+Math.sin(p.a)*p.r*0.86;
    }
    p.vx+=(gx-p.x)*k; p.vy+=(gy-p.y)*k;
    p.vx*=damp; p.vy*=damp;
    p.x+=p.vx; p.y+=p.vy;
    p.ph+=0.03;
    var tw=0.72+Math.sin(p.ph)*0.28;
    var sz=(shape&&p.has?1.5:2.5)*p.sz*(mobile?5.5:7)+ (jitter*Math.sin(p.ph*1.7));
    if(sz<1) sz=1;
    ctx.globalAlpha=p.al*tw*(shape&&!p.has?0.3:1);
    ctx.drawImage(SP[p.im], p.x-sz/2, p.y-sz/2, sz, sz);
  }
  ctx.globalAlpha=1;
  drawWords();

  // adaptive: if we are consistently slow, shed particles once
  if(dt>26){ slow++; } else if(slow>0){ slow--; }
  if(slow>35 && (drawCount||ps.length)>700){
    drawCount=Math.floor((drawCount||ps.length)*0.72); slow=0;
  }
  requestAnimationFrame(frame);
}

/* ============================================================
   AUDIO
   ============================================================ */
var score=$('#score'), fadeId=null;
function fadeTo(v,ms){
  if(fadeId) cancelAnimationFrame(fadeId);
  var from=score.volume, t0=performance.now();
  (function st(n){
    var t=Math.min(1,(n-t0)/ms);
    score.volume=Math.max(0,Math.min(1,from+(v-from)*t));
    if(t<1) fadeId=requestAnimationFrame(st);
  })(performance.now());
}

/* ============================================================
   THE REEL  (preloaded, crossfaded — no pause/restart stutter)
   ============================================================ */
var REEL=[
 {m:'c2.mp4', t:"You're easy to notice."},
 {m:'p1.jpg', t:"Harder to forget."},
 {m:'c3.mp4', t:"You walk in and the room adjusts."},
 {m:'f1.jpg', t:"You make it look effortless."},
 {m:'c6.mp4', t:"It isn't. I've watched you work."},
 {m:'p3.jpg', t:"And you still show up smiling."},
 {m:'c4.mp4', t:"Every single time."},
 {m:'f5.jpg', t:"Not many people can do that."},
 {m:'c1.mp4', t:"You can."},
 {m:'p4.jpg', t:"That's the part I keep noticing."}
];
var BEAT=4600, LEAD=800;
var cels=[], reelIdx=-1, reelT=null, leadT=null;

function buildReel(){
  var film=$('#film'), glow=$('#filmGlow');
  var dotWrap=$('#dots');
  REEL.forEach(function(b,i){
    var d=document.createElement('div');
    d.className='cel'+(i%2?' alt':'');
    var el;
    if(/\.mp4$/.test(b.m)){
      el=document.createElement('video');
      el.muted=true; el.defaultMuted=true; el.loop=true;
      el.playsInline=true;
      el.setAttribute('playsinline',''); el.setAttribute('webkit-playsinline','');
      el.setAttribute('muted',''); el.preload='auto';
      el.src=A+b.m;
    }else{
      el=document.createElement('img'); el.alt=''; el.decoding='async'; el.src=A+b.m;
    }
    d.appendChild(el);
    film.insertBefore(d,glow);
    cels.push(d);
    var dot=document.createElement('b'); dotWrap.appendChild(dot);
  });
}
function warm(i){ // start the next clip early so the crossfade is seamless
  var c=cels[i]; if(!c) return;
  var v=c.querySelector('video');
  if(v && v.paused){ try{v.currentTime=0;}catch(e){} var p=v.play(); if(p&&p.catch)p.catch(function(){}); }
}
function cool(i){
  var c=cels[i]; if(!c) return;
  var v=c.querySelector('video');
  if(v && !v.paused) v.pause();
}
function reelGo(i){
  if(reelT){clearTimeout(reelT);reelT=null;}
  if(leadT){clearTimeout(leadT);leadT=null;}
  var prev=reelIdx; reelIdx=i;
  if(i>=REEL.length){ endReel(); return; }

  warm(i);
  cels.forEach(function(c,n){ c.classList.toggle('on', n===i); });
  var m=cels[i].querySelector('img,video');
  if(m && !reduce){ m.style.animation='none'; void m.offsetWidth; m.style.animation=''; }

  var dots=$('#dots').children;
  for(var n=0;n<dots.length;n++) dots[n].className = (n===i?'live':'');

  var fl=$('#flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');

  var cp=$('#capT');
  cp.classList.remove('on'); void cp.offsetWidth;
  cp.textContent=REEL[i].t; cp.classList.add('on');

  if(prev>=0 && prev!==i) setTimeout(function(){ if(reelIdx!==prev) cool(prev); },900);

  leadT=setTimeout(function(){ warm(i+1); }, BEAT-LEAD);
  reelT=setTimeout(function(){ reelGo(i+1); }, BEAT);
}
function endReel(){
  cels.forEach(function(c,n){ c.classList.remove('on'); cool(n); });
  $('#reel').classList.remove('on');
  $('#dots').classList.remove('on');
  go(5);
}

/* ============================================================
   SCENES
   ============================================================ */
var scenes=['s0','s1','s2','s2b','s3','s4'];
var cur=0, tms=[];
function clearT(){ tms.forEach(clearTimeout); tms=[]; }
function at(fn,ms){ var id=setTimeout(fn,ms); tms.push(id); return id; }
function showScene(id){
  scenes.forEach(function(s){ $('#'+s).classList.toggle('on', s===id); });
}
function restartAnims(sel){
  document.querySelectorAll(sel).forEach(function(e){
    e.style.animation='none'; void e.offsetWidth; e.style.animation='';
  });
}

function go(n){
  clearT();
  if(reelT){clearTimeout(reelT);reelT=null;}
  if(leadT){clearTimeout(leadT);leadT=null;}
  cur=n;

  if(n===1){                                   // ---- THE NAME ----
    $('#orbWrap').classList.remove('on');
    $('#reel').classList.remove('on');
    showScene('s1');
    explode(7);
    wordsAlpha=0;
    at(function(){
      morphTo(textShape(['ERICA'],'900','Fraunces, Georgia, serif',0.84,1.05),{jitter:0.5});
      wordsOn=true;
      var a=0, iv=setInterval(function(){ a+=0.03; wordsAlpha=Math.min(1,a); if(a>=1)clearInterval(iv); },40);
    },1150);
    restartAnims('#s1 .fadeUp');
  }

  else if(n===2){                              // ---- THE GIFT ----
    showScene('s2');
    wordsAlpha=0; wordsOn=false;
    explode(5);
    at(function(){ gather(0.085); },900);
    at(function(){ $('#orbWrap').classList.add('on'); },1900);
    restartAnims('#s2 .fadeUp');
  }

  else if(n===3){                              // ---- THE CARD ----
    $('#orbWrap').classList.remove('on');
    explode(13);
    showScene('s2b');
    at(function(){ release(); },700);
  }

  else if(n===4){                              // ---- THE REEL ----
    showScene('s3'); $('#b3').classList.remove('show');
    release(); trail=0.5;
    $('#reel').classList.add('on');
    $('#dots').classList.add('on');
    reelGo(0);
    at(function(){ $('#b3').classList.add('show'); },3000);
  }

  else if(n===5){                              // ---- THE FINALE ----
    $('#reel').classList.remove('on');
    $('#dots').classList.remove('on');
    cels.forEach(function(c,i){ c.classList.remove('on'); cool(i); });
    showScene('s4');
    fadeTo(0.62,1500);
    explode(6);
    at(function(){ morphTo(heartShape(0.46),{jitter:0.9}); },1100);
    at(function(){
      morphTo(textShape(['HAPPY','BIRTHDAY'],'900','Fraunces, Georgia, serif',0.9,1.0),{jitter:0.45});
    },4200);
    at(function(){ morphTo(textShape(['ERICA'],'900','Fraunces, Georgia, serif',0.7,1.05),{jitter:0.5});
      wordsOn=true; wordsAlpha=0.9; },7600);
    at(function(){ release(); trail=0.3; },10600);
    at(function(){
      var iv=setInterval(function(){
        wordsAlpha-=0.045;
        if(wordsAlpha<=0){ wordsAlpha=0; wordsOn=false; clearInterval(iv); }
      },40);
    },9400);
    var fins=document.querySelectorAll('#s4 .fin');
    fins.forEach(function(p){ p.classList.remove('show'); });
    fins.forEach(function(p,i){ at(function(){ p.classList.add('show'); }, 10200+i*1500); });
    at(function(){ $('#b4').classList.add('show'); }, 10200+fins.length*1500+700);
  }
}

/* ============================================================
   PRELOAD
   ============================================================ */
function preloadAll(onProgress){
  var list=REEL.map(function(b){return b.m;}).concat(['hero.jpg']);
  var done=0, total=list.length+1;
  function tick(){ done++; onProgress(Math.round(done/total*100)); }
  var jobs=list.map(function(src){
    return new Promise(function(res){
      var fin=false, ok=function(){ if(fin)return; fin=true; tick(); res(); };
      setTimeout(ok,12000);
      if(/\.mp4$/.test(src)){
        var v=document.createElement('video');
        v.muted=true; v.playsInline=true; v.preload='auto';
        v.addEventListener('canplaythrough',ok,{once:true});
        v.addEventListener('error',ok,{once:true});
        v.src=A+src; v.load();
      }else{
        var im=new Image(); im.onload=ok; im.onerror=ok; im.src=A+src;
      }
    });
  });
  jobs.push(new Promise(function(res){
    var fin=false, ok=function(){ if(fin)return; fin=true; tick(); res(); };
    setTimeout(ok,12000);
    score.addEventListener('canplaythrough',ok,{once:true});
    score.addEventListener('error',ok,{once:true});
    score.load();
  }));
  return Promise.all(jobs);
}

/* ============================================================
   BOOT
   ============================================================ */
function boot(){
  resize(); buildSprites(); initParticles(); buildWords();
  buildReel();
  $('#cardImg').src=A+'hero.jpg';
  requestAnimationFrame(frame);

  var bar=$('#bar').firstElementChild, pct=$('#pct');
  preloadAll(function(p){ bar.style.width=p+'%'; pct.textContent='LOADING '+p+'%'; })
   .then(function(){
      bar.style.width='100%'; pct.textContent='READY';
      var b=$('#begin'); b.disabled=false;
   });

  $('#begin').addEventListener('click',function(){
    score.volume=0;
    var p=score.play(); if(p&&p.catch)p.catch(function(){});
    fadeTo(0.5,2600);
    go(1);
  });
  $('#b1').addEventListener('click',function(){ go(2); });
  $('#orb').addEventListener('click',function(){ go(3); });
  $('#b2').addEventListener('click',function(){ go(4); });
  $('#b3').addEventListener('click',function(){ endReel(); });
  $('#b4').addEventListener('click',function(){
    $('#b4').classList.remove('show');
    document.querySelectorAll('#s4 .fin').forEach(function(p){ p.classList.remove('show'); });
    fadeTo(0.5,1200); go(1);
  });

  // tap the reel to skip a beat
  $('#film').addEventListener('click',function(){ if(cur===4) reelGo(reelIdx+1); });

  addEventListener('resize',function(){
    resize(); buildWords();
    if(mode==='shape') release();
  });
  document.addEventListener('visibilitychange',function(){
    if(document.hidden){ score.pause(); }
    else if(cur>0){ var p=score.play(); if(p&&p.catch)p.catch(function(){}); }
  });
}
boot();
})();
