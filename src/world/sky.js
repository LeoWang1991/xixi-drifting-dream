import * as THREE from 'three';
import { G, COMMON } from '../core/glsl.js';

export const skyU = {
  uMoonDir: { value: new THREE.Vector3(0, -0.2, -1) }, uMoonSize: { value: 0.045 }, uMoonCol: { value: new THREE.Color('#fff4dc') }, uMoonA: { value: 1 },
  uCloud: { value: 0.5 }, uCloudCol: { value: new THREE.Color('#e8d8d0') }, uStars: { value: 0.4 }, uGalaxy: { value: 0 }, uGalRot: { value: 0 }, uAurora: { value: 0 }, uRainbow: { value: 0 },
};

export class Sky {
  constructor(scene) {
    this.u = skyU;
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...G, ...skyU }, side: THREE.BackSide, depthWrite: false,
      vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*vec4(position*1200.+cameraPosition,1.); gl_Position=p; }`,
      fragmentShader: COMMON + /* glsl */`
      varying vec3 vD; uniform vec3 uMoonDir,uMoonCol,uCloudCol; uniform float uMoonSize,uMoonA,uCloud,uStars,uGalaxy,uGalRot,uAurora,uRainbow;
      vec3 starLayer(vec3 d,float sc,float th){
        vec3 p=d*sc, i=floor(p), f=fract(p)-.5; float h=h31(i); if(h<th) return vec3(0.);
        vec3 o=(vec3(h31(i+7.1),h31(i+3.3),h31(i+9.7))-.5)*.6; float r=length(f-o);
        float tw=.65+.35*sin(uTime*(1.+h*3.)+h*90.); float m=(h-th)/(1.-th);
        vec3 c=mix(vec3(.65,.78,1.),vec3(1.,.86,.66),h31(i+1.7));
        return c*exp(-r*r*(90.-50.*m))*tw*(.35+1.8*m*m); }
      void main(){
        vec3 d=normalize(vD); vec3 sd=vec3(d.x,max(d.y,0.),d.z); vec3 c=skyBase(normalize(sd));
        float hz=smoothstep(.0,.16,d.y);
        // 云：横向拉长的水墨笔意
        vec2 cp=d.xz/(max(d.y,.0)+.22); cp.x+=uTime*.006;
        float q=fbm(cp*vec2(.9,2.1)+fbm(cp*1.3+uTime*.01)*1.4);
        float cl=smoothstep(.48,.86,q)*uCloud*smoothstep(.0,.1,d.y)*smoothstep(1.05,.25,d.y);
        // 星
        float cr=cos(uGalRot),sr=sin(uGalRot); vec3 g=vec3(d.x,cr*d.y-sr*d.z,sr*d.y+cr*d.z);
        vec3 st=vec3(0.);
        if(uStars>.01){ st=starLayer(g,70.,.955)+starLayer(g,150.,.965)*.6; st*=uStars*hz*(1.-cl); }
        if(uGalaxy>.01){
          vec3 ax=normalize(vec3(.62,.42,.25)); float b=dot(g,ax); vec3 t1=normalize(cross(ax,vec3(0.,1.,0.))),t2=cross(ax,t1);
          vec2 gp=vec2(abs(atan(dot(g,t1),dot(g,t2)))*4.2,b*8.);
          float w=fbm(gp*1.7+3.),w2=fbm(gp*4.5+w*2.);
          float band=exp(-pow(b*3.6+(w-.5)*.55,2.)*2.6);
          float dust=smoothstep(.40,.66,fbm(gp*vec2(1.5,2.6)+11.+w2*.8))*exp(-b*b*22.);
          vec3 gc=mix(vec3(.10,.16,.42),vec3(.46,.42,.78),w2); gc=mix(gc,vec3(1.,.72,.62),pow(band,3.)*.62); gc+=vec3(.05,.32,.36)*smoothstep(.5,.8,fbm(gp*1.1+20.));
          c+=gc*band*(1.-dust*.82)*(.12+w2*w2*1.5)*uGalaxy*(.06+.94*smoothstep(-.02,.3,d.y));
          st+=(starLayer(g,230.,.9)*.55+starLayer(g,110.,.93)*.8)*(.25+band*1.6)*uGalaxy*(1.-dust*.6);
        }
        if(uAurora>.01){ float a=fbm(vec2(d.x*3.+uTime*.03,uTime*.05)); float y=d.y*3.2-.55-a*.7; float s=exp(-y*y*9.)*vn(vec2(d.x*26.+a*8.,uTime*.3)); c+=vec3(.2,.75,.6)*s*uAurora; }
        if(uRainbow>.01){ float ra=acos(clamp(dot(d,normalize(vec3(-.42,-.30,-1.))),-1.,1.)); float x=(ra-.66)/.05; vec3 rb=vec3(exp(-pow((x-.78)*3.4,2.)),exp(-pow((x-.48)*3.6,2.)),exp(-pow((x-.16)*3.6,2.))); rb.r+=.35*exp(-pow((x-.02)*6.,2.)); c+=rb*uRainbow*.26*smoothstep(0.,.10,d.y)*(1.-cl*.5); c+=vec3(.03)*uRainbow*smoothstep(.66,.5,ra); }
        c+=st; c+=uFlash*(vec3(.22,.25,.36)+vec3(.5,.55,.75)*cl);
        // 月
        float md=acos(clamp(dot(d,uMoonDir),-1.,1.)); float disc=smoothstep(uMoonSize,uMoonSize*.955,md);
        vec3 mr=normalize(cross(uMoonDir,vec3(0.,1.,0.))),mu=cross(mr,uMoonDir); vec2 mp=vec2(dot(d,mr),dot(d,mu))/uMoonSize;
        float mare=fbm(mp*1.6+4.)*.6+fbm(mp*4.+1.)*.4; float lim=sqrt(max(1.-dot(mp,mp),0.));
        vec3 mc=uMoonCol*(.74+.34*smoothstep(.25,.7,mare))*(.7+.3*lim)*1.12;
        float halo=exp(-max(md-uMoonSize,0.)*8.)*.2+exp(-max(md-uMoonSize,0.)*30.)*.3; halo*=1.-disc;
        float above=smoothstep(-.012,.012,d.y);
        c+=uMoonCol*halo*uMoonA*(.35+.65*above);
        c=mix(c,max(mc,min(c,vec3(1.25))*1.02+uMoonCol*vec3(.34,.3,.24)),disc*uMoonA*above);
        c=mix(c,uCloudCol*(.55+.9*halo*uMoonA)+skyBase(sd)*.35,cl*.8);
        gl_FragColor=vec4(c,1.);
      }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = -10; this.mesh.layers.set(1); scene.add(this.mesh);
  }
}
