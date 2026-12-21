// The night sky behind the whole app (user direction, 20 Dec 2026: Stellara, "the aesthetic applies to the entire app").
// A star field and our own spiral galaxy (scripts/render-sky.mjs) on Welcome and Today, and one real galaxy for each other
// part of the app: NASA photographs graded to the same colours (scripts/grade-sky-photos.mjs, credits in You, About).
// Each is 13 to 50 KB and only loads when its part of the app is opened. Reduced motion, or the switch in You, makes it simply be there (ACC-016).
// It replaced the WebGL Milky Way on 22 Dec 2026: even on a good graphics card that drew an empty sky, for a whole 3D engine of data.
import { useLocation } from 'react-router-dom';
import { usePersist } from '../../lib/store';

/** The sky switch in You > Look and feel. Older installs may hold 'reduced', which now means still. */
export type SkyMotion = 'full' | 'reduced' | 'static';
export const SKY_MOTIONS: ['full' | 'static', string][] = [['full', 'Moving'], ['static', 'Still']];

const SCENES = ['today', 'study', 'content', 'connect', 'bible'];
/** Where in the sky a screen sits. Pages one level down share a quieter patch of it. */
export function sceneFor(path: string): string {
  const [first = '', second] = path.split('/').filter(Boolean);
  if (!first || first === 'welcome') return 'arrive';
  return SCENES.includes(first) && !second ? first : 'quiet';
}

/** Which galaxy a part of the app looks out on. */
export function galaxyFor(path: string): string {
  const [first = '', second] = path.split('/').filter(Boolean);
  if (!first || first === 'welcome' || first === 'today') return 'galaxy';
  if (first === 'connect') return second === 'play' ? 'm106' : 'm83';
  return first === 'study' ? 'm81' : first === 'content' ? 'ngc1300' : 'sombrero';
}

export default function Sky() {
  const [motion] = usePersist<SkyMotion>('sky', 'full');
  const { pathname } = useLocation();
  const scene = sceneFor(pathname), galaxy = galaxyFor(pathname);
  return <div className="cosmos" aria-hidden="true" data-scene={scene} data-galaxy={galaxy} data-still={motion !== 'full'}>
    {scene !== 'bible' && <div key={galaxy} className="cosmos-galaxy" style={{ backgroundImage: `url(/img/sky-${galaxy}.webp)` }} />}
    <div className="cosmos-veil" />
  </div>;
}
