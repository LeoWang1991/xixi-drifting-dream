import * as THREE from 'three';
import { rng, clamp, damp, smooth, TAU, noise2 } from '../core/util.js';
import { G, COMMON } from '../core/glsl.js';
import { L, sOf, way, height } from './river.js';

/**
 * 落花随水：花瓣、红叶在湾里、桥墩后聚成一小片。船从中间划开，身后再慢慢合拢。
 * 让船、合拢都在顶点里算（和荷叶用同一条船迹），这里只管在哪、多浓。
 * [沿河, 离航线（正右负左）, 花(0)叶(1), 片数, 长, 宽]
 */
const SITES = [[176, 2.4, 0, 300, 5.2, 2.4], [318, -2.8, 0, 380, 6.4, 2.8], [452, 3.2, 0, 150, 4.2, 1.8], [1441, -3.4, 1, 110, 4.0, 1.6], [1624, 2.6, 1, 200, 5.4, 2.3], [1728, -3.0, 1, 140, 4.6, 1.9]];
const PAL = [['#ffd3dc', '#fbb6c6', '#fff0f0', '#f6a3b8'], ['#c8401c', '#dd7a2a', '#a83418', '#d99a38']];
let _mat;
const material = () => _mat ??= new THREE.ShaderMaterial({ uniforms: { ...G, uK: { value: 1 }, uLf: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: COMMON + /* glsl */`attribute vec4 iP; attribute vec3 iC; uniform float uK,uLf; varying vec2 vU; varying vec3 vC,vW; varying float vA;
    void main(){ vU=position.xz; vec3 o=(modelMatrix*vec4(iP.x,0.,iP.y,1.)).xyz; float h=iP.z*6.2831;
      /* 整片随细流慢慢转、慢慢伸缩，一片一片又各自漂 */ vec2 c0=modelMatrix[3].xz, r=o.xz-c0; float w=.10*sin(uTime*.07+c0.y)+.05*sin(uTime*.19+h); r=mat2(cos(w),sin(w),-sin(w),cos(w))*r*(1.+.05*sin(uTime*.11+h)); o.xz=c0+r+vec2(sin(uTime*.33+h*3.),cos(uTime*.27+h*5.))*.05;
      Hull H=hullAt(o.xz,.25); float h2=fract(h*5.71), h3=fract(h*9.37), l=0.; if(H.e>.001){ /* 水是一层推一层的：离船越近让得越多，远的只挪一点，所以越近船越密、却不会排成一线 */
        float W=2.1+3.2*h2, x=H.lx+(h3-.5)*.5, n=abs(x), s=clamp(x/.14,-1.,1.), w0=1.13+.5*h3*h3; l=w0*max(1.-n/W,0.)*H.e; float st=H.age>0.?min(H.age*.8,1.)*exp(-H.age*.3):0., tw=h*9.+H.age*(.7+h2); /* 船过之后，尾流里还要打几个旋 */
        o.xz+=H.rt*(s*l+(.34*sin(tw))*st*l)+H.fw*(l*(.9*h3-.25)+.38*cos(tw*.9)*st*l); }
      float a=h*3.+uTime*.05*sin(h*9.)+l*(1.6+sin(h*4.)); float D=distance(o,uCamPos); vec2 p=position.xz*iP.w*(1.15+min(D,40.)*.035); p=mat2(cos(a),sin(a),-sin(a),cos(a))*p; vec3 q=vec3(o.x+p.x,.018+.006*sin(uTime*1.2+h*5.)+.012*fract(h*3.3)+.02*min(l,1.),o.z+p.y); /* 花瓣微微翘着边，贴着水看过去才有一点厚 */ q.y+=max(dot(p,normalize(o.xz-uCamPos.xz)),0.)*.42;
      vA=uK*step(fract(h*1.618),uK*1.05); vC=iC; vW=q; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
  fragmentShader: COMMON + /* glsl */`uniform float uLf; varying vec2 vU; varying vec3 vC,vW; varying float vA;
    void main(){ if(vA<.02) discard; vec2 p=vU; float d; if(uLf<.5){ /* 花瓣：一头圆、中间浅浅一道缺 */ float y=p.y+.5; float w=.40*pow(max(sin(min(y*1.02,1.)*2.75),0.),.62)*(.55+.5*y); d=abs(p.x)-w; d=max(d,p.y-.5+.10*exp(-p.x*p.x*90.)); }
      else { float a=atan(p.x,p.y), r=length(p); d=r-(.27+.17*pow(abs(cos(a*2.5)),1.6)*smoothstep(3.1,2.2,abs(a))+.03*cos(a*15.)); }
      float aa=max(fwidth(d),.01), m=smoothstep(aa,-aa,d); if(m<.05) discard; float sh=shadowAt(vW,vec3(0.,1.,0.)); vec3 c=vC*(.86+.22*(p.y+.5))*(uAmbCol*1.05+uLightCol*(.18+.42*sh)+pointLights(vW,vec3(0.,1.,0.))*.9);
      gl_FragColor=vec4(applyFog(c,vW),m*vA*.94*smoothstep(70.,48.,distance(vW,uCamPos))); }` });

export class Rafts {
  constructor(scene) { this.scene = scene; this.b = SITES.map(a => ({ a, k: 0, m: null })); }
  /** 一片：当中密、边上疏，拖着一条顺水的尾巴 */
  make([s, off, leaf, n, len, wid], z) {
    const r = rng(s), P = [], K = [], c = new THREE.Color(), g = new THREE.InstancedBufferGeometry(), x0 = way(z) + off, q = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); g.setAttribute('position', q.attributes.position); g.setIndex(q.index);
    for (let i = 0, t = 0; i < n && t < n * 5; t++) { const a = r() * TAU, d = Math.pow(r(), 0.72), tail = r() < 0.2, x = Math.cos(a) * d * wid * (tail ? 0.5 : 1), y = Math.sin(a) * d * len * (tail ? 1.5 : 1) + (tail ? len * 0.5 : 0); if (noise2(x * 0.7 + s, y * 0.5) < (d - 0.45) * 1.2 - 0.12 || height(x0 + x, z + y) > -0.25) continue; i++; P.push(x, y, r(), (leaf ? 0.15 : 0.085) * r.range(0.75, 1.3)); c.set(r.pick(PAL[leaf])); K.push(c.r, c.g, c.b); }
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(K), 3)); g.instanceCount = P.length / 4; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), len * 2 + 3);
    const M = material().clone(); for (const k in G) M.uniforms[k] = G[k]; M.uniforms.uLf = { value: leaf }; M.uniforms.uK = { value: 0 }; const m = new THREE.Mesh(g, M); m.position.set(x0, 0, z); m.layers.set(3); m.renderOrder = 3; this.scene.add(m); return m;
  }
  update(dt, b, c) {
    const s = sOf(b.z), cold = 1 - smooth(0.25, 0.5, c.snow); for (const o of this.b) { const d = ((o.a[0] - s + L / 2) % L + L) % L - L / 2, on = d > -24 && d < 84, to = on ? cold * (o.a[2] ? smooth(0.1, 0.4, c.leaf) : smooth(0.15, 0.5, c.petal)) * (1 - 0.5 * clamp(c.rain)) : 0;
      if (!on) { if (o.m) { this.scene.remove(o.m); o.m.geometry.dispose(); o.m.material.dispose(); o.m = null; } continue; }
      if (!o.m) { if (to < 0.05) continue; o.m = this.make(o.a, b.z - d); o.k = d > 40 || d < 40 && o.k === 0 ? to : o.k; } o.k = damp(o.k, to, 0.35, dt); o.m.material.uniforms.uK.value = o.k; o.m.visible = o.k > 0.02; }
  }
}
