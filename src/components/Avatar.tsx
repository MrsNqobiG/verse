import { usePersist } from '../lib/store';

/** Your initial in gold, from the name you gave Verse; a simple figure until you've told it. Never a stock face.
 *  Drawn as SVG so it scales with whatever size each screen gives .avatar. */
export function Avatar({ size = 52 }: { size?: number }) {
  const [name] = usePersist('name', '');
  const first = typeof name === 'string' ? name.trim().charAt(0).toUpperCase() : '';
  return <svg className="avatar avatar-me" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
    <defs><linearGradient id="av-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F9C98A" /><stop offset="1" stopColor="#D9853F" /></linearGradient></defs>
    <circle cx="50" cy="50" r="50" fill="url(#av-g)" />
    {first ? <text x="50" y="51" textAnchor="middle" dominantBaseline="central" fontSize="46" fontWeight="700" fill="#2E1A5C" fontFamily="var(--font-body)">{first}</text>
      : <g fill="none" stroke="#2E1A5C" strokeWidth="6" strokeLinecap="round"><circle cx="50" cy="40" r="14" /><path d="M24 78c5-13 15-19 26-19s21 6 26 19" /></g>}
  </svg>;
}
