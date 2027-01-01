import * as THREE from 'three';
import { G, COMMON, NOISE, solidMaterial, FADE, variant } from '../core/glsl.js';
import { rng, V3, C, TAU, clamp, lerp, damp, smooth } from '../core/util.js';
import { tex } from './textures.js';

const billVert = /* glsl */`
attribute vec3 iPos; attribute vec4 iCol; attribute vec4 iMisc; varying vec2 vUv; varying vec4 vCol; varying vec3 vW; varying vec4 vM;`;

/** 通用实例化公告板（光点、雾、字） */
export class Billboards {
  constructor(max, { frag, additive = true, uniforms = {}, map, order = 5, fog = false }) {
    const g = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    this.P = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.Cc = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.Mm = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    for (const a of [this.P, this.Cc, this.Mm]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iPos', this.P); g.setAttribute('iCol', this.Cc); g.setAttribute('iMisc', this.Mm); g.instanceCount = 0; this.g = g; this.max = max;
    this.mat = new THREE.ShaderMaterial({ uniforms: { ...G, uMap: { value: map }, ...uniforms }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide,
      vertexShader: COMMON + billVert + /* glsl */`
      void main(){ vUv=uv; vCol=iCol; vM=iMisc; float c=cos(iMisc.z),s=sin(iMisc.z); vec2 p=position.xy*iMisc.xy; p=vec2(c*p.x-s*p.y,s*p.x+c*p.y);
        vec4 mv=viewMatrix*vec4(iPos,1.); mv.xy+=p; vW=iPos; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: COMMON + `uniform sampler2D uMap; varying vec2 vUv; varying vec4 vCol; varying vec3 vW; varying vec4 vM; void main(){ if(uClip>.5&&vW.y<-.06) discard; ${frag} }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.layers.set(1);
  }
  begin() { this.n = 0; }
  put(x, y, z, w, h, rot, r, gg, b, a, extra = 0) { const i = this.n; if (i >= this.max || a <= 0.002) return; this.P.setXYZ(i, x, y, z); this.Cc.setXYZW(i, r, gg, b, a); this.Mm.setXYZW(i, w, h, rot, extra); this.n++; }
  end() { this.g.instanceCount = this.n; this.P.needsUpdate = this.Cc.needsUpdate = this.Mm.needsUpdate = true; }
}

/** 光点层：所有发光小物共用 */
export const makeGlow = (max = 500) => new Billboards(max, { map: tex.glow(), frag: `float a=texture2D(uMap,vUv).a; gl_FragColor=vec4(vCol.rgb*a*vCol.a,1.);` });

/** 雾带 */
export class Mist {
  constructor(spots, color = '#ffffff', alpha = 0.5) { this.b = new Billboards(spots.length, { map: tex.mist(), additive: false, order: 3, frag: `float a=texture2D(uMap,vUv).a; float d=distance(vW,uCamPos); a*=smoothstep(12.,70.,d)*vCol.a; vec3 c=mix(vCol.rgb*(uAmbCol+uLightCol*.4),skyBase(normalize(vec3((vW-uCamPos).x,8.,(vW-uCamPos).z))),.75); gl_FragColor=vec4(c,a);` }); this.spots = spots; this.c = C(color); this.alpha = alpha; this.mesh = this.b.mesh; }
  update(t) { this.b.begin(); this.spots.forEach((s, i) => { const x = s.x + Math.sin(t * 0.03 + i * 2.1) * 14; this.b.put(x, s.y + Math.sin(t * 0.07 + i) * 1.2, s.z, s.w, s.h, 0, this.c.r, this.c.g, this.c.b, this.alpha * (s.a ?? 1) * (0.75 + 0.25 * Math.sin(t * 0.11 + i * 1.7))); }); this.b.end(); }
}

/** GPU 粒子：花瓣/落叶/雪/萤火/逆雪 —— 围绕相机无限循环 */
export class Drift {
  constructor(kind, count, o = {}) {
    const g = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); const s = new Float32Array(count * 4), r = rng(o.seed || 7); for (let i = 0; i < count * 4; i++) s[i] = r(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = count;
    const K = { fall: 0, snow: 2, fly: 3, dust: 4 }[kind];
    this.u = { ...G, uBox: { value: V3(...(o.box || [70, 26, 70])) }, uAmt: { value: o.amt ?? 1 }, uFall: { value: o.fall ?? 0.6 }, uC1: { value: C(o.c1 || '#ffffff') }, uC2: { value: C(o.c2 || o.c1 || '#ffffff') }, uSize: { value: o.size || 0.14 }, uT: { value: 0 }, uGo: { value: new THREE.Vector2(0, 0) }, uCen: { value: V3() }, uForm: { value: new THREE.Vector4(1, 1, 0, 0) }, uWay: { value: new THREE.Vector4(1, 1, 1, 0) }, uC3: { value: C('#6f9a48') } };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: K >= 3 ? THREE.AdditiveBlending : THREE.NormalBlending, defines: { K }, vertexShader: COMMON + /* glsl */`
      attribute vec4 aS; uniform vec3 uBox,uCen; uniform float uSize,uT,uAmt,uFall; uniform vec2 uGo; uniform vec4 uForm,uWay; varying vec2 vUv; varying float vA,vR; varying vec3 vW,vN;
      void main(){ vUv=uv; vR=aS.w; float t=uT; vec3 b=uBox;
        vec3 p=aS.xyz*b; p.y-=t*uFall*(.6+.8*aS.w); p.xz+=uGo*(.6+.8*aS.z);
        #if K==0
        /* 摆得多宽、晃得多快，各种叶子不一样 */ p.x+=sin(t*.7*uWay.y+aS.w*30.)*uWay.x; p.z+=cos(t*.6*uWay.y+aS.x*30.)*uWay.x; p.y+=sin(t*1.4*uWay.y+aS.w*30.)*.22*uWay.x;
        #else
        p.x+=sin(t*.7+aS.w*30.)*.9; p.z+=cos(t*.6+aS.x*30.)*.9;
        #endif
        #if K==3
        p=aS.xyz*b; p.xz+=uGo*.3; p+=vec3(sin(t*.5+aS.w*40.)*2.,sin(t*.8+aS.x*30.)*.7,cos(t*.43+aS.y*40.)*2.);
        #endif
        vec3 c=uCen; p.xz=mod(p.xz-c.xz+b.xz*.5,b.xz)-b.xz*.5+c.xz; p.y=mod(p.y,b.y);
        vW=p; float on=smoothstep(0.,.1,uAmt-aS.z); float ed=length((p.xz-c.xz)/b.xz*2.); vA=on*smoothstep(1.,.75,ed)*smoothstep(b.y,b.y*.85,p.y)*smoothstep(0.,.25,p.y);
        #if K==0
        float a1=t*(1.+aS.x*2.)*uWay.z+aS.w*60., a2=t*(.8+aS.y)*uWay.z+aS.x*50.; vec3 X,Y;
        if(uWay.w>.5){ /* 细长的叶子：叶身近乎平躺着打旋，绕着长轴翻 */ float tl=sin(a2*.7)*.45; Y=vec3(cos(a1*.45)*cos(tl),sin(tl),sin(a1*.45)*cos(tl)); vec3 S=normalize(cross(Y,vec3(0.,1.,0.))); vec3 U=cross(S,Y); float ro=a1*1.6; X=S*cos(ro)+U*sin(ro); }
        else { X=normalize(vec3(cos(a1),sin(a2)*.5,sin(a1))); Y=normalize(cross(X,vec3(sin(a2),cos(a1)*.6,cos(a2)))); }
        vN=normalize(cross(X,Y)); vec2 fm=aS.y<uForm.w?vec2(.34,1.5):uForm.xy; vR=aS.y<uForm.w?2.:aS.w; vec3 w=p+(X*position.x*fm.x+Y*position.y*fm.y)*uSize*(.7+.6*aS.w); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
        #else
        vN=vec3(0.,1.,0.); vec4 mv=viewMatrix*vec4(p,1.); mv.xy+=position.xy*uSize*(.6+.8*aS.w); gl_Position=projectionMatrix*mv;
        #if K==3
        vA*=mix(pow(.5+.5*sin(t*(1.+aS.w)+aS.x*60.),3.),uBeat*1.15,uSync);
        #endif
        #endif
        vA*=smoothstep(1.2,5.,distance(p,uCamPos)); }`,
      fragmentShader: COMMON + /* glsl */`
      varying vec2 vUv; varying float vA,vR; varying vec3 vW,vN; uniform vec3 uC1,uC2,uC3; uniform vec4 uForm;
      void main(){ if(vA<.01||(uClip>.5&&vW.y<0.)) discard; vec2 p=vUv*2.-1.; vec3 c=mix(uC1,uC2,vR);
        #if K==0
        float k=uForm.z,a=1.,g=0.; if(vR>1.5){ k=1.; c=uC3; }
        if(k<.5){ /* 花瓣：下窄上圆，瓣尖一个小缺口，根上深一点 */ float y=p.y*.5+.5,wd=.92*pow(max(y,0.),.62)*sqrt(max(0.,1.-pow(y,5.))); float cut=.13*smoothstep(.3,0.,abs(p.x)); if(abs(p.x)>wd||y>1.-cut) discard; c=mix(c*vec3(.96,.72,.78),c,smoothstep(0.,.55,y)); g=.14; }
        else if(k<1.5){ /* 长叶：两头尖，靠柄处略宽，中间一道脉 */ float y=p.y*.5+.5,wd=1.5*pow(y,.55)*pow(max(0.,1.-y),.8); if(abs(p.x)>wd) discard; c*=1.-.22*smoothstep(.16,0.,abs(p.x)); g=.08; }
        else if(k<2.5){ /* 枫叶：五裂，带一根细柄 */ vec2 q=vec2(p.x,p.y+.18); float r=length(q),an=atan(q.x,q.y),n=clamp(floor(an/.78+.5),-2.,2.),tr=max(0.,1.-abs(an-n*.78)/.39); /* 五个尖裂片，中间最长；边上带一点细齿 */ float e=.3+(abs(n)>1.5?.3:abs(n)>.5?.56:.78)*pow(tr,1.35)+.035*abs(fract(r*7.)-.5)*step(.35,r); bool st=abs(p.x)<.035&&p.y<-.2&&p.y>-.98; if((r>e||abs(an)>1.95&&r>.2)&&!st) discard; c*=.88+.24*smoothstep(.1,.8,r); }
        else if(k<3.5){ /* 芦花：一小团绒 */ float r=length(p),an=atan(p.y,p.x); a=smoothstep(1.,.1,r)*(.55+.45*abs(sin(an*5.+vR*20.))); a*=.8; g=.1; }
        else { /* 荷瓣：舟形，宽而凹，瓣尖粉、瓣根白 */ float y=p.y*.5+.5,wd=1.9*pow(y,.6)*pow(max(0.,1.-y),.5); if(abs(p.x)>wd*.62) discard; c=mix(vec3(1.,.95,.9),c,smoothstep(.15,.95,y))*(.86+.2*abs(p.x)); g=.14; }
        c=c*(uAmbCol+uLightCol*(.5+.5*abs(dot(vN,uLightDir))))+c*pointLights(vW,vN)*1.2+c*g; gl_FragColor=vec4(applyFog(c,vW),vA*a);
        #elif K==2
        float d=1.-length(p); if(d<0.) discard; gl_FragColor=vec4(c,smoothstep(0.,.55,d)*vA);
        #else
        float d=max(0.,1.-length(p)); d=d*d*d; gl_FragColor=vec4(c*d*vA*3.,1.);
        #endif
      }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.layers.set(1); this.time = 50; this.speed = 1; this.n = count; this.fl = Math.hypot(...(o.flow || [0.5, 0.2]));
  }
  update(dt, cen) { this.time += dt * this.speed; { const A = G.uAir.value, k = this.fl * dt * this.speed * (0.45 + 2.6 * G.uAirK.value); this.u.uGo.value.x += A.x * k; this.u.uGo.value.y += A.y * k; } this.u.uT.value = this.time; this.u.uCen.value.copy(cen); }
}

/** 飞鸟：鹭 / 鸦。CPU 群飞 + 着色器扇翅 */
export class Birds {
  constructor(n, { color = '#f4f2ec', tip = '#3a3a40', size = 1, emis = 0 } = {}) {
    const pos = [], col = [], w = [], idx = []; const c1 = C(color), c2 = C(tip); const tri = (...v) => v.forEach(([x, y, z, k, tp]) => { pos.push(x, y, z); const c = tp ? c2 : c1; col.push(c.r, c.g, c.b); w.push(k); idx.push(idx.length); });
    // 身：细长纺锤；翅：两折
    const B = [[0, 0, -0.62], [0.07, 0.0, -0.1], [0, 0.08, -0.05], [-0.07, 0, -0.1], [0, 0, 0.55]]; for (const [a, b] of [[1, 2], [2, 3], [3, 1]]) { tri([...B[0], 0], [...B[a], 0], [...B[b], 0]); tri([...B[4], 0], [...B[b], 0], [...B[a], 0]); } tri([0, 0, 0.35, 0], [0.1, 0, 0.75, 0], [-0.1, 0, 0.75, 0]); tri([0.02, 0.0, 0.5, 0, 1], [0.03, -0.02, 1.0, 0, 1], [-0.02, 0, 0.5, 0, 1]);
    for (const s of [-1, 1]) { tri([s * 0.05, 0.03, -0.2, 0], [s * 0.6, 0.03, -0.3, s * 0.6], [s * 0.05, 0.03, 0.2, 0]); tri([s * 0.05, 0.03, 0.2, 0], [s * 0.6, 0.03, -0.3, s * 0.6], [s * 0.58, 0.03, 0.14, s * 0.58]); tri([s * 0.6, 0.03, -0.3, s * 0.6], [s * 1.3, 0.03, 0.08, s * 1.3, 1], [s * 0.58, 0.03, 0.14, s * 0.58]); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 1)); g.setIndex(idx);
    this.A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.D = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.A.setUsage(THREE.DynamicDrawUsage); this.D.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.A); g.setAttribute('iD', this.D); g.instanceCount = n;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...G, uE: { value: emis } }, vertexColors: true, side: THREE.DoubleSide, vertexShader: COMMON + /* glsl */`attribute vec4 iA,iD; attribute float aW; varying vec3 vW,vC; varying float vS,vQ;
      void main(){ vC=color; float f=iD.w; vQ=f; vec3 p=position*iA.w; float open=clamp(f*3.,0.,1.); float fz=uTime*7.*(.8+f*.4)+iA.x, a=(sin(fz)*.46+.04)*open, a2=(sin(fz-.9)*.62-.06)*open; float ww=abs(aW); p.y+=(sin(a)*min(ww,.6)+sin(a2)*max(ww-.6,0.))*iA.w; p.z+=max(ww-.5,0.)*(.18+.14*cos(fz))*open*iA.w; p.x=mix(sign(aW)*.09*iA.w*step(.01,ww)+position.x*iA.w*(1.-step(.01,ww)),p.x*cos(a),open); if(open<.5&&ww>.01) p.z+=ww*.35*iA.w;
        vec3 F=normalize(iD.xyz+vec3(0.,0.,1e-4)); vec3 R=normalize(cross(vec3(0.,1.,0.),F)); vec3 U=cross(F,R); vec3 w=iA.xyz+R*p.x+U*p.y-F*p.z; vW=w; vS=.75+.25*cos(a); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: COMMON + FADE + `uniform float uE; varying vec3 vW,vC; varying float vS,vQ; void main(){ if(uClip>1.5){ gl_FragColor=vec4(1.); return; } if(uClip<.5&&ign()>=smoothstep(1.5,4.5,distance(vW,uCamPos))) discard; if(uClip<.5&&ign()>=mix(1.-smoothstep(70.,104.,distance(vW,uCamPos)),1.,smoothstep(0.,.5,vQ))) discard; if(uClip>.5&&vW.y<0.) discard; vec3 c=vC*(uAmbCol*.8+uLightCol*.7)*vS+vC*uE+vC*pointLights(vW,vec3(0.,1.,0.)); gl_FragColor=vec4(applyFog(c,vW),1.); }` }));
    this.mesh.frustumCulled = false; this.n = n; this.size = size; this.b = Array.from({ length: n }, () => ({ p: V3(0, -50, 0), v: V3(0, 0, 1), f: 0, mode: 'off', t: 0, s: size, ph: Math.random() * TAU }));
  }
  /** 栖息在水面/滩上 */
  perch(i, x, y, z, yaw = 0) { const b = this.b[i]; b.p.set(x, y, z); b.v.set(Math.sin(yaw), 0, Math.cos(yaw)); b.mode = 'perch'; b.f = 0; }
  takeoff(i, dir, delay = 0) { const b = this.b[i]; b.mode = 'wait'; b.t = delay; b.dir = dir; }
  /** 绕圈 */
  circle(i, c, R, h, sp) { const b = this.b[i]; b.mode = 'circle'; b.c = c; b.R = R; b.h = h; b.sp = sp; b.f = 0.5; }
  update(dt, t) { this.b.forEach((b, i) => {
    if (b.mode === 'wait') { b.t -= dt; if (b.t <= 0) { b.mode = 'fly'; b.t = 0; b.v.copy(b.dir).multiplyScalar(0.3); b.v.y = 1; } }
    if (b.mode === 'fly') { b.t += dt; const want = V3().copy(b.dir); want.y = b.t < 3.5 ? 0.62 : 0.1 + 0.08 * Math.sin(b.ph); want.x += 0.35 * Math.sin(t * 0.5 + b.ph); want.normalize(); const sp = lerp(3, 11, clamp(b.t / 3)); b.v.lerp(want.multiplyScalar(sp), 1 - Math.exp(-1.6 * dt)); b.p.addScaledVector(b.v, dt); b.f = lerp(1.2, 0.5, clamp(b.t / 5)); if (b.t > 40) { b.mode = 'off'; b.p.y = -50; } }
    if (b.mode === 'circle') { const a = b.sp * t + b.ph; const x = b.c.x + Math.cos(a) * b.R, z = b.c.z + Math.sin(a) * b.R, y = b.h + Math.sin(a * 2 + b.ph) * 3; b.v.set(-Math.sin(a) * Math.sign(b.sp), 0, Math.cos(a) * Math.sign(b.sp)); b.p.set(x, y, z); }
    if (b.mode === 'line') { b.p.addScaledVector(b.v, dt); b.f = 0.18; if ((b.life -= dt) < 0) { b.mode = 'off'; b.p.y = -50; } }
    if (b.mode === 'flit') { const k = t * 0.9 + b.ph * 7, x = b.o.x + Math.sin(k * 0.7) * 1.6 + Math.sin(k * 2.3) * 0.5, z = b.o.z + Math.cos(k * 0.6) * 1.6 + Math.cos(k * 1.9) * 0.5, y = b.o.y + Math.sin(k * 1.7) * 0.45 + Math.sin(k * 6) * 0.08; b.v.set(x - b.p.x, 0, z - b.p.z).multiplyScalar(30); b.p.set(x, y, z); b.f = 1.25; }
    /* 离镜头近了就往旁边和高处让，不贴着脸飞过去；绕过之后慢慢回到原路 */ let ox = 0, oy = 0, oz = 0; if (b.mode !== 'perch' && b.mode !== 'off' && b.s > 0.2) { const e = G.uCamPos.value, dx = b.p.x - e.x, dy = b.p.y - e.y, dz = b.p.z - e.z, d = Math.hypot(dx, dy, dz), w = clamp(1 - d / 11); if (w > 0) { const h = Math.hypot(dx, dz) || 1; ox = dx / h * w * 7; oz = dz / h * w * 7; oy = w * 4; } }
    this.A.setXYZW(i, b.p.x + ox, b.p.y + oy, b.p.z + oz, b.s); const L = b.v.length() || 1; this.D.setXYZW(i, b.v.x / L, b.v.y / L, b.v.z / L, b.mode === 'perch' || b.mode === 'wait' || b.mode === 'off' ? 0 : b.f); }); this.A.needsUpdate = this.D.needsUpdate = true; }
}

export class Lamps {
  constructor(max, geo, def) { geo.setAttribute('iGlow', this.g = new THREE.InstancedBufferAttribute(new Float32Array(max).fill(1), 1)); this.m = new THREE.InstancedMesh(geo, def ? variant(solidMaterial(), def) : solidMaterial(), max); this.m.count = 0; this.m.frustumCulled = false; for (let i = 0; i < max; i++) this.m.setColorAt(i, C('#fff')); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(0, 0, 0, 'YXZ'); /* 先转向、再俯仰：俯仰必须绕物体自己的横轴 */ this.max = max; this.mesh = this.m; }
  set(list) { const n = Math.min(this.max, list.length); this.m.count = n; for (let i = 0; i < n; i++) { const l = list[i]; this.Q.setFromEuler(this.E.set(l.rx || 0, l.ry || 0, l.rz || 0)); this.M.compose(V3(l.x, l.y, l.z), this.Q, V3(l.s, l.s, l.s)); this.m.setMatrixAt(i, this.M); this.g.setX(i, l.g ?? 1); } this.m.instanceMatrix.needsUpdate = true; this.g.needsUpdate = true; }
}
