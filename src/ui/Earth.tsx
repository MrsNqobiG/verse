// The Earth on the Prayer Wall (CON-001, CON-004): it turns, you can spin it, every country with an open request has a
// pulsing light, and when a request is brought to you it turns to that country and that light outshines the rest.
// Behind it is the real sky (user, 23 Dec 2026): you circle the Earth, so the Milky Way, the constellations, the Sun, the
// Moon and the planets pass behind it exactly where they are right now (lib/sky/ephemeris). The real Sun lights the day side.
// Two small shaders draw it (no 3D library); a second canvas draws the lights with the same projection. It rests
// when off screen, and with reduced motion, or the sky set to Still, it doesn't spin or pulse by itself (ACC-016).
import { useEffect, useRef, useState } from 'react';
import { facing, glow, project, shortWay, type Light, type View } from '../lib/connect/globe';
import { bodies, dot, frame as camera, longitudeFacing, type Body, type Vec } from '../lib/sky/ephemeris';

const VERT = 'attribute vec2 p;uniform vec2 view;varying vec2 v;void main(){v=p*view;gl_Position=vec4(p,0.,1.);}';
// v is measured in Earth radii from its middle. LENS sets how much sky fits round it: the Earth covers the middle 57 degrees.
const LENS = 1.96, COSY = `precision highp float;varying vec2 v;uniform vec3 sun;`;
const SKY = COSY + `uniform sampler2D map;uniform mat3 cam;
void main(){vec2 q=v/${(LENS * 2).toFixed(2)};float k=dot(q,q);vec3 d=cam*(vec3(2.*q,k-1.)/(1.+k));
 vec3 c=texture2D(map,vec2(fract(.5-atan(d.y,d.x)/6.2831853),.5-asin(clamp(d.z,-1.,1.))/3.1415927)).rgb*1.15;
 if(sun.z<.2){vec2 s=sun.xy*${(LENS * 2).toFixed(2)}/(1.-sun.z);float r=length(v-s);c+=vec3(1.,.93,.82)*exp(-r*22.)*1.6+vec3(1.,.72,.42)*exp(-r*5.)*.5+vec3(.55,.4,.9)*exp(-r*1.7)*.2;}
 gl_FragColor=vec4(c,0.);}`;
const EARTH = COSY + `uniform sampler2D map;uniform vec2 at;uniform float px;
void main(){float r=length(v);if(r>1.5){gl_FragColor=vec4(0.);return;}
 vec2 u=v/max(r,.001);float back=max(-sun.z,0.),side=.4+.6*smoothstep(-.6,.9,dot(u,sun.xy)),dawn=pow(max(dot(u,normalize(sun.xy+1e-4)),0.),6.)*back;
 float h=exp(-max(r-1.,0.)*17.)*.62*side+exp(-max(r-1.,0.)*24.)*dawn*.9;vec4 air=vec4(mix(vec3(.42,.5,1.),vec3(1.,.78,.55),dawn)*h,h);
 if(r>1.){gl_FragColor=air;return;}
 float z=sqrt(1.-r*r),c=cos(at.x),s=sin(at.x);float lat=asin(clamp(v.y*c+z*s,-1.,1.)),lon=at.y+atan(v.x,z*c-v.y*s);
 vec3 t=texture2D(map,vec2(fract(lon/6.2831853+.5),.5-lat/3.1415927)).rgb;
 float rim=pow(1.-z,2.6),day=smoothstep(-.18,.4,dot(vec3(v,z),sun));
 vec3 col=t*mix(.72,1.42,day)+vec3(.05,.07,.16)*day+mix(vec3(.36,.45,1.),vec3(1.,.75,.5),dawn)*rim*(.18+.8*day+dawn);
 float a=smoothstep(1.,1.-px*2.5,r);gl_FragColor=mix(air,vec4(col,1.),a);}`;
// Stars and the lines between them, on the same sky.
const DOTS = `attribute vec3 d;attribute vec4 c;uniform mat3 cam;uniform vec2 view;uniform float dot;varying vec4 w;
void main(){vec3 p=d*cam;float k=1.-p.z;vec2 s=p.xy*${(LENS * 2).toFixed(2)}/max(k,.01);w=c;w.a=p.z>.3?0.:1.;gl_Position=vec4(s/view,0.,1.);gl_PointSize=c.a*dot;}`;
const DOT = `precision mediump float;varying vec4 w;uniform float line;void main(){if(w.a<.99)discard;float g=1.;if(line<.5){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;g=exp(-r*7.)*1.25+exp(-r*2.)*.28*(1.-r);}else g=line;gl_FragColor=vec4(w.rgb*g,0.);}`;
const RAD = Math.PI / 180, SPIN = 3.2; // degrees a second
const REST = 27; // the camera's latitude at rest: far enough north to see the Southern Cross under the Earth
const CROSS = 187; // the Southern Cross's right ascension: the Earth opens on it
type Chart = { stars: number[][]; lines: Record<string, number[][][]> };
const ray = (ra: number, dec: number): Vec => [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)];

function painter(cv: HTMLCanvasElement, img: HTMLImageElement) {
  const gl = cv.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const build = (vert: string, frag: string) => {
    const prog = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }
    gl.linkProgram(prog);
    return gl.getProgramParameter(prog, gl.LINK_STATUS) ? { prog, at: (n: string) => gl.getUniformLocation(prog, n), slot: (n: string) => gl.getAttribLocation(prog, n) } : null;
  };
  const earth = build(VERT, EARTH), sky = build(VERT, SKY), dots = build(DOTS, DOT);
  if (!earth) return null;
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const texture = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const fill = (t: WebGLTexture | null, i: HTMLImageElement) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, i); };
  const land = texture(); fill(land, img);
  let milky: WebGLTexture | null = null, points: WebGLBuffer | null = null, joins: WebGLBuffer | null = null, nPoints = 0, nJoins = 0;
  const square = (p: NonNullable<typeof earth>, v: View2, sun: Vec) => {
    gl.useProgram(p.prog); gl.bindBuffer(gl.ARRAY_BUFFER, quad); const a = p.slot('p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(p.at('view'), v.x, v.y); gl.uniform3f(p.at('sun'), ...sun);
  };
  return {
    load: (i: HTMLImageElement) => fill(land, i), max: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
    /** The Milky Way, the stars and the constellations arrive after the Earth. */
    addSky: (i: HTMLImageElement, chart: Chart) => {
      milky = texture(); fill(milky, i);
      const p: number[] = [], l: number[] = [];
      for (const [ra, dec, m, bv] of chart.stars) { const e = Math.max(.3, 5.2 - m / 10), warm = Math.max(0, Math.min(1, bv / 14)), b = Math.min(1, .3 + e * .17); p.push(...ray(ra, dec), b * (.84 + .16 * warm), b * (.88 - .06 * warm), b * (1 - .3 * warm), 2 + e * 2.1); }
      for (const [id, parts] of Object.entries(chart.lines)) { const b = id === 'Cru' ? 1 : .42; for (const part of parts) for (let k = 1; k < part.length; k++) for (const [ra, dec] of [part[k - 1], part[k]]) l.push(...ray(ra, dec), .97 * b, .74 * b, .5 * b, 1); }
      points = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, points); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(p), gl.STATIC_DRAW); nPoints = p.length / 7;
      joins = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, joins); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(l), gl.STATIC_DRAW); nJoins = l.length / 7;
    },
    draw: (v: View, cam: [Vec, Vec, Vec], sun: Vec, R: number) => {
      const half = { x: cv.width / 2 / R, y: cv.height / 2 / R }, m = new Float32Array(cam.flat());
      gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (milky && sky && dots) {
        square(sky, half, sun); gl.uniformMatrix3fv(sky.at('cam'), false, m); gl.bindTexture(gl.TEXTURE_2D, milky); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.useProgram(dots.prog); gl.uniformMatrix3fv(dots.at('cam'), false, m); gl.uniform2f(dots.at('view'), half.x, half.y); gl.uniform1f(dots.at('dot'), R / 170);
        const d = dots.slot('d'), c = dots.slot('c'); gl.enableVertexAttribArray(d); gl.enableVertexAttribArray(c);
        for (const [buf, n, line] of [[joins, nJoins, .5], [points, nPoints, 0]] as const) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.vertexAttribPointer(d, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(c, 4, gl.FLOAT, false, 28, 12); gl.uniform1f(dots.at('line'), line); gl.drawArrays(line ? gl.LINES : gl.POINTS, 0, n); }
      }
      square(earth, half, sun); gl.uniform2f(earth.at('at'), v.lat * RAD, v.lon * RAD); gl.uniform1f(earth.at('px'), 1 / R); gl.bindTexture(gl.TEXTURE_2D, land); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
type View2 = { x: number; y: number };
/** How the Moon and the planets look: colour and size, larger than life so you can see them. */
const LOOK: Record<string, [string, number]> = { Moon: ['#E9E6F2', .062], Mercury: ['#C9BDB4', .016], Venus: ['#FFF3D6', .03], Mars: ['#F08A5D', .022], Jupiter: ['#EBCBA4', .042], Saturn: ['#EBD9A8', .034] };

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
    const born = Date.now(), view: View = { lat: REST, lon: longitudeFacing(CROSS, born) + 6 };
    let heavens: Body[] = bodies(born), chartIn = false;
    const minute = window.setInterval(() => { heavens = bodies(Date.now()); wake(); }, 60000);
    let paint: ReturnType<typeof painter> = null, raf = 0, last = 0, seen = true, dead = false, speed = SPIN, drag: { x: number; y: number; moved: number; t: number } | null = null, held = 0, level = 0;
    // Sharpness goes last: phones that can't keep up draw every second frame first, and fewer pixels only if that isn't enough. It is judged on real frames, never on the model.
    let rough = false, half = false, odd = false, count = 0, spent = 0;
    const quiet = () => calm.matches || now.current.still;

    const size = () => { const d = devicePixelRatio || 1, k = Math.min(1300 / (el.clientWidth || 1), rough ? 1.25 : Math.max(1.5, Math.min(3, d))), w = Math.round(el.clientWidth * k), h = Math.round(el.clientHeight * k); if (w && h && (cv.width !== w || cv.height !== h)) { cv.width = ov.width = w; cv.height = ov.height = h; } };
    const radius = (w: number, h: number) => Math.min(w * .335, h * .31);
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
        } else if (!quiet()) { speed += (SPIN - speed) * (1 - Math.exp(-dt * 1.6)); view.lon += speed * dt; view.lat += (REST - view.lat) * (1 - Math.exp(-dt * .5)); }
      }
      level += ((target ? 1 : 0) - level) * (quiet() ? 1 : 1 - Math.exp(-dt * 4));
      const cam = camera(view.lat, view.lon, Date.now()), seenAs = (v: Vec): Vec => [dot(v, cam[0]), dot(v, cam[1]), dot(v, cam[2])], R = radius(cv.width, cv.height);
      paint.draw(view, cam, seenAs(heavens[0].at), R);
      ctx.clearRect(0, 0, ov.width, ov.height); planets(seenAs, R); lamps(t, R);
      if (quiet() && !moving && !drag) return;
      if (seen && !document.hidden && (!quiet() || drag)) raf = requestAnimationFrame(frame);
    };
    // The Sun is in the shader; here are its name, the Moon in its real phase, and the planets.
    const planets = (seenAs: (v: Vec) => Vec, R: number) => {
      const cx = ov.width / 2, cy = ov.height / 2, sun = seenAs(heavens[0].at), css = ov.width / el.clientWidth;
      ctx.globalCompositeOperation = 'source-over'; ctx.textAlign = 'center'; ctx.font = `500 ${12.5 * css}px "Inter Variable", system-ui, sans-serif`;
      const cross = seenAs(ray(CROSS, -65.5)), q = LENS * 2 / (1 - cross[2]);
      if (chartIn && cross[2] < .2 && Math.hypot(cross[0], cross[1]) * q > 1.06) { ctx.shadowColor = '#050A1A'; ctx.shadowBlur = 7 * css; ctx.fillStyle = '#FFD9AE'; for (let i = 0; i < 2; i++) ctx.fillText('Southern Cross', cx + cross[0] * q * R, cy - cross[1] * q * R); ctx.shadowBlur = 0; }
      for (const b of heavens) {
        const p = seenAs(b.at); if (p[2] > .2) continue;
        const k = LENS * 2 / (1 - p[2]), X = p[0] * k, Y = p[1] * k, far = Math.hypot(X, Y), x = cx + X * R, y = cy - Y * R, r = (LOOK[b.name]?.[1] ?? .05) * R;
        const show = Math.min(1, Math.max(0, (far - 1.02 - r / R) * 14)); if (!show || x < -40 || y < -40 || x > ov.width + 40 || y > ov.height + 40) continue;
        ctx.globalAlpha = show;
        if (b.name !== 'Sun') {
          const [colour] = LOOK[b.name], glare = ctx.createRadialGradient(x, y, r * .6, x, y, r * 3.4); glare.addColorStop(0, colour + '66'); glare.addColorStop(1, colour + '00');
          ctx.fillStyle = glare; ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, 7); ctx.fill();
          if (b.name === 'Moon') {
            const lit = Math.acos(Math.max(-1, Math.min(1, dot(p, sun)))), way = Math.atan2(-(sun[1] - p[1] * dot(p, sun)), sun[0] - p[0] * dot(p, sun)), bend = -Math.cos(lit); // -1 new, 1 full
            ctx.save(); ctx.translate(x, y); ctx.rotate(way); ctx.fillStyle = '#2A2C48'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
            ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); ctx.ellipse(0, 0, Math.abs(bend) * r, r, 0, Math.PI / 2, -Math.PI / 2, bend < 0); ctx.fill(); ctx.restore();
          } else {
            const ball = ctx.createRadialGradient(x - r * .3, y - r * .3, 0, x, y, r); ball.addColorStop(0, '#FFFFFF'); ball.addColorStop(.45, colour); ball.addColorStop(1, colour);
            ctx.fillStyle = ball; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
            if (b.name === 'Saturn') { ctx.strokeStyle = colour; ctx.lineWidth = r * .3; ctx.beginPath(); ctx.ellipse(x, y, r * 2, r * .55, -.35, 0, 7); ctx.stroke(); }
          }
        }
        ctx.fillStyle = 'rgba(230,232,255,.86)'; ctx.fillText(b.name === 'Sun' || b.name === 'Moon' ? `The ${b.name}` : b.name, x, y + r + 17 * css); ctx.globalAlpha = 1;
      }
    };
    const lamps = (t: number, R: number) => {
      const s = now.current, cx = ov.width / 2, cy = ov.height / 2;
      ctx.globalCompositeOperation = 'lighter';
      for (const [i, l] of [...s.lights].reverse().entries()) {
        const p = project(l.at, view); if (p.z < .02) continue;
        const mine = l.cc === s.focus, edge = Math.min(1, p.z * 3.5), beat = quiet() ? .5 : .5 + .5 * Math.sin(t / (mine ? 420 : 900) + i * 1.9);
        const g = glow(l, s.focus) * edge * (.72 + .28 * beat), x = cx + p.x * R, y = cy - p.y * R, r = R * (mine ? .13 + .16 * level : .1) * (.85 + .25 * beat);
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
      const way = new Image(); way.src = '/img/sky/milkyway.webp';
      Promise.all([way.decode(), fetch('/img/sky/stars.json').then((r) => r.json() as Promise<Chart>)]).then(([, chart]) => { if (!dead && paint) { paint.addSky(way, chart); chartIn = true; wake(); } }).catch(() => { /* offline the first time: the Earth and its lights still show */ });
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
      if (!drag) return; const t = performance.now(), dx = e.clientX - drag.x, dy = e.clientY - drag.y, k = 47 / radius(el.clientWidth, el.clientHeight);
      view.lon -= dx * k; if (e.pointerType === 'mouse') view.lat = Math.max(-50, Math.min(50, view.lat + dy * k));
      speed = Math.max(-260, Math.min(260, -dx * k / Math.max(.008, (t - drag.t) / 1000)));
      drag = { x: e.clientX, y: e.clientY, moved: drag.moved + Math.abs(dx) + Math.abs(dy), t }; held = t + 2600; wake();
    };
    const up = (e: PointerEvent) => {
      const d = drag; drag = null; if (!d) return; if (performance.now() - d.t > 90) speed = SPIN; wake();
      if (d.moved > 8 || e.type === 'pointercancel') return;
      const b = el.getBoundingClientRect(), R = radius(b.width, b.height), x = (e.clientX - b.left - b.width / 2) / R, y = -(e.clientY - b.top - b.height / 2) / R;
      const near = now.current.lights.map((l) => { const p = project(l.at, view); return { cc: l.cc, d: p.z > 0 ? Math.hypot(p.x - x, p.y - y) : 9 }; }).sort((a, q) => a.d - q.d)[0];
      if (near && near.d < .16) now.current.onPick?.(near.cc);
    };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    document.addEventListener('visibilitychange', vis); calm.addEventListener('change', wake); cv.addEventListener('webglcontextlost', lost);
    return () => {
      dead = true; cancelAnimationFrame(raf); window.clearInterval(minute); ro.disconnect(); io.disconnect(); cv.removeEventListener('webglcontextlost', lost);
      document.removeEventListener('visibilitychange', vis); calm.removeEventListener('change', wake);
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
    };
  }, []);

  return <div ref={box} className="earth" role="img" aria-label={label} data-flat={flat}>
    <canvas ref={globe} aria-hidden="true" /><canvas ref={over} aria-hidden="true" />
  </div>;
}
