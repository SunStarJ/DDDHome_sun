import { monitor } from './sun-performance.js';
import { Vector3 } from 'three';
import { canvas, camera } from './scene.js';
import { state } from './state.js';

const kinds = new Set(['rainy','pouring','lightning-rainy','snowy','snowy-rainy']);

// Project the house envelope on each weather frame so orbit and zoom keep the interior dry.
function maskHouse(ctx, w, h) {
  const b = state.floorBounds;
  if (!b) return;
  const points = [];
  for (const x of [b.minX,b.maxX]) for (const z of [b.minZ,b.maxZ]) for (const y of [-.2,state.floorHeight || 3]) {
    const p = new Vector3(x,y,z).project(camera);
    points.push([(1+p.x)*w/2,(1-p.y)*h/2]);
  }
  points.sort((a,b)=>a[0]-b[0] || a[1]-b[1]);
  function chain(list) {
    const out = [];
    for (const p of list) {
      while (out.length > 1) {
        const a = out.at(-2), b = out.at(-1);
        if ((b[0]-a[0])*(p[1]-a[1]) > (b[1]-a[1])*(p[0]-a[0])) break;
        out.pop();
      }
      out.push(p);
    }
    out.pop();
    return out;
  }
  const hull = chain(points).concat(chain(points.reverse()));
  ctx.beginPath();
  for (const p of hull) ctx.lineTo(...p);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 12;
  ctx.stroke();
}

export function mountPrecipitation(root) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let layer, ctx, mode, last = 0, start = 0, frame, breeze = 0;
  const particles = [], splashes = [];
  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (now-last < monitor.profile.weatherMs) return;
    const dt = Math.min(.12,(now-last)/1000);
    last = now;
    const box = canvas.getBoundingClientRect();
    const w = Math.round(box.width), h = Math.round(box.height);
    if (!w || !h) return;
    if (layer.width !== w || layer.height !== h) {
      layer.width = w; layer.height = h; particles.length = splashes.length = 0;
    }
    ctx.clearRect(0,0,w,h);
    const cards = [...root.querySelectorAll('#clock,aside,.panel,.tools,#toggleWeather'),document.querySelector('#mode-tabs')]
      .filter(n=>n && n.checkVisibility({visibilityProperty:true,opacityProperty:true}))
      .map(n=>n.getBoundingClientRect()).filter(r=>r.width && r.height)
      .map(r=>({x:r.left-box.left,y:r.top-box.top,w:r.width,h:r.height}));
    const snow = mode.includes('snowy');
    const count = Math.min(monitor.profile.particles,Math.round(w*h*monitor.profile.particles/400/(mode==='pouring'?4300:snow?6900:9000)));
    if (particles.length > count) particles.length = count;
    while (particles.length < count) {
      const flake = snow && (mode==='snowy' || Math.random()<.6);
      particles.push({x:Math.random()*w,y:Math.random()*h,flake,z:Math.random(),phase:Math.random()*6.28});
    }
    ctx.lineCap = 'round';
    ctx.fillStyle = '#e4f7ff'; ctx.strokeStyle = '#acd9f4';
    for (const p of particles) {
      const prev = p.y;
      const speed = p.flake ? 25+47*p.z : 375+340*p.z;
      const drift = p.flake ? Math.sin(now*.0015+p.phase)*20-breeze : -speed*(.085+breeze*.004);
      p.x = (p.x+drift*dt+w)%w; p.y += speed*dt;
      const hit = cards.find(c=>p.x>c.x && p.x<c.x+c.w && prev<c.y && p.y>=c.y);
      if (hit && !p.flake) splashes.push({x:p.x,y:hit.y,t:0});
      if (hit || p.y>h+20) { p.x=Math.random()*w; p.y=-Math.random()*30; continue; }
      ctx.globalAlpha = .17+.46*p.z;
      ctx.beginPath();
      if (p.flake) {
        ctx.arc(p.x,p.y,.65+1.75*p.z,0,Math.PI*2); ctx.fill();
      } else {
        ctx.lineWidth = .55+.58*p.z;
        ctx.moveTo(p.x,p.y); ctx.lineTo(p.x-drift*.025,p.y-speed*.025); ctx.stroke();
      }
    }
    for (let i=splashes.length-1;i>=0;i--) {
      const s=splashes[i]; s.t+=dt;
      if (s.t>.28) { splashes.splice(i,1); continue; }
      ctx.globalAlpha=.8*(1-s.t/.28);
      for (const side of [-1,1]) {
        ctx.beginPath(); ctx.arc(s.x+side*32*s.t,s.y-85*s.t+300*s.t*s.t,1.15,0,Math.PI*2);ctx.fill();
      }
    }
    ctx.globalAlpha=1;ctx.globalCompositeOperation='destination-out';
    maskHouse(ctx,w,h);
    ctx.globalCompositeOperation='source-over';
    for (const c of cards) {
      ctx.clearRect(c.x-2,c.y,c.w+4,c.h+2);
      if (!snow) continue;
      const depth = Math.min(1,(now-start)/12500);
      ctx.globalAlpha=.62;ctx.beginPath();ctx.moveTo(c.x,c.y);
      for (let x=0;x<=c.w;x+=2) {
        const ridge = 3.4+1.2*Math.sin(x*.09)+.65*Math.sin(x*.31)+.4*Math.sin(x*.67);
        ctx.lineTo(c.x+x,c.y-depth*ridge*Math.min(1,x/16,(c.w-x)/16));
      }
      ctx.lineTo(c.x+c.w,c.y);ctx.fill();ctx.globalAlpha=1;
    }
  }
  return (condition,wind) => {
    breeze = Math.min(32,Math.max(0,Number(wind)||0));
    const next = !document.hidden && !reduced.matches && kinds.has(condition) ? condition : null;
    if (mode===next) return;
    mode=next; cancelAnimationFrame(frame); particles.length=splashes.length=0;
    if (!mode) { layer?.remove(); layer=ctx=null; return; }
    if (!layer) {
      layer=document.createElement('canvas'); layer.id='sun-precipitation';
      layer.setAttribute('aria-hidden','true');
      layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
      ctx=layer.getContext('2d');
      if (!ctx) return;
      canvas.before(layer);
    }
    layer.dataset.weather=mode;
    start=performance.now();frame=requestAnimationFrame(draw);
  };
}
