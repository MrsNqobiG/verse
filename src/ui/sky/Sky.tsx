// The night sky behind the whole app. Real skies (user, 23 Dec 2026: "super realistic", the Milky Way, supernovas,
// constellations, "a heavy emphasis on the Southern Cross"): NASA's Milky Way with the real stars, baked by
// scripts/build-sky.mjs, and their figures drawn over it in gold. Other parts of the app look out on a real galaxy or an
// exploded star (scripts/grade-sky-photos.mjs). Credits are in You, About. Each picture is 13 to 100 KB and only loads
// when its part of the app is opened. Reduced motion, or the switch in You, makes it simply be there (ACC-016).
import { useLocation } from 'react-router-dom';
import { usePersist } from '../../lib/store';
import { FIGURES, SKY_SIZE } from '../../lib/sky/figures';
import { sceneFor, skyFor } from '../../lib/sky/places';

/** The sky switch in You > Look and feel. Older installs may hold 'reduced', which now means still. */
export type SkyMotion = 'full' | 'reduced' | 'static';
export const SKY_MOTIONS: ['full' | 'static', string][] = [['full', 'Moving'], ['static', 'Still']];

/** A constellation, drawn star to star, then left faintly there. The leading figure is the brightest. */
function Figures({ sky }: { sky: string }) {
  return <svg className="cosmos-figures" viewBox={`0 0 ${SKY_SIZE} ${SKY_SIZE}`} preserveAspectRatio="xMidYMid slice">
    {FIGURES[sky].map((f, n) => <g key={f.id} data-lead={n === 0}>
      <path d={f.d} pathLength={1} />
      {f.stars.filter((s) => s[2] < 3).map(([x, y, m], i) => <circle key={`${x}-${y}`} cx={x} cy={y} r={Math.max(2.5, 7 - m * 1.4)} style={{ animationDelay: `${(i * 1.7) % 6}s` }} />)}
    </g>)}
  </svg>;
}

export default function Sky() {
  const [motion] = usePersist<SkyMotion>('sky', 'full');
  const { pathname } = useLocation();
  const scene = sceneFor(pathname), sky = skyFor(pathname), real = sky in FIGURES;
  return <div className="cosmos" aria-hidden="true" data-scene={scene} data-sky={sky} data-still={motion !== 'full'}>
    {real ? <div key={sky} className="cosmos-real"><div className="cosmos-milkyway" style={{ backgroundImage: `url(/img/sky/${sky}.webp)` }} /><Figures sky={sky} /></div>
      : scene !== 'bible' && <div key={sky} className="cosmos-galaxy" style={{ backgroundImage: `url(/img/sky-${sky}.webp)` }} />}
    <div className="cosmos-veil" />
  </div>;
}
