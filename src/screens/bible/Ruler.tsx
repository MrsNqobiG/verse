// The reading ruler (ACC-016). Scrolling moves the words between its lines, and when the scrolling stops it settles on the
// nearest two lines of text. With pages there is nothing to scroll, so it starts at the top of each page. Two arrows move it
// by a line either way, by tap or keyboard.
import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { fitRuler, linesOf, type Line } from '../../lib/scripture/ruler';
import { tap } from '../../ui/kit';

const DOCK = 110; // the tab bar and the space around it
/** The lines of verse text you can see: on the screen, or in the page box when turning pages. */
function seen(box?: DOMRect): Line[] {
  const top = box?.top ?? 6, bottom = box?.bottom ?? innerHeight - DOCK, left = box?.left ?? 0, right = box?.right ?? innerWidth, boxes: DOMRect[] = [];
  document.querySelectorAll('.bible :is(.v, .v-alt)').forEach((v) => {
    const b = v.getBoundingClientRect(); if (b.bottom < top || b.top > bottom || b.right < left || b.left > right) return;
    const words = document.createRange(); words.selectNodeContents(v); boxes.push(...words.getClientRects());
  });
  return linesOf(boxes.filter((b) => b.top >= top - 2 && b.bottom <= bottom + 2 && b.left < right && b.right > left));
}
export function ReadingRuler({ page }: { page?: () => HTMLElement | null }) {
  const [at, setAt] = useState<Line>(() => { const top = page ? 0 : innerHeight * 0.38; return { top, bottom: top + 52 }; });
  // In a page the ruler is measured from the page's own top, so it goes with the page if the screen scrolls.
  const place = (d: -1 | 0 | 1) => setAt((now) => {
    const box = page?.()?.getBoundingClientRect(), from = box?.top ?? 0, fit = fitRuler(seen(box), now.top + from, d);
    return fit ? { top: fit.top - from, bottom: fit.bottom - from } : now;
  });
  useEffect(() => {
    let wait = 0; const later = () => { clearTimeout(wait); wait = window.setTimeout(() => place(0), 140); };
    // Text loading, fonts arriving, bigger letters and turning the phone all change the height of the page.
    const grew = new ResizeObserver(later); grew.observe(document.body);
    if (!page) addEventListener('scroll', later, { passive: true });
    addEventListener('resize', later); later();
    return () => { clearTimeout(wait); grew.disconnect(); removeEventListener('scroll', later); removeEventListener('resize', later); };
  }, []);
  return <>
    <div className="ruler" aria-hidden="true" style={{ top: at.top - 5, height: at.bottom - at.top + 9 }} />
    <div className="ruler-keys" role="group" aria-label="Reading ruler">
      <button aria-label="Move the ruler up a line" onClick={() => { tap(); place(-1); }}><ChevronUp size={22} aria-hidden="true" /></button>
      <button aria-label="Move the ruler down a line" onClick={() => { tap(); place(1); }}><ChevronDown size={22} aria-hidden="true" /></button>
    </div>
  </>;
}
