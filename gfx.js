// Cindermouth graphics: the light and air shared by every material, noise textures, and the picture pipeline. Loads first.
const T = THREE;

// ---- quality. Auto picks a level from the graphics chip, then steps down if frames run long ----
const LEVELS = {
  low: { n: 'Low', fine: 170, reach: 850, msaa: 0, fxaa: 1, ao: 0, bloom: 4, rays: 0, ssr: 0, near: 1024, far: 1024, grass: 0, sky: 384, steps: 9, dpr: 1, leaf: .55 },
  medium: { n: 'Medium', fine: 230, reach: 1000, msaa: 0, fxaa: 1, ao: 7, bloom: 5, rays: 0, ssr: 0, near: 2048, far: 1024, grass: 5200, sky: 640, steps: 14, dpr: 1.25, leaf: .8 },
  high: { n: 'High', fine: 270, reach: 1150, msaa: 4, fxaa: 0, ao: 10, bloom: 6, rays: 1, ssr: 1, near: 2048, far: 2048, grass: 13000, sky: 896, steps: 20, dpr: 1.5, leaf: 1 },
  ultra: { n: 'Ultra', fine: 330, reach: 1300, msaa: 4, fxaa: 1, ao: 16, bloom: 6, rays: 1, ssr: 1, near: 4096, far: 2048, grass: 26000, sky: 1024, steps: 28, dpr: 2, leaf: 1 } };
const ORDER = ['low', 'medium', 'high', 'ultra'], GKEY = 'cindermouth-gfx';
const gfx = { want: 'auto', level: 'medium', q: LEVELS.medium, rt: null, shrink: 1, hdr: true, frame: 0, exposure: 1, speed: 0 };
try { const w = localStorage.getItem(GKEY); if (w === 'auto' || LEVELS[w]) gfx.want = w; } catch (e) { }

// ---- noise: R and G give 3D noise from one fetch, B is soft cloud noise, A is a cell pattern. All tile ----
const NOISE = (() => {
  const N = 256, W = new Float32Array(N * N), d = new Uint8Array(N * N * 4); let s = 90210; const r = () => (s = (s * 48271) % 2147483647) / 2147483647; for (let k = 0; k < W.length; k++) W[k] = r();
  const val = (x, y, c) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), at = (a, b) => W[((b % c + c) % c) * N + ((a % c + c) % c)], a = at(i, j), b = at(i + 1, j); return a + (b - a) * u + (at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u - a - (b - a) * u) * v; };
  const C = 14, px = [], py = []; for (let k = 0; k < C * C; k++) { px.push(r()); py.push(r()); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x, u = x / N, v = y / N; d[k * 4 + 1] = W[k] * 255; d[k * 4] = W[((y + 239) % N) * N + (x + 37) % N] * 255; let f = 0, a = .5; for (let o = 0, c = 4; o < 6; o++, c *= 2, a *= .5) f += a * val(u * c, v * c, c); d[k * 4 + 2] = Math.max(0, Math.min(255, (f - .5) * 1.5 * 255 + 127));
    const gx = u * C, gy = v * C, i = Math.floor(gx), j = Math.floor(gy); let m1 = 9, m2 = 9; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const a = ((i + p) % C + C) % C, b = ((j + q) % C + C) % C, e = i + p + px[b * C + a] - gx, h = j + q + py[b * C + a] - gy, t = Math.sqrt(e * e + h * h); if (t < m1) { m2 = m1; m1 = t; } else if (t < m2) m2 = t; } d[k * 4 + 3] = Math.min(255, (m2 - m1) * 255);
  }
  const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 1; t.needsUpdate = true; return t;
})();
// Water: many small waves added up. RG slope, B height, A foam lace
const WAVES = (() => {
  const N = 256, h = new Float32Array(N * N), d = new Uint8Array(N * N * 4); let s = 4711; const r = () => (s = (s * 48271) % 2147483647) / 2147483647;
  for (let w = 0; w < 46; w++) { const k = 1 + Math.floor(1 + 22 * r() ** 1.7), a = (r() - .5) * 2.5 + .35, kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k), l = Math.hypot(kx, ky) || 1, A = .9 / l ** 1.05, p = r() * 6.283; if (!kx && !ky) continue; const sx = new Float32Array(N), sy = new Float32Array(N), cx = new Float32Array(N), cy = new Float32Array(N); for (let i = 0; i < N; i++) { const q = i / N * 6.2831853; sx[i] = Math.sin(q * kx + p); cx[i] = Math.cos(q * kx + p); sy[i] = Math.sin(q * ky); cy[i] = Math.cos(q * ky); } for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = sx[x] * cy[y] + cx[x] * sy[y]; h[y * N + x] += A * (1 - Math.abs(v)) * 1.3 + A * v * .35; } }
  let lo = 1e9, hi = -1e9; for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); } const n = NOISE.image.data;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = y * N + x, at = (a, b) => h[((y + b + N) % N) * N + (x + a + N) % N]; d[k * 4] = Math.max(0, Math.min(255, 127.5 + (at(1, 0) - at(-1, 0)) * 360)); d[k * 4 + 1] = Math.max(0, Math.min(255, 127.5 + (at(0, 1) - at(0, -1)) * 360)); d[k * 4 + 2] = (h[k] - lo) / (hi - lo) * 255; d[k * 4 + 3] = 255 - n[k * 4 + 3]; }
  const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 1; t.needsUpdate = true; return t;
})();
const blank = (r, g, b, a) => { const t = new T.DataTexture(new Uint8Array([r, g, b, a]), 1, 1, T.RGBAFormat); t.needsUpdate = true; return t; };

// ---- values every shader can read. uA is filled in by updateSky ----
// 0 sun direction, night   1 overhead colour, clock   2 horizon colour, haze   3 glow near the sun, haze height   4 sunlight, wetness   5 light from above, indoors
// 6 light from the side, cloud cover   7 light from below, lamps   8 lamp colour, wind   9 player x y z, grass push   10 cloud drift x z, sky blend, sun height   11 room lamps: colour, count   12 room low corner   13 room high corner, floor   14 light bounced round the room
const SH = { uA: { value: new Float32Array(64) }, uLamp: { value: new Float32Array(32) }, uNoise: { value: NOISE }, uCity: { value: blank(0, 255, 0, 255) }, uTown: { value: blank(200, 190, 170, 0) }, uSky0: { value: null }, uSky1: { value: null }, tPrev: { value: null }, tPrevS: { value: null }, tPrevD: { value: null }, uPVP: { value: new T.Matrix4() }, uPC: { value: new T.Vector4(.3, 2600, 0, 0) } };
const share = s => { for (const k in SH) s.uniforms[k] = SH[k]; s.fragmentShader = '#define GQ ' + ORDER.indexOf(gfx.level) + '\n' + s.fragmentShader; }; T.Material.prototype.customProgramCacheKey = function () { return this.onBeforeCompile.toString() + gfx.level; }; T.Material.prototype.onBeforeCompile = function (s) { share(s); };
const setA = (i, x, y, z, w) => { const a = SH.uA.value; a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = z; if (w !== undefined) a[i * 4 + 3] = w; };
const ATMOS = `
#ifndef ATMOS
#define ATMOS
uniform vec4 uA[16];uniform vec4 uLamp[8];uniform sampler2D uNoise,uCity,uTown,uSky0,uSky1;
float inRoom(vec3 p){vec3 a=step(uA[12].xyz,p)*step(p,uA[13].xyz);return uA[5].w>.5?a.x*a.y*a.z:0.;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec2 octUv(vec3 d){d/=abs(d.x)+abs(d.y)+abs(d.z);return vec2(d.x+d.z,d.x-d.z)*.5+.5;}
vec3 skyBase(vec3 d){ // clear air, no clouds: used for distance haze and soft reflections
  float y=clamp(d.y,0.,1.),k=1.-y,low=k*k*k*k,s=max(dot(d,uA[0].xyz),0.);
  vec3 c=mix(uA[1].rgb,uA[2].rgb,low*.78+.22*exp(-y*16.));
  float side=.5+.5*dot(normalize(d.xz+1e-4),normalize(uA[0].xz+1e-4));
  c=mix(c,uA[3].rgb,side*side*side*low*low*.8);
  return c+uA[3].rgb*(pow(s,9.)*.2+pow(s,70.)*.45)*uA[10].w;
}
vec3 skyFull(vec3 d,float lod){vec2 u=octUv(vec3(d.x,max(d.y,.004),d.z));return mix(textureLod(uSky0,u,lod).rgb,textureLod(uSky1,u,lod).rgb,uA[10].z);}
vec3 haze(vec3 c,vec3 v){ // v runs from the eye to the surface
  float d=length(v);vec3 r=v/max(d,1e-3);float b=uA[3].w,e=r.y*b*d;
  float t=uA[2].w*exp(-max(cameraPosition.y,0.)*b)*d*(abs(e)<1e-3?1.:(1.-exp(-e))/e);
  return mix(c,skyBase(normalize(vec3(r.x,max(r.y,0.)+.012,r.z))),1.-exp(-t));
}
vec4 cityAt(vec2 p){return textureLod(uCity,(p+640.)/1280.,0.);}
vec3 skyAmb(vec3 n){
  vec3 c=mix(mix(uA[6].rgb,uA[5].rgb,clamp(n.y,0.,1.)),uA[7].rgb,clamp(-n.y,0.,1.));
  return c+uA[3].rgb*.22*uA[10].w*max(dot(n.xz,uA[0].xz),0.);
}
float cloudShade(vec3 p){ // soft cloud shadows drifting over the city
  vec2 q=(p.xz+uA[0].xz/max(uA[0].y,.2)*(260.-p.y))*.00052+uA[10].xy*.35;
  return 1.-smoothstep(.62-uA[6].w*.3,.86-uA[6].w*.2,textureLod(uNoise,q,2.).b)*.62*uA[10].w;
}
#endif
`;
const CH = T.ShaderChunk; // lamps that are off cost nothing
CH.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogV;\n#endif';
CH.fog_vertex = '#ifdef USE_FOG\nvFogV=mvPosition.xyz;\n#endif';
CH.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor;varying vec3 vFogV;\n#ifdef FOG_EXP2\nuniform float fogDensity;\n#else\nuniform float fogNear,fogFar;\n#endif\n#endif\n' + ATMOS;
CH.fog_fragment = `#ifdef USE_FOG
#ifdef HAZE_FADE
{float fd=length(vFogV);gl_FragColor.a*=exp(-fd*uA[2].w*.8);}
#else
gl_FragColor.rgb=haze(gl_FragColor.rgb,vFogV*mat3(viewMatrix));
#endif
#endif`;
// The sun has two shadow maps: a sharp one around the player and a wide one for the rest of the street.
CH.shadowmap_pars_fragment = CH.shadowmap_pars_fragment.replace('unpackRGBAToDepth( texture2D( depths, uv ) )', 'unpackRGBAToDepth( textureLod( depths, uv, 0. ) )') + `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
#if GQ==0
float quickShade(sampler2D m,vec2 z,float b,vec4 c){if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 1.;vec2 p=c.xy*z-.5,f=fract(p),o=(p-f+.5)/z,e=1./z;float d=c.z+b;vec4 s=vec4(texture2DCompare(m,o,d),texture2DCompare(m,o+vec2(e.x,0.),d),texture2DCompare(m,o+vec2(0.,e.y),d),texture2DCompare(m,o+e,d));return mix(mix(s.x,s.y,f.x),mix(s.z,s.w,f.x),f.y);}
#define SUNTAP(m,l,c) quickShade(m,l.shadowMapSize,l.shadowBias,c)
#else
#define SUNTAP(m,l,c) getShadow(m,l.shadowMapSize,l.shadowBias,1.,c)
#endif
float sunShade(){
  vec2 e=abs(vDirectionalShadowCoord[0].xy-.5)*2.;float k=smoothstep(.84,.97,max(e.x,e.y)),s=1.;
  if(k<1.)s=SUNTAP(directionalShadowMap[0],directionalLightShadows[0],vDirectionalShadowCoord[0]);
  if(k>0.)s=mix(s,SUNTAP(directionalShadowMap[1],directionalLightShadows[1],vDirectionalShadowCoord[1]),k);
  return s;
}
#endif`;
CH.lights_fragment_begin = CH.lights_fragment_begin.replace('pointLight = pointLights[ i ];', 'pointLight = pointLights[ i ];\nif(pointLight.color.r>0.){').replace('getPointLightInfo( pointLight, geometryPosition, directLight );', 'getPointLightInfo( pointLight, geometryPosition, directLight );').replace('spotLight = spotLights[ i ];', 'spotLight = spotLights[ i ];\nif(spotLight.color.r>0.){').replace(/RE_Direct\( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight \);/, '$&\n}').replace(/(#undef SPOT_LIGHT_MAP_INDEX[\s\S]*?RE_Direct\( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight \);)/, '$1\n}');
{ // one sun, sky-coloured ambient light, and the glow of street lamps read from a map of the city
  let s = CH.lights_fragment_begin; const cut = (a, b, to) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('light chunk changed'); s = s.slice(0, i) + to + s.slice(j); };
  cut('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', '#if ( NUM_RECT_AREA_LIGHTS > 0 )', `
vec3 wPos=cameraPosition-vViewPosition*mat3(viewMatrix),wNor=geometryNormal*mat3(viewMatrix);vec4 town=cityAt(wPos.xz);float sunK=1.;
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
{
  DirectionalLight sunL=directionalLights[0];getDirectionalLightInfo(sunL,directLight);
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
  if(receiveShadow)sunK=sunShade();
  #endif
  directLight.color*=sunK*cloudShade(wPos);
  RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
}
#endif
`);
  cut('vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );', '#endif\n#if defined( RE_IndirectSpecular )', `
float inR=inRoom(wPos);vec3 irradiance=ambientLightColor+(inR>.5?uA[14].rgb*(1.+.22*wNor.y*-1.):skyAmb(wNor));float occ=1.;
#ifdef CITY
  if(inR<.5)occ=wNor.y>.5?mix(town.g,1.,smoothstep(1.,9.,wPos.y)):mix(.62,1.,smoothstep(0.,5.5,wPos.y));irradiance*=occ;
#endif
float lampG=town.r*uA[7].w;lampG*=(1.-smoothstep(3.5,7.5,wPos.y))*clamp(.52+.55*wNor.y,.08,1.);irradiance+=uA[8].rgb*lampG*(1.-inR);
#if defined( RE_Direct )
if(inR>.5)for(int i=0;i<8;i++){if(float(i)>=uA[11].w)break;vec3 ld=uLamp[i].xyz-wPos;float r2=dot(ld,ld);ld/=sqrt(r2);directLight.direction=(viewMatrix*vec4(ld,0.)).xyz;directLight.color=uA[11].rgb*uLamp[i].w*(smoothstep(-.5,.45,ld.y)*.9+.1)/(.7+r2);directLight.visible=true;RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}
#endif
`);
  CH.lights_fragment_begin = s;
}
CH.lights_fragment_maps = CH.lights_fragment_maps.replace('#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )', `
#if defined( RE_IndirectSpecular ) && !defined( USE_ENVMAP )
{vec3 rw=reflect(-geometryViewDir,geometryNormal)*mat3(viewMatrix);float rq=material.roughness;rw=normalize(mix(rw,wNor,rq*rq*.6));

#if defined( CITY ) && defined( GROUNDREF )
if(sWet>.03&&wNor.y>.55&&inR<.5){vec3 rg=reflect(-geometryViewDir,normalize(mix(nonPerturbedNormal,geometryNormal,.45)))*mat3(viewMatrix);rg.y=abs(rg.y)+.01;vec3 m=skyFull(normalize(rg),1.+rq*6.);vec4 near_=vec4(0.);
#if GQ>1
near_=lastFrame(wPos,rg,smoothstep(.06,.34,rq));
#endif
#if GQ>0
if(near_.a<.95){vec4 h=townRay(wPos,rg,1.5,1.5);m=mix(m,h.rgb,h.a)+h.rgb*(1.-h.a);}
#endif
m=mix(m,near_.rgb,near_.a);radiance+=m*(1.35-rq*.7);}else
#endif
radiance+=inR>.5?uA[14].rgb*.36:(rw.y>0.?mix(skyBase(rw),skyAmb(rw)*.3183,rq):skyAmb(rw)*.3183)*mix(.5,1.,sunK)*occ;}
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )`);

// ---- full-screen passes ----
const FS = { cam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene: new T.Scene(), mesh: null };
{ const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); FS.mesh = new T.Mesh(g, null); FS.mesh.frustumCulled = false; FS.scene.add(FS.mesh); }
const passMat = (frag, uniforms = {}, defines = {}) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, defines, uniforms, vertexShader: 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: frag });
function runPass(R, mat, target) { FS.mesh.material = mat; R.setRenderTarget(target || null); R.render(FS.scene, FS.cam); }
const makeRT = (w, h, o = {}) => new T.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: gfx.hdr ? T.HalfFloatType : T.UnsignedByteType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, ...o });

const DEPTH = `uniform sampler2D tD;uniform vec4 uC; // near, far, half-view tangents
float linZ(vec2 u){float d=textureLod(tD,u,0.).r;return uC.x*uC.y/(uC.y-d*(uC.y-uC.x));}vec3 vPos(vec2 u){float z=linZ(u);return vec3((u*2.-1.)*uC.zw*z,-z);}`;
const P_AO = passMat(`varying vec2 vUv;uniform vec2 uS;uniform float uR;${DEPTH}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){vec3 p=vPos(vUv);float z=-p.z;if(z>260.){gl_FragColor=vec4(1.,1.,0.,1.);return;}
vec2 e=1./uS;vec3 r=vPos(vUv+vec2(e.x,0.))-p,l=p-vPos(vUv-vec2(e.x,0.)),u=vPos(vUv+vec2(0.,e.y))-p,d=p-vPos(vUv-vec2(0.,e.y));
vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));
float R=uR*(1.+z*.035),px=clamp(R/(z*uC.w)*uS.y*.5,3.,uS.y*.16),a0=ign(gl_FragCoord.xy)*6.2832,sum=0.;
for(int i=0;i<TAPS;i++){float k=(float(i)+.5)/float(TAPS),a=a0+k*6.2832*3.;vec3 v=vPos(vUv+vec2(cos(a),sin(a))*k*px*e)-p;float vv=dot(v,v),f=max(1.-vv/(R*R),0.);sum+=f*f*max(dot(v,n)-.012-z*.0012,0.)/(vv+.02*R)*sqrt(R);}
float ao=clamp(1.-sum*2.3/float(TAPS),0.,1.);ao=mix(ao,1.,smoothstep(150.,260.,z));float q=clamp(z/260.,0.,1.)*255.;gl_FragColor=vec4(ao,floor(q)/255.,fract(q),1.);}`, { tD: { value: null }, uC: { value: new T.Vector4() }, uS: { value: new T.Vector2() }, uR: { value: .85 } }, { TAPS: 8 });
const P_BLUR = passMat(`varying vec2 vUv;uniform sampler2D tA;uniform vec2 uD;float dz(vec4 c){return (c.g*255.+c.b)/255.;}
void main(){vec4 c=textureLod(tA,vUv,0.);float z=dz(c),s=c.r,w=1.;for(int i=1;i<=4;i++){for(int q=-1;q<=1;q+=2){vec4 t=textureLod(tA,vUv+uD*float(i*q),0.);float k=exp(-float(i*i)*.11)*max(0.,1.-abs(dz(t)-z)*(90./(.03+z)*.3));s+=t.r*k;w+=k;}}gl_FragColor=vec4(s/w,c.gba);}`, { tA: { value: null }, uD: { value: new T.Vector2() } });
const P_DOWN = passMat(`varying vec2 vUv;uniform sampler2D tA;uniform vec2 uE;uniform float uFirst;
vec3 g(vec2 o){vec3 c=min(textureLod(tA,vUv+o*uE,0.).rgb,vec3(40.));return c;}float w(vec3 c){return uFirst>0.?1./(1.+max(c.r,max(c.g,c.b))):1.;}
void main(){vec3 a=g(vec2(-1.,-1.)),b=g(vec2(1.,-1.)),c=g(vec2(-1.,1.)),d=g(vec2(1.,1.)),e=g(vec2(0.));float A=w(a),B=w(b),C=w(c),D=w(d),E=w(e)*2.;
gl_FragColor=vec4((a*A+b*B+c*C+d*D+e*E)/(A+B+C+D+E),1.);}`, { tA: { value: null }, uE: { value: new T.Vector2() }, uFirst: { value: 0 } });
const P_UP = passMat(`varying vec2 vUv;uniform sampler2D tA,tB;uniform vec2 uE;uniform float uK;
void main(){vec3 s=textureLod(tB,vUv,0.).rgb*4.;s+=(textureLod(tB,vUv+vec2(uE.x,0.),0.).rgb+textureLod(tB,vUv-vec2(uE.x,0.),0.).rgb+textureLod(tB,vUv+vec2(0.,uE.y),0.).rgb+textureLod(tB,vUv-vec2(0.,uE.y),0.).rgb)*2.;
s+=textureLod(tB,vUv+uE,0.).rgb+textureLod(tB,vUv-uE,0.).rgb+textureLod(tB,vUv+vec2(uE.x,-uE.y),0.).rgb+textureLod(tB,vUv+vec2(-uE.x,uE.y),0.).rgb;gl_FragColor=vec4(mix(textureLod(tA,vUv,0.).rgb,s/16.,uK),1.);}`, { tA: { value: null }, tB: { value: null }, uE: { value: new T.Vector2() }, uK: { value: .6 } });
// light shafts: bright sky near the sun, smeared away from it
const P_RAY0 = passMat(`varying vec2 vUv;uniform sampler2D tA;uniform vec2 uSun;uniform float uAsp;${DEPTH}
void main(){float z=linZ(vUv);vec2 d=vUv-uSun;d.x*=uAsp;vec3 c=min(textureLod(tA,vUv,0.).rgb,vec3(6.));gl_FragColor=vec4(z>900.?c*smoothstep(.75,0.,length(d)):vec3(0.),1.);}`, { tA: { value: null }, tD: { value: null }, uC: { value: new T.Vector4() }, uSun: { value: new T.Vector2() }, uAsp: { value: 1 } });
const P_RAY1 = passMat(`varying vec2 vUv;uniform sampler2D tA;uniform vec2 uSun;uniform float uL;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){vec2 d=(uSun-vUv)*uL/8.;vec3 s=vec3(0.);float j=ign(gl_FragCoord.xy);for(int i=0;i<8;i++)s+=textureLod(tA,vUv+d*(float(i)+j),0.).rgb*(1.-float(i)*.08);gl_FragColor=vec4(s/5.8,1.);}`, { tA: { value: null }, uSun: { value: new T.Vector2() }, uL: { value: .5 } });
const P_MIX = passMat(`varying vec2 vUv;uniform sampler2D tA,tO,tB,tR,tD;uniform vec4 uC;uniform vec4 uE,uG,uV;uniform vec3 uRay,uTint;uniform vec2 uS;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 film(vec3 x){const float P=1.,a=1.02,m=.21,l=.38,c=1.28,b=0.;float l0=(P-m)*l/a,S0=m+l0,S1=m+a*l0,C2=a*P/(P-S1);vec3 w0=1.-smoothstep(0.,m,x),w2=step(m+l0,x),w1=1.-w0-w2;return (m*pow(x/m,vec3(c))+b)*w0+(m+a*(x-m))*w1+(P-(P-S1)*exp(-C2*(x-S0)/P))*w2;}
void main(){vec2 q=vUv-.5;vec3 c;
#ifdef SPEED
if(uV.w>.001){vec2 d=q*dot(q,q)*uV.w;float j=ign(gl_FragCoord.xy);c=vec3(0.);for(int i=0;i<6;i++)c+=textureLod(tA,vUv-d*(float(i)+j)/6.,0.).rgb;c/=6.;}else
#endif
c=textureLod(tA,vUv,0.).rgb;
#ifdef AO
{vec2 z=vec2(textureSize(tO,0)),p=vUv*z-.5,f=fract(p),b=(floor(p)+.5)/z,e=1./z;float d=textureLod(tD,vUv,0.).r,Z=uC.x*uC.y/(uC.y-d*(uC.y-uC.x))/260.,sw=0.,ao=0.;for(int k=0;k<4;k++){vec2 o=vec2(k&1,k>>1);vec4 t=textureLod(tO,b+o*e,0.);float w=(o.x>0.?f.x:1.-f.x)*(o.y>0.?f.y:1.-f.y)/(1e-4+abs((t.g*255.+t.b)/255.-Z)/(Z+.002));ao+=t.r*w;sw+=w;}ao/=sw;float L=dot(c,vec3(.3,.6,.1))*uE.x;ao=mix(ao,1.,smoothstep(.55,2.2,L)*.6);c*=mix(vec3(ao),vec3(1.)-(1.-ao)*(1.-clamp(c*uE.x,0.,.6)),.6);}
#endif
c=mix(c,textureLod(tB,vUv,0.).rgb,uE.y);
#ifdef RAYS
c+=textureLod(tR,vUv,0.).rgb*uRay;
#endif
c*=uE.x;c*=1.-uE.z*smoothstep(.12,.95,dot(q,q)*2.);
float p=max(c.r,max(c.g,c.b));vec3 k=film(c),h=c/max(p,1e-4)*film(vec3(p));h=mix(h,vec3(film(vec3(p)).r),smoothstep(1.2,6.,p)*.7);c=mix(k,h,.45);
float L=dot(c,vec3(.2627,.678,.0593));c=mix(vec3(L),c,uG.w);c=mix(c*(1.+uTint*(1.-L)),c*uG.rgb,smoothstep(0.,.8,L));
c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c+=(ign(gl_FragCoord.xy+uE.w)-.5)/255.;gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}`,
  { tA: { value: null }, tO: { value: null }, tB: { value: null }, tR: { value: null }, tD: { value: null }, uC: { value: new T.Vector4() }, uE: { value: new T.Vector4(1, .06, .28, 0) }, uG: { value: new T.Vector4(1, 1, 1, 1.06) }, uV: { value: new T.Vector4() }, uRay: { value: new T.Vector3() }, uTint: { value: new T.Vector3() }, uS: { value: new T.Vector2() } });
const P_END = passMat(`varying vec2 vUv;uniform sampler2D tA;uniform vec2 uE;uniform float uK;
void main(){vec4 m=textureLod(tA,vUv,0.);
#ifdef FXAA
float M=m.a,N=textureLod(tA,vUv+vec2(0.,uE.y),0.).a,S=textureLod(tA,vUv-vec2(0.,uE.y),0.).a,E=textureLod(tA,vUv+vec2(uE.x,0.),0.).a,W=textureLod(tA,vUv-vec2(uE.x,0.),0.).a,hi=max(M,max(max(N,S),max(E,W))),lo=min(M,min(min(N,S),min(E,W))),rg=hi-lo;
if(rg>max(.045,hi*.11)){
float NW=textureLod(tA,vUv+vec2(-uE.x,uE.y),0.).a,NE=textureLod(tA,vUv+uE,0.).a,SW=textureLod(tA,vUv-uE,0.).a,SE=textureLod(tA,vUv+vec2(uE.x,-uE.y),0.).a;
float eh=abs(NW+SW-2.*W)+abs(N+S-2.*M)*2.+abs(NE+SE-2.*E),ev=abs(NW+NE-2.*N)+abs(W+E-2.*M)*2.+abs(SW+SE-2.*S);bool hz=eh<=ev;hz=!hz?false:true;
float a=hz?S:W,b=hz?N:E,ga=abs(a-M),gb=abs(b-M),st=hz?uE.y:uE.x;if(ga>=gb)st=-st;float av=.5*((ga>=gb?a:b)+M),gr=max(ga,gb)*.25;
vec2 p=vUv,o=hz?vec2(uE.x,0.):vec2(0.,uE.y);if(hz)p.y+=st*.5;else p.x+=st*.5;vec2 A=p-o,B=p+o;float la=0.,lb=0.;bool da=false,db=false;
for(int i=0;i<9;i++){float s=i<4?1.:2.;if(!da){la=textureLod(tA,A,0.).a-av;da=abs(la)>=gr;if(!da)A-=o*s;}if(!db){lb=textureLod(tA,B,0.).a-av;db=abs(lb)>=gr;if(!db)B+=o*s;}if(da&&db)break;}
float l1=hz?vUv.x-A.x:vUv.y-A.y,l2=hz?B.x-vUv.x:B.y-vUv.y;bool dn=l1<l2;float df=min(l1,l2),sp=l1+l2;float off=((dn?la:lb)<0.)!=(M-av<0.)?.5-df/sp:0.;
float sb=clamp(abs((2.*(N+S+E+W)+NW+NE+SW+SE)/12.-M)/rg,0.,1.);sb=(-2.*sb+3.)*sb*sb;off=max(off,sb*sb*.6);vec2 f=vUv;if(hz)f.y+=off*st;else f.x+=off*st;m=textureLod(tA,f,0.);}
#endif
if(uK>0.){vec3 n=textureLod(tA,vUv+vec2(0.,uE.y),0.).rgb,s=textureLod(tA,vUv-vec2(0.,uE.y),0.).rgb,e=textureLod(tA,vUv+vec2(uE.x,0.),0.).rgb,w=textureLod(tA,vUv-vec2(uE.x,0.),0.).rgb;vec3 lo=min(m.rgb,min(min(n,s),min(e,w))),hi=max(m.rgb,max(max(n,s),max(e,w)));m.rgb=clamp(m.rgb+(m.rgb*4.-n-s-e-w)*uK,lo,hi);}
gl_FragColor=vec4(m.rgb,1.);}`, { tA: { value: null }, uE: { value: new T.Vector2() }, uK: { value: .08 } });

// ---- keeping pace: Auto walks this ladder, down when frames run long, up only while a menu or the title is showing ----
const LADDER = [['low', .6], ['low', .74], ['low', .88], ['low', 1], ['medium', .86], ['medium', 1], ['high', .86], ['high', 1]], pace = { i: 5, n: 0, t: 0, skip: 60, top: 7, fine: 0 };
function gfxPace(dt, idle) { // returns true when the picture needs resizing
  if (gfx.want !== 'auto' || dt > .2 || pace.skip-- > 0) return false; pace.t += dt; if (++pace.n < 64) return false; const a = pace.t / pace.n; pace.n = pace.t = 0;
  if (a > .0238 && pace.i > 0) { pace.top = Math.min(pace.top, pace.i - 1); return gfxStep(pace.i - (a > .04 && pace.i > 3 ? 2 : 1)); } pace.fine = a < .0176 ? pace.fine + 1 : 0; if (idle && pace.fine > 2 && pace.i < pace.top) return gfxStep(pace.i + 1); return false;
}
function gfxStep(i) { pace.i = Math.max(0, Math.min(LADDER.length - 1, i)); pace.skip = 45; pace.fine = 0; const [k, s] = LADDER[pace.i]; gfx.shrink = s; if (k !== gfx.level) gfxLevel(k); try { localStorage.setItem(GKEY + '-auto', pace.i); } catch (e) { } return true; }

// ---- the pipeline ----
function gfxGuess(R) { // a first guess from the name of the graphics chip
  let n = ''; try { const g = R.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); } catch (e) { } gfx.chip = n;
  if (/swiftshader|llvmpipe|software|basic render/i.test(n)) return 'low'; if (matchMedia('(pointer:coarse)').matches || /mali|adreno|powervr|videocore/i.test(n)) return /apple/i.test(n) ? 'medium' : 'low';
  if (/rtx|radeon rx|radeon pro|geforce gtx 1[0-9]|geforce gtx 9[6-9]|quadro|arc\(tm\) a|apple m[1-9]/i.test(n)) return 'high'; if (/hd graphics [2-5]\d{3}|hd graphics(?! )|gma/i.test(n)) return 'low'; return 'medium';
}
function gfxInit(R) { const x = R.getContext(); gfx.hdr = !!(x.getExtension('EXT_color_buffer_float') || x.getExtension('EXT_color_buffer_half_float')); pace.i = { low: 3, medium: 5, high: 7 }[gfxGuess(R)]; try { const s = localStorage.getItem(GKEY + '-auto'); if (s !== null && LADDER[+s]) pace.i = +s; } catch (e) { } gfx.R = R; R.info.autoReset = false; R.toneMapping = T.NoToneMapping; if (gfx.want === 'auto') { gfx.level = ''; gfxStep(pace.i); } else gfxLevel(gfx.want); }
const gfxHooks = []; // files that own quality-dependent things add a function here
function gfxLevel(k) { gfx.level = k; gfx.q = LEVELS[k]; const an = ORDER.indexOf(k) > 1 ? 4 : 1; for (const t of [NOISE, WAVES]) if (t.anisotropy !== an) { t.anisotropy = an; t.needsUpdate = true; } for (const f of gfxHooks) f(gfx.q, k); if (gfx.scene) gfx.scene.traverse(o => { for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) m.needsUpdate = true; }); if (gfx.w) gfxSize(gfx.w, gfx.h); }
function gfxWant(k) { gfx.want = k; gfx.shrink = 1; pace.top = 7; pace.n = pace.t = 0; try { localStorage.setItem(GKEY, k); } catch (e) { } if (k === 'auto') gfxStep(pace.i); else gfxLevel(k); }
function gfxSize(w, h) { // w, h: size of the 3D picture in real pixels; the page canvas may be larger
  gfx.w = w; gfx.h = h; const q = gfx.q; for (const r of gfx.all || []) { if (r.depthTexture) r.depthTexture.dispose(); r.dispose(); } const all = gfx.all = [], mk = (a, b, o) => { const r = makeRT(a, b, o); all.push(r); return r; };
  const depth = new T.DepthTexture(w, h, T.UnsignedIntType); depth.minFilter = depth.magFilter = T.NearestFilter; gfx.rt = mk(w, h, { depthBuffer: true, samples: q.msaa, depthTexture: depth }); if (q.msaa) gfx.R.properties.get(gfx.rt).__useRenderToTexture = false;
  const hw = w >> 1, hh = h >> 1; gfx.ao = q.ao ? [0, 1].map(() => mk(hw, hh, { type: T.UnsignedByteType })) : null; gfx.down = []; gfx.up = []; for (let k = 0, a = hw, b = hh; k < q.bloom && a > 3 && b > 3; k++, a >>= 1, b >>= 1) { gfx.down.push(mk(a, b)); if (k < q.bloom - 1) gfx.up.push(mk(a, b)); } gfx.up.length = Math.max(0, gfx.down.length - 1);
  const own = q.msaa > 0; SH.tPrev.value = own ? gfx.rt.texture : null; SH.tPrevD.value = own ? depth : null; SH.tPrevS.value = own && gfx.down[2] ? gfx.down[2].texture : null; // last frame, for wet streets
  gfx.ray = q.rays ? [0, 1].map(() => mk(w >> 2, h >> 2)) : null; gfx.ldr = mk(w, h, { type: T.UnsignedByteType });
  const def = (m, d) => { for (const k of ['AO', 'RAYS', 'FXAA', 'SPEED', 'TAPS']) if (k in m.defines && !(k in d)) delete m.defines[k]; Object.assign(m.defines, d); m.needsUpdate = true; }; def(P_AO, { TAPS: q.ao || 4 }); def(P_MIX, { ...(q.ao ? { AO: '' } : {}), ...(q.rays ? { RAYS: '' } : {}), SPEED: '' }); def(P_END, q.fxaa ? { FXAA: '' } : {});
}
function gfxGrab() { // the water asks for what has been drawn so far, to reflect it and to see through to the sand
  const R = gfx.R, rt = gfx.rt, g = R.getContext(); if (!gfx.q.msaa || R.getRenderTarget() !== rt) return; const p = R.properties.get(rt); if (!p.__webglMultisampledFramebuffer) return;
  g.bindFramebuffer(g.READ_FRAMEBUFFER, p.__webglMultisampledFramebuffer); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, p.__webglFramebuffer); g.blitFramebuffer(0, 0, rt.width, rt.height, 0, 0, rt.width, rt.height, g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT, g.NEAREST); g.bindFramebuffer(g.FRAMEBUFFER, p.__webglMultisampledFramebuffer);
}
const sunSpot = new T.Vector3(); // reflections on wet ground come from the frame before, looked up where things were then
const LASTFRAME = `
#if GQ>1
uniform sampler2D tPrev,tPrevS,tPrevD;uniform mat4 uPVP;uniform vec4 uPC;
vec4 lastFrame(vec3 p,vec3 r,float q){vec4 A=uPVP*vec4(p,1.),B=uPVP*vec4(r,0.);float t=.22,o=0.;for(int i=0;i<18;i++){vec4 c=A+B*t;if(c.w<=.1)break;vec2 u=c.xy/c.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float d=textureLod(tPrevD,u,0.).r,z=uPC.x*uPC.y/(uPC.y-d*(uPC.y-uPC.x)),e=c.w-z;
if(e>0.&&e<.4+t*.3&&z<900.){float a=o,b=t;for(int k=0;k<4;k++){float m=(a+b)*.5;vec4 g=A+B*m;vec2 x=g.xy/g.w*.5+.5;float D=textureLod(tPrevD,x,0.).r,Z=uPC.x*uPC.y/(uPC.y-D*(uPC.y-uPC.x));if(g.w-Z>0.){b=m;u=x;}else a=m;}vec2 f=smoothstep(vec2(0.),vec2(.1),u)*smoothstep(vec2(1.),vec2(.86),u);return vec4(min(mix(textureLod(tPrev,u,0.).rgb,textureLod(tPrevS,u,0.).rgb,q),vec3(9.)),f.x*f.y*smoothstep(90.,40.,t));}o=t;t*=1.4;}return vec4(0.);}
#endif
`;
function gfxRender(R, scene, cam, o) { gfx.scene = scene; // o: exposure, grade, sun direction and so on, from updateSky
  const q = gfx.q, rt = gfx.rt; gfx.frame++; R.info.reset(); R.autoClear = true; R.setRenderTarget(rt); R.render(scene, cam); R.autoClear = false; gfx.calls = R.info.render.calls; gfx.tris = R.info.render.triangles;
  const tan = Math.tan(cam.fov * Math.PI / 360), C = [cam.near, cam.far, tan * cam.aspect, tan];
  if (gfx.ao) { const u = P_AO.uniforms, [a, b] = gfx.ao; u.tD.value = rt.depthTexture; u.uC.value.set(...C); u.uS.value.set(a.width, a.height); runPass(R, P_AO, a); const v = P_BLUR.uniforms; v.tA.value = a.texture; v.uD.value.set(1 / a.width, 0); runPass(R, P_BLUR, b); v.tA.value = b.texture; v.uD.value.set(0, 1 / a.height); runPass(R, P_BLUR, a); P_MIX.uniforms.tO.value = a.texture; P_MIX.uniforms.tD.value = rt.depthTexture; P_MIX.uniforms.uC.value.set(...C); }
  let src = rt; gfx.down.forEach((d, k) => { const u = P_DOWN.uniforms; u.tA.value = src.texture; u.uE.value.set(1 / src.width, 1 / src.height); u.uFirst.value = k ? 0 : 1; runPass(R, P_DOWN, d); src = d; });
  let last = gfx.down[gfx.down.length - 1]; for (let k = gfx.up.length - 1; k >= 0; k--) { const u = P_UP.uniforms; u.tA.value = gfx.down[k].texture; u.tB.value = last.texture; u.uE.value.set(1 / last.width, 1 / last.height); runPass(R, P_UP, gfx.up[k]); last = gfx.up[k]; }
  const M = P_MIX.uniforms; M.uRay.value.set(0, 0, 0);
  if (gfx.ray && o.rays > .01) { sunSpot.copy(cam.position).addScaledVector(o.sun, 500).project(cam); const x = sunSpot.x * .5 + .5, y = sunSpot.y * .5 + .5, off = Math.max(Math.abs(sunSpot.x), Math.abs(sunSpot.y)); if (sunSpot.z < 1 && off < 1.5) { const [a, b] = gfx.ray, u = P_RAY0.uniforms, v = P_RAY1.uniforms; u.tA.value = gfx.down[0].texture; u.tD.value = rt.depthTexture; u.uC.value.set(...C); u.uSun.value.set(x, y); u.uAsp.value = cam.aspect; runPass(R, P_RAY0, a); v.uSun.value.set(x, y); v.tA.value = a.texture; v.uL.value = .16; runPass(R, P_RAY1, b); v.tA.value = b.texture; v.uL.value = .75; runPass(R, P_RAY1, a); M.tR.value = a.texture; M.uRay.value.setScalar(o.rays * Math.min(1, (1.5 - off) * 2)); } }
  M.tA.value = rt.texture; M.tB.value = last.texture; M.uE.value.set(o.exposure, o.bloom, o.vignette, gfx.frame % 64 * 5.6); M.uG.value.set(...o.gain, o.sat); M.uTint.value.set(...o.tint); M.uV.value.w = gfx.speed; runPass(R, P_MIX, gfx.ldr);
  SH.uPVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); SH.uPC.value.set(cam.near, cam.far, 0, 0); const E = P_END.uniforms; E.tA.value = gfx.ldr.texture; E.uE.value.set(1 / gfx.w, 1 / gfx.h); E.uK.value = q.fxaa ? .1 : .06; runPass(R, P_END, null);
}
const gfxInfo = () => `${gfx.level} ${gfx.w}x${gfx.h} ${gfx.calls} calls ${gfx.tris} tris`;
