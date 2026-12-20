/* Compact perspective point renderer. World coordinates use the height of the tree as one unit. */
(function(host){
'use strict';
const {sin,cos,sqrt,floor,min,max,pow,abs,PI,exp}=Math,TAU=PI*2;
const clip=(x,l=0,h=1)=>max(l,min(h,x)), mix=(a,b,k)=>a+(b-a)*k;
function ramp(a,b,t){const p=clip((t-a)/(b-a));return p*p*(3-2*p)}
function rng(seed){return ()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}}
function createShow(make,art,spec,width,height,quality=1){
 const W=width,H=height,K=W/H,portrait=K<.94,ref=min(H,W*1.14),px=ref/900;
 const cv=(w,h)=>make(max(1,Math.round(w)),max(1,Math.round(h)));
 const scene=cv(W,H),pix=cv(W,H),soft=cv(W/4,H/4),fog=cv(W/16,H/16);
 const c=scene.getContext('2d',{alpha:false}),p=pix.getContext('2d');
 const buf=new Float32Array(W*H*3),im=p.createImageData(W,H),data=im.data;
 const bright=new Uint8ClampedArray(32768);
 for(let i=0;i<bright.length;i++)bright[i]=255*(1-exp(-i/710));
 const R=rng(194711),random=(a,b)=>a+(b-a)*R(),normal=()=>R()+R()+R()-1.5;
 const points=[],lights=[],drifters=[],stars=[];
 const ice=spec.ice;
 const col=spec.palette.map(cl=>cl.map(channel=>channel/255));
 const add=(x,y,z,tone,power,group=0,twinkle=.7,special=0)=>{
    let a=col[tone],k=R(),loose=R(),u=random(-1.3,1.3),v=random(-1.1,1.3),w=random(-.86,.86);
    points.push(x,y,z,a[0],a[1],a[2],power,k*TAU,1+floor(R()*4),group,twinkle,special,u,v,w,loose);
 };
 const polar=(r,a,y,...args)=>add(r*cos(a),y,r*sin(a),...args);
 const lamp=(r,a,y,tone,size,group=0,type=0)=>lights.push({x:r*cos(a),z:r*sin(a),y,tone,size,group,type,k:R(),p:R()*TAU});
 const boughs=[];
 spec.plant({boughs,R,random,normal,polar,lamp,add,TAU,quality,clip,ramp});
 const stride=16,count=points.length/stride;
 // Shuffle so dropping work never cuts the top off the tree.
 for(let i=count-1;i>0;i--){
    const j=floor(R()*(i+1))*stride,a=i*stride;
    for(let k=0;k<stride;k++){const x=points[j+k];points[j+k]=points[a+k];points[a+k]=x}
 }
 const pts=new Float32Array(points);points.length=0;
 const starCount=floor((ice?1180:2050)*clip(K,.7,1.8));
 for(let i=0;i<starCount;i++)stars.push([R(),R(),R(),R(),R(),1+floor(3*R())]);
 for(let i=0;i<(ice?540:265);i++)drifters.push([R(),R(),R(),R(),R(),1+floor(3*R())]);
 const bloomSprites=new Map();
 function sprite(tone,type){
   const code=tone*10+type;
   if(bloomSprites.has(code))return bloomSprites.get(code);
   const img=cv(144,144),g=img.getContext('2d'),[r,b,l]=spec.palette[tone];
   const rgba=(a,u=1)=>'rgba('+[min(255,r*u)|0,min(255,b*u)|0,min(255,l*u)|0,a].join(',')+')';
   function ellipse(w,h,strength,core=false){
     g.save();g.scale(w,h);
     const fill=g.createRadialGradient(0,0,0,0,0,1);
     if(type===3){
       fill.addColorStop(0,rgba(.62));fill.addColorStop(.59,rgba(.54));fill.addColorStop(.75,rgba(.31));fill.addColorStop(.92,rgba(0))
     }else{
       fill.addColorStop(0,core?'#ffffff':rgba(strength,1.38));fill.addColorStop(.12,rgba(strength*.79,1.2));
       fill.addColorStop(.33,rgba(strength*.32));fill.addColorStop(.65,rgba(strength*.073));fill.addColorStop(1,rgba(0))
     }
     g.fillStyle=fill;g.fillRect(-1,-1,2,2);g.restore()
   }
   g.translate(72,72);g.globalCompositeOperation='lighter';
   if(type===3)ellipse(68,68,1);
   else{
     ellipse(68,68,type===0?.37:.43);
     if(type===1||type===2){
       g.save();g.rotate(type===1?.036:PI*.25);
       ellipse(69,2.1,1);ellipse(2.1,62,.94);
       g.rotate(PI*.25);ellipse(34,1.6,.59);ellipse(1.6,35,.58);g.restore()
     }
     ellipse(17,17,.93,true);ellipse(7,7,.99,true)
   }
   bloomSprites.set(code,img);return img
 }
 function shine(x,y,r,tone,alpha=1,type=0){
   if(r<.2||alpha<.004||x<-r||y<-r||x>W+r||y>H+r)return;
   c.globalAlpha=clip(alpha);c.drawImage(sprite(tone,type),x-r,y-r,r*2,r*2)
 }
 function tint(x,y,rx,ry,rgb,opacity=1){
    c.save();c.translate(x,y);c.scale(rx,ry);
    const f=c.createRadialGradient(0,0,0,0,0,1);
    f.addColorStop(0,'rgba('+rgb+',1)');f.addColorStop(.32,'rgba('+rgb+',.47)');f.addColorStop(.73,'rgba('+rgb+',.063)');f.addColorStop(1,'rgba('+rgb+',0)');
    c.globalAlpha=clip(opacity);c.fillStyle=f;c.fillRect(-1,-1,2,2);c.restore()
 }
 let cam,rad,spread,cx,cy,ys,zs,bb,turns=[],gain,theta,flare,full;
 function point(x,y,z,g=0,loose=.5){
   const [rc,rs]=turns[g],X=x*rc-z*rs,Z=x*rs+z*rc,dy=y-.5;
   const shift=spread*loose;
   const D=1/(1-(Z*ys+dy*zs)*bb);
   return [cx+rad*D*(X+shift*x*2),cy+rad*D*(-dy*ys+(Z+shift)*zs-shift*(y-.5)),D,Z]
 }
 function atmosphere(){
   c.globalCompositeOperation='source-over';c.globalAlpha=1;
   spec.back({c,art,W,H,portrait,theta,rad,cx,cy,px,flare,tint,shine,ramp,point});
   c.globalCompositeOperation='lighter';
   for(let i=0;i<stars.length;i++){
     let a=stars[i],x=a[0]*W+sin(theta+a[2])*a[4]*10*px,y=a[1]*H;
     if(ice&&a[1]>.69)continue;
     let v=a[2]**5,k=.56+.44*cos(a[5]*theta+a[4]*TAU);
     let alpha=(ice?.41:.54)*(.25+.75*k)*(.24+.76*a[3]);
     c.globalAlpha=alpha;c.fillStyle=ice?'#d9edff':a[4]>.58?'#ffd4c7':'#fff4da';
     let s=(.63+1.55*v)*px;c.fillRect(x,y,max(.65,s),max(.65,s));
     if(v>.80)shine(x,y,(5+18*a[3])*px,0,alpha*1.6,v>.976?1:0)
   }
   c.globalAlpha=1;
 }
 function drawCloud(){
   buf.fill(0);
   const q=pts,up=ys,tilt=zs,l=rad,sc=bb,sw=sin(theta),cw=cos(theta);
   const energy=clip(rad/635,.45,1.95)**1.27*gain/quality**.56;
   const end=16*floor(full*count),cx0=cx,cy0=cy;
   for(let i=0;i<end;i+=stride){
      const gr=q[i+9],a=turns[gr],x=q[i],y=q[i+1],z=q[i+2],ph=q[i+7],rnd=q[i+15];
      let X=x*a[0]-z*a[1],Z=x*a[1]+z*a[0],Y=y-.5;
      if(spread>0&&gr!==2){
         const f=spread*(.17+.83*rnd),u=q[i+12],w=q[i+14];
         X+=f*(u*cw-w*sw);Z+=f*(u*sw+w*cw);Y+=q[i+13]*f;
      }
      const d=1/(1-(Z*up+Y*tilt)*sc);
      if(d<.1||d>3)continue;
      const xx=cx0+l*X*d,yy=cy0+l*(-Y*up+Z*tilt)*d;
      if(xx<0||yy<0||xx>=W-1||yy>=H-1)continue;
      const j=xx|0,k=yy|0,fx=xx-j,fy=yy-k,idx=(k*W+j)*3;
      let wave=.5+.5*sin(ph+theta*q[i+8]+1.56*sw);
      const tw=q[i+10],s=q[i+11],w2=wave*wave,w4=w2*w2,w8=w4*w4,w16=w8*w8;
      let light=energy*q[i+6]*(1-tw*.74+tw*(wave*.47+w8*1.85+w16*w16*w4*w2*1.92))*min(2,d*d);
      if(gr!==2){
         const off=y-cam.sweep;
         light*=clip(.72+Z*1.86,.28,1.2)*(1+1.16/(1+360*off*off));
         if(gr===1)light*=.68+.86*(.5+.5*cos(s*TAU-theta*3))**5;
      }else{
         const off=s-cam.ripple;
         light*=.58+1.08/(1+225*off*off);
      }
      const o=1-fx,v=1-fy;
      let h0=light*o*v,h1=light*fx*v,h2=light*o*fy,h3=light*fx*fy;
      for(let n=0;n<3;n++){
         const a=idx+n,b=a+W*3,val=q[i+n+3];
         buf[a]+=val*h0;buf[a+3]+=val*h1;buf[b]+=val*h2;buf[b+3]+=val*h3;
      }
   }
   for(let j=0,k=0;j<buf.length;j+=3,k+=4){
      data[k]=bright[min(32767,buf[j]|0)];data[k+1]=bright[min(32767,buf[j+1]|0)];data[k+2]=bright[min(32767,buf[j+2]|0)];data[k+3]=255
   }
   p.putImageData(im,0,0);
   const b=soft.getContext('2d'),f=fog.getContext('2d');
   b.drawImage(pix,0,0,soft.width,soft.height);f.drawImage(soft,0,0,fog.width,fog.height);
   c.globalCompositeOperation='lighter';c.globalAlpha=1;c.drawImage(pix,0,0);
   c.globalAlpha=ice?.36:.47;c.drawImage(soft,0,0,W,H);
   c.globalAlpha=ice?.42:.49;c.drawImage(fog,0,0,W,H);c.globalAlpha=1;
 }
 // A snowflake has six arms and several fern-like pairs of barbs. Build the
 // small optical textures once, then tumble and foreshorten them during flight.
 const S=rng(76983), flakes=[],landings=[],branches=[];
 function crystalTexture(kind) {
   const b=cv(128,128),g=b.getContext('2d');
   g.translate(64,64);g.strokeStyle=ice?'#e7f8ff':'#fff2e5';
   g.lineJoin='round';g.lineCap='round';
   const glow=g.createRadialGradient(0,0,0,0,0,62);
   glow.addColorStop(0,ice?'#acdcff9e':'#ffbca488');
   glow.addColorStop(.5,ice?'#aacfff2e':'#ffdcbe24');
   glow.addColorStop(1,'#ffffff00');
   g.fillStyle=glow;g.fillRect(-64,-64,128,128);
   for(let k=0;k<6;k++){
     g.lineWidth=kind?3.5:4.7;g.beginPath();g.moveTo(0,0);g.lineTo(0,-52);g.stroke();
     for(const side of [-1,1]){
       g.lineWidth=kind?2.8:3.6;
       g.beginPath();g.moveTo(0,-12);g.lineTo(9*side,-16);
       g.moveTo(0,-23);g.lineTo(15*side,-37);
       g.moveTo(0,-35);g.lineTo(9*side,-44);
       if(kind){g.moveTo(0,-41);g.lineTo(6*side,-48);g.moveTo(10*side,-33);g.lineTo(10*side,-39)}
       else {g.moveTo(0,-17);g.lineTo(10*side,-26);g.lineTo(0,-32)}
       g.stroke()
     }
     g.rotate(TAU/6)
   }
   return b
 }
 function flakeLens(focus){
   const b=cv(48,48),g=b.getContext('2d'),f=g.createRadialGradient(24,24,0,24,24,24);
   const clear=ice?'#b8daff00':'#ffe5cf00';
   f.addColorStop(0,'#fff');f.addColorStop(focus?.19:.45,ice?'#f1faffef':'#fff7ece6');
   f.addColorStop(focus?.36:.7,ice?(focus?'#dcefff9d':'#d0e7ff83'):(focus?'#ffebd4aa':'#ffe7ca7b'));
   f.addColorStop(focus?.57:.84,ice?'#9eceff26':'#ffb49129');f.addColorStop(1,clear);
   g.fillStyle=f;g.fillRect(0,0,48,48);return b
 }
 const crystals=[crystalTexture(0),crystalTexture(1)],focus=flakeLens(true),blur=flakeLens(false);
 const snowScale=clip(sqrt(K*1.1),.83,1.3)*(ice?1:.8)*(quality<.8?.77:1);
 for(let layer=0;layer<5;layer++){
    const total=[389,222,102,17,14][layer]*snowScale;
    for(let i=0;i<total;i++){
       flakes.push({layer,x:S()*1.14-.07,y:S(),scale:S(),a:S()*TAU,w:S(),n:S(),tilt:S(),v:S(),kind:i%2})
    }
 }
 // Pick real branch and ribbon vertices, so settled snow rotates with the tree.
 for(let i=0;i<pts.length&&landings.length<322;i+=stride){
    if(pts[i+9]!==(ice?0:1)||pts[i+1]<.04||pts[i+1]>.93)continue;
    const x=pts[i],y=pts[i+1],z=pts[i+2];
    if(ice&&sqrt(x*x+z*z)<.24*(1-y))continue;
    landings.push({x,y,z,at:S(),w:S(),spin:S()*TAU,wide:S()});
 }
 for(let k=0;k<2;k++){
   let best=Infinity,anchor;
   const a=spec.camera(PI*(.5+k),K,portrait).turns[(ice?0:1)],u=cos(a),v=sin(a);
   for(const p of landings){
     const x=p.x*u-p.z*v,z=p.x*v+p.z*u;
     const cost=abs(x-.123)+abs(p.y-.507)+.81*abs(z-.118);
     if(cost<best){best=cost;anchor=p}
   }
   branches.push(anchor)
 }
 function flake(x,y,r,alpha,twist,axis,kind){
   if(alpha<.012||r<.2||x< -r||x>W+r||y< -r||y>H+r)return;
   c.save();c.globalAlpha=clip(alpha);c.translate(x,y);
   c.rotate(twist);c.scale(1,axis);c.drawImage(crystals[kind],-r,-r,r*2,r*2);c.restore()
 }
 function snowfall(far){
   c.globalCompositeOperation='lighter';
   const breeze=.044*sin(theta)+.017*sin(2*theta+.6);
   for(const f of flakes){
     const j=f.layer;
     if((j===0)!==far)continue;
     const speed=j<1?1:j===1?(f.v>.6?2:1):j===2?2:j===3?2+floor(1.6*f.v):3+floor(2*f.v);
     const phase=f.a+theta*(1+floor(3*f.w));
     const h=(f.y+theta/TAU*speed+.021*sin(phase)+1)%1;
     const depth=.26+.22*j;
     const y=H*(h*(j===0&&ice?.751:1.074)-.035);
     const x=W*(f.x+depth*(.062*sin(phase)+.019*sin(2*phase+f.a)+breeze)+(.117+.14*f.w)*(h-.5)*depth);
     const sparkle=.5+.5*cos(phase*2+f.a),lens=.5+.5*sin(f.a+theta*2);
     let alpha=ramp(0,.098,h)*ramp(1,.907,h)*(.45+.5*f.n)*(.82+.18*sparkle);
     if(ice&&j<3)alpha*=ramp(.93,.68,y/H);
     if(x< -80*px||x>W+80*px||alpha<.014)continue;
     const r=px*(.54+.77*f.scale);
     if(j===0){
        c.globalAlpha=clip(alpha*.58);c.fillStyle=ice?'#c2e6ff':'#ffe0d2';
        c.beginPath();c.arc(x,y,max(.53,r*1.07),0,TAU);c.fill()
     }else if(j===1||j===2){
        const s=r*(j===1?4.5:8.1)*(.81+.37*lens);
        c.globalAlpha=clip(alpha*(j===1?.93:.76));c.drawImage(focus,x-s,y-s,2*s,2*s);
        if(f.w>.83)shine(x,y,s*2.7,0,alpha*sparkle*.5)
     }else if(j===3){
        const s=r*(9+9*lens);
        c.globalAlpha=alpha*.15;c.drawImage(focus,x-s,y-s,2*s,2*s);
        flake(x,y,s,alpha*(.48+.38*lens),phase*(f.kind?-1:1),.52+.48*abs(cos(f.a+2*theta)),f.kind)
     }else{
        const s=r*(14+23*lens);
        c.globalAlpha=alpha*(.10+.18*(1-lens));c.drawImage(blur,x-s,y-s,2*s,2*s)
     }
   }
   c.globalAlpha=1
 }
 function branchesInSnow(time,settings){
   const weight=1-spread;if(weight<.02)return;
   const moment=settings.impact??((time+8)%8-4);
   const index=(((floor(time/8)%2)+2)%2);
   const anchor=branches[index];
   const acc=ice?(settings.frost??(.54+.42*sin(theta-.68))):0;
   const sparkle=settings.wave??1;
   c.globalCompositeOperation='lighter';
   let k=0;
   for(const b of landings){
     k++;
     const a=point(b.x,b.y,b.z,(ice?0:1)),x=a[0],y=a[1],d=a[2];
     const vis=weight*ramp(-.066,.118,a[3]),p=(b.at+theta/TAU*2)%1,age=p-.54;
     const m=px*d*(1.55+2.9*b.w);
     if(vis<=.012)continue;
     if(ice){
        const frost=vis*(.11+.42*acc)*(.55+.35*b.w);
        c.globalAlpha=clip(frost);
        const s=m*(1.14+.66*acc);
        c.drawImage(focus,x-s*1.85,y-s*.87,s*3.7,s*1.62)
     }
     if(k%3===0&&age<.34){
       const fly=max(0,-age)/.54;
       const dx=rad*(.093*sin(6*fly+b.spin)-.16)*fly;
       const dy=rad*(.38+.41*b.w)*fly;
       const power=vis*ramp(0,.13,p)*ramp(.32,.08,age);
       const s=m*(1.04+fly*.67);
       c.globalAlpha=clip(power*.84);c.drawImage(focus,x+dx-s,y-dy-s,2*s,2*s);
       if(age>=0)shine(x,y,m*(ice?2.9:4.3),ice?0:3,vis*exp(-age*18),k%2?1:0)
     }
     if(moment>.01&&moment<2.8&&sparkle>0){
       const dist=sqrt((anchor.x-b.x)**2+(anchor.y-b.y)**2+(anchor.z-b.z)**2);
       const age=moment-1.82*dist-b.w*.12;
       if(age>0){
          const power=vis*sparkle*ramp(0,.09,age)*exp(-age*(ice?4.6:2.9));
          const scale=m*(ice?5.4:7.7)*(.88+.56*b.w);
          shine(x,y,scale,ice?0:k%3?3:4,power*(k%3?.86:1.14),k%3?0:1)
       }
     }
   }
   settings.onSnowContact?.({c,point,anchor,landings,rad,moment,shine});
   if(moment< -2.63||moment>2.65||sparkle===0)return;
   const [x,y]=point(anchor.x,anchor.y,anchor.z,(ice?0:1));
   const u=clip(-moment/2.54),s=weight*sparkle*ramp(-2.54,-2.16,moment);
   const fx=x+rad*u*(-.18+.115*sin(5.4*u)),fy=y-rad*(.495*u+.045*u*sin(5*u));
   if(moment<.132){
      const size=(18+18*u)*px*(settings.hero??1);
      const alpha=s*ramp(.132,0,moment);
      shine(fx,fy,size*1.6,0,alpha*.6);
      flake(fx,fy,size,alpha,.18+u*4.5,.75+.2*sin(7*u),0)
   }
   if(moment>=0){
      const shineUp=s*ramp(0,.104,moment)*ramp(2.4,.74,moment);
      const peak=exp(-((moment-.15)**2)/.022);
      const r=px*(30+21*peak)*(settings.hero??1);
      shine(x,y,r*1.4,ice?0:3,shineUp,1);
      shine(x,y,r*2.4,ice?0:3,shineUp*.53);
      if(!ice&&!settings.onSnowContact){
         c.save();c.translate(x,y);c.rotate(-.16+.36*moment);
         c.globalAlpha=clip(shineUp*.99);c.globalCompositeOperation='source-over';c.fillStyle='#ffecac';c.beginPath();
         for(let j=0;j<10;j++){
           const a=j*PI/5,hr=r*(j%2?.115:.268);
           c.lineTo(hr*sin(a),-hr*cos(a))
         }
         c.closePath();c.fill();c.strokeStyle='#fffded';c.lineWidth=1.6*px;c.stroke();c.restore()
      }
      for(let j=0;j<(ice?22:47);j++){
        const a=2.39996*j,p=.45+.46*cos(71.93*j);
        const len=(.031+p*.094)*(settings.hero??1)*rad*(1-exp(-moment*2.14));
        const xx=x+len*cos(a),yy=y+len*sin(a)+rad*(.026*moment**2-.045*moment);
        shine(xx,yy,(3.6+6*p)*px,ice?0:3,shineUp*ramp(1.52,.19,moment),j%6?0:2)
      }
   }
 }
 function crown(){
    const a=point(0,1.015,0),x=a[0],y=a[1],r=rad*cam.star*(1+flare*.12)*(1-.55*spread);
    let gold=ice?'169,217,255':'255,185,86';
    c.save();c.globalCompositeOperation='lighter';
    tint(x,y,r*4.4,r*4.4,gold,.31+.29*flare);tint(x,y,r*(5+flare*6),r*.062,gold,.69);
    tint(x,y,r*.053,r*3.85,gold,.52);
    c.translate(x,y);c.rotate(.052*sin(2*theta));c.scale(1-.13*sin(theta)**2,1);
    c.globalCompositeOperation='source-over';c.globalAlpha=1;
    const P=Array.from({length:10},(_,i)=>{const a=i*PI/5,d=r*(i%2?.427:1);return [sin(a)*d,-cos(a)*d]});
    for(let i=0;i<10;i++){
      const a=P[i],b=P[(i+1)%10],t=.5+.5*sin(i*1.26+theta*2);
      const g=c.createLinearGradient(0,0,(a[0]+b[0])*.65,(a[1]+b[1])*.65);
      g.addColorStop(0,'white');g.addColorStop(1,i%2?(ice?'#f0fcff':'#fff7cf'):(ice?'rgb('+(106+110*t)+','+(176+68*t)+',255)':'rgb(255,'+(150+t*80)+','+(54+t*90)+')'));
      c.fillStyle=g;c.strokeStyle='#fff9de';c.lineWidth=.4*px;c.beginPath();c.moveTo(0,0);c.lineTo(...a);c.lineTo(...b);c.closePath();c.fill();c.stroke()
    }
    c.globalCompositeOperation='lighter';shine(0,0,r*(2.5+flare),0,.64);
    shine(P[0][0],P[0][1],r*1.22,0,.75,1);c.restore()
 }
 function paint(t,opts={}){
    theta=(t%16)/16*TAU;spread=clip(opts.scatter||0);
    flare=(.5-.5*cos(theta*2))**12;full=clip(opts.density??1,.26,1);gain=1/Math.pow(full,.63);
    cam=spec.camera(theta,K,portrait);
    rad=min(H*cam.h,W*cam.w)*clip(opts.zoom||1,.36,2.1);
    cx=W*.5;cy=H*cam.center;
    ys=cos(cam.pitch);zs=sin(cam.pitch);bb=cam.perspective;
    turns=cam.turns.map((angle,i)=>{const u=angle+(opts.spin||0)*(i===2?.37:1);return [cos(u),sin(u)]});
    if(opts.center!=null)cy=H*opts.center;
    if(opts.cx!=null)cx=W*opts.cx;
    c.save();atmosphere();snowfall(true);drawCloud();
    const env={W,H,portrait,rad,theta,cy,cx,c,tint,px,point,flare,clip,shine,ramp,spread,sprite,art,cv,cam,scene,boughs,quality,snowDust:focus,frost:opts.frost??(.67+.28*sin(theta-1.11))};
    c.save();spec.finishing(env);c.restore();
    c.globalCompositeOperation='lighter';
    for(let a of lights){
      let [x,y,d,z]=point(a.x,a.y,a.z,a.group,a.k);
      let v=(.5+.5*sin(a.p+theta*(2+floor(4*a.k))))**8;
      let alpha=clip(.61+z*1.54,.18,1)*(.35+v*.65)*(1-spread*.86);
      const r=a.size*rad*d;
      if(a.type===4)spec.jewel(env,x,y,r,alpha,z,a);
      else shine(x,y,r*(1+v*.71),a.tone,alpha,a.type)
    }
    branchesInSnow(t,opts);crown();snowfall(false);
    c.globalCompositeOperation='source-over';c.globalAlpha=1;
    if(opts.greeting!==false)spec.text?.(env);
    const s=portrait?W/900:H/720,im=art.sign;
    c.globalAlpha=1;c.globalCompositeOperation='source-over';
    if(opts.sign!==false)c.drawImage(im,W-(161+34)*s,20*s,161*s,42*s);
    c.restore();return scene
 }
 return {paint,count,canvas:scene}
}
host.createShow=createShow;
})(typeof module==='object'?module.exports:window);
