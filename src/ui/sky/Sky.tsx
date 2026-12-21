// The night sky behind the whole app (user direction, 20 Dec 2026: Stellara, "the aesthetic applies to the entire app").
// Two stills from scripts/render-sky.mjs, about 70 KB together: a star field, and our own spiral galaxy added over it as
// light. The galaxy keeps one place per part of the app and travels there when you change tabs, so moving through the app
// feels like moving through space. Reduced motion, or the switch in You, makes it simply be there (ACC-017).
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

export default function Sky() {
  const [motion] = usePersist<SkyMotion>('sky', 'full');
  const { pathname } = useLocation();
  return <div className="cosmos" aria-hidden="true" data-scene={sceneFor(pathname)} data-still={motion !== 'full'}>
    <div className="cosmos-galaxy" />
    <div className="cosmos-veil" />
  </div>;
}
