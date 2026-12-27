// Program sayfasındaki gün halkasının zemini: metal çerçeve, içinde günün saatlerine göre gökyüzü olan cam tüp, kubbeli orta.
// Hareketsizdir, yalnız sayfa çizilirken ve dakikada bir çizilir. Tuval saklanır, sayfa baştan çizilince yeni yerine taşınır.
const FS = `precision highp float;uniform vec2 R;uniform float N;   // N: şimdiki saat (0–24)
const float IC=.572,DIS=.842,CER=.975;                              // orta kubbe, cam tüp ve çerçeve yarıçapları
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float f5(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
float yld(vec2 p,float o){vec2 g=p*o,i=floor(g);float s=h2(i);return smoothstep(.11,.0,length(fract(g)-.5-.3*(vec2(h2(i+3.),h2(i+8.))*2.-1.)))*step(.70,s)*(.4+.6*h2(i+5.));}
float gunduz(float h){return smoothstep(6.4,9.2,h)*(1.-smoothstep(15.8,18.2,h));}
float bul(vec2 p){return f5(p*vec2(2.2,3.6)+1.6*f5(p*2.+3.));}
vec3 gok(float h,float v,vec2 p){
 float d=gunduz(h),s=exp(-pow((h-7.6)/1.05,2.))+exp(-pow((h-17.3)/1.05,2.));
 vec3 z=mix(vec3(.006,.011,.034),vec3(.035,.150,.380),d),u=mix(vec3(.022,.036,.090),vec3(.25,.42,.60),d)+s*vec3(.95,.36,.12);
 vec3 c=mix(u,z+s*vec3(.16,.05,.10),pow(clamp(v,0.,1.),.62));
 c+=vec3(.8,.88,1.)*(yld(p,11.)+.5*yld(p+4.,21.))*(1.-d)*(1.-.8*min(s,1.))*.75;
 float q=bul(p),b=smoothstep(.46,.78,q),is=clamp(.55+(q-bul(p+vec2(-.05,.06)))*5.,0.,1.);                    // bulutun ışık alan ve gölgede kalan yanı
 return mix(c,mix(vec3(.030,.042,.085),mix(vec3(.26,.32,.42),vec3(.92,.92,.90),is),d)+s*vec3(.80,.28,.13)*(.45+.9*is),b*(.24+.52*d+.35*min(s,1.)));}
void main(){
 vec2 u=gl_FragCoord.xy,p=(u-.5*R)/(.5*R.x);float r=length(p),px=2./R.x,h=mod(12.+atan(p.x,p.y)/6.28318*24.,24.);vec2 n=p/max(r,.001);
 const vec2 L=vec2(-.50,.866);                                       // ana ışık: sol üst
 float gn=(N-12.)/24.*6.28318,ist=dot(n,L),gd=gunduz(N);vec2 y=vec2(sin(gn),cos(gn));vec3 nr=gok(N,.3,vec2(.3))*.6+mix(vec3(.10,.14,.26),vec3(.50,.34,.16),gd);
 vec3 c=vec3(.0062,.0088,.0130)*(1.1+.35*p.y);                       // kart ve saatin üstüne düşen gölgesi
 c*=1.-.80*smoothstep(1.10,.90,length(p-vec2(.035,-.075)));
 c+=nr*.10*pow(max(0.,.5+.5*dot(n,y)),5.)*exp(-max(r-CER,0.)*7.);
 {float x=clamp((r-(DIS+CER)*.5)/((CER-DIS)*.5),-1.,1.),z=sqrt(1.-x*x*.96),pa=.5+.5*ist*x;                    // çerçeve: yuvarlatılmış, fırçalanmış metal
  float tel=.86+.28*ns(vec2(atan(p.x,p.y)*150.,r*9.));
  vec3 m=vec3(.020,.025,.033)*(.55+1.15*z)*tel;
  m+=vec3(.34,.39,.47)*(pow(pa,5.)*.55+pow(max(0.,pa),22.)*1.1)*tel*(.35+.65*max(0.,ist*sign(x)));
  m+=vec3(.10,.12,.15)*pow(max(0.,1.-abs(x+.10)*2.4),3.)*pow(.5+.5*ist,3.);
  m+=nr*.55*pow(max(0.,dot(n,y)),9.)*z;m*=mix(.35,1.,smoothstep(1.,.80,abs(x)));
  c=mix(c,m,smoothstep(CER+px,CER-px,r));}
 float td=smoothstep(IC-px,IC+px,r)*smoothstep(DIS+px,DIS-px,r);
 if(td>0.){                                                          // cam tüp: kenarlara doğru bükülen gökyüzü
  float x=clamp((r-(IC+DIS)*.5)/((DIS-IC)*.5),-1.,1.),z=sqrt(max(0.,1.-x*x)),bx=asin(x*.985)/1.5708;
  float rr=(IC+DIS)*.5+bx*(DIS-IC)*.62,v=.5+.5*bx;vec2 q=n*rr*1.25;
  vec3 g=gok(h,v,q);
  vec2 cg=y*(IC+DIS)*.5,e=p-cg;float ge=length(e);
  if(gd>.5){g+=vec3(1.,.70,.36)*(1.1*exp(-ge*8.)+.25*exp(-ge*2.6));g=mix(g,vec3(2.6,2.3,1.7),smoothstep(.058,.048,ge));}
  else{g+=vec3(.45,.55,.85)*(.40*exp(-ge*9.)+.06*exp(-ge*2.6));if(ge<.064){vec3 M=vec3(e/.06,sqrt(max(0.,1.-ge*ge/.0036)));float f=(.55+.6*f5(e*34.+4.))*(.10+.95*max(0.,dot(M,normalize(vec3(-.55,.45,.72)))));g=mix(g,vec3(.95,.93,.85)*f,smoothstep(.061,.056,ge));}}
  g*=.30+.80*pow(z,.75);                                             // tüpün yuvarlaklığı
  g*=1.-.55*smoothstep(.10,.0,DIS-r)*smoothstep(-.2,1.,ist);         // çerçevenin içeri düşen gölgesi
  g*=1.-.60*smoothstep(.13,.0,length(p-vec2(.022,-.045))-IC);        // orta kubbenin tüpe düşen gölgesi
  float a=max(0.,ist),pr=exp(-pow((x-.50)/.13,2.));g+=vec3(.90,.95,1.)*pr*(.30*pow(a,2.2)+.40*pow(a,18.));                          // camdaki parlama
  g+=vec3(.55,.65,.80)*exp(-pow((x+.62)/.10,2.))*.13*pow(max(0.,-ist),2.5);
  c=mix(c,g,td);}
 float od=smoothstep(IC+px,IC-px,r);
 if(od>0.){                                                          // orta: hafif kubbeli koyu yüzey, pahlı kenar
  float x=(r-(IC-.034))/.034;vec3 k=vec3(.0044,.0060,.0088)*(1.+.9*dot(p,L)/IC)+vec3(.016,.020,.028)*pow(max(0.,1.-length(p-L*.27)/.50),2.);
  k+=nr*.035*smoothstep(.2,IC,r)*pow(max(0.,.5+.5*dot(n,y)),3.);
  if(x>0.)k=vec3(.013,.017,.023)*(1.1+.8*ist)+vec3(.30,.35,.43)*pow(max(0.,ist),3.)*exp(-pow((x-.42)/.24,2.))*.55+nr*.35*pow(max(0.,dot(n,y)),8.)*(1.-x);
  k*=1.-.55*smoothstep(.10,.0,abs(x))*step(x,.5);
  c=mix(c,k,od);}
 c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(.4545));c+=(h2(u)-.5)/170.;gl_FragColor=vec4(c,1.);}`;

let cv = null, gl = null, uR, uN, yok = false;
function kur() {
  cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true');
  gl = cv.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  if (!gl) return false;
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('halka', gl.getProgramInfoLog(p)); return false; }
  gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  uR = gl.getUniformLocation(p, 'R'); uN = gl.getUniformLocation(p, 'N');
  cv.addEventListener('webglcontextlost', () => { cv?.remove(); cv = gl = null; }, { once: true });
  return true;
}
export function halkaZemin(el, saat) {
  if (yok) return;
  if (!cv && !kur()) { yok = true; cv = gl = null; return; }           // WebGL yoksa düz koyu zemin kalır
  if (cv.parentNode !== el) el.prepend(cv);
  const k = Math.min(devicePixelRatio || 1, 2), w = Math.round(el.clientWidth * k), h = Math.round(el.clientHeight * k);
  if (!w) return;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  gl.viewport(0, 0, w, h); gl.uniform2f(uR, w, h); gl.uniform1f(uN, saat); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
