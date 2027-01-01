// Cindermouth world: layout, geometry, sky, sea. Everything is generated from the MAP below.
const P = 80, RW = 8;                          // block pitch, half road width
// h houses, t towers, m market, p park, d docks, g garage, c counting house, b black sand, l lighthouse, w water
// v vineyard, s stadium, a airfield, r resort, n fort, o observatory, u college, y shipyard
const I0 = -3, I1 = 11, EDGE = 620; // the grid runs from I0 to I1 both ways; blocks 0 to 8 are the old town
const MAP = [
  'wwwwbbbbbbbbwww', 'wwwbvvohhsuhbww', 'wwwbvhhmhhuhbww',
  'wbbwwbbbbwwwbbb', 'bhhwhhhpttwwhhb', 'bhrbhhmhttbwaab', 'bhhbhghttcwwtnb', 'wwwwwwwwwwwwwww', 'byywdddhhhbwhsb', 'byywddphmhbwmhb', 'bhhwddhhhbbwvvb', 'wbwwwwbbbwlwwbw',
  'wwwwwwwwwwwwwww', 'wwbvvhhrhhuhbww', 'wwbbvhhohhubbww'];
const CITY = 'hmptdgcvsarnouy';
const BRIDGE = [ // [direction, line, first water block, blocks crossed]
  ['v', 2, 4, 1], ['v', 4, 4, 1], ['v', 6, 4, 1], ['v', -1, 4, 1], ['v', 10, 4, 1], ['v', 1, 0, 1], ['v', 7, 0, 1], ['v', 2, 8, 2], ['v', 0, 8, 2], ['v', 9, 8, 2], ['h', 1, 0, 1], ['h', 6, 0, 1], ['h', 1, 7, 2], ['h', 4, 7, 2]];
const cx = i => (i - 4) * P, nx = i => (i - 4.5) * P;
const cell = (i, j) => (MAP[j - I0] && MAP[j - I0][i - I0]) || 'w';
const cellAt = (x, z) => [Math.floor(x / P + 4.5), Math.floor(z / P + 4.5)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const hyp = Math.hypot, TAU = Math.PI * 2, soft = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
let seed = 77; const sr = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
const spick = a => a[Math.floor(sr(a.length))], pick = a => a[Math.floor(rnd(a.length))];

const BRIDGES = BRIDGE.map(([d, line, a, n]) => ({ ax: d === 'v' ? 1 : 0, x: d === 'v' ? nx(line) : nx(a) + n * P / 2, z: d === 'v' ? nx(a) + n * P / 2 : nx(line), hl: n * P / 2 - RW })), SPAN = new Set(), MID = new Set();
for (const [d, line, a, n] of BRIDGE) for (let k = 0; k < n; k++) { SPAN.add(d + (d === 'v' ? [line, a + k] : [a + k, line])); if (k) MID.add(d === 'v' ? line + ',' + (a + k) : (a + k) + ',' + line); }
const nk = (i, j) => (i - I0) + (j - I0) * 32, eachCell = f => { for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) f(i, j); for (let j = I0; j <= I1; j++) for (let i = I0; i <= I1; i++) if (i < 0 || j < 0 || i > 8 || j > 8) f(i, j); }, eachNode = f => { for (let j = I0; j <= I1 + 1; j++) for (let i = I0; i <= I1 + 1; i++) f(i, j); };
// ---- roads: a graph of nodes (i,j) on the block corners ----
const isCity = (i, j) => CITY.includes(cell(i, j));
const edgeH = (i, j) => isCity(i, j) || isCity(i, j - 1) || SPAN.has('h' + [i, j]);     // (i,j) to (i+1,j)
const edgeV = (i, j) => isCity(i, j) || isCity(i - 1, j) || SPAN.has('v' + [i, j]);     // (i,j) to (i,j+1)
const adj = {}, NODES = [];
eachNode((i, j) => {
  const a = []; if (edgeH(i, j)) a.push([i + 1, j]); if (edgeH(i - 1, j)) a.push([i - 1, j]); if (edgeV(i, j)) a.push([i, j + 1]); if (edgeV(i, j - 1)) a.push([i, j - 1]);
  if (a.length) { adj[nk(i, j)] = a; NODES.push([i, j]); }
});
const nearNode = (x, z) => NODES.reduce((b, n) => { const d = hyp(nx(n[0]) - x, nx(n[1]) - z); return d < b[1] ? [n, d] : b; }, [null, 1e9])[0];
function route(a, b) {                                             // breadth-first path of nodes
  const key = n => nk(n[0], n[1]), from = { [key(a)]: null }, q = [a];
  while (q.length) {
    const n = q.shift();
    if (key(n) === key(b)) { const out = []; for (let c = n; c; c = from[key(c)]) out.unshift(c); return out; }
    for (const m of adj[key(n)]) if (!(key(m) in from)) { from[key(m)] = n; q.push(m); }
  }
  return [a];
}

// ---- ground queries ----
function bridgeAt(x, z) { for (const b of BRIDGES) { const t = b.ax ? z - b.z : x - b.x, l = b.ax ? x - b.x : z - b.z; if (Math.abs(l) < RW && Math.abs(t) < b.hl) return { b, t, l }; } return null; }
const onBridge = (x, z) => !!bridgeAt(x, z);
const LIGHT = { x: cx(7), z: cx(8), r: 24 };
function onRoad(x, z) {
  const i = Math.round(x / P + 4.5), j = Math.round(z / P + 4.5), dx = Math.abs(x - nx(i)), dz = Math.abs(z - nx(j));
  if (dx <= RW && dz <= RW && adj[nk(i, j)]) return true;
  if (dx <= RW && edgeV(i, Math.floor(z / P + 4.5))) return true;
  return dz <= RW && edgeH(Math.floor(x / P + 4.5), j);
}
function isLand(x, z) {
  const c = cell(...cellAt(x, z));
  if (c === 'l') return hyp(x - LIGHT.x, z - LIGHT.z) < LIGHT.r;
  return c !== 'w' || onRoad(x, z);
}
const RAMPS = [                                                   // x, z, yaw, half width, length, height
  { x: cx(1), z: cx(5) - 6, a: Math.PI, w: 4, l: 13, h: 3.6 }, { x: cx(3), z: cx(8), a: 0, w: 4.5, l: 14, h: 4 },
  { x: cx(4) - 22, z: cx(0) + 6, a: Math.PI / 2, w: 4.5, l: 14, h: 3.4 }, { x: cx(7), z: cx(2), a: Math.PI, w: 4.5, l: 15, h: 4.2 }];
function groundY(x, z) {
  const br = bridgeAt(x, z); if (br) return 6.5 * (.5 + .5 * Math.cos(Math.PI * br.t / br.b.hl));
  for (const r of RAMPS) {
    const dx = x - r.x, dz = z - r.z, f = dx * Math.sin(r.a) + dz * Math.cos(r.a), s = dx * Math.cos(r.a) - dz * Math.sin(r.a);
    if (f > 0 && f < r.l && Math.abs(s) < r.w) return f / r.l * r.h;
  }
  if (!isLand(x, z)) return -9;
  return onRoad(x, z) ? 0 : .14;
}

// ---- solid boxes, bucketed by block ----
const solids = {}, solidList = [];
function solid(x, z, w, d, h) {
  const s = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h }; solidList.push(s);
  const [a, b] = cellAt(s.x0 - 3, s.z0 - 3), [c, e] = cellAt(s.x1 + 3, s.z1 + 3);
  for (let i = a; i <= c; i++) for (let j = b; j <= e; j++) (solids[i + ',' + j] ||= []).push(s);
}
const solidsAt = (x, z) => solids[cellAt(x, z).join()] || [];
function pushOut(x, z, r, y, list = solidsAt(x, z)) {                                    // returns [dx,dz,nx,nz] or null
  for (const s of list) {
    if (y > s.h) continue;
    const px = clamp(x, s.x0, s.x1), pz = clamp(z, s.z0, s.z1); let dx = x - px, dz = z - pz, d = hyp(dx, dz);
    if (d >= r) continue;
    if (d < 1e-4) {                                               // centre is inside: leave by the nearest side
      const o = [[x - s.x0, -1, 0], [s.x1 - x, 1, 0], [z - s.z0, 0, -1], [s.z1 - z, 0, 1]].sort((a, b) => a[0] - b[0])[0];
      return [o[1] * (o[0] + r), o[2] * (o[0] + r), o[1], o[2]];
    }
    return [dx / d * (r - d), dz / d * (r - d), dx / d, dz / d];
  }
  return null;
}
function clearLine(x0, z0, x1, z1) {
  const n = Math.ceil(hyp(x1 - x0, z1 - z0) / 4);
  for (let k = 1; k <= n; k++) { const x = lerp(x0, x1, k / n), z = lerp(z0, z1, k / n); if (!isLand(x, z) || solidsAt(x, z).some(s => x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1)) return false; }
  return true;
}

const GROUND = [], GLOWS = [], MASTS = [], BLAMPS = []; // patches of ground as [x, z, width, depth, surface]; extra night lights as [x, z, 0, 0, strength]
// ---- geometry builder with vertex colours ----
class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  quad(a, b, c, d, col, uw = 0, uh = 0) {
    const e = new T.Vector3().subVectors(b, a), f = new T.Vector3().subVectors(d, a), n = e.cross(f).normalize(), C = new T.Color(col);
    [[a, 0, 0], [b, uw, 0], [c, uw, uh], [a, 0, 0], [c, uw, uh], [d, 0, uh]].forEach(([v, s, t]) => { this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.c.push(C.r, C.g, C.b); this.u.push(s + (this.k || 0), t); });
    return this;
  }
  box(x, y, z, w, h, d, col, win = 0, top = col) {                // y is the base
    if (this.k > 0 && this.k < 10 && w > 2 && d > 2 && y + h < .6) GROUND.push([x, z, w, d, this.k]);
    const X = x - w / 2, Z = z - d / 2, v = (a, b, c) => new T.Vector3(X + a * w, y + b * h, Z + c * d), U = win ? Math.max(1, Math.round(w / win)) / 4 : 0, D = win ? Math.max(1, Math.round(d / win)) / 4 : 0, H = win ? Math.max(1, Math.round(h / 3.3)) / 4 : 0;
    this.quad(v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1), col, U, H).quad(v(1, 0, 0), v(0, 0, 0), v(0, 1, 0), v(1, 1, 0), col, U, H);
    this.quad(v(1, 0, 1), v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), col, D, H).quad(v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0), col, D, H);
    return this.quad(v(0, 1, 1), v(1, 1, 1), v(1, 1, 0), v(0, 1, 0), top);
  }
  gable(x, y, z, w, h, d, col, wall, alongX) {
    const o = .5, a = w / 2 + (alongX ? 0 : o), b = d / 2 + (alongX ? o : 0), v = (i, j, k) => new T.Vector3(x + i, y + j, z + k);
    const K = this.k, tile = col === wall ? 0 : 6; this.k = tile;
    if (alongX) { this.quad(v(-a, 0, b), v(a, 0, b), v(a, h, 0), v(-a, h, 0), col).quad(v(a, 0, -b), v(-a, 0, -b), v(-a, h, 0), v(a, h, 0), col); this.k = 0; for (const s of [1, -1]) this.quad(v(s * a, 0, s * b), v(s * a, 0, -s * b), v(s * a, h, 0), v(s * a, h, 0.001 * s), wall); }
    else { this.quad(v(a, 0, b), v(a, 0, -b), v(0, h, -b), v(0, h, b), col).quad(v(-a, 0, -b), v(-a, 0, b), v(0, h, b), v(0, h, -b), col); this.k = 0; for (const s of [1, -1]) this.quad(v(-s * a, 0, s * b), v(s * a, 0, s * b), v(0, h, s * b), v(-.001 * s, h, s * b), wall); }
    this.k = K; return this;
  }
  geo(g, x, y, z, col, rx = 0, ry = 0, rz = 0) {
    g = g.index ? g.toNonIndexed() : g.clone(); g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z));
    const C = new T.Color(col), p = g.attributes.position, n = g.attributes.normal;
    for (let k = 0; k < p.count; k++) { this.p.push(p.getX(k), p.getY(k), p.getZ(k)); this.n.push(n.getX(k), n.getY(k), n.getZ(k)); this.c.push(C.r, C.g, C.b); this.u.push(this.k || 0, 0); }
    return this;
  }
  done() {
    const g = new T.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new T.Float32BufferAttribute(a, s));
    f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('uv', this.u, 2); return g;
  }
}
const cyl = (a, b, h, s = 10) => new T.CylinderGeometry(a, b, h, s), ball = (r, s = 1) => new T.IcosahedronGeometry(r, s);

const matPlain = new T.MeshStandardMaterial({ vertexColors: true, roughness: .86 }); matPlain.defines = { ...matPlain.defines, USE_UV: '', CITY: '', GROUNDREF: '', TOWNSTEPS: 9 };
// Surface patterns, chosen by the code a builder leaves in uv.x: 1 asphalt, 2 paving, 3 grass, 4 black sand, 5 concrete, 6 roof tiles, 7 boards, 8 floor tiles, 9 carpet, 10 road paint.
// Each gives colour (c), roughness (sR) and a slope (sG) that tilts the light, all faded out before they can shimmer.
const SURF_V = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp,vGn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGp=(modelMatrix*vec4(position,1.)).xyz;vGn=normalize(mat3(modelMatrix)*normal);'); };
const SURF_N = s => { s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=sR;').replace('#include <normal_fragment_maps>', 'if(dot(sG,sG)>1e-7)normal=normalize((viewMatrix*vec4(normalize(gN-sT*sG.x-sB*sG.y),0.)).xyz);'); };
const surface = s => {
  share(s); SURF_V(s); SURF_N(s);
  if (s.defines && 'GROUNDREF' in s.defines) s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n#define TOWNSOFT\n' + TOWNRAY + LASTFRAME);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vGp,vGn;
vec2 bev(vec2 e,vec2 f,float w){return (1.-smoothstep(vec2(0.),vec2(w),e))*sign(f-.5);} // slope toward the joint on each side`).replace('#include <color_fragment>', `#include <color_fragment>
vec3 gN=normalize(vGn),sT=vec3(1.,0.,0.),sB=vec3(0.,0.,1.);float sR=.86,sWet=0.;vec2 sG=vec2(0.);
{int code=int(floor(vUv.x+.5));bool up=gN.y>.25;vec2 p=up?vGp.xz:abs(gN.x)>abs(gN.z)?vGp.zy:vGp.xy;
float fw=max(length(dFdx(p)),length(dFdy(p))),near=1.-smoothstep(.006,.05,fw),mid=1.-smoothstep(.06,.42,fw);
vec4 nA=texture2D(uNoise,p*.0137),nB=texture2D(uNoise,p*.083),nC=vec4(.5);
#if GQ>0
nC=texture2D(uNoise,p*.61);
#else
nC=texture2D(uNoise,p*.31);near*=.0;
#endif
vec3 c=diffuseColor.rgb;
if(!up||code==0){if(!up){sT=abs(gN.x)>abs(gN.z)?vec3(0.,0.,1.):vec3(1.,0.,0.);sB=vec3(0.,1.,0.);}
  if(code==11||code==12){float an=atan(gN.x,gN.z);if(code==11){float k=texture2D(uNoise,vec2(an*.55+vGp.x*.2,vGp.y*.16)).b,m=texture2D(uNoise,vec2(an*1.7,vGp.y*.5+vGp.x)).a;c*=.5+.75*k+.3*m;sG=vec2(k-.5,0.)*.8*near;}else{float k=fract(vGp.y*4.2);c*=.66+.42*smoothstep(0.,.55,k)*(.75+.5*nC.b);sG=vec2(0.,.5-k)*.7*mid;}}
  else if(code>=18&&code<=22){float y=vGp.y-uA[13].w;c*=.93+.1*nB.b;
    if(code==18){float q=fract(p.x*2.2),s=step(.5,q);vec2 m=fract(p*vec2(2.2,1.6)+vec2(0.,.5*floor(p.x*2.2)))-.5;float orn=smoothstep(.2,.17,abs(length(m*vec2(1.,.8))-.12))*smoothstep(.34,.3,abs(m.x)+abs(m.y));c*=mix(.95,1.03,s);c*=1.-.1*orn*mid;}
    float lo=code==19?1.35:code==20?1.05:0.;if(y<lo){if(code==19){vec2 q=vec2(p.x/.3,y/.15);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q),e=min(f,1.-f)*vec2(.3,.15);float g=min(e.x,e.y);c=mix(vec3(.82,.84,.8),c,.16)*(.94+.1*h12(floor(q)));c*=1.-.35*mid*(1.-smoothstep(.002,.008,g));sR=.16;sG=(1.-smoothstep(vec2(0.),vec2(.02),e))*sign(f-.5)*.35*near;}
      else{float q=fract(p.x/.72),e=min(q,1.-q)*.72;float pn=step(.07,e)*step(.16,y)*step(y,lo-.13),ed=(1.-smoothstep(.0,.02,abs(e-.07)))*step(.16,y)*step(y,lo-.13);float gr=texture2D(uNoise,vec2(p.x*.9,p.y*.12)).b;c=vec3(.2,.105,.055)*(.7+.7*gr)*mix(1.,.86,pn);c*=1.-.35*ed*mid;sR=.38;sG.x=ed*sign(q-.5)*.5*near;}if(y>lo-.05)c=code==19?vec3(.1,.22,.22):c*1.5;}
    if(code==21){vec2 q=vec2(p.x/.42,p.y/.2);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q),e=min(f,1.-f)*vec2(.42,.2);c*=(.8+.24*h12(floor(q)))*(1.-.22*mid*(1.-smoothstep(.003,.012,min(e.x,e.y))));sG=(1.-smoothstep(vec2(0.),vec2(.014),e))*sign(f-.5)*.4*near;}}
  else if(code==17){vec2 q=vec2(p.x/.92,p.y/.46);if(abs(gN.y)<.5&&abs(abs(gN.x)-abs(gN.z))<.98&&min(abs(gN.x),abs(gN.z))>.02)q.x=atan(gN.x,gN.z)*4.4;q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),f=fract(q),e=min(f,1.-f)*vec2(.92,.46);float h=h12(i);c*=(.72+.42*h)*(.8+.34*nB.b);c*=1.-.45*mid*(1.-smoothstep(.008,.03+fw,min(e.x,e.y)));sG=(1.-smoothstep(vec2(0.),vec2(.05),e))*sign(f-.5)*.6*near+(nC.rg-.5)*.3*near;c=mix(c,vec3(.13,.17,.07),smoothstep(.55,.85,nB.b*.7+nC.b*.4)*smoothstep(3.,0.,vGp.y)*.6);}
  else if(code==13){float k=p.x*3.6,ra=1.-smoothstep(.12,.5,fwidth(k)),q=fract(k);c*=mix(1.,.82+.26*smoothstep(.2,.34,q)*smoothstep(1.,.86,q),ra)*(.78+.34*nB.b);sG=vec2((smoothstep(.16,.24,q)*smoothstep(.4,.32,q)-smoothstep(.82,.9,q))*.9*ra,0.);float ru=smoothstep(.6,.82,nB.b*.6+texture2D(uNoise,vec2(p.x*.31,p.y*.05)).b*.5);c=mix(c,vec3(.2,.085,.04),ru*.6);sR=mix(.48,.85,ru);}
  else if(code==15){float k=p.x*8.;if(fw<.055&&fract(k)>.2&&fract(vGp.y*50.)>=0.&&abs(gN.y)<.5)discard;c*=.8;sR=.45;}
  else{c*=.9+.2*nB.b;c*=1.-.1*mid*(nC.b-.3);}}
else if(code==1||code==10){vec2 q=abs(mod(p,80.)-40.);float lat=q.x<8.&&q.y>=8.?q.x:q.y<8.&&q.x>=8.?q.y:-1.;float wear=0.;
  vec3 a=code==10?vec3(.155,.158,.162):c*.92;
#if GQ>1
vec4 nD=texture2D(uNoise,p*2.7);
#else
vec4 nD=vec4(.5);
#endif
a*=.7+.42*nA.b+.3*(nB.b-.5)+.24*(nC.b-.5)*mid+(nC.g-.5)*.62*near+(nD.g-.5)*.4*near*near;
  if(lat>=0.){wear=exp(-pow((abs(lat-3.9)-.78)/.36,2.));a*=1.-.17*wear*(.5+nB.b);float oil=exp(-pow((lat-3.9)/.4,2.))*smoothstep(.52,.8,nB.b);a*=1.-.24*oil;float gut=smoothstep(6.7,7.9,lat);a=mix(a,a*vec3(.72,.7,.66),gut);sR-=.1*wear+.22*oil;}
  float ck=texture2D(uNoise,p*.031+nB.rg*.0+vec2(nB.b,nA.b)*.05).a,crm=smoothstep(.6,.74,nA.b+.2*(nB.b-.5));float ln=(1.-smoothstep(.008,.032,ck))*crm*mid;a*=1.-.34*ln;
  vec2 pq=p/vec2(3.7,2.9)+vec2(0.,floor(p.x/3.7)*.37),pi=floor(pq),pf=fract(pq);if(h12(pi+3.)<.06){vec2 e=min(pf,1.-pf)*vec2(3.7,2.9)+(nC.b-.5)*.09;float q0=min(e.x,e.y)-.35-h12(pi)*.4,in_=smoothstep(0.,.03,q0);a*=mix(1.,.8,in_);a*=1.-.3*mid*(1.-smoothstep(.01,.05,abs(q0)));}
  sG=(nD.rg-.5)*.6*near+(vec2(nB.b,nC.b)-.5)*.06*mid;
  if(code==10){float w=smoothstep(.5,.72,nB.b*.55+nC.b*.55+wear*.16);c=mix(c*(.82+.2*nC.b),a,clamp(w*.9+ln*.6,0.,1.));sR=mix(.62,.9,w);}else c=a;sR+=.05*nB.b;}
else if(code==2){float st=h12(floor(p/80.+.5)+2.);c*=.74;
  if(st<.42){vec2 q=p/vec2(.9,.6);q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),f=fract(q),e=min(f,1.-f)*vec2(.9,.6);float g=min(e.x,e.y);c*=mix(1.,.82+.36*h12(i),mid);c*=1.-.5*mid*(1.-smoothstep(.006,.018+fw,g));sG=-bev(e,f,.03)*.55*near;sR=.74+.14*h12(i+9.);}
  else if(st<.74){vec2 q=p*5.2;q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),f=fract(q)-.5;float h=h12(i);c*=mix(.94,.7+.5*h,mid);float d=max(abs(f.x),abs(f.y));c*=1.-.55*mid*smoothstep(.38,.5,d);sG=f*1.15*mid*smoothstep(.1,.45,d);sR=.68+.2*h;c*=mix(vec3(1.),mix(vec3(1.05,.98,.9),vec3(.9,.97,1.04),fract(h*7.)),mid);}
  else{vec2 q=p*7.5,i=floor(q),f=fract(q);float m=mod(i.x-i.y,4.);vec2 id=i;vec4 e=vec4(f.x,1.-f.x,f.y,1.-f.y);if(m<.5)e.y=1.;else if(m<1.5){e.x=1.;id.x-=1.;}else if(m<2.5){e.z=1.;id.y-=1.;}else e.w=1.;float g=min(min(e.x,e.y),min(e.z,e.w)),h=h12(id+.5);c*=mix(vec3(.95,.84,.76),mix(vec3(.98,.72,.58),vec3(.86,.78,.72),h)*(.8+.35*fract(h*13.)),mid);c*=1.-.42*mid*(1.-smoothstep(.02,.09,g));sG=vec2((e.x<.12?-1.:0.)+(e.y<.12?1.:0.),(e.z<.12?-1.:0.)+(e.w<.12?1.:0.))*.3*near;sR=.8;}
  c*=.8+.3*nA.b+.16*nB.b;float gum=step(.978,h12(floor(p*3.1)))*(1.-smoothstep(.1,.14,length(fract(p*3.1)-.5)));c*=1.-.35*gum*near;sG+=(nC.rg-.5)*.1*near;}
else if(code==3){vec3 dry=c*vec3(1.35,1.05,.62),lush=c*vec3(.62,.84,.5);c=mix(lush,mix(c*.86,dry,smoothstep(.55,.85,nA.b)*.55),smoothstep(.2,.62,nB.b));c*=.62+.5*nC.b+.34*(nC.g-.5)*near;c*=mix(1.,.8+.4*texture2D(uNoise,p*vec2(3.1,1.3)).b,mid);float d=h12(floor(p*2.6));vec2 f=fract(p*2.6)-.5;if(d>.972&&dot(f,f)<.02)c=mix(c,d>.99?vec3(.85,.66,.12):vec3(.8,.8,.76),near);sG=(nC.rg-.5)*.7*near+(vec2(nB.b,nC.b)-.45)*.3*mid;sR=.95;}
else if(code==4){float ph=p.x*15.+p.y*8.+nB.b*16.+nC.b*3.,rp=mid*smoothstep(.3,.62,nB.b),w=sin(ph);c*=.66+.4*nA.b+.3*nB.b+.13*w*rp+(nC.g-.5)*.55*near;sG=vec2(.88,.47)*cos(ph)*.42*rp+(vec2(nB.b,nC.b)-.5)*.5*mid+(nC.rg-.5)*.34*near;float wet=smoothstep(-.35,-1.25,vGp.y+(nB.b-.5)*.5);c*=mix(1.,.5,wet);sR=mix(.93,.24,wet);sG*=1.-wet*.8;c+=step(.9972,h12(floor(p*26.)))*near*.22*(1.-wet);}
else if(code==14){vec2 q=p*.085;float t=uA[1].w*.02,l=texture2D(uNoise,q+vec2(t,t*.6)+nB.rg*.0).a,m=texture2D(uNoise,q*1.3-vec2(t*.8,-t)).a;float ca=pow(1.-min(l,m),9.)*1.6;vec2 g=abs(fract(p/1.1)-.5);c=mix(vec3(.02,.3,.36),vec3(.05,.46,.5),nA.b)*(1.-.12*step(.47,max(g.x,g.y)))+ca*vec3(.35,.6,.55);sR=.05;sG=(vec2(texture2D(uNoise,p*.11+t*2.).b,texture2D(uNoise,p*.11-t*2.+.5).b)-.5)*.22;}
else if(code==5){vec2 f=fract(p/5.),e=min(f,1.-f)*5.;float g=min(e.x,e.y),h=h12(floor(p/5.));c*=(.76+.34*nA.b+.16*nB.b)*(.93+.14*h);c*=1.-.45*mid*(1.-smoothstep(.02,.05+fw,g));c*=1.-.22*smoothstep(.56,.82,nB.b);sG=-bev(e,f,.06)*.25*near+(nC.rg-.5)*.13*near;sR=.84-.2*smoothstep(.6,.8,nB.b);float ck=1.-smoothstep(.01,.045,texture2D(uNoise,p*.023+nB.b*.04).a);c*=1.-.35*ck*mid*step(.62,nA.b+.1*h);}
else if(code==6){bool ax=abs(gN.x)>abs(gN.z);sT=normalize(cross(vec3(0.,1.,0.),gN));sB=cross(gN,sT);float t=dot(vGp,sT),v=vGp.y/max(sB.y,.2)*2.9,r=floor(v),f=fract(v),u=t*3.3+.5*mod(r,2.),k=fract(u)-.5;vec2 id=vec2(floor(u),r);float h=h12(id),tw=1.-smoothstep(.12,.5,fwidth(u)),tr=1.-smoothstep(.2,.7,fwidth(v));
  c*=mix(.93,.66+.58*h,tw);c=mix(c,c*vec3(.8,.72,.7),step(.86,fract(h*19.))*tw);c*=mix(1.,(1.-.55*smoothstep(.34,.5,abs(k)))*(.62+.5*smoothstep(0.,.35,f+k*k*.9)),tr*tw);sG=vec2(sin(k*6.2832)*.95,-.28+.9*smoothstep(.16,0.,f))*tw*tr;sR=.72+.18*h;float ms=smoothstep(.5,.8,texture2D(uNoise,vGp.xz*.043+vGp.y*.02).b);c=mix(c,mix(vec3(.2,.19,.13),vec3(.3,.3,.24),h),ms*.42);c*=.84+.3*texture2D(uNoise,vGp.xz*.021).b;}
else if(code==7){float r=floor(p.y*6.),x=p.x*.5+h12(vec2(r,2.)),h=h12(vec2(r,floor(x)));float f=fract(p.y*6.),g=min(f,1.-f);float gr=texture2D(uNoise,vec2(p.x*.11+h*3.,p.y*1.7)).b;c*=.7+.34*h+.4*(gr-.4);c*=1.-.55*(1.-smoothstep(.015,.07,g))*mid;if(fract(x)<.005)c*=.5;sG=vec2(0.,(g<.07?sign(f-.5)*-.4:0.)+(gr-.5)*.16)*near;sR=.42+.22*gr+.1*h;}
else if(code==8){vec2 q=p*1.6,f=abs(fract(q)-.5),i=floor(q);c*=(.9+.14*h12(i))*(mod(i.x+i.y,2.)<1.?1.:.87)*(.93+.14*nB.b);float gr=smoothstep(.478,.49,max(f.x,f.y));c*=1.-.35*mid*gr;sR=mix(.24+.14*nC.b,.85,gr*mid);sG=(fract(q)-.5)*.0+bev(.5-f,fract(q),.02)*-.3*near;}
else if(code==9){vec2 f=fract(p*.9)-.5;c*=.8+.3*nC.g*near+.12*nB.b+.16*step(abs(abs(f.x)+abs(f.y)-.33),.035);sR=.97;sG=(nC.rg-.5)*.4*near;}
if(up&&uA[4].w>.01&&inRoom(vGp)<.5){if(code>0&&code!=6&&code<11)sWet=uA[4].w;float wt=uA[4].w,hard=code==3?.35:code==4?.5:code==6?.22:1.,pd=smoothstep(.45,.36,nA.b*.5+nB.b*.5+(1.-wt)*.34)*step(.9,hard)*step(float(code),10.5);c*=mix(1.,.55,wt*.85*hard);sR=mix(mix(sR,.34,wt*hard),.05,pd);sG*=1.-pd*.96;if(uA[15].x>.05){vec2 rp=vGp.xz*2.6,ri=floor(rp);vec2 ro=rp-ri-.5-(h22(ri)-.5)*.5;float rt=fract(uA[1].w*1.3+h12(ri+3.)),rd=length(ro),rw=sin((rd-rt*.5)*46.)*smoothstep(.1,.0,abs(rd-rt*.5))*(1.-rt);sG+=ro/max(rd,.02)*rw*.55*uA[15].x*near*max(pd,.25);}}
diffuseColor.rgb=max(c,0.);}`);
};
matPlain.onBeforeCompile = surface;
// Walls draw their own windows: each opening has a deep reveal, a frame and a furnished room behind the glass, traced per pixel.
// Facade style sits in the high part of uv.x: 0 render, 1 brick, 2 cut stone, 3 glass curtain wall, 4 concrete panels, 5 ribbed metal.
const matWall = new T.MeshStandardMaterial({ vertexColors: true, roughness: .82 }); matWall.defines = { ...matWall.defines, USE_UV: '', CITY: '', TOWNSTEPS: 8 };
matWall.onBeforeCompile = s => {
  share(s); SURF_N(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp,vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=position;vWn=normal;');
  s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n' + TOWNRAY + `varying vec3 vWp,vWn;float wh(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float band(float x,float c,float w,float f){return 1.-smoothstep(w-f,w+f,abs(x-c));}
vec3 room(vec2 q,vec3 r,vec2 k,float lit,vec3 day){ // q on the glass, r the ray (bays, floors, metres)
  float a=wh(k),b=wh(k+7.7),c=wh(k+19.1);vec3 wall=mix(mix(vec3(.62,.5,.36),vec3(.3,.45,.44),step(.4,a)),vec3(.58,.3,.22),step(.78,a));
  float D=3.2,tx=((r.x>0.?1.:0.)-q.x)/(abs(r.x)<1e-4?(r.x>0.?1e-4:-1e-4):r.x),ty=((r.y>0.?.93:.04)-q.y)/(abs(r.y)<1e-4?(r.y>0.?1e-4:-1e-4):r.y),tz=D/r.z,t=min(min(tx,ty),tz);vec3 h=vec3(q,0.)+r*t;vec3 o;
  if(t==tz){o=wall;vec2 p=abs(h.xy-vec2(.3+b*.4,.62))-vec2(.13,.1);if(max(p.x,p.y)<0.)o=max(p.x,p.y)>-.018?vec3(.14,.1,.07):mix(vec3(.75,.68,.5),vec3(.2,.42,.45),step(h.y,.58+.06*sin(h.x*22.+c*9.)));}
  else if(t==ty){o=r.y>0.?vec3(.72,.7,.65):mix(vec3(.32,.2,.12),vec3(.26,.16,.1),step(.5,fract(h.z*2.5)));}
  else o=wall*.78;o*=1.-.24*h.z/D;
  float tf=(1.3+c)/r.z;if(tf<t){vec2 f=q+r.xy*tf;float x=f.x-(.2+.6*b);if(a<.35){if(abs(x)<.26&&f.y<.3||abs(x)<.26&&f.y<.42&&fract(c*7.)<.5)o=mix(vec3(.5,.2,.13),vec3(.16,.33,.36),step(.5,c))*(f.y>.3?.8:1.);}else if(a<.7){if(abs(x)<.14&&f.y<.74){o=vec3(.24,.15,.09);vec2 g=vec2(x*16.,f.y*7.);if(fract(g.y)>.16)o=mix(vec3(.1),mix(vec3(.6,.25,.15),vec3(.2,.4,.45),wh(floor(g*vec2(2.,1.))+k)),step(fract(g.y),.75+.2*wh(floor(g*vec2(2.,1.)))));}}else{float l=length((f-vec2(.2+.6*b,.42))*vec2(1.,1.1));if(l<.13+.03*sin(atan(f.y-.42,x)*7.))o=vec3(.14,.3,.13);if(abs(x)<.05&&f.y<.3)o=vec3(.6,.33,.2);}}
  vec2 lp=q+r.xy*(1.6/r.z)-vec2(.5,.8);float ld=length(lp),bulb=smoothstep(.06,.045,ld);vec3 lamp=mix(vec3(1.,.66,.34),mix(vec3(.8,.92,1.),vec3(.42,.6,1.)*(.7+.3*sin(uA[1].w*(3.+b*5.)+b*40.)),step(.94,b)),step(.84,b));
  return o*(day+lamp*lit*(1.5+1.3*exp(-ld*3.)))+bulb*mix(vec3(.1),lamp*7.,lit);}`)
  .replace('#include <color_fragment>', `#include <color_fragment>
vec3 winE=vec3(0.),winS=vec3(0.),gN=vWn,sT=vec3(vWn.z,0.,-vWn.x),sB=vec3(0.,1.,0.);float sR=.84;vec2 sG=vec2(0.);
if(abs(vWn.y)<.5&&vUv.x+vUv.y>0.){
  float kind=floor(vUv.x/64.+.001);vec2 g=vec2(vUv.x-kind*64.,vUv.y)*4.,id=floor(g),p=g-id,f=min(fwidth(g),vec2(.5));float far=smoothstep(.05,.2,max(f.x,f.y));vec3 V=normalize(vWp-cameraPosition),tn=sT;float dist=length(vWp-cameraPosition);
  float face=floor(dot(vWp,vWn)*2.+.25)+vWn.x*31.+vWn.z*57.;vec2 key=id+vec2(face,face*1.7);float st=wh(vec2(floor(vColor.r*91.),floor(vColor.b*77.)));vec3 sky=uA[6].rgb*.3183;float nt=uA[0].w;
  vec2 m=vec2(dot(vWp,tn),vWp.y);float fw=max(fwidth(m.x),fwidth(m.y)),near=1.-smoothstep(.006,.045,fw),mid=1.-smoothstep(.04,.28,fw);vec4 nA=texture2D(uNoise,m*vec2(.019,.011)+face*.13),nB=texture2D(uNoise,m*.11+face*.07),nC=texture2D(uNoise,m*.9);vec3 base=diffuseColor.rgb;
  // the wall itself
  float ground=1.-step(1.,g.y);
  if(kind<.5){base*=.84+.2*nA.b+.14*nB.b;sG=(nC.rg-.5)*.1*near+(vec2(nB.b,nC.b)-.5)*.12*mid;if(ground>.5&&st<.5){float y=fract(m.y/.46),e=min(y,1.-y)*.46;base*=1.-.34*mid*(1.-smoothstep(.01,.03+fw,e));sG.y+=(e<.035?sign(.5-y)*.5:0.)*near;}float pk=smoothstep(.73,.78,nB.b*.55+nA.b*.5);base=mix(base,vec3(.47,.3,.22)*(.8+.4*nC.b),pk*.55*mid);}
  else if(kind<1.5){vec2 q=m/vec2(.235,.078);q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),e=fract(q);vec2 d=min(e,1.-e)*vec2(.235,.078);float j=min(d.x,d.y),h=h12(i);float bk=1.-smoothstep(.02,.11,fw);base*=mix(.86,.68+.5*h,bk);base=mix(base,base*vec3(.72,.66,.7),step(.88,fract(h*23.))*bk);base=mix(base,mix(base,vec3(.56,.52,.46),.62),bk*(1.-smoothstep(.004,.011,j)));sG=-bevW(d,e,.012)*.6*near;base*=.82+.34*nA.b;sR=.9;}
  else if(kind<2.5){vec2 q=m/vec2(1.05,.55);q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),e=fract(q),d=min(e,1.-e)*vec2(1.05,.55);float h=h12(i);base*=mix(1.,.86+.24*h,mid)*(.84+.26*nA.b);base*=1.-.36*mid*(1.-smoothstep(.006,.022+fw,min(d.x,d.y)));sG=-bevW(d,e,.03)*.5*near+(nC.rg-.5)*.16*near;sR=.8;}
  else if(kind<4.5){vec2 e=min(p,1.-p);base*=.86+.22*nA.b;base*=1.-.3*mid*(1.-smoothstep(.006,.014+f.x,e.x));base*=1.-.34*mid*(1.-smoothstep(.006,.014+f.y,e.y));sG=(nC.rg-.5)*.07*near;sR=.7;}
  else{float w=m.x*5.2,k=fract(w);float ra=1.-smoothstep(.12,.5,fwidth(w));base*=mix(1.,.8+.3*smoothstep(.0,.25,abs(k-.5)),ra)*(.8+.34*nA.b);sG.x=sin(k*6.2832)*.55*ra;sR=.5;float ru=smoothstep(.62,.84,texture2D(uNoise,m*vec2(.21,.035)+face).b);base=mix(base,vec3(.3,.14,.07),ru*.5);}
  // rain marks below sills, splash at the foot, shade under the eaves
  {float s0=texture2D(uNoise,vec2(m.x*.55+face,m.y*.02)).b,un=smoothstep(.24,.34,p.x)*smoothstep(.76,.66,p.x)*smoothstep(.0,.28,p.y)*(1.-step(.3,p.y));base*=1.-(.2*smoothstep(.45,.8,s0)+.16*un*smoothstep(.4,.7,s0))*mid;base*=mix(vec3(.66,.62,.56),vec3(1.),smoothstep(.1,2.4+nB.b*1.6,m.y));}
  vec3 r=vec3(dot(V,tn)/3.2,V.y/3.3,max(-dot(V,vWn),.02));vec2 lo=vec2(.22,.3),hi=vec2(.78,.84);
  vec2 A=smoothstep(lo-f,lo+f,p)*(1.-smoothstep(hi-f,hi+f,p));float w=A.x*A.y;vec2 tl=lo-.035,th=hi+.035;vec2 B=smoothstep(tl-f,tl+f,p)*(1.-smoothstep(th-f,th+f,p));
  float NL=dot(vWn,uA[0].xyz);vec2 so=vec2(dot(uA[0].xyz,tn)/3.2,uA[0].y/3.3)/max(NL,.12);
  base*=1.-.1*band(p.y,0.,.012,f.y);
  if(kind>2.5&&kind<3.5){ // glass between the windows too
    vec2 e=min(p,1.-p);float mul=max(1.-smoothstep(.012,.016+f.x,e.x),1.-smoothstep(.012,.016+f.y,min(e.y,abs(p.y-.86))));vec3 rf=reflect(V,vWn);float F=.14+.86*pow(1.-max(-dot(V,vWn),0.),4.);vec3 S=rf.y>0.?skyFull(normalize(rf+vec3(nB.b-.5,nA.b-.5,nB.b-.5)*.02),1.5):sky*.5;if(dist<170.&&GQ>0){vec4 h=townRay(vWp,rf,6.,1.5);S=mix(S,h.rgb,h.a)+h.rgb*(1.-h.a);}
    winE=(S*F+base*.12*sky)*(1.-mul)*(1.-w);base=mix(base*.1,base*.9,mul);sR=mix(.1,.6,mul);}
  else{float tr=B.x*B.y;vec2 e=min(p-tl,th-p)*vec2(3.2,3.3);base=mix(base,(kind>1.5?base*1.12:vec3(.78,.75,.68))*(.88+.2*nC.b),tr*.88);sG=mix(sG,-bevW(e,(p-tl)/(th-tl),.05)*.5*near,tr);}
  if(w>0.){
    vec2 q=clamp(p,lo,hi)+r.xy/r.z*.17;vec3 col=vec3(.6,.57,.51)*vColor*(q.y>hi.y?.4:q.y<lo.y?1.05:.7),em=vec3(0.);
    if(q.x>lo.x&&q.x<hi.x&&q.y>lo.y&&q.y<hi.y||far>.98){
      q=clamp(q,lo,hi);vec2 e=min(q-lo,hi-q);float fr=max(1.-smoothstep(.028-f.x,.028+f.x,e.x),1.-smoothstep(.03-f.y,.03+f.y,e.y));fr=max(fr,band(q.x,.5,.013,f.x));if(st>.33)fr=max(fr,band(q.y,st>.7?.57:.68,.012,f.y));
      vec3 paint=st<.3?vec3(.8,.78,.72):st<.6?vec3(.07,.14,.14):vec3(.3,.15,.09);if(kind>2.5)paint=vec3(.1,.12,.13);float lit=step(wh(key+3.3),kind>2.5?.44:.56)*nt,c=wh(key+11.);
      vec2 sq=q+so*.17;float sunIn=NL>.0?smoothstep(lo.x-.01,lo.x+.02,sq.x)*smoothstep(hi.x+.01,hi.x-.02,sq.x)*smoothstep(hi.y+.01,hi.y-.02,sq.y):0.;vec3 day=sky*.2*(1.-nt)+vec3(.012,.016,.024);
      vec3 R=room(q,r,key,lit,day);R=mix(R,vec3(.3,.26,.2)*day+vec3(1.,.66,.34)*lit*.95,far);
      float side=abs(q.x-.5)*2.,open=c<.55?.34+.3*wh(key+5.):9.;vec3 cloth=mix(vec3(.8,.76,.66),mix(vec3(.62,.24,.16),vec3(.2,.45,.42),step(.5,wh(key+2.))),step(.6,wh(key+8.)));float fold=.68+.32*sin(q.x*150.);vec3 tl2=vec3(1.,.66,.34)*lit*.95;float cu=step(open,side)*(1.-far);R=mix(R,cloth*fold*(sky*.34+tl2),cu);
      float bl=0.;if(c>.78){float by=.44+.3*wh(key+6.);bl=step(by,q.y)*(1.-far);R=mix(R,vec3(.75,.7,.6)*(.7+.3*step(.3,fract(q.y*42.)))*(sky*.34+tl2),bl);}
      winS=mix(vec3(.05),cloth*fold*.9,cu)+vec3(.6,.55,.45)*bl;winS*=uA[4].rgb*max(NL,0.)*.3183*sunIn*(1.-fr)*.75*w;
      vec3 rf=reflect(V,vWn);rf=normalize(rf+(vec3(wh(key+.5),wh(key+1.5),wh(key+2.5))-.5)*.03);vec3 S;if(dist<85.&&GQ>0){vec4 h=townRay(vWp,rf,5.,1.55);S=mix(rf.y>0.?skyFull(rf,1.):sky*.45,h.rgb,h.a)+h.rgb*(1.-h.a);}else{float az=atan(rf.x,rf.z)*9.,sk=.1+.22*wh(vec2(floor(az),4.));S=rf.y>sk?skyFull(rf,2.):sky*.4;}
      float sp=max(dot(rf,uA[0].xyz),0.);S+=uA[4].rgb*(pow(sp,1400.)*26.+pow(sp,80.)*.5)*uA[10].w;
      float F=.06+.86*pow(1.-max(-dot(V,vWn),0.),3.6);em=mix(R,S,F)*(1.-fr);col=paint*fr;sR=mix(.5,sR,fr);col*=mix(.5,1.,sunIn*step(0.,NL)+step(NL,0.)*.8);
    }else{float in_=smoothstep(.0,.17,abs(q.y-clamp(q.y,lo.y,hi.y))*3.3+abs(q.x-clamp(q.x,lo.x,hi.x))*3.2);col*=.55+.45*in_;}
    sG*=1.-w;base=mix(base,col,w);winE=mix(winE,em,w);
  }
  diffuseColor.rgb=base;
}`).replace('float band(', 'vec2 bevW(vec2 e,vec2 f,float w){return (1.-smoothstep(vec2(0.),vec2(w),e))*sign(f-.5);}\nfloat band(').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=winE;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\ntotalEmissiveRadiance+=winS*sunK;');
};
gfxHooks.push(q => { matWall.defines.TOWNSTEPS = q === LEVELS.low ? 4 : 8; matWall.needsUpdate = true; });
const matGlow = new T.MeshBasicMaterial({ vertexColors: true }); matGlow.onBeforeCompile = s => { share(s); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight*=uA[5].w>.5?2.6:mix(1.15,4.2,uA[0].w);\n#include <opaque_fragment>'); }; // lamps and screens, bright enough to glow
const matLamp = new T.MeshBasicMaterial({ vertexColors: true }); matLamp.onBeforeCompile = s => { share(s); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight*=mix(.5,4.4,uA[0].w);\n#include <opaque_fragment>'); }; // vehicle lamps: dull glass by day, lit at night
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.4, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();

const scene = new T.Scene(); scene.fog = new T.Fog('#cfe', 140, 800);
const WALLS = ['#f1ede4', '#9fc9b8', '#e9b44c', '#d9786a', '#7fa8b8', '#e6cfa8', '#c9d6cf', '#cf9a86'], TILES = ['#c4532d', '#a84427', '#d2683c', '#8f3d2a'], TOWER = ['#dfe3df', '#8fb0ab', '#c8b79c', '#5f7f82', '#b7c4c2', '#a56a55'];
const lamps = [];
let leafB = new Leaves(), palms = false; // leaves of the block being built; palms instead of pines by the sea
function pine(b, x, z, s = 1) { // umbrella pine, or a palm on the coast
  const lean = sr(-.06, .06); spick(['#3f6b45', '#4b7a49', '#37603f']); const turn = sr(6); palms ? palmTree(b, leafB, x, z, s) : stonePine(b, leafB, x, z, s, lean, turn); solid(x, z, .5, .5, 5);
}
function cypress(b, x, z, s = 1) { spick(['#2f5a40', '#386548']); cypressTree(b, leafB, x, z, s); solid(x, z, .5, .5, 5); }
// ---- building kit: small parts combined at random. Own random stream, so the city layout never shifts ----
let kseed = 4242; const kr = (a = 1, b) => { kseed = (kseed * 48271) % 2147483647; const r = kseed / 2147483647; return b === undefined ? r * a : a + r * (b - a); }, kpick = a => a[Math.floor(kr(a.length))];
const ROOF_KIT = [ // each sits on a flat roof at x,y,z within about 2.4 units
  (b, x, y, z) => { for (const [i, k] of [[-.7, -.7], [.7, -.7], [-.7, .7], [.7, .7]]) b.box(x + i, y, z + k, .14, 1.5, .14, '#4b4038'); b.geo(cyl(1.1, 1.1, 1.9, 10), x, y + 2.4, z, '#8a6b4c').geo(new T.ConeGeometry(1.25, .8, 10), x, y + 3.75, z, '#5d4634'); },
  (b, x, y, z) => { b.box(x, y, z, 1.8, 1.1, 1.3, '#c3c7c3').box(x, y + .2, z + .66, 1.4, .7, .05, '#4d5859').geo(cyl(.45, .45, .15, 10), x, y + 1.17, z, '#3b4546'); },
  (b, x, y, z) => { b.box(x, y, z, .16, 1.1, .16, '#555'); const g = new T.SphereGeometry(.95, 10, 5, 0, 7, 0, 1.1); b.geo(g, x, y + .75, z, '#e9ebe6', .9, kr(6)); },
  (b, x, y, z) => { for (const s of [-.6, .6]) b.geo(new T.BoxGeometry(2.2, .08, 1), x, y + .55, z + s, '#1f3f5c', .4); b.box(x, y, z, 2, .4, .1, '#888'); },
  (b, x, y, z) => { b.box(x, y, z, 2.3, .5, 1.5, '#8a6b4c'); for (const s of [-.7, 0, .7]) b.geo(ball(.52), x + s, y + .8, z, kpick(['#4b7a49', '#5b8a50', '#d9786a'])); },
  (b, x, y, z) => { b.geo(cyl(.28, .28, 1.5, 8), x, y + .75, z, '#a9b0ad').geo(ball(.42), x, y + 1.6, z, '#c3c7c3').geo(cyl(.2, .2, 1, 8), x + .8, y + .5, z + .4, '#a9b0ad'); }];
function dress(b, x, z, W, D, H, roof) {
  const y0 = .1, face = (s, k, w, t, dep, y, h, c, lift = 0) => k ? b.box(x + s * (W / 2 + dep / 2 + lift), y, z + t, dep, h, w, c) : b.box(x + t, y, z + s * (D / 2 + dep / 2 + lift), w, h, dep, c);
  for (const s of [-1, 1]) for (const k of [0, 1]) {
    const L = k ? D : W, bay = L / Math.max(1, Math.round(L / 3.2)), n = Math.round(L / bay), style = Math.floor(kr(5)), rail = kpick(['#2c3a3b', '#f4f2ec', '#8a6b4c']), col = Math.floor(kr(n));
    const t = (col + .5) * bay - L / 2, floors = Math.floor(H / 3.3 + .1);
    if (style < 2) for (let f = 1; f < Math.min(floors, 12); f++) { if (style && f % 2) continue; const y = y0 + f * 3.3; face(s, k, 2.6, t, 1, y, .14, '#d8d1c0'); { const k0 = b.k; b.k = 15; face(s, k, 2.6, t, .05, y + .14, .86, rail === '#8a6b4c' ? '#4a3a2c' : rail, .93); b.k = k0; } face(s, k, 2.66, t, .09, y + .98, .06, rail === '#8a6b4c' ? '#4a3a2c' : rail, .91); if (kr() < .3) face(s, k, 1.4, t, .35, y + .14, .5, kpick(['#5b8a50', '#d9786a', '#e9b44c']), .5); }
    if (style === 2) face(s, k, .16, -L / 2 + .3, .16, y0, H, '#5b6468');
    if (style === 3 && floors > 1) for (let f = 1; f < Math.min(floors, 9); f += 2) face(s, k, 1.1, t, .6, y0 + f * 3.3 - .1, .7, '#c3c7c3');
    if (style === 4 && floors > 2) face(s, k, .9, t, .3, y0 + 3.4, Math.min(H - 4, 6), kpick(['#e2562b', '#2f8f83', '#e9b44c', '#3e7fa0']), .25);
  }
  if (!roof) { for (const [i, k] of [[-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4]]) if (kr() < .7) { kpick(ROOF_KIT)(b, x + i * W, H + .5, z + k * D); solid(x + i * W, z + k * D, 1.8, 1.6, H + 2.4); } return; }
  const rise = Math.min(W, D) * .32, a = W > D, q = kr(-.32, .32); // pitched roofs get chimneys and dormers
  b.box(x + (a ? q * W : 1.2), H, z + (a ? 1.2 : q * D), .9, rise + 1.1, .9, '#a56a55').box(x + (a ? q * W : 1.2), H + rise + 1.1, z + (a ? 1.2 : q * D), 1.15, .2, 1.15, '#6b665e');
  if (kr() < .6) for (const s of [-1, 1]) { const u = a ? W * .2 * s : D * .27, v = a ? D * .27 : D * .2 * s, X = x + (a ? u : W * .27), Z = z + v; b.box(X, H + rise * .2, Z, 1.9, rise * .28 + 1.4, 1.9, '#f1ede4'); a ? b.box(X, H + rise * .4 + .3, Z + .97, 1.1, .9, .06, '#31454b') : b.box(X + .97, H + rise * .4 + .3, Z, .06, .9, 1.1, '#31454b'); b.gable(X, H + rise * .48 + 1.4, Z, 2, .7, 2, roof, '#f1ede4', !a); }
}
function sills(b, x, z, W, D, H, roof, door) { // stone sills under every window, and shutters on some pitched-roof houses
  const fl = Math.max(1, Math.round(H / 3.3)), h = H / fl, shut = roof && kr() < .5 ? kpick(['#2f6f68', '#3e6078', '#7c3f2c', '#4b5d52']) : 0;
  for (const k of [0, 1]) { const L = k ? D : W, n = Math.max(1, Math.round(L / 3.2)), bay = L / n; for (const s of [-1, 1]) for (let i = 0; i < n; i++) for (let f = 0; f < fl; f++) { if (!f && door.ax === k && door.s === s && door.i === i) continue; const t = (i + .5) * bay - L / 2, y = .1 + f * h, put = (o, w, yy, hh, dep, c) => k ? b.box(x + s * (W / 2 + dep / 2), yy, z + t + o, dep, hh, w, c) : b.box(x + t + o, yy, z + s * (D / 2 + dep / 2), w, hh, dep, c); put(0, bay * .68, y + h * .3 - .13, .11, .17, '#e4ddcc'); if (shut) for (const q of [-1, 1]) put(q * bay * .385, bay * .17, y + h * .3, h * .54, .06, shut); } }
}
const BUILDINGS = [], BUILT = {}; // every building can be entered; rooms.js fills them in
function register(o) { const B = { id: BUILDINGS.length, ...o }; BUILDINGS.push(B); const [a, c] = cellAt(B.x - 13, B.z - 13), [e, f] = cellAt(B.x + 13, B.z + 13); for (let i = a; i <= e; i++) for (let j = c; j <= f; j++) (BUILT[i + ',' + j] ||= []).push(B); return B; }
function doorFor(x, z, W, D, side) { // the front door faces the nearest street, centred on a window bay
  const [i, j] = cellAt(x, z), dx = x - cx(i), dz = z - cx(j), ax = side !== undefined ? 0 : Math.abs(dz) >= Math.abs(dx) * .9 ? 0 : 1, s = side || Math.sign(ax ? dx : dz) || 1, len = ax ? D : W, n = Math.max(1, Math.round(len / 3.2)), k = Math.floor(n / 2), t = (k + .5) * len / n - len / 2, out = (ax ? W : D) / 2;
  return { ax, s, i: k, t, col: kpick(['#1f5d57', '#8f2f35', '#3e6078', '#7a4a32', '#d99a2b', '#2c3a3b']), x: x + (ax ? s * (out + 1.15) : t), z: z + (ax ? t : s * (out + 1.15)), a: ax ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI };
}
function doorway(b, x, z, W, D, d, grand) { // stone surround, twin glazed doors, canopy, lamp and step
  const out = (d.ax ? W : D) / 2, p = (t, y, o, w, h, dep, c) => d.ax ? b.box(x + d.s * (out + o), y, z + d.t + t, dep, h, w, c) : b.box(x + d.t + t, y, z + d.s * (out + o), w, h, dep, c), wd = grand ? 1.3 : 1;
  p(0, .1, .12, 2.3 * wd, 2.98, .24, '#ddd5c3'); p(0, .14, .2, 1.56 * wd, 2.5, .1, '#23292b'); for (const q of [-1, 1]) { p(q * .37 * wd, .16, .25, .7 * wd, 2.42, .05, d.col); p(q * .37 * wd, 1.15, .28, .46 * wd, 1.2, .02, '#86a6aa'); p(q * .37 * wd, .34, .28, .46 * wd, .55, .02, '#' + new T.Color(d.col).multiplyScalar(.75).getHexString()); p(q * .08, 1.05, .3, .03, .28, .05, '#cdd2d0'); p(q * 1.02 * wd, .1, .2, .2, 2.75, .16, '#efe8d8'); }
  p(0, 2.95, .55, 2.5 * wd, .1, 1.1, d.col); p(0, 3.05, .55, 2.6 * wd, .05, 1.2, '#efe8d8'); p(0, .1, .62, 1.9 * wd, .1, .8, '#b9b1a0'); p(0, 2.78, .5, .3, .12, .3, '#ffe2ae');
}
function roofBits(b, B) { // stair hut and water tank, or a door in the upper storey
  const { x, z, W, D, H } = B; if (B.up) { const zz = z - B.up.W / 2; b.box(x + W * .2, H + .5, zz - .06, 1.1, 2.2, .14, '#1f5d57'); solid(x, z, B.up.W, B.up.W, H + B.up.h); B.exit = { x: x + W * .2, z: zz - 1.1, a: Math.PI }; return; }
  const X = x + W * .2, Z = z - D * .15; b.box(X, H + .5, Z, 2.4, 2.5, 2.4, '#c9c3b4').box(X, H + 3, Z, 2.7, .14, 2.7, '#8d8a82').box(X, H + .5, Z - 1.22, 1, 2.05, .06, '#1f5d57').box(X + .35, H + 1.5, Z - 1.27, .05, .16, .05, '#cdd2d0'); b.geo(cyl(1.1, 1.1, 2, 14), x - W * .22, H + 1.5, z + D * .2, '#b0633f').geo(new T.ConeGeometry(1.2, .5, 14), x - W * .22, H + 2.75, z + D * .2, '#8f4d30'); solid(X, Z, 2.4, 2.4, H + 3); solid(x - W * .22, z + D * .2, 1.8, 1.8, H + 2.6); B.exit = { x: X, z: Z - 2, a: Math.PI };
}
let det = null; const CELLS = []; // fine detail lives in its own mesh per block, drawn only nearby
const spotHash = (x, z) => { const v = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453); return v - Math.floor(v); }; // steady pick from a place, so looks never change the layout
function facadeOf(kind, H, roof, x, z) { const h = spotHash(x, z); if ((kind === 'd') || ('ya'.includes(kind) && roof)) return 5; if (kind === 'u') return 1; if ('cn'.includes(kind)) return 2; if (kind === 't') return h < .36 ? 3 : h < .68 ? 4 : h < .84 ? 1 : 2; return h < .2 ? 1 : h < .3 ? 2 : 0; }
function trims(b, x, z, W, D, H, roof, style, col) { // ledges, cornices, corner stones, pilasters, gutters and ridge tiles
  const fl = Math.max(1, Math.round(H / 3.3)), fh = H / fl, T1 = style === 3 ? '#3a4a50' : style === 4 ? '#b9b6ac' : style === 1 ? '#d8cfbd' : '#ece6d8', ring = (y, o, h, c) => b.box(x, y, z, W + o * 2, h, D + o * 2, c);
  if (style === 5) { ring(H - .25, .06, .35, '#5b6468'); } else if (style !== 3) { if (fl > 1) ring(.1 + fh - .1, .09, .2, T1); for (let f = 5; f < fl - 1; f += 4) ring(.1 + f * fh - .09, .07, .18, T1); }
  if (!roof) { ring(H - .5, .12, .22, T1); ring(H - .28, .2, .3, T1); } else if (style !== 5) ring(H - .16, .1, .26, T1);
  if (style < 3 && H < 18) for (const i of [-1, 1]) for (const k of [-1, 1]) b.box(x + i * (W / 2 - .2), .1, z + k * (D / 2 - .2), .46, H - .2, .46, T1);
  if (style === 4 || style === 3) for (const k of [0, 1]) { const L = k ? D : W, n = Math.max(1, Math.round(L / 3.2)), bay = L / n, w = style === 4 ? .34 : .1, d = style === 4 ? .24 : .12, c = style === 4 ? col : '#2f3b40'; for (const q of [-1, 1]) for (let i = 0; i <= n; i++) { const t = clamp(i * bay - L / 2, -L / 2 + w / 2, L / 2 - w / 2); k ? b.box(x + q * (W / 2 + d / 2), .1, z + t, d, H - .1, w, c) : b.box(x + t, .1, z + q * (D / 2 + d / 2), w, H - .1, d, c); } }
  if (roof) { const a = W > D, L = (a ? W : D) + 1.04, S = (a ? D : W) / 2, rise = Math.min(W, D) * .32; for (const q of [-1, 1]) { const o = q * (S + (a ? .06 : .56)), P = (t, y, l, h, w, c) => a ? b.box(x + t, y, z + o, l, h, w, c) : b.box(x + o, y, z + t, w, h, l, c); P(0, H - .04, L, .13, .14, '#4d5859'); for (const t of [-1, 1]) P(t * (L / 2 - .85), .1, .1, H - .1, .1, '#4d5859'); } limb(b, [[x - (a ? L / 2 : 0), H + .12 + rise, z - (a ? 0 : L / 2), .13], [x + (a ? L / 2 : 0), H + .12 + rise, z + (a ? 0 : L / 2), .13]], shadeOf(roof, .82), 6, 0); }
}
const shadeOf = (h, k) => '#' + new T.Color(h).multiplyScalar(k).getHexString();
function building(w, b, x, z, W, D, H, col, roof, o = {}) {
  const kind = cell(...cellAt(x, z)), style = facadeOf(kind, H, roof, x, z); if (style === 3) col = ['#5f8792', '#6f9a9c', '#4f6f80', '#7f8f94'][Math.floor(spotHash(z, x) * 4)]; w.k = 64 * style; w.box(x, .1, z, W, H, D, col, 3.2, '#8d8a82'); w.k = 0; solid(x, z, W, D, H); const door = doorFor(x, z, W, D, o.side), B = register({ x, z, W, D, H, roof: !!roof, kind, door, col, style });
  for (const s of [-1, 1]) b.box(x, .1, z + s * (D / 2 + .075), W + .3, .9, .15, '#6b665e').box(x + s * (W / 2 + .075), .1, z, .15, .9, D, '#6b665e'); dress(det, x, z, W, D, H, roof); if (H < 18) sills(det, x, z, W, D, H, roof, door); doorway(det, x, z, W, D, door, kind === 'c'); trims(b, x, z, W, D, H, roof, style, col);
  if (roof) b.gable(x, H + .1, z, W, Math.min(W, D) * .32, D, roof, col, W > D); else { b.box(x, H, z, W + .5, .5, D + .5, '#efeae0', 0, '#9a968c'); if (!o.late) roofBits(b, B); }
  if (kind === 'h' && style < 3 && spotHash(x + 7, z) < .3) { const ax = door.ax, s_ = door.s, L = ax ? D : W; climber(leafB, ax ? x : x + (door.t > 0 ? -1 : 1) * (L / 2 - 1.3), ax ? z + (door.t > 0 ? -1 : 1) * (L / 2 - 1.3) : z, ax, s_, 2.6, Math.min(H - .6, 3 + spotHash(z, x) * 5), (ax ? W : D) / 2); }
  return B;
}
// ---- street furniture ----
function lampPost(b, x, z, a, c) { const M = '#2c3a3b'; b.geo(cyl(.16, .2, .5, 8), x, .35, z, M).geo(cyl(.055, .09, 5.4, 8), x, 3.2, z, M).geo(cyl(.1, .1, .08, 8), x, 1.5, z, '#4b5d5c'); for (let k = 0; k < 4; k++) { const t0 = k / 4 * 1.5, t1 = (k + 1) / 4 * 1.5, y0 = 5.85 + Math.sin(t0) * .3, y1 = 5.85 + Math.sin(t1) * .3, m = (1 - Math.cos((t0 + t1) / 2)) * 1.0 + k * .24, r = Math.atan2(y1 - y0, .5); b.geo(new T.BoxGeometry(a ? .56 : .07, .07, c ? .56 : .07), x + a * (.2 + k * .47), (y0 + y1) / 2, z + c * (.2 + k * .47), M, c ? -c * r : 0, 0, a ? a * r : 0); } b.box(x + a * 1.9, 5.98, z + c * 1.9, .46 + Math.abs(a) * .4, .12, .46 + Math.abs(c) * .4, M); solid(x, z, .3, .3, 5); }
const STREET = { // drawn along x, facing +z; [width, depth, solid height, draw]
  bench: [1.9, .7, .9, (q) => { for (let k = 0; k < 4; k++) q.box(0, .44, -.18 + k * .13, 1.8, .04, .1, '#a97b4c'); for (let k = 0; k < 3; k++) q.box(0, .58 + k * .13, -.27 - k * .025, 1.8, .1, .035, '#a97b4c'); for (const s of [-1, 1]) q.box(s * .72, 0, -.02, .06, .44, .46, '#2c3a3b').box(s * .72, .44, -.3, .06, .5, .05, '#2c3a3b').box(s * .84, .62, -.02, .05, .04, .42, '#2c3a3b'); }],
  bin: [.6, .6, 1.1, q => q.geo(cyl(.24, .2, .8, 12), 0, .45, 0, '#1f5d57').geo(cyl(.26, .26, .06, 12), 0, .88, 0, '#cdd2d0').geo(cyl(.18, .18, .03, 12), 0, .92, 0, '#23292b')],
  post: [.6, .6, 1.5, q => q.box(0, 0, 0, .36, .5, .3, '#23292b').box(0, .5, 0, .52, .75, .42, '#e9b44c').geo(cyl(.21, .21, .52, 14, 1), 0, 1.25, 0, '#e9b44c', 0, 0, Math.PI / 2).box(0, 1.12, .215, .34, .04, .02, '#23292b').box(0, .75, .215, .24, .2, .01, '#f4f2ec')],
  planter: [2, .8, .9, q => { q.box(0, 0, 0, 1.9, .5, .7, '#b9b1a0').box(0, .5, 0, 1.7, .02, .5, '#3a2a20'); q.leaf = []; for (let k = 0; k < 7; k++) { const r = kr(.16, .26), o = kr(-.1, .1); q.leaf.push([-.72 + k * .24, .72, o, r * 1.15, k % 2 ? [kpick(['#6c9440', '#7da24a'])] : [kpick(['#d9786a', '#e9b44c', '#8f6cc0', '#f4f2ec']), '#6c9440']]); } }],
  bikes: [2, .9, .9, q => { for (let k = 0; k < 3; k++) q.geo(new T.TorusGeometry(.36, .025, 6, 14, Math.PI), -.65 + k * .65, .36, 0, '#cdd2d0', 0, Math.PI / 2).box(-.65 + k * .65, 0, .36, .05, .37, .05, '#cdd2d0').box(-.65 + k * .65, 0, -.36, .05, .37, .05, '#cdd2d0'); const c = kpick(['#e2562b', '#2f8f83', '#3e6f8f']), N = Math.PI / 2; for (const z of [-.5, .5]) q.geo(new T.TorusGeometry(.32, .022, 6, 20), -.32, .34, z, '#23292b', 0, N); for (const [y, z, l, r] of [[.6, 0, .62, 0], [.48, .2, .5, .7], [.47, -.22, .46, -.65], [.5, -.42, .36, .9]]) q.geo(new T.BoxGeometry(.035, .035, l), -.32, y, z, c, r); q.box(-.32, .78, -.2, .12, .05, .24, '#23292b').box(-.32, .92, .38, .44, .03, .03, '#23292b').box(-.32, .6, .4, .03, .33, .03, c); }],
  shelter: [3.4, 1.4, 2.5, q => { for (const s of [-1, 1]) q.box(s * 1.6, 0, -.55, .08, 2.4, .08, '#2c3a3b').box(s * 1.6, 0, .5, .08, 2.4, .08, '#2c3a3b').box(s * 1.6, .5, 0, .03, 1.6, .95, '#8fb0b2'); q.box(0, 2.4, 0, 3.5, .1, 1.5, '#1f5d57').box(0, .5, -.56, 3.1, 1.6, .03, '#8fb0b2').box(0, .45, -.35, 2.4, .06, .35, '#a97b4c').box(-1, 0, -.35, .06, .45, .3, '#2c3a3b').box(1, 0, -.35, .06, .45, .3, '#2c3a3b').box(1.1, .7, -.53, .7, 1.1, .03, '#f0b23e'); }],
  kiosk: [2.4, 2.2, 2.9, q => { const c = kpick(['#e2562b', '#2f8f83', '#3e6078']); q.geo(cyl(1.1, 1.1, 2.3, 8), 0, 1.15, 0, c).geo(cyl(1.12, 1.12, .1, 8), 0, 1, 0, '#efe8d8').geo(new T.ConeGeometry(1.55, .8, 8), 0, 2.7, 0, '#efe8d8').geo(ball(.14, 1), 0, 3.15, 0, '#e9b44c').box(0, 1.1, .98, 1.1, .85, .12, '#23292b').box(0, 1.04, 1.16, 1.3, .06, .4, '#a97b4c'); for (let k = 0; k < 6; k++) q.box(-.45 + k * .18, 1.1, 1.18, .13, .2, .02, kpick(['#f4f2ec', '#e9b44c', '#c9603a', '#8fb4c0'])); }],
  tables: [2.6, 1.6, .8, q => { for (const s of [-1, 1]) { q.geo(cyl(.36, .36, .04, 14), s * .75, .74, 0, '#f4f2ec').geo(cyl(.03, .03, .74, 6), s * .75, .37, 0, '#2c3a3b'); for (const v of [-1, 1]) q.box(s * .75, .42, v * .58, .4, .05, .38, '#2f6f68').box(s * .75, .46, v * .76, .4, .4, .04, '#2f6f68').box(s * .75, 0, v * .58, .3, .42, .3, '#2c3a3b'); } q.geo(cyl(.03, .03, 2.4, 6), 0, 1.2, 0, '#efe8d8').geo(new T.ConeGeometry(1.5, .55, 10), 0, 2.5, 0, kpick(['#e2562b', '#2f8f83', '#e9b44c'])); }] };
function furnish(b, name, x, z, a) { const [w, d, h, f] = STREET[name], q = new Build(); f(q); const c = Math.cos(a), s = Math.sin(a), turn = Math.abs(s) > .7; for (let k = 0; k < q.p.length; k += 3) { const i = q.p[k], j = q.p[k + 2], n = q.n[k], m = q.n[k + 2]; b.p.push(x + i * c + j * s, q.p[k + 1] + .14, z - i * s + j * c); b.n.push(n * c + m * s, q.n[k + 1], m * c - n * s); } b.c.push(...q.c); b.u.push(...q.u); solid(x, z, (turn ? d : w) * .9, (turn ? w : d) * .9, h); for (const [i, y, j, r, cols] of q.leaf || []) bush(leafB, x + i * c + j * s, y + .14, z - i * s + j * c, r, cols, 5); }
function street(b, X, Z, t) {
  for (const s of [-1, 1]) { b.box(X, .02, Z + s * 31.86, 64, .15, .28, '#e0dace').box(X + s * 31.86, .02, Z, .28, .15, 63.4, '#e0dace'); }
  const spots = t === 'h' ? [-9.1, 9.1] : t === 't' ? [0] : t === 'p' ? [-20, 20] : t === 'm' ? [] : t === 'g' || t === 'c' ? [-22] : [], pool = t === 't' ? ['kiosk', 'shelter', 'planter', 'planter', 'bench', 'tables', 'bikes'] : t === 'p' ? ['bench', 'bench', 'bin'] : ['bench', 'bin', 'planter', 'post', 'bikes', 'tables', 'planter', 'bench'];
  for (const v of spots) for (const s of [-1, 1]) for (const ax of [0, 1]) { if ((t === 'g' || t === 'c') && !ax && s > 0) continue; const n = kpick(pool), o = s * (t === 'h' ? 26.9 : 27); if (kr() < .9) furnish(b, n, X + (ax ? o : v), Z + (ax ? v : o), ax ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI); }
}
function crane(b, x, z) { const O = '#e2562b'; for (const i of [-1, 1]) for (const k of [-1, 1]) b.box(x + i * .5, .1, z + k * .5, .2, 23.6, .2, O); for (let y = 0; y < 11; y++) for (const q of [-1, 1]) { const s = y % 2 ? 1 : -1; b.geo(new T.BoxGeometry(.1, 2.36, .1), x, 1.3 + y * 2.13, z + q * .5, O, 0, 0, s * .44).geo(new T.BoxGeometry(.1, 2.36, .1), x + q * .5, 1.3 + y * 2.13, z, O, s * .44); } b.box(x, .1, z, 1.7, .9, 1.7, '#5b6468'); }
function parasol(b, x, y, z, r, c) { const n = 12; for (let k = 0; k < n; k++) { const a = k / n * 6.2832, e = (k + 1) / n * 6.2832, P = (t, q, h) => new T.Vector3(x + Math.sin(t) * q, y + h, z + Math.cos(t) * q), col = k % 2 ? '#f4f0e4' : c; b.quad(P(a, r, 0), P(e, r, 0), P(e, r * .5, .36), P(a, r * .5, .36), col).quad(P(a, r * .5, .36), P(e, r * .5, .36), P(e, .01, .58), P(a, .01, .58), col).quad(P(e, r, 0), P(a, r, 0), P(a, r * .5, .3), P(e, r * .5, .3), shadeOf(col, .6)).quad(P(e, r * .5, .3), P(a, r * .5, .3), P(a, .01, .5), P(e, .01, .5), shadeOf(col, .6)).quad(P(a, r, -.16), P(e, r, -.16), P(e, r, 0), P(a, r, 0), col).quad(P(e, r, -.16), P(a, r, -.16), P(a, r, 0), P(e, r, 0), shadeOf(col, .6)); } b.geo(ball(.07, 1), x, y + .62, z, '#e9b44c').geo(cyl(.03, .035, y + .5, 7), x, (y + .5) / 2, z, '#d8cfbd'); }
function lounger(b, x, y, z, ax, c = '#f4f2ec') { const P = (i, h, j, w, t, l, col, rx = 0) => b.geo(new T.BoxGeometry(ax ? l : w, t, ax ? w : l), x + (ax ? j : i), y + h, z + (ax ? i : j), col, ax ? 0 : rx, 0, ax ? -rx : 0); P(0, .28, .22, .68, .05, 1.4, '#a97b4c'); P(0, .345, .22, .62, .09, 1.36, c); P(0, .52, -.68, .68, .05, .72, '#a97b4c', .75); P(0, .59, -.66, .62, .09, .68, c, .75); for (const i of [-1, 1]) for (const j of [-.35, .8]) P(i * .28, .13, j, .05, .27, .05, '#8a6b4c'); }
function streetTrees(b, X, Z, t, i, j) { // one kind to a block, set in square pits along the kerb
  const kind = t === 'r' ? 'palm' : t === 't' ? 'broad' : gpick(['broad', 'broad', 'olive', 'cypress', 'none']); if (kind === 'none') return;
  for (const s of [-1, 1]) for (const ax of [0, 1]) for (const q of [-7.5, 7.5]) { if (gr() < .22) continue; const x = X + (ax ? s * 30.7 : q), z = Z + (ax ? q : s * 30.7); if (RAMPS.some(r => hyp(r.x - x, r.z - z) < 16)) continue; b.box(x, .13, z, 1.15, .04, 1.15, '#4a3a2c').box(x, .12, z, 1.3, .035, 1.3, '#6b6f70'); const k = gr(.86, 1.14); kind === 'palm' ? palmTree(b, leafB, x, z, k * .9) : kind === 'cypress' ? cypressTree(b, leafB, x, z, k * .8) : broadTree(b, leafB, x, z, kind === 'olive' ? k * .84 : k, kind === 'olive' ? OLIVE : BROAD); solid(x, z, .34, .34, 4); }
}
function awning(b, x, z, W, col, dir) { for (let k = 0; k < W; k++) b.geo(new T.BoxGeometry(1, .1, 1.7), x - W / 2 + k + .5, 3, z + dir * .8, k % 2 ? '#f4f2ec' : col, dir * .35); }

function packed(B) { // the same mesh in under half the memory
  const g = new T.BufferGeometry(), n = new Int8Array(B.n.length), c = new Uint8Array(B.c.length); for (let k = 0; k < n.length; k++) { n[k] = Math.round(B.n[k] * 127); c[k] = Math.round(clamp(B.c[k], 0, 1) * 255); } g.setAttribute('position', new T.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new T.BufferAttribute(n, 3, true)); g.setAttribute('color', new T.BufferAttribute(c, 3, true)); g.setAttribute('uv', new T.Float32BufferAttribute(B.u, 2)); return g;
}
function addCell(i, j, list, fine, leaves) { const e = { x: cx(i), z: cx(j), far: [], near: [] }; for (const [B, m] of list) if (B.p.length) { const o = new T.Mesh(packed(B), m); o.castShadow = o.receiveShadow = true; scene.add(o); e.far.push(o); } if (fine && fine.p.length) { const o = new T.Mesh(packed(fine), matPlain); o.castShadow = o.receiveShadow = true; scene.add(o); e.near.push(o); } if (leaves && (leaves.cards.length || leaves.p.length)) { const o = e.leaf = new T.Mesh(leaves.done(), matLeaf); o.customDepthMaterial = matLeafDepth; o.castShadow = o.receiveShadow = true; scene.add(o); } CELLS.push(e); }
let lawnT = 0; function cullCells(eye) { if (--lawnT < 0) { lawnT = 12; let on = false; for (let i = -3; i <= 3 && !on; i++) for (let j = -3; j <= 3; j++) if (grassAt(eye.x + i * 7, eye.z + j * 7)) { on = true; break; } grass.visible = on && gfx.q.grass > 0 && eye.y < 26; } // no lawn close by, no blades to draw
  for (const c of CELLS) { const d = hyp(c.x - eye.x, c.z - eye.z), a = d < gfx.q.reach, n = d < gfx.q.fine; for (const m of c.far) m.visible = a; for (const m of c.near) m.visible = n; if (c.leaf) { c.leaf.visible = a; const u = c.leaf.geometry.userData, k = d < 110 ? 1 : d < 240 ? .62 : .36; c.leaf.geometry.setDrawRange(0, u.strips + Math.floor((u.n - u.strips) * k * gfx.q.leaf / 6) * 6); c.leaf.castShadow = d < 200; } } }
function plane(b, x, z, a, col) { // a small invented prop plane
  const q = new Build(); q.geo(new T.CapsuleGeometry(.75, 5, 4, 12).rotateX(Math.PI / 2), 0, 1.5, 0, '#f1ede4').geo(cyl(.76, .76, .5, 12), 0, 1.5, 1.4, col, Math.PI / 2).box(0, 1.95, .6, 11, .12, 1.5, col).box(0, 1.6, -3, 3.8, .1, .9, col).box(0, 1.7, -3.1, .1, 1.5, .9, col).geo(ball(.62, 1), 0, 2, .8, '#31454b').geo(cyl(.2, .1, .5, 10), 0, 1.5, 3.4, '#23292b', Math.PI / 2).box(0, .5, 3.55, .14, 2, .05, '#23292b'); for (const [i, j] of [[-1.1, .9], [1.1, .9], [0, -2.8]]) q.box(i, .3, j, .08, 1, .08, '#8b9190').geo(cyl(.28, .28, .16, 12), i, .28, j, '#1c1f20', 0, 0, Math.PI / 2); stickOn(b, q, x, z, a); solid(x, z, 6.5, 6.5, 2.4);
}
function hull(b, x, z, a, col, s = 1) { const h = new T.Shape(); h.moveTo(-2, -6); h.lineTo(2, -6); h.lineTo(2.1, 2); h.quadraticCurveTo(1.6, 5.4, 0, 7); h.quadraticCurveTo(-1.6, 5.4, -2.1, 2); const q = new Build(), g = k => new T.ExtrudeGeometry(h, { depth: k, bevelEnabled: false }).rotateX(Math.PI / 2); q.geo(g(1.2).scale(.8, 1, .92), 0, 2.4, 0, '#7c3429').geo(g(1.6), 0, 4, 0, col).geo(g(.12).scale(1.04, 1, 1.02), 0, 4.1, 0, '#f1ede4').box(0, 4, -2.4, 2.6, 2, 3.4, '#f1ede4').box(0, 5, -2.4, 2.7, .6, 3.5, '#31454b').geo(cyl(.07, .1, 5, 6), 0, 6.4, 1.4, '#8a6b4c'); for (const i of [-1, 1]) for (const j of [-4, 0, 3.4]) q.box(i * 1.7, .1, j, .25, 2.4, .25, '#8a6b4c'); stickOn(b, q, x, z, a, s); solid(x, z, Math.abs(Math.sin(a)) > .7 ? 13 : 4.4, Math.abs(Math.sin(a)) > .7 ? 4.4 : 13, 6); }
function stickOn(b, q, x, z, a, s = 1) { const c = Math.cos(a), n = Math.sin(a); for (let k = 0; k < q.p.length; k += 3) { const i = q.p[k] * s, j = q.p[k + 2] * s, u = q.n[k], v = q.n[k + 2]; b.p.push(x + i * c + j * n, .14 + q.p[k + 1] * s, z - i * n + j * c); b.n.push(u * c + v * n, q.n[k + 1], v * c - u * n); } b.c.push(...q.c); b.u.push(...q.u); }
function newBlock(b, w, X, Z, t, i, j) { // the districts added around the old town
  const ground = (x, z, W, D, col, k, h = .05) => { b.k = k; b.box(x, .14, z, W, h, D, col); b.k = 0; }, far = [0, 1].map(() => 0);
  if (t === 'v') {
    ground(X, Z - 5, 56, 40, '#8a7350', 4); building(w, b, X - 12, Z + 21, 15, 11, 6.6, kpick(WALLS), kpick(TILES)); building(w, b, X + 14, Z + 21, 18, 11, 6.6, '#a5583c', '#5d4634'); pine(b, X + 1, Z + 23, .9);
    for (let r = 0; r < 8; r++) { const z = Z - 23 + r * 4.6; b.box(X, 1.15, z, 52, .03, .03, '#5d4634'); for (let k = 0; k < 14; k++) { const x = X - 26 + k * 4; b.box(x, .14, z, .1, 1.3, .1, '#6d4c33'); if (k < 13) { const vy = .95 + kr(-.08, .08), vc = kpick(['#7f9f4a', '#8bab52', '#6d9045']); for (let q = 0; q < 5; q++) bush(leafB, x + .5 + q * .78, vy + gr(-.05, .1), z, .5, [vc], 3); if (kr() < .5) det.geo(ball(.16, 0), x + kr(1, 3), .62, z + .45, '#5a2f5f'); } } solid(X, z, 52, .5, 1.3); }
  }
  if (t === 's') {
    ground(X, Z, 34, 24, '#6fa04e', 3); for (const s of [-1, 1]) { b.box(X + s * 16, .2, Z, .15, .02, 22, '#fff').box(X, .2, Z + s * 11, 32, .02, .15, '#fff'); b.box(X + s * 16.4, .14, Z, .1, 2.2, .1, '#fff').box(X + s * 16.4, 2.2, Z, .1, .1, 5, '#fff'); for (const q of [-1, 1]) b.box(X + s * 16.4, .14, Z + q * 2.5, .1, 2.1, .1, '#fff'); } b.box(X, .2, Z, .15, .02, 22, '#fff').geo(new T.TorusGeometry(3.4, .08, 4, 28).rotateX(Math.PI / 2), X, .2, Z, '#fff');
    for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) { const c = k % 2 ? '#e2562b' : '#f1ede4'; b.box(X, .14, Z + s * (14.2 + k * 1.3), 36, .7 + k * .75, 1.3, c); if (s < 0 || 1) b.box(X + s * (19.6 + k * 1.3), .14, Z, 1.3, .7 + k * .75, 24, c); } solid(X, Z + s * 17.4, 36, 7.6, 5); solid(X + s * 22.8, Z, 7.6, 24, 5); b.box(X, 8.4, Z + s * 18, 38, .3, 9, '#2f8f83'); for (let k = -2; k <= 2; k++) b.box(X + k * 9, .14, Z + s * 22, .4, 8.3, .4, '#cdd2d0'); for (const q of [-1, 1]) { b.geo(cyl(.25, .4, 19, 8), X + s * 26, 9.6, Z + q * 20, '#8b9190').box(X + s * 25.6, 18.6, Z + q * 19.6, 3.4, 1.8, .4, '#fff3d6'); solid(X + s * 26, Z + q * 20, .8, .8, 18); } }
    building(w, b, X, Z + 26.6 - 1.2, 20, 5.6, 6.6, '#efe7d3');
  }
  if (t === 'a') {
    ground(X, Z, 63, 62, '#9a9b96', 5); ground(X, Z + 10, 63, 16, '#55595b', 1, .06); for (let k = -28; k <= 28; k += 8) b.box(X + k, .2, Z + 10, 4, .02, .5, '#fff'); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) b.box(X + s * 27, .2, Z + 5 + k * 3.3, 6, .02, 1.4, '#fff');
    building(w, b, X - 14, Z - 18, 28, 18, 9.9, '#a9b5b1', '#5f7f82'); if (i % 2) building(w, b, X + 20, Z - 20, 9, 9, 16.5, '#efe7d3'); else plane(b, X + 19, Z - 19, .6, '#2f8f83'); for (const [x, z, a, c] of [[-20, 24, 2.4, '#e2562b'], [4, 25, 2.9, '#e9b44c'], [22, 10, Math.PI / 2, '#3e6f8f']]) plane(b, X + x, Z + z, a, c); b.box(X + 28, .14, Z + 24, .1, 6, .1, '#cdd2d0').geo(new T.ConeGeometry(.5, 2.6, 10, 1, true), X + 26.8, 6, Z + 24, '#e2562b', 0, 0, Math.PI / 2);
  }
  if (t === 'r') {
    building(w, b, X, Z - 20, 46, 13, 19.8, '#f1ede4'); building(w, b, X - 20.5, Z + 6, 13, 26, 13.2, '#e6cfa8'); ground(X + 9, Z + 8, 36, 28, '#e6d9bd', 2); b.box(X + 9, .16, Z + 8, 22, .28, 13, '#efe8d8'); b.k = 14; b.box(X + 9, .44, Z + 8, 20.6, .02, 11.6, '#3fb0b5'); b.k = 0; for (const q of [-1, 1]) b.box(X + 9 + q * .3, .44, Z + 13.6, .05, .9, .05, '#cdd2d0'); solid(X + 9, Z + 8, 21, 12, .5);
    for (let k = 0; k < 7; k++) { const x = X - 5 + k * 4.6, z = Z + 18.6, c = kpick(['#e2562b', '#f0b23e', '#2f8f83']); parasol(b, x, 2.5, z, 1.6, c); lounger(b, x + 1.15, .16, z, 0, '#f4f2ec'); } pine(b, X + 26, Z - 6); pine(b, X + 27, Z + 24, .9); pine(b, X - 8, Z + 26, .9);
  }
  if (t === 'n') {
    const S = '#a39a88', S2 = '#b5ab97'; ground(X, Z, 56, 56, '#93a066', 3); b.k = 17; for (const s of [-1, 1]) for (const ax of [0, 1]) for (const q of [-1, 1]) { const L = 21, o = q * 14.5, x = ax ? X + s * 25 : X + o, z = ax ? Z + o : Z + s * 25; b.box(x, .1, z, ax ? 2 : L, 6, ax ? L : 2, S); solid(x, z, ax ? 2 : L, ax ? L : 2, 6); for (let k = 0; k < 8; k++) b.box(ax ? x + s * .6 : x - L / 2 + 1.3 + k * 2.6, 6.1, ax ? z - L / 2 + 1.3 + k * 2.6 : z + s * .6, ax ? .7 : 1.4, .9, ax ? 1.4 : .7, S2); }
    for (const a of [-1, 1]) for (const c of [-1, 1]) { b.k = 17; b.geo(cyl(3.6, 4.1, 10, 22), X + a * 25, 5, Z + c * 25, S).geo(cyl(4, 4, .8, 22), X + a * 25, 10.2, Z + c * 25, S2); b.k = 6; b.geo(new T.ConeGeometry(4.4, 4.6, 22), X + a * 25, 12.9, Z + c * 25, '#a84427'); b.k = 0; for (let m = 0; m < 4; m++) { const q = m * 1.5708 + .785; b.geo(new T.BoxGeometry(.5, 1.5, .3), X + a * 25 + Math.sin(q) * 3.72, 6.6, Z + c * 25 + Math.cos(q) * 3.72, '#1b1f21', 0, q); } solid(X + a * 25, Z + c * 25, 7, 7, 11); }
    b.k = 0; building(w, b, X, Z - 4, 18, 15, 16.5, '#c2b69e'); for (const s of [-1, 1]) { b.geo(cyl(.28, .36, 2.6, 10), X + s * 14, 1, Z + 14, '#23292b', Math.PI / 2 - .15); for (const q of [-1, 1]) b.geo(cyl(.6, .6, .2, 12), X + s * 14 + q * .5, .7, Z + 13.4, '#5d4634', 0, 0, Math.PI / 2); solid(X + s * 14, Z + 14, 1.4, 2.6, 1.4); pine(b, X + s * 16, Z - 16, .8); }
  }
  if (t === 'o') {
    ground(X, Z, 64, 64, '#7d9a5c', 3); ground(X, Z, 5, 63, '#d6ccb4', 2, .07); ground(X, Z, 63, 5, '#d6ccb4', 2, .07); building(w, b, X, Z - 14, 20, 16, 6.6, '#f1ede4', 0, { side: 1, late: 1 }).exit = { x: X + 7.6, z: Z - 14, a: Math.PI / 2 };
    b.geo(cyl(7, 7, 2, 24), X, 8, Z - 14, '#dcd5c5').geo(new T.SphereGeometry(6.9, 24, 12, .16, Math.PI * 2 - .32, 0, Math.PI / 2), X, 9, Z - 14, '#8fa5a8').geo(cyl(.8, 1, 9, 14), X + 2.4, 13, Z - 11.8, '#23292b', .7, .8, 0); solid(X, Z - 14, 11, 11, 16); for (let k = 0; k < 12; k++) { const a = k * 2.4, d = 20 + k % 3 * 3, x = X + Math.sin(a) * d, z = Z + Math.cos(a) * d; if (Math.abs(x - X) < 5 || Math.abs(z - Z) < 5 || (Math.abs(x - X) < 13 && z < Z - 3)) continue; (k % 3 ? pine : cypress)(b, x, z, kr(.8, 1.2)); } for (const a of [-1, 1]) furnish(det, 'bench', X + a * 8, Z + 8, Math.PI); furnish(det, 'planter', X + 5, Z + 5, 0); furnish(det, 'planter', X - 5, Z + 5, 0);
  }
  if (t === 'u') {
    ground(X, Z + 2, 34, 30, '#7fa05c', 3); ground(X, Z + 2, 4, 34, '#d6ccb4', 2, .07); ground(X, Z + 2, 36, 4, '#d6ccb4', 2, .07); building(w, b, X, Z - 22, 42, 12, 13.2, '#a5583c', '#4b5d5c'); for (const s of [-1, 1]) building(w, b, X + s * 24, Z + 4, 11, 26, 9.9, '#b06a4c', '#4b5d5c'); building(w, b, X + 12, Z + 24, 8, 8, 23.1, '#b06a4c'); b.geo(new T.ConeGeometry(5.4, 6, 4), X + 12, 30, Z + 24, '#4b5d5c', 0, Math.PI / 4); for (const [x, z] of [[-10, -6], [10, -6], [-10, 11], [10, 10], [-14, 25]]) pine(b, X + x, Z + z, .85); for (const s of [-1, 1]) furnish(det, 'bench', X + s * 5, Z + 6, s * -Math.PI / 2);
  }
  if (t === 'y') {
    ground(X, Z, 63, 63, '#8b8a85', 5); if ((i + j) % 2) { building(w, b, X - 14, Z - 18, 30, 18, 9.9, '#9fb1ab', '#7c3f2c'); hull(b, X + 18, Z - 14, 0, '#2f8f83'); hull(b, X - 12, Z + 14, Math.PI / 2, '#e2562b'); hull(b, X + 16, Z + 18, Math.PI / 2, '#3e6f8f', .9); }
    else { building(w, b, X + 18, Z + 17, 20, 18, 6.6, '#c9d6cf', '#5f7f82'); hull(b, X - 17, Z + 12, 0, '#e9b44c', 1.15); hull(b, X + 2, Z - 18, Math.PI / 2, '#8f2f35', 1.1); for (const s of [-1, 1]) for (const q of [-1, 1]) { b.box(X - 17 + s * 6, .1, Z + 12 + q * 9, .9, 15, .9, '#e2562b'); solid(X - 17 + s * 6, Z + 12 + q * 9, .9, .9, 15); } for (const q of [-1, 1]) b.box(X - 17, 15, Z + 12 + q * 9, 14, 1.2, 1.2, '#e2562b'); b.box(X - 17, 16.2, Z + 12, 2, 1.2, 21, '#d24c24').box(X - 17, 13, Z + 12, 1.6, 2, 1.6, '#f4f2ec'); }
    for (let k = 0; k < 4; k++) { b.box(X + 27, .14 + k * .35, Z - 4, 2.2 - k * .3, .3, 7, k % 2 ? '#a97b4c' : '#b98d5e'); } solid(X + 27, Z - 4, 2.2, 7, 1.5);
  }
}
function buildCell(i, j) {
  const t = cell(i, j), X = cx(i), Z = cx(j); if (t === 'w') return;
  det = new Build(); leafB = new Leaves(); palms = 'brsa'.includes(t); const b = new Build(), w = new Build(), S = P - RW * 2;
  if (t === 'l') {
    b.geo(cyl(24, 27, 6, 28), X, -2.9, Z, '#3d3a3b'); b.k = 3; b.geo(cyl(21, 23, .3, 28), X, .12, Z, '#6e8257'); b.k = 0; for (let k = 0; k < 26; k++) { const a = k / 26 * 6.283, r = 25 + kr(-1, 1.6); if (Math.abs(a - 4.71) > .3) b.geo(ball(kr(1, 2.4), 0), X + Math.sin(a) * r, -.9, Z + Math.cos(a) * r, kpick(['#3d3a3b', '#4a4648', '#5b5659']), kr(3), kr(3)); }
    for (let k = 0; k < 7; k++) b.geo(new T.CylinderGeometry(3.3 - k * .22, 3.5 - k * .22, 4, 24, 1, true), X, 2 + k * 4, Z, k % 2 ? '#e2562b' : '#f5f2ea');
    b.geo(cyl(3, 3, .5, 14), X, 28.2, Z, '#2c3234').geo(cyl(1.5, 1.5, 2.4, 10), X, 29.6, Z, '#ffe7a8').geo(new T.ConeGeometry(2.3, 2, 12), X, 31.8, Z, '#e2562b'); solid(X, Z, 6.4, 6.4, 28); solid(X, Z, 2.4, 2.4, 32); for (let k = 0; k < 20; k++) { const a = k / 20 * 6.283; b.box(X + Math.sin(a) * 2.9, 28.4, Z + Math.cos(a) * 2.9, .06, .95, .06, '#2c3234').geo(new T.BoxGeometry(.94, .06, .05), X + Math.sin(a + .157) * 2.87, 29.35, Z + Math.cos(a + .157) * 2.87, '#2c3234', 0, a + .157); }
    { const d = { ax: 1, s: -1, i: 0, t: 0, col: '#1f5d57', x: X - 4.6, z: Z, a: -Math.PI / 2 }; register({ x: X, z: Z, W: 5, D: 5, H: 28, roof: false, kind: 'light', door: d, exit: { x: X + 2.2, z: Z, a: Math.PI / 2 } }); doorway(b, X, Z, 6.7, 6.7, d); }
    building(w, b, X + 10, Z + 6, 8, 6, 4, '#f1ede4', '#c4532d'); b.box(X - 26, -1, Z, 12, 1.25, 3, '#8a6b4c'); pine(b, X - 8, Z - 11); pine(b, X + 6, Z - 13, .8);
  } else if (t === 'b') {
    b.k = 4; b.box(X, -4, Z, P, 4.1, P, '#4b4442'); for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (cell(i + di, j + dj) !== 'w') continue; const v = (o, y, t) => new T.Vector3(X + (di ? di * (40 + o) : t), y, Z + (dj ? dj * (40 + o) : t)), pr = [[0, .1], [3, -.35], [7, -1.35], [13, -3.4]]; for (let k = 0; k < 3; k++) { const a = v(pr[k][0], pr[k][1], -40), c = v(pr[k][0], pr[k][1], 40), d = v(pr[k + 1][0], pr[k + 1][1], 40), e = v(pr[k + 1][0], pr[k + 1][1], -40), up = c.clone().sub(a).cross(e.clone().sub(a)).y > 0, col = ['#463f3d', '#3a3432', '#2c2827'][k]; up ? b.quad(a, c, d, e, col) : b.quad(a, e, d, c, col); } } b.k = 0;
    for (let k = 0; k < 7; k++) { const x = X + sr(-30, 30), z = Z + sr(-30, 30), c = spick(['#e2562b', '#f0b23e', '#2f8f83', '#f4f2ec']); if (RAMPS.some(r => hyp(r.x - x, r.z - z) < 20)) continue; parasol(b, x, 2.45, z, 1.75, c); lounger(b, x + 1.25, .1, z, 0, '#f4f2ec'); lounger(b, x - 1.1, .1, z + .2, 0, '#f4f2ec'); }
    for (let k = 0; k < 3; k++) pine(b, X + sr(-34, 34), Z + (sr() < .5 ? -1 : 1) * sr(28, 35), sr(.8, 1.1));
  } else {
    b.k = 'pvon'.includes(t) ? 3 : 'day'.includes(t) ? 5 : 2; b.box(X, -4, Z, S, 4.14, S, 'pvon'.includes(t) ? '#7d9a5c' : 'day'.includes(t) ? '#8b8a85' : '#c9c3b6');
    b.k = 2; if (!'day'.includes(t)) { const q = t === 'p' ? '#c9c3b6' : '#b1aa9b'; for (const s of [-1, 1]) { b.box(X, .1, Z + s * (S / 2 - 1.8), S, .06, 3.6, q); b.box(X + s * (S / 2 - 1.8), .1, Z, 3.6, .06, S, q); } }
    b.k = 0; street(det, X, Z, t); newBlock(b, w, X, Z, t, i, j);
    if (t === 'h') for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
      if (!a && !c) { pine(b, X, Z, 1.1); b.k = 3; b.box(X, .14, Z, 12, .05, 12, '#8aa365'); b.k = 0; continue; }
      const W = sr(12, 15.5), D = sr(12, 15.5), H = 3.3 * Math.floor(sr(2, 5)); building(w, b, X + a * 18.2, Z + c * 18.2, W, D, H, spick(WALLS), sr() < .82 ? spick(TILES) : 0);
      if (c && sr() < .45) awning(b, X + a * 18.2, Z + c * (18.2 + D / 2), Math.floor(W * .7), spick(['#e2562b', '#2f8f83', '#d99a2b']), c);
    }
    if (t === 't') for (const a of [-1, 1]) for (const c of [-1, 1]) {
      if (sr() < .16) { cypress(b, X + a * 13 - 4, Z + c * 13); cypress(b, X + a * 13 + 4, Z + c * 13); b.k = 3; b.box(X + a * 13, .14, Z + c * 13, 14, .05, 14, '#8aa365'); b.k = 0; continue; }
      const W = sr(17, 23), H = 3.3 * Math.floor(sr(7, 19)), col = spick(TOWER), B = building(w, b, X + a * 13.6, Z + c * 13.6, W, W, H, col, 0, { late: 1 });
      if (sr() < .7) { const h = 3.3 * Math.floor(sr(2, 6)); w.k = 64 * B.style; w.box(X + a * 13.6, H, Z + c * 13.6, W * .6, h, W * .6, B.col, 3.2, '#77736a'); w.k = 0; b.box(X + a * 13.6, H + h, Z + c * 13.6, W * .6 + .4, .4, W * .6 + .4, '#d8d1c0', 0, '#8d8a82'); MASTS.push([X + a * 13.6, H + h + 7.1, Z + c * 13.6]); B.up = { W: W * .6, h }; b.geo(cyl(.08, .15, 7, 5), X + a * 13.6, H + h + 3.5, Z + c * 13.6, '#ddd'); }
      roofBits(b, B);
    }
    if (t === 'p') {
      b.k = 2; b.box(X, .14, Z, 5, .05, S, '#d6ccb4').box(X, .14, Z, S, .05, 5, '#d6ccb4').geo(cyl(8, 8, .1, 28), X, .16, Z, '#d6ccb4'); b.k = 0; for (const a of [-1, 1]) for (const c of [-1, 1]) { furnish(b, 'planter', X + a * 6, Z + c * 6, 0); furnish(b, 'bench', X + a * 3.4, Z + c * 15, a * -Math.PI / 2); }
      for (let k = 0; k < 22; k++) { const x = X + sr(-26, 26), z = Z + sr(-26, 26); if (Math.abs(x - X) < 6 || Math.abs(z - Z) < 6) continue; (sr() < .65 ? pine : cypress)(b, x, z, sr(.8, 1.35)); }
    }
    if (t === 'm') {
      for (let a = -2; a <= 2; a++) for (const c of [-1, 1]) { const x = X + a * 11, z = Z + c * 15, k = spick(['#e2562b', '#2f8f83', '#d99a2b', '#3e7fa0']); b.box(x, .14, z, 6, 1, 2.6, '#8a6b4c').gable(x, 2.7, z, 6.6, .9, 3.4, k, k, true); for (const s of [-3, 3]) b.box(x + s, .1, z, .15, 2.6, .15, '#5d4634'); for (let m = -2; m <= 2; m++) b.geo(ball(.33), x + m, 1.35, z + .4, spick(['#e8862e', '#c43a2b', '#7da345', '#e8c53a'])); solid(x, z, 6, 2.6, 3); }
      for (const a of [-1, 1]) building(w, b, X + a * 14, Z - 25, 22, 9, 9.9, spick(WALLS), spick(TILES));
      b.geo(cyl(.4, .7, 9, 8), X + 26, 4.5, Z + 26, '#3d3a3b').geo(cyl(1.5, 1.5, .5, 16), X + 26, 9.6, Z + 26, '#f4f2ec', Math.PI / 2);
    }
    if (t === 'd') {
      const ramp = RAMPS.some(r => hyp(r.x - X, r.z - Z) < 30);
      if (sr() < .5 && !ramp) { building(w, b, X - 12, Z - 14, 32, 22, 9, '#a9b5b1', '#6d7f7f'); for (const s of [-1, 0, 1]) b.box(X - 12 + s * 9, .1, Z - 2.9, 6, 5, .3, '#e2562b'); }
      else if (!ramp) { for (const s of [-1, 1]) b.geo(cyl(7, 7, 11, 18), X - 16 + 0, 5.6, Z + s * 14, '#e8e3d6').geo(cyl(7.1, 7.1, 1, 18), X - 16, 9.6, Z + s * 14, '#2f8f83'), solid(X - 16, Z + s * 14, 11.5, 11.5, 11); }
      for (let k = 0; k < 7; k++) { const x = X + (k % 2 ? 23 : 15), z = Z - 24 + Math.floor(k / 2) * 14.5, n = Math.floor(sr(1, 4)); for (let q = 0; q < n; q++) { const c = spick(['#c4532d', '#2f8f83', '#d99a2b', '#3e6f8f', '#7b3f3a']); const y = .14 + q * 2.7; b.k = 13; b.box(x, y, z, 2.52, 2.6, 10.9, c); b.k = 0; for (const i of [-1, 1]) { for (const m of [-1, 1]) b.box(x + i * 1.24, y, z + m * 5.42, .16, 2.62, .16, shadeOf(c, .7)); b.box(x + i * 1.24, y, z, .12, .16, 10.9, shadeOf(c, .7)).box(x + i * 1.24, y + 2.48, z, .12, .14, 10.9, shadeOf(c, .7)).box(x, y + 2.48, z + i * 5.42, 2.5, .14, .12, shadeOf(c, .7)).box(x, y, z + i * 5.42, 2.5, .16, .12, shadeOf(c, .7)); for (const m of [-.9, -.35, .35, .9]) b.box(x + m, y + .2, z + i * 5.49, .05, 2.2, .05, '#c9ccca'); } } solid(x, z, 2.6, 11, n * 2.7); }
      if (i === 1) { for (const [a, c] of [[-26, -9], [-26, 9], [-14, -9], [-14, 9]]) if (ramp || a) crane(b, X + a, Z + c), solid(X + a, Z + c, 1, 1, 24); const O = '#e2562b'; for (const c of [-9, 9]) b.box(X - 20, 23.4, Z + c, 13, 1, .7, O).box(X - 20, 12, Z + c, 12, .5, .5, O); for (const a of [-26, -14]) b.box(X + a, 23.4, Z, .7, 1, 18, O); for (const q of [-1, 1]) { b.box(X - 30, 25, Z + q * 1.1, 56, .35, .35, '#d24c24').box(X - 30, 27, Z + q * .5, 56, .3, .3, '#d24c24'); for (let k = -13; k < 13; k++) b.geo(new T.BoxGeometry(.14, 2.9, .14), X - 30 + k * 2.1 + 1, 26.1, Z + q * .8, '#d24c24', q * -.28, 0, k % 2 ? .72 : -.72); } b.box(X - 8, 21, Z, 3.4, 2.7, 3, '#f4f2ec').box(X - 8, 21.9, Z + 1.51, 2.8, 1.2, .05, '#31454b').box(X - 6.28, 21.9, Z, .05, 1.2, 2.4, '#31454b').box(X - 8, 23.7, Z, 2, 1.4, 1, '#4d5859'); b.box(X - 38, 24.4, Z, 2.4, .7, 2.6, '#4d5859'); for (const q of [-1, 1]) b.box(X - 38 + q * .8, 11, Z, .05, 13.4, .05, '#23292b'); b.box(X - 38, 10.2, Z, 2.4, .8, .8, '#e9b44c'); }
    }
    if (t === 'g') {
      building(w, b, X, Z - 16, 34, 18, 6.6, '#9fc9b8', '#c4532d', { side: 1 }); b.k = 1; b.box(X, .14, Z + 8, 40, .05, 28, '#7b7e80'); b.k = 0;
      for (const s of [-10, 10]) { b.box(X + s, .1, Z - 6.9, 7, 4.4, .3, '#31454b'); for (let k = 0; k < 7; k++) b.box(X + s, .5 + k * .58, Z - 6.74, 6.8, .05, .04, '#4b626a'); } b.box(X, 5, Z - 6.6, 15, 1.6, .4, '#e2562b');
      for (let k = 0; k < 5; k++) b.geo(new T.TorusGeometry(.5, .2, 6, 12), X - 24, .4 + k * .4, Z + 12, '#26292b', Math.PI / 2); pine(b, X + 25, Z + 22); pine(b, X - 25, Z + 25, .8);
    }
    if (t === 'c') {
      building(w, b, X, Z - 13, 44, 24, 13.2, '#efe7d3', 0, { side: 1 }).exit = { x: X + 16, z: Z - 20, a: 0 }; b.k = 2; b.box(X, .1, Z + 2, 42, .06, 7, '#ddd3bb'); b.k = 0;
      for (let k = -4; k <= 4; k++) b.geo(cyl(.8, .9, 11, 10), X + k * 4.6, 6.3, Z + 2, '#f8f2e2').geo(cyl(1.05, 1.15, .5, 12), X + k * 4.6, .35, Z + 2, '#ddd3bb').geo(cyl(1.15, .85, .5, 12), X + k * 4.6, 11.6, Z + 2, '#ddd3bb'), solid(X + k * 4.6, Z + 2, 1.7, 1.7, 11); b.box(X, 11.8, Z + 1.5, 42, 1.4, 4, '#efe7d3').gable(X, 13.2, Z + 1.4, 42, 5, 4.4, '#2f8f83', '#efe7d3', false);
      const g = new T.SphereGeometry(8, 18, 9, 0, 7, 0, Math.PI / 2); b.geo(cyl(8.4, 8.4, 3, 18), X, 15, Z - 14, '#efe7d3').geo(g, X, 16.4, Z - 14, '#2f8f83').geo(cyl(.2, .4, 4, 6), X, 26, Z - 14, '#e9b44c'); solid(X, Z - 14, 13, 13, 24);
      cypress(b, X - 26, Z + 24); cypress(b, X + 26, Z + 24);
    }
    for (const s of [-1, 1]) for (const q of [-18, 18]) { const L = [[X + q, Z + s * (S / 2 - .8), 0, s], [X + s * (S / 2 - .8), Z + q, s, 0]]; lamps.push(...L); for (const l of L) lampPost(det, ...l); }
    if ('htmcur'.includes(t)) streetTrees(b, X, Z, t, i, j);
  }
  addCell(i, j, [[b, matPlain], [w, matWall]], det, leafB);
}
eachCell(buildCell);

{ // roads, bridges, ramps, rocks and harbour walls, one mesh per block
  const tiles = {}, tile = (i, j) => tiles[nk(i, j)] ||= { i, j, b: new Build() }; let b = tile(0, 0).b; const A = '#6b6f70', L = '#e9e4d4', at_ = (x, z) => { const [i, j] = cellAt(x, z); b = tile(clamp(i, I0, I1), clamp(j, I0, I1)).b; };
  const mark = (x, z, w, d) => { b.k = 10; b.box(x, 0, z, w, .02, d, L); b.k = 1; };
  const arrow = (x, z, dx, dz) => { const v = (f, s) => new T.Vector3(x + dx * f - dz * s, .012, z + dz * f + dx * s); b.quad(v(-1.5, -.09), v(-1.5, .09), v(.5, .09), v(.5, -.09), L).quad(v(.4, -.42), v(.4, .42), v(1.6, .001), v(1.6, -.001), L); };
  eachNode((i, j) => {
    const X = nx(i), Z = nx(j), a = adj[nk(i, j)]; if (!a || MID.has(i + ',' + j)) return; at_(X + 1, Z + 1); b.k = 1; const H = (q, e) => edgeH(q, e) && !SPAN.has('h' + [q, e]), V = (q, e) => edgeV(q, e) && !SPAN.has('v' + [q, e]);
    b.box(X, -4, Z, RW * 2, 4, RW * 2, A);
    if (H(i, j)) { b.box(X + P / 2, -4, Z, P - RW * 2, 4, RW * 2, A); b.k = 10; for (const s of [-1, 1]) b.box(X + P / 2, 0, Z + s * 7.3, P - 24, .012, .13, L); arrow(X + P - 19, Z + 3.9, 1, 0); arrow(X + 19, Z - 3.9, -1, 0); b.k = 1; for (let k = 14; k < P - 12; k += 7) mark(X + k + 1, Z, 3, .25); }
    if (V(i, j)) { b.box(X, -4, Z + P / 2, RW * 2, 4, P - RW * 2, A); b.k = 10; for (const s of [-1, 1]) b.box(X + s * 7.3, 0, Z + P / 2, .13, .012, P - 24, L); arrow(X - 3.9, Z + P - 19, 0, 1); arrow(X + 3.9, Z + 19, 0, -1); b.k = 1; for (let k = 14; k < P - 12; k += 7) mark(X, Z + k + 1, .25, 3); }
    if (a.length > 2) for (let k = -6; k <= 6; k += 2) for (const s of [-1, 1]) { if (H(s > 0 ? i : i - 1, j)) mark(X + s * 9.6, Z + k, 2.2, .9); if (V(i, s > 0 ? j : j - 1)) mark(X + k, Z + s * 9.6, .9, 2.2); }
    b.k = 0;
  });
  for (const B of BRIDGES) {
    const v = (l, y, t) => B.ax ? new T.Vector3(B.x + l, y, B.z + t) : new T.Vector3(B.x + t, y, B.z - l), box = (l, y, t, wl, h, wt, c) => B.ax ? b.box(B.x + l, y, B.z + t, wl, h, wt, c) : b.box(B.x + t, y, B.z - l, wt, h, wl, c), hy = t => 6.5 * (.5 + .5 * Math.cos(Math.PI * t / B.hl)), n = Math.round(B.hl);
    for (let k = 0; k < n; k++) {
      const z = -B.hl + k * B.hl * 2 / n, z1 = z + B.hl * 2 / n, h = hy(z), g = hy(z1), m = (z + z1) / 2, D = Math.abs(g - h); at_(B.ax ? B.x + 1 : B.x + m, B.ax ? B.z + m : B.z + 1); b.k = 1;
      b.quad(v(-8, g, z1), v(8, g, z1), v(8, h, z), v(-8, h, z), A); b.k = 0; b.quad(v(-8, h - 1, z), v(8, h - 1, z), v(8, g - 1, z1), v(-8, g - 1, z1), '#6b665e');
      for (const s of [-1, 1]) { box(s * 7.8, Math.min(h, g) - 1.2, m, .7, 1.45 + D, 2, '#cfc7b4'); box(s * 7.8, Math.max(h, g) + .78, m, .5, .12, 2.02, '#e4ddcc'); box(s * 7.8, Math.min(h, g) + .2, m, .24, .6 + D, .5, '#e4ddcc'); } if (k % 3 === 0) box(0, h - .12, m, .25, .2 + D / 2, 2, L);
      if (B.hl > 40 && k % 12 === 6) for (const s of [-1, 1]) { box(s * 7.8, Math.max(h, g) + .8, m, .16, 4.4, .16, '#2c3a3b'); box(s * 7, Math.max(h, g) + 5.1, m, 1.7, .1, .3, '#ffe2ae'); const q = v(s * 6.4, Math.max(h, g) + 5.05, m); BLAMPS.push([q.x, q.y, q.z]); }
    }
    for (const t of B.hl > 40 ? [-42, -14, 14, 42] : [-13, 13]) for (const s of [-1, 1]) { at_(B.ax ? B.x + 1 : B.x + t, B.ax ? B.z + t : B.z + 1); box(s * 7, -6, t, 2, hy(t) + 4.6, 2.4, '#b8b09d'); const q = v(s * 7.8, hy(t) + 1.6, t); b.geo(ball(.6), q.x, q.y, q.z, '#e9b44c'); }
  }
  for (const r of RAMPS) { at_(r.x, r.z); b.k = 0; const c = Math.cos(r.a), s = Math.sin(r.a), v = (a, y, f) => new T.Vector3(r.x + a * c + f * s, y, r.z - a * s + f * c); b.quad(v(-r.w, .1, 0), v(-r.w, r.h, r.l), v(r.w, r.h, r.l), v(r.w, .1, 0), '#e2562b').quad(v(r.w, 0, r.l), v(r.w, r.h, r.l), v(-r.w, r.h, r.l), v(-r.w, 0, r.l), '#7a4a35').quad(v(r.w, 0, 0), v(r.w, .1, 0), v(r.w, r.h, r.l), v(r.w, 0, r.l), '#8d5a42').quad(v(-r.w, 0, r.l), v(-r.w, r.h, r.l), v(-r.w, .1, 0), v(-r.w, 0, 0), '#8d5a42'); for (let k = 2; k < r.l - 1; k += 3) b.quad(v(-.8, .16 + k / r.l * r.h, k), v(0, .2 + (k + 1.4) / r.l * r.h, k + 1.4), v(0, .26 + (k + 2) / r.l * r.h, k + 2), v(.8, .16 + k / r.l * r.h, k), '#fff'); }
  for (let x = -EDGE; x < EDGE; x += 5) for (let z = -EDGE; z < EDGE; z += 5) if (cell(...cellAt(x, z)) === 'w' && !isLand(x, z) && hyp(x - LIGHT.x, z - LIGHT.z) > 30 && !(Math.abs(z) < 34) && [[4, 0], [-4, 0], [0, 4], [0, -4]].some(d => isLand(x + d[0], z + d[1])) && cell(...cellAt(x, z)) === 'w' && ![[8, 0], [-8, 0], [0, 8], [0, -8]].some(d => cell(...cellAt(x + d[0], z + d[1])) !== 'w') && sr() < .75) { at_(x, z); const s = sr(1, 2.6); b.geo(ball(s, 0), x + sr(-1, 1), -1.3, z + sr(-1, 1), spick(['#3d3a3b', '#4a4648', '#565155']), sr(3), sr(3)); }
  // harbour walls: coping, mooring bollards and tyres wherever a road meets the water
  for (const [i, j] of NODES) for (const s of [-1, 1]) for (const ax of [0, 1]) {
    if (!(ax ? edgeV(i, j) && !SPAN.has('v' + [i, j]) : edgeH(i, j) && !SPAN.has('h' + [i, j])) || cell(ax ? (s > 0 ? i : i - 1) : i, ax ? j : (s > 0 ? j : j - 1)) !== 'w') continue;
    const at = (t, o) => ax ? [nx(i) + s * o, nx(j) + t] : [nx(i) + t, nx(j) + s * o], put = (t, o, y, l, h, w, c) => { const [x, z] = at(t, o); ax ? b.box(x, y, z, w, h, l, c) : b.box(x, y, z, l, h, w, c); }; at_(...at(40, 0)); put(40, 7.75, -.6, 64, .78, .62, '#b9b1a0'); put(40, 8.02, -4, 64, 3.6, .1, '#7d786e');
    for (let t = 12; t < 70; t += 9) { const [x, z] = at(t, 7.7); b.geo(cyl(.13, .17, .5, 10), x, .42, z, '#23292b').geo(cyl(.21, .16, .14, 10), x, .72, z, '#23292b'); solid(x, z, .4, .4, .8); const [u, v] = at(t + 4.5, 8.14); b.geo(new T.TorusGeometry(.42, .14, 7, 14), u, -.75, v, '#1c1f20', 0, ax ? Math.PI / 2 : 0); }
  }
  for (const n of NODES) if (!MID.has(n.join())) at_(nx(n[0]) + 1, nx(n[1]) + 1), b.geo(cyl(.42, .42, .03, 14), nx(n[0]) + 2.6, .015, nx(n[1]) - 3.1, '#3b3f41');
  for (const k in tiles) addCell(tiles[k].i, tiles[k].j, [[tiles[k].b, matPlain]]);
}
const lampMat = new T.MeshBasicMaterial({ color: '#ffd89a' });
{ const bulbs = new T.InstancedMesh(new T.BoxGeometry(.52, .09, .52), lampMat, lamps.length), m = new T.Matrix4(); lamps.forEach(([x, z, a, c], k) => bulbs.setMatrixAt(k, m.makeTranslation(x + a * 1.9, 5.94, z + c * 1.9))); bulbs.frustumCulled = false; scene.add(bulbs); }

// ---- vehicles and people ----
const KINDS = {
  hatch: { n: 'Pocket Finch', L: 3.9, W: 1.8, acc: 13, max: 31, grip: 7.5, mass: 1, hp: 100 }, sport: { n: 'Kestrel GT', L: 4.4, W: 1.95, acc: 23, max: 48, grip: 8, mass: 1.1, hp: 110 },
  van: { n: 'Mule van', L: 5, W: 2.1, acc: 11, max: 27, grip: 6.5, mass: 1.7, hp: 160 }, truck: { n: 'Ox hauler', L: 6.8, W: 2.5, acc: 9, max: 25, grip: 6, mass: 3, hp: 240 },
  warden: { n: 'Warden cruiser', L: 4.6, W: 2, acc: 18, max: 39, grip: 7.6, mass: 1.35, hp: 150 }, boat: { n: 'Skiff', L: 6.4, W: 2.3, acc: 13, max: 29, grip: 1.7, mass: 1.3, hp: 160, boat: 1 } };
const matCar = new T.MeshStandardMaterial({ vertexColors: true, roughness: .4, metalness: .2, envMapIntensity: .8 });
// ---- paint: a colour layer under a clear lacquer. The lacquer reflects a small stand-in skyline ----
const phys = o => { const m = new T.MeshPhysicalMaterial({ vertexColors: true, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .9, ...o }); m.defines = { ...m.defines, TOWNSTEPS: 9 }; m.onBeforeCompile = s => carSkin(s); return m; };
// The lacquer mirrors the sky and the buildings that are really there, so the street slides over the bodywork as you drive.
function carSkin(s, glass) { share(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCl=position;');
  s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n' + TOWNRAY + `varying vec3 vCl;
vec3 streetMirror(vec3 o,vec3 r){if(uA[5].w>.5)return vec3(-1.);vec3 c=r.y>0.?skyFull(r,1.):mix(uA[6].rgb*.1,skyBase(vec3(r.x,0.,r.z)),smoothstep(-.14,0.,r.y));vec4 h=townRay(o,normalize(vec3(r.x,max(r.y,.015),r.z)),5.,1.52);c=mix(c,h.rgb,h.a*smoothstep(-.2,-.02,r.y))+h.rgb*(1.-h.a);float s=max(dot(r,uA[0].xyz),0.);return c;}`)
  .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
#ifdef USE_CLEARCOAT
{vec3 m=streetMirror(wPos,reflect(-geometryViewDir,geometryClearcoatNormal)*mat3(viewMatrix));if(m.x>=0.)clearcoatRadiance=m*mix(1.15,1.6,sunK);}
#endif`).replace('#include <color_fragment>', `#include <color_fragment>
{float d=smoothstep(.62,.16,vCl.y)*(.35+.65*texture2D(uNoise,vCl.zy*.55).b);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.145,.115),d*.34);}`); }
const FINISH = [['Clearcoat', 'Deep gloss lacquer', phys({ roughness: .5, metalness: 0 })], ['Metal flake', 'Glitter under the gloss', phys({ roughness: .34, metalness: .55 })], ['Pearl', 'Colour shifts with the angle', phys({ roughness: .3, metalness: .25, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [260, 260] })], ['Matte', 'No lacquer at all', phys({ roughness: .85, metalness: 0, clearcoat: 0, envMapIntensity: .5 })]];
FINISH[1][2].onBeforeCompile = s => { carSkin(s); // flakes tilt the base layer only, so the lacquer above stays smooth
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFl=position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFl;\nvec3 flk(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx)-.5;}').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nfloat flw=max(length(dFdx(vFl)),length(dFdy(vFl)));normal=normalize(normal+flk(floor(vFl*90.)+200.)*.34*(1.-smoothstep(.006,.03,flw)));');
};
const matGlass = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .04, metalness: 0, envMapIntensity: .75, transparent: true, depthWrite: false });
matGlass.defines = { ...matGlass.defines, TOWNSTEPS: 8 }; matGlass.onBeforeCompile = s => { carSkin(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `{vec3 m=streetMirror(wPos,reflect(-geometryViewDir,geometryNormal)*mat3(viewMatrix));if(m.x>=0.)radiance=m;}\n#include <lights_fragment_end>`).replace('#include <opaque_fragment>', '#include <opaque_fragment>\nfloat gl=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));float ga=clamp(.14+gl*.42,.14,.8);gl_FragColor=vec4(outgoingLight/max(ga,.3),ga);'); }; // clear, except where it catches the light
const GLASS = '#22343a';
function layers(g, col) { // sort triangles into paint, glass and trim so each gets its own material
  const C = new T.Color(col), G = new T.Color(GLASS), a = g.attributes, near = (k, c) => Math.abs(a.color.array[k] - c.r) + Math.abs(a.color.array[k + 1] - c.g) + Math.abs(a.color.array[k + 2] - c.b) < 1e-4, L = [[], [], []];
  for (let t = 0; t < a.position.count; t += 3) L[near(t * 3, C) ? 0 : near(t * 3, G) ? 1 : 2].push(t); const order = L.flat();
  for (const n of ['position', 'normal', 'color', 'uv']) { const s = a[n].itemSize * 3, src = a[n].array, dst = new Float32Array(src.length); order.forEach((t, k) => dst.set(src.subarray(t / 3 * s, t / 3 * s + s), k * s)); g.setAttribute(n, new T.BufferAttribute(dst, a[n].itemSize)); }
  let o = 0; L.forEach((l, k) => { if (l.length) g.addGroup(o, l.length * 3, k); o += l.length * 3; }); return g;
}
const PAINT = ['#e2562b', '#f0b23e', '#2f8f83', '#f4f2ec', '#3e6f8f', '#8f2f35', '#5b6468', '#a7c4b5', '#23292b'];
// ---- vehicle kit: one part per slot. Index 0 is always bare ----
const CARKIT = [
  ['Front', ['Stock', 'Bull bar', 'Rally lamps', 'Splitter'], [0, (b, d) => { for (const y of [.5, .85]) b.box(0, y, d.F + .28, d.W - .3, .09, .09, '#c9ccca'); for (const s of [-.55, .55]) b.box(s, .4, d.F + .22, .09, .75, .14, '#c9ccca'); }, (b, d) => { b.box(0, .42, d.F + .14, d.W - .3, .08, .2, '#23292b'); for (const s of [-.54, -.18, .18, .54]) b.geo(cyl(.16, .16, .14, 10), s, .62, d.F + .2, '#ffe9a8', Math.PI / 2); }, (b, d) => { b.box(0, .2, d.F + .12, d.W + .1, .06, .55, '#23292b'); for (const s of [-1, 1]) b.box(s * (d.W / 2 + .02), .2, d.F + .05, .05, .3, .5, '#e2562b'); }]],
  ['Roof', ['Stock', 'Loaded rack', 'Air scoop', 'Surfboards'], [0, (b, d) => { for (const s of [-1, 1]) b.box(s * d.w, d.y, d.m, .07, .25, d.l, '#23292b'); b.box(0, d.y + .16, d.m, d.w * 2, .06, d.l, '#23292b').box(-.3, d.y + .22, d.m + .2, .7, .42, .65, '#a97b4c').box(.36, d.y + .22, d.m - .1, .5, .3, .8, '#2f8f83').geo(cyl(.15, .15, .9, 8), -.1, d.y + .4, d.m - .5, '#e9b44c', 0, 0, Math.PI / 2); }, (b, d) => { b.box(0, d.y, d.m, .6, .26, .9, '#23292b').box(0, d.y + .05, d.m + .46, .48, .16, .03, '#e2562b'); }, (b, d) => { for (const [s, c] of [[-.32, '#f0b23e'], [.32, '#5fe0c8']]) { const g = ball(1, 2); g.scale(.27, .06, d.bl); b.geo(g, s, d.y + .2, d.m, c); } for (const s of [-.4, .4]) b.box(0, d.y, d.m + s, d.w * 2, .14, .08, '#23292b'); }]],
  ['Rear', ['Stock', 'High wing', 'Twin stacks', 'Spare wheel'], [0, (b, d) => { for (const s of [-.55, .55]) b.box(s, d.r, -d.F + .25, .07, .6, .2, '#23292b'); b.box(0, d.r + .6, -d.F + .15, d.W + .05, .07, .5, '#e2562b'); for (const s of [-1, 1]) b.box(s * (d.W / 2), d.r + .45, -d.F + .15, .05, .35, .55, '#23292b'); }, (b, d) => { for (const s of [-1, 1]) b.geo(cyl(.09, .09, 1.5, 8), s * (d.W / 2 - .12), d.r + .55, -d.F + .15, '#c9ccca', -.15); }, (b, d) => { b.geo(cyl(.36, .36, .22, 14), 0, .85, -d.F - .16, '#1f2224', Math.PI / 2).geo(cyl(.18, .18, .25, 8), 0, .85, -d.F - .16, '#c9ccca', Math.PI / 2); }]]];
CARKIT.push(['Sides', ['Stock', 'Armour plates', 'Side pipes', 'Pulse rails'], [0, (b, d) => { for (const s of [-1, 1]) for (const z of [-.62, 0, .62]) b.box(s * (d.W / 2 + .06), .42, z * d.F * .62, .09, .5, d.F * .34, '#7d8685').box(s * (d.W / 2 + .11), .62, z * d.F * .62, .04, .08, .08, '#23292b'); }, (b, d) => { for (const s of [-1, 1]) { b.geo(cyl(.09, .09, d.F * .95, 8), s * (d.W / 2 + .1), .34, 0, '#c9ccca', Math.PI / 2); for (const z of [.2, .5, .8]) b.geo(cyl(.05, .05, .3, 6), s * (d.W / 2 + .06), .46, z, '#c9ccca', 0, 0, s * .5); } }, (b, d) => { for (const s of [-1, 1]) { b.box(s * (d.W / 2 + .07), .5, 0, .09, .1, d.F * 1.05, '#23292b'); for (const z of [-.4, -.13, .13, .4]) b.box(s * (d.W / 2 + .13), .47, z * d.F, .07, .16, .22, '#8ff5e0'); } }]],
  ['Wheels', ['Stock', 'Big treads', 'Whitewalls', 'Drift slicks'], [0, () => { }, () => { }, () => { }]]);
// What each part does, as [label, {stat: multiplier}]. Stats: max, acc, grip, dmg (damage taken), mass; the rest are special.
const EFFECT = [[['Standard', {}], ['Hits harder, dents less', { mass: 1.5, dmg: .75 }], ['Far brighter at night', { lamp: 2.4 }], ['More grip', { grip: 1.25 }]],
  [['Standard', {}], ['Courier runs pay half again', { pay: 1.5, mass: 1.1 }], ['More pull', { acc: 1.2 }], ['Floats on water', { float: 1, max: .96 }]],
  [['Standard', {}], ['Much more grip, less top speed', { grip: 1.45, max: .96 }], ['More top speed', { max: 1.12 }], ['Slowly repairs itself', { heal: 2.5 }]],
  [['Standard', {}], ['Takes far less damage, heavier', { dmg: .5, mass: 1.3, acc: .93 }], ['More pull', { acc: 1.15 }], ['Pulse recharges twice as fast', { charge: 2 }]],
  [['Standard', {}], ['More pull and grip, slower', { acc: 1.18, grip: 1.15, max: .9 }], ['Pure style', {}], ['Slides on purpose', { grip: .42, max: 1.05 }]]];
function stats(kit) { const m = { max: 1, acc: 1, grip: 1, dmg: 1, mass: 1, lamp: 1, pay: 1, charge: 1, heal: 0, float: 0 }; kit.forEach((p, k) => { const e = EFFECT[k][p][1]; for (const n in e) m[n] = n === 'heal' || n === 'float' ? e[n] : m[n] * e[n]; }); return m; }
const randomFin = () => pick([0, 0, 0, 0, 0, 1, 1, 1, 2, 3]);
const randomKit = () => CARKIT.map(s => Math.random() < .3 ? 1 + Math.floor(rnd(3)) : 0);
