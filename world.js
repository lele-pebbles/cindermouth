// Cindermouth world: layout, geometry, sky, sea. Everything is generated from the MAP below.
const P = 80, RW = 8, T = THREE;               // block pitch, half road width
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
const hyp = Math.hypot, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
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

// ---- geometry builder with vertex colours ----
class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  quad(a, b, c, d, col, uw = 0, uh = 0) {
    const e = new T.Vector3().subVectors(b, a), f = new T.Vector3().subVectors(d, a), n = e.cross(f).normalize(), C = new T.Color(col);
    [[a, 0, 0], [b, uw, 0], [c, uw, uh], [a, 0, 0], [c, uw, uh], [d, 0, uh]].forEach(([v, s, t]) => { this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.c.push(C.r, C.g, C.b); this.u.push(s + (this.k || 0), t); });
    return this;
  }
  box(x, y, z, w, h, d, col, win = 0, top = col) {                // y is the base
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

const matPlain = new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 }); matPlain.defines = { ...matPlain.defines, USE_UV: '' };
// Surface patterns, chosen by the code a builder leaves in uv.x: 1 asphalt, 2 paving, 3 grass, 4 black sand, 5 concrete, 6 roof tiles, 7 boards, 8 floor tiles, 9 carpet.
matPlain.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp,vGn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGp=(modelMatrix*vec4(position,1.)).xyz;vGn=normalize(mat3(modelMatrix)*normal);');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vGp,vGn;float gh(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}`).replace('#include <color_fragment>', `#include <color_fragment>
{int code=int(floor(vUv.x+.5));if(code>0&&vGn.y>.25){vec2 p=vGp.xz;float fw=max(length(dFdx(p)),length(dFdy(p))),near=1.-smoothstep(.05,.35,fw),mid=1.-smoothstep(.3,1.6,fw);vec3 c=diffuseColor.rgb;
if(code==1){float a=gn(p*.3),b=gn(p*1.7);c*=.86+.2*a+.1*b*mid+(gh(floor(p*28.))-.5)*.16*near;float r=abs(gn(p*.55+gn(p*1.4)*1.3)-.5);c*=1.-.17*near*(1.-smoothstep(.002,.009,r))*smoothstep(.6,.72,gn(p*.12));vec2 q=floor(p/6.);if(gh(q+3.)<.09)c*=.84;}
else if(code==2){vec2 q=p/vec2(.95,.62);q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),f=fract(q);float g=min(min(f.x,1.-f.x)*.95,min(f.y,1.-f.y)*.62);c*=mix(1.,.93+.14*gh(i),mid);c*=1.-.3*mid*(1.-smoothstep(.012,.03+fw,g));c*=.94+.1*gn(p*.4);}
else if(code==3){c*=.74+.34*gn(p*.35)+.2*gn(p*1.9)*mid+.22*(gn(p*9.)-.3)*near;c=mix(c,c*vec3(1.25,1.12,.7),.5*gn(p*.13+9.));float d=gh(floor(p*3.));vec2 f=fract(p*3.)-.5;if(d>.965&&dot(f,f)<.03)c=mix(c,d>.985?vec3(.9,.8,.3):vec3(.85,.85,.8),near);}
else if(code==4){float w=sin(p.x*2.1+p.y*1.1+gn(p*.4)*7.);c*=.9+.09*w*mid+.16*gn(p*.6)+(gh(floor(p*40.))-.5)*.3*near;c+=step(.994,gh(floor(p*22.)))*near*.25;}
else if(code==5){vec2 f=abs(fract(p/5.)-.5)*5.;c*=1.-.28*mid*(1.-smoothstep(.02,.05+fw,2.5-max(f.x,f.y)));c*=.84+.24*gn(p*.25)+.08*gn(p*3.)*mid;}
else if(code==6){float t=abs(vGn.x)>abs(vGn.z)?p.y:p.x,v=vGp.y*2.7,r=floor(v),f=fract(v),u=t*3.1+.5*mod(r,2.),k=fract(u)-.5;float tw=1.-smoothstep(.1,.45,fwidth(u));c*=mix(1.,(.84+.3*gh(vec2(floor(u),r)))*(1.-.45*smoothstep(.42,.5,abs(k)))*(.72+.42*smoothstep(0.,.3,f+k*k*.7)),tw);c*=.93+.14*gn(p*.5);}
else if(code==7){float r=floor(p.y*6.),x=p.x*.5+gh(vec2(r,2.));float g=min(fract(p.y*6.),1.-fract(p.y*6.));c*=.82+.3*gh(vec2(r,floor(x)))+.1*gn(vec2(p.x*3.,p.y*40.));c*=1.-.45*(1.-smoothstep(.02,.07,g))*near;if(fract(x)<.006)c*=.6;}
else if(code==8){vec2 f=abs(fract(p*1.6)-.5),i=floor(p*1.6);c*=(.93+.1*gh(i))*(mod(i.x+i.y,2.)<1.?1.:.9);c*=1.-.25*near*smoothstep(.475,.49,max(f.x,f.y));}
else if(code==9){vec2 f=fract(p*.9)-.5;c*=.88+.12*gn(p*30.)*near+.14*step(abs(abs(f.x)+abs(f.y)-.33),.035);}
diffuseColor.rgb=c;}}`);
};
// Walls draw their own windows: each opening has a deep reveal, a frame and a furnished room behind the glass, traced per pixel.
const matWall = new T.MeshStandardMaterial({ vertexColors: true, roughness: .82 }); matWall.defines = { ...matWall.defines, USE_UV: '' };
matWall.onBeforeCompile = s => {
  for (const [k, u] of [['wTop', U.top], ['wHor', U.hor], ['wSun', U.sunc], ['wDir', U.dir], ['wNight', U.night]]) s.uniforms[k] = u;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp,vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=position;vWn=normal;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWp,vWn;uniform vec3 wTop,wHor,wSun,wDir;uniform float wNight;
float wh(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float band(float x,float c,float w,float f){return 1.-smoothstep(w-f,w+f,abs(x-c));}
vec3 room(vec2 q,vec3 r,vec2 k,float lit){ // q on the glass, r the ray (bays, floors, metres)
  float a=wh(k),b=wh(k+7.7),c=wh(k+19.1);vec3 wall=mix(mix(vec3(.62,.5,.36),vec3(.3,.45,.44),step(.4,a)),vec3(.58,.3,.22),step(.78,a));
  float D=3.2,tx=((r.x>0.?1.:0.)-q.x)/(abs(r.x)<1e-4?1e-4:r.x),ty=((r.y>0.?.93:.04)-q.y)/(abs(r.y)<1e-4?1e-4:r.y),tz=D/r.z,t=min(min(tx,ty),tz);vec3 h=vec3(q,0.)+r*t;vec3 o;
  if(t==tz){o=wall;vec2 p=abs(h.xy-vec2(.3+b*.4,.62))-vec2(.13,.1);if(max(p.x,p.y)<0.)o=max(p.x,p.y)>-.018?vec3(.14,.1,.07):mix(vec3(.75,.68,.5),vec3(.2,.42,.45),step(h.y,.58+.06*sin(h.x*22.+c*9.)));}
  else if(t==ty){o=r.y>0.?vec3(.72,.7,.65):mix(vec3(.32,.2,.12),vec3(.26,.16,.1),step(.5,fract(h.z*2.5)));}
  else o=wall*.78;o*=1.-.2*h.z/D;
  float tf=(1.3+c)/r.z;if(tf<t){vec2 f=q+r.xy*tf;float x=f.x-(.2+.6*b);if(a<.35){if(abs(x)<.26&&f.y<.3||abs(x)<.26&&f.y<.42&&fract(c*7.)<.5)o=mix(vec3(.5,.2,.13),vec3(.16,.33,.36),step(.5,c))*(f.y>.3?.8:1.);}else if(a<.7){if(abs(x)<.14&&f.y<.74){o=vec3(.24,.15,.09);vec2 g=vec2(x*16.,f.y*7.);if(fract(g.y)>.16)o=mix(vec3(.1),mix(vec3(.6,.25,.15),vec3(.2,.4,.45),wh(floor(g*vec2(2.,1.))+k)),step(fract(g.y),.75+.2*wh(floor(g*vec2(2.,1.)))));}}else{float l=length((f-vec2(.2+.6*b,.42))*vec2(1.,1.1));if(l<.13+.03*sin(atan(f.y-.42,x)*7.))o=vec3(.14,.3,.13);if(abs(x)<.05&&f.y<.3)o=vec3(.6,.33,.2);}}
  vec2 lp=q+r.xy*(1.6/r.z)-vec2(.5,.8);float bulb=smoothstep(.06,.045,length(lp));vec3 lamp=mix(vec3(1.,.72,.42),vec3(.85,.95,1.),step(.84,b));
  vec3 day=mix(vec3(.2),wHor*.42,.6)*(1.-wNight);return o*(day+lamp*lit*1.05+vec3(.015,.02,.03))+bulb*mix(vec3(.25)*(1.-wNight),lamp*2.2,lit);}`)
  .replace('#include <color_fragment>', `#include <color_fragment>
vec3 winE=vec3(0.);
if(abs(vWn.y)<.5&&vUv.x+vUv.y>0.){
  vec2 g=vUv*4.,id=floor(g),p=g-id,f=min(fwidth(g),vec2(.5));float far=smoothstep(.05,.22,max(f.x,f.y));vec3 V=normalize(vWp-cameraPosition),tn=vec3(vWn.z,0.,-vWn.x);
  float face=floor(dot(vWp,vWn)*2.+.25)+vWn.x*31.+vWn.z*57.;vec2 key=id+vec2(face,face*1.7);float st=wh(vec2(floor(vColor.r*91.),floor(vColor.b*77.)));
  vec3 r=vec3(dot(V,tn)/3.2,V.y/3.3,max(-dot(V,vWn),.02));vec2 lo=vec2(.22,.3),hi=vec2(.78,.84);
  vec2 A=smoothstep(lo-f,lo+f,p)*(1.-smoothstep(hi-f,hi+f,p));float m=A.x*A.y;vec2 tl=lo-.035,th=hi+.035;vec2 B=smoothstep(tl-f,tl+f,p)*(1.-smoothstep(th-f,th+f,p));
  diffuseColor.rgb*=1.-.07*band(p.y,0.,.012,f.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.79,.72),B.x*B.y*.85);
  if(m>0.){
    vec2 q=clamp(p,lo,hi)+r.xy/r.z*.17;vec3 col=vec3(.62,.59,.53)*vColor*(q.y>hi.y?.45:q.y<lo.y?1.05:.72),em=vec3(0.);
    if(q.x>lo.x&&q.x<hi.x&&q.y>lo.y&&q.y<hi.y||far>.98){
      q=clamp(q,lo,hi);vec2 e=min(q-lo,hi-q);float fr=max(1.-smoothstep(.028-f.x,.028+f.x,e.x),1.-smoothstep(.03-f.y,.03+f.y,e.y));fr=max(fr,band(q.x,.5,.013,f.x));if(st>.33)fr=max(fr,band(q.y,st>.7?.57:.68,.012,f.y));
      vec3 paint=st<.3?vec3(.86,.84,.78):st<.6?vec3(.12,.2,.2):vec3(.36,.2,.12);float lit=step(wh(key+3.3),.52)*wNight,c=wh(key+11.);
      vec3 R=room(q,r,key,lit);R=mix(R,vec3(.17,.15,.12)*(1.-wNight*.8)+vec3(1.,.72,.42)*lit*.42,far);
      float side=abs(q.x-.5)*2.,open=c<.55?.34+.3*wh(key+5.):9.;vec3 cloth=mix(vec3(.8,.76,.66),mix(vec3(.62,.24,.16),vec3(.2,.45,.42),step(.5,wh(key+2.))),step(.6,wh(key+8.)));vec3 cl=cloth*(.72+.28*sin(q.x*150.))*(wHor*.3*(1.-wNight)+vec3(1.,.72,.42)*lit*.55+.02);
      R=mix(R,cl,step(open,side)*(1.-far));if(c>.78){float bl=.44+.3*wh(key+6.);R=mix(R,vec3(.75,.7,.6)*(.7+.3*step(.3,fract(q.y*42.)))*(wHor*.3*(1.-wNight)+vec3(1.,.72,.42)*lit*.5+.02),step(bl,q.y)*(1.-far));}
      vec3 rf=reflect(V,vWn);float az=atan(rf.x,rf.z)*9.,sk=.1+.22*wh(vec2(floor(az),4.));vec3 S=rf.y>sk?mix(wHor,wTop,pow(max(rf.y,0.),.55))+wSun*pow(max(dot(rf,wDir),0.),220.)*2.:mix(wHor*.34,vec3(.16,.14,.12),.4)*(1.-wNight*.75);
      float F=.07+.8*pow(1.-max(-dot(V,vWn),0.),3.2);em=mix(R,S,F)*(1.-fr);col=paint*fr;
    }
    diffuseColor.rgb=mix(diffuseColor.rgb,col,m);winE=em*m;
  }
}`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=winE;');
};
const matGlow = new T.MeshBasicMaterial({ vertexColors: true });
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.4, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();

const scene = new T.Scene(); scene.fog = new T.Fog('#cfe', 140, 800);
const WALLS = ['#f1ede4', '#9fc9b8', '#e9b44c', '#d9786a', '#7fa8b8', '#e6cfa8', '#c9d6cf', '#cf9a86'], TILES = ['#c4532d', '#a84427', '#d2683c', '#8f3d2a'], TOWER = ['#dfe3df', '#8fb0ab', '#c8b79c', '#5f7f82', '#b7c4c2', '#a56a55'];
const lamps = [];
function pine(b, x, z, s = 1) {                                   // umbrella pine
  const lean = sr(-.06, .06); b.geo(cyl(.19 * s, .32 * s, 2.7 * s, 8), x, 1.3 * s, z, '#5d4634', 0, 0, lean).geo(cyl(.13 * s, .2 * s, 2.8 * s, 7), x - lean * 1.5, 3.7 * s, z, '#6b523c', 0, 0, -lean * 2); for (let k = 0; k < 4; k++) { const a = k * 1.57 + s * 9; b.geo(cyl(.05 * s, .1 * s, 2 * s, 5), x + Math.sin(a) * .75 * s, 4.75 * s, z + Math.cos(a) * .75 * s, '#5d4634', Math.cos(a) * .85, 0, -Math.sin(a) * .85); }
  const leaf = spick(['#3f6b45', '#4b7a49', '#37603f']), turn = sr(6), tint = [1, 1.18, .86, 1.3, 1.08]; [[0, 5.6, 0, 1.9], [1.35, 5.45, .5, 1.45], [-1.1, 5.4, .95, 1.5], [-.35, 5.5, -1.35, 1.5], [.25, 6.3, .1, 1.5]].forEach(([i, y, j, r], n) => { const g = ball(r * s, 1), p = g.attributes.position, c = Math.cos(turn), d = Math.sin(turn); for (let k = 0; k < p.count; k++) { const h = 1 + .13 * Math.sin(p.getX(k) * 5.1 + p.getZ(k) * 3.7 + n) * Math.cos(p.getY(k) * 4.3); p.setXYZ(k, p.getX(k) * h, p.getY(k) * h * .5, p.getZ(k) * h); } g.computeVertexNormals(); b.geo(g, x + (i * c + j * d) * s, y * s, z + (j * c - i * d) * s, '#' + new T.Color(leaf).multiplyScalar(tint[n]).getHexString()); });
  solid(x, z, .5, .5, 5);
}
function cypress(b, x, z, s = 1) { const c = spick(['#2f5a40', '#386548']); b.geo(cyl(.12, .16, 1, 6), x, .5, z, '#5d4634'); const g = new T.LatheGeometry([[.02, .55], [.5, .8], [.78, 1.7], [.86, 2.9], [.74, 4.3], [.52, 5.7], [.24, 6.9], [.02, 7.7]].map(q => new T.Vector2(q[0] * s, q[1] * s)), 11), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const h = 1 + .13 * Math.sin(p.getY(k) * 6.1 + Math.atan2(p.getX(k), p.getZ(k)) * 4 + x); p.setXYZ(k, p.getX(k) * h, p.getY(k), p.getZ(k) * h); } g.computeVertexNormals(); b.geo(g, x, 0, z, c, 0, x); solid(x, z, .5, .5, 5); }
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
    if (style < 2) for (let f = 1; f < Math.min(floors, 12); f++) { if (style && f % 2) continue; const y = y0 + f * 3.3; face(s, k, 2.6, t, 1, y, .14, '#d8d1c0'); face(s, k, 2.6, t, .07, y + .14, .8, rail, .93); if (kr() < .3) face(s, k, 1.4, t, .35, y + .14, .5, kpick(['#5b8a50', '#d9786a', '#e9b44c']), .5); }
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
function building(w, b, x, z, W, D, H, col, roof, o = {}) {
  w.box(x, .1, z, W, H, D, col, 3.2, '#8d8a82'); solid(x, z, W, D, H); const kind = cell(...cellAt(x, z)), door = doorFor(x, z, W, D, o.side), B = register({ x, z, W, D, H, roof: !!roof, kind, door });
  for (const s of [-1, 1]) b.box(x, .1, z + s * (D / 2 + .075), W + .3, .9, .15, '#6b665e').box(x + s * (W / 2 + .075), .1, z, .15, .9, D, '#6b665e'); dress(det, x, z, W, D, H, roof); if (H < 18) sills(det, x, z, W, D, H, roof, door); doorway(det, x, z, W, D, door, kind === 'c');
  if (roof) b.gable(x, H + .1, z, W, Math.min(W, D) * .32, D, roof, col, W > D); else { b.box(x, H, z, W + .5, .5, D + .5, '#efeae0', 0, '#9a968c'); if (!o.late) roofBits(b, B); }
  return B;
}
// ---- street furniture ----
function lampPost(b, x, z, a, c) { const M = '#2c3a3b'; b.geo(cyl(.16, .2, .5, 8), x, .35, z, M).geo(cyl(.055, .09, 5.4, 8), x, 3.2, z, M).geo(cyl(.1, .1, .08, 8), x, 1.5, z, '#4b5d5c'); for (let k = 0; k < 4; k++) { const t0 = k / 4 * 1.5, t1 = (k + 1) / 4 * 1.5, y0 = 5.85 + Math.sin(t0) * .3, y1 = 5.85 + Math.sin(t1) * .3, m = (1 - Math.cos((t0 + t1) / 2)) * 1.0 + k * .24, r = Math.atan2(y1 - y0, .5); b.geo(new T.BoxGeometry(a ? .56 : .07, .07, c ? .56 : .07), x + a * (.2 + k * .47), (y0 + y1) / 2, z + c * (.2 + k * .47), M, c ? -c * r : 0, 0, a ? a * r : 0); } b.box(x + a * 1.9, 5.98, z + c * 1.9, .46 + Math.abs(a) * .4, .12, .46 + Math.abs(c) * .4, M); solid(x, z, .3, .3, 5); }
const STREET = { // drawn along x, facing +z; [width, depth, solid height, draw]
  bench: [1.9, .7, .9, (q) => { for (let k = 0; k < 4; k++) q.box(0, .44, -.18 + k * .13, 1.8, .04, .1, '#a97b4c'); for (let k = 0; k < 3; k++) q.box(0, .58 + k * .13, -.27 - k * .025, 1.8, .1, .035, '#a97b4c'); for (const s of [-1, 1]) q.box(s * .72, 0, -.02, .06, .44, .46, '#2c3a3b').box(s * .72, .44, -.3, .06, .5, .05, '#2c3a3b').box(s * .84, .62, -.02, .05, .04, .42, '#2c3a3b'); }],
  bin: [.6, .6, 1.1, q => q.geo(cyl(.24, .2, .8, 12), 0, .45, 0, '#1f5d57').geo(cyl(.26, .26, .06, 12), 0, .88, 0, '#cdd2d0').geo(cyl(.18, .18, .03, 12), 0, .92, 0, '#23292b')],
  post: [.6, .6, 1.5, q => q.box(0, 0, 0, .36, .5, .3, '#23292b').box(0, .5, 0, .52, .75, .42, '#e9b44c').geo(cyl(.21, .21, .52, 14, 1), 0, 1.25, 0, '#e9b44c', 0, 0, Math.PI / 2).box(0, 1.12, .215, .34, .04, .02, '#23292b').box(0, .75, .215, .24, .2, .01, '#f4f2ec')],
  planter: [2, .8, .9, q => { q.box(0, 0, 0, 1.9, .5, .7, '#b9b1a0').box(0, .5, 0, 1.7, .02, .5, '#3a2a20'); for (let k = 0; k < 7; k++) q.geo(ball(kr(.16, .26), 1), -.72 + k * .24, .66, kr(-.1, .1), k % 2 ? kpick(['#4b7a49', '#5b8a50']) : kpick(['#d9786a', '#e9b44c', '#7a5fa0', '#f4f2ec'])); }],
  bikes: [2, .9, .9, q => { for (let k = 0; k < 3; k++) q.geo(new T.TorusGeometry(.36, .025, 6, 14, Math.PI), -.65 + k * .65, .36, 0, '#cdd2d0', 0, Math.PI / 2).box(-.65 + k * .65, 0, .36, .05, .37, .05, '#cdd2d0').box(-.65 + k * .65, 0, -.36, .05, .37, .05, '#cdd2d0'); const c = kpick(['#e2562b', '#2f8f83', '#3e6f8f']), N = Math.PI / 2; for (const z of [-.5, .5]) q.geo(new T.TorusGeometry(.32, .022, 6, 20), -.32, .34, z, '#23292b', 0, N); for (const [y, z, l, r] of [[.6, 0, .62, 0], [.48, .2, .5, .7], [.47, -.22, .46, -.65], [.5, -.42, .36, .9]]) q.geo(new T.BoxGeometry(.035, .035, l), -.32, y, z, c, r); q.box(-.32, .78, -.2, .12, .05, .24, '#23292b').box(-.32, .92, .38, .44, .03, .03, '#23292b').box(-.32, .6, .4, .03, .33, .03, c); }],
  shelter: [3.4, 1.4, 2.5, q => { for (const s of [-1, 1]) q.box(s * 1.6, 0, -.55, .08, 2.4, .08, '#2c3a3b').box(s * 1.6, 0, .5, .08, 2.4, .08, '#2c3a3b').box(s * 1.6, .5, 0, .03, 1.6, .95, '#8fb0b2'); q.box(0, 2.4, 0, 3.5, .1, 1.5, '#1f5d57').box(0, .5, -.56, 3.1, 1.6, .03, '#8fb0b2').box(0, .45, -.35, 2.4, .06, .35, '#a97b4c').box(-1, 0, -.35, .06, .45, .3, '#2c3a3b').box(1, 0, -.35, .06, .45, .3, '#2c3a3b').box(1.1, .7, -.53, .7, 1.1, .03, '#f0b23e'); }],
  kiosk: [2.4, 2.2, 2.9, q => { const c = kpick(['#e2562b', '#2f8f83', '#3e6078']); q.geo(cyl(1.1, 1.1, 2.3, 8), 0, 1.15, 0, c).geo(cyl(1.12, 1.12, .1, 8), 0, 1, 0, '#efe8d8').geo(new T.ConeGeometry(1.55, .8, 8), 0, 2.7, 0, '#efe8d8').geo(ball(.14, 1), 0, 3.15, 0, '#e9b44c').box(0, 1.1, .98, 1.1, .85, .12, '#23292b').box(0, 1.04, 1.16, 1.3, .06, .4, '#a97b4c'); for (let k = 0; k < 6; k++) q.box(-.45 + k * .18, 1.1, 1.18, .13, .2, .02, kpick(['#f4f2ec', '#e9b44c', '#c9603a', '#8fb4c0'])); }],
  tables: [2.6, 1.6, .8, q => { for (const s of [-1, 1]) { q.geo(cyl(.36, .36, .04, 14), s * .75, .74, 0, '#f4f2ec').geo(cyl(.03, .03, .74, 6), s * .75, .37, 0, '#2c3a3b'); for (const v of [-1, 1]) q.box(s * .75, .42, v * .58, .4, .05, .38, '#2f6f68').box(s * .75, .46, v * .76, .4, .4, .04, '#2f6f68').box(s * .75, 0, v * .58, .3, .42, .3, '#2c3a3b'); } q.geo(cyl(.03, .03, 2.4, 6), 0, 1.2, 0, '#efe8d8').geo(new T.ConeGeometry(1.5, .55, 10), 0, 2.5, 0, kpick(['#e2562b', '#2f8f83', '#e9b44c'])); }] };
function furnish(b, name, x, z, a) { const [w, d, h, f] = STREET[name], q = new Build(); f(q); const c = Math.cos(a), s = Math.sin(a), turn = Math.abs(s) > .7; for (let k = 0; k < q.p.length; k += 3) { const i = q.p[k], j = q.p[k + 2], n = q.n[k], m = q.n[k + 2]; b.p.push(x + i * c + j * s, q.p[k + 1] + .14, z - i * s + j * c); b.n.push(n * c + m * s, q.n[k + 1], m * c - n * s); } b.c.push(...q.c); b.u.push(...q.u); solid(x, z, (turn ? d : w) * .9, (turn ? w : d) * .9, h); }
function street(b, X, Z, t) {
  for (const s of [-1, 1]) { b.box(X, .02, Z + s * 31.86, 64, .15, .28, '#e0dace').box(X + s * 31.86, .02, Z, .28, .15, 63.4, '#e0dace'); }
  const spots = t === 'h' ? [-9.1, 9.1] : t === 't' ? [0] : t === 'p' ? [-20, 20] : t === 'm' ? [] : t === 'g' || t === 'c' ? [-22] : [], pool = t === 't' ? ['kiosk', 'shelter', 'planter', 'planter', 'bench', 'tables', 'bikes'] : t === 'p' ? ['bench', 'bench', 'bin'] : ['bench', 'bin', 'planter', 'post', 'bikes', 'tables', 'planter', 'bench'];
  for (const v of spots) for (const s of [-1, 1]) for (const ax of [0, 1]) { if ((t === 'g' || t === 'c') && !ax && s > 0) continue; const n = kpick(pool), o = s * (t === 'h' ? 26.9 : 27); if (kr() < .9) furnish(b, n, X + (ax ? o : v), Z + (ax ? v : o), ax ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI); }
}
function awning(b, x, z, W, col, dir) { for (let k = 0; k < W; k++) b.geo(new T.BoxGeometry(1, .1, 1.7), x - W / 2 + k + .5, 3, z + dir * .8, k % 2 ? '#f4f2ec' : col, dir * .35); }

function packed(B) { // the same mesh in under half the memory
  const g = new T.BufferGeometry(), n = new Int8Array(B.n.length), c = new Uint8Array(B.c.length); for (let k = 0; k < n.length; k++) { n[k] = Math.round(B.n[k] * 127); c[k] = Math.round(clamp(B.c[k], 0, 1) * 255); } g.setAttribute('position', new T.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new T.BufferAttribute(n, 3, true)); g.setAttribute('color', new T.BufferAttribute(c, 3, true)); g.setAttribute('uv', new T.Float32BufferAttribute(B.u, 2)); return g;
}
function addCell(i, j, list, fine) { const e = { x: cx(i), z: cx(j), far: [], near: [] }; for (const [B, m] of list) if (B.p.length) { const o = new T.Mesh(packed(B), m); o.castShadow = o.receiveShadow = true; scene.add(o); e.far.push(o); } if (fine && fine.p.length) { const o = new T.Mesh(packed(fine), matPlain); o.castShadow = o.receiveShadow = true; scene.add(o); e.near.push(o); } CELLS.push(e); }
function cullCells(eye) { for (const c of CELLS) { const d = hyp(c.x - eye.x, c.z - eye.z), a = d < 800, n = d < 270; for (const m of c.far) m.visible = a; for (const m of c.near) m.visible = n; } }
function plane(b, x, z, a, col) { // a small invented prop plane
  const q = new Build(); q.geo(new T.CapsuleGeometry(.75, 5, 4, 12).rotateX(Math.PI / 2), 0, 1.5, 0, '#f1ede4').geo(cyl(.76, .76, .5, 12), 0, 1.5, 1.4, col, Math.PI / 2).box(0, 1.95, .6, 11, .12, 1.5, col).box(0, 1.6, -3, 3.8, .1, .9, col).box(0, 1.7, -3.1, .1, 1.5, .9, col).geo(ball(.62, 1), 0, 2, .8, '#31454b').geo(cyl(.2, .1, .5, 10), 0, 1.5, 3.4, '#23292b', Math.PI / 2).box(0, .5, 3.55, .14, 2, .05, '#23292b'); for (const [i, j] of [[-1.1, .9], [1.1, .9], [0, -2.8]]) q.box(i, .3, j, .08, 1, .08, '#8b9190').geo(cyl(.28, .28, .16, 12), i, .28, j, '#1c1f20', 0, 0, Math.PI / 2); stickOn(b, q, x, z, a); solid(x, z, 6.5, 6.5, 2.4);
}
function hull(b, x, z, a, col, s = 1) { const h = new T.Shape(); h.moveTo(-2, -6); h.lineTo(2, -6); h.lineTo(2.1, 2); h.quadraticCurveTo(1.6, 5.4, 0, 7); h.quadraticCurveTo(-1.6, 5.4, -2.1, 2); const q = new Build(), g = k => new T.ExtrudeGeometry(h, { depth: k, bevelEnabled: false }).rotateX(Math.PI / 2); q.geo(g(1.2).scale(.8, 1, .92), 0, 2.4, 0, '#7c3429').geo(g(1.6), 0, 4, 0, col).geo(g(.12).scale(1.04, 1, 1.02), 0, 4.1, 0, '#f1ede4').box(0, 4, -2.4, 2.6, 2, 3.4, '#f1ede4').box(0, 5, -2.4, 2.7, .6, 3.5, '#31454b').geo(cyl(.07, .1, 5, 6), 0, 6.4, 1.4, '#8a6b4c'); for (const i of [-1, 1]) for (const j of [-4, 0, 3.4]) q.box(i * 1.7, .1, j, .25, 2.4, .25, '#8a6b4c'); stickOn(b, q, x, z, a, s); solid(x, z, Math.abs(Math.sin(a)) > .7 ? 13 : 4.4, Math.abs(Math.sin(a)) > .7 ? 4.4 : 13, 6); }
function stickOn(b, q, x, z, a, s = 1) { const c = Math.cos(a), n = Math.sin(a); for (let k = 0; k < q.p.length; k += 3) { const i = q.p[k] * s, j = q.p[k + 2] * s, u = q.n[k], v = q.n[k + 2]; b.p.push(x + i * c + j * n, .14 + q.p[k + 1] * s, z - i * n + j * c); b.n.push(u * c + v * n, q.n[k + 1], v * c - u * n); } b.c.push(...q.c); b.u.push(...q.u); }
function newBlock(b, w, X, Z, t, i, j) { // the districts added around the old town
  const ground = (x, z, W, D, col, k, h = .05) => { b.k = k; b.box(x, .14, z, W, h, D, col); b.k = 0; }, far = [0, 1].map(() => 0);
  if (t === 'v') {
    ground(X, Z - 5, 56, 40, '#8a7350', 4); building(w, b, X - 12, Z + 21, 15, 11, 6.6, kpick(WALLS), kpick(TILES)); building(w, b, X + 14, Z + 21, 18, 11, 6.6, '#a5583c', '#5d4634'); pine(b, X + 1, Z + 23, .9);
    for (let r = 0; r < 8; r++) { const z = Z - 23 + r * 4.6; b.box(X, 1.15, z, 52, .03, .03, '#5d4634'); for (let k = 0; k < 14; k++) { const x = X - 26 + k * 4; b.box(x, .14, z, .1, 1.3, .1, '#6d4c33'); if (k < 13) { const g = ball(1, 1); g.scale(1.75, .55, .5); b.geo(g, x + 2, .95 + kr(-.08, .08), z, kpick(['#5b7f3f', '#6d8f45', '#4b7038'])); if (kr() < .5) det.geo(ball(.16, 0), x + kr(1, 3), .62, z + .45, '#5a2f5f'); } } solid(X, z, 52, .5, 1.3); }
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
    building(w, b, X, Z - 20, 46, 13, 19.8, '#f1ede4'); building(w, b, X - 20.5, Z + 6, 13, 26, 13.2, '#e6cfa8'); ground(X + 9, Z + 8, 36, 28, '#e6d9bd', 2); b.box(X + 9, .16, Z + 8, 22, .28, 13, '#efe8d8').box(X + 9, .44, Z + 8, 20.6, .02, 11.6, '#3fb0b5'); solid(X + 9, Z + 8, 21, 12, .5);
    for (let k = 0; k < 7; k++) { const x = X - 5 + k * 4.6, z = Z + 18.6, c = kpick(['#e2562b', '#f0b23e', '#2f8f83']); b.geo(cyl(.05, .05, 2.6, 5), x, 1.4, z, '#eee').geo(new T.ConeGeometry(1.7, .7, 8), x, 2.8, z, c).box(x + 1.2, .15, z, .8, .3, 1.9, '#f4f2ec'); } pine(b, X + 26, Z - 6); pine(b, X + 27, Z + 24, .9); pine(b, X - 8, Z + 26, .9);
  }
  if (t === 'n') {
    const S = '#a39a88', S2 = '#b5ab97'; ground(X, Z, 56, 56, '#93a066', 3); for (const s of [-1, 1]) for (const ax of [0, 1]) for (const q of [-1, 1]) { const L = 21, o = q * 14.5, x = ax ? X + s * 25 : X + o, z = ax ? Z + o : Z + s * 25; b.box(x, .1, z, ax ? 2 : L, 6, ax ? L : 2, S); solid(x, z, ax ? 2 : L, ax ? L : 2, 6); for (let k = 0; k < 8; k++) b.box(ax ? x + s * .6 : x - L / 2 + 1.3 + k * 2.6, 6.1, ax ? z - L / 2 + 1.3 + k * 2.6 : z + s * .6, ax ? .7 : 1.4, .9, ax ? 1.4 : .7, S2); }
    for (const a of [-1, 1]) for (const c of [-1, 1]) { b.geo(cyl(3.6, 4.1, 10, 14), X + a * 25, 5, Z + c * 25, S).geo(cyl(4, 4, .8, 14), X + a * 25, 10.2, Z + c * 25, S2).geo(new T.ConeGeometry(4.2, 4.4, 14), X + a * 25, 12.8, Z + c * 25, '#7c3f2c'); solid(X + a * 25, Z + c * 25, 7, 7, 11); }
    building(w, b, X, Z - 4, 18, 15, 16.5, '#c2b69e'); for (const s of [-1, 1]) { b.geo(cyl(.28, .36, 2.6, 10), X + s * 14, 1, Z + 14, '#23292b', Math.PI / 2 - .15); for (const q of [-1, 1]) b.geo(cyl(.6, .6, .2, 12), X + s * 14 + q * .5, .7, Z + 13.4, '#5d4634', 0, 0, Math.PI / 2); solid(X + s * 14, Z + 14, 1.4, 2.6, 1.4); pine(b, X + s * 16, Z - 16, .8); }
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
  det = new Build(); const b = new Build(), w = new Build(), S = P - RW * 2;
  if (t === 'l') {
    b.geo(cyl(24, 27, 6, 28), X, -2.9, Z, '#3d3a3b'); b.k = 3; b.geo(cyl(21, 23, .3, 28), X, .12, Z, '#6e8257'); b.k = 0; for (let k = 0; k < 26; k++) { const a = k / 26 * 6.283, r = 25 + kr(-1, 1.6); if (Math.abs(a - 4.71) > .3) b.geo(ball(kr(1, 2.4), 0), X + Math.sin(a) * r, -.9, Z + Math.cos(a) * r, kpick(['#3d3a3b', '#4a4648', '#5b5659']), kr(3), kr(3)); }
    for (let k = 0; k < 7; k++) b.geo(new T.CylinderGeometry(3.3 - k * .22, 3.5 - k * .22, 4, 24, 1, true), X, 2 + k * 4, Z, k % 2 ? '#e2562b' : '#f5f2ea');
    b.geo(cyl(3, 3, .5, 14), X, 28.2, Z, '#2c3234').geo(cyl(1.5, 1.5, 2.4, 10), X, 29.6, Z, '#ffe7a8').geo(new T.ConeGeometry(2.3, 2, 12), X, 31.8, Z, '#e2562b'); solid(X, Z, 6.4, 6.4, 28); solid(X, Z, 2.4, 2.4, 32); for (let k = 0; k < 20; k++) { const a = k / 20 * 6.283; b.box(X + Math.sin(a) * 2.9, 28.4, Z + Math.cos(a) * 2.9, .06, .95, .06, '#2c3234').geo(new T.BoxGeometry(.94, .06, .05), X + Math.sin(a + .157) * 2.87, 29.35, Z + Math.cos(a + .157) * 2.87, '#2c3234', 0, a + .157); }
    { const d = { ax: 1, s: -1, i: 0, t: 0, col: '#1f5d57', x: X - 4.6, z: Z, a: -Math.PI / 2 }; register({ x: X, z: Z, W: 5, D: 5, H: 28, roof: false, kind: 'light', door: d, exit: { x: X + 2.2, z: Z, a: Math.PI / 2 } }); doorway(b, X, Z, 6.7, 6.7, d); }
    building(w, b, X + 10, Z + 6, 8, 6, 4, '#f1ede4', '#c4532d'); b.box(X - 26, -1, Z, 12, 1.25, 3, '#8a6b4c'); pine(b, X - 8, Z - 11); pine(b, X + 6, Z - 13, .8);
  } else if (t === 'b') {
    b.k = 4; b.box(X, -4, Z, P, 4.1, P, '#59545c'); for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (cell(i + di, j + dj) !== 'w') continue; const v = (o, y, t) => new T.Vector3(X + (di ? di * (40 + o) : t), y, Z + (dj ? dj * (40 + o) : t)), pr = [[0, .1], [3, -.35], [7, -1.35], [13, -3.4]]; for (let k = 0; k < 3; k++) { const a = v(pr[k][0], pr[k][1], -40), c = v(pr[k][0], pr[k][1], 40), d = v(pr[k + 1][0], pr[k + 1][1], 40), e = v(pr[k + 1][0], pr[k + 1][1], -40), up = c.clone().sub(a).cross(e.clone().sub(a)).y > 0, col = ['#514c54', '#403c43', '#35343a'][k]; up ? b.quad(a, c, d, e, col) : b.quad(a, e, d, c, col); } } b.k = 0;
    for (let k = 0; k < 7; k++) { const x = X + sr(-30, 30), z = Z + sr(-30, 30), c = spick(['#e2562b', '#f0b23e', '#2f8f83', '#f4f2ec']); if (RAMPS.some(r => hyp(r.x - x, r.z - z) < 20)) continue; b.geo(cyl(.05, .05, 2.6, 5), x, 1.3, z, '#eee').geo(new T.ConeGeometry(1.9, .7, 8), x, 2.7, z, c).box(x + 1.4, .1, z, .9, .25, 2, '#f4f2ec'); }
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
      if (sr() < .7) { const h = 3.3 * Math.floor(sr(2, 6)); w.box(X + a * 13.6, H, Z + c * 13.6, W * .6, h, W * .6, col, 3.2, '#77736a'); B.up = { W: W * .6, h }; b.geo(cyl(.08, .15, 7, 5), X + a * 13.6, H + h + 3.5, Z + c * 13.6, '#ddd'); }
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
      for (let k = 0; k < 7; k++) { const x = X + (k % 2 ? 23 : 15), z = Z - 24 + Math.floor(k / 2) * 14.5, n = Math.floor(sr(1, 4)); for (let q = 0; q < n; q++) { const c = spick(['#c4532d', '#2f8f83', '#d99a2b', '#3e6f8f', '#7b3f3a']); b.box(x, .14 + q * 2.7, z, 2.6, 2.6, 11, c); for (let m = -4; m <= 4; m += 2) b.box(x, .3 + q * 2.7, z + m, 2.7, 2.2, .2, c); } solid(x, z, 2.6, 11, n * 2.7); }
      if (i === 1) { for (const [a, c] of [[-26, -9], [-26, 9], [-14, -9], [-14, 9]]) if (ramp || a) b.box(X + a, .1, Z + c, 1, 24, 1, '#e2562b'), solid(X + a, Z + c, 1, 1, 24); b.box(X - 20, 24, Z, 14, 1.4, 20, '#e2562b').box(X - 30, 25, Z, 56, 1.6, 2.4, '#d24c24').box(X - 8, 21, Z, 4, 3, 4, '#f4f2ec'); }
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
  }
  addCell(i, j, [[b, matPlain], [w, matWall]], det);
}
eachCell(buildCell);

{ // roads, bridges, ramps, rocks and harbour walls, one mesh per block
  const tiles = {}, tile = (i, j) => tiles[nk(i, j)] ||= { i, j, b: new Build() }; let b = tile(0, 0).b; const A = '#6b6f70', L = '#e9e4d4', at_ = (x, z) => { const [i, j] = cellAt(x, z); b = tile(clamp(i, I0, I1), clamp(j, I0, I1)).b; };
  const mark = (x, z, w, d) => { b.k = 0; b.box(x, 0, z, w, .05, d, L); b.k = 1; };
  eachNode((i, j) => {
    const X = nx(i), Z = nx(j), a = adj[nk(i, j)]; if (!a || MID.has(i + ',' + j)) return; at_(X + 1, Z + 1); b.k = 1; const H = (q, e) => edgeH(q, e) && !SPAN.has('h' + [q, e]), V = (q, e) => edgeV(q, e) && !SPAN.has('v' + [q, e]);
    b.box(X, -4, Z, RW * 2, 4, RW * 2, A);
    if (H(i, j)) { b.box(X + P / 2, -4, Z, P - RW * 2, 4, RW * 2, A); for (let k = 14; k < P - 12; k += 7) mark(X + k + 1, Z, 3, .25); }
    if (V(i, j)) { b.box(X, -4, Z + P / 2, RW * 2, 4, P - RW * 2, A); for (let k = 14; k < P - 12; k += 7) mark(X, Z + k + 1, .25, 3); }
    if (a.length > 2) for (let k = -6; k <= 6; k += 2) for (const s of [-1, 1]) { if (H(s > 0 ? i : i - 1, j)) mark(X + s * 9.6, Z + k, 2.2, .9); if (V(i, s > 0 ? j : j - 1)) mark(X + k, Z + s * 9.6, .9, 2.2); }
    b.k = 0;
  });
  for (const B of BRIDGES) {
    const v = (l, y, t) => B.ax ? new T.Vector3(B.x + l, y, B.z + t) : new T.Vector3(B.x + t, y, B.z - l), box = (l, y, t, wl, h, wt, c) => B.ax ? b.box(B.x + l, y, B.z + t, wl, h, wt, c) : b.box(B.x + t, y, B.z - l, wt, h, wl, c), hy = t => 6.5 * (.5 + .5 * Math.cos(Math.PI * t / B.hl)), n = Math.round(B.hl);
    for (let k = 0; k < n; k++) {
      const z = -B.hl + k * B.hl * 2 / n, z1 = z + B.hl * 2 / n, h = hy(z), g = hy(z1), m = (z + z1) / 2, D = Math.abs(g - h); at_(B.ax ? B.x + 1 : B.x + m, B.ax ? B.z + m : B.z + 1); b.k = 1;
      b.quad(v(-8, g, z1), v(8, g, z1), v(8, h, z), v(-8, h, z), A); b.k = 0; b.quad(v(-8, h - 1, z), v(8, h - 1, z), v(8, g - 1, z1), v(-8, g - 1, z1), '#6b665e');
      for (const s of [-1, 1]) { box(s * 7.8, Math.min(h, g) - 1.2, m, .7, 1.45 + D, 2, '#cfc7b4'); box(s * 7.8, Math.max(h, g) + .78, m, .5, .12, 2.02, '#e4ddcc'); box(s * 7.8, Math.min(h, g) + .2, m, .24, .6 + D, .5, '#e4ddcc'); } if (k % 3 === 0) box(0, h - .12, m, .25, .2 + D / 2, 2, L);
      if (B.hl > 40 && k % 12 === 6) for (const s of [-1, 1]) { box(s * 7.8, Math.max(h, g) + .8, m, .16, 4.4, .16, '#2c3a3b'); box(s * 7, Math.max(h, g) + 5.1, m, 1.7, .1, .3, '#ffe2ae'); }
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
const lampMat = new T.MeshBasicMaterial({ color: '#ffd89a' }), poolMat = new T.MeshBasicMaterial({ map: glowTex, color: '#ffb65c', transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 });
{ const bulbs = new T.InstancedMesh(new T.BoxGeometry(.6, .14, .6), lampMat, lamps.length), pools = new T.InstancedMesh(new T.PlaneGeometry(17, 17).rotateX(-Math.PI / 2), poolMat, lamps.length), m = new T.Matrix4(); lamps.forEach(([x, z, a, c], k) => { bulbs.setMatrixAt(k, m.makeTranslation(x + a * 1.9, 5.92, z + c * 1.9)); pools.setMatrixAt(k, m.makeTranslation(x + a * 2, .24, z + c * 2)); }); bulbs.frustumCulled = pools.frustumCulled = false; scene.add(bulbs, pools); }

// ---- the volcano across the water ----
const smoke = [];
{ const b = new Build(), g = new T.CylinderGeometry(34, 270, 210, 64, 14, true), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const a = Math.atan2(p.getX(k), p.getZ(k)), h = (p.getY(k) + 105) / 210, s = 1 + (Math.sin(a * 7 + h * 3) * .055 + Math.sin(a * 13 - h * 5) * .04 + Math.sin(a * 23) * .02) * (1.1 - h * .6); p.setXYZ(k, p.getX(k) * s * (1 - .16 * Math.sin(h * Math.PI)), p.getY(k) + (h > .99 ? Math.sin(a * 3) * 9 : 0), p.getZ(k) * s * (1 - .16 * Math.sin(h * Math.PI))); } const vg = g.toNonIndexed(), vp = vg.attributes.position; vg.computeVertexNormals(); { const n0 = b.c.length; b.geo(vg, 0, 95, 0, '#fff'); const lo = new T.Color('#5f7a50'), md = new T.Color('#6b5a58'), hi = new T.Color('#3f3639'), C = new T.Color(); for (let k = 0; k < vp.count; k++) { const h = (vp.getY(k) + 105) / 210 + Math.sin(k * 1.7) * .03; h < .3 ? C.lerpColors(lo, md, clamp((h - .08) / .22, 0, 1)) : C.lerpColors(md, hi, clamp((h - .3) / .5, 0, 1)); b.c[n0 + k * 3] = C.r; b.c[n0 + k * 3 + 1] = C.g; b.c[n0 + k * 3 + 2] = C.b; } } b.geo(cyl(33, 33, 2, 22), 0, 196, 0, '#e2562b'); b.geo(cyl(275, 330, 14, 22), 0, -4, 0, '#4f6a4d'); const m = new T.Mesh(b.done(), new T.MeshLambertMaterial({ vertexColors: true, fog: false })); m.position.set(-250, -16, -1230); m.scale.setScalar(1.15); scene.add(m); window.volcano = m;
  for (let k = 0; k < 9; k++) { const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: '#e8e0da', transparent: true, opacity: .5, fog: false, depthWrite: false })); s.userData.k = k / 9; smoke.push(s); scene.add(s); } }

// ---- sky, sun, sea and the clock ----
const SKY = [ // hour, zenith, horizon, sunlight, sun strength, ambient strength
  [0, '#0b1726', '#1d3444', '#8fb4d8', .5, .5], [5, '#16283d', '#47525e', '#8fb4d8', .5, .5], [6.5, '#4d86a3', '#f3b98a', '#ffc58c', 1.7, .9], [9, '#3f93b8', '#cfe6e3', '#fff0d8', 2.7, 1.25], [15, '#3f93b8', '#d5e8e0', '#fff0d8', 2.8, 1.25],
  [17.6, '#3a7f98', '#f2cf9c', '#ffc98a', 2.6, 1.1], [19.2, '#2f5470', '#ee8d5a', '#ff9a5c', 1.6, .85], [20.6, '#132538', '#4c4a58', '#8fb4d8', .5, .55], [24, '#0b1726', '#1d3444', '#8fb4d8', .5, .5]].map(k => [k[0], ...k.slice(1, 4).map(c => new T.Color(c)), k[4], k[5]]);
const sun = new T.DirectionalLight('#fff', 2), amb = new T.HemisphereLight('#fff', '#8a7a68', 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 10, far: 420 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .12; scene.add(sun, sun.target, amb);
const U = { top: { value: new T.Color() }, hor: { value: new T.Color() }, dir: { value: new T.Vector3(0, 1, 0) }, sunc: { value: new T.Color() }, night: { value: 0 }, time: { value: 0 }, eye: { value: new T.Vector3() } };
const out = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
const sky = new T.Mesh(new T.SphereGeometry(1900, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 top,hor,dir,sunc;uniform float night,time;
float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(y,.55));float s=max(dot(v,dir),0.);c+=sunc*(pow(s,900.)*2.5+pow(s,14.)*.22)*(1.-night*.7);
vec2 q=v.xz/(y+.14)*1.5+time*.006;float k=smoothstep(.52,.82,n(q)*.55+n(q*2.3)*.3+n(q*5.1)*.15)*smoothstep(.02,.22,y);c=mix(c,mix(hor*1.05,sunc,.35)*mix(1.,.35,night),k*.6);
vec2 g=floor(v.xz/(y+.2)*130.);c+=night*step(.9965,h(g))*y*.9;gl_FragColor=vec4(c,1.);` + out })); scene.add(sky);
const sea = new T.Mesh(new T.PlaneGeometry(3800, 3800).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
  fragmentShader: `varying vec3 w;uniform vec3 top,hor,dir,sunc,eye;uniform float night,time;
void main(){float dist=length(eye-w),fade=1./(1.+dist*.012);vec2 p=w.xz;vec2 g=vec2(0.);
g+=vec2(.8,.6)*cos(dot(p,vec2(.8,.6))*.35+time*1.1)*.10;g+=vec2(-.5,.86)*cos(dot(p,vec2(-.5,.86))*.62+time*1.5)*.09;g+=vec2(.96,-.28)*cos(dot(p,vec2(.96,-.28))*1.3+time*2.1+sin(p.y*.4))*.08;g+=vec2(.2,.98)*cos(dot(p,vec2(.2,.98))*2.4+time*2.7+sin(p.x*.7))*.06;
vec3 n=normalize(vec3(-g.x*fade,1.,-g.y*fade)),v=normalize(eye-w);float f=.04+.96*pow(1.-max(dot(n,v),0.),4.);vec3 r=reflect(-v,n);vec3 s=mix(hor,top,pow(max(r.y,0.),.55));
vec3 deep=mix(vec3(.012,.155,.15),vec3(.004,.03,.045),night);vec3 c=mix(deep+vec3(.02,.09,.08)*(g.x+g.y)*2.*(1.-night),s,f);c+=sunc*pow(max(dot(r,dir),0.),160.)*1.6*(1.-night*.6);
c=mix(c,hor,smoothstep(300.,1500.,dist));gl_FragColor=vec4(c,1.);` + out })); sea.position.y = -1.5; scene.add(sea);
const world = { hour: 16.6, night: 0 };
function updateSky(focus, eye, t) {
  let k = 0; while (SKY[k + 1][0] <= world.hour) k++; const a = SKY[k], b = SKY[k + 1], f = (world.hour - a[0]) / (b[0] - a[0]);
  U.top.value.lerpColors(a[1], b[1], f); U.hor.value.lerpColors(a[2], b[2], f); U.sunc.value.lerpColors(a[3], b[3], f); sun.color.copy(U.sunc.value); sun.intensity = lerp(a[4], b[4], f); amb.intensity = lerp(a[5], b[5], f) * 2.1; amb.color.copy(U.top.value).lerp(new T.Color('#fff'), .6);
  const h = world.hour, day = h > 5.7 && h < 20, q = day ? (h - 5.7) / 14.3 : ((h + 4) % 24) / 9.7; world.night = clamp(h > 12 ? (h - 18.6) / 1.6 : (6.6 - h) / 1.2, 0, 1);
  U.dir.value.set(Math.cos(q * Math.PI) * .9, Math.sin(q * Math.PI) * .8 + .16, -.55).normalize(); U.night.value = world.night; U.time.value = t; U.eye.value.copy(eye);
  sun.position.copy(focus).addScaledVector(U.dir.value, 220); sun.target.position.copy(focus); scene.fog.color.copy(U.hor.value); sky.position.copy(eye); sea.position.x = eye.x; sea.position.z = eye.z;
  poolMat.opacity = world.night * .42; lampMat.color.set(world.night > .25 ? '#ffe2ae' : '#8b8576');
  volcano.material.color.copy(U.hor.value).lerp(new T.Color('#fff'), .3);
  for (const s of smoke) { const e = (s.userData.k + t * .012) % 1; s.position.set(-250 + e * 260, 222 + e * 210, -1230); s.scale.setScalar(60 + e * 220); s.material.opacity = .55 * Math.sin(e * Math.PI); s.material.color.copy(U.hor.value).lerp(new T.Color('#fff'), .25); }
}

// ---- vehicles and people ----
const KINDS = {
  hatch: { n: 'Pocket Finch', L: 3.9, W: 1.8, acc: 13, max: 31, grip: 7.5, mass: 1, hp: 100 }, sport: { n: 'Kestrel GT', L: 4.4, W: 1.95, acc: 23, max: 48, grip: 8, mass: 1.1, hp: 110 },
  van: { n: 'Mule van', L: 5, W: 2.1, acc: 11, max: 27, grip: 6.5, mass: 1.7, hp: 160 }, truck: { n: 'Ox hauler', L: 6.8, W: 2.5, acc: 9, max: 25, grip: 6, mass: 3, hp: 240 },
  warden: { n: 'Warden cruiser', L: 4.6, W: 2, acc: 18, max: 39, grip: 7.6, mass: 1.35, hp: 150 }, boat: { n: 'Skiff', L: 6.4, W: 2.3, acc: 13, max: 29, grip: 1.7, mass: 1.3, hp: 160, boat: 1 } };
const matCar = new T.MeshStandardMaterial({ vertexColors: true, roughness: .36, metalness: .2, envMapIntensity: .6 });
// ---- paint: a colour layer under a clear lacquer. The lacquer reflects a small stand-in skyline ----
const phys = o => new T.MeshPhysicalMaterial({ vertexColors: true, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .62, ...o });
const FINISH = [['Clearcoat', 'Deep gloss lacquer', phys({ roughness: .5, metalness: 0 })], ['Metal flake', 'Glitter under the gloss', phys({ roughness: .34, metalness: .55 })], ['Pearl', 'Colour shifts with the angle', phys({ roughness: .3, metalness: .25, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [260, 260] })], ['Matte', 'No lacquer at all', phys({ roughness: .85, metalness: 0, clearcoat: 0, envMapIntensity: .5 })]];
FINISH[1][2].onBeforeCompile = s => { // flakes tilt the base layer only, so the lacquer above stays smooth
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFl=position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFl;\nvec3 flk(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx)-.5;}').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nfloat flw=max(length(dFdx(vFl)),length(dFdy(vFl)));normal=normalize(normal+flk(floor(vFl*70.)+200.)*.75*(1.-smoothstep(.006,.03,flw)));');
};
const matGlass = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .04, metalness: 0, envMapIntensity: .75, transparent: true, depthWrite: false });
matGlass.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\nfloat gl=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));float ga=clamp(.14+gl*.42,.14,.8);gl_FragColor=vec4(outgoingLight/max(ga,.3),ga);'); }; // clear, except where it catches the light
const mirror = { s: new T.Scene(), hour: -99, rt: null };
{ const b = new Build(), l = new Build(); mirror.s.add(new T.Mesh(new T.SphereGeometry(60, 24, 16), sky.material)); b.geo(cyl(55, 55, .2, 24), 0, -1.6, 0, '#6b6f70');
  for (let k = 0; k < 26; k++) { const a = k / 26 * Math.PI * 2, r = kr(24, 34), h = kr(4, k % 3 ? 9 : 19); if (k % 6 === 5) continue; b.box(Math.sin(a) * r, -1.5, Math.cos(a) * r, kr(4, 7), h, kr(4, 7), kpick(WALLS)); }
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2 + .2; l.box(Math.sin(a) * 15, 5, Math.cos(a) * 15, 1.5, .5, 1.5, '#ffd89a'); }
  mirror.town = new T.Mesh(b.done(), new T.MeshBasicMaterial({ vertexColors: true })); mirror.lamps = new T.Mesh(l.done(), new T.MeshBasicMaterial({ vertexColors: true })); mirror.s.add(mirror.town, mirror.lamps); }
function reflect(ren) { // re-shoot the reflection as the light changes
  const d = Math.abs(world.hour - mirror.hour); if (mirror.rt && d < .3) return; mirror.hour = world.hour; mirror.gen ||= new T.PMREMGenerator(ren);
  mirror.town.material.color.copy(U.hor.value).lerp(U.sunc.value, .3).multiplyScalar(lerp(.75, .4, world.night)); mirror.lamps.visible = world.night > .25; mirror.lamps.material.color.setScalar(5);
  const rt = mirror.gen.fromScene(mirror.s, 0, .1, 100); for (const m of [...FINISH.map(f => f[2]), matGlass, matCar]) m.envMap = rt.texture; if (mirror.rt) mirror.rt.dispose(); mirror.rt = rt;
}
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
