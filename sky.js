// Cindermouth sky: the clock, sun, moon, clouds, sea, volcano and lighthouse beam, and maps of the city used for light and reflections. Needs world.js.
const SKY = [ // hour, overhead, horizon, glow near the sun, sunlight, sun strength, sky light, exposure
  [0, '#050a1a', '#15243f', '#1a2c4a', '#9dbdf0', .5, 1.25, 1.75], [4.7, '#070d20', '#1b2b47', '#22324e', '#9dbdf0', .46, 1.25, 1.7], [5.7, '#1b2f57', '#8d6c80', '#e8804e', '#ff9a66', 0, 1.15, 1.35], [6.7, '#3c6fa8', '#e2b896', '#ffb066', '#ffb884', 3, 1, 1.1],
  [8.6, '#2a69b2', '#b1cfe4', '#eee6cc', '#ffe7c6', 5.1, .95, 1.06], [13, '#2160ac', '#a4cae8', '#dfeaf2', '#fff3e2', 5.6, .95, 1.03], [16, '#2865a8', '#b7d0dc', '#f6e4bf', '#ffe4bc', 5.2, .95, 1.06], [17.8, '#35649a', '#e6bf9a', '#ffac54', '#ffbc7c', 4.3, 1, 1.05],
  [19, '#374781', '#dc8d76', '#ff7434', '#ff9258', 3, 1.05, 1.15], [19.7, '#232f63', '#9c5f78', '#ff5a2c', '#ff7a48', 1.1, 1.15, 1.3], [20, '#172350', '#6b4a70', '#d84a38', '#ff7a48', 0, 1.2, 1.4], [20.9, '#0b1434', '#2b3554', '#3a3350', '#9dbdf0', .46, 1.25, 1.65], [22, '#060c1e', '#162540', '#1c2e4c', '#9dbdf0', .5, 1.25, 1.75], [24, '#050a1a', '#15243f', '#1a2c4a', '#9dbdf0', .5, 1.25, 1.75]].map(k => [k[0], ...k.slice(1, 5).map(c => new T.Color(c)), ...k.slice(5)]);
const world = { hour: 16.6, night: 0, cover: .5, wet: 0, rain: 0, force: null };
// Showers follow the real clock, so friends playing together get the same weather: about two and a half minutes in every seventeen.
const shower = () => { const s = Date.now() / 1000 % 1020; return soft(640, 672, s) * (1 - soft(795, 835, s)); };

// ---- sunlight: a sharp shadow map near the player and a wide one around it ----
const sun = new T.DirectionalLight('#fff', 2), sunFar = new T.DirectionalLight('#fff', 0), NEAR_R = 34, FAR_R = 160;
for (const [l, r, b, n] of [[sun, NEAR_R, -.00016, .045], [sunFar, FAR_R, -.0006, .3]]) { l.castShadow = true; Object.assign(l.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 5, far: 460 }); l.shadow.bias = b; l.shadow.normalBias = n; scene.add(l, l.target); }
sunFar.shadow.autoUpdate = false; gfxHooks.push(q => { for (const [l, s] of [[sun, q.near], [sunFar, q.far]]) if (l.shadow.mapSize.x !== s) { l.shadow.mapSize.set(s, s); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } } farAt.t = 0; });
const farAt = { x: 1e9, z: 0, hour: -9, t: 0 }, lightDir = new T.Vector3(0, 1, 0), sunDir = new T.Vector3(0, 1, 0), LX = new T.Vector3(), LY = new T.Vector3(), SP = new T.Vector3();
function aimSun(l, x, z, R) { // move in whole texels so shadow edges hold still
  const px = R * 2 / l.shadow.mapSize.x; SP.set(x, 0, z); LX.set(0, 1, 0).cross(lightDir).normalize(); LY.copy(lightDir).cross(LX); const a = SP.dot(LX), b = SP.dot(LY); SP.addScaledVector(LX, Math.round(a / px) * px - a).addScaledVector(LY, Math.round(b / px) * px - b); l.target.position.copy(SP); l.position.copy(SP).addScaledVector(lightDir, 230); l.target.updateMatrixWorld(); l.updateMatrixWorld();
}
// the building you are in lets daylight through: its solid outside is skipped in the shadow maps and the room, with its window openings, is drawn instead
const matCellDepth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); matCellDepth.onBeforeCompile = s => { share(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDw=(modelMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDw;uniform vec4 uA[16];').replace('void main() {', 'void main() {\nif(uA[5].w>.5){vec3 a=step(uA[12].xyz-.45,vDw)*step(vDw,uA[13].xyz+vec3(.45,9.,.45));if(a.x*a.y*a.z>.5)discard;}'); };
for (const c of CELLS) for (const m of [...c.far, ...c.near]) m.customDepthMaterial = matCellDepth;
const matRoomDepth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); matRoomDepth.defines = { USE_UV: '' }; matRoomDepth.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nif(uv.x>17.5)transformed-=normal*.1;if(uv.x>21.5)transformed.xz*=1.06;'); }; // walls cast from a little further out, so no light creeps along the edges
function shadowPasses(R) { // the wide map is redrawn now and then, without small details
  const base = R.shadowMap.render; R.shadowMap.render = (L, s, c) => { if (L.length) { if (farAt.due) { farAt.due = false; const off = []; for (const e of CELLS) for (const m of e.near) if (m.castShadow) { m.castShadow = false; off.push(m); } for (const e of CELLS) for (const m of e.far) if (!m.visible) { m.visible = true; m.userData.hid = 1; } sunFar.shadow.needsUpdate = true; base.call(R.shadowMap, [sunFar], s, c); for (const m of off) m.castShadow = true; for (const e of CELLS) for (const m of e.far) if (m.userData.hid) { m.visible = false; m.userData.hid = 0; } } base.call(R.shadowMap, L.filter(l => l !== sunFar), s, c); } };
}

// ---- clouds: marched into a small map of the whole sky, a strip per frame, and faded from one map to the next ----
const P_SKY = passMat(`varying vec2 vUv;${ATMOS}
uniform vec3 uTop,uLit,uDrift;uniform float uCover;
float n3(vec3 x){vec3 p=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec2 r=textureLod(uNoise,(p.xy+vec2(37.,239.)*p.z+f.xy+.5)/256.,0.).rg;return mix(r.g,r.r,f.z);}
float dens(vec3 p,float h,float fine){vec3 q=p+uDrift;float b=n3(q*.62)*.5+n3(q*1.37+3.1)*.3+n3(q*2.9+7.7)*.2;float big=textureLod(uNoise,q.xz*.021,0.).b;
  float c=clamp(uCover+(big-.5)*.75,0.,1.),f=smoothstep(0.,.1,h)*smoothstep(1.,.3,h);float d=b*f-(1.-c)*.78+.07;if(d<0.)return 0.;if(fine>0.)d-=(n3(q*6.3)*.6+n3(q*13.1)*.4)*.16*(1.-clamp(d*2.,0.,1.));return clamp(d*3.2,0.,1.);}
void main(){vec2 f=vUv*2.-1.,a=vec2(f.x+f.y,f.x-f.y)*.5;vec3 d=normalize(vec3(a.x,1.-abs(a.x)-abs(a.y),a.y));
  vec3 bg=skyBase(d);float y=max(d.y,.0);vec3 S=uA[0].xyz;
  // high thin cloud
  vec2 q=d.xz/(y+.16);float ci=textureLod(uNoise,q*vec2(.05,.012)+uDrift.xz*.008,0.).b*textureLod(uNoise,q*vec2(.11,.05)+.3,0.).b;ci=smoothstep(.2,.62,ci)*.5*smoothstep(.02,.3,y);bg=mix(bg,uTop*.55+uLit*.13,ci*.55);
  float T_=1.;vec3 C=vec3(0.);float mu=dot(d,S);
  if(y>.012){float H0=1.5,H1=2.9,k=1./(y+.045),t0=H0*k,t1=H1*k,dt=(t1-t0)/float(STEPS),t=t0+dt*.5;
    float ph=.55+.9*pow(max(mu,0.),6.)+.35*pow(max(mu,0.),40.);
    for(int i=0;i<STEPS;i++){vec3 p=d*t;float h=(float(i)+.5)/float(STEPS);p.y=mix(H0,H1,h);float e=dens(p,h,1.);
      if(e>.003){float l=0.;for(int j=1;j<4;j++){float s=float(j*j)*.1;vec3 w=p+S*s;l+=dens(w,clamp((w.y-H0)/(H1-H0),0.,1.),0.)*s*(j==3?1.1:1.8);}
        float ex=e*4.6*(H1-H0)/float(STEPS)*1.9,tr=exp(-ex),sh=exp(-l*3.4)*.86+exp(-l*.8)*.14,pw=1.-exp(-e*7.);vec3 L=uLit*sh*ph*mix(.55,1.,pw)+uTop*(.38+.62*h)+uA[7].rgb*.1*(1.-h);C+=T_*(1.-tr)*L;T_*=tr;if(T_<.02)break;}
      t+=dt;}
    float far=1.-exp(-t0*.055);C=mix(C,bg*(1.-T_),far);}
  gl_FragColor=vec4(bg*T_+C,T_);}`, { ...SH, uTop: { value: new T.Color() }, uLit: { value: new T.Color() }, uDrift: { value: new T.Vector3() }, uCover: { value: .5 } }, { STEPS: 14 });
const skyM = { a: null, b: null, c: null, tile: 0, hour: -99, N: 20 };
gfxHooks.push(q => { for (const k of ['a', 'b', 'c']) if (skyM[k]) skyM[k].dispose(); skyM.a = null; P_SKY.defines.STEPS = q.steps; P_SKY.needsUpdate = true; });
function skyStep(R) {
  const S = gfx.q.sky, strip = (rt, i, n) => { const y = Math.floor(S * i / n), h = Math.ceil(S * (i + 1) / n) - y; rt.scissorTest = true; rt.scissor.set(0, y, S, h); rt.texture.generateMipmaps = i === n - 1; runPass(R, P_SKY, rt); };
  if (!skyM.a) { for (const k of ['a', 'b', 'c']) { skyM[k] = makeRT(S, S, { minFilter: T.LinearMipmapLinearFilter }); } skyM.hour = -99; }
  let d = Math.abs(world.hour - skyM.hour); d = Math.min(d, Math.abs(24 - d)); if (skyM.hour < 0 || d > .4) { strip(skyM.a, 0, 1); strip(skyM.b, 0, 1); skyM.tile = 0; skyM.hour = world.hour; }
  else { strip(skyM.c, skyM.tile, skyM.N); if (++skyM.tile >= skyM.N) { skyM.tile = 0; const a = skyM.a; skyM.a = skyM.b; skyM.b = skyM.c; skyM.c = a; } skyM.hour = world.hour; }
  SH.uSky0.value = skyM.a.texture; SH.uSky1.value = skyM.b.texture; SH.uA.value[42] = skyM.tile / skyM.N;
}
const SKYU = { ...SH, uSunC: { value: new T.Color() }, uMoon: { value: new T.Vector3(0, 1, 0) }, uSunV: { value: new T.Vector3(0, 1, 0) }, uK: { value: new T.Vector4() } };
const sky = new T.Mesh(new T.SphereGeometry(1900, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, toneMapped: false, uniforms: SKYU, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;${ATMOS}
uniform vec3 uSunC,uMoon,uSunV;uniform vec4 uK; // sun disc, moon, stars
vec4 sm(sampler2D s,vec2 u){vec2 z=vec2(textureSize(s,0)),p=u*z-.5,f=fract(p);p-=f;vec2 f2=f*f,f3=f2*f,w0=(1.-3.*f+3.*f2-f3)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,a=w0+w1,b=w2+w3,c=(p-.5+w1/a)/z,d=(p+1.5+w3/b)/z;return (textureLod(s,c,0.)*a.x+textureLod(s,vec2(d.x,c.y),0.)*b.x)*a.y+(textureLod(s,vec2(c.x,d.y),0.)*a.x+textureLod(s,d,0.)*b.x)*b.y;}
void main(){vec3 v=normalize(d);vec2 u=octUv(vec3(v.x,max(v.y,.004),v.z));
#ifdef QUICK
vec4 c=mix(textureLod(uSky0,u,0.),textureLod(uSky1,u,0.),uA[10].z);
#else
vec4 c=mix(sm(uSky0,u),sm(uSky1,u),uA[10].z);
#endif
float tr=c.a;vec3 o=c.rgb;
if(v.y>0.){float s=dot(v,uSunV);o+=uSunC*uK.x*(smoothstep(.99982,.99992,s)*60.+pow(max(s,0.),2600.)*9.)*tr*tr;
if(uK.z>.01){vec2 g=octUv(v)*190.,i=floor(g),f=fract(g)-.5;float h=h12(i);vec2 j=(h22(i+7.)-.5)*.7;float b=pow(fract(h*57.3),9.)*3.5+.22,r=length(f-j);float tw=.72+.28*sin(uA[1].w*(1.5+3.*fract(h*31.))+h*90.);vec3 hue=mix(vec3(1.,.82,.62),vec3(.7,.84,1.),fract(h*17.));o+=hue*step(.8,h)*b*tw*exp(-r*r*260.)*uK.z*tr*smoothstep(0.,.16,v.y);
vec3 ax=normalize(vec3(.35,.62,.7));float w=dot(v,ax),m=exp(-w*w*16.);if(m>.02){vec2 q=vec2(dot(v,normalize(vec3(.9,-.5,-.02)))*.5,w);float n=textureLod(uNoise,q*vec2(.8,1.1),0.).b,n2=textureLod(uNoise,q*vec2(2.9,3.3)+.4,0.).b;o+=mix(vec3(.16,.2,.34),vec3(.42,.34,.36),n)*m*pow(n,1.6)*(.35+.9*n2)*.16*uK.z*tr*smoothstep(0.,.3,v.y);}}
if(uK.y>.01){float m=dot(v,uMoon);if(m>.9992){vec3 X=normalize(cross(vec3(0.,1.,0.),uMoon)),Y=cross(uMoon,X);vec2 q=vec2(dot(v,X),dot(v,Y))/.0235;float r2=dot(q,q);if(r2<1.){vec3 n=vec3(q,sqrt(1.-r2));float l=smoothstep(-.12,.55,dot(n,normalize(vec3(.55,.25,.7))));float cr=textureLod(uNoise,q*.16+.2,0.).b*.6+textureLod(uNoise,q*.42+.6,0.).a*.25;o=mix(o,vec3(1.5,1.46,1.34)*(.42+.72*cr)*l+.012,uK.y*tr*smoothstep(1.,.93,r2));}}o+=vec3(.5,.62,.9)*(pow(max(m,0.),900.)*.16+pow(max(m,0.),60.)*.035)*uK.y*(.35+.65*tr);}}
gl_FragColor=vec4(o,1.);}` })); sky.renderOrder = 900; sky.frustumCulled = false; scene.add(sky);

// ---- reflections of the town, traced through the height map: used by water, car paint and window glass ----
const TOWNRAY = `
vec4 townRay(vec3 o,vec3 r,float t,float k){
  float l=max(length(r.xz),1e-3);vec2 d=r.xz/l;float m=r.y/l,gl=0.;vec3 sun=uA[4].rgb*.2*uA[10].w;
  for(int i=0;i<TOWNSTEPS;i++){vec2 p=o.xz+d*t;float y=o.y+m*t;vec2 u=(p+640.)/1280.;vec4 c=textureLod(uTown,u,0.);
    if(uA[7].w>.01)gl+=textureLod(uCity,u,0.).r*exp(-(y-5.6)*(y-5.6)*.35)*.35;
    
#ifdef TOWNSOFT
if(c.a*90.>y&&y>-1.&&c.a>.01){vec3 b=c.rgb*c.rgb*(uA[6].rgb*.3+sun+.01);b=mix(b,uA[6].rgb*.1+vec3(1.,.66,.34)*.34*uA[0].w,.34);return vec4(haze(b,vec3(d*t,0.).xzy+o-cameraPosition)+uA[8].rgb*gl*uA[7].w*.16,smoothstep(0.,5.,c.a*90.-y));}
#else
if(c.a*90.>max(y,.6)&&y>-1.){vec3 b=c.rgb*c.rgb*(uA[6].rgb*.3+sun+.01);vec2 w=vec2((p.x+p.y)/3.2,y/3.3),f=abs(fract(w)-.5);float win=step(f.x,.27)*step(f.y,.27);float on=step(.52,h12(floor(w)+floor(c.rg*40.)))*uA[0].w;
      b=mix(b,uA[6].rgb*.1+vec3(1.,.66,.34)*on*1.1,win*.6*smoothstep(160.,30.,t));if(y<4.)b+=uA[8].rgb*.1*textureLod(uCity,u,0.).r*uA[7].w;return vec4(haze(b,vec3(d*t,0.).xzy+o-cameraPosition)+uA[8].rgb*gl*uA[7].w*.16,1.);}
#endif
    t*=k;}
  return vec4(uA[8].rgb*gl*uA[7].w*.16,0.);}`;

// ---- the sea ----
const SEAU = { ...SH, uWave: { value: WAVES }, tC: { value: null }, tD: { value: null }, uC: { value: new T.Vector4() }, uP: { value: new T.Matrix4() }, uRes: { value: new T.Vector2() } };
const sea = new T.Mesh(new T.PlaneGeometry(5200, 5200).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: SEAU, toneMapped: false, defines: { TOWNSTEPS: 15 }, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `varying vec3 w;${ATMOS}${TOWNRAY}
uniform sampler2D uWave;
#ifdef SSR
uniform mat4 uP;uniform vec2 uRes;uniform sampler2D tC;${DEPTH}
vec4 ssr(vec3 P,vec3 R,float j){vec4 A=uP*vec4(P,1.),B=uP*vec4(R,0.);float t=.5+j*.14,o=0.;for(int i=0;i<20;i++){vec4 c=A+B*t;if(c.w<=0.)return vec4(0.);vec2 u=c.xy/c.w*.5+.5;if(u.x<0.||u.x>1.||u.y>1.||u.y<0.)return vec4(0.);float z=linZ(u),e=-(P.z+R.z*t)-z;
if(e>0.&&z<900.){if(e<1.2+t*.16){float a=o,b=t;for(int k=0;k<5;k++){float m=(a+b)*.5;vec4 g=A+B*m;vec2 x=g.xy/g.w*.5+.5;if(-(P.z+R.z*m)-linZ(x)>0.){b=m;u=x;}else a=m;}vec2 f=smoothstep(vec2(0.),vec2(.08),u)*smoothstep(vec2(1.),vec2(.9),u);return vec4(min(textureLod(tC,u,0.).rgb,vec3(12.)),f.x*f.y);}}o=t;t=t*1.38+.14;}return vec4(0.);}
#endif
void main(){vec3 V=w-cameraPosition;float dist=length(V);vec3 v=V/dist;float t=uA[1].w;vec2 p=w.xz;vec4 city=cityAt(p);if(max(abs(p.x),abs(p.y))>639.)city=vec4(0.,1.,0.,1.);
float shore=city.a*40.,open=smoothstep(3.,40.,shore);
vec4 a=texture2D(uWave,p*.0097+vec2(t*.0066,t*.0031)),b=texture2D(uWave,p.yx*.034+vec2(-t*.0125,t*.0092)),c=texture2D(uWave,p*.121+vec2(t*.021,-t*.017));
vec2 g=(a.rg-.5)*mix(.14,.42,open)+(b.gr-.5)*mix(.24,.44,open)+(c.rg-.5)*.3;
#ifndef QUICK
if(dist<60.)g+=(texture2D(uWave,p*.43+vec2(-t*.03,t*.041)).rg-.5)*.34*(1.-dist/60.);
#endif
float hgt=(a.b*.5+b.b*.35+c.b*.15);float gust=textureLod(uNoise,p*.0021+uA[10].xy*.5,0.).b;g*=mix(.55,1.25,gust)*(1.+uA[8].w*.35);
vec3 n=normalize(vec3(-g.x,1.,-g.y));float nv=max(dot(n,-v),0.);if(dot(n,-v)<.02)n=normalize(n-v*.06);float F=.022+.978*pow(1.-nv,5.);F*=1.-.28*smoothstep(60.,700.,dist);
vec3 r=reflect(v,n);r.y=abs(r.y)+.008+.05*smoothstep(80.,600.,dist);r=normalize(r);
float lod=clamp(1.+dist*.006,1.,4.);vec3 R=skyFull(r,lod);
vec3 under=vec3(0.);float thick=1e3;vec4 near_=vec4(0.);
#ifdef SSR
if(F>.045&&dist<420.)near_=ssr((viewMatrix*vec4(w,1.)).xyz,normalize(mat3(viewMatrix)*r),ign(gl_FragCoord.xy));
#endif
if(F>.04&&near_.a<.97&&max(abs(p.x),abs(p.y))<900.&&r.y<.75){
#ifdef QUICK
vec4 h=townRay(w,r,5.,1.85);
#else
vec4 h=townRay(w,r,3.+ign(gl_FragCoord.xy)*.5,1.4);
#endif
R=mix(R,h.rgb,h.a)+h.rgb*(1.-h.a);}R=mix(R,near_.rgb,near_.a);
#ifdef SSR
{vec3 P=(viewMatrix*vec4(w,1.)).xyz;vec2 u=gl_FragCoord.xy/uRes,k=u+n.xz*.35/(1.+dist*.12)*vec2(1.,.6);float z0=-P.z,z=linZ(k);if(z<z0+.02){k=u;z=linZ(k);}under=min(textureLod(tC,k,0.).rgb,vec3(8.));thick=max(z-z0,0.)*dist/max(z0,.1);if(z>900.)thick=1e3;}
#endif
vec3 lit=uA[5].rgb*.3183+uA[4].rgb*(.16*max(uA[0].y,0.))*uA[10].w;float sh=exp(-shore*.13);
vec3 deep=mix(vec3(.006,.07,.085),vec3(.03,.21,.2),sh*.75)*lit*1.25;deep+=vec3(.01,.16,.13)*lit*smoothstep(.45,.95,hgt)*.8;float back=pow(max(dot(normalize(v.xz),normalize(uA[0].xz)),0.),4.)*uA[10].w;deep+=vec3(.02,.24,.18)*uA[4].rgb*.06*back*smoothstep(.4,.9,hgt)*(1.-nv);
vec3 body=deep;
#ifdef SSR
body=mix(deep,under*vec3(.55,.86,.84),exp(-thick*vec3(.62,.34,.32)));
#endif
vec3 o=mix(body,R,F);
float sg=max(dot(r,uA[0].xyz),0.);float cs=cloudShade(w);o+=uA[4].rgb*(pow(sg,900.)*9.+pow(sg,90.)*.3)*uA[10].w*cs*smoothstep(0.,.05,F)+vec3(.55,.68,1.)*(1.-uA[10].w)*pow(sg,220.)*.5;
// foam lace along the shore and on the crests
float lace=textureLod(uWave,p*.16+g*.12+vec2(t*.008,0.),0.).a*.6+textureLod(uWave,p*.41-vec2(0.,t*.013),0.).a*.4;float wash=shore+sin(t*.55+p.x*.09+p.y*.07)*.8+gust*2.;float fo=smoothstep(2.6,.2,wash)*smoothstep(.42,.8,lace+.25*smoothstep(1.6,0.,wash))+smoothstep(.79,.97,hgt+gust*.06)*smoothstep(.55,.9,lace)*open*.55;
#ifdef SSR
fo=max(fo,smoothstep(.55,.05,thick)*smoothstep(.35,.7,lace+.2));
#endif
fo*=1.-smoothstep(90.,420.,dist);o=mix(o,vec3(.85)*(uA[5].rgb*.3183+uA[4].rgb*.26*uA[10].w*cs)+uA[8].rgb*city.r*uA[7].w*.2,clamp(fo,0.,.92));
gl_FragColor=vec4(haze(o,V),1.);}` })); sea.position.y = -1.5; sea.renderOrder = 1000; sea.frustumCulled = false; scene.add(sea);
sea.onBeforeRender = (R, s, c) => { if (R.getRenderTarget() !== gfx.rt) return; gfxGrab(); SEAU.uP.value.copy(c.projectionMatrix); const t = Math.tan(c.fov * Math.PI / 360); SEAU.uC.value.set(c.near, c.far, t * c.aspect, t); SEAU.tC.value = gfx.rt.texture; SEAU.tD.value = gfx.rt.depthTexture; SEAU.uRes.value.set(gfx.w, gfx.h); };
gfxHooks.push(q => { { const d = sky.material.defines; if (q === LEVELS.low) d.QUICK = ''; else delete d.QUICK; sky.material.needsUpdate = true; } const d = sea.material.defines; if (q.ssr && q.msaa) d.SSR = ''; else delete d.SSR; d.TOWNSTEPS = q === LEVELS.low ? 7 : 15; if (q === LEVELS.low) d.QUICK = ''; else delete d.QUICK; sea.material.needsUpdate = true; });

// ---- maps of the city seen from above, 1.25 m to a dot ----
// uCity: lamplight, openness (dark beside walls), grass, distance to land. uTown: wall colour and height
function bakeCity() {
  const N = 1024, K = N / 1280, at = v => (v + 640) * K, A = new Uint8Array(N * N * 4), B = new Uint8Array(N * N * 4), lamp = new Float32Array(N * N), wall = new Float32Array(N * N), dist = new Float32Array(N * N).fill(1e6), span = (v0, v1) => [clamp(Math.round(at(v0)), 0, N), clamp(Math.round(at(v1)), 0, N)];
  const rect = (x0, x1, z0, z1, f) => { const [a, b] = span(x0, x1), [c, d] = span(z0, z1); for (let j = c; j < d; j++) for (let i = a; i < b; i++) f(j * N + i); };
  for (let j = I0; j <= I1; j++) for (let i = I0; i <= I1; i++) { const t = cell(i, j); if (t === 'w' || t === 'l') continue; const w = t === 'b' ? 7.4 : 0, X = cx(i), Z = cx(j); rect(X - 40 - (cell(i - 1, j) === 'w' ? w : 0), X + 40 + (cell(i + 1, j) === 'w' ? w : 0), Z - 40 - (cell(i, j - 1) === 'w' ? w : 0), Z + 40 + (cell(i, j + 1) === 'w' ? w : 0), k => dist[k] = 0); }
  eachNode((i, j) => { if (!adj[nk(i, j)] || MID.has(i + ',' + j)) return; const X = nx(i), Z = nx(j), z = k => dist[k] = 0; rect(X - 8, X + 8, Z - 8, Z + 8, z); if (edgeH(i, j) && !SPAN.has('h' + [i, j])) rect(X, X + P, Z - 8, Z + 8, z); if (edgeV(i, j) && !SPAN.has('v' + [i, j])) rect(X - 8, X + 8, Z, Z + P, z); });
  rect(LIGHT.x - 27, LIGHT.x + 27, LIGHT.z - 27, LIGHT.z + 27, k => { const x = (k % N + .5) / K - 640, z = (Math.floor(k / N) + .5) / K - 640; if (hyp(x - LIGHT.x, z - LIGHT.z) < 25.5) dist[k] = 0; });
  const D1 = 1 / K, D2 = D1 * 1.4142; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; let d = dist[k]; if (!d) continue; if (i) d = Math.min(d, dist[k - 1] + D1); if (j) { d = Math.min(d, dist[k - N] + D1); if (i) d = Math.min(d, dist[k - N - 1] + D2); if (i < N - 1) d = Math.min(d, dist[k - N + 1] + D2); } dist[k] = d; } for (let j = N - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--) { const k = j * N + i; let d = dist[k]; if (!d) continue; if (i < N - 1) d = Math.min(d, dist[k + 1] + D1); if (j < N - 1) { d = Math.min(d, dist[k + N] + D1); if (i < N - 1) d = Math.min(d, dist[k + N + 1] + D2); if (i) d = Math.min(d, dist[k + N - 1] + D2); } dist[k] = d; }
  const C = new T.Color(); for (const q of BUILDINGS) { const c = C.set(q.col || '#c9c3b4'), h = Math.min(255, q.H / 90 * 255), r = Math.sqrt(c.r) * 255, g = Math.sqrt(c.g) * 255, b = Math.sqrt(c.b) * 255; rect(q.x - q.W / 2, q.x + q.W / 2, q.z - q.D / 2, q.z + q.D / 2, k => { wall[k] = Math.min(1, q.H / 7); B[k * 4] = r; B[k * 4 + 1] = g; B[k * 4 + 2] = b; B[k * 4 + 3] = h; }); if (q.up) rect(q.x - q.up.W / 2, q.x + q.up.W / 2, q.z - q.up.W / 2, q.z + q.up.W / 2, k => B[k * 4 + 3] = Math.min(255, (q.H + q.up.h) / 90 * 255)); }
  const inside = wall.slice(); const blur = (src, r) => { const t = new Float32Array(N * N), w = 1 / (r * 2 + 1); for (let j = 0; j < N; j++) { let s = 0; for (let i = -r; i <= r; i++) s += src[j * N + clamp(i, 0, N - 1)]; for (let i = 0; i < N; i++) { t[j * N + i] = s * w; s += src[j * N + Math.min(N - 1, i + r + 1)] - src[j * N + Math.max(0, i - r)]; } } for (let i = 0; i < N; i++) { let s = 0; for (let j = -r; j <= r; j++) s += t[clamp(j, 0, N - 1) * N + i]; for (let j = 0; j < N; j++) { src[j * N + i] = s * w; s += t[Math.min(N - 1, j + r + 1) * N + i] - t[Math.max(0, j - r) * N + i]; } } };
  const wide = wall.slice(); blur(wall, 1); blur(wall, 1); blur(wide, 5); blur(wide, 5);
  for (const [x, z, a, c, k = 1] of LAMPS()) { const X = x, Z = z, R = 17, i0 = Math.floor(at(X - R)), i1 = Math.ceil(at(X + R)), j0 = Math.floor(at(Z - R)), j1 = Math.ceil(at(Z + R)); for (let j = Math.max(0, j0); j <= Math.min(N - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) { const dx = (i + .5) / K - 640 - X, dz = (j + .5) / K - 640 - Z, q = dx * dx + dz * dz; if (q < R * R) lamp[j * N + i] += k * (33.6 / (33.6 + q)) ** 1.5 * (1 - q / R / R); } }
  for (let k = 0; k < N * N; k++) { A[k * 4] = inside[k] ? 0 : Math.min(255, lamp[k] * 190); A[k * 4 + 1] = clamp(1.06 - wall[k] * .62 - wide[k] * .62, .22, 1) * 255; A[k * 4 + 3] = Math.min(255, dist[k] / 40 * 255); }
  for (const [x, z, w, d, c] of GROUND) rect(x - w / 2, x + w / 2, z - d / 2, z + d / 2, k => { A[k * 4 + 2] = c === 3 ? 255 : 0; }); for (let k = 0; k < N * N; k++) if (inside[k]) A[k * 4 + 2] = 0;
  const tex = (d, f) => { const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.magFilter = t.minFilter = f; t.needsUpdate = true; return t; }; SH.uCity.value = tex(A, T.LinearFilter); SH.uTown.value = tex(B, T.NearestFilter); SH.city = A;
}
const LAMPS = () => lamps.map(([x, z, a, c]) => [x + a * 1.9, z + c * 1.9, 0, 0]).concat(GLOWS, BLAMPS.map(b => [b[0], b[2], 0, 0]));
const grassAt = (x, z) => { const i = Math.floor((x + 640) * .8), j = Math.floor((z + 640) * .8); return i >= 0 && j >= 0 && i < 1024 && j < 1024 && SH.city[(j * 1024 + i) * 4 + 2] > 128; };

// ---- the volcano across the water, with its plume ----
const smoke = [];
{ const SX = 168, SY = 64, p = [], n = [], c = [], ix = [], lo = new T.Color('#4f6b3e'), md = new T.Color('#5d4f4c'), hi = new T.Color('#2f2a2d'), red = new T.Color('#6e3b2c'), ash = new T.Color('#8a817c'), C = new T.Color();
  let s0 = 31; const rn = () => (s0 = (s0 * 48271) % 2147483647) / 2147483647, off = Array.from({ length: 9 }, () => rn() * 50), val = (x, y) => { const d = NOISE.image.data, i = ((Math.floor(x) % 256) + 256) % 256, j = ((Math.floor(y) % 256) + 256) % 256, f = x - Math.floor(x), g = y - Math.floor(y), a = (i1, j1) => d[((j1 & 255) * 256 + (i1 & 255)) * 4 + 2] / 255; return lerp(lerp(a(i, j), a(i + 1, j), f), lerp(a(i, j + 1), a(i + 1, j + 1), f), g); };
  const ridge = (a, h) => { const u = a / 6.2832 * 256; return (1 - Math.abs(val(u * 1, h * 46 + 9) * 2 - 1)) * .6 + (1 - Math.abs(val(u * 3, h * 90 + 40) * 2 - 1)) * .28 + val(u * 9, h * 200) * .12; };
  for (let j = 0; j <= SY; j++) for (let i = 0; i <= SX; i++) { const a = i / SX * 6.2832, t = j / SY, r0 = ridge(a, t), rim = 30 + Math.sin(a * 3) * 3; let r, y; if (t < .92) { const u = t / .92; r = lerp(380, rim, u) * (1 + (r0 - .5) * .2 * (1 - u * .8)); y = 232 * (u * .35 + .65 * u ** 2.1) + (r0 - .5) * 34 * (1 - u) * u * 4 + Math.sin(a * 2 + 1) * 5 * u; } else { const u = (t - .92) / .08; r = lerp(rim, 6, u); y = 232 + Math.sin(a * 2 + 1) * 5 - u * 34; } p.push(Math.sin(a) * r, y - 14, Math.cos(a) * r); const q = clamp(t + (r0 - .5) * .22, 0, 1); q < .34 ? C.copy(lo).lerp(md, soft(.1, .34, q)) : C.copy(md).lerp(hi, soft(.34, .74, q)); C.lerp(red, soft(.5, .9, val(a * 20, t * 60 + 90)) * .5 * soft(.3, .6, q)); C.lerp(ash, soft(.72, .98, q) * .45); C.multiplyScalar(.66 + r0 * .7); c.push(C.r, C.g, C.b); }
  for (let j = 0; j < SY; j++) for (let i = 0; i < SX; i++) { const a = j * (SX + 1) + i, b = a + SX + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); const nn = g.attributes.normal; for (let j = 0; j <= SY; j++) { const a = j * (SX + 1), b = a + SX; for (const k of ['x', 'y', 'z']) { const m = (nn['get' + k.toUpperCase()](a) + nn['get' + k.toUpperCase()](b)) / 2; nn['set' + k.toUpperCase()](a, m); nn['set' + k.toUpperCase()](b, m); } }
  const mat = new T.MeshLambertMaterial({ vertexColors: true }); mat.onBeforeCompile = s => { share(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vVo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvVo=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vVo;').replace('#include <color_fragment>', `#include <color_fragment>
{float a=atan(vVo.x,vVo.z);vec2 q=vec2(a*3.2,length(vVo.xz)*.012);float n=texture2D(uNoise,q*vec2(1.,.55)).b,m=texture2D(uNoise,q*vec2(3.,2.2)).b;diffuseColor.rgb*=.62+.5*n+.34*m;}`).replace('#include <emissivemap_fragment>', `{float a=atan(vVo.x,vVo.z),h=vVo.y/218.;vec2 q=vec2(a*5.,h*.9-uA[1].w*.0012);float r=abs(texture2D(uNoise,q).b-.5);float l=smoothstep(.035,.0,r)*smoothstep(.42,.98,h)*step(.35,texture2D(uNoise,vec2(a*1.1,.3)).b);totalEmissiveRadiance+=vec3(3.2,.55,.08)*(l*(.12+1.25*uA[0].w)+smoothstep(.985,1.03,h)*(.1+.6*uA[0].w));}`); };
  const m = new T.Mesh(g, mat); m.position.set(-250, -4, -1230); m.scale.setScalar(1.12); m.frustumCulled = false; scene.add(m); window.volcano = m;
  const b = new Build(); b.geo(cyl(9, 9, 2, 20), 0, 0, 0, '#ffb060'); const pool = new T.Mesh(b.done(), new T.MeshBasicMaterial({ color: '#ff7a2a' })); pool.position.set(-250, 206, -1230); scene.add(pool); }
const plume = (() => { const N = 26, g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const k = new Float32Array(N * 2); for (let i = 0; i < N; i++) { k[i * 2] = i / N; k[i * 2 + 1] = Math.random(); } g.setAttribute('aK', new T.InstancedBufferAttribute(k, 2)); g.instanceCount = N;
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: SH, vertexShader: `attribute vec2 aK;varying vec3 vP;varying vec3 vW;uniform vec4 uA[16];void main(){float e=fract(aK.x+uA[1].w*.0045);vec3 c=vec3(-250.+e*e*420.+e*40.+sin(aK.y*40.)*14.*e,232.+e*250.+sin(aK.y*17.)*10.,-1230.+sin(aK.y*23.)*22.*e);float s=20.+e*120.;vec4 v=viewMatrix*vec4(c,1.);float r=aK.y*6.28;v.xy+=mat2(cos(r),sin(r),-sin(r),cos(r))*position.xy*s;vP=vec3(position.xy,e);vW=c-cameraPosition;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec3 vP;varying vec3 vW;${ATMOS}void main(){float r=length(vP.xy);float n=texture2D(uNoise,vP.xy*.13+vP.z*1.7).b;float a=smoothstep(1.,.15,r+(.5-n)*.9)*smoothstep(0.,.06,vP.z)*pow(1.-vP.z,1.3)*.62;vec3 c=uA[6].rgb*.24+uA[4].rgb*.15*uA[10].w*(.5+.5*n)+vec3(1.6,.34,.06)*uA[0].w*smoothstep(.12,0.,vP.z);gl_FragColor=vec4(haze(c,vW),a);}` })); m.frustumCulled = false; m.renderOrder = 1001; scene.add(m); return m; })();

// ---- lighthouse beam, lamp glow and other night lights ----
const beam = (() => { const g = new T.CylinderGeometry(.7, 15, 190, 20, 1, true).translate(0, -95, 0).rotateX(-Math.PI / 2), m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, toneMapped: false, uniforms: SH, vertexShader: 'varying vec3 vL;varying vec3 vN;varying vec3 vV;void main(){vL=position;vec4 w=modelMatrix*vec4(position,1.);vN=mat3(modelMatrix)*normal;vV=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 vL,vN,vV;uniform vec4 uA[16];void main(){float z=clamp(vL.z/190.,0.,1.),e=abs(dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(vec3(1.,.86,.6)*pow(e,2.2)*pow(1.-z,1.7)*.5*uA[0].w,1.);}` }), q = new T.Group(); for (const s of [0, Math.PI]) { const o = new T.Mesh(g, m); o.rotation.y = s; q.add(o); } q.position.set(LIGHT.x, 29.6, LIGHT.z); q.renderOrder = 1002; scene.add(q); return q; })();
const HALO_VS = `attribute vec3 aP;attribute vec4 aC;varying vec2 vQ;varying vec3 vC;uniform vec4 uA[16];void main(){vec4 v=viewMatrix*vec4(aP,1.);float d=-v.z;vQ=position.xy;vC=aC.rgb*exp(-d*uA[2].w*1.1)*smoothstep(.2,1.2,d);v.xyz*=1.-min(.25+aC.w*1.7,d*.4)/max(d,.01);v.xy+=position.xy*aC.w*(1.+d*.006);gl_Position=projectionMatrix*v;}`;
const haloMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, uniforms: { ...SH, uOn: { value: 1 } }, vertexShader: HALO_VS, fragmentShader: `varying vec2 vQ;varying vec3 vC;uniform float uOn;void main(){float r=length(vQ);if(r>1.)discard;float a=pow(1.-r,2.6)*.55+pow(max(1.-r*2.6,0.),2.)*.9;gl_FragColor=vec4(vC*a*uOn,1.);}` });
function haloSet(n, mat = haloMat) { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aP', new T.InstancedBufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aC', new T.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.instanceCount = 0; const m = new T.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 1003; scene.add(m); m.put = (x, y, z, r, q, b, s) => { const k = g.instanceCount; if (k >= n) return; g.attributes.aP.setXYZ(k, x, y, z); g.attributes.aC.setXYZW(k, r, q, b, s); g.instanceCount = k + 1; }; m.begin = () => g.instanceCount = 0; m.end = () => { g.attributes.aP.needsUpdate = g.attributes.aC.needsUpdate = true; m.visible = g.instanceCount > 0; }; return m; }

const SHOPHALO_ON = [], BLINK = []; // night-only glows owned by other files
// ---- rain: streaks that wrap round the viewer, and little crowns where they land. None falls through a roof ----
const rainM = (() => { const N = 1900, g = new T.InstancedBufferGeometry(), a = new Float32Array(N * 4); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (let k = 0; k < a.length; k++) a[k] = gr(); g.setAttribute('aI', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = 0;
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide, uniforms: SH, vertexShader: `attribute vec4 aI;varying float vA;varying vec2 vQ;${ATMOS}void main(){vec3 B=vec3(30.,16.,30.),w=vec3(1.6,-15.-aI.w*4.,.7);vec3 c=aI.xyz*B+w*uA[1].w;c=mod(c-cameraPosition+B*.5,B)-B*.5+cameraPosition;vec3 d=normalize(w)*(.34+.4*aI.w);vec3 s=normalize(cross(d,c-cameraPosition))*(.0045+.0016*length(c-cameraPosition)*.35);vec3 p=c+d*position.y+s*position.x;vQ=position.xy;float roof=textureLod(uTown,(c.xz+640.)/1280.,0.).a*90.;vA=step(roof,c.y+.1)*smoothstep(.5,2.,length(c-cameraPosition))*step(-1.4,c.y);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: `varying float vA;varying vec2 vQ;${ATMOS}void main(){float a=vA*(1.-vQ.x*vQ.x)*smoothstep(0.,.3,vQ.y)*smoothstep(1.,.5,vQ.y)*.34;if(a<.004)discard;gl_FragColor=vec4(uA[6].rgb*.42+uA[4].rgb*.04+uA[8].rgb*.02*uA[0].w+.01,a);}` })); m.frustumCulled = false; m.renderOrder = 1007; m.visible = false; scene.add(m); return m; })();
const splashM = (() => { const N = 420, g = new T.InstancedBufferGeometry(), a = new Float32Array(N * 4); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); for (let k = 0; k < a.length; k++) a[k] = gr(); g.setAttribute('aI', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = 0;
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide, uniforms: SH, vertexShader: `attribute vec4 aI;varying vec3 vQ;${ATMOS}void main(){float t=uA[1].w*2.6+aI.z,e=fract(t),n=floor(t);vec2 o=(h22(aI.xy*97.+n)-.5)*26.+cameraPosition.xz;vec4 twn=textureLod(uTown,(o+640.)/1280.,0.),cty=textureLod(uCity,(o+640.)/1280.,0.);float y=cty.a>.01?-1.44:.155;float s=(.03+.1*e)*step(twn.a,.02);vQ=vec3(position.xz,e);gl_Position=projectionMatrix*viewMatrix*vec4(o.x+position.x*s,y,o.y+position.z*s,1.);}`, fragmentShader: `varying vec3 vQ;${ATMOS}void main(){float r=length(vQ.xy);float a=smoothstep(.22,.0,abs(r-.72))*(1.-vQ.z)*.6;if(a<.01)discard;gl_FragColor=vec4(uA[6].rgb*.5+.02,a);}` })); m.frustumCulled = false; m.renderOrder = 1007; m.visible = false; scene.add(m); return m; })();
// ---- small stand-in skyline for curved chrome and glass ----
const mirror = { s: new T.Scene(), hour: -99, rt: null };
{ const b = new Build(), l = new Build(); mirror.s.add(new T.Mesh(new T.SphereGeometry(60, 24, 16), sky.material)); b.geo(cyl(55, 55, .2, 24), 0, -1.6, 0, '#4c4f50');
  for (let k = 0; k < 26; k++) { const a = k / 26 * Math.PI * 2, r = kr(24, 34), h = kr(4, k % 3 ? 9 : 19); if (k % 6 === 5) continue; b.box(Math.sin(a) * r, -1.5, Math.cos(a) * r, kr(4, 7), h, kr(4, 7), kpick(WALLS)); }
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2 + .2; l.box(Math.sin(a) * 15, 5, Math.cos(a) * 15, 1.5, .5, 1.5, '#ffd89a'); }
  mirror.town = new T.Mesh(b.done(), new T.MeshBasicMaterial({ vertexColors: true, fog: false })); mirror.lamps = new T.Mesh(l.done(), new T.MeshBasicMaterial({ vertexColors: true, fog: false })); mirror.s.add(mirror.town, mirror.lamps); }
function reflect(ren) { // re-shoot the reflection as the light changes
  const d = Math.abs(world.hour - mirror.hour); if (mirror.rt && d < .3) return; mirror.hour = world.hour; mirror.gen ||= new T.PMREMGenerator(ren);
  mirror.town.material.color.copy(AMB.side).multiplyScalar(.34).add(SP_C.copy(sun.color).multiplyScalar(sun.intensity * .1)); mirror.lamps.visible = world.night > .25; mirror.lamps.material.color.setScalar(7); const was = ren.autoClear; ren.autoClear = true;
  const rt = mirror.gen.fromScene(mirror.s, 0, .1, 100); ren.autoClear = was; for (const m of [...FINISH.map(f => f[2]), matGlass, matCar]) m.envMap = rt.texture; if (mirror.rt) mirror.rt.dispose(); mirror.rt = rt;
}

// ---- lamps of the room you are in: the eight nearest, fading as others come closer ----
function roomLight() {
  const B = me.in, L = room.pend || [], col = room.lampC, a = SH.uLamp.value, q = L.map(p => [p, hyp(p[0] - me.x, p[2] - me.z)]).sort((x, y) => x[1] - y[1]), far = q[8] ? q[8][1] : 1e9, n = Math.min(8, q.length); for (let k = 0; k < n; k++) { const [p, d] = q[k]; a[k * 4] = p[0]; a[k * 4 + 1] = p[1]; a[k * 4 + 2] = p[2]; a[k * 4 + 3] = p[3] * clamp((far - d) / 2.5, 0, 1); }
  const day = 1 - world.night; setA(11, col.r, col.g, col.b, n); setA(12, B.x - B.W / 2 - .02, room.y - .3, B.z - B.D / 2 - .02, 0); setA(13, B.x + B.W / 2 + .02, room.top + .25, B.z + B.D / 2 + .02, room.y); const f = .14 + .01 * n; setA(14, AMB.side.r * .3 * day + col.r * f, AMB.side.g * .3 * day + col.g * f, AMB.side.b * .3 * day + col.b * f);
}
// ---- once a frame ----
const AMB = { up: new T.Color(), side: new T.Color(), down: new T.Color() }, SP_C = new T.Color(), ZEN = new T.Color(), HOR = new T.Color(), GLO = new T.Color(), LAMP = new T.Color('#ffb36a'), grade = { exposure: 1, bloom: .05, vignette: .28, gain: [1, 1, 1], sat: 1.06, tint: [0, 0, 0], rays: 0, sun: lightDir };
function updateSky(focus, eye, t, inside) {
  let k = 0; while (SKY[k + 1][0] <= world.hour) k++; const a = SKY[k], b = SKY[k + 1], f = (world.hour - a[0]) / (b[0] - a[0]), h = world.hour, mixed = i => lerp(a[i], b[i], f);
  ZEN.lerpColors(a[1], b[1], f); HOR.lerpColors(a[2], b[2], f); GLO.lerpColors(a[3], b[3], f); sun.color.lerpColors(a[4], b[4], f); sun.intensity = mixed(5); const day = h > 5.7 && h < 20, q = day ? (h - 5.7) / 14.3 : ((h + 4) % 24) / 9.7; world.night = clamp(h > 12 ? (h - 19) / 1.3 : (6.3 - h) / 1, 0, 1); const nt = world.night;
  { const want = world.force ?? shower(), d = clamp(t - (world.t ?? t), 0, .2); world.t = t; if (world.force !== null) { world.rain = want; world.wet = Math.max(world.wet, want); } else { world.rain += (want - world.rain) * Math.min(1, d * .5); world.wet = clamp(world.wet + (world.rain > .08 ? world.rain * .06 : -.012) * d, 0, 1); } } const rn = world.rain;
  if (rn > .002) { const g = (c, k, b) => { const l = (c.r * .2 + c.g * .7 + c.b * .1) * k; c.r = lerp(c.r, l * .94, b); c.g = lerp(c.g, l, b); c.b = lerp(c.b, l * 1.1, b); }; g(ZEN, 1.5, rn * .85); g(HOR, .62, rn * .8); g(GLO, .5, rn * .85); g(sun.color, 1, rn * .6); sun.intensity *= 1 - rn * .74; }
  sunDir.set(Math.cos(q * Math.PI) * .9, Math.sin(q * Math.PI) * .86 + .015, -.55).normalize(); lightDir.set(Math.cos(q * Math.PI) * .9, Math.max(Math.sin(q * Math.PI) * .86, .2), -.55).normalize(); const up = day ? 1 : 0;
  world.cover = .47 + .1 * Math.sin(t * .0071 + 1) + .07 * Math.sin(t * .0193 + h) - nt * .09; world.cover = lerp(world.cover, .86, rn); const sc = mixed(6), warm = (c, x) => { const l = c.r * .2 + c.g * .7 + c.b * .1; c.r = lerp(c.r, l, x); c.g = lerp(c.g, l, x); c.b = lerp(c.b, l, x); return c; };
  AMB.up.copy(ZEN).multiplyScalar(.8).add(SP_C.copy(HOR).multiplyScalar(.42)); warm(AMB.up, .32).multiplyScalar(3.1 * sc); AMB.side.copy(HOR).multiplyScalar(.52).add(SP_C.copy(ZEN).multiplyScalar(.34)); warm(AMB.side, .25).multiplyScalar(2.5 * sc);
  AMB.down.copy(sun.color).multiplyScalar(sun.intensity * Math.max(.1, lightDir.y) * .2).add(SP_C.copy(AMB.side).multiplyScalar(.3)); AMB.down.r *= 1.06; AMB.down.b *= .84; if (nt) { const n = nt * .042; AMB.up.r += n * .7; AMB.up.g += n * .95; AMB.up.b += n * 1.7; AMB.side.r += n * .8; AMB.side.g += n * .9; AMB.side.b += n * 1.4; AMB.down.r += n * .5; AMB.down.g += n * .5; AMB.down.b += n * .7; }
  const haze_ = lerp(.0008, .0012, nt) + rn * .0017 + Math.max(0, 1 - Math.abs(h - 7) / 2) * .0009; setA(0, sunDir.x, sunDir.y, sunDir.z, nt); setA(1, ZEN.r, ZEN.g, ZEN.b, t); setA(2, HOR.r, HOR.g, HOR.b, haze_); setA(3, GLO.r, GLO.g, GLO.b, .0125); setA(4, sun.color.r * sun.intensity, sun.color.g * sun.intensity, sun.color.b * sun.intensity, world.wet); setA(5, AMB.up.r, AMB.up.g, AMB.up.b, inside ? 1 : 0); setA(6, AMB.side.r, AMB.side.g, AMB.side.b, world.cover); if (inside) roomLight(); setA(7, AMB.down.r, AMB.down.g, AMB.down.b, nt); setA(8, LAMP.r * 5.2, LAMP.g * 5.2, LAMP.b * 5.2, .5 + .5 * Math.sin(t * .11)); setA(9, focus.x, 0, focus.z, 1); setA(15, rn, 0, 0, 0); rainM.visible = splashM.visible = rn > .03 && !inside; rainM.geometry.instanceCount = Math.round(rn * (gfx.q === LEVELS.low ? 700 : 1900)); splashM.geometry.instanceCount = Math.round(rn * (gfx.q === LEVELS.low ? 160 : 420)); setA(10, t * .0016, t * .0009, undefined ?? SH.uA.value[42], up ? Math.min(1, sun.intensity / 2) : .05);
  const u = P_SKY.uniforms; u.uTop.value.copy(AMB.up).multiplyScalar(.3183 * 1.15); u.uLit.value.copy(sun.color).multiplyScalar(sun.intensity * (up ? .36 : .2)); u.uDrift.value.set(t * .012, 0, t * .007); u.uCover.value = world.cover;
  SKYU.uSunC.value.copy(sun.color); SKYU.uSunV.value.copy(sunDir); SKYU.uMoon.value.copy(sunDir); SKYU.uK.value.set(up ? Math.min(1, sun.intensity) : 0, up ? 0 : Math.min(1, sun.intensity * 2.4), nt * nt, 0);
  LX.set(focus.x - eye.x, 0, focus.z - eye.z); const fl = LX.length() || 1, fx_ = LX.x / fl * 12, fz_ = LX.z / fl * 12; aimSun(sun, focus.x + fx_, focus.z + fz_, NEAR_R); if (hyp(farAt.x - focus.x, farAt.z - focus.z) > 24 || Math.abs(farAt.hour - h) > .06 || t - farAt.t > 6 || t < farAt.t) { aimSun(sunFar, focus.x, focus.z, FAR_R); farAt.x = focus.x; farAt.z = focus.z; farAt.hour = h; farAt.t = t; farAt.due = true; }
  sky.position.copy(eye); sea.position.x = eye.x; sea.position.z = eye.z; lampMat.color.set('#ffd9a0').multiplyScalar(nt > .25 ? 7 : .4); haloMat.uniforms.uOn.value = nt; lampHalo.visible = nt > .02; for (const h of SHOPHALO_ON) h.visible = nt > .02; for (const m of BLINK) m.uniforms.uOn.value = nt * (t * .62 % 1 < .5 ? 1 : .06); beam.visible = nt > .02; beam.rotation.y = t * .42;
  const ease = gfx.frame < 3 ? 1 : .05; grade.exposure += (mixed(7) * (1 + rn * .16) * (inside ? lerp(1.3, .82, nt) : 1) - grade.exposure) * ease; if (Math.abs(world.hour - (grade.h ?? -9)) > .3) grade.exposure = mixed(7) * (inside ? lerp(1.3, .82, nt) : 1); grade.h = world.hour; grade.bloom = lerp(.045, .1, nt); const gold = clamp(1 - Math.abs(h - 18.6) / 1.9, 0, 1); grade.gain[0] = lerp(1.01, .97, nt) + gold * .035; grade.gain[1] = 1; grade.gain[2] = lerp(.985, 1.03, nt) - gold * .03; grade.tint[0] = lerp(-.02, -.06, nt) + gold * .03; grade.tint[1] = lerp(0, .01, nt); grade.tint[2] = lerp(.05, .12, nt) + gold * .05; grade.sat = lerp(1.17, 1.08, nt); grade.rays = up * (.1 + .5 * clamp(1 - sunDir.y * 2.4, 0, 1)) * (inside ? .3 : 1); grade.sun = sunDir; return grade;
}
const lampHalo = haloSet(lamps.length + BLAMPS.length + 2); lampHalo.begin(); for (const [x, z, a, c] of lamps) lampHalo.put(x + a * 1.9, 5.85, z + c * 1.9, 1.5, .92, .46, 1.5); for (const [x, y, z] of BLAMPS) lampHalo.put(x, y, z, 1.5, .92, .46, 1.5); lampHalo.end();
scene.add(grass, gulls);
