import * as THREE from 'three';
import { G, COMMON } from '../core/glsl.js';

export const skyU = {
  uMoonDir: { value: new THREE.Vector3(0, -0.2, -1) }, uMoonSize: { value: 0.045 }, uMoonCol: { value: new THREE.Color('#fff4dc') }, uMoonA: { value: 1 },
  uCloud: { value: 0.5 }, uCloudCol: { value: new THREE.Color('#e8d8d0') }, uStars: { value: 0.4 }, uGalaxy: { value: 0 }, uGalRot: { value: 0 }, uAurora: { value: 0 }, uRainbow: { value: 0 }, uHalo: { value: 0 },
};

export class Sky {
  constructor(scene) {
    this.u = skyU;
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...G, ...skyU }, side: THREE.BackSide, depthWrite: false,
      vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*vec4(position*1200.+cameraPosition,1.); gl_Position=p.xyww; }`,
      fragmentShader: COMMON + /* glsl */`
      varying vec3 vD; uniform vec3 uMoonDir,uMoonCol,uCloudCol; uniform float uMoonSize,uMoonA,uCloud,uStars,uGalaxy,uGalRot,uAurora,uRainbow,uHalo;
      vec3 starLayer(vec3 d,float sc,float th){
        vec3 p=d*sc, i=floor(p), f=fract(p)-.5; float h=h31(i); if(h<th) return vec3(0.);
        vec3 o=(vec3(h31(i+7.1),h31(i+3.3),h31(i+9.7))-.5)*.6; float r=length(f-o);
        float tw=.65+.35*sin(uTime*(1.+h*3.)+h*90.); float m=(h-th)/(1.-th);
        vec3 c=mix(vec3(.65,.78,1.),vec3(1.,.86,.66),h31(i+1.7));
        return c*exp(-r*r*(90.-50.*m))*tw*(.35+1.8*m*m); }
      void main(){
        if(uUnder>.5){ vec3 u=normalize(vD); gl_FragColor=vec4(underCol(uCamPos.y+u.y*9.)+underRay(u),1.); return; }
        vec3 d=normalize(vD); vec3 sd=vec3(d.x,max(d.y,0.),d.z); vec3 c=skyBase(normalize(sd));
        float hz=smoothstep(.0,.16,d.y);
        // 云：横向拉长的水墨笔意
        vec2 cp=d.xz/(max(d.y,.0)+.22); cp-=uAir.zw*.0013;
        float q=fbm(cp*vec2(.9,2.1)+fbm(cp*1.3+uTime*.01)*1.4);
        float cl=smoothstep(.48,.86,q)*uCloud*smoothstep(.0,.1,d.y)*smoothstep(1.05,.25,d.y);
        // 星
        float ga=uTime*.0004, cr=cos(ga), sr=sin(ga); /* 只随时间极慢地转，和船走多快无关 */ vec3 g=vec3(d.x,cr*d.y-sr*d.z,sr*d.y+cr*d.z);
        vec3 st=vec3(0.);
        if(uStars>.01){ /* 夜空不是一块平涂：有的地方偏青，有的偏紫 */ float hu=vn(g.xy*1.7+g.z*1.3+4.); c*=mix(vec3(1.),mix(vec3(.80,1.04,1.08),vec3(1.26,.93,1.06),smoothstep(.2,.8,hu)),min(uStars,1.)*hz*.8*(1.-cl)); st=starLayer(g,70.,.955)+starLayer(g,150.,.965)*.6; st*=uStars*hz*(1.-cl); }
        // 银河：一道极细的星尘，越近天顶越清楚；当中裂着暗带，靠下的一头略暖略亮。不成云，不抢天色
        if(uGalaxy>.01&&d.y>.0){
          vec3 ax=normalize(vec3(.715,.667,.208)); float b=dot(g,ax); vec3 t1=normalize(cross(ax,vec3(0.,1.,0.))),t2=cross(ax,t1); float lo=abs(atan(dot(g,t1),dot(g,t2)));
          float w=fbm(vec2(lo*3.1,b*5.)+3.), w2=fbm(vec2(lo*9.,b*15.)+w*.8), bb=b+(w-.47)*.10;
          float core=exp(-(lo-1.9)*(lo-1.9)*1.6), wide=exp(-bb*bb*11.), thin=exp(-bb*bb*(62.-26.*core));
          float ln=b-(vn(vec2(lo*2.3,4.))-.5)*.16-.012, rift=exp(-ln*ln*(420.-190.*core))*smoothstep(.30,.62,fbm(vec2(lo*4.2+8.,b*9.)))+.55*exp(-(ln+.075)*(ln+.075)*900.)*smoothstep(.45,.7,vn(vec2(lo*6.,9.)));
          float ext=smoothstep(.02,.26,d.y), m=(wide*.20+thin*(.42+.5*core))*(.62+.76*w2)*(1.-min(rift,1.)*.74);
          /* 外缘冷蓝，往里泛紫，零星一点青，亮心微暖 */ float hv=vn(vec2(lo*2.6+5.,b*6.)); vec3 gc=mix(vec3(.13,.37,.96),vec3(.40,.34,.92),smoothstep(.30,.78,hv)*(.30+.70*thin)); gc=mix(gc,vec3(.14,.62,.84),.55*smoothstep(.56,.80,w2)*(1.-core)); gc=mix(gc,vec3(.92,.70,.60),core*thin*thin*.62); c+=gc*m*.46*uGalaxy*ext*(1.-cl);
          st+=(starLayer(g,310.,.80)*.62+starLayer(g,190.,.86)*.62)*(.08+2.1*m)*uGalaxy*ext*(1.-cl); }
        if(uAurora>.01){ float a=fbm(vec2(d.x*3.+uTime*.03,uTime*.05)); float y=d.y*3.2-.55-a*.7; float s=exp(-y*y*9.)*vn(vec2(d.x*26.+a*8.,uTime*.3)); c+=vec3(.2,.75,.6)*s*uAurora; }
        if(uRainbow>.01){ float ra=acos(clamp(dot(d,normalize(vec3(-.42,-.30,-1.))),-1.,1.)); float x=(ra-.66)/.05; vec3 rb=vec3(exp(-pow((x-.78)*3.4,2.)),exp(-pow((x-.48)*3.6,2.)),exp(-pow((x-.16)*3.6,2.))); rb.r+=.35*exp(-pow((x-.02)*6.,2.)); c+=rb*uRainbow*.26*smoothstep(0.,.10,d.y)*(1.-cl*.5); c+=vec3(.03)*uRainbow*smoothstep(.66,.5,ra); }
        c+=st; c+=uFlash*(vec3(.22,.25,.36)+vec3(.5,.55,.75)*cl);
        // 月
        float md=acos(clamp(dot(d,uMoonDir),-1.,1.)); float disc=smoothstep(uMoonSize,uMoonSize*.975,md);
        vec3 mr=normalize(cross(uMoonDir,vec3(0.,1.,0.))),mu=cross(mr,uMoonDir); vec2 mp=vec2(dot(d,mr),dot(d,mu))/uMoonSize;
        float mare=0.,lim=0.; vec3 mc=uMoonCol; float nk=smoothstep(.15,.7,uNight);
        if(disc>0.){ mare=fbm(mp*1.6+4.)*.6+fbm(mp*4.+1.)*.4; lim=sqrt(max(1.-dot(mp,mp),0.));
          // 夜月：月海边界分明，亮处有细碎的坑洼与几道辐射纹；边缘不压暗，与光晕接顺
          vec2 sp=mp/(.55+.45*lim); float sea=smoothstep(.35,.50,fbm(sp*1.55+vec2(11.7,5.2))+.14*(vn(sp*5.+3.)-.5)), fine=fbm(sp*6.5+9.)-.5, pit=0.;
          for(int k=0;k<2;k++){ vec2 q=sp*(4.2+4.6*float(k))+float(k)*7.3, id=floor(q), fq=fract(q)-.5; vec2 o=(vec2(h21(id+1.3),h21(id+8.1))-.5)*.5; float r=.10+.16*h21(id+4.7), l=length(fq-o)/r; pit+=(smoothstep(.75,1.,l)*smoothstep(1.3,1.,l)*.045-smoothstep(1.,.5,l)*.035)*step(.55,h21(id+2.9)); }
          vec2 ty=sp-vec2(-.18,-.62); float ray=exp(-dot(ty,ty)*60.)*.22+exp(-dot(ty,ty)*2.6)*smoothstep(.55,1.,vn(vec2(atan(ty.y,ty.x)*4.5,2.)))*.10;
          vec3 night=uMoonCol*mix(vec3(.70,.71,.735),vec3(1.,.985,.95),sea)*(1.+fine*.26+pit+ray)*(1.+.16*(1.-lim)*(1.-lim))*.78;
          vec3 day=uMoonCol*(.74+.34*smoothstep(.25,.7,mare))*(.7+.3*lim)*1.12; mc=mix(day,night,nk); }
        float halo=exp(-max(md-uMoonSize,0.)*8.)*mix(.2,.13,nk)+exp(-max(md-uMoonSize,0.)*30.)*mix(.3,.16,nk); halo*=1.-disc;
        float above=smoothstep(-.012,.012,d.y);
        c+=uMoonCol*halo*uMoonA*(.35+.65*above);
        // 月晕：薄云后头一圈，里暖外青
        if(uHalo>.01){ float ra=(md-uMoonSize*3.1)/(uMoonSize*.62), r0=exp(-ra*ra), r1=exp(-(ra-.8)*(ra-.8)*1.6); c+=(vec3(.34,.26,.20)*r0+vec3(.10,.17,.26)*r1+vec3(.09,.10,.13)*smoothstep(uMoonSize*3.3,uMoonSize,md))*uHalo*(.18+.34*q)*above; }
        c=mix(c,max(mc,min(c,vec3(1.25))*1.02+uMoonCol*mix(vec3(.34,.3,.24),vec3(.12,.11,.09),nk)),disc*uMoonA*above);
        c=mix(c,uCloudCol*(.55+.9*halo*uMoonA)+skyBase(sd)*.35,cl*.8);
        if(uCurt.x>.01) c=curtain(c,d);
        gl_FragColor=vec4(c,1.);
      }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 0.9; /* 贴在最远处、最后画：被山水挡住的天不用算 */ this.mesh.layers.set(1); scene.add(this.mesh);
  }
}
