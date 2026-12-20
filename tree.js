/* Rose Nebula · pleated ribbons, champagne stardust and a sweeping comet */
(function(host){
'use strict';
const {sin,cos,sqrt,pow,abs,max,min,exp,PI}=Math,T=2*PI;
function ribbon(u,v){
   // The silk twists in its own local frame as the hem winds around the cone.
   const a=.27+T*(5.24*u-.023*cos(T*3*u)),r=.009+.357*u**.86;
   const w=(.005+.048*u**.67)*(.9+.13*sin(1.42*a));
   const b=1.05+.68*sin(a*1.38+.47)+.32*sin(a*2.7+.61)+.31*v;
   const flutter=.010*(.16+u)*sin(2.1*a-1.24*v)+.004*sin(3.2*a+v);
   const p=r+w*v*cos(b)+.01*u*sin(2*a+v);
   const hem=max(0,(u-.878)/.122);
   const y=.996-.995*u+.058*hem*hem+(1-.87*hem*hem)*(flutter+w*v*sin(b));
   return [p,a,y]
}
const spec={
 ice:false,
 palette:[[255,231,207],[245,85,144],[255,144,177],[255,190,102],[255,221,218],[193,72,105],[208,124,170],[255,166,141]],
 plant({R,random,normal,polar,lamp,add,quality:q,clip,ramp}){
   // Long threads wind through the mesh. The hem gets a double row of pearls.
   for(let i=0;i<81700*q;i++){
      const u=R()**.646,v=R()*2-1;
      const edge=abs(v)>.946,hot=R()<.068;
      const [r,a,y]=ribbon(u,v);
      const n=(R()<.88?.0031:.023)*(.28+u*.88)+.033*ramp(.962,1,u);
      const shade=edge?4:hot?(R()<.52?0:4):R()<.54?1:R()<.56?2:6;
      const val=(edge?334:hot?832:random(42,148))*(.36+.7*sqrt(u))*(.76+.24*cos(v*28+u*31));
      polar(r+n*normal(),a,y+n*normal(),shade,val*ramp(1.001,.977,u),1,edge?.59:.77,u);
      if(i%203===0)lamp(r,a,y,hot?3:R()<.68?4:1,random(.005,.023),1,R()<.084?1:0)
   }
   for(let i=0;i<11900*q;i++){
      const u=R()**.65,v=(i%2?1:-1)*random(.992,1.005);
      const [r,a,y]=ribbon(u,v);
      polar(r+.0013*normal(),a,y+normal()*.0012,i%5?2:0,random(65,305)*(.31+u)*ramp(1,.982,u),1,.63,u)
   }
   for(let i=0;i<35300*q;i++){
      const u=R()**.56,a=R()*T,r=(.018+.313*u**.94)*(.12+sqrt(R()));
      const hot=R()<.076,shade=hot?(R()<.53?3:0):R()<.39?5:R()<.58?2:7;
      const y=1-.96*u+.024*normal();
      polar(r,a,y,shade,(hot?1360:random(45,318))*(.22+.78*sqrt(u)),0,.94);
      if(i%157===0)lamp(r,a,y,shade,random(.007,.036),0,i%9===1?2:0);
   }
   for(let i=0;i<4100*q;i++){
      const u=R()**.51,a=R()*T,r=.019+.53*u**.71*R()**.43;
      polar(r,a,1-u+normal()*.071,i%3?2:0,random(139,1134),0,.87)
   }
   // A compact tilted galaxy. The interarm regions stay translucent.
   for(let i=0;i<92200*q;i++){
      const diffuse=R()<.49,r=.092+(diffuse?2.36:1.75)*R()**.84;
      const a=diffuse?R()*T:i%4*PI/2-3.45*Math.log(r+.1)+normal()*.54;
      const wave=sin(a*3+4*r),y=-.041+(.018+.032*r)*normal()+.018*wave;
      const hot=R()<.052,br=(hot?2024:random(118,834))*(diffuse?.68:1.16)*exp(-r*.57)*ramp(2.21,1.41,r)*(.41+.85*ramp(.28,.92,r));
      const hue=hot?0:R()<.51?3:R()<.38?7:R()<.52?4:5;
      polar(r,a,y,hue,br,2,.81,r);
      if(i%169===0)lamp(r,a,y,hue,random(.005,.027),2,i%6===1?1:0)
   }
   for(let i=0;i<12600*q;i++){
      const a=R()*T,r=(i%2?.436:.569)+.023*normal()+.035*cos(a*3);
      polar(r,a,-.049+.007*normal(),R()<.59?3:5,random(14,195)*(.36+.31*sin(a*3)),2,.55,r)
   }
 },
 camera(t,k,port){
    return {h:port?.449+.03*cos(t):.513+.07*cos(t-.65),w:.89,center:port?.494:.458,pitch:.323+.147*sin(t-.81),perspective:.216,turns:[t,-t,-t+.1*sin(t),2*t],star:.054,sweep:.48-.529*cos(2*t),ripple:.94-.75*cos(2*t)};
 },
 back({c,W,H,portrait,theta:t,rad,cy,cx,tint,flare}){
    c.fillStyle='#060307';c.fillRect(0,0,W,H);
    c.globalCompositeOperation='lighter';
    tint(cx,cy,rad*.729,rad*.81,'75,12,39',.46);
    tint(cx,cy+rad*.47,rad*1.96,rad*.44,'63,25,11',.5+.09*sin(t));
    tint(cx,cy+rad*.43,rad*.49,rad*.29,'104,38,23',.62);
    tint(cx+rad*.31*cos(t),cy+rad*.49,rad*.98,rad*.21,'33,13,35',.5)
 },
 finishing({c,cam,rad,cx,cy,theta:t,flare,W,H,px,spread,point,shine,tint,ramp}){
   c.globalCompositeOperation='lighter';c.lineCap='round';
   const ground=point(0,-.045,0,2);
   tint(ground[0],ground[1],rad*.3,rad*.066,'255,144,74',.23+.085*flare);
   shine(ground[0],ground[1],rad*.087,3,.8,1);
   // Three moving lights glide down the folds. No static stroke around the body.
   for(let k=0;k<3;k++){
      const u=(t/T*2+k/3)%1;
      for(let i=0;i<38;i++){
         const v=u-i*.00066;
         if(v<=0)continue;
         const [r,a,y]=ribbon(v,k===1?-1:1);
         const [x0,y0,d,z]=point(r*cos(a),y,r*sin(a),1);
         const a0=(1-spread)*ramp(0,.026,v)*ramp(1,.966,v)*(.54+.42*Math.tanh(10*z));
         shine(x0,y0,rad*d*(i===0?.054:.009),i===0?0:3,a0*(1-i/38)**2,i===0?1:0)
      }
   }
 },
 text({c,art,W,H,portrait}){
   const im=art.greeting,w=portrait?W*.552:min(.262*W,.474*H),h=w*im.height/im.width;
   c.save();c.globalAlpha=.87;c.shadowColor='#fb7e9788';c.shadowBlur=.031*w;
   c.drawImage(im,portrait?(W-w)*.5:W*.056,portrait?.111*H:.101*H,w,h);
   c.restore()
 }
};
host.treeSpec=spec;
})(typeof module==='object'?module.exports:window);
