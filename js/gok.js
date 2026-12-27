// Kombi dururken kadranın arkasındaki canlı gökyüzü: dışarıdaki gerçek havaya göre çizilir (js/alev.js aynı tuvalde kullanır).
import { hava } from './hava.js';

// hava kodu → [gündüz, bulut, yağmur, kar, sis, şimşek], hepsi 0–1
export function gokHal() {
  const s = new Date().getHours(), k = hava.kod;
  const gun = hava.simdi == null ? +(s >= 8 && s < 18) : +!!hava.gunduz;
  const yag = { 51: .3, 53: .4, 55: .5, 56: .35, 57: .5, 61: .5, 63: .75, 65: 1, 66: .5, 67: .8, 80: .55, 81: .8, 82: 1 }[k];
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
 if(A.z>.01)for(int i=0;i<4;i++){float q=float(i),o=9.+q*6.;vec2 v=vec2((p.x+p.y*.13)*o+q*7.,p.y*(1.0+q*.25)+T*(3.2-q*.35));v.y+=h1(floor(v.x))*17.;
  vec2 I=floor(v),F=fract(v);float s=h2(I),x=abs(F.x-.5),L=smoothstep(.0,.05,F.y)*smoothstep(.12+.32*s,.05,F.y);
  c+=vec3(.45,.60,.80)*smoothstep(.085,.0,x)*L*step(mix(.88,.42,A.z),s)*(.30-.055*q)*(1.+.5*g);}
 if(A.w>.01)for(int i=0;i<5;i++){float q=float(i),o=2.2+q*1.35;vec2 v=p*o;v+=vec2(sin(T*.35+q*2.+p.y*1.4)*.35+q*3.3,T*(.62+.06*q));vec2 I=floor(v),F=fract(v)-.5;
  vec2 z=(vec2(h2(I+q),h2(I+q+9.))-.5)*.62;float s=h2(I+q*5.),yu=q<1.?.13:.05,ra=.02+.05*s;
  c+=vec3(.80,.88,1.)*smoothstep(ra+yu,ra-yu*.6,length(F-z))*step(mix(.94,.72,A.w),s)*(q<1.?.10:.50-.065*q)*(1.-.6*smoothstep(.95,1.3,p.y));}
 if(E.x>.01){float s=.35+.75*f5(vec2(p.x*.8-T*.035,p.y*2.3+.4*f5(p*1.2+T*.02)));                     // sis kümeleri
  c=mix(c,mix(vec3(.060,.074,.095),vec3(.27,.30,.33),g)*(.55+.75*s),E.x*clamp(s*1.05,0.,.94));}
 return c;}
void main(){
 vec2 u=gl_FragCoord.xy,p=(u-O)/S;float r=length(p),px=1./S,k=max(r-D,0.),g=A.x;vec2 n=p/max(r,.001);vec3 c=vec3(0.);
 float ac=1.-.8*max(smoothstep(.45,1.,A.y),E.x);                     // güneş/ay ne kadar açıkta
 if(r>D-.012)c=gok(p)*(1.-.42*exp(-k*9.));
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
