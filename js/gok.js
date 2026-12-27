// Kombi dururken kadranın arkasındaki canlı gökyüzü: dışarıdaki gerçek havaya göre çizilir (js/alev.js aynı tuvalde kullanır).
import { hava } from './hava.js';

// hava kodu → [gündüz, bulut, yağmur, kar, sis, şimşek], hepsi 0–1
export function gokHal() {
  const s = new Date().getHours(), k = hava.kod;
  const gun = hava.simdi == null ? +(s >= 8 && s < 18) : +!!hava.gunduz;
  const yag = { 51: .22, 53: .3, 55: .38, 56: .25, 57: .38, 61: .42, 63: .6, 65: 1, 66: .42, 67: .8, 80: .45, 81: .68, 82: 1 }[k];
  const kar = { 71: .4, 73: .7, 75: 1, 77: .35, 85: .6, 86: 1 }[k];
  if (yag) return [gun, 1, yag, 0, 0, 0];
  if (kar) return [gun, 1, 0, kar, 0, 0];
  if (k >= 95) return [gun, 1, 1, 0, 0, 1];
  if (k === 45 || k === 48) return [gun, .7, 0, 0, 1, 0];
  return [gun, k == null ? .3 : [0, .2, .42, 1][k] ?? .5, 0, 0, 0, 0];
}

export const GOK_FS = `precision highp float;uniform vec2 O,E;uniform vec4 A;uniform float S,T;   // A: gündüz, bulut, yağmur, kar · E: sis, şimşek
const float D=.88;
const vec2 AY=vec2(.88,.98),GN=vec2(-.95,1.02);
float h1(float x){return fract(sin(x*91.7)*4375.5);}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
const mat2 m2=mat2(1.6,1.2,-1.2,1.6);
float f5(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=m2*p+7.3;a*=.5;}return s;}
float yld(vec2 p,float o){vec2 g=p*o,i=floor(g);float s=h2(i),e=length(fract(g)-.5-.35*(vec2(h2(i+3.1),h2(i+8.7))*2.-1.));
 return smoothstep(.09,.0,e)*step(.72,s)*(.35+.65*sin(T*(.6+2.*h2(i+1.))+s*40.)*.5+.3)*h2(i+5.);}
float bulut(vec2 p,float t){vec2 q=vec2(p.x*.9-t*.05,p.y*1.7);float w=f5(q*1.1+vec2(t*.02,3.));return f5(q+1.5*w);}
vec3 gok(vec2 p){
 float g=A.x,B=A.y,kap=smoothstep(.55,1.,B),d=bulut(p*.97+2.,T*1.3),lo=mix(.52,.06,B),b=smoothstep(lo,lo+.32,d)*mix(.45,1.,smoothstep(0.,.45,B));
 vec3 c=vec3(0.),bl=vec3(0.);
 if(g<.995){                                                         // gece: yıldızlar ve ay
  vec2 a=p-AY;float r=length(a);
  vec3 z=mix(vec3(.016,.034,.075),vec3(.0035,.008,.024),smoothstep(-1.4,1.4,p.y))+vec3(.75,.86,1.)*(yld(p,9.)*.72+yld(p+3.7,17.)*.36);
  if(r<.22){vec3 N=vec3(a/.21,sqrt(max(0.,1.-dot(a,a)/.0441)));float yz=.62+.55*f5(a*9.+4.)-.35*smoothstep(.48,.62,f5(a*7.+11.));
   z=mix(z,vec3(.95,.93,.84)*yz*(.12+.88*max(0.,dot(N,normalize(vec3(-.55,.35,.75))))),smoothstep(.215,.205,r));}
  z+=vec3(.30,.42,.65)*(.16*exp(-max(r-.2,0.)*5.)+.05*exp(-r*1.3));
  vec3 k=mix(vec3(.035,.055,.10)*(.55+.9*d)+vec3(.35,.42,.55)*.35*exp(-r*2.),vec3(.014,.021,.033)+vec3(.058,.074,.098)*smoothstep(.25,.80,d),kap);
  c+=z*(1.-g);bl+=k*(1.-g);
 }
 if(g>.005){                                                         // gündüz: güneş
  vec2 a=p-GN;float r=length(a);
  vec3 z=mix(vec3(.17,.30,.46),vec3(.025,.10,.27),smoothstep(-1.5,1.3,p.y))+vec3(1.,.80,.50)*(.55*exp(-r*3.2)+.16*exp(-r*1.1))+vec3(2.4,2.1,1.5)*smoothstep(.17,.13,r);
  float is=smoothstep(.0,.22,d-bulut(p*.97+2.+a/max(r,.01)*.12,T*1.3)+.08);
  vec3 k=mix(mix(vec3(.13,.18,.26),vec3(.50,.50,.49),is)*(.75+.5*exp(-r*1.4)),(vec3(.075,.095,.125)+vec3(.20,.22,.25)*smoothstep(.22,.80,d))*(1.-.38*max(A.z,A.w*.4)),kap);
  c+=z*g;bl+=k*g;
 }
 c=mix(c,bl,mix(b*.80,1.,kap));
 if(E.y>.01){float f=T*.21,k=h1(floor(f)),e=fract(f);c+=vec3(.22,.28,.42)*step(.62,k)*(exp(-e*26.)+.6*exp(-abs(e-.09)*60.))*smoothstep(.2,.8,d)*smoothstep(-1.4,1.2,p.y)*E.y;}
 if(A.z>.01){float Lg=dot(c,vec3(.3,.5,.2));                         // düşen yağmur: uzakta ince ve sık, yakında uzun, hızlı ve odak dışı
  for(int i=0;i<5;i++){float q=float(i),y=q/4.,o=mix(46.,5.,sqrt(y)),fy=mix(2.3,.68,y),V=mix(2.3,4.6,y);
   float X=(p.x+p.y*(.085+.02*sin(T*.23+q)))*o+q*7.3,ko=floor(X),hk=h1(ko+q*31.),Y=(p.y+T*V*(.88+.24*hk))*fy+hk*23.,s=h2(vec2(ko,floor(Y))+q*11.),F=fract(Y);
   float en=mix(.7/S+.0016,.0074,y*y)*o,x=(fract(X)-.5-.5*(s*7.-floor(s*7.)-.5)*(1.-min(.8,en*4.)))/en,uz=.35+.5*fract(s*13.);
   float L=smoothstep(0.,.10,F)*smoothstep(uz,uz*.35,F);
   c+=(vec3(.50,.60,.74)*(.10+1.1*Lg)+.018)*exp(-x*x)*L*step(1.-mix(.05,.40,A.z*A.z)*mix(1.,.42,y),s)*mix(.42,.34,y)*mix(.62,1.,A.z);}
  c+=vec3(.42,.50,.60)*(.010+.075*Lg)*A.z*A.z*ns(vec2((p.x+p.y*.09)*38.,p.y*1.6+T*4.5))*ns(vec2(p.x*2.+T*.4,p.y*1.5+T*1.2));}  // uzaktaki sağanak perdesi
 if(A.w>.01)for(int i=0;i<5;i++){float q=float(i),o=2.2+q*1.35;vec2 v=p*o;v+=vec2(sin(T*.35+q*2.+p.y*1.4)*.35+q*3.3,T*(.62+.06*q));vec2 I=floor(v),F=fract(v)-.5;
  vec2 z=(vec2(h2(I+q),h2(I+q+9.))-.5)*.62;float s=h2(I+q*5.),yu=q<1.?.13:.05,ra=.02+.05*s;
  c+=vec3(.80,.88,1.)*smoothstep(ra+yu,ra-yu*.6,length(F-z))*step(mix(.94,.72,A.w),s)*(q<1.?.10:.50-.065*q)*(1.-.6*smoothstep(.95,1.3,p.y));}
 if(E.x>.01){float s=.35+.75*f5(vec2(p.x*.8-T*.035,p.y*2.3+.4*f5(p*1.2+T*.02)));                     // sis kümeleri
  c=mix(c,mix(vec3(.060,.074,.095),vec3(.27,.30,.33),g)*(.55+.75*s),E.x*clamp(s*1.05,0.,.94));}
 return c;}
// camdaki damlalar: arkadaki görüntüyü ters çevirip büker; üst kenarı koyu, alt kenarı parlak
vec2 bk=vec2(0.);float mk=0.,cL=1.,pr=0.;
void damla(vec2 d,float ra){d.y*=d.y>0.?.78:1.12;float q=length(d)/ra;if(q>1.3||ra<.002)return;float m=smoothstep(1.+.9/(S*ra),1.-.9/(S*ra),q);vec2 e=d/ra;
 bk=mix(bk,-e*(.16+.55*q*q),m);float ke=smoothstep(.35,1.,q);
 cL=mix(cL,1.-.72*ke*smoothstep(-.3,.9,e.y)+1.5*ke*smoothstep(.1,-.95,e.y)*(1.-.5*smoothstep(.86,1.,q)),m);
 pr=mix(pr,smoothstep(.30,.08,length(e-vec2(-.34,.42))),m);mk=max(mk,m);}
void cam(vec2 p){
 for(int i=0;i<2;i++){float q=float(i),o=mix(6.2,15.,q);vec2 g=p*o+q*4.7,I=floor(g);float s=h2(I+q*3.),w=T*(.035+.05*h2(I+7.))+s*9.,z=fract(w),k=h2(I+floor(w)*1.7);   // duran boncuklar: yavaşça büyür, kaybolur
  float ra=(.07+.21*k*k*k)*smoothstep(0.,.25,z)*smoothstep(1.,.93,z)*step(1.-mix(.16,.44,A.z),h2(I+floor(w)+2.3));
  vec2 m=(vec2(h2(I+floor(w)+1.1),h2(I+floor(w)+5.9))-.5)*2.*max(0.,.46-ra*1.36);damla((fract(g)-.5-m)/o,ra/o);}
 float W=.36,ko=floor(p.x/W),h=h1(ko*1.3+4.),w=T*(.05+.07*h)+h*9.,e=floor(w),z=fract(w),a=h2(vec2(ko,e));                                                               // süzülen damla ve ardında bıraktığı iz
 if(a<mix(.35,.85,A.z)){float yd=1.75-4.6*(z+.035*sin(z*31.)+.012*sin(z*83.)),x0=(ko+.5+.30*(a*3.-floor(a*3.)-.5))*W;
  #define YOL(y) (x0+.020*sin((y)*6.+a*40.)+.007*sin((y)*19.+a*9.))
  float u=p.y-yd;if(u>0.&&u<1.1){float c=.052,n=floor(p.y/c),yc=(n+.5)*c,j=h2(vec2(n,ko+e*3.));damla(p-vec2(YOL(yc)+(j-.5)*.010,yc+(j-.5)*.016),(.005+.011*j*j)*smoothstep(1.1,.1,u)*step(.25,j));}
  damla((p-vec2(YOL(yd),yd))*vec2(1.,u>0.?.72:1.),.024+.014*a);}
}
void main(){
 vec2 u=gl_FragCoord.xy,p=(u-O)/S;float r=length(p),px=1./S,k=max(r-D,0.),g=A.x;vec2 n=p/max(r,.001);vec3 c=vec3(0.);
 float ac=1.-.8*max(smoothstep(.45,1.,A.y),E.x);                     // güneş/ay ne kadar açıkta
 if(r>D-.012){if(A.z>.01){cam(p);bk*=smoothstep(0.,.25,A.z);cL=mix(1.,cL,smoothstep(0.,.25,A.z));}
  c=gok(p+bk);if(mk>0.){c=c*cL*mix(1.,1.18,mk)+vec3(.55,.66,.80)*pr*(.10+.35*g);}c*=1.-.42*exp(-k*9.);
  if(A.z>.01&&n.y>.05&&k<.13){float an=atan(n.x,n.y)*15.,I=floor(an),w=T*(2.1+h1(I))+h1(I+5.)*7.,z=fract(w),s=h2(vec2(I,floor(w)));   // kadranın metaline çarpıp sıçrayan su
   if(s<A.z*.75*n.y){float x=(an-I-.5)/15.*D,ya=.022+.045*s,sp=0.;for(int j=0;j<3;j++){float f=float(j)-1.,hh=h1(s*50.+f);vec2 q=vec2(f*.030*z+(hh-.5)*.012*z,ya*(.55+.9*hh)*4.*z*(1.-z));sp+=smoothstep(.0052,.0015,length(vec2(x,k)-q));}
    c+=vec3(.60,.70,.84)*(sp*.42*(1.-z)+.16*exp(-k*70.-abs(x)*60.)*(1.-z)*(1.-z))*(1.+g);}
   c+=vec3(.40,.48,.58)*.05*A.z*n.y*exp(-k*45.)*(.6+.8*ns(vec2(an*2.,T*6.)))*(1.+g);}}
 vec3 lk=mix(vec3(.50,.62,.80),mix(vec3(.55,.70,1.),vec3(1.,.85,.62),g),ac);
 float I=mix(.42*pow(.5+.5*n.y,1.5),.85*pow(max(0.,.5+.5*dot(n,normalize(mix(AY,GN,step(.5,g))))),3.),ac);
 float al=smoothstep(D+px,D-px,r),kn=smoothstep(.1,.7,A.w);          // kn: kadranın üstünde biriken kar
 if(al>0.){vec3 y=vec3(.0062,.0088,.0128)*(1.+.5*p.y);float s=(r-(D-.026))/.026;
  if(s>-1.){float z=sqrt(max(0.,1.-s*s));y=vec3(.011,.014,.019)*(.5+.9*z+.5*n.y*s);y+=lk*I*(1.35*pow(max(s,0.),3.)+.34*z*z*(.5+.5*s));}
  else y+=lk*I*.075*exp(-(D-.052-r)*11.);
  float q=r-.60;y=mix(y,vec3(.0030,.0042,.0062)*(1.+.35*p.y),smoothstep(px,-px,q));y+=(vec3(.016,.02,.027)+lk*I*.07)*smoothstep(1.8*px,0.,abs(q));
  if(kn>0.){float kr=.055*kn*smoothstep(.45,.95,n.y)*(.7+.6*ns(vec2(p.x*9.,1.)));y=mix(y,vec3(.42,.50,.62)*(.65+.5*ns(p*60.)),smoothstep(-.008,.004,r-(D-.02))*step(.01,kr));}
  c=mix(c,y,al);}
 if(kn>0.){float kr=.06*kn*smoothstep(.35,.95,n.y)*(.55+.75*ns(vec2(p.x*7.,1.)));c=mix(c,vec3(.46,.54,.66)*(.62+.35*smoothstep(0.,.05,k)+.2*ns(p*55.)),smoothstep(kr,kr-.012,k)*step(D,r)*step(.004,kr));}
 c*=1.-mix(.34,.70,g)*smoothstep(mix(.95,.78,g),mix(1.5,1.22,g),p.y);                       // üstteki fiyatlar ve alttaki açıklama okunsun
 c*=1.-mix(.35,.66,g)*smoothstep(-.95,-1.45,p.y);
 c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(.4545));c+=(h2(u+fract(T)*61.)-.5)/160.;gl_FragColor=vec4(c,1.);}`;
