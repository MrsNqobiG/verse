// The Earth on the Prayer Wall (CON-001, CON-004): it turns, you can spin it, every country with an open request has a
// pulsing light, and when a request is brought to you it turns to that country and that light outshines the rest.
// One small shader draws the map (no 3D library); a second canvas draws the lights with the same projection. It rests
// when off screen, and with reduced motion, or the sky set to Still, it doesn't spin or pulse by itself (ACC-016).
import { useEffect, useRef, useState } from 'react';
import { facing, glow, project, shortWay, type Light, type View } from '../lib/connect/globe';

const VERT = 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}';
const FRAG = `precision highp float;varying vec2 v;uniform sampler2D map;uniform vec2 at;uniform float px;
void main(){vec2 p=v*1.16;float r=length(p);
 float side=.55+.45*dot(p/max(r,.001),vec2(-.8,.6)),h=exp(-max(r-1.,0.)*17.)*.62*side;vec4 air=vec4(vec3(.42,.5,1.)*h,h);
 if(r>1.){gl_FragColor=air;return;}
 float z=sqrt(1.-r*r),c=cos(at.x),s=sin(at.x);float lat=asin(clamp(p.y*c+z*s,-1.,1.)),lon=at.y+atan(p.x,z*c-p.y*s);
 vec3 t=texture2D(map,vec2(fract(lon/6.2831853+.5),.5-lat/3.1415927)).rgb;
 float rim=pow(1.-z,2.6),lit=.5+.5*dot(vec3(p,z),normalize(vec3(-.55,.5,.75)));
 vec3 col=t*(.5+.75*lit)+vec3(.36,.45,1.)*rim*(.25+.75*lit);
 float a=smoothstep(1.,1.-px*2.5,r);gl_FragColor=mix(air,vec4(col,1.),a);}`;
const RAD = Math.PI / 180, SCALE = 1 / 1.16, SPIN = 5; // degrees a second

function painter(cv: HTMLCanvasElement, img: HTMLImageElement) {
  const gl = cv.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(pos); gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  const load = (i: HTMLImageElement) => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, i);
  load(img);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const at = gl.getUniformLocation(prog, 'at'), px = gl.getUniformLocation(prog, 'px');
  return { load, max: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number, draw: (v: View) => { gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(at, v.lat * RAD, v.lon * RAD); gl.uniform1f(px, 2.32 / cv.width); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
}

/** `focus` is the country being prayed for right now; `prayed` changes each time someone here prays, and sends out a ripple. */
export default function Earth({ lights, focus = null, prayed = 0, still = false, label, onPick }: { lights: Light[]; focus?: string | null; prayed?: number; still?: boolean; label: string; onPick?: (cc: string) => void }) {
  const box = useRef<HTMLDivElement>(null), globe = useRef<HTMLCanvasElement>(null), over = useRef<HTMLCanvasElement>(null);
  const now = useRef({ lights, focus, still, onPick, ripple: 0, wake: () => {} });
  const [flat, setFlat] = useState(false); // no WebGL: the still photograph stands in
  Object.assign(now.current, { lights, focus, still, onPick });
  useEffect(() => { if (prayed) { now.current.ripple = performance.now(); now.current.wake(); } }, [prayed]);
  useEffect(() => { now.current.wake(); }, [lights, focus, still]);

  useEffect(() => {
    const el = box.current!, cv = globe.current!, ov = over.current!, ctx = ov.getContext('2d')!;
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const view: View = { lat: 8, lon: 18 };
    let paint: ReturnType<typeof painter> = null, raf = 0, last = 0, seen = true, dead = false, speed = SPIN, drag: { x: number; y: number; moved: number; t: number } | null = null, held = 0, level = 0;
    // Sharpness goes last: phones that can't keep up draw every second frame first, and fewer pixels only if that isn't enough. It is judged on real frames, never on the model.
    let rough = false, half = false, odd = false, count = 0, spent = 0;
    const quiet = () => calm.matches || now.current.still;

    const size = () => { const d = devicePixelRatio || 1, w = Math.min(1200, Math.round(el.clientWidth * (rough ? 1.25 : Math.max(2, Math.min(3, d))))); if (w && cv.width !== w) { cv.width = cv.height = ov.width = ov.height = w; } };
    const frame = (t: number) => {
      raf = 0; if (dead || !paint) return;
      if (half && !drag && (odd = !odd)) { raf = requestAnimationFrame(frame); return; }
      const s = now.current, gap = t - last, dt = Math.min(.05, gap / 1000 || 0); last = t;
      if (gap > 0 && gap < 400 && !rough && ++count > 8) { spent += gap; if (count === 48) { const each = spent / 40; count = spent = 0; if (!half) half = each > 27; else if (each > 110) { rough = true; size(); } } }
      const target = s.focus ? facing(s.focus) : null;
      let moving = true;
      if (!drag) {
        if (target && t > held) {
          const d = shortWay(view.lon, target.lon), e = target.lat - view.lat, k = quiet() ? 1 : 1 - Math.exp(-dt * 3.4);
          view.lon += d * k; view.lat += e * k; moving = Math.abs(d) + Math.abs(e) > .05; speed = 0;
        } else if (!quiet()) { speed += (SPIN - speed) * (1 - Math.exp(-dt * 1.6)); view.lon += speed * dt; view.lat += (8 - view.lat) * (1 - Math.exp(-dt * .5)); }
      }
      level += ((target ? 1 : 0) - level) * (quiet() ? 1 : 1 - Math.exp(-dt * 4));
      paint.draw(view); lamps(t);
      if (quiet() && !moving && !drag) return;
      if (seen && !document.hidden && (!quiet() || drag)) raf = requestAnimationFrame(frame);
    };
    const lamps = (t: number) => {
      const s = now.current, w = ov.width, c = w / 2, R = c * SCALE;
      ctx.clearRect(0, 0, w, w); ctx.globalCompositeOperation = 'lighter';
      for (const [i, l] of [...s.lights].reverse().entries()) {
        const p = project(l.at, view); if (p.z < .02) continue;
        const mine = l.cc === s.focus, edge = Math.min(1, p.z * 3.5), beat = quiet() ? .5 : .5 + .5 * Math.sin(t / (mine ? 420 : 900) + i * 1.9);
        const g = glow(l, s.focus) * edge * (.72 + .28 * beat), x = c + p.x * R, y = c - p.y * R, r = R * (mine ? .13 + .16 * level : .1) * (.85 + .25 * beat);
        const halo = ctx.createRadialGradient(x, y, 0, x, y, r);
        halo.addColorStop(0, `rgba(255,236,206,${g})`); halo.addColorStop(.16, `rgba(255,196,120,${g * .85})`); halo.addColorStop(.45, `rgba(247,160,90,${g * .28})`); halo.addColorStop(1, 'rgba(247,160,90,0)');
        ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
        ctx.fillStyle = `rgba(255,250,240,${Math.min(1, g * 1.5)})`; ctx.beginPath(); ctx.arc(x, y, R * (mine ? .02 : .0125), 0, 7); ctx.fill();
        if (quiet()) continue;
        // Each light breathes out a ring; a prayer sends one right across the Earth.
        const ring = (q: number, reach: number, a: number) => { if (q <= 0 || q >= 1) return; ctx.strokeStyle = `rgba(255,206,140,${a * (1 - q) * edge})`; ctx.lineWidth = R * .009; ctx.beginPath(); ctx.arc(x, y, R * (.02 + reach * (1 - (1 - q) ** 3)), 0, 7); ctx.stroke(); };
        ring((t / (mine ? 1700 : 3400) + i * .37) % 1, mine ? .24 : .11, mine ? .8 : .4);
        if (mine && s.ripple) { const q = (t - s.ripple) / 1500; ring(q, .9, 1); ring(q - .14, .9, .7); if (q > 1.2) s.ripple = 0; }
      }
    };
    const wake = () => { if (!raf && !dead) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    now.current.wake = wake;

    // The small map (60 KB) arrives first. Then the 4096-pixel one (350 KB), unless the person is saving data.
    const img = new Image();
    img.onload = () => {
      if (dead) return; size(); paint = painter(cv, img); if (!paint) return setFlat(true); el.dataset.on = 'true'; wake();
      const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
      if (saving || paint.max < 4096) return;
      const sharp = new Image(); sharp.src = '/img/earth-map.webp';
      sharp.decode().then(() => { if (!dead && paint) { paint.load(sharp); el.dataset.sharp = 'true'; wake(); } }).catch(() => { /* the small one stays */ });
    };
    img.onerror = () => { if (!dead) setFlat(true); };
    img.src = '/img/earth-map-small.webp';
    const ro = new ResizeObserver(() => { size(); wake(); }); ro.observe(el);
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }); io.observe(el);
    const vis = () => { if (!document.hidden) wake(); };
    const lost = (e: Event) => { e.preventDefault(); paint = null; setFlat(true); };

    const down = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY, moved: 0, t: performance.now() }; el.setPointerCapture(e.pointerId); wake(); };
    const move = (e: PointerEvent) => {
      if (!drag) return; const t = performance.now(), dx = e.clientX - drag.x, dy = e.clientY - drag.y, k = 115 / el.clientWidth;
      view.lon -= dx * k; if (e.pointerType === 'mouse') view.lat = Math.max(-50, Math.min(50, view.lat + dy * k));
      speed = Math.max(-260, Math.min(260, -dx * k / Math.max(.008, (t - drag.t) / 1000)));
      drag = { x: e.clientX, y: e.clientY, moved: drag.moved + Math.abs(dx) + Math.abs(dy), t }; held = t + 2600; wake();
    };
    const up = (e: PointerEvent) => {
      const d = drag; drag = null; if (!d) return; if (performance.now() - d.t > 90) speed = SPIN; wake();
      if (d.moved > 8 || e.type === 'pointercancel') return;
      const b = el.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width * 2 - 1) / SCALE, y = -((e.clientY - b.top) / b.height * 2 - 1) / SCALE;
      const near = now.current.lights.map((l) => { const p = project(l.at, view); return { cc: l.cc, d: p.z > 0 ? Math.hypot(p.x - x, p.y - y) : 9 }; }).sort((a, q) => a.d - q.d)[0];
      if (near && near.d < .16) now.current.onPick?.(near.cc);
    };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    document.addEventListener('visibilitychange', vis); calm.addEventListener('change', wake); cv.addEventListener('webglcontextlost', lost);
    return () => {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); cv.removeEventListener('webglcontextlost', lost);
      document.removeEventListener('visibilitychange', vis); calm.removeEventListener('change', wake);
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
    };
  }, []);

  return <div ref={box} className="earth" role="img" aria-label={label} data-flat={flat}>
    <canvas ref={globe} aria-hidden="true" /><canvas ref={over} aria-hidden="true" />
  </div>;
}
