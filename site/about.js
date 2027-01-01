(()=>{
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,save=navigator.connection&&navigator.connection.saveData;
/* 首屏的河：横屏、不省流量时，等页面都好了再取 */
const v=document.querySelector('.hero video');
if(v&&!calm&&!save&&matchMedia('(min-aspect-ratio:1/1) and (min-width:821px)').matches)addEventListener('load',()=>setTimeout(()=>{v.src=v.dataset.src;v.addEventListener('playing',()=>v.classList.add('on'),{once:true});v.play().catch(()=>{});new IntersectionObserver(e=>e[0].isIntersecting?v.play().catch(()=>{}):v.pause()).observe(v)},600));
/* 水灯：第一次碰时才取声音 */
const N=/*N*/,pond=document.querySelector('.pond'),tip=document.querySelector('.tip');let ctx,buf=[];
const wake=()=>{if(ctx)return;ctx=new (window.AudioContext||window.webkitAudioContext)();buf=N.map(u=>fetch(u).then(r=>r.arrayBuffer()).then(b=>new Promise((y,n)=>ctx.decodeAudioData(b,y,n))))};
const ring=async b=>{b.classList.add('lit');setTimeout(()=>b.classList.remove('lit'),260);const s=document.createElement('s');b.append(s);s.addEventListener('animationend',()=>s.remove());setTimeout(()=>s.remove(),2700);tip.classList.add('off');if(!ctx)return;try{if(ctx.state!=='running')await ctx.resume();const a=ctx.createBufferSource(),g=ctx.createGain();a.buffer=await buf[b.dataset.n];g.gain.value=.55;a.connect(g).connect(ctx.destination);a.start()}catch{}};
for(const b of pond.children){let t=0;const hit=()=>{const n=performance.now();if(n-t<280)return;t=n;ring(b)};b.addEventListener('click',()=>{wake();hit()});b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&ctx)hit()})}
/* 手卷：鼠标也能拖 */
const st=document.querySelector('.strip');let d=null;
st.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button)return;d={x:e.clientX,l:st.scrollLeft,v:0,p:e.clientX};st.classList.add('drag');st.setPointerCapture(e.pointerId)});
st.addEventListener('pointermove',e=>{if(!d)return;st.scrollLeft=d.l-(e.clientX-d.x);d.v=.7*d.v+.3*(e.clientX-d.p);d.p=e.clientX});
const up=()=>{if(!d)return;let v=d.v;d=null;st.classList.remove('drag');if(calm)return;const go=()=>{if(d||Math.abs(v)<.3)return;st.scrollLeft-=v;v*=.95;requestAnimationFrame(go)};go()};
st.addEventListener('pointerup',up);st.addEventListener('pointercancel',up);st.addEventListener('dragstart',e=>e.preventDefault());
/* 同一处：点哪个换哪个 */
const P=[...document.querySelectorAll('.stage picture')],B=[...document.querySelectorAll('.pick button')];
B.forEach((b,i)=>b.addEventListener('click',()=>{P.forEach((p,k)=>p.classList.toggle('on',k===i));B.forEach((q,k)=>q.setAttribute('aria-pressed',k===i))}));
})();
