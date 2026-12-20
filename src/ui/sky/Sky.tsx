// The live sky behind the whole app (user direction, 20 Dec 2026: "the aesthetic applies to the entire app",
// galaxy look, real renders from 21st.dev). A painted nebula poster is always there underneath; the WebGL
// Milky Way fades in over it when the phone can run it. Reduced motion gets one still frame (ACC-017), and
// screen readers never meet it.
import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { usePersist } from '../../lib/store';

/** The sky switch in You > Look and feel: full motion, a still galaxy, or the painted sky only. */
export type SkyMotion = 'full' | 'reduced' | 'static';
export const SKY_MOTIONS: [SkyMotion, string][] = [['full', 'Full'], ['reduced', 'Reduced'], ['static', 'Static']];

const MilkyWay = lazy(() => import('./MilkyWay'));

/** Stellara palette: starlight core, champagne sparkle, nebula-violet arms, deep space behind. */
export const SKY = { core: '#E6E8FF', accent: '#F7B267', outer: '#7A4D9F', space: '#050A1A' } as const;

function canRender(): boolean {
  // Automated browsers (the Playwright checks) only have unstable software GL: they get the painted sky.
  if (navigator.webdriver) return false;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) return false;
    // Software GL (SwiftShader, llvmpipe) runs the particle simulation on the CPU and freezes the page:
    // those phones, and ones short on memory, keep the painted nebula.
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) return false;
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    return !(mem && mem < 4);
  } catch { return false; }
}

class Quiet extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

const reducedQuery = () => window.matchMedia?.('(prefers-reduced-motion: reduce)');

export default function Sky() {
  const [motion] = usePersist<SkyMotion>('sky', 'full');
  const [capable] = useState(() => typeof window !== 'undefined' && canRender());
  const [osStill, setStill] = useState(() => !!reducedQuery()?.matches);
  const ok = capable && motion !== 'static';
  const still = osStill || motion === 'reduced';
  useEffect(() => {
    const q = reducedQuery(); if (!q) return;
    const on = () => setStill(q.matches);
    q.addEventListener('change', on); return () => q.removeEventListener('change', on);
  }, []);
  return <div className="cosmos" aria-hidden="true">
    <div className="cosmos-poster" />
    {ok && <Quiet><Suspense fallback={null}>
      <div className="cosmos-live">
        <MilkyWay coreColor={SKY.core} accentColor={SKY.accent} outerColor={SKY.outer} backgroundColor={SKY.space}
          rotationSpeed={still ? 0 : 0.18} mouseInfluence={!still} still={still} />
      </div>
    </Suspense></Quiet>}
    <div className="cosmos-veil" />
  </div>;
}
