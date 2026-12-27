// Kadranın arkasındaki canlı sahne: kombi dururken dışarıdaki hava (js/gok.js), yanarken alev. Tek tuval (WebGL);
// kartın zeminini, ışığını ve kadranın gövdesini çizer, iki sahne arasında yumuşak geçer.
// Pano her veri gelişinde baştan çizildiği için tuval burada saklanır ve yeni karta taşınır: animasyon sıçramaz.
// Yalnız Ev sayfası açıkken ve ekran görünürken çalışır; WebGL yoksa kadran eskisi gibi kalır.
import { GOK_FS, gokHal } from './gok.js';
import { kayiyor } from './ui.js';

const ALEV_FS = `precision highp float;uniform vec2 R,O;uniform float S,T,G,F;   // F: gökyüzünün üstüne binme oranı
const float D=.88;                       // kadran gövdesinin yarıçapı (kadran yarısı = 1)
const vec3 lk=vec3(1.,.36,.085);         // alev ışığının rengi
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
const mat2 m2=mat2(1.6,1.2,-1.2,1.6);
float f2(vec2 p){return .62*ns(p)+.38*ns(m2*p+7.3);}
float f5(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=m2*p+7.3;a*=.5;}return s;}
vec3 ates(float v){v=max(v,0.);return vec3(2.6*v,1.75*v*v*v,1.5*pow(v,6.));}
float alan(vec2 p,float t,float o){vec2 q=vec2(p.x*o,p.y*o*.40-t),w=vec2(f2(q*.75+vec2(0.,-t*.35)),f2(q*.75+vec2(5.2,-t*.5)));return f5(q+vec2(1.9,1.2)*(w-.5)*1.5);}
float govde(vec2 p,float r,float t,float o,float k){
 float up=p.y/r,L=mix(.13,.60,pow(.5+.5*up,1.7))*k*(.72+.56*ns(vec2(atan(p.x,p.y)*2.6+3.,t*.55)))*mix(.2,1.,G),d=(r-D+.03)/L;
 return (alan(p,t,o)*1.75-.10-d*.92)*smoothstep(1.35,.5,d);}
float isik(vec2 n,float t){float f=.80+.26*(ns(vec2(t*3.1,2.))-.3)+.14*(ns(vec2(t*9.,7.))-.5);   // titreyen ışık, yöne göre
 return f*smoothstep(-.75,.95,n.y)*(.62+.76*ns(n*1.6+vec2(3.,t*1.3)))*G;}
void main(){
 vec2 u=gl_FragCoord.xy,p=(u-O)/S;float r=length(p),t=T,px=1./S;vec2 n=p/max(r,.001);
 vec3 c=vec3(.0052,.0075,.0115)*(1.15-.35*max(p.y,-1.3));
 float I=isik(n,t),k=max(r-D,0.);
 if(r>D-.012){
  c+=lk*I*(.20*exp(-k*4.2)+.062*exp(-k*1.2));                       // karta düşen ışık
  c+=lk*G*.012*(.8+.4*ns(vec2(t*3.1,2.)));
  if(k<1.4){float sn=smoothstep(0.,.35,G);
   float a=govde(p*.93+vec2(.05,.02),r,t*.62+9.,1.9,1.28);          // arkadaki geniş, yumuşak alev
   c+=ates(.8*smoothstep(-.05,1.3,a))*.085*sn;
   float b=govde(p,r,t*.95,3.3,1.);                                 // öndeki alev dilleri
   c=mix(c,c*.35,smoothstep(.05,.4,b)*.4*sn);
   c+=ates(.86*smoothstep(.0,1.15,b))*.27*sn*mix(1.,.5,smoothstep(1.0,1.3,p.y));
   for(int i=0;i<7;i++){float q=float(i),s=h2(vec2(q,1.7)),z=t*(.15+.12*s)+s*7.,e=fract(z);vec2 g=p-vec2((h2(vec2(q,floor(z)))-.5)*1.6+sin(e*8.+q)*.06,-.25+e*1.7);g.y*=.45;c+=lk*1.6*smoothstep(.011,.0,length(g))*(1.-e)*smoothstep(0.,.2,e)*G;}
  }
 }
 float al=smoothstep(D+px,D-px,r);
 if(al>0.){                                                          // kadran: metal kenar, yüzey, iç çember
  vec3 y=vec3(.0062,.0088,.0128)*(1.+.5*p.y);
  float s=(r-(D-.026))/.026;
  if(s>-1.){float z=sqrt(max(0.,1.-s*s));y=vec3(.011,.014,.019)*(.5+.9*z+.5*n.y*s);
   y+=lk*I*(1.7*pow(max(s,0.),3.)+.30*z*z*(.5+.5*s));
   y+=vec3(1.,.72,.42)*I*I*1.1*pow(max(0.,1.-abs(s-.66)*3.2),3.);
  }else{y+=lk*I*.085*exp(-(D-.052-r)*11.);y+=lk*isik(-n,t)*.035*exp(-(D-.052-r)*26.);}
  float q=r-.60;y=mix(y,vec3(.0030,.0042,.0062)*(1.+.35*p.y),smoothstep(px,-px,q));
  y+=(vec3(.016,.02,.027)+lk*isik(-n,t)*.20)*smoothstep(1.8*px,0.,abs(q));
  y*=1.-.45*smoothstep(-.10,0.,q)*step(q,0.)*smoothstep(-.6,1.,n.y);
  c=mix(c,y,al);
 }
 c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(.4545));
 c+=(h2(u+fract(t)*61.)-.5)/160.;gl_FragColor=vec4(c,F);}`;

const az = matchMedia('(prefers-reduced-motion: reduce)');
let cv = null, gl = null, pGok = null, pAlev = null, yok = false, kart = null, kadran = null;
let yan = false, guc = 0, t = 20, son = 0, istek = 0, kalite = 1.5, agir = 0;
let hal = null, hedefHal = null;      // gökyüzü: şu an çizilen ve varılacak değerler

function program(fs, adlar) {
  const sh = (tur, s) => { const o = gl.createShader(tur); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('sahne', gl.getProgramInfoLog(p)); return null; }
  return { p, ...Object.fromEntries(adlar.map((k) => [k, gl.getUniformLocation(p, k)])) };
}

function kur() {
  cv = document.createElement('canvas'); cv.className = 'sahne'; cv.setAttribute('aria-hidden', 'true');
  gl = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return false;
  pGok = program(GOK_FS, ['O', 'S', 'T', 'A', 'E']); pAlev = program(ALEV_FS, ['R', 'O', 'S', 'T', 'G', 'F']);
  if (!pGok || !pAlev) return false;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  // telefon ekran kartını geri alırsa: eski kadrana dön, sonraki veride yeniden kur
  cv.addEventListener('webglcontextlost', () => { kaldir(); cv = gl = null; }, { once: true });
  return true;
}

let gorunur = true;
const goz = 'IntersectionObserver' in window ? new IntersectionObserver((l) => { gorunur = l[l.length - 1].isIntersecting; }) : null;

function kaldir() { cancelAnimationFrame(istek); istek = 0; cv?.remove(); kart?.classList.remove('sahneli'); }

function ciz() {
  const k = Math.min(devicePixelRatio || 1, kalite), w = Math.round(kart.clientWidth * k), h = Math.round(kart.clientHeight * k);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const g = kadran.offsetWidth / 2, x = (kadran.offsetLeft + g) * k, y = h - (kadran.offsetTop + g) * k;
  const f = Math.min(1, guc / .7), F = f * f * (3 - 2 * f);      // alevin gökyüzünü örtme oranı
  gl.viewport(0, 0, w, h);
  if (F < 1) {
    gl.disable(gl.BLEND); gl.useProgram(pGok.p);
    gl.uniform2f(pGok.O, x, y); gl.uniform1f(pGok.S, g * k); gl.uniform1f(pGok.T, t);
    gl.uniform4f(pGok.A, hal[0], hal[1], hal[2], hal[3]); gl.uniform2f(pGok.E, hal[4], hal[5]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  if (F > 0) {
    gl.enable(gl.BLEND); gl.useProgram(pAlev.p);
    gl.uniform2f(pAlev.R, w, h); gl.uniform2f(pAlev.O, x, y); gl.uniform1f(pAlev.S, g * k); gl.uniform1f(pAlev.T, t);
    gl.uniform1f(pAlev.G, guc); gl.uniform1f(pAlev.F, F);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

function kare(z) {
  istek = 0;
  if (!cv?.isConnected) return;                                  // başka sekmeye geçildi
  // pili yormasın: alev, yağmur ve kar ~30, ağır süzülen bulutlar ~20 kare/sn
  if (!gorunur || kayiyor()) { son = z; istek = requestAnimationFrame(kare); return; }   // kaydırırken ve ekran dışındayken çizme
  const aralik = guc > 0 || yan || hal[2] > .01 || hal[3] > .01 ? 30 : 50, gecen = z - son;
  if (gecen >= aralik - 4) {
    // telefon yetişemiyorsa çözünürlüğü düşür
    if (gecen > aralik + 30 && gecen < 500) { if (++agir > 12 && kalite > .75) { kalite *= .75; agir = 0; } } else if (agir > 0) agir -= .25;
    const d = Math.min(.06, gecen / 1000); son = z; t += d;
    guc += ((yan ? 1 : 0) - guc) * Math.min(1, d * 2.4);
    if (!yan && guc < .01) guc = 0;
    for (let i = 0; i < 6; i++) { const f = hedefHal[i] - hal[i]; hal[i] = Math.abs(f) < .004 ? hedefHal[i] : hal[i] + f * Math.min(1, d * 1.2); }
    ciz();
  }
  istek = requestAnimationFrame(kare);
}

// pano her çizildiğinde çağrılır
export function sahne(yeniKart, yaniyor) {
  yan = !!yaniyor; hedefHal = gokHal(); hal ??= [...hedefHal];
  if (yok) return;
  if (!cv && !kur()) { yok = true; cv = gl = null; return; }
  kart = yeniKart; kadran = kart.querySelector('.kadran');
  goz?.disconnect(); gorunur = true; goz?.observe(kart);
  kart.prepend(cv); kart.classList.add('sahneli');
  if (az.matches) { guc = yan ? 1 : 0; hal = [...hedefHal]; ciz(); return; }   // hareket azaltma açıksa durağan
  if (!istek) { son = performance.now(); istek = requestAnimationFrame(kare); }
  ciz();
}
